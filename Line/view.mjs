import { stars } from './furnishing.mjs'
import { furnish } from './interior.mjs'
import { environments } from './world.mjs'
import { story } from './story.mjs'
import { landscape, tracking, cameraFrame } from './landscape.mjs'
import * as T from '../OrbitRoad/three.module.min.js'
import {
  height,
  air,
  saves,
  crownSaves,
  flights,
  half,
  speed,
} from './core.mjs'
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
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.06
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(43, 1, 0.1, 300)
  scene.background = new T.Color()
  scene.fog = new T.Fog(0xffffff, 34, 98)
  const hemi = new T.HemisphereLight(0xfff4e8, 0x8a7f9e, 1.38)
  scene.add(hemi)
  const sun = new T.DirectionalLight(0xffe6c2, 2.35)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, {
    left: -34,
    right: 34,
    top: 34,
    bottom: -34,
    far: 110,
  })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = 0.04
  sun.shadow.bias = -0.0002
  scene.add(sun.target)
  scene.add(sun)
  // Dynamic local accent light (warm fireplace/stage spotlight, cool cyan lab core, etc.)
  const stageLight = new T.PointLight(0xffcf86, 0, 38, 1.6)
  scene.add(stageLight)

  // Per-act cinematic lighting rigs: [skyFill, groundBounce, hemiInt, sunColor, sunInt, sunAzimuth]
  const actLights = [
    [0xfff4e6, 0x6f826a, 1.38, 0xffe4b8, 2.45, 0.5], // 0: 杏城初春 (bright spring morning)
    [0xffeccd, 0x8c563c, 1.42, 0xffd292, 2.2, 0.8], // 1: 流浪猫 (cozy golden bistro)
    [0xd4b8e0, 0x361c32, 0.96, 0xffc67d, 2.5, -0.6], // 2: 梅川宅邸 (Gothic chiaroscuro)
    [0x9ab8ff, 0x182244, 0.88, 0xbcd6ff, 1.95, 1.1], // 3: 星空电码 (deep moonlit indigo contrast!)
    [0xffd6c8, 0x331020, 0.92, 0xffcf88, 2.6, 0.3], // 4: 艾昆剧院 (dramatic stage spotlighting!)
    [0x98a8cc, 0x181e30, 0.84, 0xc4d4f2, 1.75, -0.8], // 5: 幕间 (tense hospital shadow)
    [0xffe2be, 0x35465e, 1.22, 0xffc988, 2.15, 0.6], // 6: 两个人的夜晚 (warm lamp-lit apartment)
    [0xb4b8ea, 0x26284c, 0.98, 0xd8dcff, 2.05, -0.4], // 7: 往哪儿飞 (midnight rooftop)
    [0xe8f8ff, 0x5682a8, 1.52, 0xffffff, 2.75, 0.4], // 8: 穿越云层 (dazzling stratospheric sun!)
    [0xa8f2ea, 0x214e6e, 1.22, 0xdcf6ff, 2.4, 0.9], // 9: 北纬八十九度 (crisp aurora-tinted glacier)
    [0xb8ecff, 0x244c72, 1.26, 0xe6f8ff, 2.35, -0.5], // 10: 冰海 (polar twilight sea)
    [0xb8a8d8, 0x161224, 0.78, 0xe4d8ff, 2.2, 0.2], // 11: 灰色绽放 (dramatic dark abyss bloom!)
    [0x8cd8ea, 0x151e2e, 0.76, 0xaee8ff, 1.85, -0.7], // 12: 保温杯 (dim eerie polar lab — cyan glow pops!)
    [0xffe6cf, 0x6e283b, 1.32, 0xffd49a, 2.6, 0.45], // 13: 一个月后 (radiant rose-gold concert finale)
  ]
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
        : new T.MeshStandardMaterial({
            flatShading: true,
            roughness: 0.68,
            metalness: 0.08,
          }),
      20000,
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
  const landUniforms = landscape(scene, map, acts)
  const crowns = new Map()
  for (const t of crownSaves) {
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
  // 10%..90% frameless progress numbers pasted directly onto flanking obstacles
  // (never on the walkable road surface; crisp upright digits with subtle shadow).
  const songDuration = 207.281633
  const obstacleTop = (o) => {
    if (o.type === 'dining' || o.type === 'booth') return 1.62
    if (o.type === 'audience' || o.type === 'final') return 1.44
    if (o.type === 'roof') return 1.24
    if (o.type === 'ice' || o.type === 'snow') return 0.78 + (o.id % 5) * 0.22 + 0.14
    if (o.type === 'lab') return o.id % 3 === 1 ? 1.8 : 1.72
    if (o.type === 'files') return 1.6
    if (o.type === 'home') return 1.72
    return 1.25
  }
  for (let pct = 10; pct <= 90; pct += 10) {
    const s = (songDuration * pct) / 100
    const p = map.at(s)
    // Find nearest flanking obstacle; for convex sections (20% stars, 70% ice sea),
    // mount onto a dedicated flanking scenic pedestal beside the road.
    let best = null,
      bestD = Infinity
    for (const o of map.furniture) {
      if (Math.abs(o.y - p.y) > 0.5) continue
      const dist = Math.hypot(o.x - p.x, o.z - p.z)
      if (dist < bestD) {
        bestD = dist
        best = o
      }
    }
    let dx, dy, dz
    if (best && bestD < 5.2) {
      dx = best.x
      dy = best.y + obstacleTop(best) + 0.08
      dz = -best.z
    } else {
      // Flanking scenic plinth beside convex path (far side from camera, never blocks road)
      const side = 3.2
      const gx = p.x + (p.dir ? -side : 0)
      const gz = p.z + (p.dir ? 0 : side)
      const plinthH = 1.1
      const plinthMat = new T.MeshStandardMaterial({
        color: pct === 20 ? 0x263b64 : 0x3b7b9c,
        flatShading: true,
      })
      const plinth = new T.Mesh(
        new T.BoxGeometry(2.4, plinthH, 2.4),
        plinthMat,
      )
      plinth.position.set(gx, p.y + plinthH / 2 - 0.15, -gz)
      plinth.rotation.y = -PI / 4
      plinth.receiveShadow = true
      scene.add(plinth)
      dx = gx
      dy = p.y + plinthH - 0.15 + 0.06
      dz = -gz
    }
    const cv = document.createElement('canvas')
    cv.width = 256
    cv.height = 128
    const g = cv.getContext('2d')
    g.clearRect(0, 0, 256, 128)
    g.font = '900 84px system-ui, -apple-system, sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.lineJoin = 'round'
    g.lineWidth = 10
    g.strokeStyle = 'rgba(15, 22, 38, 0.85)'
    g.strokeText(pct + '%', 128, 66)
    g.fillStyle = '#fff6df'
    g.fillText(pct + '%', 128, 66)
    const tex = new T.CanvasTexture(cv)
    tex.anisotropy = 4
    const mat = new T.MeshBasicMaterial({
      map: tex,
      transparent: true,
      toneMapped: false,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    })
    const decal = new T.Mesh(new T.PlaneGeometry(2.5, 1.25), mat)
    decal.rotation.order = 'YXZ'
    decal.rotation.y = -PI / 4
    decal.rotation.x = -PI / 2
    decal.position.set(dx, dy, dz)
    scene.add(decal)
  }
  // Paired non-crown checkpoint beacons (2nd, 4th, 6th checkpoints):
  // Non-blocking floating rotating cube wireframe with a sculpted 3D heart inside.
  const heartShape = new T.Shape()
  heartShape.moveTo(0, -0.34)
  heartShape.bezierCurveTo(0.42, -0.05, 0.48, 0.34, 0.22, 0.38)
  heartShape.bezierCurveTo(0.08, 0.4, 0.02, 0.28, 0, 0.2)
  heartShape.bezierCurveTo(-0.02, 0.28, -0.08, 0.4, -0.22, 0.38)
  heartShape.bezierCurveTo(-0.48, 0.34, -0.42, -0.05, 0, -0.34)
  const heartGeo = new T.ExtrudeGeometry(heartShape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  }).center()
  const beaconSaves = saves.filter((s) => !crownSaves.includes(s))
  const beacons = new Map()
  for (const s of beaconSaves) {
    const p = map.at(s)
    // Hover high beside the road (never an obstacle, never blocks camera).
    const side = 2.6
    const bx = p.x + (p.dir ? -side : 0)
    const bz = -(p.z + (p.dir ? 0 : side))
    const group = new T.Group()
    const frameGroup = new T.Group()
    const frameMat = new T.MeshStandardMaterial({
      color: 0xffdf96,
      emissive: 0x553b10,
      metalness: 0.35,
      roughness: 0.28,
    })
    const halfF = 0.62,
      barT = 0.065,
      lenF = halfF * 2 + barT
    const barGeoX = new T.BoxGeometry(lenF, barT, barT)
    const barGeoY = new T.BoxGeometry(barT, lenF, barT)
    const barGeoZ = new T.BoxGeometry(barT, barT, lenF)
    for (const a of [-halfF, halfF])
      for (const b of [-halfF, halfF]) {
        const mx = new T.Mesh(barGeoX, frameMat)
        mx.position.set(0, a, b)
        const my = new T.Mesh(barGeoY, frameMat)
        my.position.set(a, 0, b)
        const mz = new T.Mesh(barGeoZ, frameMat)
        mz.position.set(a, b, 0)
        frameGroup.add(mx, my, mz)
      }
    const heartMat = new T.MeshStandardMaterial({
      color: 0xff4c74,
      emissive: 0x6b1028,
      roughness: 0.25,
      metalness: 0.15,
    })
    const heart = new T.Mesh(heartGeo, heartMat)
    heart.scale.setScalar(0.95)
    group.add(frameGroup, heart)
    group.position.set(bx, p.y + 3.25, bz)
    scene.add(group)
    beacons.set(s, { group, frameGroup, heart, heartMat, baseY: p.y + 3.25 })
  }
  // Named architectural 3D signboards mounted on landmark building facades.
  const posUS = (u, s, h) => [
    (u + s * 10 * Math.SQRT1_2) * Math.SQRT1_2,
    h,
    (u - s * 10 * Math.SQRT1_2) * Math.SQRT1_2,
  ]
  function addSignboard(worldPos, text, bg, fg, w = 5.4, h = 1.45, yaw = -PI / 4) {
    const cv = document.createElement('canvas')
    cv.width = 512
    cv.height = 144
    const g = cv.getContext('2d')
    g.fillStyle = bg
    g.strokeStyle = '#f2c879'
    g.lineWidth = 10
    g.beginPath()
    g.roundRect(10, 10, 492, 124, 18)
    g.fill()
    g.stroke()
    g.fillStyle = fg
    g.font = '700 62px "Songti SC", serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(text, 256, 74)
    const tex = new T.CanvasTexture(cv)
    tex.anisotropy = 4
    const board = new T.Mesh(
      new T.BoxGeometry(w, h, 0.2),
      [
        new T.MeshStandardMaterial({ color: 0xc8994c }),
        new T.MeshStandardMaterial({ color: 0xc8994c }),
        new T.MeshStandardMaterial({ color: 0xc8994c }),
        new T.MeshStandardMaterial({ color: 0xc8994c }),
        new T.MeshBasicMaterial({ map: tex, toneMapped: false }),
        new T.MeshStandardMaterial({ color: 0x3b2622 }),
      ],
    )
    board.position.set(...worldPos)
    board.rotation.y = yaw
    scene.add(board)
  }
  const manorY = map.at(31).y,
    labY = map.at(170).y,
    stationY = map.at(157).y
  addSignboard(
    [map.at(9.6).x - 10 * Math.SQRT1_2, 6.2, -map.at(9.6).z - 10 * Math.SQRT1_2],
    '杏城健身馆',
    '#284c5c',
    '#fff2d6',
    4.6,
    1.3,
  )
  addSignboard(posUS(44, 13.7, 7.6), '杏城车站', '#3a2b25', '#ffdf9e', 4.6, 1.3)
  addSignboard([125, 3.1, -41.1], '暖街西餐厅', '#215751', '#fff0cf', 5.0, 1.3, 0)
  addSignboard(posUS(59, 29.7, manorY + 7.4), '梅川宅邸', '#49223d', '#ffd98e', 5.2, 1.45)
  addSignboard(
    [map.at(57).x + 12.2 * Math.SQRT1_2, manorY + 7.1, -map.at(57).z + 12.2 * Math.SQRT1_2],
    '杏城警察局',
    '#1b3352',
    '#ffe7a8',
    5.0,
    1.35,
  )
  addSignboard(posUS(62, 62.6, manorY + 7.8), '艾昆剧院', '#741e38', '#ffe099', 5.8, 1.55)
  addSignboard(posUS(40, 88.8, manorY + 6.4), '启星公寓', '#2b4d5e', '#fff0d1', 4.8, 1.3)
  addSignboard(
    [map.at(157).x - 12 * Math.SQRT1_2, stationY + 6.1, -map.at(157).z - 12 * Math.SQRT1_2],
    '钟风北极科考站',
    '#8f3728',
    '#fff4dd',
    5.8,
    1.4,
  )
  addSignboard(posUS(25, 188.9, labY + 7.8), '艾昆剧院', '#741e38', '#ffe099', 5.8, 1.55)

  // Dynamic 3D character speech bubble pool (replaces bottom subtitles).
  const bubbleCache = new Map()
  const activeBubbles = []
  function getBubbleSprite(text) {
    if (bubbleCache.has(text)) return bubbleCache.get(text)
    const cv = document.createElement('canvas')
    cv.width = 640
    cv.height = 192
    const g = cv.getContext('2d')
    g.clearRect(0, 0, 640, 192)
    g.fillStyle = 'rgba(255, 250, 240, 0.96)'
    g.strokeStyle = '#2b364d'
    g.lineWidth = 8
    g.beginPath()
    g.roundRect(18, 14, 604, 128, 34)
    g.fill()
    g.stroke()
    // Speech bubble pointer tail pointing down to speaker's head
    g.beginPath()
    g.moveTo(294, 138)
    g.lineTo(320, 180)
    g.lineTo(346, 138)
    g.closePath()
    g.fill()
    g.beginPath()
    g.moveTo(292, 140)
    g.lineTo(320, 180)
    g.lineTo(348, 140)
    g.stroke()
    g.fillStyle = '#1d273b'
    g.font = '700 36px "Songti SC", system-ui, sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(text, 320, 80, 560)
    const tex = new T.CanvasTexture(cv)
    tex.anisotropy = 4
    const sp = new T.Sprite(
      new T.SpriteMaterial({
        map: tex,
        transparent: true,
        toneMapped: false,
        depthTest: false,
      }),
    )
    sp.renderOrder = 20
    sp.visible = false
    scene.add(sp)
    bubbleCache.set(text, sp)
    activeBubbles.push(sp)
    return sp
  }
  function bubble(worldPos, text, alpha = 1) {
    if (alpha <= 0.02) return
    const sp = getBubbleSprite(text)
    sp.visible = true
    const crisp = Math.min(1, alpha * 2.6)
    const sc = 0.88 + 0.12 * crisp
    sp.scale.set(6.9 * sc, 2.07 * sc, 1)
    sp.material.opacity = crisp
    sp.position.set(worldPos[0], worldPos[1] + 0.2 * (1 - crisp), worldPos[2])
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
    for (let sp of activeBubbles) sp.visible = false
    landUniforms.uTime.value = t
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

    // Smoothly crossfade dynamic act lighting & directional sun angle for rich chiaroscuro!
    const prevIdx = Math.max(0, i - 1)
    const blend = ramp(acts[i][0], acts[i][0] + 1.4)
    const L0 = actLights[prevIdx],
      L1 = actLights[i]
    hemi.color.set(L0[0]).lerp(color.set(L1[0]), blend)
    hemi.groundColor.set(L0[1]).lerp(color.set(L1[1]), blend)
    hemi.intensity = L0[2] + (L1[2] - L0[2]) * blend
    sun.color.set(L0[3]).lerp(color.set(L1[3]), blend)
    sun.intensity = L0[4] + (L1[4] - L0[4]) * blend
    const sunAz = L0[5] + (L1[5] - L0[5]) * blend
    const tile = map.at(Math.max(0, Math.round(t / 3) * 3))
    sun.target.position.set(tile.x, tile.y, -tile.z)
    sun.position
      .copy(sun.target.position)
      .add(new T.Vector3(34 * cos(sunAz), 58, 34 * sin(sunAz)))

    // Dramatic local stage/corridor PointLight boosts mood in interiors & battles!
    if (i === 4 || i === 13) {
      stageLight.color.set(0xffbe73)
      stageLight.intensity = 24
      stageLight.position.set(x, y + 7.5, z)
    } else if (i === 12) {
      stageLight.color.set(0x58e8ff)
      stageLight.intensity = 22
      stageLight.position.set(x, y + 5.5, z)
    } else if (i === 2 || i === 6) {
      stageLight.color.set(0xffb86b)
      stageLight.intensity = 16
      stageLight.position.set(x, y + 6.0, z)
    } else {
      stageLight.intensity = 0
    }
    cameraFrame(cam, follow, map, t, r, menu)
    furnish(map, t, box)
    // Starry bridge (38.57..51.07s): spaced golden stars at every corner AND along
    // every road segment (no connecting lines; invisible convex slabs handle collision).
    if (t > 24 && t < 66) {
      for (const el of map.roads) {
        if (el.b < stars[0] || el.a > stars[1]) continue
        const segA = Math.max(el.a, stars[0])
        const segB = Math.min(el.b, stars[1])
        const surface = map.at(segA).y
        // Corner star slams down like a shooting meteor right on an earlier musical beat!
        if (el.a >= stars[0] && el.a <= stars[1]) {
          const trig = el.a - 1.65
          const u = T.MathUtils.clamp((t - trig) / 0.52, 0, 1)
          if (u > 0.01) {
            const drop = (1 - (1 - u) ** 3)
            const glow = Math.exp(-Math.abs(t - el.a) * 8)
            const flash = u > 0.82 && u < 0.99 ? 1.28 : 1
            const size =
              Math.min(1.04, Math.max(0.7, (el.b - el.a) * 3.2)) *
              (0.3 + 0.7 * drop) *
              flash
            box(
              el.x - (1 - drop) * 2.4,
              surface + (1 - drop) * 6.8,
              -el.z - (1 - drop) * 2.4,
              size,
              1,
              size,
              glow > 0.3 || flash > 1.1 ? 0xffffff : gold,
              5,
              0,
              t * 0.5 + (1 - drop) * 4.0,
            )
          }
        }
        // Spaced stepping-stars grow sequentially forward like a constellation chain!
        const dist = (segB - segA) * speed
        const count = Math.floor(dist / 1.55)
        for (let k = 1; k < count; k++) {
          const st = segA + ((segB - segA) * k) / count
          const u = T.MathUtils.clamp((t - (st - 1.45)) / 0.45, 0, 1)
          if (u <= 0.01) continue
          const back = 1 + 2.5 * (u - 1) ** 3 + 1.5 * (u - 1) ** 2
          const d = (st - el.a) * speed
          const sx = el.x + (el.vertical ? 0 : d)
          const sz = el.z + (el.vertical ? d : 0)
          const glow = Math.exp(-Math.abs(t - st) * 7)
          const szStar = (0.56 + 0.1 * (k % 2)) * Math.max(0.08, back)
          box(
            sx,
            surface - 0.01,
            -sz,
            szStar,
            0.85,
            szStar,
            glow > 0.35 ? 0xffffff : k % 2 ? 0xffe49c : gold,
            5,
            0,
            k * 0.6 + t * 0.25 + (1 - u) * 2.5,
          )
        }
      }
    }
    if (guide)
      for (const e of map.edges) {
        if (e.b < t - 10 || e.a > t + 16) continue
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
            m > 206.8 ||
            (e.a >= stars[0] && e.b <= stars[1]) ||
            (m >= 7.18 && m <= 8.18)
          )
            continue
          const bClamp = Math.min(b, 206.9)
          if (bClamp <= a) continue
          const q = map.at((a + bClamp) / 2),
            d = (bClamp - a) * speed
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
    for (const [s, crown] of crowns.entries()) {
      const active =
        s >= t - 10 && s <= t + 16 && !r.checkpoints.includes(s)
      crown.visible = active
      if (active) crown.rotation.y = t * 1.4
    }
    for (const [s, b] of beacons.entries()) {
      const reached = r.checkpoints.includes(s)
      b.group.position.y = b.baseY + 0.18 * sin(t * 2.1 + s)
      b.frameGroup.rotation.y = t * 0.55
      b.frameGroup.rotation.x = 0.28 * sin(t * 0.42 + s)
      b.heart.rotation.y = -t * (reached ? 1.8 : 0.85)
      b.heartMat.color.set(reached ? 0xff9ec2 : 0xff4c74)
      b.heartMat.emissive.set(reached ? 0x99264c : 0x550d20)
    }
    for (let s of map.gems) {
      if (s < t - 10 || s > t + 16 || r.diamonds.includes(s)) continue
      let { x: X, y: Y, z: Z } = map.at(s)
      Z = -Z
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
    const lineColor = 0xff4867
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
          lineColor,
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
      lineColor,
      4,
    )
    stage({
      t,
      i,
      x,
      y,
      z,
      flying: r.flying,
      box,
      beam,
      bubble,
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
    return [acts[i][1], '']
  }
}
function stage({ t, i, x, y, z, flying, box, beam, bubble, map, idx, pulse, ramp }) {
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
  story({ t, at, box, beam, bubble, ramp, pulse })
  if (t > 84 && t < 126) {
    const [A, B, C] = at(106, -10)
    const chY = B + 2.9 + 23 * ramp(107, 112)
    chopper(A - 6 * ramp(108, 112), chY, C)
    if (bubble) {
      if (t > 103.5 && t < 106.1)
        bubble([A - 2, chY + 4.4, C], '你会开这玩意儿？！', pulse(103.5, 106.1))
      if (t > 106.0 && t < 108.3)
        bubble([A + 1.5, chY + 4.4, C], '说不准！', pulse(106.0, 108.3))
      if (t > 108.4 && t < 111.5)
        bubble([A - 3 * ramp(108, 112), chY + 4.6, C], '星空是不会骗人的！', pulse(108.4, 111.5))
    }
  }
  if (t > 132 && t < 168) {
    const [A, B, C] = at(150, 12)
    chopper(A, B + 2.6 + 30 * (1 - ramp(144, 149)), C)
  }
  // Monumental "Gray Efflorescence" (巨大灰色中分绽放): two sweeping, layered
  // silver-gray parted hair wings that dramatically unfurl left & right to reveal
  // the hidden descent and lab road ahead — grand, ornate, and never blocking play.
  function grayPartedBloom(X, Y, Z, open, fade) {
    if (fade <= 0.01) return
    const s = fade
    const spread = 1.8 + 11.5 * open
    const lift = 3.2 + 5.8 * open
    for (const side of [-1, 1]) {
      for (let k = 0; k < 7; k++) {
        const u = k / 6
        const lateral = side * (spread + u * (5.2 + 4.5 * open))
        const hOff = lift + (1 - u) * 5.6 - u * u * 3.8 + open * 1.4 * u
        const zBack = -u * 2.8 - open * 2.2
        const wx = X + (lateral - zBack) * 0.707
        const wz = Z + (lateral + zBack) * 0.707
        const roll = side * (0.28 + 0.55 * open + u * 0.34)
        const col =
          k % 3 === 0 ? 0xd8dce8 : k % 3 === 1 ? 0xa3a7bd : 0x76748e
        box(
          wx,
          Y + hOff,
          wz,
          (3.6 - u * 1.1) * s,
          (11.5 - u * 2.8) * s,
          (1.6 - u * 0.35) * s,
          col,
          1,
          roll,
          -PI / 4,
          0.14 * u,
        )
      }
      // Silvery luminous highlight crest along the parted curve
      const cx = X + side * (spread + 1.4) * 0.707
      const cz = Z + side * (spread + 1.4) * 0.707
      box(
        cx,
        Y + lift + 5.4,
        cz,
        2.2 * s,
        5.5 * s,
        0.9 * s,
        0xedf0ff,
        4,
        side * (0.45 + 0.5 * open),
        -PI / 4,
      )
    }
    // Radiant silver-gold blossom halo bursting from the central part as it opens
    if (open > 0.08) {
      const q = open * s * 0.65
      for (let n = 0; n < 16; n++) {
        const a = (n * PI) / 8 + t * 0.6
        const r = (4.5 + 8.5 * open) * s
        box(
          X + cos(a) * r * 0.707,
          Y + lift + 3.5 + sin(a) * r * 0.65,
          Z + cos(a) * r * 0.707,
          2.2 * q,
          0.7 * q,
          0.7 * q,
          n % 2 ? 0xe5e0ff : gold,
          4,
          a,
          -PI / 4,
        )
      }
    }
  }
  if (t > 150 && t < 171) {
    let [X, Y, Z] = at(165.4)
    const open = ramp(162.85, 165.05)
    const fade = ramp(158, 162.2) * (1 - ramp(166.0, 169.5))
    grayPartedBloom(X, Y, Z, open, fade)
    if (bubble && t > 162.9 && t < 165.9)
      bubble([X, Y + 14.5, Z], '灰色中分已然绽放！', pulse(162.9, 165.9))
  }
  if (t > 163.2 && t < 171) {
    for (let n = 0; n < 36; n++) {
      let d = ramp(163.2, 169.2) * 28,
        [A, B, C] = at(165.4)
      box(
        A + sin(n * 1.9) * d,
        B + 11 + cos(n * 5.3) * d * 0.35 + d * 0.15,
        C + cos(n * 1.9) * d,
        0.95,
        2.2,
        0.55,
        n % 3 ? 0xc2bfd6 : 0xfff0d4,
        3,
        t * n,
      )
    }
  }
  if (t > 186) {
    let [X, Y, Z] = at(207.2)

    flower(X + 5, Y + 6, Z - 5, ramp(201, 206), true)
  }
  return ''
}
