import { MAX_ROTATION, curvature } from "./steering.js";

// Analyse overlapping Hann windows at 12 kHz. Positive changes in the
// spectrum locate attacks; low frequencies have extra weight.
export function accents(samples) {
  const n = 512,
    hop = 192,
    re = new Float32Array(n),
    im = new Float32Array(n);
  const prev = new Float32Array(n / 2),
    flux = [],
    peaks = [];
  const window = Float32Array.from(
    re,
    (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n),
  );
  const bitrev = Uint16Array.from(re, (_, i) =>
    parseInt(i.toString(2).padStart(9, "0").split("").reverse().join(""), 2),
  );
  const cos = Float32Array.from(re, (_, i) => Math.cos((-2 * Math.PI * i) / n));
  const sin = Float32Array.from(re, (_, i) => Math.sin((-2 * Math.PI * i) / n));
  for (let start = 0; start + n <= samples.length; start += hop) {
    im.fill(0);
    for (let i = 0; i < n; i++) re[bitrev[i]] = samples[start + i] * window[i];
    for (let width = 2; width <= n; width *= 2) {
      for (let a = 0; a < n; a += width)
        for (let j = 0; j < width / 2; j++) {
          const l = a + j,
            r = l + width / 2,
            k = (j * n) / width;
          const x = re[r] * cos[k] - im[r] * sin[k],
            y = re[r] * sin[k] + im[r] * cos[k];
          re[r] = re[l] - x;
          im[r] = im[l] - y;
          re[l] += x;
          im[l] += y;
        }
    }
    let score = 0;
    for (let k = 2; k < 196; k++) {
      const v = Math.log1p(Math.hypot(re[k], im[k]));
      score += Math.max(0, v - prev[k]) * (k < 11 ? 4 : 1);
      prev[k] = v;
    }
    flux.push(score);
  }
  for (let i = 1; i < flux.length - 1; i++) {
    const f = flux[i],
      t = (i * hop + n / 2) / 12000;
    if (f < 0.5 || f < flux[i - 1] || f <= flux[i + 1]) continue;
    const local = flux.slice(Math.max(0, i - 15), i + 16);
    if (f < (1.55 * local.reduce((a, b) => a + b, 0)) / local.length) continue;
    if (peaks.length && t - peaks.at(-1).t < 0.18) {
      if (f <= peaks.at(-1).f) continue;
      peaks.pop();
    }
    peaks.push({ t, f });
  }
  return peaks.map((p) => p.t);
}
export async function detect(blob) {
  const offline = new OfflineAudioContext(1, 1, 12000);
  const buffer = await offline.decodeAudioData(await blob.arrayBuffer());
  return accents(buffer.getChannelData(0));
}
export function makeGems(duration, speed, beats) {
  const period = Math.max(1 / 60, Math.min(0.12, 3.2 / speed)),
    gems = [];
  const anchors = [
    0.35,
    ...beats.filter((t) => t > 0.5 && t < duration - 0.25),
    duration - 0.08,
  ];
  for (let i = 1; i < anchors.length; i++) {
    const a = anchors[i - 1],
      d = anchors[i] - a;
    const n = Math.max(1, Math.round(d / period));
    for (let j = 0; j < n; j++)
      if (d > 0) gems.push({ time: a + (j * d) / n, strong: i > 1 && !j });
  }
  return gems;
}
const clamp = (x, m) => Math.min(m, Math.max(-m, x));
// Road coordinates: s is horizontal centreline distance, x is positive right.
// Heading stays in world coordinates between steering inputs.
export const LIMIT = 4 + 2.25; // Road half-width plus half the wingspan.
const WHEELBASE = 2.6;
export function newRun(path, speed, beats, rate = 1) {
  const top = speed * rate;
  return {
    gems: makeGems((path.length - 1) / 60, speed, beats),
    at: 0,
    score: 0,
    lastHit: -1,
    s: 0,
    x: 0,
    heading: path[0].a,
    yaw: 0,
    steer: 0,
    wheel: 0,
    curvature: 0,
    elapsed: 0,
    carry: 0,
    driveSpeed: top,
    velocity: top,
    top,
    wall: 0,
    finished: false,
  };
}
function angle(path, index) {
  const n = Math.min(index, path.length - 1),
    i = Math.floor(n);
  return path[i].a + (path[Math.ceil(n)].a - path[i].a) * (n - i);
}
// Kinematic bicycle, expressed in the moving road frame. The (1-k*x)
// factor accounts for shorter inside arcs and longer outside arcs.
export function drive(
  r,
  path,
  speed,
  dt,
  tilt,
  sensitivity,
  brake = false,
) {
  const spacing = speed / 60,
    length = (path.length - 1) * spacing;
  const target = clamp(tilt / MAX_ROTATION, 1);
  const step = Math.min(1 / 180, 0.32 / r.top);
  r.carry += dt;
  while (r.carry >= step && !r.finished) {
    r.carry -= step;
    const index = r.s / spacing,
      i = Math.min(path.length - 2, Math.floor(index));
    const k = (path[i + 1].a - path[i].a) / spacing;
    const tangent = angle(path, index);
    r.steer = target;
    const turn = curvature(r.steer * MAX_ROTATION, sensitivity);
    r.curvature = turn;
    r.wheel = Math.atan(WHEELBASE * turn);
    const acceleration = brake ? -1.25 : 0.52;
    r.driveSpeed = Math.max(
      0,
      Math.min(r.top, r.driveSpeed + r.top * acceleration * step),
    );
    const distance = r.driveSpeed * step;
    const midYaw =
      r.heading - tangent + 0.5 * distance * (turn - k / (1 - k * r.x));
    const dx = distance * Math.sin(midYaw);
    const ds =
      (distance * Math.max(0, Math.cos(midYaw))) / (1 - k * clamp(r.x + dx * 0.5, LIMIT));
    const fraction = ds > 0 ? Math.min(1, (length - r.s) / ds) : 1;
    const next = r.x + fraction * dx;
    r.s = Math.min(length, r.s + ds * fraction);
    r.elapsed += step * fraction;
    r.heading += distance * turn * fraction;
    const road = angle(path, r.s / spacing);
    r.yaw = r.heading - road;
    const side = Math.abs(next) >= LIMIT - 1e-8 ? Math.sign(next) : 0;
    r.x = clamp(next, LIMIT);
    // Clamping x blocks only inward motion. ds already includes the
    // tangential projection, so never feed it back into drive speed.
    r.velocity = side * Math.sin(r.yaw) > 0
      ? r.driveSpeed * Math.max(0, Math.cos(r.yaw))
      : r.driveSpeed;
    r.wall = side;
    while (r.at < r.gems.length && r.gems[r.at].time * speed <= r.s) {
      if (Math.abs(r.x) <= 1.05) {
        r.gems[r.at].collected = true;
        r.score++;
        r.lastHit = r.elapsed;
      }
      r.at++;
    }
    r.finished = r.s >= length - 1e-8;
    if (r.finished) r.s = length;
  }
}
