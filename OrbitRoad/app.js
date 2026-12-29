import { DEFAULT_SPEED, DEFAULT_GAIN, unwrapDegrees } from "./steering.js";
import {
  setupRace,
  offerRace,
  raceFrame,
  currentRace,
  pauseDriver,
  clockText,
  raceState,
} from "./race-ui.js";
import { detect, makeGems } from "./racing.js";
import { extractAudio, pack, unpack } from "./project.js";
import { listen, detach, sampleAudio, levels } from "./spectrum.js";
let recording, projectAudio, loadId = 0;
import {
  append,
  restore,
  resetPath,
  path,
  draw,
  setSkin,
  setGain,
  radius,
  speed,
  setSpeed,
} from "./scene.js";
const $ = (id) => document.getElementById(id);
const skinChoices = document.querySelectorAll("[data-skin]");
function chooseSkin(name) {
  const skin = name === "yiluo" ? name : "original";
  setSkin(skin);
  for (const select of skinChoices) select.value = skin;
}
for (const select of skinChoices) {
  select.add(new Option("原版", "original"));
  select.add(new Option("伊洛", "yiluo"));
  select.onchange = () => {
    chooseSkin(select.value);
    try { localStorage.setItem("orbitRoad.skin", select.value); } catch {}
  };
}
let savedSkin;
try { savedSkin = localStorage.getItem("orbitRoad.skin"); } catch {}
chooseSkin(savedSkin);
let kind,
  video,
  mode = 0,
  time = 0,
  silentPaused = false,
  lastFrame,
  unwrapped = 0,
  origin,
  rect,
  frameId;
