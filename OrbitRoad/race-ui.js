import { detect, newRun, drive } from "./racing.js";
import { speed, path } from "./scene.js";
const $ = (id) => document.getElementById(id);
const mobile =
  navigator.maxTouchPoints > 0 &&
  !!window.DeviceMotionEvent &&
  !matchMedia("(pointer: fine)").matches;
const held = new Set();
const keys = ["KeyA", "KeyD", "ArrowLeft", "ArrowRight", "Space", "KeyR"];
function clearKeys() {
  held.clear();
  if (!mobile) tilt = 0;
}
let run = null,
  media,
  zero = null,
  position = null,
  tilt = 0,
  last = 0,
  beats = [],
  session = 0,
  ended = false;
export function offerRace(available) {
  $("challenge").hidden = !available;
}
function motion(e) {
  const g = e.accelerationIncludingGravity;
  if (
    !g ||
    !Number.isFinite(g.x) ||
    !Number.isFinite(g.y) ||
    Math.hypot(g.x, g.y) < 3
  )
    return;
  const now = performance.now(),
    dt = Math.min(0.06, (now - last) / 1000);
  last = now;
  position = (Math.atan2(g.x, -g.y) * 180) / Math.PI;
  if (zero === null) return;
  const measured = ((position - zero + 540) % 360) - 180;
  const rate = e.rotationRate?.alpha;
  const predicted = tilt - (Number.isFinite(rate) ? rate * dt : 0);
  tilt =
    predicted + (measured - predicted) * (Number.isFinite(rate) ? 0.21 : 0.5);
}
function pitch(player, rate) {
  if (!player) return;
  player.preservesPitch = rate === 1;
  if ("webkitPreservesPitch" in player)
    player.webkitPreservesPitch = rate === 1;
  player.playbackRate = rate;
}
export function setupRace(api) {
  $("pilotHint").textContent = mobile
    ? "转动手机，沿中心线收集宝石"
    : "A / D 或 ← / → 转向，空格暂停";
  if (!mobile) {
    $("device").textContent = "键盘驾驶";
    $("raceSetup").querySelector("h2").textContent = "键盘挑战";
    $("raceSetup").querySelector("p").textContent =
      "按 A / D 或 ← / → 转向，松开回正。沿中心线收集红宝石。空格暂停或继续，R 重新开始。";
    $("center").hidden = true;
    $("launch").textContent = "开始驾驶";
    addEventListener("keydown", (e) => {
      if (
        !run ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        !keys.includes(e.code) ||
        document.querySelector("dialog[open]")
      )
        return;
      e.preventDefault();
      if (e.repeat) return;
      if (e.code === "Space") $("play").click();
      else if (e.code === "KeyR") $("retry").click();
      else held.add(e.code);
    });
    addEventListener("keyup", (e) => held.delete(e.code));
    addEventListener("blur", () => {
      clearKeys();
      if (run) api.pause();
    });
  }
  function stop() {
    session++;
    clearKeys();
    removeEventListener("devicemotion", motion);
    zero = position = null;
    tilt = 0;
    if (run) {
      api.pause();
      pitch(media, 1);
      api.reset();
      run = null;
      api.home();
    } else if (document.body.classList.contains("home")) api.home();
    document.body.classList.remove("racing");
    $("racePanel").hidden = true;
    $("raceSetup").close();
    $("seek").disabled = false;
  }
  $("pauseRace").onclick = $("resume").onclick = () => $("play").click();
  addEventListener("keydown", (e) => {
    if (
      run &&
      e.key === "Escape" &&
      !e.repeat &&
      !document.querySelector("dialog[open]")
    )
      $("play").click();
  });
  $("challenge").onclick = async () => {
    api.pause();
    const ticket = ++session;
    media = api.media();
    const hint = $("raceHint");
    $("raceSetup").showModal();
    $("launch").disabled = true;
    if (mobile) {
      hint.textContent = "正在读取手机姿态…";
      const sensor = window.DeviceMotionEvent;
      try {
        if (
          sensor.requestPermission &&
          (await sensor.requestPermission()) !== "granted"
        )
          throw Error();
        if (ticket !== session) return;
        addEventListener("devicemotion", motion);
      } catch {
        hint.textContent = "请允许访问运动传感器，使用 HTTPS 页面重新进入。";
        return;
      }
    }
    hint.textContent = "正在分析音轨…";
    beats = [];
    let note = "";
    try {
      const audio = await api.audio();
      if (audio) beats = await detect(audio);
    } catch {
      note = "音轨分析不可用。";
    }
    if (ticket !== session) return;
    hint.textContent = beats.length
      ? "重音处为大宝石，每颗计 1 分。"
      : note + "使用等距宝石。";
    $("launch").disabled = false;
    if (!mobile) $("launch").focus();
  };
  $("cancelRace").onclick = stop;
  $("raceSetup").oncancel = (e) => {
    e.preventDefault();
    stop();
  };
  $("quitRace").onclick = stop;
  $("launch").onclick = () => {
    if (mobile && (position === null || performance.now() - last > 1000)) {
      $("raceHint").textContent =
        "未读到姿态，请斜握手机，检查运动权限后重试。";
      return;
    }
    zero = position;
    tilt = 0;
    clearKeys();
    ended = false;
    run = newRun(path, speed, beats);
    api.reset();
    pitch(media, Number($("difficulty").value));
    $("raceSetup").close();
    document.body.classList.remove("home", "tuning");
    document.body.classList.add("racing");
    $("seek").disabled = true;
    $("play").click();
  };
  $("center").onclick = () => {
    if (position !== null) {
      zero = position;
      tilt = 0;
    }
  };
  $("retry").onclick = () => {
    if (run) {
      api.pause();
      $("launch").click();
    }
  };
  document.addEventListener("visibilitychange", () => {
    if (run && document.hidden) api.pause();
  });
}
export function raceRate() {
  return run ? Number($("difficulty").value) : 1;
}
export function raceFrame(time, paused) {
  if (!run) return null;
  if (!mobile) {
    const left = held.has("KeyA") || held.has("ArrowLeft");
    const right = held.has("KeyD") || held.has("ArrowRight");
    // The physics step smooths steering every 1/60 s, independent of OS key repeat.
    tilt = 50 * (Number(right) - Number(left));
  }
  ended = media ? media.ended : time >= (path.length - 1) / 60;
  if (!paused || ended)
    drive(
      run,
      path,
      speed,
      ended ? (path.length - 1) / 60 : time,
      tilt,
      Number($("steering").value),
    );
  $("gems").textContent = "♦ " + run.score + " / " + run.gems.length;
  $("gems").classList.toggle("hit", time - run.lastHit < 0.1);
  $("steerMeter").style.setProperty("--turn", 50 + run.steer * 50 + "%");
  $("pilotHint").hidden = time > 3.5 || ended || paused;
  const entering = $("racePanel").hidden && (ended || paused);
  $("racePanel").hidden = !(ended || paused);
  $("phase").textContent = ended ? "FINISH" : "PAUSED";
  $("raceTitle").textContent = ended ? "抵达终点" : "飞行暂停";
  $("resume").hidden = ended;
  $("raceSummary").textContent = ended
    ? "收集率 " +
      Math.round((run.score / Math.max(1, run.gems.length)) * 100) +
      "%"
    : mobile
      ? "斜握手机，左右转向"
      : "A / D 转向，空格继续，R 重来";
  $("result").hidden = false;
  $("result").textContent = "♦ " + run.score + " / " + run.gems.length;
  $("play").disabled = ended;
  if (entering && !mobile) $(ended ? "retry" : "resume").focus();
  return run;
}
export function raceState() {
  return run
    ? { x: run.x, score: run.score, total: run.gems.length, tilt, ended }
    : null;
}
