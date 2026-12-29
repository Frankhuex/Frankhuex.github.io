import { newRun, drive } from "./racing.js";
import { MAX_ROTATION, unwrapDegrees } from "./steering.js";
import { speed, path, gain } from "./scene.js";
const $ = (id) => document.getElementById(id);
const mobile =
  navigator.maxTouchPoints > 0 &&
  !!window.DeviceMotionEvent &&
  !matchMedia("(pointer: fine)").matches;
const held = new Set();
const keys = ["KeyS", "ArrowDown", "Space", "KeyR"];
let mouseX = null;
function mouseLocked() {
  return document.pointerLockElement === document.body;
}
function syncMouseLock() {
  if (mobile) return;
  if (!run || run.paused) {
    if (mouseLocked()) document.exitPointerLock();
  } else if (!mouseLocked()) {
    try {
      document.body.requestPointerLock?.()?.catch(() => {});
    } catch {
      // Absolute pointer coordinates remain available without pointer lock.
    }
  }
}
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
  const rate = e.rotationRate?.alpha;
  const predicted = tilt - (Number.isFinite(rate) ? rate * dt : 0);
  const measured = unwrapDegrees(position - zero, predicted);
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
  const steering = $("steering");
  for (const option of $("gain").options)
    steering.add(new Option(option.text, String(parseFloat(option.value))));
  for (const value of [3.5, 4, 4.5, 5])
    steering.add(new Option(value + "×", String(value)));
  steering.value = String(gain);
  $("pilotHint").textContent = mobile
    ? "转动手机转向，按住刹车减速"
    : "鼠标左右转向，S 刹车，空格暂停";
  if (!mobile) {
    $("raceSetup").querySelector("h2").textContent = "鼠标挑战";
    $("raceSetup").querySelector("p").textContent =
      "开始后锁定鼠标，转向条居中时直行，左右移动越远，转弯越急。Esc 解锁并暂停。按住 S 或 ↓ 刹车。空格暂停，R 重来。";
    $("center").hidden = true;
    $("brake").hidden = true;
    $("launch").textContent = "开始驾驶";
    let wasLocked = false;
    document.addEventListener("pointerlockchange", () => {
      const lost = wasLocked && !mouseLocked();
      wasLocked = mouseLocked();
      if (lost && run && !run.paused) api.pause();
      if (wasLocked && (!run || run.paused)) document.exitPointerLock();
    });
    addEventListener("mousemove", (e) => {
      if (!run || run.paused) return;
      if (mouseLocked()) {
        const x = (mouseX ?? innerWidth / 2) + e.movementX;
        mouseX = Math.max(0, Math.min(innerWidth, x));
      } else mouseX = e.clientX;
    });
    document.documentElement.addEventListener("pointerleave", () => {
      if (!mouseLocked()) mouseX = null;
    });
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
      mouseX = null;
      clearKeys();
      if (run) api.pause();
    });
  }
  $("brake").onpointerdown = (e) => {
    e.preventDefault();
    $("brake").setPointerCapture(e.pointerId);
    held.add("KeyS");
  };
  $("brake").onlostpointercapture = () => held.delete("KeyS");
  function stop() {
    session++;
    clearKeys();
    removeEventListener("devicemotion", motion);
    zero = position = null;
    tilt = 0;
    if (run) {
      api.pause();
      pitch(media, 1);
      run = null;
      api.home();
    } else if (document.body.classList.contains("home")) api.home();
    media = null;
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
      !run.paused &&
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
    steering.value = String(gain);
    for (const option of steering.options)
      option.text = option.value + "×" + (Number(option.value) === gain ? "（赛道）" : "");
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
      beats = await api.beats();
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
    mouseX = null;
    tilt = 0;
    clearKeys();
    ended = false;
    run = newRun(path, speed, beats, Number($("difficulty").value));
    run.paused = true;
    api.reset();
    pitch(media, Number($("difficulty").value));
    $("raceSetup").close();
    document.body.classList.remove("home");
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
export function currentRace() {
  return run;
}
export function pauseDriver(paused) {
  if (!run) return;
  run.paused = paused;
  run.previous = performance.now();
  if (paused) {
    clearKeys();
    // Restart replaces the run synchronously and can keep the existing lock.
    queueMicrotask(() => {
      if (!run || run.paused) syncMouseLock();
    });
  } else syncMouseLock();
}
export function clockText(t) {
  const cs = Math.round(t * 100);
  return (
    Math.floor(cs / 6000) +
    ":" +
    String(Math.floor(cs / 100) % 60).padStart(2, "0") +
    "." +
    String(cs % 100).padStart(2, "0")
  );
}
export function raceFrame() {
  if (!run) return null;
  if (!mobile) {
    const x = mouseX === null ? 0 : (2 * mouseX) / innerWidth - 1;
    tilt = MAX_ROTATION * Math.max(-1, Math.min(1, x));
  }
  const now = performance.now();
  if (!run.paused && !run.finished) {
    drive(
      run,
      path,
      speed,
      (now - run.previous) / 1000,
      tilt,
      Number($("steering").value) * (mobile ? 1 : 3),
      held.has("KeyS") || held.has("ArrowDown"),
    );
  }
  run.previous = now;
  ended = run.finished;
  if (ended && !run.paused) {
    media?.pause();
    pauseDriver(true);
  }
  const paused = run.paused,
    time = run.elapsed;
  $("velocity").textContent = Math.round(run.velocity * 3.6) + " km/h";
  $("velocity").classList.toggle("scrape", !!run.wall);
  $("times").hidden = !ended;
  if (ended) {
    const audio = media?.duration;
    const ref = Number.isFinite(audio) ? audio : (path.length - 1) / 60;
    const delta = time - ref;
    $("times").textContent =
      "完赛 " +
      clockText(time) +
      "　" +
      (Number.isFinite(audio) ? "原音频 " : "基准时间 ") +
      clockText(ref) +
      "\n" +
      (Math.abs(delta) < 0.005
        ? "用时相同"
        : (delta > 0 ? "慢 " : "快 ") + Math.abs(delta).toFixed(2) + " 秒");
  }
  $("gems").textContent = "♦ " + run.score + " / " + run.gems.length;
  $("gems").classList.toggle("hit", time - run.lastHit < 0.1);
  $("steerMeter").style.setProperty("--turn", 50 + run.steer * 50 + "%");
  $("pilotHint").hidden = time > 3.5 || ended || paused;
  const entering = $("racePanel").hidden && (ended || paused);
  $("racePanel").hidden = !(ended || paused);
  $("raceTitle").textContent = ended ? "抵达终点" : "飞行暂停";
  $("resume").hidden = ended;
  $("raceSummary").textContent = ended
    ? "收集率 " +
      Math.round((run.score / Math.max(1, run.gems.length)) * 100) +
      "%"
    : mobile
      ? "斜握手机，左右转向"
      : "鼠标左右转向，空格继续，R 重来";
  $("result").hidden = false;
  $("result").textContent = "♦ " + run.score + " / " + run.gems.length;
  $("play").disabled = ended;
  if (entering && !mobile) $(ended ? "retry" : "resume").focus();
  return run;
}
export function raceState() {
  return run
    ? {
        x: run.x,
        score: run.score,
        total: run.gems.length,
        tilt,
        ended,
        elapsed: run.elapsed,
        distance: run.s,
        velocity: run.velocity,
        heading: run.heading,
        wheel: run.wheel,
        wall: run.wall,
      }
    : null;
}