const sampler = document.createElement("canvas");
sampler.width = 4;
sampler.height = 1;
const ctx = sampler.getContext("2d", { willReadFrequently: true });
function decode() {
  const [x, y, w, h] = rect;
  const offset = Math.max(1, Math.round(w * 0.0026)),
    size = Math.min(3, offset);
  for (let i = 0; i < 4; i++) {
    ctx.drawImage(
      video,
      x + (i % 2 ? w - offset : offset) - size / 2,
      y + (i > 1 ? h - offset : offset) - size / 2,
      size,
      size,
      i,
      0,
      1,
      1,
    );
  }
  const data = ctx.getImageData(0, 0, 4, 1).data;
  let n = 0;
  for (let i = 0; i < 16; i++)
    if (i % 4 !== 3) {
      if (data[i] > 83 && data[i] < 172) return null;
      n = n * 2 + Number(data[i] >= 128);
    }
  return (n * 360) / 4096;
}
// Both the video frame and road use the inverse V2 rotation (positive right).
function alignVideo() {
  if (!rect || video.readyState < 2) return null;
  const raw = decode();
  if (raw === null) return null;
  const correction = -raw;
  $("videoFrame").style.rotate = correction + "deg";
  return correction;
}
function layoutVideo() {
  const [x, y, w, h] = rect;
  const diagonal = Math.hypot(w, h);
  const frame = $("videoFrame");
  frame.style.width = (100 * w / diagonal) + "%";
  frame.style.height = (100 * h / diagonal) + "%";
  Object.assign(video.style, {
    width: (100 * video.videoWidth / w) + "%",
    height: (100 * video.videoHeight / h) + "%",
    left: (-100 * x / w) + "%",
    top: (-100 * y / h) + "%",
  });
  alignVideo();
}
function sample(t, correction) {
  if (correction === null || t <= lastFrame) return;
  if (!path.length) {
    origin = kind === "file" ? 0 : t;
    unwrapped = unwrapDegrees(correction);
    append(unwrapped);
    lastFrame = origin;
  }
  const target = unwrapDegrees(correction, unwrapped);
  const delta = target - unwrapped;
  while (path.length / 60 <= t - origin) {
    let u = (path.length / 60 + origin - lastFrame) / (t - lastFrame);
    append(unwrapped + delta * Math.max(0, u));
  }
  lastFrame = t;
  unwrapped = target;
  time = t - origin;
  $("status").textContent = kind === "live" ? "实时捕获" : "录像播放";
}
// Only the demo and audio-free replay need a separate playback clock.
let playRequest = 0;
function isPaused() {
  if (currentRace()) return currentRace().paused;
  return video ? video.paused || video.ended : silentPaused;
}
function syncButton() {
  const button = $("play");
  const icon = isPaused() ? "▶" : "Ⅱ";
  if (button.textContent !== icon) button.textContent = icon;
}
function stopPlayback() {
  playRequest++;
  video?.pause();
  detach();
  silentPaused = true;
}
function resetPlayback() {
  stopPlayback();
  time = 0;
  if (video && !video.srcObject) {
    // Discard queued samples and pending seeks, retaining the project URL.
    video.preload = "metadata";
    video.load();
  }
}
function disconnect() {
  stopPlayback();
  recording = projectAudio = null;
  beatTask = gemCache = null;
  accents = [];
  $("pip").classList.remove("audioOnly");
  if (!video) return;
  let old = video;
  video = null;
  old.cancelVideoFrameCallback?.(frameId);
  old.srcObject?.getTracks().forEach((t) => t.stop());
  const url = old.src;
  old.onended = old.onloadeddata = old.onerror = null;
  old.srcObject = null;
  old.removeAttribute("src");
  old.load();
  if (url) URL.revokeObjectURL(url);
  old.remove();
  $("pip").hidden = true;
}
// Use the same discrete options as paving and project import.
const sliders = ["gain", "speed"].map((name) => {
  const select = $(name);
  const range = $(name + "Range");
  const output = $(name + "Readout");
  range.max = select.options.length - 1;
  function sync(visible) {
    range.parentElement.hidden = !visible;
    range.value = select.selectedIndex;
    output.value = select.selectedOptions[0].text;
    range.setAttribute("aria-valuetext", output.value);
  }
  range.oninput = () => {
    select.selectedIndex = range.valueAsNumber;
    sync(true);
    if (name === "gain") setGain(parseFloat(select.value));
    else setSpeed(Number(select.value));
  };
  return { sync };
});
let trackName = "星环练习航线";
function screen(home) {
  document.body.classList.remove("cleanView");
  document.body.classList.toggle("home", home);
  document.body.classList.toggle(
    "editing",
    !home && (kind === "file" || kind === "live"),
  );
  const editing = kind === "replay" || kind === "demo";
  $("hideUI").hidden = home || (!editing && !recording);
  $("toggleVideo").hidden = home || !recording;
  $("gainControl").hidden = editing;
  $("speedControl").hidden = kind !== "file";
  for (const slider of sliders) slider.sync(editing);
  if (kind === "replay" && $("leave").open) $("leave").close();
  $("live").hidden = kind !== "live";
  $("pageName").textContent =
    kind === "file" ? "录像铺路" : kind === "live" ? "实时铺路" : "轨道预览与编辑";
  $("trackName").textContent = trackName;
  $("routeLabel").textContent = trackName;
  $("begin").hidden = kind !== "file";
  if (home) {
    $("trackStats").textContent =
      stamp(total()) +
      "　" +
      ((total() * speed) / 1000).toFixed(2) +
      " km　" +
      speed +
      " m/s";
    view(0);
  }
}
function goHome() {
  $("play").disabled = false;
  resetPlayback();
  silentPaused = kind !== "demo";
  screen(true);
}
$("home").onclick = () => {
  if (kind === "live" || kind === "file") {
    if (kind === "file") video.pause();
    $("leave").showModal();
    return;
  }
  goHome();
};
$("discard").onclick = () => {
  $("leave").close();
  demo();
};
$("stay").onclick = () => $("leave").close();
$("guide").onclick = () => message("");
$("expand").onclick = () => $("full").click();
$("raceHere").onclick = () => $("challenge").click();
$("watch").onclick = () => {
  playRequest++;
  video?.pause();
  silentPaused = true;
  if (video) video.currentTime = 0;
  if (recording && !video.seeking) alignVideo();
  time = 0;
  screen(false);
  update(0);
};
$("build").onclick = () => {
  $("capture").disabled = !navigator.mediaDevices?.getDisplayMedia;
  $("builder").showModal();
};
$("capture").onclick = () => {
  $("builder").close();
  $("live").click();
};
$("begin").onclick = () => {
  if (!$("play").disabled) {
    $("play").click();
  }
};
function setKind(k) {
  kind = k;
  offerRace(k === "replay" || k === "demo");
  time = 0;
  silentPaused = false;
  lastFrame = -Infinity;
  resetPath();
  $("speedControl").hidden = k !== "file";
  setSpeed(DEFAULT_SPEED);
  setGain(DEFAULT_GAIN);
  $("gain").value = DEFAULT_GAIN + "×";
  $("speed").value = String(speed);
  $("export").hidden = true;
  $("saveProject").hidden = true;
  $("source").hidden = !video;
  $("reset").hidden = k === "demo";
  $("live").textContent = k === "live" ? "结束捕获" : "◎　实时捕获";
  $("seek").disabled = !!video;
  $("play").disabled = k === "live";
  $("play").style.visibility = k === "live" ? "hidden" : "";
  view(0);
}
async function demo() {
  disconnect();
  const ticket = ++loadId;
  $("trackName").textContent = "正在载入示例赛道…";
  $("trackStats").textContent = "";
  $("challenge").disabled = $("watch").disabled = $("reset").disabled = true;
  document.body.classList.add("home");
  document.body.classList.remove("editing");
  try {
    const response = await fetch("./sample.orbit");
    if (!response.ok) throw Error("示例赛道暂时不可用");
    const file = await response.blob();
    if (ticket === loadId) await loadProject(file, ticket, true);
  } catch (error) {
    if (ticket === loadId) {
      console.warn(error);
      fallbackDemo();
    }
  } finally {
    $("challenge").disabled = $("watch").disabled = $("reset").disabled = false;
  }
}
function fallbackDemo() {
  disconnect();
  setKind("demo");
  for (let i = 0; i <= 7200; i++) {
    let t = i / 60;
    append(
      72 * Math.sin(t * 1.08 + 0.38) +
        40 * Math.sin(0.38 * t) +
        21 * Math.cos(t * 2.2),
    );
  }
  $("status").textContent = "模拟飞行";
  trackName = "星环练习航线";
  screen(true);
}
function finish() {
  if (kind === "file") {
    if (path.length) {
      const end = video.currentTime;
      while (total() < end) append(unwrapped);
    }
    stopPlayback();
  } else disconnect();
  kind = "replay";
  offerRace(path.length > 30);
  $("speedControl").hidden = true;
  $("export").hidden = path.length < 2;
  $("saveProject").hidden = !recording || path.length < 2;
  silentPaused = true;
  time = Math.max(0, (path.length - 1) / 60);
  $("source").hidden = true;
  $("live").textContent = "◎　实时捕获";
  $("play").disabled = $("seek").disabled = false;
  $("play").style.visibility = "";
  $("status").textContent = "轨道预览";
  screen(false);
  view(1);
  update(0);
  if (!time) message("没有读到连续的色块，请检查直播模式和画面边界。");
}
function message(s) {
  $("error").textContent = s;
  $("box").showModal();
}
function restart() {
  resetPath();
  lastFrame = -Infinity;
  time = 0;
  $("status").textContent = kind === "file" ? "等待播放" : "等待 V2 色块";
}
async function start(v, k, file) {
  loadId++;
  disconnect();
  video = v;
  recording = file;
  setKind(k);
  trackName = file?.name || "实时航线";
  screen(false);
  v.muted = k === "live" && !v.srcObject.getAudioTracks().length;
  $("pip").hidden = false;
  $("videoFrame").append(v);
  $("videoFrame").style.rotate = "0deg";
  showVideo(true);
  $("sound").disabled = v.muted;
  $("sound").textContent = v.muted ? "未共享音频" : "静音";
  v.playbackRate = 1;
  v.playsInline = true;
  v.onended = () => {
    if (video === v && kind !== "replay") finish();
  };
  if (v.srcObject) v.srcObject.getVideoTracks()[0].onended = v.onended;
  try {
    if (k === "file") {
      $("play").disabled = $("source").disabled = true;
      $("status").textContent = "读取录像中";
      v.preload = "auto";
      if (v.readyState < 2) {
        await new Promise((resolve, reject) => {
          v.onloadeddata = resolve;
          v.onerror = () => reject(v.error);
        });
      }
    } else {
      if (v.srcObject.getAudioTracks().length) {
        try {
          listen(v);
        } catch (e) {
          console.warn("共享音频分析不可用", e);
        }
      }
      await v.play();
    }
    if (video !== v) return;
    $("source").disabled = false;
    $("play").disabled = k === "live";
    rect = [0, 0, v.videoWidth, v.videoHeight];
    restart();
    layoutVideo();
    v.addEventListener("seeked", () => {
      if (video === v && !currentRace()) alignVideo();
    });
    function next(now, meta) {
      if (video !== v) return;
      if (kind !== "replay") {
        const correction = alignVideo();
        if (!isPaused()) sample(meta.mediaTime, correction);
      } else if (!currentRace() && !document.body.classList.contains("home")) {
        alignVideo();
      }
      frameId = v.requestVideoFrameCallback(next);
    }
    frameId = v.requestVideoFrameCallback(next);
  } catch (e) {
    if (video === v) {
      demo();
      message("无法读取视频，请检查浏览器和录像格式。" + e.message);
    }
  }
}
$("file").onclick = () => $("upload").click();
$("upload").onchange = (e) => {
  let f = e.target.files[0];
  if (!f) return;
  let v = document.createElement("video");
  v.src = URL.createObjectURL(f);
  $("builder").close();
  start(v, "file", f);
  e.target.value = "";
};
$("live").onclick = async () => {
  if (kind === "live") return finish();
  try {
    let stream = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: 60 },
      audio: true,
    });
    let v = document.createElement("video");
    v.srcObject = stream;
    start(v, "live");
  } catch (e) {
    message(
      "未获取投屏窗口，请使用支持窗口共享的桌面浏览器并允许屏幕录制。" +
        e.message,
    );
  }
};
let selection, anchor;
const canvas = $("preview"),
  pen = canvas.getContext("2d");
