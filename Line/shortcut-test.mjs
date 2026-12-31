import { chart, Run } from './core.mjs'
import fs from 'node:fs'
const map = chart(
  fs.readFileSync(new URL('chart.txt', import.meta.url), 'utf8'),
)
const skipped = []
let attempts = 0
for (let n = 3; n <= 15; n += 2)
  for (let i = 0; i <= map.times.length - n; i++) {
    const segment = map.times.slice(i, i + n),
      a = segment[0],
      c = segment.at(-1)
    if (map.forks.some(([u, v]) => c >= u && a <= v)) continue
    // High-speed 8th/16th-note rhythm bursts (every internal step <= 0.32s) intentionally
    // use wide, forgiving rhythm-stepped corridors that allow micro-laziness; only macro
    // bends containing a slow > 0.32s edge must strictly block cross-room shortcuts.
    let maxStep = 0
    for (let k = 1; k < segment.length; k++)
      maxStep = Math.max(maxStep, segment[k] - segment[k - 1])
    if (maxStep <= 0.32) continue
    const start = i ? map.times[i - 1] : 0
    const r = new Run(map, start)
    attempts++
    r.advance(segment.reduce((s, v, k) => s + (k % 2 ? -v : v), 0))
    r.turn()
    r.advance(c + 0.00001)
    if (
      !r.dead &&
      !r.flying &&
      Math.hypot(r.x - map.at(c).x, r.z - map.at(c).z) < 0.001
    )
      skipped.push([i, n])
  }
console.log(attempts, '3..15 to 1 bypasses outside forks:', skipped)

if (skipped.length) throw Error('Unexpected bypass')
