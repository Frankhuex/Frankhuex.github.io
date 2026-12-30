import { tracking, cameraFrame } from './landscape.mjs'
import { PerspectiveCamera, Vector3 } from '../OrbitRoad/three.module.min.js'
import { chart, Run } from './core.mjs'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const map = chart(readFileSync(new URL('chart.txt', import.meta.url), 'utf8'))
for (const aspect of [16 / 9, 390 / 844])
  for (const notes of [map.times, map.easy]) {
    const cam = new PerspectiveCamera(43, aspect, 0.1, 300),
      follow = tracking(map),
      r = new Run(map)
    let range = [1, 0, 1, 0],
      peak = 0,
      pt = 0
    for (let i = 0; i <= 207.28 * 60; i++) {
      const t = i / 60
      r.advance(t, notes)
      cameraFrame(cam, follow, map, t, r, false)
      cam.updateMatrixWorld()
      const p = new Vector3(r.x, r.y + 0.32, -r.z).project(cam)
      const x = 0.5 + p.x / 2,
        y = 0.5 - p.y / 2
      range = [
        Math.min(x, range[0]),
        Math.max(x, range[1]),
        Math.min(y, range[2]),
        Math.max(y, range[3]),
      ]
      if (Math.max(Math.abs(p.x), Math.abs(p.y)) > peak) {
        peak = Math.max(Math.abs(p.x), Math.abs(p.y))
        pt = t
      }
    }
    console.log(aspect, notes.length, range, pt)
    assert(peak < 0.8)
  }
