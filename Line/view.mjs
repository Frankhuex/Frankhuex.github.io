import { stars } from './furnishing.mjs'
import { furnish } from './interior.mjs'
import { environments } from './world.mjs'
import { story } from './story.mjs'
import { landscape, tracking, cameraFrame } from './landscape.mjs'
import * as T from '../OrbitRoad/three.module.min.js'
import { height, air, saves, flights, half, speed } from './core.mjs'
export const acts = [
  [0, '杏城初春', 0xffc598, 0xb55648],
  [17.143, '流浪猫', 0xffdfab, 0x987442],
  [28.57, '梅川宅邸', 0x632e49, 0x312539],
  [40, '星空电码', 0x263576, 0x344395],
  [62.85, '艾昆剧院', 0x60203d, 0x812236],
  [85.71, '幕间', 0x101426, 0x303650],
  [88.57, '两个人的夜晚', 0xe69d70, 0x884952],
  [100, '往哪儿飞', 0x655590, 0x373569],
  [111.42, '穿越云层', 0x80cfe8, 0x417395],
  [122.85, '北纬八十九度', 0x238f9d, 0x24648a],
  [145.71, '冰海', 0x79c9df, 0x376b93],
  [162.85, '灰色绽放', 0x171425, 0x584563],
  [165.71, '保温杯', 0x783554, 0x4a294d],
  [188.57, '一个月后', 0xf39983, 0x982843],
]
const gold = 0xffc05c,
  white = 0xfff2db,
  ink = 0x192039,
  red = 0xe22b53,
  ice = 0xb9faff
