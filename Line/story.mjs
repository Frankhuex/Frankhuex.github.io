// Novel-faithful, articulated 3D story & combat choreography for 《无只因生还》.
// Characters face their true 3D heading; gait stride is strictly coupled to actual
// ground velocity (zero walking in place!); zero opaque yellow light-pillars.
const black = 0x221f32,
  navy = 0x21425d,
  policeBlue = 0x182d47,
  cream = 0xffefd3,
  red = 0xb73346,
  brass = 0xffc56a,
  skin = 0xffbf94,
  teal = 0x39777a,
  glass = 0x85c7d2,
  wood = 0x88452f,
  hair = 0x482935,
  kuziGray = 0xa7aab8,
  steel = 0xcad6e2,
  iron = 0x3b4a5a,
  walnut = 0x4a2726
const { sin, cos, atan2, hypot, max, min, abs, PI } = Math
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)
const smooth = (t, a, b) => {
  const u = clamp01((t - a) / (b - a))
  return u * u * (3 - 2 * u)
}

// Evaluate piecewise-smooth timed waypoints [[t, x, z, idleYaw], ...].
// Returns { x, z, yaw, speed, dist } so legs ONLY step while physically moving!
function pathAt(pts, t) {
  if (t <= pts[0][0])
    return { x: pts[0][1], z: pts[0][2], yaw: pts[0][3] ?? PI / 2, speed: 0, dist: 0 }
  let dist = 0
  for (let i = 0; i < pts.length - 1; i++) {
    const [t0, x0, z0, y0] = pts[i],
      [t1, x1, z1, y1] = pts[i + 1]
    const dx = x1 - x0,
      dz = z1 - z0,
      segLen = hypot(dx, dz)
    if (t < t1) {
      const dt = t1 - t0
      const raw = (t - t0) / dt
      const u = raw * raw * (3 - 2 * raw)
      const du = (6 * raw * (1 - raw)) / dt // exact derivative du/dt
      const speed = segLen * du
      const moveYaw = segLen > 0.05 ? atan2(dx, dz) : (y1 ?? y0 ?? 0)
      const idleYaw = y1 ?? y0 ?? moveYaw
      // Blend smoothly into idleYaw as character comes to a stop
      const wMove = clamp01(speed / 0.8)
      let dYaw = moveYaw - idleYaw
      while (dYaw > PI) dYaw -= 2 * PI
      while (dYaw < -PI) dYaw += 2 * PI
      return {
        x: x0 + dx * u,
        z: z0 + dz * u,
        yaw: idleYaw + dYaw * wMove,
        speed,
        dist: dist + segLen * u,
      }
    }
    dist += segLen
  }
  const last = pts[pts.length - 1]
  return { x: last[1], z: last[2], yaw: last[3] ?? 0, speed: 0, dist }
}

