// Small stage sets. Local +x points across the screen, +z towards the audience.
const black = 0x221f32,
  navy = 0x21425d,
  cream = 0xffefd3,
  red = 0xb73346,
  brass = 0xffc56a,
  skin = 0xffbf94,
  teal = 0x39777a,
  glass = 0x85c7d2,
  wood = 0x88452f,
  hair = 0x482935
const { sin, cos, PI } = Math
export function story({ t, at, box, beam, ramp, pulse }) {
  let center, scale
  function place(s, side, size = 1) {
    center = at(s, side)
    scale = size
    // Elevate the set slightly above the approach to keep overlapping edges distinct.
  }
  function world(x, y, z) {
    return [
      center[0] + (x - z) * scale * Math.SQRT1_2,
      center[1] + y * scale,
      center[2] + (z + x) * scale * Math.SQRT1_2,
    ]
  }
  function block(x, y, z, w, h, d, c, k = 0, a = 0, p = 0) {
    box(...world(x, y, z), w * scale, h * scale, d * scale, c, k, a, -PI / 4, p)
  }
  function stick(a, b, width, c) {
    beam(world(...a), world(...b), width * scale, c)
  }
  function deck(w, d, c) {
    block(0, 0.014, 0, w, 0.028, d, c)
  }
  function actor(x, z, type, face, hand, kneel = 0, walk = 0) {
    const girl = type === 'girl',
      coat = girl ? cream : type === 'brother' ? 0x433745 : navy
    const top = 3.15 - kneel * 0.92,
      head = x + face * kneel * 0.25
    for (const s of [-1, 1]) {
      const foot =
        x +
        s * (0.22 + walk * 0.35) +
        kneel * (s > 0 ? face * 0.67 : -face * 0.61)
      const knee = [
        foot + kneel * face * 0.41,
        0.72 - kneel * (s > 0 ? 0 : 0.49),
        z + 0.08,
      ]
      stick([x + s * 0.16, 1.6 - kneel * 0.66, z], knee, 0.31, black)
      stick(knee, [foot, 0.18, z], 0.25, black)
      block(foot, 0.14, z + 0.08, 0.38, 0.22, 0.61, black, 1)
    }
    block(x, top - 1.12, z, 1.06, 1.54, 0.73, coat, 1)
    if (girl) block(x, top - 1.52, z, 1.5, 1.74, 1.2, cream, 2)
    else {
      block(x, top - 1.06, z + 0.36, 0.32, 1, 0.05, cream)
      block(x, top - 1.03, z + 0.4, 0.13, 0.78, 0.08, red)
    }
    const color = girl ? hair : type === 'brother' ? 0x9394a4 : black
    block(head, top, z, 1.1, 1.2, 1.03, skin, 1)
    block(head, top + 0.22, z - 0.16, 1.24, 1.1, 1.08, color, 1)
    for (let s of [-1, 1]) {
      block(
        head + s * 0.31,
        top + 0.42,
        z + 0.21,
        0.76,
        0.48,
        0.77,
        color,
        1,
        -s * 0.34,
      )
      if (girl)
        block(
          head + s * 0.5,
          top - 0.32,
          z - 0.17,
          0.36,
          1.56,
          0.69,
          hair,
          1,
          s * 0.08,
        )
      block(
        head + s * 0.19 + face * 0.09,
        top,
        z + 0.53,
        0.078,
        0.13,
        0.05,
        black,
      )
      const reach = s === face && hand,
        elbow = [x + s * 0.64, top - 1.21, z + 0.17]
      stick([x + s * 0.37, top - 0.69, z], elbow, 0.29, coat)
      let end = reach || [x + s * 0.6, top - 1.7, z + 0.41]
      stick(elbow, end, 0.26, coat)
      block(...end, 0.33, 0.35, 0.33, skin, 1)
    }
    if (girl) {
      block(x, top - 0.58, z, 1.12, 0.27, 0.88, red, 1)
      block(x + 0.27, top - 0.93, z + 0.42, 0.26, 0.92, 0.17, red, 0, 0.14)
    }
  }
  function loaf(x, y, z) {
    block(x, y, z, 1.22, 0.64, 0.68, 0xe99b4b, 1)
    for (let n = -1; n < 2; n++)
      block(x + n * 0.27, y + 0.25, z + 0.09, 0.11, 0.12, 0.34, cream, 1, -0.28)
  }
  function curtains(open) {
    for (let side of [-1, 1]) {
      const w = 5.8 - 4.7 * open
      for (let n = 0; n < 9; n++)
        block(
          side * (6 - ((n + 0.5) * w) / 9),
          3.3,
          -2.3 + 0.16 * cos(n * 3),
          w / 8,
          6.6,
          0.53,
          n % 2 ? 0x801939 : red,
        )
      block(side * 6.3, 3.15, -2.6, 0.6, 7, 0.8, brass)
    }
    block(0, 6.54, -2.35, 13.6, 0.48, 1, brass)
    for (let n = -5; n <= 5; n++)
      block(n, 6.5, -1.81, 0.27, 0.27, 0.27, cream, 4)
  }
  function violin() {
    actor(0.35, 0.5, 'girl', -1, [-0.72, 2.45, 1])
    for (let s of [-1, 1])
      block(0.05 + s * 0.23, 2.57, 1, 0.53, 0.55, 0.28, 0xc46b2f, 1, 0.1)
    block(-0.59, 2.54, 1.08, 1.38, 0.11, 0.16, wood, 0, 0.14)
    const u = sin(t * 8) * 0.37
    stick([0.87, 2.02 + u, 1.1], [0.1, 2.2 + u, 1.3], 0.19, cream)
    stick([-0.24, 1.85 + u, 1.26], [0.44, 3.62 + u, 1.26], 0.052, brass)
  }
  // A warm bakery window and the last roll changing hands.
  if (t > 4 && t < 15) {
    place(9.6, -10, 1.08)
    deck(10, 7, 0xb87759)
    for (let side of [-1, 1]) {
      const x = side * 4.37
      block(x, 1.75, 2.25, 0.13, 3.5, 0.13, black)
      block(x, 3.65, 2.25, 0.58, 0.87, 0.58, brass, 4)
      block(x, 4.28, 2.25, 0.99, 0.52, 0.99, teal, 2)
    }
    block(0, 6, -2.1, 9.6, 0.42, 3.3, teal)
    block(0, 7.85, -2.3, 8.5, 3.42, 2.3, 0xf6cc94)
    for (let k = -1; k <= 1; k++) {
      block(2.57 * k, 7.95, -1.12, 1.57, 2, 0.13, teal)
      block(2.57 * k, 7.95, -1, 1.37, 1.8, 0.13, glass)
      block(2.57 * k, 7.95, -0.91, 0.11, 1.85, 0.12, cream)
    }
    block(0, 9.94, -2.35, 9.4, 1, 3.3, teal)
    block(0, 2.9, -2, 9, 5.8, 2.1, 0xe2a56b)
    block(-1, 2.4, -0.91, 5.9, 3, 0.16, 0xffd789, 4)
    for (let n = -4; n <= 2; n++) block(n, 2.4, -0.75, 0.09, 3, 0.18, wood)
    for (let m = 0; m < 2; m++) {
      block(-1, 1.3 + m, -0.44, 6, 0.15, 0.81, wood)
      for (let n = 0; n < 4; n++) loaf(-3.18 + n * 1.41, 1.61 + m, -0.46)
    }
    block(3.15, 2, -0.85, 1.97, 4.05, 0.39, teal)
    block(3.15, 2.61, -0.61, 1.4, 2, 0.09, glass)
    for (let n = -6; n <= 6; n++) {
      block(
        n * 0.7,
        4.4,
        -0.23,
        0.71,
        0.21,
        2.2,
        n % 2 ? cream : red,
        0,
        0,
        0.37,
      )
      block(n * 0.7, 3.92, 0.79, 0.7, 0.47, 0.21, n % 2 ? cream : red, 1)
    }
    loaf(0, 5.33, -0.63)
    const f = ramp(8, 9.8),
      walk = ramp(9.8, 11.6),
      g = 1.4 + 2.4 * walk
    actor(-1.25, 1.94, 'boy', 1, [-0.34, 2.1 - 0.65 * f, 2.4])
    actor(g, 1.94, 'girl', -1, [g - 0.94, 1.83, 2.43], 0, sin(walk * PI * 4))
    loaf(-0.14 + f * 0.85 + walk * 2.4, 2.2, 2.51)
  }
  // The two leads share an actual reserved dining bay.
  if (t > 13 && t < 27) {
    place(20, 0)
    center = [146.428571, 0, -60.714286]
    actor(-1.6, 1.4, 'boy', 1, null, 0.9)
    actor(1.6, 1.4, 'girl', -1, null, 0.9)
  }
  // Dinner for two, then the same pair of cups in the apartment.
  if (t > 87 && t < 98) {
    const home = true
    place(93, 13)
    deck(11, 8, wood)
    block(0, 3.55, -3.23, 11, 7, 1, home ? 0x316070 : 0xd39366)
    for (let s of [-1, 1]) {
      block(3 * s, 5.25, -2.69, 3.36, 2.65, 0.27, navy)
      block(3 * s, 5.25, -2.5, 0.16, 2.65, 0.2, cream)
      block(3 * s, 5.25, -2.5, 3.36, 0.14, 0.2, cream)
    }
    stick([0, 7, -1], [0, 5, -1], 0.065, black)
    block(0, 4.84, -1, 1.63, 0.94, 1.63, brass, 2)
    block(0, 2, -2, 9, 4, 1, home ? teal : red)
    for (let s of [-1, 1]) {
      block(2 * s, 1, -1.21, 3.96, 1.2, 1.85, home ? 0x589999 : 0xcb4b4b)
      actor(2.95 * s, 0.1, s < 0 ? 'boy' : 'girl', -s, null, 0.86)
    }
    block(0, 0.67, 1, 0.45, 1.4, 0.45, wood)
    block(0, 1.31, 1, 5.3, 0.25, 2.5, cream)
    for (let s of [-1, 1]) {
      block(s * 1.36, 1.52, 1, 1.39, 0.18, 1.4, glass, 1)
      if (!home) loaf(s * 1.36, 1.8, 1)
      else block(s * 1.36, 1.91, 1, 0.65, 0.81, 0.65, cream)
    }
    block(0, 2.3, 1, 0.47, 1.8, 0.47, teal)
    block(0, 3.2, 1, 0.51, 0.3, 0.51, black)
  }
  // Files pinned to the incident board, a red thread to the polar coordinates.
  if (t > 50 && t < 63) {
    place(57, 11)
    deck(13, 5, wood)
    block(0, 3.35, -1, 11, 6.7, 0.38, wood)
    block(0, 3.35, -0.74, 10.55, 6.23, 0.24, 0xbd8658)
    let last
    for (let k = -2; k <= 2; k++) {
      const x = k * 2.06,
        y = 3.25 + 1.24 * sin(4 * k)
      block(x, y, -0.49, 1.74, 2.32, 0.08, cream, 0, 0.09 * k)
      block(x, y + 0.18, -0.42, 1.26, 1.39, 0.05, navy)
      block(x, y + 0.42, -0.36, 0.51, 0.57, 0.23, k === 0 ? brass : skin, 1)
      block(x, y - 0.09, -0.36, 0.87, 0.51, 0.18, black, 1)
      const end = [x, y + 0.95, -0.19]
      if (last) stick(last, end, 0.065, red)
      block(...end, 0.22, 0.22, 0.21, red, 1)
      last = end
    }
    actor(-2 + ramp(55, 58) * 4, 1.25, 'boy', 1)
  }
  // Return to the same proscenium for the recital.
  if ((t > 58 && t < 70) || (t > 188 && t < 199)) {
    const recital = t > 180
    place(recital ? 194 : 64, recital ? 11 : -11)
    deck(14, 9, wood)
    block(0, 3, -3, 12, 6, 0.3, black)
    if (recital) violin()
    else {
      block(0, 1.7, 0, 5, 0.7, 2.5, black)
      block(0, 2.68, -0.27, 5, 0.18, 3.2, black, 0, 0, 0.58)
      for (let x of [-2, 2]) block(x, 0.83, 0, 0.22, 1.7, 0.22, black)
      for (let n = -11; n <= 11; n++)
        block(n * 0.2, 2.04, 1.27, 0.177, 0.15, 0.73, cream)
      for (let n = -7; n <= 7; n++)
        block(n * 0.28, 2.16, 1, 0.11, 0.14, 0.44, black)
    }
    curtains(ramp(recital ? 190 : 60, recital ? 192 : 62))
  }
  if (t > 73 && t < 85) {
    place(80, 10.6)
    deck(9, 7, 0x442340)
    actor(-1, 0.5, 'boy', 1, [0.1, 2.1, 0.9])
    let end = [2.1 + sin(t * 2), 0.2, 1.6]
    stick([-0.1, 2.1, 0.9], [0.47, 1.8, 1.2], 0.29, black)
    stick([0.47, 1.8, 1.2], end, 0.08, cream)
    block(...end, 1.9, 0.16, 1.6, 0xffe9a8, 1)
    block(-2, 0.39, -1, 1.72, 0.78, 2.32, cream, 1)
    for (let side of [-1, 1])
      block(-2 + side * 0.36, 0.77, -1.35, 0.4, 0.17, 0.56, black, 1)
    block(2, 0.34, 1, 1.3, 0.14, 1.8, cream)
    block(2, 0.43, 0.78, 0.58, 0.11, 0.64, teal)
  }
  if (t > 99 && t < 111) {
    place(106, -10)
    deck(11, 10, navy)
    for (let n = 0; n < 24; n++)
      block(
        4 * sin((n * PI) / 12),
        0.06,
        4 * cos((n * PI) / 12),
        1.08,
        0.1,
        0.2,
        cream,
        0,
        0,
        0,
      )
    for (let s of [-1, 1]) block(s * 1.15, 0.08, 0, 0.46, 0.12, 4, cream)
    block(0, 0.08, 0, 2.3, 0.11, 0.48, cream)
  }
  // Research station, antenna and scattered diary pages.
  if (t > 148 && t < 165) {
    place(157, -12)
    deck(14, 10, 0xc9f5ff)
    block(0, 2.5, -1.7, 11, 4.9, 4, 0xb64a37)
    block(0, 5, -1.7, 12, 0.55, 5, cream)
    for (let s of [-1, 1]) {
      block(s * 3, 2.98, 0.38, 2.8, 1.65, 0.18, navy)
      for (let j of [-1, 1])
        block(s * 3 + j * 0.66, 3, 0.53, 1.12, 1.38, 0.16, brass, 4)
    }
    block(0, 1.9, 0.52, 2, 3.8, 0.26, navy)
    block(3, 6.6, -2, 0.15, 4, 0.15, black)
    block(3, 8.25, -2, 3.3, 0.69, 2.65, cream, 1, -0.62)
    actor(-2, 2, 'girl', 1, [-1, 2, 2.7])
    actor(1.2, 2, 'boy', -1)
    for (let s of [-1, 1]) {
      block(-0.46 + s * 0.64, 2, 2.84, 1.34, 0.15, 1.86, cream, 0, s * 0.23)
      for (let n = -2; n <= 2; n++)
        block(
          -0.46 + s * 0.64,
          2.1,
          2.84 + 0.27 * n,
          0.82,
          0.04,
          0.045,
          black,
          0,
          s * 0.23,
        )
    }
  }
  if (t > 167 && t < 182) {
    place(174, -12, 1.16)
    deck(10, 6, navy)
    const hit = pulse(171, 176)
    actor(2.4, 0, 'girl', -1)
    actor(0.97, 0.85, 'boy', -1, [0.04, 2.31, 0.96])
    actor(-2.5 + hit * 0.92, 0.5, 'brother', 1, [-1, 2.42, 1])
    block(0, 2.61, 1, 0.5, 1.75, 0.5, teal, 0, -0.17)
    block(0.15, 3.52, 1, 0.56, 0.25, 0.56, black)
    stick(
      [-1, 2.42, 1],
      [-1.64 + 1.47 * hit, 4.57 - hit * 1.6, 1],
      0.2,
      0xcddff2,
    )
    if (hit > 0.92)
      for (let j = 0; j < 18; j++) {
        let u = (j / 18 + t * 1.4) % 1
        block(
          0.05 + u * sin(4 * j) * 1.83,
          3 + 4 * u - 6 * u * u,
          1 + u * cos(j),
          0.11,
          0.22,
          0.11,
          glass,
          3,
        )
      }
  }
  if (t > 199) {
    place(207.67, 0, 1.28)
    const f = ramp(201.1, 205.45),
      kneel = pulse(205, 207.28)
    const embrace = ramp(206.58, 207.23)
    const l = -4 + 3.06 * f + 0.51 * embrace,
      g = 1.8 - 1.05 * f - 0.32 * embrace
    actor(
      l,
      0,
      'boy',
      1,
      [l + 0.72 + 0.54 * embrace, 1.93 + 0.38 * embrace, 0.45],
      kneel,
      sin(f * PI * 6),
    )
    actor(g, 0, 'girl', -1, [
      g - 0.58 - 0.63 * embrace,
      1.93 + 0.59 * embrace,
      0.48,
    ])
    if (t > 201.15) {
      stick(
        [l + 0.72 + 0.54 * embrace, 1.79 + 0.38 * embrace, 0.52],
        [l + 1 + 0.7 * embrace, 2.83, 0.52],
        0.062,
        teal,
      )
      for (let n = 0; n < 6; n++)
        block(
          l + 1 + 0.7 * embrace + 0.16 * cos(n),
          2.84 + 0.09 * sin(n),
          0.52 + 0.12 * sin(n),
          0.36,
          0.47,
          0.31,
          red,
          1,
          n,
        )
    }
  }
}