const { sin, cos, PI } = Math
export function view(map) {
  const renderer = new T.WebGLRenderer({
    canvas: document.querySelector('canvas'),
    antialias: true,
  })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(43, 1, 0.1, 300)
  scene.background = new T.Color()
  scene.fog = new T.Fog(0xffffff, 32, 110)
  scene.add(new T.HemisphereLight(0xfffaff, 0xb1a6ce, 1.8))
  const sun = new T.DirectionalLight(0xffedd1, 2)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, {
    left: -44,
    right: 44,
    top: 44,
    bottom: -44,
    far: 180,
  })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = 0.045
  sun.shadow.bias = -0.00025
  scene.add(sun.target)
  scene.add(sun)
  const star = new T.Shape()
  for (let k = 0; k < 10; k++) {
    const a = (k * PI) / 5,
      r = k % 2 ? 0.46 : 1
    star[k ? 'lineTo' : 'moveTo'](sin(a) * r, cos(a) * r)
  }
  star.closePath()
  const starGeo = new T.ExtrudeGeometry(star, {
    depth: 0.1,
    bevelSize: 0.04,
    bevelThickness: 0.04,
    bevelSegments: 1,
  })
    .center()
    .rotateX(-PI / 2)
  // The clipped corners of the planting beds and ice floes match touches().
  const bed = new T.Shape()
  ;[
    [-0.5, -0.24],
    [-0.24, -0.5],
    [0.24, -0.5],
    [0.5, -0.24],
    [0.5, 0.24],
    [0.24, 0.5],
    [-0.24, 0.5],
    [-0.5, 0.24],
  ].forEach(([x, z], i) => bed[i ? 'lineTo' : 'moveTo'](x, z))
  const bedGeo = new T.ExtrudeGeometry(bed, { depth: 1, bevelEnabled: false })
    .center()
    .rotateX(-PI / 2)
  const batches = [
    new T.BoxGeometry(),
    new T.DodecahedronGeometry(0.55),
    new T.ConeGeometry(0.58, 1, 7),
    new T.OctahedronGeometry(0.67),
    new T.BoxGeometry(),
    starGeo,
    bedGeo,
  ].map((geo, i) => {
    let m = new T.InstancedMesh(
      geo,
      i === 4
        ? new T.MeshBasicMaterial()
        : new T.MeshStandardMaterial({ flatShading: true }),
      5000,
    )
    m.castShadow = i !== 4
    m.receiveShadow = i !== 4
    m.frustumCulled = false
    scene.add(m)
    return m
  })
  const ob = new T.Object3D(),
    color = new T.Color()
  function box(x, y, z, w, h, d, c, k = 0, roll = 0, yaw = 0, pitch = 0) {
    let m = batches[k]
    ob.position.set(x, y, z)
    ob.rotation.set(pitch, yaw, roll, 'YXZ')
    ob.scale.set(w, h, d)
    ob.updateMatrix()
    m.setMatrixAt(m.count, ob.matrix)
    m.setColorAt(m.count++, color.set(c))
  }
  function beam(a, b, w, c, k = 0) {
    const v = new T.Vector3(...b).sub(new T.Vector3(...a)),
      m = batches[k]
    ob.position.set(...a).addScaledVector(v, 0.5)
    ob.scale.set(w, v.length() + 0.02, w)
    ob.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize())
    ob.updateMatrix()
    m.setMatrixAt(m.count, ob.matrix)
    m.setColorAt(m.count++, color.set(c))
  }
  const flightEdges = flights.flatMap(([a, b]) => [a, b])
  const idx = (t) => acts.findLastIndex((a) => t >= a[0])
  landscape(scene, map, acts)
  const crowns = new Map()
  for (const t of saves) {
    const p = map.at(t),
      crown = new T.Group()
    const metal = new T.MeshStandardMaterial({
      color: 0xffb829,
      metalness: 0.26,
      roughness: 0.35,
      side: T.DoubleSide,
    })
    const add = (geo, y) => {
      const m = new T.Mesh(geo, metal)
      m.position.y = y
      crown.add(m)
      return m
    }
    add(new T.CylinderGeometry(0.84, 0.78, 0.34, 40, 1, true), 0)
    for (const y of [-0.17, 0.17])
      add(new T.TorusGeometry(y < 0 ? 0.78 : 0.84, 0.06, 8, 40), y).rotation.x =
        Math.PI / 2
    const vertices = []
    for (let k = 0; k < 8; k++) {
      const a = (Math.PI * k) / 4
      for (let j = 0; j < 6; j++) {
        const b = a + ((j - 3) * Math.PI) / 24,
          c = b + Math.PI / 24
        vertices.push(
          0.84 * cos(b),
          0.16,
          0.84 * sin(b),
          0.84 * cos(c),
          0.16,
          0.84 * sin(c),
          1.02 * cos(a),
          0.98,
          1.02 * sin(a),
        )
      }
      add(new T.SphereGeometry(0.09, 10, 8), 0.98).position.set(
        1.02 * cos(a),
        0.98,
        1.02 * sin(a),
      )
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    geo.computeVertexNormals()
    add(geo, 0)
    crown.position.set(p.x, p.y + 0.95, -p.z)
    scene.add(crown)
    crowns.set(t, crown)
  }
  const follow = tracking(map)
  let W, H
  return function draw(t, r, guide, menu) {
    if (W !== innerWidth || H !== innerHeight) {
      W = innerWidth
      H = innerHeight
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6))
      renderer.setSize(W, H)
      cam.aspect = W / H
      cam.updateProjectionMatrix()
    }
    for (let m of batches) m.count = 0
    let i = idx(t),
      p = map.at(t),
      x = p.x,
      y = p.y,
      z = -p.z
    const ramp = (a, b) => T.MathUtils.smoothstep(t, a, b),
      pulse = (a, b) => sin(PI * ramp(a, b))
    scene.background
      .set(acts[i][2])
      .lerp(
        color.set(acts[Math.max(0, i - 1)][2]),
        1 - ramp(acts[i][0], acts[i][0] + 1),
      )
    if (t < 5) scene.background.lerp(color.set(0x99cedc), 1 - ramp(3, 5))
    scene.fog.color.copy(scene.background)
    // Tile the shadow projection in world space; the sun direction is constant.
    const tile = map.at(Math.max(0, Math.round(t / 3) * 3))
    sun.target.position.set(tile.x, tile.y, -tile.z)
    sun.position.copy(sun.target.position).add(new T.Vector3(30, 65, 17))
    cameraFrame(cam, follow, map, t, r, menu)
    furnish(map, t, box)
    if (t > 33 && t < 54) {
      for (const el of map.edges) {
        if (el.a < stars[0] || el.a > stars[1]) continue
        const glow = Math.exp(-Math.abs(t - el.a) * 8)
        const size = Math.min(0.94, (el.b - el.a) * 3.5)
        const surface = map.at(el.a).y
        box(
          el.x,
          surface,
          -el.z,
          size,
          1,
          size,
          glow > 0.3 ? 0xffffff : gold,
          5,
        )
        if (el.b > stars[1]) continue
        box(
          (el.x + el.X) / 2,
          surface + 0.027,
          -(el.z + el.Z) / 2,
          el.vertical ? 0.084 : el.X - el.x,
          0.04,
          el.vertical ? el.Z - el.z : 0.084,
          0xffebac,
          4,
        )
      }
    }
    if (guide)
      for (const e of map.edges) {
        if (e.b < t - 4 || e.a > t + 8) continue
        const cuts = [
          e.a,
          ...flightEdges.filter((v) => v > e.a && v < e.b),
          e.b,
        ]
        for (let j = 1; j < cuts.length; j++) {
          const a = cuts[j - 1],
            b = cuts[j],
            m = (a + b) / 2
          if (
            air(m) ||
            (e.a >= stars[0] && e.b <= stars[1]) ||
            (m >= 7.18 && m <= 8.18)
          )
            continue
          const q = map.at(m),
            d = (b - a) * speed
          box(
            q.x,
            q.y + 0.035,
            -q.z,
            e.vertical ? 0.09 : d + 0.09,
            0.04,
            e.vertical ? d + 0.09 : 0.09,
            white,
            4,
          )
        }
      }
    for (const crown of crowns.values()) crown.visible = false
    for (let s of [...map.gems, ...saves]) {
      if (
        s < t - 0.2 ||
        s > t + 6 ||
        r.diamonds.includes(s) ||
        r.checkpoints.includes(s)
      )
        continue
      let { x: X, y: Y, z: Z } = map.at(s)
      Z = -Z
      if (saves.includes(s)) {
        crowns.get(s).visible = true
      } else
        box(
          X,
          Y + 1.2 + 0.22 * sin(t * 6),
          Z,
          1,
          1.35,
          1,
          0x31ffef,
          3,
          0,
          t * 3,
        )
    }
    if (!menu) {
      const path = r.trail.slice(-40)
      path.push(r)
      for (let j = 1; j < path.length; j++) {
        const A = path[j - 1],
          B = path[j]
        if (A.flying) continue
        // Cap the final grounded stroke at the lip, behind the airborne cube.
        const trim = B.flying ? 2 * half : 0
        const bx = Math.max(A.x, B.x - trim),
          bz = Math.max(A.z, B.z - trim)
        // Extend each segment by a half-width at both ends: a full cube at bends.
        box(
          (A.x + bx) / 2,
          A.y + half,
          -(A.z + bz) / 2,
          Math.abs(bx - A.x) + 2 * half,
          2 * half - 0.008,
          Math.abs(bz - A.z) + 2 * half,
          0xff4867,
          4,
        )
      }
    }
    box(
      menu ? x : r.x,
      (menu ? y : r.y) + half,
      menu ? z : -r.z,
      2 * half,
      2 * half,
      2 * half,
      white,
      4,
    )
    const caption = stage({
      t,
      i,
      x,
      y,
      z,
      flying: r.flying,
      box,
      beam,
      map,
      idx,
      pulse,
      ramp,
    })
    for (let m of batches) {
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
    }
    renderer.render(scene, cam)
    return [acts[i][1], caption]
  }
}
function stage({ t, i, x, y, z, flying, box, beam, map, idx, pulse, ramp }) {
  const beat = Math.pow(0.5 + 0.5 * cos(t * PI * 5.6), 5),
    rand = (n) => 0.5 + 0.5 * sin(n * 342.65 + sin(n) * 35)
  const at = (s, l = 0) => {
    let p = map.at(s)
    return [p.x + l * 0.707, p.y, -p.z + l * 0.707]
  }
  function person(X, Y, Z, k, hair, lean = 0) {
    box(X, Y + 1.5, Z, 1.5, 3, 1.4, k, 2, lean)
    box(X - lean, Y + 3, Z, 1.35, 1.5, 1.4, 0xffc398, 1)
    for (let s of [-1, 1]) {
      box(X + s * 0.41 - lean, Y + 3.6, Z, 0.9, 0.98, 1.55, hair, 1, -s * 0.45)
      box(X + s * 0.72, Y + 1.95, Z, 0.36, 1.55, 0.4, k, 0, s * 0.32 + lean)
    }
  }
  function piano(X, Y, Z) {
    box(X, Y + 1, Z, 6, 2, 3, ink)
    box(X, Y + 3, Z - 1, 6, 0.3, 3, ink, 0, 0, 0, 0.55)
    for (let n = 0; n < 12; n++)
      box(
        X - 2.75 + n * 0.5,
        Y + 2.1 + 0.15 * sin(t * 17 + n),
        Z + 1,
        0.45,
        0.2,
        1.5,
        n % 3 ? white : ink,
      )
  }
  function chopper(X, Y, Z) {
    const damage = ramp(143, 149)
    for (let s of [-1, 1]) {
      box(X + 0.16, Y + 0.27, Z + s * 1.86, 1.7, 1.38, 0.17, 0x295270)
      box(X + 0.12, Y - 1.65, Z + s * 1.21, 3, 0.18, 0.18, ink)
    }
    if (damage > 0)
      for (let k = 0; k < 12; k++) {
        const u = (t + k / 12) % 1
        box(
          X + 2 + u * 3,
          Y + u * 7,
          Z + sin(k * 7) * u,
          1.5 * u,
          1.8 * u,
          2 * u,
          0x586277,
          1,
        )
      }

    box(X, Y, Z, 6, 3.6, 4, 0xe78b37, 1)
    box(X - 1.7, Y + 0.4, Z + 0.45, 3.5, 2.8, 3.7, ink, 1)
    box(X + 4, Y, Z, 6, 0.6, 0.6, gold, 0, 0.17)
    box(X + 7, Y + 1, Z, 0.7, 2, 0.3, red)
    box(X, Y + 2, Z, 0.35, 2, 0.35, ink)
    for (let s of [-1, 1]) {
      box(X, Y - 2, Z + s, 5, 0.2, 0.2, ink)
      box(X, Y - 1.5, Z + s, 0.22, 1.2, 0.22, ink)
      box(
        X,
        Y + 2.8,
        Z,
        14,
        0.15,
        0.45,
        ink,
        0,
        0,
        (t - 148) * 17 * (1 - damage) + (s * PI) / 4,
      )
    }
  }
  function flower(X, Y, Z, q, rose) {
    for (let n = 0; n < 32; n++) {
      const a = (n * PI) / 16 + t * 0.34,
        d = (n % 2 ? 7 : 4) * q
      box(
        X + cos(a) * d * 0.707,
        Y + sin(a) * d,
        Z + cos(a) * d * 0.707,
        10 * q,
        2.8 * q,
        2 * q,
        rose ? (n % 2 ? red : 0xff8a98) : n % 2 ? 0xabb2cd : 0x65617d,
        1,
        a,
        -PI / 4,
      )
    }
    box(X, Y, Z, 4 * q, 4 * q, 4 * q, gold, 1)
  }
  environments({ t, at, box, beam, ramp })
  story({ t, at, box, beam, ramp, pulse })
  if (t > 97 && t < 115) {
    const [A, B, C] = at(106, -10)
    chopper(A - 6 * ramp(108, 112), B + 2.9 + 23 * ramp(107, 112), C)
  }
  if (t > 140 && t < 156) {
    const [A, B, C] = at(150, 12)
    chopper(A, B + 2.6 + 30 * (1 - ramp(144, 149)), C)
  }
  if (t > 165.5 && t < 169) {
    for (let n = 0; n < 35; n++) {
      let d = ramp(165.5, 168.7) * 24,
        [A, B, C] = at(165.04)
      box(
        A + sin(n) * d,
        B + 10 + sin(n * 12) * d - d * 0.65,
        C + cos(n) * d,
        1.2,
        3,
        0.8,
        0xb6b0c2,
        3,
        t * n,
      )
    }
  }
  if (t > 158 && t < 168) {
    let [X, Y, Z] = at(165.04)

    flower(
      X,
      Y + 11,
      Z,
      (0.1 + ramp(162.85, 165)) * (1 - ramp(165.5, 166.6)),
      false,
    )
  }
  if (t > 195) {
    let [X, Y, Z] = at(207.2)

    flower(X + 5, Y + 6, Z - 5, ramp(201, 206), true)
  }
  return (
    [
      [4, 7, '杏城的春天似乎来得比往常早了点。'],
      [20, 23, '收养流浪猫的大叔'],
      [36, 39, '你还活着？'],
      [43, 48, '89° N　64° W'],
      [64, 66, '艾昆剧院'],
      [104, 106, '你会开这玩意儿？！'],
      [106, 108, '说不准！'],
      [108.4, 111.4, '星空是不会骗人的！'],
      [163, 165.72, '灰色中分已然绽放。'],
      [189, 191, '一个月后'],
      [198, 201, '接下来有请我的男友，徐启星上台。'],
      [204, 207.3, '无只因生还'],
    ].find(([a, b]) => t > a && t < b)?.[2] || ''
  )
}
