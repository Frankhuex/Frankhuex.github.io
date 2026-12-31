// Perpendicular stream crossing: river runs straight along Z (90 deg),
// timber bridge spans straight along X (0 deg) with stone abutments,
// floating lily pads, lotus blossoms, reeds, ripples, and riverside stones.
const brass = 0xe9b65b,
  oak = 0x934b30,
  leaf = 0x4b9358,
  lotus = 0xff9eb5,
  stone = 0x7b868e,
  masonry = 0x9c8f80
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
  if (t < 26) {
    // Bridge center at t=7.68 (x=69.66, z=7.14). River spans x in [-5, +5] local,
    // running cleanly along Z (perpendicular to the +X bridge).
    const [a, , z] = at(7.68)
    place(a, -z, 0)
    // Riverbed & water surface aligned strictly along Z (0 deg)
    part(0, -1.72, 0, 10.6, 0.16, 160, 0x2c7887)
    part(0, -1.56, 0, 9.8, 0.14, 160, 0x47acba)
    // Stone bank retaining walls & bridge abutments anchoring both ends beneath the deck
    for (const sign of [-1, 1]) {
      part(sign * 5.15, -0.92, 0, 0.55, 1.56, 160, masonry)
      part(sign * 5.1, -0.78, 0, 1.25, 1.12, 2.35, stone)
      part(sign * 5.1, -0.22, 0, 1.38, 0.14, 2.5, masonry)
    }
    // Timber deck planks drop & snap sequentially into place right inside camera view!
    for (let n = -8; n <= 8; n++) {
      const plankT = 7.68 + n * 0.062
      const u = Math.max(0, Math.min(1, (t - (plankT - 2.6)) / 1.55))
      if (u <= 0.01) continue
      const back = 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2
      const drop = (1 - (1 - (1 - u) ** 3)) * 2.4
      part(
        n * 0.62,
        -0.082 + drop,
        0,
        0.59 * Math.min(1.04, back),
        0.164,
        1.64 * Math.max(0.2, Math.min(1.08, back)),
        n % 3 ? 0xe1aa6d : 0xc28754,
      )
    }
    // Bridge railings & warm corner lanterns unfold sequentially across the stream!
    for (const sign of [-1, 1]) {
      const railU = Math.max(0, Math.min(1, (t - 4.7) / 1.8))
      const railEase = 1 - (1 - railU) ** 3
      if (railEase > 0.02) {
        part(0, 0.74 - (1 - railEase) * 1.3, sign * 0.9, 10.2 * railEase, 0.1, 0.1, oak)
        part(0, 0.34 - (1 - railEase) * 1.1, sign * 0.9, 10.2 * railEase, 0.06, 0.08, brass)
      }
      for (const u of [-4.8, -1.6, 1.6, 4.8]) {
        const postT = 7.68 + u * 0.1
        const pu = Math.max(0, Math.min(1, (t - (postT - 2.4)) / 1.3))
        if (pu <= 0.02) continue
        const pe = 1 + 2.5 * (pu - 1) ** 3 + 1.5 * (pu - 1) ** 2
        part(u, -0.32 - (1 - pu) * 1.8, sign * 0.9, 0.16, 2.55 * Math.max(0.1, pe), 0.16, oak)
        part(u, 1.04 - (1 - pu) * 1.8, sign * 0.9, 0.24 * pe, 0.2 * pe, 0.24 * pe, brass, 1)
      }
      for (const u of [-4.8, 4.8]) {
        const lu = Math.max(0, Math.min(1, (t - (7.68 + u * 0.1 - 2.0)) / 1.1))
        if (lu <= 0.02) continue
        const le = 1 + 2.7 * (lu - 1) ** 3 + 1.7 * (lu - 1) ** 2
        part(u, 1.28, sign * 0.9, 0.28 * le, 0.34 * le, 0.28 * le, 0xffe49e, 4)
        part(u, 1.52, sign * 0.9, 0.42 * le, 0.15 * le, 0.42 * le, oak, 2)
      }
    }
    // Animated flowing water ripples along the Z-axis stream
    for (let j = -7; j <= 7; j++) {
      if (Math.abs(j) <= 1) continue
      const rx = ((j * 37) % 5) - 2
      const flow = ((t * 1.6 + j * 1.7) % 4) - 2
      part(rx, -1.46, j * 3.4 + flow, 0.12, 0.04, 1.4 + (Math.abs(j) % 3) * 0.45, 0xb6e8df)
    }
    // Floating lily pads & lotus blossoms gently bobbing on the water
    for (const [rx, rz, sz, flower] of [
      [-2.1, -6.2, 1.35, true],
      [1.8, -9.8, 1.6, false],
      [-1.4, -14.2, 1.45, true],
      [2.4, -19.0, 1.25, false],
      [1.7, 6.4, 1.55, true],
      [-2.2, 10.6, 1.35, false],
      [1.1, 15.2, 1.7, true],
      [-1.9, 20.5, 1.4, false],
    ]) {
      const bob = Math.sin(t * 2.2 + rz) * 0.04
      part(rx, -1.45 + bob, rz, sz, 0.08, sz, leaf, 6, rz * 0.35 + bob * 1.5)
      if (flower) {
        part(rx + 0.1, -1.32 + bob, rz - 0.08, 0.44, 0.28, 0.44, lotus, 1)
        part(rx + 0.1, -1.24 + bob, rz - 0.08, 0.2, 0.2, 0.2, 0xffe599, 1)
      }
    }
    // Riverbank boulders & water reeds hugging the left/right stone banks
    for (const rz of [-22, -16, -10.5, -5.2, 5.2, 10.5, 16, 22]) {
      for (const bank of [-4.2, 4.2]) {
        part(bank, -1.22, rz, 1.35, 0.76, 1.25, stone, 1, rz)
        part(bank * 0.94, -0.78, rz + 0.45, 0.14, 1.45, 0.14, 0x568b4c, 0, 0.18)
        part(bank * 0.9, -0.88, rz + 0.65, 0.12, 1.15, 0.12, 0x6ea35a, 0, -0.22)
      }
    }
    // Darting golden & vermilion Koi fish swimming gracefully beneath the stream!
    for (let k = 0; k < 7; k++) {
      const baseZ = (k - 3) * 4.8 + (k >= 3 ? 2.4 : -2.2)
      const phase = t * (1.3 + (k % 3) * 0.25) + k * 2.1
      const kx = Math.sin(phase) * 2.6
      const kz = baseZ + Math.cos(phase * 0.7) * 1.9
      const heading = Math.atan2(
        2.6 * Math.cos(phase),
        -1.9 * 0.7 * Math.sin(phase * 0.7),
      )
      const koiCol = k % 2 ? 0xf26430 : 0xffbe3d
      part(kx, -1.5, kz, 0.22, 0.1, 0.62, koiCol, 1, heading)
      part(
        kx - Math.sin(heading) * 0.36,
        -1.5,
        kz - Math.cos(heading) * 0.36,
        0.18 + Math.sin(t * 14 + k) * 0.06,
        0.08,
        0.26,
        0xfff2d6,
        1,
        heading + Math.sin(t * 14 + k) * 0.35,
      )
    }
    // Scenic Waterside Timber Gazebo (水榭凉亭) on the solid south-east green riverbank & Weeping Willows!
    const gz = 12.8,
      gx = 7.4
    part(gx, -0.05, gz, 4.4, 0.28, 4.4, masonry)
    part(gx - 1.3, -0.55, gz, 2.0, 0.2, 3.4, oak) // cantilevered deck overhanging water
    for (const px of [-1.7, 1.7])
      for (const pz of [-1.7, 1.7])
        part(gx + px, 1.45, gz + pz, 0.22, 2.8, 0.22, oak)
    part(gx, 3.15, gz, 5.2, 0.95, 5.2, 0x375d63, 2, Math.PI / 4)
    part(gx, 3.85, gz, 2.5, 0.85, 2.5, 0x375d63, 2, Math.PI / 4)
    part(gx, 4.4, gz, 0.28, 0.45, 0.28, brass, 1)
    // Weeping willow arching over the south riverbank (clear of the north Gym facade!)
    for (const [wx, wz] of [
      [-6.5, 9.5],
      [6.8, -19.5],
    ]) {
      part(wx, 1.3, wz, 0.52, 2.8, 0.52, oak, 0, 0.15)
      part(wx + (wx < 0 ? 0.5 : -0.5), 3.1, wz, 3.4, 2.1, 3.4, 0x67a855, 1)
      for (let v = -1; v <= 1; v++)
        part(
          wx + (wx < 0 ? 1.3 : -1.3),
          1.6 + Math.sin(t * 2 + v) * 0.08,
          wz + v * 0.85,
          0.14,
          2.2,
          0.14,
          0x84c468,
        )
    }
  }
}
