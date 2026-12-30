import { seating } from './furnishing.mjs'
const wood = 0x794532,
  walnut = 0x4a2726,
  brass = 0xe2ad5a,
  pearl = 0xfff0cf,
  velvet = 0x9d3042,
  spruce = 0x21615b,
  iron = 0x23354c
// Cutaway dining room. X/Z axes align with the actual right-angle turns.
export function diningRoom(box, t) {
  const b = (x, z, y, w, d, h, c, k = 0) => box(x, y, -z, w, h, d, c, k)
  const wall = (x, z, w, d, h) => {
    b(x, z, h / 2, w, d, h, spruce)
    b(x, z, h, w + 0.13, d + 0.13, 0.16, brass)
  }
  // Street entrance, service exit, glazed north wall and kitchen.
  wall(117.4, 41, 10.8, 0.6, 1.25)
  wall(149.7, 41, 44.6, 0.6, 1.25)
  wall(112, 67, 0.6, 52, 1.26)
  wall(172, 64.75, 0.6, 47.5, 1.25)
  wall(142, 94, 60, 0.6, 5.4)
  for (const x of [122.7, 127.3]) {
    wall(x, 41, 0.7, 0.85, 1.48)
    b(x, 41, 1.98, 1, 1, 0.95, pearl, 1)
  }
  for (let x = 118; x < 170; x += 9) {
    b(x, 93.62, 3.35, 7.3, 0.18, 3.32, pearl)
    b(x, 93.5, 3.35, 6.92, 0.15, 3.02, 0x99c1c9)
    b(x, 93.34, 3.35, 0.13, 0.16, 3.17, spruce)
    b(x, 93.25, 1.61, 7.9, 0.72, 0.23, wood)
  }
  // Open galley: tiled work surface, burners, range hood and plate pass.
  b(114.2, 62, 1.04, 3, 34, 2.08, iron)
  b(114.2, 62, 2.12, 3.25, 34, 0.17, pearl)
  for (let z of [51, 53, 56, 58]) {
    b(114.2, z, 2.23, 2.16, 1.63, 0.1, iron)
    b(114.2, z, 2.47, 1.58, 1.4, 0.76, 0x728692, 1)
    b(114.2, z, 2.83, 1.55, 1.36, 0.2, iron, 1)
  }
  b(114.2, 54, 5, 3.9, 10, 0.55, 0x516774)
  b(114.2, 54, 6, 2, 6, 1.65, iron)
  b(118.7, 68, 1, 1.62, 23, 2, wood)
  b(118.7, 68, 2.04, 2, 23, 0.23, pearl)
  for (let j = 0; j < 4; j++)
    b(118.7, 61 + j * 3.7, 2.48, 1.4, 1.4, 0.7, j === 1 ? brass : 0xb4cccf, 1)
  // Cash desk and bakery display by the exit
  b(161, 90, 1, 8.3, 2, 2, wood)
  b(161, 90, 2.07, 8.6, 2.2, 0.23, pearl)
  b(162, 90, 2.55, 1.8, 1.35, 0.81, iron)
  b(159, 90, 2.4, 0.9, 0.9, 0.55, brass, 1)
}
export function furnish(map, t, box) {
  for (const o of map.furniture) {
    if (o.t < t - 4.8 || o.t > t + 6.5) continue
    const { x, z, y, w, d, id, type } = o
    const scale = type === 'lab' || type === 'final' ? 0.48 : 1
    const p = (u, v, h, a, b, c, color, k = 0, angle = 0) =>
      box(x + u, y + h * scale, -z + v, a, c * scale, b, color, k, 0, angle)
    const chair = (u, v, a, b, sign, color) => {
      p(u, v, 0.33, a * 0.86, b * 0.83, 0.65, walnut)
      p(u, v, 0.69, a, b, 0.21, color)
      p(u, v + sign * b * 0.434, 1.01, a, b * 0.13, 0.66, color)
      p(u, v + sign * b * 0.434, 1.36, a, b * 0.15, 0.07, brass)
    }
    if (type === 'dining' || type === 'booth') {
      const big = type === 'dining',
        { w: a, d: b, chairs } = seating(big)
      const cloth = big ? pearl : spruce
      p(0, 0, 0.024, w, d, 0.046, big ? 0xb2754d : wood)
      for (let s of [-1, 1]) {
        p(s * a * 0.36, 0, 0.71, 0.24, b * 0.84, 1.39, wood)
      }
      for (const c of chairs)
        chair(c.u, c.v, c.w, c.d, c.side, big ? velvet : wood)
      p(0, 0, 1.37, a, b, 0.19, wood)
      p(0, 0, 1.49, a + 0.05, b + 0.05, 0.1, cloth)
      p(0, 0, 1.555, 0.54, b + 0.07, 0.044, big ? velvet : brass)
      for (let s of [-1, 1])
        for (let j of big ? [-1, 1] : [1]) {
          const u = s * a * 0.266,
            v = big ? j * 0.62 : 0
          p(u, v, 1.59, 0.79, 0.79, 0.094, big ? 0x819999 : pearl, 1)
          p(u, v, 1.63, 0.63, 0.63, 0.067, pearl, 1)
          p(u + 0.46, v, 1.58, 0.055, 0.57, 0.04, brass)
          if (id % 3 === 1) p(u, v, 1.73, 0.41, 0.27, 0.2, 0xd19142, 1)
        }
      p(0, 0, 1.84, 0.26, 0.26, 0.54, id % 2 ? spruce : brass)
      p(0, 0, 2.16, 0.48, 0.47, 0.38, id % 2 ? velvet : pearl, 1)
    } else if (type === 'seat') {
      if (w > d * 1.4)
        for (let s of [-1, 1]) chair((s * w) / 4, 0, w * 0.48, d, 1, velvet)
      else if (d > w * 1.4) {
        p(0, 0, 0.42, w, d, 0.84, wood)
        p(0, 0, 0.89, w, d, 0.13, pearl)
        p(0, 0, 1.16, 0.85, 0.85, 0.51, brass, 1)
      } else chair(0, 0, w, d, id % 2 ? 1 : -1, velvet)
    } else if (type === 'park' || type === 'orchard') {
      const tall = id % 5 === 0,
        edge = id % 3 === 0
      if (edge) p(0, 0, 0.18, w, d, 0.36, 0xb48a66, 6)
      p(
        0,
        0,
        edge ? 0.51 : 0.28,
        w,
        d,
        edge ? 0.54 : 0.56,
        id % 2 ? 0x49804f : 0x659845,
        6,
      )
      const n = Math.ceil((w * d) / 3)
      for (let j = 0; j < n; j++) {
        const u = 0.38 * w * Math.sin(13 * j + id),
          v = 0.37 * d * Math.cos(j * 17 - id)
        p(
          u,
          v,
          edge ? 0.79 : 0.57,
          0.72,
          0.65,
          0.45,
          edge ? (j % 3 ? 0xf99181 : pearl) : 0x88ab47,
          1,
        )
      }
      if (tall && w > 3 && d > 3) {
        p(0, 0, 1, 0.36, 0.36, 1.9, wood)
        p(0, 0, 2.16, w * 0.69, d * 0.69, 1.98, 0xe99a97, 1)
        p(-0.38, 0.1, 2.86, w * 0.58, d * 0.56, 1.5, 0xffc1b0, 1)
      }
    } else if (type === 'piano') {
      const n = Math.max(1, Math.round(w / 0.86))
      const down = Math.exp(-Math.abs(t - o.t) * 12)
      p(0, 0, 0.18, w, d, 0.36, walnut)
      for (let j = 0; j < n; j++) {
        const u = w * ((j + 0.5) / n - 0.5)
        p(
          u,
          0,
          0.48 - 0.1 * down,
          w / n - 0.036,
          d,
          0.32,
          down > 0.5 ? brass : pearl,
        )
        if ((j + id) % 3)
          p(u, -d * 0.23, 0.72 - 0.1 * down, 0.32, d * 0.53, 0.2, iron)
      }
    } else if (type === 'audience' || type === 'final') {
      const n = Math.max(1, Math.round(w / 1.6)),
        m = Math.max(1, Math.round(d / 1.7))
      for (let i = 0; i < n; i++)
        for (let j = 0; j < m; j++)
          chair(
            w * ((i + 0.5) / n - 0.5),
            d * ((j + 0.5) / m - 0.5),
            (w / n) * 0.96,
            (d / m) * 0.96,
            -1,
            velvet,
          )
    } else if (type === 'ice' || type === 'snow') {
      const h = 0.38 + (id % 6) * 0.094
      p(0, 0, h * 0.36, w, d, h * 0.72, 0x8ecadd, 6)
      p(0, 0, h * 0.76, w * 0.97, d * 0.97, h * 0.52, 0xd6f9ff, 1)
      if (w > 1.5 && id % 4 === 0)
        p(0.15, 0, h * 1.35, w * 0.58, d * 0.65, h * 1.34, 0x80b9cd, 2)
    } else if (type === 'files') {
      if (id % 3 && w >= 2.6) {
        p(0, 0, 0.6, w * 0.87, d * 0.91, 1.2, wood)
        p(0, 0, 1.23, w, d, 0.13, walnut)
        p(-0.41, 0, 1.35, 1.07, 1.44, 0.12, pearl, 0, 0.2)
        p(0.74, 0, 1.51, 0.25, 0.25, 0.59, brass)
        p(0.74, 0, 1.92, 0.85, 0.63, 0.52, spruce, 2)
      } else {
        p(0, 0, 0.7, w, d, 1.4, iron)
        for (let j of [0.34, 1.02]) {
          p(0, d * 0.495, j, w * 0.91, 0.06, 0.53, 0x4e717d)
          p(0, d * 0.524, j, w * 0.27, 0.11, 0.12, brass)
        }
      }
    } else if (type === 'post') {
      p(0, 0, 0.14, 1, 1, 0.28, iron, 1)
      p(0, 0, 0.64, 0.18, 0.18, 1.1, brass)
      p(0, 0, 1.29, 0.47, 0.47, 0.48, brass, 1)
    } else if (type === 'home') {
      if (w > 2.7 && d > 2.7) {
        // Open books, raised spine, facing pages and a silk bookmark.
        p(0, 0, 0.26, w, d, 0.52, id % 2 ? velvet : spruce)
        for (const s of [-1, 1]) {
          p(s * w * 0.247, 0, 0.66, w * 0.475, d * 0.94, 0.35, pearl)
          for (let j = -2; j <= 2; j++)
            p(
              s * w * 0.247,
              j * d * 0.12,
              0.847,
              w * (j === 2 ? 0.22 : 0.35),
              0.055,
              0.016,
              wood,
            )
        }
        p(0.17, d * 0.15, 0.864, 0.15, d * 0.7, 0.04, velvet)
      } else {
        const n = 2 + (id % 3)
        for (let j = 0; j < n; j++) {
          const col = [spruce, velvet, iron, wood][(id + j) % 4]
          p(0, 0, 0.14 + j * 0.31, w, d, 0.28, col)
          p(w * 0.025, 0, 0.14 + j * 0.31, w * 0.946, d * 0.984, 0.18, pearl)
          p(-w * 0.46, 0, 0.14 + j * 0.31, 0.16, d, 0.3, col)
        }
      }
    } else {
      const h = id % 3 === 1 ? 0.68 : 1.12
      p(0, 0, h * 0.5, w, d, h, iron)
      p(0, 0, h, w * 0.96, d * 0.96, 0.12, type === 'lab' ? 0x60919b : 0x888fa0)
      for (const j of [-1, 1])
        p(j * w * 0.32, 0, h + 0.07, 0.08, d, 0.05, brass)
      if (type === 'lab' && w > 2 && id % 3 === 2) {
        p(0, -d * 0.23, h + 0.43, w * 0.65, 0.2, 0.81, iron)
        p(0, -d * 0.23 + 0.13, h + 0.43, w * 0.54, 0.08, 0.64, 0x77e0c9, 4)
      }
    }
  }
}
