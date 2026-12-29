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
export function newRun(path, speed, beats) {
  let peak = 0;
  for (let i = 1; i < path.length; i++)
    peak = Math.max(peak, Math.abs(path[i].a - path[i - 1].a));
  return {
    gems: makeGems((path.length - 1) / 60, speed, beats),
    at: 0,
    score: 0,
    x: 0,
    yaw: 0,
    frame: 0,
    steer: 0,
    lastHit: -1,
    turn: Math.max(peak * 1.32, speed / 60 / 55),
  };
}
// Step every crossed sample to avoid skipping pickups on slower displays.
export function drive(run, path, speed, time, tilt, sensitivity) {
  const goal = Math.min(path.length - 1, Math.floor(time * 60));
  const input = clamp(
    (Math.sign(tilt) * Math.max(0, Math.abs(tilt) - 3) * sensitivity) / 47,
    1,
  );
  while (run.frame < goal) {
    const i = ++run.frame;
    run.steer += (input - run.steer) * 0.24;
    const bend = path[i].a - path[i - 1].a;
    run.yaw = clamp(
      (run.yaw + run.steer * run.turn - bend) * Math.exp(-speed / 600),
      0.43,
    );
    run.x += (Math.sin(run.yaw) * speed) / 60;
    if (Math.abs(run.x) >= 2.15) {
      run.x = clamp(run.x, 2.15);
      run.yaw = 0;
    }
    while (run.at < run.gems.length && run.gems[run.at].time <= i / 60) {
      if (Math.abs(run.x) <= 1.05) {
        run.score++;
        run.lastHit = i / 60;
      }
      run.at++;
    }
  }
}
