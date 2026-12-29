// Bake the star field and cloud octaves once, independent of render resolution.
export function sky() {
  const c = document.createElement("canvas"),
    g = c.getContext("2d"),
    w = (c.width = 1920),
    h = (c.height = 1200);
  let seed = 217;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const table = Float32Array.from({ length: 65536 }, rand);
  function noise(x, y) {
    let i = (x | 0) + 256 * (y | 0),
      u = x % 1,
      v = y % 1;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    return (
      (table[i & 65535] * (1 - u) + table[(i + 1) & 65535] * u) * (1 - v) +
      (table[(i + 256) & 65535] * (1 - u) + table[(i + 257) & 65535] * u) * v
    );
  }
  const img = g.createImageData(w, h);
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let n = 0;
      for (let j = 1; j <= 128; j *= 2)
        n += (noise((x * j) / 330, (y * j) / 330) - 0.5) / j ** 0.55;
      let d = (y - 920 + x * 0.43) / 235 + n * 0.86;
      let f = Math.exp(-d * d) * (1 + n) ** 3 * 0.54,
        blue = 0.5 + 0.5 * Math.cos(x / 210 + n);
      img.data[i++] = 4 + f * (104 - 79 * blue);
      img.data[i++] = 8 + f * (41 + 42 * blue);
      img.data[i++] = 27 + f * 149;
      img.data[i++] = 255;
    }
  g.putImageData(img, 0, 0);
  function halo(x, y, r, color) {
    let grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, "transparent");
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 10500; i++) {
    let x = rand() * w,
      y = rand() * h,
      r = rand() ** 7;
    if (i % 2 === 0) y = 920 - x * 0.43 + (rand() + rand() - 1) * 245;
    if (r > 0.93) halo(x, y, 10, "#6ebaff99");
    g.fillStyle = "rgba(214,239,255," + (0.25 + r * 0.75) + ")";
    g.fillRect(x, y, 0.7 + r * 1.6, 0.7 + r * 1.6);
    if (r > 0.993) {
      g.fillRect(x - 6, y, 14, 1);
      g.fillRect(x, y - 6, 1, 14);
    }
  }
  function planet(x, y, r, rings) {
    g.save();
    g.translate(x, y);
    g.rotate(-0.32);
    g.scale(r, r);
    halo(0, 0, 1.55, "#65ceff");
    function ring(a) {
      for (let i = 0; i < 180; i++) {
        g.beginPath();
        g.ellipse(0, 0, 1.29 + i * 0.006, 0.22 + i * 0.001, 0, a, a + Math.PI);
        g.strokeStyle =
          "rgba(206,202,255," +
          rand() * (i < 85 ? 0.65 : i < 98 ? 0.02 : 0.23) +
          ")";
        g.lineWidth = 0.009;
        g.stroke();
      }
    }
    if (rings) ring(Math.PI);
    g.save();
    g.beginPath();
    g.arc(0, 0, 1, 0, 7);
    g.clip();
    let b = g.createRadialGradient(0.33, 0.54, 0.25, 0.33, 0.54, 1.62);
    ["#070920", "#101337", "#242865", "#5169bd", "#a6eaff", "#ffffff"].forEach(
      (s, i) => b.addColorStop([0, 0.47, 0.7, 0.88, 0.97, 1][i], s),
    );
    g.fillStyle = b;
    g.fillRect(-1, -1, 2, 2);
    for (let i = 0; i < 400; i++) {
      g.fillStyle = "rgba(171,182,255," + rand() * 0.045 + ")";
      g.fillRect(-1, rand() * 2 - 1, 2, rand() * 0.035);
    }
    g.restore();
    if (rings) ring(0);
    g.restore();
  }
  planet(1510, 337, 161, true);
  planet(493, 380, 43, false);
  return c;
}