function preview() {
  pen.drawImage(video, 0, 0);
  pen.strokeStyle = "#57ffff";
  pen.lineWidth = 4;
  pen.strokeRect(...selection);
}
$("source").onclick = () => {
  if (!video?.videoWidth) return;
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  selection = rect;
  preview();
  $("crop").showModal();
};
function point(e) {
  const b = canvas.getBoundingClientRect();
  return [
    Math.round(
      canvas.width * Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)),
    ),
    Math.round(
      canvas.height * Math.min(1, Math.max(0, (e.clientY - b.top) / b.height)),
    ),
  ];
}
canvas.onpointerdown = (e) => {
  anchor = point(e);
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove = (e) => {
  if (!anchor || !video) return;
  let [x, y] = anchor,
    [a, b] = point(e);
  selection = [
    Math.min(x, a),
    Math.min(y, b),
    Math.abs(x - a),
    Math.abs(y - b),
  ];
  preview();
};
canvas.onpointerup = canvas.onpointercancel = () => (anchor = null);
$("clear").onclick = () => {
  selection = [0, 0, canvas.width, canvas.height];
  if (video) preview();
};
$("apply").onclick = () => {
  if (selection[2] < 32 || selection[3] < 32) return;
  $("crop").close();
  if (video) {
    rect = selection;
    layoutVideo();
    restart();
    if (kind === "file") {
      playRequest++;
      video.pause();
      video.currentTime = 0;
    }
  }
};
function view(i) {
  mode = i;
  Array.from($("views").children).forEach((b, j) => {
    b.classList.toggle("active", i === j);
    b.onclick = () => view(j);
  });
}
function showVideo(visible) {
  $("pip").classList.toggle("videoOff", !visible);
  $("toggleVideo").textContent = visible ? "隐藏小窗" : "显示小窗";
  $("toggleVideo").setAttribute("aria-pressed", String(visible));
}
$("toggleVideo").onclick = () => showVideo($("pip").classList.contains("videoOff"));
$("hideUI").onclick = () => document.body.classList.add("cleanView");
$("space").addEventListener("click", () => document.body.classList.remove("cleanView"));
$("help").onclick = () => message("");
$("reset").onclick = demo;
$("speed").onchange = (event) => {
  if (kind !== "file") return;
  setSpeed(Number(event.target.value));
};
function roadData() {
  if (kind !== "replay" || path.length < 2) return;
  // Each row describes the centerline at index / sampleHz in source time.
  const road = {
    format: "OrbitRoad",
    version: 1,
    sampleHz: 60,
    horizontalMetersPerSecond: speed,
    widthMeters: 8,
    upAxis: "Y",
    sensitivity: parseFloat($("gain").value),
    columns: [
      "xMeters",
      "yMeters",
      "zMeters",
      "headingRadians",
      "steeringDegrees",
    ],
    points: path.map((p) =>
      [p.x, p.y, p.z, p.a, p.angle].map((n) => Number(n.toFixed(6))),
    ),
  };
  return road;
}
$("export").onclick = () =>
  download(
    new Blob([JSON.stringify(roadData())], { type: "application/json" }),
    ".json",
  );
function download(file, extension) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = "OrbitRoad-" + Date.now() + extension;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
$("saveProject").onclick = async () => {
  const button = $("saveProject"),
    current = video;
  const road = roadData();
  if (!road || !current) return;
  button.disabled = true;
  button.textContent = "提取音轨…";
  try {
    const audio = projectAudio || (await extractAudio(recording));
    if (current !== video) return;
    projectAudio = audio;
    download(pack(road, audio), ".orbit");
  } catch (e) {
    if (current === video) message("工程导出失败。" + e.message);
  } finally {
    button.disabled = false;
    button.textContent = "导出工程";
  }
};
$("openProject").onclick = () => $("projectFile").click();
$("projectFile").onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    await loadProject(file, ++loadId);
  } catch (e) {
    message("工程导入失败。" + e.message);
  }
};
async function loadProject(file, ticket, sample = false) {
  const { road, audio, player } = await unpack(file);
  const gain = Array.from($("gain").options).find(
    (o) => parseFloat(o.value) === road.sensitivity,
  );
  if (
    !gain ||
    !Array.from($("speed").options).some(
      (o) => Number(o.value) === road.horizontalMetersPerSecond,
    )
  ) {
    URL.revokeObjectURL(player.src);
    throw Error("工程参数无效。");
  }
  if (ticket !== loadId) {
    URL.revokeObjectURL(player.src);
    return;
  }
  disconnect();
  setKind("replay");
  video = player;
  projectAudio = audio;

  $("gain").value = gain.value;
  setGain(road.sensitivity);
  setSpeed(road.horizontalMetersPerSecond);
  $("speed").value = String(speed);
  restore(road.points);
  $("pip").hidden = false;
  $("pip").classList.add("audioOnly");
  $("sound").disabled = false;
  $("sound").textContent = "静音";
  $("export").hidden = $("saveProject").hidden = false;
  $("status").textContent = "工程预览";
  $("reset").hidden = sample;
  trackName = sample ? "GALACTIC WARZONE" : file.name.replace(/\.orbit$/i, "");
  screen(true);
  update(0);
}
$("full").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
$("gain").onchange = (e) => setGain(parseFloat(e.target.value));
$("sound").onclick = () => {
  video.muted = !video.muted;
  $("sound").textContent = video.muted ? "开启声音" : "静音";
};
$("play").onclick = () => {
  const media = video;
  const request = ++playRequest;
  const race = currentRace();
  if (race) {
    if (race.finished) return;
    if (!race.paused) {
      pauseDriver(true);
      media?.pause();
    } else {
      pauseDriver(false);
      if (media && !media.ended) {
        try {
          listen(media);
        } catch (e) {
          console.warn(e);
        }
        media.play().catch((e) => {
          if (
            request !== playRequest ||
            currentRace() !== race ||
            race.finished
          )
            return;
          pauseDriver(true);
          if (e.name !== "AbortError") message(e.message);
        });
      }
    }
    syncButton();
    return;
  }
  if (!media) {
    if (time >= total()) time = 0;
    silentPaused = !silentPaused;
  } else if (!isPaused()) {
    media.pause();
  } else {
    try {
      listen(media);
    } catch (e) {
      console.warn("音频分析初始化失败", e);
    }
    if (media.ended) media.currentTime = 0;
    media.play().catch((e) => {
      if (request !== playRequest || video !== media) return;
      syncButton();
      if (e.name !== "AbortError") message(e.message);
    });
  }
  syncButton();
};
$("seek").oninput = (e) => {
  time = Number(e.target.value);
  if (video) video.currentTime = time;
};
const total = () => Math.max(0, (path.length - 1) / 60);
const stamp = (t) =>
  [Math.floor(t / 60), Math.floor(t % 60)]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
