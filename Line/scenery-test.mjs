import { furnish } from './interior.mjs'
import { tracking, cameraFrame } from './landscape.mjs'
import { PerspectiveCamera } from '../OrbitRoad/three.module.min.js'
import { chart } from './core.mjs'
import { environments } from './world.mjs'
import { story } from './story.mjs'
import fs from 'node:fs'
import {
  Vector3,
  Euler,
  Quaternion,
  MathUtils,
} from '../OrbitRoad/three.module.min.js'
const map = chart(
  fs.readFileSync(new URL('chart.txt', import.meta.url), 'utf8'),
)
let errors = new Map(),
  blocked = new Map()
const cam = new PerspectiveCamera(43, 16 / 9, 0.1, 300),
  follow = tracking(map)
function at(t, d = 0) {
  const p = map.at(t)
  return [p.x + d * Math.SQRT1_2, p.y, -p.z + d * Math.SQRT1_2]
}
for (let i = 0; i < 20728; i++) {
  const t = i / 100,
    ramp = (a, b) => MathUtils.smoothstep(t, a, b),
    pulse = (a, b) => Math.sin(Math.PI * ramp(a, b))
  const path = [map.at(t), map.alt.at(t)]
  if (i % 5 === 0) cameraFrame(cam, follow, map, t, path[0], false)
  function box(x, y, z, w, h, d, c, k = 0, roll = 0, yaw = 0, pitch = 0) {
    if (i % 5 === 0 && k === 0 && y + h / 2 > path[0].y + 0.32) {
      const rot = new Quaternion()
        .setFromEuler(new Euler(pitch, yaw, roll, 'YXZ'))
        .invert()
      for (const p of path) {
        const origin = new Vector3(p.x, p.y + 0.32, -p.z)
        const ray = cam.position
          .clone()
          .sub(origin)
          .applyQuaternion(rot)
          .toArray()
        const v = origin
          .sub(new Vector3(x, y, z))
          .applyQuaternion(rot)
          .toArray()
        let near = 0,
          far = 1
        for (let j = 0; j < 3; j++) {
          const r = [w, h, d][j] / 2,
            lo = (-r - v[j]) / ray[j],
            hi = (r - v[j]) / ray[j]
          near = Math.max(near, Math.min(lo, hi))
          far = Math.min(far, Math.max(lo, hi))
        }
        if (near < far)
          blocked.set([Math.round(x), Math.round(z), c].join('/'), t)
      }
    }
    for (const p of path) {
      if (
        (Math.abs(y - p.y - 0.32) > h / 2 + 0.32 && !roll && !pitch) ||
        Math.abs(x - p.x) > w + d + h + 1 ||
        Math.abs(z + p.z) > w + d + h + 1
      )
        continue
      const a = new Vector3(p.x - x, p.y + 0.32 - y, -p.z - z).applyQuaternion(
        new Quaternion()
          .setFromEuler(new Euler(pitch, yaw, roll, 'YXZ'))
          .invert(),
      )
      if (
        Math.abs(a.x) < w / 2 + 0.45 &&
        Math.abs(a.y) < h / 2 + 0.32 &&
        Math.abs(a.z) < d / 2 + 0.45
      )
        errors.set([Math.round(x), Math.round(z), c].join('/'), t)
    }
  }
  const data = { at, t, box, beam() {}, ramp, pulse }
  environments(data)
  story(data)
  if (i % 5 === 0) furnish(map, t, box)
}
console.log(errors.size, Array.from(errors.entries()).slice(0, 16))

console.log('blocked', blocked.size, Array.from(blocked).slice(0, 14))

if (errors.size || blocked.size)
  throw Error('Scenery intersects path or blocks camera')
