import { stars } from './furnishing.mjs'
import * as T from '../OrbitRoad/three.module.min.js'
import { speed } from './core.mjs'

// Shared contour vertices form a continuous lip, sloped shoulders and a rock keel.
export function landscape(scene, map, acts) {
  const positions = [],
    colors = [],
    edges = new Map()
  const point = (p, y) => [p[0], y, -p[1]]
  function triangle(a, b, c, color) {
    positions.push(...a, ...b, ...c)
    for (let i = 0; i < 3; i++) colors.push(color.r, color.g, color.b)
  }
  function quad(a, b, c, d, color) {
    triangle(a, b, c, color)
    triangle(a, c, d, color)
  }
  // Build the uninterrupted floors of the furnished rooms. Only perimeter edges
  // have visible vertical faces, so adjoining strips never share a face.
  const fields = [
    0x89b86a, 0xe2bb85, 0xe5d7bb, 0x516083, 0x5b1d37, 0x38415b, 0xb17e63,
    0x647388, 0xabcada, 0xd9f4f7, 0xc1e4ef, 0x252744, 0x587586, 0xc48351,
  ]
  const borders = new Map()
  const vertices = new Set()
  for (const q of map.banks) {
    const act = Math.max(
      0,
      acts.findLastIndex(([s]) => s <= q.t),
    )
    const c = new T.Color(fields[q.t >= 15.2 && q.t < 26.48 ? 1 : act])
    const h = q.y,
      pts = q.points
    for (let i = 1; i < pts.length - 1; i++)
      triangle(point(pts[0], h), point(pts[i], h), point(pts[i + 1], h), c)
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i],
        b = pts[(i + 1) % pts.length]
      const key = [a, b]
        .map((p) => p.map((v) => v.toFixed(5)).join(','))
        .sort()
        .join('/')
      vertices.add(a.map((v) => v.toFixed(5)).join(','))
      if (borders.has(key)) {
        const old = borders.get(key)
        if (old.h !== h)
          quad(point(a, h), point(b, h), point(b, old.h), point(a, old.h), c)
        borders.delete(key)
      } else borders.set(key, { a, b, h, c, y: q.y })
    }
  }
  const fieldVertices = positions.length / 3
  for (const { a, b, h, c, y } of borders.values()) {
    quad(
      point(a, h),
      point(b, h),
      point(b, h - 0.08),
      point(a, h - 0.08),
      new T.Color(0xffdd9d),
    )
    quad(
      point(a, h - 0.08),
      point(b, h - 0.08),
      point(b, y - 6),
      point(a, y - 6),
      c.clone().multiplyScalar(0.48),
    )
  }
  for (const slab of map.slabs) {
    const { t, y, points } = slab
    if ((t >= stars[0] && t <= stars[1]) || (t >= 7.18 && t <= 8.18)) continue
    const act = Math.max(
      0,
      acts.findLastIndex(([s]) => s <= t),
    )
    const c = new T.Color(slab.pad ? 0xffbb46 : acts[act][3])
    if (act === 9 || act === 10) c.set(0x549fb2)
    for (let i = 1; i < points.length - 1; i++)
      triangle(
        point(points[0], y),
        point(points[i], y),
        point(points[i + 1], y),
        c,
      )
    for (let i = 0; i < points.length; i++) {
      const a = points[i],
        b = points[(i + 1) % points.length]
      const key = [a, b]
        .map((p) => p.map((v) => v.toFixed(5)).join(','))
        .sort()
        .join('/')
      if (edges.has(key)) edges.delete(key)
      else edges.set(key, { a, b, y, c, act })
    }
  }
  function rings(p, y) {
    const t = (p[0] + p[1]) / speed,
      q = map.at(t)
    const l = Math.sign(p[0] - q.x),
      n = Math.sin(t * 29)
    return [
      point(p, y),
      point(p, y - 0.14),
      [p[0] + l * 0.22, y - 0.58, -p[1] + l * 0.22],
      [p[0] * 0.56 + q.x * 0.44, y - 2.6 - n, -p[1] * 0.56 - q.z * 0.44],
      [q.x, y - 4.1 - 0.8 * n, -q.z],
    ]
  }
  for (const { a, b, y, c, act } of edges.values()) {
    if ([a, b].every((p) => vertices.has(p.map((v) => v.toFixed(5)).join(','))))
      continue
    const A = rings(a, y),
      B = rings(b, y)
    const accent = new T.Color([9, 10].includes(act) ? 0xc8feff : 0xffce93)
    quad(A[0], B[0], B[1], A[1], accent)
    quad(A[1], B[1], B[2], A[2], c.clone().multiplyScalar(0.85))
    const s = (a[0] + a[1] + b[0] + b[1]) / (2 * speed)
    if ((s > 39 && s < 51) || (s >= 7.18 && s <= 8.18)) continue
    for (let j = 2; j < 4; j++) {
      triangle(
        A[j],
        B[j],
        B[j + 1],
        c.clone().multiplyScalar(j === 2 ? 0.72 : 0.43),
      )
      triangle(
        A[j],
        B[j + 1],
        A[j + 1],
        c.clone().multiplyScalar(j === 2 ? 0.54 : 0.28),
      )
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  const island = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      side: T.DoubleSide,
    }),
  )
  // Evaluate materials in fixed architectural coordinates so grain and
  // paving stay continuous across every triangle of a courtyard.
  geo.setAttribute(
    'field',
    new T.BufferAttribute(
      new Float32Array(positions.length / 3).fill(1, 0, fieldVertices),
      1,
    ),
  )
  const islandUniforms = { uTime: { value: 0 } }
  island.material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = islandUniforms.uTime
    shader.vertexShader =
      'uniform float uTime; attribute float field; varying vec3 groundUV; varying float vWave;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
    float sec = (position.x - position.z) * 0.1;
    // Diverse road emergence tailored to act mood:
    // - Indoor halls (restaurant 15..27, theatre 61..86 & 188..210, apartment 86..100) exist solidly by default!
    // - Sky/cliff convex bridges (field < 0.5) unroll & grow forward in camera view [uTime+0.75 .. uTime+2.85]!
    // - Outdoor parks/glaciers/collapsing lab ripple & assemble dynamically ahead!
    bool indoorStatic = field > 0.5 && (sec < 5.6 || (sec > 15.5 && sec < 26.6) || (sec > 61.0 && sec < 100.0) || sec > 188.5);
    float lead = field < 0.5 ? 0.72 : 1.05;
    float span = field < 0.5 ? 2.05 : 2.35;
    float u = indoorStatic ? 0.0 : clamp((sec - (uTime + lead)) / span, 0.0, 1.0);
    float drop = u * u * (3.0 - 2.0 * u);
    if (field < 0.5) {
      // Ribbon-unroll & lateral growth for convex bridges/sky-roads!
      float curl = u * u * 3.2;
      transformed.y += sin(u * 3.14159265) * (1.0 - u) * 0.75 - drop * 7.5;
      transformed.x -= curl * 0.8;
      transformed.z += curl * 0.8;
    } else if (!indoorStatic) {
      // Tectonic wave assembly for outdoor grass, glacier ice & unstable polar lab!
      float quake = (sec > 165.0 && sec < 188.5) ? sin(u * 9.42) * (1.0 - u) * 0.48 : sin(u * 3.14159265) * (1.0 - u) * 0.32;
      transformed.y += quake - drop * 3.4;
    }
    vWave = indoorStatic ? 0.0 : sin(u * 3.14159265);
    groundUV=vec3((position.x+position.z)*.70710678,(position.x-position.z)*.70710678,field);`,
      )
    shader.fragmentShader =
      'uniform float uTime; varying vec3 groundUV; varying float vWave;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
    if(groundUV.z>.99){
      vec2 p=groundUV.xy;
      float sec=p.y*.141421356;
      float light=1.;
      if(sec<15.2 || (sec>122. && sec<162.)){
        float a=sin(p.y*.48+p.x*.23+sin(p.x*.79))+cos(p.x*.36-p.y*.29)+sin(.9*p.y+.35*p.x);
        light+=.044*a+.034*floor(a*1.3);
      }else{
        vec2 cell=vec2(3.);
        if((sec>15.2&&sec<26.48)||sec>188.||sec>88.&&sec<100.)cell=vec2(.88,6.);
        vec2 tile=p/cell;
        tile.y+=mod(floor(tile.x),2.)*(cell.x<1.?.5:0.);
        vec2 border=abs(fract(tile)-.5)*2.;
        vec2 edge=smoothstep(vec2(1.)-fwidth(tile)*1.6,vec2(1.),border);
        light+=.046*sin(dot(floor(tile),vec2(17.32,6.54)))-max(edge.x,edge.y)*.18;
        if(sec>62.85&&sec<85.)light*=.94+.06*cos(p.x*.91);
      }
      diffuseColor.rgb*=light;
    }
    // Royal crimson symphony carpet runner along the final x = 1035 central aisle (wx = (p.x+p.y)*0.7071, wz = (p.x-p.y)*0.7071)
    float wx = (groundUV.x + groundUV.y) * 0.70710678;
    float wz = (groundUV.x - groundUV.y) * 0.70710678;
    if (wz < -978.2 && abs(wx - 1035.0) < 1.62) {
      float trim = smoothstep(1.36, 1.46, abs(wx - 1035.0));
      float weave = 0.96 + 0.04 * sin(wz * 8.0) * cos((wx - 1035.0) * 10.0);
      vec3 crimson = vec3(0.66, 0.105, 0.21) * weave;
      vec3 goldTrim = vec3(0.92, 0.72, 0.36);
      diffuseColor.rgb = mix(crimson, goldTrim, trim);
    }
    diffuseColor.rgb += vec3(0.11, 0.09, 0.06) * vWave;`,
      )
  }
  island.receiveShadow = true
  scene.add(island)
  return islandUniforms
}