let beatTask, gemCache, accents = [];
function trackBeats() {
  if (!projectAudio && !recording) return Promise.resolve([]);
  if (!beatTask) {
    const file = recording, source = projectAudio;
    const task = (async () => {
      const audio = source || await extractAudio(file);
      if (file && file === recording) projectAudio = audio;
      return detect(audio);
    })();
    beatTask = task;
    task.then((beats) => {
      if (task === beatTask) {
        accents = beats;
        gemCache = null;
      }
    }, () => {}); // Keep evenly spaced gems if decoding fails.
  }
  return beatTask;
}
function previewGems(cursor, growing, race) {
  const counter = $("replayGems");
  const visible = !race && $("showGems").checked &&
    !document.body.classList.contains("home");
  counter.hidden = !visible || growing;
  if (!visible) return null;
  if (!beatTask && (projectAudio || recording)) trackBeats();
  const duration = growing ? video?.duration : total();
  if (!Number.isFinite(duration)) {
    // The live stream has no known end. Only populate the forecast strip.
    const period = Math.max(1 / 60, Math.min(0.12, 3.2 / speed));
    const gems = [];
    for (let i = Math.max(0, Math.floor((cursor - 0.35) / period) + 1);
      0.35 + i * period <= cursor + 30 / speed; i++)
      gems.push({ time: 0.35 + i * period });
    return { auto: true, at: 0, gems };
  }
  if (!gemCache || gemCache.duration !== duration || gemCache.speed !== speed)
    gemCache = { auto: true, duration, speed, gems: makeGems(duration, speed, accents) };
  // Count from the playback cursor so seeking backwards restores future gems.
  const gems = gemCache.gems;
  let lo = 0, hi = gems.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (gems[mid].time <= cursor) lo = mid + 1;
    else hi = mid;
  }
  gemCache.at = lo;
  if (!growing) {
    const label = "♦ " + lo + " / " + gems.length;
    if (counter.textContent !== label) counter.textContent = label;
  }
  return gemCache;
}
function update(dt) {
  const race = raceFrame();
  if (race) time = race.s / speed;
  else if (!video && !silentPaused) {
    time += Math.max(0, dt);
    if (time >= total()) {
      if (kind === "demo") time = 0;
      else {
        time = total();
        silentPaused = true;
      }
    }
  }
  if (!race && video && kind !== "live") time = video.currentTime;
  const cursor = time;
  const paused = isPaused();
  if (kind === "file") {
    const action = !paused ? "暂停铺路" : cursor > 0 ? "继续铺路" : "开始铺路";
    if ($("begin").textContent !== action) $("begin").textContent = action;
  }
  $("raceHere").hidden = $("challenge").hidden;
  $("begin").disabled = $("play").disabled;
  $("paving").hidden = !((kind === "file" && !paused) || kind === "live");
  sampleAudio(video && !video.muted, paused);

  const growing = kind === "file" || kind === "live";
  draw(
    cursor,
    race ? 0 : mode,
    growing,
    !!race || document.body.classList.contains("home") || $("showShip").checked,
    race,
    previewGems(cursor, growing, race),
  );
  const deg =
    path[Math.min(path.length - 1, Math.floor(cursor * 60))]?.angle || 0;
  $("angle").textContent = deg.toFixed(1) + "°";
  $("radius").textContent =
    Math.abs(deg) < 0.01 ? "∞" : radius(deg).toFixed(1) + " m";
  $("length").textContent = ((cursor * speed) / 1000).toFixed(2) + " km";
  $("elapsed").textContent = race ? clockText(race.elapsed) : stamp(time);
  let end =
    video && kind !== "live" && Number.isFinite(video.duration)
      ? video.duration
      : total();
  if (race) end = total();
  $("duration").textContent = race
    ? Math.floor((100 * time) / (end || 1)) + "%"
    : kind === "live"
      ? "LIVE"
      : stamp(end || 0);
  $("seek").max = end || 1;
  $("seek").value = time;
  $("seek").style.setProperty("--progress", (100 * time) / (end || 1) + "%");
  syncButton();
}
let prev = performance.now();
function loop(now) {
  update((now - prev) / 1000);
  prev = now;
  requestAnimationFrame(loop);
}
window.render_game_to_text = () =>
  JSON.stringify({
    kind,
    mode,
    time,
    paused: isPaused(),
    samples: path.length,
    showShip: $("showShip").checked,
    bass: levels.bass,
    race: raceState(),
    angle: $("angle").textContent,
  });