export function story({ t, at, box, beam, bubble, ramp, pulse }) {
  let center, scale
  function place(s, side, size = 1) {
    center = at(s, side)
    scale = size
  }
  function world(x, y, z) {
    return [
      center[0] + (x - z) * scale * Math.SQRT1_2,
      center[1] + y * scale,
      center[2] + (z + x) * scale * Math.SQRT1_2,
    ]
  }
  function block(x, y, z, w, h, d, c, k = 0, roll = 0, pitch = 0, yawOff = 0) {
    box(
      ...world(x, y, z),
      w * scale,
      h * scale,
      d * scale,
      c,
      k,
      roll,
      -PI / 4 + yawOff,
      pitch,
    )
  }
  function stick(a, b, width, c) {
    beam(world(...a), world(...b), width * scale, c)
  }
  function deck(w, d, c) {
    block(0, 0.02, 0, w, 0.04, d, c)
  }
  function say(x, y, z, text, a, b) {
    if (!bubble || t <= a || t >= b) return
    bubble(world(x, y, z), text, pulse(a, b))
  }
  function sparks(x, y, z, intensity, col1 = 0xfff2a6, col2 = 0x74f2ff) {
    if (intensity <= 0.06) return
    for (let k = 0; k < 10; k++) {
      const a = (k * PI) / 5 + t * 6
      const r = 0.35 + intensity * 1.75
      block(
        x + cos(a) * r,
        y + sin(a) * r * 0.85,
        z + sin(k * 2.7) * 0.4,
        0.46 * intensity,
        0.15 * intensity,
        0.15 * intensity,
        k % 2 ? col1 : col2,
        4,
        a,
      )
    }
  }

  // True 3D articulated person oriented along local `yaw` (0 = +z toward camera,
  // PI/2 = +x right, -PI/2 = -x left, PI = -z away). Zero marching in place!
  function person(x, z, yaw, type, opts = {}) {
    const {
      speed = 0,
      dist = 0,
      sit = false,
      kneel = 0,
      crouch = 0,
      bow = 0, // 0..1 forward 90-deg bow (Beidai greeting & Kuzi's back-turn dodge!)
      jump = 0,
      stance = 0, // wide planted martial-arts stance when > 0
      rHand = null, // explicit local [x, y, z] world-stage target for right hand
      lHand = null, // explicit local [x, y, z] world-stage target for left hand
      gun = false,
      axe = false,
      knife = false,
      thermos = false,
      blackDress = false,
      bandaged = false,
      blackCap = false,
    } = opts

    const fx = sin(yaw),
      fz = cos(yaw) // forward unit vector
    const rx = cos(yaw),
      rz = -sin(yaw) // right-shoulder unit vector
    const loc = (right, up, fwd) => [
      x + rx * right + fx * fwd,
      up,
      z + rz * right + fz * fwd,
    ]

    const girl = type === 'girl',
      police = type === 'police',
      chief = type === 'chief',
      kuzi = type === 'kuzi',
      beidai = type === 'beidai',
      maxi = type === 'maxi'
    const coat = girl
      ? blackDress
        ? 0x1c1a27
        : cream
      : police || chief
        ? policeBlue
        : kuzi
          ? 0x352e3d
          : beidai
            ? 0x5c4338
            : maxi
              ? 0xb86b43
              : navy

    // Strictly velocity-coupled gait: 0 speed => 0 leg swing!
    const runAmp = sit || kneel > 0.05 ? 0 : clamp01(speed / 3.4)
    const phase = dist * 2.1
    const bob = runAmp > 0 ? abs(sin(phase)) * 0.14 * runAmp : 0.02 * sin(t * 2.6)
    const hipY =
      (sit ? 0.92 : 1.56 - kneel * 0.58 - crouch * 0.34) + jump + bob

    // 1. Articulated 2-segment legs (hip -> knee -> ankle/foot) along true 3D heading!
    for (const s of [-1, 1]) {
      const hip = loc(s * (0.21 + stance * 0.12), hipY, 0)
      let knee, foot
      if (sit) {
        knee = loc(s * 0.23, 0.88, 0.56)
        foot = loc(s * 0.23, 0.15, 0.62)
      } else if (kneel > 0.05) {
        if (s > 0) {
          knee = loc(0.22, 1.56 - 0.78 * kneel, 0.52 * kneel)
          foot = loc(0.22, 0.15, 0.52 * kneel)
        } else {
          knee = loc(-0.22, max(0.2, 0.82 - 0.62 * kneel), -0.18 * kneel)
          foot = loc(-0.22, 0.15, -0.65 * kneel)
        }
      } else if (runAmp > 0.01) {
        // Real biomechanical stride: forward swing lifts knee forward; recovery bends knee back!
        const sw = sin(phase + (s > 0 ? 0 : PI)) * 0.68 * runAmp
        const lift = max(0, cos(phase + (s > 0 ? 0 : PI))) * 0.38 * runAmp
        foot = loc(s * 0.21, 0.15 + jump + lift, sw)
        knee = loc(s * 0.21, 0.86 + jump + lift * 0.65, sw * 0.55 + 0.16 * runAmp)
      } else {
        // Planted, grounded stance (wider & staggered during combat!)
        const fwdStance = s * stance * 0.38
        foot = loc(s * (0.22 + stance * 0.14), 0.15 + jump, fwdStance)
        knee = loc(
          s * (0.22 + stance * 0.14),
          0.86 - crouch * 0.18 + jump,
          fwdStance * 0.55 + crouch * 0.18,
        )
      }
      stick(hip, knee, 0.28, black)
      stick(knee, foot, 0.23, black)
      const toe = [foot[0] + fx * 0.12, foot[1] - 0.02, foot[2] + fz * 0.12]
      block(toe[0], toe[1], toe[2], 0.34, 0.2, 0.54, girl && !blackDress ? 0x8c3b3b : black, 1, 0, 0, yaw)
    }

    // 2. Torso & Waist (supports forward lean during run AND 90-deg forward bow!)
    const leanPitch = runAmp * 0.24 + bow * 1.28 + crouch * 0.22
    const spineLen = 1.18
    const chest = loc(0, hipY + cos(leanPitch) * 0.62, sin(leanPitch) * 0.62)
    const neck = loc(0, hipY + cos(leanPitch) * spineLen, sin(leanPitch) * spineLen)
    block(chest[0], chest[1], chest[2], 1.02, 1.38, 0.68, coat, 1, 0, leanPitch, yaw)

    if (girl) {
      const skirtH = sit ? 0.94 : 1.36 - kneel * 0.28
      const skirtP = loc(0, max(skirtH / 2 + 0.16, hipY - 0.25), sit ? 0.16 : 0)
      block(
        skirtP[0],
        skirtP[1],
        skirtP[2],
        1.36,
        skirtH,
        1.06,
        blackDress ? 0x1c1a27 : cream,
        2,
        0,
        0,
        yaw,
      )
      if (!blackDress) {
        const sc = loc(0, neck[1] - 0.08, 0.04)
        block(sc[0], sc[1], sc[2], 1.06, 0.24, 0.82, red, 1, 0, leanPitch, yaw)
      }
    } else if (beidai) {
      // Iconic white shirt + two bright suspenders (背带裤!)
      const front = loc(0, chest[1] + 0.05, 0.35)
      block(front[0], front[1], front[2], 0.82, 0.92, 0.06, cream, 0, 0, leanPitch, yaw)
      for (const sx of [-0.23, 0.23]) {
        const sp = loc(sx, chest[1] + 0.06, 0.38)
        block(sp[0], sp[1], sp[2], 0.11, 0.96, 0.06, 0xf2f2f2, 0, 0, leanPitch, yaw)
      }
    } else if (police || chief) {
      const badge = loc(-0.24, chest[1] + 0.22, 0.36)
      block(badge[0], badge[1], badge[2], 0.18, 0.18, 0.06, brass, 1, 0, leanPitch, yaw)
    } else {
      const shirt = loc(0, chest[1] + 0.06, 0.35)
      block(shirt[0], shirt[1], shirt[2], 0.28, 0.88, 0.05, cream, 0, 0, leanPitch, yaw)
      const tie = loc(0, chest[1] + 0.08, 0.38)
      block(tie[0], tie[1], tie[2], 0.11, 0.7, 0.06, red, 0, 0, leanPitch, yaw)
    }

    // 3. Head, Hair & Facial Orientation along `yaw`
    const head = [neck[0] + fx * sin(leanPitch) * 0.22, neck[1] + 0.38 * cos(leanPitch * 0.6), neck[2] + fz * sin(leanPitch) * 0.22]
    const hairCol = girl
      ? hair
      : chief
        ? 0xc8ccd6
        : kuzi
          ? kuziGray
          : beidai
            ? 0x7c7888
            : black
    block(head[0], head[1], head[2], 1.0, 1.1, 0.96, kuzi && opts.masked ? 0x262430 : skin, 1, 0, leanPitch * 0.5, yaw)
    const crown = [head[0] - fx * 0.12, head[1] + 0.22, head[2] - fz * 0.12]
    block(crown[0], crown[1], crown[2], 1.14, 1.02, 1.02, hairCol, 1, 0, 0, yaw)

    if (police || blackCap) {
      const capCol = blackCap ? 0x16161f : policeBlue
      const cap = [head[0] + fx * 0.04, head[1] + 0.56, head[2] + fz * 0.04]
      const visor = [head[0] + fx * 0.52, head[1] + 0.42, head[2] + fz * 0.52]
      block(cap[0], cap[1], cap[2], 1.14, 0.32, 1.12, capCol, 0, 0, 0, yaw)
      block(visor[0], visor[1], visor[2], 0.94, 0.08, 0.38, black, 0, 0, 0, yaw)
    }
    if (kuzi || beidai) {
      // Signature middle-parted bangs ("中分") oriented accurately with head yaw!
      for (const s of [-1, 1]) {
        const bang = [
          head[0] + rx * s * 0.38 + fx * 0.22,
          head[1] + 0.36,
          head[2] + rz * s * 0.38 + fz * 0.22,
        ]
        block(bang[0], bang[1], bang[2], 0.72, 0.64, 0.72, hairCol, 1, -s * 0.46, 0, yaw)
      }
    } else if (girl) {
      for (const s of [-1, 1]) {
        const lock = [
          head[0] + rx * s * 0.46 - fx * 0.14,
          head[1] - 0.28,
          head[2] + rz * s * 0.46 - fz * 0.14,
        ]
        block(lock[0], lock[1], lock[2], 0.34, 1.42, 0.62, hair, 1, 0, 0, yaw)
      }
    }
    for (const s of [-1, 1]) {
      const eye = [
        head[0] + rx * s * 0.19 + fx * 0.48,
        head[1],
        head[2] + rz * s * 0.19 + fz * 0.48,
      ]
      block(eye[0], eye[1], eye[2], 0.08, 0.12, 0.06, kuzi && opts.masked ? cream : black, 0, 0, 0, yaw)
    }

    // 4. Articulated 2-joint arms (shoulder -> elbow -> hand) + held props!
    for (const s of [-1, 1]) {
      const sh = [
        neck[0] + rx * s * 0.5,
        neck[1] - 0.22,
        neck[2] + rz * s * 0.5,
      ]
      const target = s > 0 ? rHand : lHand
      let hd, el
      if (target) {
        hd = target
        el = [
          (sh[0] + hd[0]) * 0.5 + rx * s * 0.18 - fx * 0.1,
          (sh[1] + hd[1]) * 0.5 - 0.14,
          (sh[2] + hd[2]) * 0.5 + rz * s * 0.18 - fz * 0.1,
        ]
      } else {
        const armSwing = -sin(phase + (s > 0 ? 0 : PI)) * 0.52 * runAmp
        hd = [
          sh[0] + rx * s * 0.12 + fx * (0.22 + armSwing),
          sh[1] - 0.86 + abs(armSwing) * 0.28,
          sh[2] + rz * s * 0.12 + fz * (0.22 + armSwing),
        ]
        el = [
          sh[0] + rx * s * 0.14 + fx * (0.06 + armSwing * 0.45),
          sh[1] - 0.46,
          sh[2] + rz * s * 0.14 + fz * (0.06 + armSwing * 0.45),
        ]
      }
      stick(sh, el, 0.26, coat)
      stick(el, hd, 0.23, s > 0 && bandaged ? 0xffffff : coat)
      block(hd[0], hd[1], hd[2], 0.28, 0.3, 0.28, skin, 1, 0, 0, yaw)

      // Held props in right hand (no yellow light pillars!)
      if (s > 0) {
        if (gun) {
          const muz = [hd[0] + fx * 0.42, hd[1] + 0.06, hd[2] + fz * 0.42]
          stick(hd, muz, 0.14, 0x1a1d26)
        }
        if (axe) {
          const tip = [hd[0] + fx * 0.95, hd[1] + 0.85, hd[2] + fz * 0.95]
          stick(hd, tip, 0.13, wood)
          block(tip[0], tip[1], tip[2], 0.16, 0.58, 0.68, steel, 0, 0, -0.4, yaw)
        }
        if (knife) {
          const tip = [hd[0] + fx * 0.78, hd[1] + 0.22, hd[2] + fz * 0.78]
          stick(hd, tip, 0.12, steel)
        }
        if (thermos) {
          const tip = [hd[0] + fx * 0.32, hd[1] + 0.68, hd[2] + fz * 0.32]
          stick(hd, tip, 0.36, teal)
          block(tip[0], tip[1] + 0.08, tip[2], 0.4, 0.18, 0.4, black, 0, 0, 0, yaw)
        }
      }
    }
  }

  function policeCar(x, z, yawOff = 0) {
    const flash = Math.floor(t * 8) % 2
    block(x, 0.68, z, 4.6, 0.96, 2.1, 0xf2f6fa, 0, 0, 0, yawOff)
    block(x, 1.42, z, 2.5, 0.72, 1.9, policeBlue, 0, 0, 0, yawOff)
    block(x, 0.68, z + 1.07, 4.62, 0.24, 0.05, policeBlue, 0, 0, 0, yawOff)
    for (const s of [-1.45, 1.45])
      for (const side of [-1, 1])
        block(x + s, 0.36, z + side * 0.98, 0.68, 0.68, 0.26, black, 1)
    block(x - 0.36, 1.88, z, 0.54, 0.24, 0.64, flash ? 0xff2c45 : 0x551220, 4)
    block(x + 0.36, 1.88, z, 0.54, 0.24, 0.64, flash ? 0x162b55 : 0x359dff, 4)
  }

  function loaf(x, y, z) {
    block(x, y, z, 0.92, 0.48, 0.54, 0xe99b4b, 1)
    for (let n = -1; n < 2; n++)
      block(x + n * 0.2, y + 0.18, z + 0.06, 0.08, 0.09, 0.26, cream, 1, -0.28)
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

  // =========================================================================
  // ACT 1 (Ch 1): Xingcheng Gym Corner — Bread Handoff & Stumble Catch!
  // =========================================================================
  if (t < 24) {
    place(9.6, -10.2, 1.06)
    // Xingcheng Gym glazed facade with treadmill & dumbbell rack inside (Ch 1!)
    block(0, 3.1, -2.2, 9.6, 6.2, 2.2, 0xd9a878)
    block(0, 6.3, -2.2, 10.2, 0.45, 2.8, teal)
    block(0, 2.3, -1.05, 6.8, 3.6, 0.14, 0x88c5d4)
    // Treadmill & dumbbell rack visible inside gym window
    block(-1.6, 0.7, -1.5, 1.8, 0.22, 0.8, black)
    block(-0.8, 1.5, -1.5, 0.18, 1.4, 0.75, iron)
    block(1.6, 1.1, -1.6, 1.8, 1.2, 0.45, policeBlue)
    for (const side of [-4.6, 4.6]) {
      block(side, 1.8, 2.3, 0.14, 3.6, 0.14, black)
      block(side, 3.7, 2.3, 0.54, 0.78, 0.54, brass, 4)
    }

    const qx = pathAt(
      [
        [3.2, -7.8, 1.8, PI / 2],
        [7.4, -0.9, 1.8, PI / 2],
        [9.8, -0.9, 1.8, PI / 2],
        [12.2, 0.6, 1.8, PI / 2],
      ],
      t,
    )
    const qian = pathAt(
      [
        [4.2, 7.6, 1.8, -PI / 2],
        [7.5, 0.8, 1.8, -PI / 2],
        [9.5, 0.8, 1.8, -PI / 2],
        [11.2, 3.2, 1.8, PI / 2],
        [13.8, 8.2, 1.8, PI / 2],
      ],
      t,
    )
    const give = smooth(t, 7.6, 9.2)
    const stumble = pulse(10.8, 11.8)
    person(qx.x, qx.z, qx.yaw, 'boy', {
      speed: qx.speed,
      dist: qx.dist,
      rHand:
        t > 7.3 && t < 11.9
          ? [qx.x + 0.85, 1.95 - stumble * 0.25, qx.z + 0.15]
          : null,
    })
    person(qian.x, qian.z, qian.yaw, 'girl', {
      speed: qian.speed,
      dist: qian.dist,
      bow: stumble * 0.35,
      lHand: t > 7.4 && t < 9.6 ? [qian.x - 0.78, 1.92, qian.z + 0.15] : null,
    })
    const breadX = t < 8.8 ? qx.x + 0.85 + give * 0.5 : qian.x + 0.35
    loaf(breadX, 2.02, 1.98)
    say(qx.x, 4.5, qx.z, '杏城的春天似乎来得比往常早了点。', 3.8, 7.3)
    say(qian.x, 4.5, qian.z, '那个……这个面包可以给我吗？', 7.4, 10.4)

    // Post-gym chat at s = 14.2: Ma Xi invites Qixing to Aikun Theatre & Chief Zheng calls!
    place(14.2, 10.5)
    person(-1.1, 0, PI / 2, 'maxi', { rHand: [-0.35, 2.1, 0.2] })
    person(1.1, 0, -PI / 2, 'boy', { rHand: [0.8, 2.8, 0.25] })
    say(-1.1, 4.4, 0, '哥们搞到了艾昆剧院音乐会门票，不见不散！', 12.2, 15.6)
  }

  // =========================================================================
  // ACT 2 (Ch 1): Western Restaurant — Air-Violin & Meichuan Beidai's Entrance!
  // =========================================================================
  if (t > 4 && t < 36) {
    place(20, 0)
    center = [146.428571, 0, -60.714286]
    // Qixing & Qianxia seated facing each other; Qianxia mimes playing violin in the air!
    const airBow = sin(t * 6) * 0.26
    person(-1.18, 1.42, PI / 2, 'boy', { sit: true })
    person(1.18, 1.42, -PI / 2, 'girl', {
      sit: true,
      lHand: [0.45, 2.15, 1.55],
      rHand: [0.75, 2.05 + airBow, 1.25],
    })
    say(1.18, 4.1, 1.42, '你知道吗？你现在就像收养流浪猫的大叔。', 19.2, 23.5)

    // Meichuan Beidai in brown suspenders bowing dramatically & playing the restaurant piano!
    center = [151, 0, -88.2]
    const beidaiBow = pulse(17.5, 19.6)
    const play = t > 19.6 ? sin(t * 12) * 0.22 : 0
    person(0, 0, PI, 'beidai', {
      sit: t > 19.6,
      bow: beidaiBow * 0.85,
      rHand: t > 19.6 ? [0.45, 1.35 + play, -0.75] : null,
      lHand: t > 19.6 ? [-0.45, 1.35 - play, -0.75] : null,
    })
    say(0, 4.3, 0, '全餐厅大家好！我是练习二十年半的梅川备代！', 17.2, 19.5)

    // Outside restaurant exit (s = 25.8): Qianxia following Qixing like a little white cat!
    place(25.8, -9.8)
    const wOut = pathAt(
      [
        [23.2, -3.5, 0, PI / 2],
        [26.8, 3.2, 0, PI / 2],
      ],
      t,
    )
    const cOut = pathAt(
      [
        [23.5, -5.4, 0, PI / 2],
        [27.0, 1.3, 0, PI / 2],
      ],
      t,
    )
    person(wOut.x, wOut.z, wOut.yaw, 'boy', { speed: wOut.speed, dist: wOut.dist })
    person(cOut.x, cOut.z, cOut.yaw, 'girl', { speed: cOut.speed, dist: cOut.dist })
    say(wOut.x, 4.4, 0, '喂，什么大叔啊，我才二十岁好吧！', 23.8, 26.8)
  }

  // =========================================================================
  // ACT 3 (Ch 2): Meichuan Gothic Manor — Qianxia Slaps Beidai & The Terrifying Phone Call!
  // =========================================================================
  if (t > 24 && t < 44) {
    place(35.0, -10.8)
    // Qianxia slapping Beidai's hand away (31..34s), then servant brings telephone
    // and Beidai staggers back in terror: "你，你，你还活着？！" (34.8..39s)!
    const recoil = smooth(t, 35.0, 36.6)
    const slap = pulse(32.2, 33.6)
    const bd = pathAt(
      [
        [29.5, -0.6, 0.8, PI / 2],
        [33.2, -0.6, 0.8, PI / 2],
        [35.2, -1.4, 0.8, -PI / 2],
        [36.8, -3.1, 0.8, -PI / 2],
      ],
      t,
    )
    person(bd.x, bd.z, bd.yaw, 'beidai', {
      speed: bd.speed,
      dist: bd.dist,
      bow: recoil * -0.22,
      rHand:
        t > 34.2
          ? [bd.x - 0.35, 2.85, bd.z + 0.35] // holding telephone receiver to ear!
          : [bd.x + 0.75 - slap * 0.6, 2.0, bd.z + 0.1],
    })
    if (t > 34.2) block(bd.x - 0.38, 2.92, bd.z + 0.38, 0.22, 0.42, 0.22, black)
    person(1.4 + slap * 0.4, 0.8, -PI / 2, 'girl', {
      blackDress: true,
      rHand: slap > 0.1 ? [0.4, 2.15, 0.9] : null,
    })
    // Manor butler bringing the telephone tray from the left
    const sv = pathAt(
      [
        [31.5, -6.5, 0.9, PI / 2],
        [34.2, -2.5, 0.9, PI / 2],
        [36.0, -2.5, 0.9, PI / 2],
        [38.5, -6.8, 0.9, -PI / 2],
      ],
      t,
    )
    person(sv.x, sv.z, sv.yaw, 'boy', { speed: sv.speed, dist: sv.dist })
    say(1.5, 4.5, 0.8, '爸爸，请你自重！', 31.8, 34.5)
    say(bd.x, 4.6, bd.z, '你、你……你还活着？！', 35.0, 39.2)
  }

  // =========================================================================
  // ACT 4A (Ch 2 End): Midnight Stargazing — Decoding Andromeda's Morse Code!
  // =========================================================================
  if (t > 36 && t < 52) {
    place(39.4, -8.8)
    person(0, 0, PI * 0.75, 'boy', { bow: -0.28, rHand: [0.45, 2.75, -0.3] })
    say(0, 4.5, 0, '仙女座在闪摩斯电码……HELP……89°N 64°W！', 40.2, 46.8)
  }

  // =========================================================================
  // ACT 4B (Ch 3): Xingcheng Police HQ — Ma Xi Crying, Qianxia's Coat & Squad Mobilization!
  // =========================================================================
  if (t > 38 && t < 74) {
    place(57, 12.2)
    // Evidence corkboard & red thread to 89°N 64°W
    block(-1.5, 3.35, -2.2, 11.0, 6.4, 0.38, wood)
    block(-1.5, 3.35, -1.95, 10.4, 5.9, 0.22, 0xbd8658)
    let last
    for (let k = -2; k <= 2; k++) {
      const x = -1.5 + k * 1.95,
        y = 3.25 + 1.15 * sin(4 * k)
      block(x, y, -1.72, 1.6, 2.15, 0.08, cream, 0, 0.09 * k)
      block(x, y + 0.18, -1.65, 1.16, 1.28, 0.05, navy)
      const end = [x, y + 0.88, -1.48]
      if (last) stick(last, end, 0.06, red)
      block(...end, 0.2, 0.2, 0.2, red, 1)
      last = end
    }
    // Chief Zheng Nu gazing at the stars, Wen Gang rushing in, Ma Xi clinging to Qixing,
    // Qianxia playfully punching Qixing ("大坏蛋，你骗我！"), then Ji Ni & Qixing heading out!
    person(-5.6, 0.5, PI / 2, 'chief', {})
    const wg = pathAt(
      [
        [50.5, 7.6, 1.4, -PI / 2],
        [53.4, 3.4, 1.4, -PI / 2],
        [62.0, 3.4, 1.4, -PI / 2],
      ],
      t,
    )
    person(wg.x, wg.z, wg.yaw, 'police', { speed: wg.speed, dist: wg.dist })

    const mx = pathAt(
      [
        [51.0, 6.2, 0.4, -PI / 2],
        [53.6, -0.4, 0.4, -PI / 2],
        [56.2, -2.8, -0.4, 0],
      ],
      t,
    )
    person(mx.x, mx.z, mx.yaw, 'maxi', {
      speed: mx.speed,
      dist: mx.dist,
      bow: t > 53.5 && t < 55.8 ? 0.35 : 0,
    })

    const qx = pathAt(
      [
        [50.0, -1.6, 0.6, PI / 2],
        [57.8, -1.6, 0.6, PI / 2],
        [61.2, 4.8, 0.8, PI / 2],
      ],
      t,
    )
    const punch = pulse(56.2, 57.5)
    person(qx.x, qx.z, qx.yaw, 'boy', {
      speed: qx.speed,
      dist: qx.dist,
      rHand: t > 55.8 && t < 58.2 ? [qx.x + 0.75, 2.35, qx.z + 0.1] : null,
    })
    person(0.1 - punch * 0.45, 0.65, -PI / 2, 'girl', {
      rHand: punch > 0.1 ? [-0.75, 2.0, 0.7] : null,
    })
    // Ji Ni & two uniformed officers standing ready by the cruisers
    const jn = pathAt(
      [
        [55.0, 2.2, 1.8, -PI / 2],
        [58.2, 2.2, 1.8, PI / 2],
        [61.5, 6.4, 1.8, PI / 2],
      ],
      t,
    )
    person(jn.x, jn.z, jn.yaw, 'police', { speed: jn.speed, dist: jn.dist })
    policeCar(6.4, -4.6)
    policeCar(-5.0, -4.8)

    say(wg.x, 4.6, wg.z, '郑局！艾昆剧院发生命案！', 51.6, 54.0)
    say(mx.x, 4.5, mx.z, '启星哥救我！那凶手梳着凌乱的中分！', 53.8, 56.2)
    say(0.0, 4.4, 0.65, '大坏蛋，你骗我！', 56.2, 58.4)
    say(qx.x, 4.6, qx.z, '季逆，带人跟我再去一趟艾昆剧院！', 58.4, 61.5)

    // Outside Aikun Theatre approach (s = 61.6): Officer Lao Yang & Bomb Squad freeing
    // evening-gown Qianxia from the fake blinking timer bomb (Ch 3 lines 203-219!)
    place(61.6, -10.8)
    const defused = t > 62.2
    person(0, 0, -PI / 3, 'girl', { blackDress: true })
    if (!defused) {
      const blink = Math.floor(t * 10) % 2
      block(0, 1.75, 0.42, 0.45, 0.28, 0.22, blink ? 0xff2a3c : 0x551018, 4)
    }
    person(-1.6, 0.2, PI / 2, 'police', {
      crouch: defused ? 0 : 0.3,
      rHand: [-0.55, 1.8, 0.25],
    })
    say(-1.6, 4.4, 0.2, '快叫拆弹组！……呼，还好是假炸弹！', 60.4, 62.7)
  }

  // =========================================================================
  // ACT 5 (Ch 4): Aikun Theatre — Axe Cleaves Grand Piano, Corridor Sprint,
  //               Over-the-Shoulder Throw & Gray Wig, Ji Ni Draws Guns!
  // =========================================================================
  // 5A. Stage Ambush: Fire-axe chops the Steinway piano leg & piano collapses!
  if ((t > 46 && t < 80) || t > 176) {
    const recital = t > 176
    place(recital ? 194 : 64.5, recital ? 11.5 : -11.8)
    deck(15, 9.4, wood)
    block(0, 3, -3.2, 13, 6, 0.3, black)
    if (recital) {
      // Act 14: Qianxia in her beloved black evening gown playing violin!
      const bowMove = sin(t * 8.5) * 0.32
      person(0.3, 0.5, 0, 'girl', {
        blackDress: true,
        lHand: [-0.48, 2.38, 1.0],
        rHand: [0.68, 2.08 + bowMove, 1.15],
      })
      block(-0.18, 2.48, 0.96, 0.88, 0.14, 0.34, 0xc46b2f, 1, 0.15)
      stick([0.68, 2.08 + bowMove, 1.15], [-0.22, 2.48, 1.18], 0.05, brass)
      for (let k = 0; k < 5; k++) {
        const m = (t * 0.7 + k * 0.2) % 1
        block(-0.3 + sin(t * 2 + k) * 1.1, 3.2 + m * 3.5, 1.1, 0.24, 0.32, 0.24, brass, 4, m * 3)
      }
      say(0.3, 4.7, 0.5, '接下来有请我的男友，徐启星上台。', 197.2, 201.4)
    } else {
      const cleave = smooth(t, 64.4, 65.1)
      const tilt = cleave * 0.34
      // Steinway grand piano — right leg snaps & entire piano tilts crashing down!
      block(-1.2, 1.7 - cleave * 0.52, -0.3, 5.2, 0.7, 2.6, black, 0, -tilt)
      block(-1.2, 2.68 - cleave * 0.52, -0.55, 5.2, 0.18, 3.2, black, 0, -tilt, 0.55)
      block(-3.3, 0.83, -0.3, 0.24, 1.7, 0.24, black)
      // Snapped wooden piano leg flying sideways!
      block(0.9 + cleave * 1.4, 0.83 - cleave * 0.55, -0.3 + cleave * 0.8, 0.24, 1.6, 0.24, wood, 0, cleave * 1.4)
      for (let n = -11; n <= 11; n++)
        block(-1.2 + n * 0.2, 2.04 - cleave * 0.52, 0.92, 0.18, 0.14, 0.72, cream, 0, -tilt)

      // Fallen Meichuan Xiezi in suspenders + glowing Zhongfeng Arctic ID card
      block(2.9, 0.32, 1.2, 2.0, 0.44, 0.86, 0x35455e, 1)
      block(4.0, 0.4, 1.2, 0.7, 0.6, 0.66, skin, 1)
      block(2.3, 0.12, 2.1, 0.5, 0.08, 0.34, 0xfff0aa, 4)
      // Unconscious Beidai rolling out from under the tilted piano at cleave!
      if (cleave > 0.2)
        block(-0.8, 0.32, 1.3 + cleave * 0.9, 1.9, 0.46, 0.85, 0x5c4338, 1)

      // Masked Kuzi ambushes from behind with fire-axe -> Qixing dives aside & sprints to light switch!
      const qxStage = pathAt(
        [
          [61.5, 1.8, 1.6, -PI / 2],
          [64.2, 1.5, 1.5, -PI / 2],
          [65.0, -2.2, 2.2, -PI / 2],
          [66.8, -5.6, 1.8, -PI / 2],
        ],
        t,
      )
      const kzStage = pathAt(
        [
          [62.5, 3.2, -0.2, -PI / 2],
          [64.4, 1.9, 0.8, -PI / 2],
          [65.6, 1.9, 0.8, -PI / 2],
          [67.2, -4.8, 0.8, -PI / 2],
        ],
        t,
      )
      const swing = pulse(64.1, 65.1)
      person(qxStage.x, qxStage.z, qxStage.yaw, 'boy', {
        speed: qxStage.speed,
        dist: qxStage.dist,
        jump: pulse(64.3, 65.0) * 0.85,
        crouch: pulse(64.3, 65.2) * 0.5,
      })
      person(kzStage.x, kzStage.z, kzStage.yaw, 'kuzi', {
        speed: kzStage.speed,
        dist: kzStage.dist,
        masked: true,
        axe: true,
        rHand:
          swing > 0.05
            ? [kzStage.x - 0.95, 3.4 - swing * 2.1, kzStage.z + 0.35]
            : null,
      })
      sparks(0.8, 1.1, 0.6, pulse(64.5, 65.2))
      say(qxStage.x, 4.5, qxStage.z, '钟风北极科考站……梅川协子？！', 62.6, 64.4)
    }
    curtains(ramp(recital ? 190 : 60, recital ? 192 : 62))
  }

  // 5B. Theatre Corridor Pursuit -> Grabbing the Gray Middle-Parted Wig -> Shoulder Throw -> Ji Ni's Squad!
  if (t > 66 && t < 92) {
    place(78.5, 13.8)
    // True waypoint sprint across 22 units (NO running in place!):
    // 71..76.5: Kuzi drops axe & flees right; Qixing sprints, catches him at x=2.2, grabs hair!
    // 76.5..78.0: Kuzi bows & hurls Qixing to the ground, escaping past x=11 leaving the GRAY WIG in Qixing's hand!
    // 79.0..84.0: Qixing leaps up grabbing the bloody axe; Ji Ni + 4 armed officers rush in with pistols (NO YELLOW BEAMS!).
    const kz = pathAt(
      [
        [70.5, -10.5, 0.5, PI / 2],
        [76.4, 1.8, 0.5, PI / 2],
        [77.4, 2.2, 0.5, PI / 2],
        [80.2, 12.5, 0.5, PI / 2],
      ],
      t,
    )
    const qx = pathAt(
      [
        [71.0, -13.0, 0.6, PI / 2],
        [76.4, 0.6, 0.6, PI / 2],
        [77.5, 2.8, 1.1, -PI / 2],
        [79.4, 2.8, 1.1, PI / 2],
        [80.4, 0.4, 1.1, PI / 2],
      ],
      t,
    )
    const throwArc = pulse(76.5, 77.6)
    const onGround = t >= 77.3 && t < 79.3
    const holdingAxe = t >= 79.3 && t < 81.6

    if (t < 80.2) {
      person(kz.x, kz.z, kz.yaw, 'kuzi', {
        speed: kz.speed,
        dist: kz.dist,
        masked: true,
        bow: throwArc * 0.85,
      })
    }
    person(qx.x, qx.z, qx.yaw, 'boy', {
      speed: qx.speed,
      dist: qx.dist,
      jump: throwArc * 1.4 + pulse(79.2, 79.8) * 0.9,
      kneel: onGround ? 0.95 : 0,
      stance: holdingAxe ? 0.7 : 0,
      axe: holdingAxe,
      rHand:
        t > 75.8 && t < 76.8
          ? [kz.x - 0.2, 3.0, kz.z] // grabbing Kuzi's hair from behind!
          : onGround
            ? [qx.x + 0.65, 1.45, qx.z + 0.35] // holding up the gray wig!
            : null,
    })
    sparks(1.6, 2.2, 0.7, throwArc)
    // The snatched Gray Middle-Parted Wig in Qixing's hand!
    if (onGround) {
      for (const s of [-1, 1])
        block(qx.x + 0.65 + s * 0.22, 1.62, qx.z + 0.35, 0.46, 0.42, 0.5, kuziGray, 1, -s * 0.4)
    }
    // Dropped fire-axe embedded in floorboards when not held by Qixing
    if (!holdingAxe) {
      stick([0.2, 0.16, 1.6], [1.1, 0.68, 1.7], 0.13, wood)
      block(0.18, 0.22, 1.6, 0.56, 0.16, 0.48, steel, 0, 0.4)
    }

    // Ji Ni & 3 uniformed officers rushing in with black pistols (zero yellow light-pillars!)
    if (t > 78.2) {
      for (const [idx, [targetX, targetZ]] of [
        [4.2, 0.8],
        [5.8, -0.6],
        [6.1, 2.0],
        [7.6, 0.7],
      ].entries()) {
        const op = pathAt(
          [
            [78.2 + idx * 0.2, 12.5 + idx * 1.4, targetZ, -PI / 2],
            [80.4 + idx * 0.2, targetX, targetZ, -PI / 2],
            [90.0, targetX, targetZ, -PI / 2],
          ],
          t,
        )
        const aim = t < 81.6
        person(op.x, op.z, op.yaw, 'police', {
          speed: op.speed,
          dist: op.dist,
          stance: aim && op.speed < 0.1 ? 0.45 : 0,
          gun: aim,
          rHand: aim ? [op.x - 0.85, 2.15, op.z] : null,
        })
      }
    }
    // Theatre foyer velvet stanchions & warm brass floor lamps (no police cars inside auditorium!)
    for (const lx of [-5.5, 8.5]) {
      block(lx, 1.4, -2.2, 0.22, 2.8, 0.22, brass)
      block(lx, 2.95, -2.2, 0.62, 0.62, 0.62, cream, 1)
    }
    say(qx.x, 4.4, qx.z, '灰色的……中分假发？！', 77.2, 79.4)
    say(4.2, 4.6, 0.8, '我们已经封锁了剧院所有出口！', 80.6, 84.2)
  }

  // =========================================================================
  // ACT 6 (Ch 5): Intermission Hospital Elevator — Passing the Black-Capped Killer!
  // =========================================================================
  if (t > 81 && t < 93) {
    place(86.8, 12.6)
    const qxHosp = pathAt(
      [
        [84.5, -4.2, 0.6, PI / 2],
        [88.2, 3.8, 0.6, PI / 2],
      ],
      t,
    )
    const kzHosp = pathAt(
      [
        [84.5, 3.4, -0.4, -PI / 2],
        [88.2, -4.0, -0.4, -PI / 2],
      ],
      t,
    )
    person(qxHosp.x, qxHosp.z, qxHosp.yaw, 'boy', { speed: qxHosp.speed, dist: qxHosp.dist })
    person(kzHosp.x, kzHosp.z, kzHosp.yaw, 'kuzi', {
      speed: kzHosp.speed,
      dist: kzHosp.dist,
      blackCap: true,
      bow: 0.22,
    })
    say(qxHosp.x, 4.5, qxHosp.z, '等等……鸭舌帽下那缕银灰中分？！', 85.8, 88.6)
  }

  // =========================================================================
  // ACT 7 (Ch 5): Qixing's Apartment — Oversized Slippers, Family Secret & Polar Call!
  // =========================================================================
  if (t > 75 && t < 110) {
    place(93, 13.2)
    deck(12, 8.4, wood)
    block(0, 3.55, -3.25, 11.6, 7, 0.9, 0x316070)
    // Widescreen TV on console playing middle-parted Beidai!
    block(-3.6, 0.75, -2.3, 3.2, 1.1, 0.9, walnut)
    block(-3.6, 2.15, -2.3, 3.0, 1.75, 0.16, black)
    block(-3.6, 2.15, -2.2, 2.75, 1.5, 0.08, 0x5c8fa8, 4)
    // Cozy teal sofa + Qianxia's discarded red high heels & Qixing's oversized slippers (Ch 5!)
    block(1.2, 1.85, -2.15, 6.8, 2.6, 0.9, teal)
    block(1.2, 0.56, -1.15, 6.4, 0.92, 1.75, 0x589999)
    for (const s of [-0.22, 0.22]) {
      block(2.2 + s, 0.1, 0.2, 0.2, 0.16, 0.48, red) // tiny red heels
      block(1.2 + s * 1.4, 0.09, 0.35, 0.42, 0.14, 0.92, navy) // comical oversized slippers!
    }
    person(1.8, -1.1, -PI / 3, 'girl', { sit: true })
    const qxHome = pathAt(
      [
        [89.0, -0.4, 0.5, PI / 3],
        [93.5, -0.4, 0.5, PI / 3],
        [95.2, -2.4, 0.8, 0],
      ],
      t,
    )
    person(qxHome.x, qxHome.z, qxHome.yaw, 'boy', {
      speed: qxHome.speed,
      dist: qxHome.dist,
      rHand: t > 94.8 ? [qxHome.x + 0.32, 2.85, qxHome.z + 0.3] : null,
    })
    say(1.8, 4.1, -1.1, '哥哥迷恋蔡蓄菎建了艾昆剧院，后来去了北极……', 90.2, 94.5)
    say(qxHome.x, 4.6, qxHome.z, '立即派人前往北极！北纬89°，西经64°！', 94.8, 98.8)
  }

  // =========================================================================
  // ACT 8 (Ch 5): Meichuan Villa Rear Helipad — Boarding the Chopper!
  // =========================================================================
  if (t > 88 && t < 124) {
    place(106, -10)
    deck(11, 10, navy)
    for (let n = 0; n < 24; n++)
      block(4 * sin((n * PI) / 12), 0.06, 4 * cos((n * PI) / 12), 1.08, 0.1, 0.2, cream)
    for (let s of [-1, 1]) block(s * 1.15, 0.08, 0, 0.46, 0.12, 4, cream)
    block(0, 0.08, 0, 2.3, 0.11, 0.48, cream)
    if (t > 99 && t < 107.0) {
      const qnPad = pathAt(
        [
          [100.5, -6.2, 2.6, PI / 2],
          [103.6, -0.8, 0.8, PI / 2],
          [107.0, -0.8, 0.8, -PI / 2],
        ],
        t,
      )
      const qxPad = pathAt(
        [
          [101.2, -7.4, 3.0, PI / 2],
          [104.6, -2.2, 1.1, PI / 2],
          [106.8, -0.6, 0.8, PI / 2],
        ],
        t,
      )
      person(qnPad.x, qnPad.z, qnPad.yaw, 'girl', { speed: qnPad.speed, dist: qnPad.dist })
      person(qxPad.x, qxPad.z, qxPad.yaw, 'boy', { speed: qxPad.speed, dist: qxPad.dist })
    }
  }

  // =========================================================================
  // ACT 11 (Ch 6): Zhongfeng Arctic Crustal Station — Kuzi's Diary & Snow Footprints!
  // =========================================================================
  if (t > 138 && t < 176) {
    place(157, -12)
    deck(14.5, 10.2, 0xc9f5ff)
    block(0, 2.5, -1.7, 11, 4.9, 4, 0xb64a37)
    block(0, 5, -1.7, 12, 0.55, 5, cream)
    for (let s of [-1, 1]) {
      block(s * 3, 2.98, 0.38, 2.8, 1.65, 0.18, navy)
      for (let j of [-1, 1])
        block(s * 3 + j * 0.66, 3, 0.53, 1.12, 1.38, 0.16, brass, 4)
    }
    block(0, 1.9, 0.52, 2, 3.8, 0.26, navy)
    block(3, 6.6, -2, 0.15, 4, 0.15, black)
    block(3, 8.25, -2, 3.3, 0.69, 2.65, cream, 1, -0.62, 0, t * 1.1)
    // Trail of footprints in the snow leading to the station door (Ch 7 line 426!)
    for (let f = 0; f < 8; f++)
      block(-6.2 + f * 0.85, 0.05, 3.4 + (f % 2) * 0.28, 0.42, 0.04, 0.22, 0x6ba6bf)

    person(-1.1, 2.0, PI / 3, 'girl', { rHand: [-0.35, 2.05, 2.4] })
    person(1.1, 2.0, -PI / 3, 'boy', { lHand: [0.35, 2.05, 2.4] })
    // Open diary in their hands
    block(0, 2.08, 2.45, 0.95, 0.12, 0.72, cream)
    // Meichuan Kuzi approaching along the footprint trail!
    const kzWalk = pathAt(
      [
        [154.0, -8.2, 3.4, PI / 2],
        [160.5, -3.2, 3.2, PI / 2],
        [165.0, -3.2, 3.2, PI / 2],
      ],
      t,
    )
    person(kzWalk.x, kzWalk.z, kzWalk.yaw, 'kuzi', { speed: kzWalk.speed, dist: kzWalk.dist })
    say(-1.1, 4.5, 2.0, '哥哥的日记……他要和整座岛一起沉入大海！', 153.8, 158.8)
  }

  // =========================================================================
  // ACT 13 (Ch 7): FIVE-BEAT NOVEL-TRUE THERMOS LIFE-OR-DEATH DUEL!
  // =========================================================================
  // Zone 1 (s = 172.5): Door Ambush -> Kuzi's 90° Bow Dodge -> Knife vs Thermos Water Splash -> Head Smash!
  if (t > 158 && t < 186) {
    place(172.5, -12.2, 1.14)
    // Beat 1 (168.5..170.5): Qixing dashes behind Kuzi & swings thermos; Kuzi bows 90° forward dodging it!
    // Beat 2 (170.5..173.2): Kuzi draws bloody knife & charges Qianxia; Qixing parries — water splashes out!
    // Beat 3 (173.2..176.5): Qixing circles behind Kuzi & smashes thermos onto Kuzi's head, staggering him!
    const qx1 = pathAt(
      [
        [167.8, -5.8, 0.8, PI / 2],
        [169.6, -1.6, 0.8, PI / 2],
        [171.4, 1.2, 0.8, -PI / 2],
        [173.8, -2.2, 0.5, PI / 2],
        [176.5, -2.2, 0.5, PI / 2],
      ],
      t,
    )
    const kz1 = pathAt(
      [
        [167.8, 0.2, 0.8, PI / 2],
        [170.2, -0.4, 0.8, PI / 2],
        [171.6, 0.3, 0.8, PI / 2],
        [174.4, 1.4, 0.8, PI / 2],
        [176.5, 1.8, 0.8, -PI / 2],
      ],
      t,
    )
    const bowDodge = pulse(169.3, 170.4)
    const parryClash = pulse(171.2, 172.6)
    const headSmash = pulse(173.6, 174.9)

    person(3.4 + parryClash * 0.6, 0.6, -PI / 2, 'girl', {})
    person(qx1.x, qx1.z, qx1.yaw, 'boy', {
      speed: qx1.speed,
      dist: qx1.dist,
      stance: qx1.speed < 0.2 ? 0.65 : 0,
      jump: headSmash * 0.75,
      thermos: true,
      rHand:
        bowDodge > 0.1
          ? [qx1.x + 1.05, 2.75 - bowDodge * 0.3, qx1.z]
          : parryClash > 0.1
            ? [0.65, 2.35, 0.8]
            : headSmash > 0.1
              ? [kz1.x - 0.15, 3.05 - headSmash * 0.45, kz1.z]
              : null,
    })
    person(kz1.x, kz1.z, kz1.yaw, 'kuzi', {
      speed: kz1.speed,
      dist: kz1.dist,
      stance: kz1.speed < 0.2 ? 0.6 : 0,
      bow: bowDodge * 0.92 + headSmash * 0.55,
      knife: t > 170.3,
      rHand: parryClash > 0.1 ? [0.85, 2.3, 0.8] : null,
    })
    sparks(0.75, 2.4, 0.8, parryClash)
    sparks(kz1.x, 2.8, kz1.z, headSmash, 0xfff0a8, 0xff6a7a)
    // Water splashing out of the gashed thermos at Beat 2 (Ch 7 line 436!)
    if (t > 171.3 && t < 173.4) {
      for (let w = 0; w < 16; w++) {
        const u = ((t - 171.3) * 1.4 + w / 16) % 1
        block(
          0.7 + sin(w * 2.3) * u * 2.4,
          2.4 + 2.6 * u - 4.8 * u * u,
          0.8 + cos(w * 2.3) * u * 1.5,
          0.16,
          0.22,
          0.16,
          0x9beeff,
          1,
        )
      }
    }
    say(kz1.x, 4.7, kz1.z, '陪你姐姐去死吧！', 170.5, 173.4)
    say(qx1.x, 4.8, qx1.z, '离千夏远点！', 173.4, 176.2)
  }

  // Zone 2 (s = 181.8): Bare-Handed Knife Disarm, Rope Tie-Up & Bandaging Qixing's Arm!
  if (t > 172 && t < 194) {
    place(181.8, 12.2, 1.12)
    // 177.5..180.2: Qixing shields Qianxia, gets slashed on right arm, locks Kuzi's wrist & wrenches the knife away!
    // 180.2..182.4: Qixing tosses the knife aside & tackles Kuzi down; Qianxia runs in with rope!
    // 182.5+: Kuzi tied up on floor; Qianxia tenderly bandages Qixing's right arm!
    const disarm = pulse(178.0, 180.0)
    const tied = t >= 182.2
    const qx2 = pathAt(
      [
        [177.0, -0.6, 0.7, PI / 2],
        [180.2, 0.4, 0.7, PI / 2],
        [181.6, 2.2, 0.7, PI / 2],
        [183.2, -1.8, 0.9, -PI / 2],
      ],
      t,
    )
    const qn2 = pathAt(
      [
        [177.0, -3.2, 0.9, PI / 2],
        [180.5, -3.2, 0.9, PI / 2],
        [181.8, 1.2, 1.1, PI / 2],
        [183.2, -2.8, 0.9, PI / 2],
      ],
      t,
    )

    if (!tied) {
      const kz2 = pathAt(
        [
          [177.0, 3.6, 0.7, -PI / 2],
          [178.4, 1.5, 0.7, -PI / 2],
          [181.5, 2.6, 0.7, -PI / 2],
        ],
        t,
      )
      person(kz2.x, kz2.z, kz2.yaw, 'kuzi', {
        speed: kz2.speed,
        dist: kz2.dist,
        stance: 0.55,
        knife: t < 179.8,
        crouch: smooth(t, 180.8, 182.1) * 0.8,
        rHand: disarm > 0.1 ? [0.95, 2.25, 0.7] : null,
      })
    } else {
      // Kuzi bound in ropes on the floor ("菎菎，我让你失望了……", Ch 7!)
      block(2.8, 0.36, 0.7, 2.1, 0.52, 0.92, 0x352e3d, 1)
      for (const rx of [2.3, 2.8, 3.3])
        block(rx, 0.38, 0.7, 0.14, 0.58, 0.98, 0xd9b37c)
      block(3.95, 0.46, 0.7, 0.74, 0.64, 0.7, skin, 1)
      block(4.15, 0.52, 0.7, 0.82, 0.54, 0.84, kuziGray, 1)
    }

    person(qx2.x, qx2.z, qx2.yaw, 'boy', {
      speed: qx2.speed,
      dist: qx2.dist,
      stance: !tied && qx2.speed < 0.2 ? 0.65 : 0,
      bandaged: t > 183.0,
      lHand: disarm > 0.1 ? [0.9, 2.25, 0.7] : null,
      rHand:
        disarm > 0.1
          ? [0.85, 2.15, 0.75]
          : tied
            ? [qx2.x - 0.55, 1.85, qx2.z + 0.1]
            : null,
    })
    person(qn2.x, qn2.z, qn2.yaw, 'girl', {
      speed: qn2.speed,
      dist: qn2.dist,
      rHand: tied ? [qx2.x - 0.55, 1.88, qn2.z + 0.1] : null,
    })
    sparks(0.9, 2.2, 0.7, disarm, 0xff4d62, 0xffffff)
    // Discarded bloody knife on the floor after t = 180.0
    if (t >= 180.0) stick([0.2, 0.1, 1.8], [0.95, 0.1, 2.0], 0.12, steel)

    say(qx2.x, 4.7, qx2.z, '刀我夺下来了！快拿绳子！', 178.8, 181.8)
    say(2.8, 2.6, 0.7, '菎菎……我让你失望了……', 182.3, 185.6)

    // Exit vignette (s = 186.6): Bandaged Qixing dragging gagged Kuzi across the floor! (Ch 7!)
    place(186.6, -11.5)
    const drag = pathAt(
      [
        [184.2, -3.2, 0.4, PI / 2],
        [188.6, 3.4, 0.4, PI / 2],
      ],
      t,
    )
    person(drag.x, drag.z, drag.yaw, 'boy', {
      speed: drag.speed,
      dist: drag.dist,
      bandaged: true,
      lHand: [drag.x - 1.0, 1.1, drag.z],
    })
    person(drag.x - 3.6, drag.z + 0.3, PI / 2, 'girl', {
      speed: drag.speed,
      dist: drag.dist,
    })
    // Dragged bound & rag-gagged Kuzi sliding behind Qixing!
    block(drag.x - 1.9, 0.34, drag.z, 2.0, 0.48, 0.88, 0x352e3d, 1)
    block(drag.x - 1.9, 0.36, drag.z, 0.16, 0.54, 0.94, 0xd9b37c)
    block(drag.x - 1.0, 0.44, drag.z, 0.7, 0.6, 0.68, skin, 1)
    block(drag.x - 0.72, 0.44, drag.z, 0.24, 0.22, 0.28, cream) // rag stuffed in mouth!
    say(drag.x - 1.4, 2.5, drag.z, '菎菎的力量是无穷的……唔唔！！', 185.4, 188.4)
  }

  // =========================================================================
  // ACT 14 (Ch 8 Epilogue): Slap-Awake in Audience -> Kneel Pinch -> Marshmallow Kiss!
  // =========================================================================
  // Side vignette at s = 198.5: Suit Big-Bro slaps sleeping Qixing awake in the seats!
  if (t > 192 && t < 204) {
    place(198.5, -11.5)
    const slapWake = smooth(t, 199.4, 200.1)
    person(-1.1, 0, PI / 3, 'chief', {
      sit: slapWake < 0.2,
      rHand: pulse(199.2, 199.9) > 0.1 ? [-0.2, 2.1, 0.2] : null,
    })
    person(0.6 + slapWake * 1.4, 0, slapWake > 0.3 ? PI / 2 : 0, 'boy', {
      sit: slapWake < 0.35,
      bow: slapWake < 0.35 ? 0.45 : 0,
    })
    sparks(0.3, 2.2, 0.2, pulse(199.3, 199.8))
    say(0.8, 4.3, 0, '他娘的袭警是不？！……哦到我上台了！', 199.5, 202.2)
  }

  // Grand Stage Finale (s = 207.67): Kneel -> Playful Arm-Pinch -> Standing Embrace & Kiss!
  if (t > 188) {
    place(207.67, 0, 1.26)
    const qxEnd = pathAt(
      [
        [201.0, -4.4, 0, PI / 2],
        [204.2, -0.75, 0, PI / 2],
        [206.0, -0.75, 0, PI / 2],
        [206.8, -0.28, 0, PI / 2],
      ],
      t,
    )
    const qnEnd = pathAt(
      [
        [201.0, 1.6, 0, -PI / 2],
        [204.4, 0.75, 0, -PI / 2],
        [206.0, 0.75, 0, -PI / 2],
        [206.8, 0.28, 0, -PI / 2],
      ],
      t,
    )
    // Kneels at 204.4..205.8 ("你愿意嫁——"), gets pinched, stands right up & hugs/kisses at 206.3+!
    const kneel = pulse(204.3, 206.0)
    const hug = smooth(t, 206.1, 207.1)
    person(qxEnd.x, qxEnd.z, qxEnd.yaw, 'boy', {
      speed: qxEnd.speed,
      dist: qxEnd.dist,
      kneel,
      bow: hug * 0.14,
      rHand:
        t > 201.5
          ? [qxEnd.x + 0.62 - hug * 0.2, 1.95 - kneel * 0.35 + hug * 0.25, 0.2]
          : null,
      lHand: hug > 0.2 ? [qnEnd.x, 2.05, -0.2] : null,
    })
    person(qnEnd.x, qnEnd.z, qnEnd.yaw, 'girl', {
      speed: qnEnd.speed,
      dist: qnEnd.dist,
      blackDress: true,
      bow: hug * 0.12,
      rHand:
        kneel > 0.4 || hug > 0.2
          ? [qxEnd.x + 0.25, 2.05 + hug * 0.25, 0.2]
          : null,
    })
    // Red rose held between them
    if (t > 201.3) {
      const rx = qxEnd.x + 0.68 - hug * 0.25,
        ry = 2.25 - kneel * 0.35 + hug * 0.25
      stick([rx - 0.1, ry - 0.38, 0.25], [rx + 0.08, ry + 0.25, 0.25], 0.06, teal)
      for (let n = 0; n < 6; n++)
        block(rx + 0.08 + 0.14 * cos(n), ry + 0.28 + 0.08 * sin(n), 0.25 + 0.1 * sin(n), 0.32, 0.42, 0.28, red, 1, n)
    }
    say(qxEnd.x, 4.3, 0, '你愿意嫁——嘶！我、我喜欢你！', 204.3, 207.28)
    // Cheering audience callout from the side seats ("亲一个！亲一个！", Epilogue line 508!)
    say(-7.5, 3.2, 4.2, '亲一个！亲一个！', 205.5, 207.28)
  }
}