// Symmetric Gaussian filter moves the camera along a fixed, smooth rail
// derived purely from the chart trajectory — completely independent of player
// line deviations, eliminating all lateral/vertical camera jitter.
export function tracking(map) {
  const anchor = new T.Vector3()
  return (t) => {
    let total = 0
    anchor.set(0, 0, 0)
    for (let k = -14; k <= 14; k++) {
      const w = Math.exp((-k * k) / 60),
        v = map.at(Math.max(0, t + k * 0.055))
      anchor.x += w * v.x
      anchor.y += w * v.y
      anchor.z -= w * v.z
      total += w
    }
    return anchor.divideScalar(total)
  }
}

export function cameraFrame(cam, follow, map, t, r, menu) {
  const ramp = (a, b) => T.MathUtils.smoothstep(t, a, b),
    pulse = (a, b) => Math.sin(Math.PI * ramp(a, b)),
    { sin, cos, PI } = Math
  // Expressive act-driven zoom & azimuth choreography along the fixed jitter-free rail:
  // cozy intimate framing indoors, sweeping vistas in sky/stars/Arctic, tense dynamic
  // angles during the theatre chase & polar lab duel!
  let zoom =
    (1 -
      0.08 * pulse(17.5, 26) +
      0.16 * pulse(29, 38) +
      0.44 * pulse(39, 50) +
      0.12 * pulse(63, 83) -
      0.07 * pulse(89, 99) +
      0.28 * pulse(108.5, 121.5) +
      0.5 * pulse(122.5, 136) +
      0.42 * pulse(162, 166) +
      0.1 * pulse(169, 184) +
      0.22 * ramp(201, 205)) *
    Math.max(1, 0.8 / cam.aspect)
  // Give the aircraft headroom along the whole expedition, including
  // the transition out of the cloud sea and the final flare.
  const flightView = ramp(103,109)*(1-ramp(148,153))
  zoom += flightView * .28 * Math.max(1,1/cam.aspect)
  let swing =
    0.12 * pulse(18, 25.5) -
    0.16 * pulse(30, 37.5) +
    0.2 * sin(ramp(39, 50.5) * PI * 2) * pulse(39, 50.5) -
    0.18 * pulse(63.5, 71) +
    0.22 * pulse(73, 83) +
    0.42 * pulse(108.4, 112.5) +
    0.16 * pulse(124, 138) -
    0.38 * pulse(146.25, 148.2) +
    0.22 * pulse(168, 177) -
    0.18 * pulse(178, 185.5) +
    0.72 * ramp(200.5, 204.2)
  let lift =
    21 -
    6.2 * Math.abs(swing) +
    2.4 * pulse(39, 50) +
    2.8 * pulse(123, 138) -
    1.4 * pulse(89, 99) -
    3.4 * ramp(200.8, 204.4)
  const anchor = follow(t, r, menu)
  let a = PI / 4 + swing
  cam.position.set(
    anchor.x - 20 * cos(a) * zoom,
    anchor.y + lift * zoom,
    anchor.z + 20 * sin(a) * zoom,
  )
  const aisleLook = ramp(200.8, 204.4)
  const focus = anchor
    .clone()
    .add(new T.Vector3(3.4 * cos(a), 1.8 * aisleLook, -3.4 * sin(a) - 3.8 * aisleLook))
  focus.y += flightView * 2.35
  focus.x += flightView * 1.25
  focus.z -= flightView * 1.25
  if (t > 201.28) {
    let end = map.at(207.2),
      f = ramp(205.2, 207.18),
      angle = -0.1 + 0.07 * (t - 207)
    cam.position.lerp(
      new T.Vector3(
        end.x + sin(angle) * 16.5 * Math.max(1, 0.73 / cam.aspect),
        end.y + 6.8,
        -end.z + cos(angle) * 16.5 * Math.max(1, 0.73 / cam.aspect),
      ),
      f,
    )
    focus.lerp(new T.Vector3(end.x, end.y + 2.5, -end.z - 2.4), f)
  }
  cam.lookAt(focus)
}
