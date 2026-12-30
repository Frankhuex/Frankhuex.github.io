import { diningRoom } from './interior.mjs'
import { props } from './props.mjs'
// Fixed architectural plan. u is distance across the town, s is a survey
// station along its diagonal. Only authored joints (doors, rotors) animate.
const red = 0xdd3842,
  ivory = 0xffedce,
  gold = 0xe1a554,
  slate = 0x263b53,
  wood = 0x95563e,
  claret = 0x802442,
  blue = 0x407780
const { PI, sin, cos, SQRT1_2: H } = Math
export function environments({ t, at, box, beam, ramp }) {
  props({ t, at, box, beam, ramp })
  const pos = (u, s, h) => [(u + s * 10 * H) * H, h, (u - s * 10 * H) * H]
  function b(u, s, h, w, v, d, c, k = 0, a = 0, p = 0) {
    box(...pos(u, s, h), w, v, d, c, k, a, -PI / 4, p)
  }
  function line(a, c, w, color) {
    beam(pos(...a), pos(...c), w, color)
  }
  function tree(s, u, r, h, leaf) {
    const base = at(s)[1]
    b(u, s, base + h * 0.39, 0.16 * r, h * 0.78, 0.17 * r, wood)
    for (const side of [-1, 1]) {
      line(
        [u, s, base + 0.36 * h],
        [u + side * r * 0.39, s + 0.12 * side, base + 0.72 * h],
        0.105 * r,
        wood,
      )
      b(
        u + side * r * 0.34,
        s + 0.14 * side,
        base + h * (side > 0 ? 0.89 : 0.71),
        r * 0.96,
        r * 0.76,
        r,
        leaf,
        1,
        side * 0.31,
      )
    }
    b(
      u - 0.13 * r,
      s,
      base + h,
      r * 0.88,
      r * 0.66,
      r * 0.8,
      leaf === 0xf69a99 ? 0xffcac0 : 0x97be65,
      1,
    )
  }
  // The facade spans the approach. A split arch leaves the sightline open.
  function portal(s, u, width, color, y, span = 34) {
    if (t < s - 9 || t > s + 5) return
    for (let sign of [-1, 1]) {
      const edge = u + sign * width
      b(
        u + (sign * (width + span)) / 2,
        s,
        y + 3.22,
        span - width,
        7,
        1.35,
        color,
      )
      b(edge, s, y + 3.15, 1.25, 7, 1.85, ivory)
      for (let h of [0.33, 5.86, 6.63]) b(edge, s, y + h, 1.69, 0.32, 2.1, gold)
      // Cut away only the overhead portion once the camera reaches the arch.
      if (t < s - 0.36) {
        line(
          [edge, s, y + 6.68],
          [u + sign * width * 0.43, s, y + 8.6],
          0.78,
          ivory,
        )
        line(
          [u + sign * width * 0.43, s, y + 8.6],
          [u, s, y + 8.86],
          0.75,
          ivory,
        )
      }
      for (let k = 1; k <= 3; k++) {
        const a = edge + sign * k * 4.3
        b(a, s - 0.102, y + 3.61, 2.6, 3.84, 0.18, slate)
        b(a, s - 0.126, y + 3.61, 2.31, 3.53, 0.18, 0xf6c581)
        b(a, s - 0.146, y + 3.61, 0.13, 3.56, 0.14, wood)
        b(a, s - 0.146, y + 4.2, 2.33, 0.12, 0.14, wood)
      }
    }
  }
  function hall(start, end, u, left, right, c, y) {
    if (t < start - 8 || t > end + 5) return
    portal(start, u, start === 62.75 ? 10 : 5.65, c, y)
    const d = (end - start) * 7.071
    for (const x of [left, right]) {
      b(x, (start + end) / 2, y + 3.75, 1.15, 8.2, d, c)
      b(x, (start + end) / 2, y + 6.9, 1.42, 0.26, d, gold)
      b(x, (start + end) / 2, y + 1.35, 1.6, 0.26, d, wood)
      const bays = Math.round(d / 12)
      for (let i = 0; i < bays; i++) {
        let s = start + ((end - start) * (i + 0.5)) / bays
        b(x, s, y + 3.86, 2.02, 7.8, 1.43, ivory)
        b(x, s, y + 7.61, 2.43, 0.58, 1.97, gold)
      }
    }
  }
  // Water is a stationary datum below each cliff, never parented to the camera.
  for (const [s, y, d, c] of [
    [14, -13, 240, 0x49848b],
    [66, -24, 514, 0x1b2540],
    [126, -37, 335, 0x1c6580],
    [183, -49, 490, 0x18334f],
  ])
    b(34, s, y, 310, 1, d, c)
  if (t < 24) {
    tree(1.27, 1, 3.7, 4.4, 0xf69a99)
    tree(2.5, 27, 3.2, 4, 0x6da752)
    b(10, 3, 0.42, 9, 0.11, 6, 0xa9ca7a, 1)
    b(12, 2.7, 0.8, 3.4, 0.22, 1.3, wood)
    b(12, 2.8, 1.33, 3.4, 1.1, 0.2, wood)
    tree(3.8, 18, 5, 6, 0x62894b)
    tree(7.1, 54, 4, 4, 0xf69a99)
    tree(10.9, 66, 6, 6.2, 0xf69a99)
    tree(13.4, 48, 4.8, 4, 0x517f54)
    tree(16, 76, 3, 5, 0x61864a)
    b(34, 9.75, 3.5, 4, 7, 7, 0xeba476)
    b(32, 9.75, 8.5, 9, 1, 8, slate)
    for (let u of [30, 32, 34]) b(u, 9.24, 4.5, 1.3, 2, 0.17, blue)
    b(31, 9.75, 4, 3, 8, 7, 0xe3a065)
    // Country station with a clock tower
    b(48, 14, 3.57, 10, 6.5, 6, 0xe3ad7b)
    b(48, 14, 7, 11, 0.6, 7, wood)
    b(52, 14.2, 5.6, 4, 11, 4.3, ivory)
    b(52, 14.2, 12.7, 6, 4, 6, blue, 2)
    b(52, 13.88, 9, 2.9, 2.9, 0.25, slate, 1)
    line([52, 13.85, 9], [52, 13.85, 10], 0.12, ivory)
    line([52, 13.85, 9], [52.72, 13.85, 8.77], 0.11, ivory)
  }
  if (t > 10 && t < 32) diningRoom(box, t)
  const manor = at(31)[1]
  hall(29.8, 38.4, 59, 46, 79, 0x49223d, manor)
  if (t > 23 && t < 41) {
    for (let side of [-1, 1]) {
      const u = 59 + side * (2.53 + 5.3 * ramp(27, 29))
      for (let k = -3; k <= 3; k++)
        b(u + k * 0.76, 29.6, manor + 2.4, 0.11, 4.8, 0.13, gold)
      for (let h of [0.8, 3.8]) b(u, 29.6, manor + h, 5.02, 0.16, 0.15, gold)
    }
    // A concert grand with an open lid and bench
    for (let x of [49, 54]) b(x, 34, manor + 1.38, 0.38, 2.8, 0.55, slate)
    b(51.5, 34.2, manor + 2.8, 6.8, 0.9, 5, 0x211a2a)
    b(51.5, 34.3, manor + 4.28, 6.8, 0.2, 5, 0x261b33, 0, 0, -0.52)
    for (let n = -9; n <= 9; n++)
      b(51.5 + n * 0.33, 33.79, manor + 3, 0.3, 0.2, 1.1, ivory)
    b(51.5, 33.32, manor + 0.76, 3, 1.52, 1.45, wood)
  }
  if (t > 32 && t < 60) {
    // Unequal city blocks below the observatory bridge.
    for (let [x, s, w, h, d] of [
      [41, 40, 15, 18, 31],
      [78, 43, 12, 25, 19],
      [39, 46, 10, 22, 21],
      [50, 47, 6, 13, 14],
      [70, 49, 9, 17, 33],
      [28, 50, 22, 15, 15],
      [87, 47, 15, 20, 28],
    ]) {
      b(x, s, -24 + h / 2, w, h, d, slate)
      for (let n = 1; n < 5; n++)
        b(
          x,
          s,
          -24 + h - n * 2.5,
          w + 0.09,
          0.38,
          d + 0.09,
          n === 3 ? gold : blue,
        )
    }
    const m = '---.. ----. -. -.... ....- .--'
      .split('')
      .map((c) => (c === '-' ? '1110' : c === '.' ? '10' : '00'))
      .join('')
    if (m[Math.floor((t - 40) * 6)] === '1')
      b(51, 46, 2, 1.46, 2.25, 1.46, gold, 3)
  }
  if (t > 46 && t < 65) {
    for (let [x, z, w, a] of [
      [295, 236, 21, -0.18],
      [303, 254, 19, -1.18],
      [343, 230, 32, 0.21],
    ]) {
      box(x, manor + 2.4, -z, 0.5, 4.8, w, 0x244052, 0, 0, a)
      box(x, manor + 4.95, -z, 0.7, 0.31, w, gold, 0, 0, a)
    }
  }
  const theatre = (s, u, end, y) => {
    hall(s, end, u, u - 22, u + 21, claret, y)
    if (t < s - 7 || t > end + 3) return
    // Balcony boxes are part of the theatre walls.
    for (let sign of [-1, 1]) {
      let x = u + sign * 18.6
      b(x, (s + end) / 2, y + 3.88, 4.7, 0.59, (end - s) * 7, wood)
      b(
        x - sign * 2,
        (s + end) / 2,
        y + 4.63,
        0.24,
        1.28,
        (end - s) * 7,
        claret,
      )
      b(x - sign * 2, (s + end) / 2, y + 5.32, 0.28, 0.13, (end - s) * 7, gold)
    }
  }
  theatre(62.75, 62, 84.7, manor + 0.26)
  if (t > 83 && t < 103) {
    b(31, 92, manor + 2.5, 0.8, 5, 22, 0x316670)
    b(31, 92, manor + 5, 1.5, 0.35, 23, wood)
    b(49, 96, manor + 1.1, 9, 2.2, 3, 0x2b5263)
  }
  if (t > 95 && t < 116) {
    b(17, 105, manor + 1, 1.2, 2, 23, slate)
    b(17, 105, manor + 5, 0.18, 10, 0.22, ivory)
    b(17, 105, manor + 10, 1, 1, 1, red, 1)
  }
  if (t > 106 && t < 166) {
    // Fixed glacier ridges and a wind-scoured ice shelf.
    for (const [u, s, w, h, d] of [
      [-13, 114, 34, 16, 42],
      [44, 117, 24, 19, 38],
      [-2, 125, 28, 24, 47],
      [54, 130, 29, 17, 61],
      [1, 136, 41, 31, 43],
      [65, 142, 33, 25, 44],
      [18, 150, 30, 16, 35],
      [72, 157, 38, 21, 48],
    ]) {
      const base = at(s)[1] - 9
      b(u, s, base, w, 17, d, 0x649cb5, 1)
      b(u, s, base + h * 0.42, w, h, d, 0x9ac5d8, 2, 0.14)
      b(
        u - 0.35,
        s,
        base + h * 0.78,
        w * 0.39,
        h * 0.32,
        d * 0.39,
        0xe8fcfa,
        2,
        0.14,
      )
    }
    const h = at(134)[1]
    // A lone survey tent and its guy ropes
    for (let sign of [-1, 1]) {
      b(
        42 + sign * 1.52,
        134,
        h + 1.62,
        4.52,
        0.17,
        6,
        0xe68a38,
        0,
        -sign * 0.79,
      )
      line([42, 134, h + 3.17], [42 + sign * 4.65, 133.4, h], 0.06, slate)
    }
    b(42, 134, h + 1.61, 0.11, 3.3, 6.06, wood)
  }
  if (t > 195) {
    const y = at(207)[1]
    for (const u of [-13, 13]) {
      b(u, 208.6, y + 5.4, 4.5, 10.8, 1.6, claret)
      b(u, 208.6, y + 1, 5, 2, 2, wood)
      b(u, 208.6, y + 10.6, 5, 0.4, 2, gold)
    }
    b(0, 209, y + 6.5, 34, 13, 0.6, 0x4b1832)
  }
  const lab = at(170)[1]
  if (t > 161 && t < 191) {
    for (let side of [-1, 1]) {
      const x = 24 + side * 16
      b(x, 176.7, lab + 2.72, 1.1, 5.5, 138, slate)
      for (let j = 0; j < 2; j++)
        b(x - side, 176.7, lab + 3.2 + j, 0.68, 0.66, 138, j ? red : blue)
      b(
        26 + side * (4.6 + 3 * ramp(165, 167)),
        167,
        lab + 2.7,
        9.1,
        5.6,
        0.48,
        blue,
      )
    }
  }
  if (t > 162 && t < 193) {
    b(33, 179, lab + 1, 6, 2, 16, slate)
    for (let j = 0; j < 3; j++) {
      b(34, 178.32 + j * 0.68, lab + 3.2, 1, 2.45, 3.92, 0x172633)
      b(33.45, 178.32 + j * 0.68, lab + 3.2, 0.14, 1.83, 3.38, 0x74ced9)
    }
    for (let u of [13, 15]) b(u, 182, lab + 1.75, 1.3, 3.5, 9, blue)
  }
  theatre(189, 25, 199.9, lab + 0.26)
}