setupRace({
  home: goHome,
  media: () => video,
  beats: trackBeats,
  pause() {
    pauseDriver(true);
    playRequest++;
    if (video) video.pause();
    else silentPaused = true;
  },
  reset() {
    resetPlayback();
    $("play").disabled = false;
    view(0);
  },
});
addEventListener("keydown", (e) => {
  if (
    raceState() ||
    document.querySelector("dialog[open]") ||
    e.altKey ||
    e.metaKey ||
    e.ctrlKey
  )
    return;
  if (document.body.classList.contains("home")) {
    const actions = [
      ...document.querySelectorAll(".actions button:not([hidden])"),
    ];
    const i = actions.indexOf(document.activeElement);
    if (["ArrowUp", "ArrowDown"].includes(e.key)) {
      e.preventDefault();
      actions[
        i < 0
          ? 0
          : (i + (e.key === "ArrowUp" ? -1 : 1) + actions.length) %
            actions.length
      ].focus();
    } else if (
      e.key === "Enter" &&
      document.activeElement.tagName !== "BUTTON" &&
      !e.repeat
    )
      $("challenge").click();
  } else if (e.code === "Space" && (kind === "replay" || kind === "demo")) {
    e.preventDefault();
    if (!e.repeat && !e.isComposing) $("play").click();
  } else if (e.key === "Escape") {
    if (document.body.classList.contains("cleanView"))
      document.body.classList.remove("cleanView");
    else $("home").click();
  }
});
window.advanceTime = (ms) => update(ms / 1000);
demo();
requestAnimationFrame(loop);
