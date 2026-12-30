// Furniture is fitted to inside corners in world X/Z, independent of the
// camera's diagonal. The long limits below are measured from the chart.
const brass = 0xe9b65b,
  oak = 0x934b30,
  linen = 0xffecd1,
  leather = 0x973149,
  steel = 0x324253
export function props({ t, box, beam, at, ramp }) {
  let X, Z, Y, angle
  function place(x, z, h, a = 0) {
    X = x
    Z = z
    Y = h
    angle = a
  }
  function local(x, y, z) {
    return [
      X + x * Math.cos(angle) + z * Math.sin(angle),
      Y + y,
      -Z - x * Math.sin(angle) + z * Math.cos(angle),
    ]
  }
  function part(x, y, z, w, h, d, c, k = 0, turn = 0) {
    box(...local(x, y, z), w, h, d, c, k, 0, angle + turn)
  }
  if (t < 15) {
    // A narrow timber crossing, directly under the first long straight.
    const [a, , z] = at(7.68)
    place(a, -z, 0)
    part(0, -1.56, 0, 105, 0.17, 7.22, 0x47acba, 0, -Math.PI / 4)
    for (let n = -9; n <= 9; n++) {
      part(
        n * 0.605,
        -0.082,
        0,
        0.598,
        0.163,
        1.53,
        n % 3 ? 0xe1aa6d : 0xc28754,
      )
    }
    for (const sign of [-1, 1]) {
      part(0, 0.75, sign * 0.85, 8.42, 0.1, 0.1, oak)
      part(0, 0.34, sign * 0.85, 8.42, 0.06, 0.08, brass)
      for (const u of [-4, -1.4, 1.4, 4]) {
        part(u, -0.24, sign * 0.85, 0.15, 2.51, 0.15, oak)
        part(u, 1.05, sign * 0.85, 0.22, 0.19, 0.22, brass, 1)
      }
    }
    for (let j = 0; j < 5; j++) {
      let n = j * 1.7 + 4.8
      part(-n, -1.45, -n, 0.6 + j * 0.37, 0.04, 0.09, 0xb6e8df, 0, -0.78)
    }
  }
}
