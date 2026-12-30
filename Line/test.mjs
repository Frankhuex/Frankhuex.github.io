import { chart, Run, saves, air, half, flights, speed } from './core.mjs'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const map = chart(readFileSync(new URL('chart.txt', import.meta.url), 'utf8'))
assert.equal(map.times.length, 621)
for (const fps of [30, 60, 120])
  for (const notes of [map.times, map.easy]) {
    const r = new Run(map)
    for (let i = 1; i <= 208 * fps && !r.dead; i++) r.advance(i / fps, notes)
    console.log(fps, r.t, r.turns, r.diamonds.length, r.crowns)
    assert.equal(r.turns, notes.length)
    assert.equal(r.crowns, 3)
    assert(!r.dead)
    assert.equal(r.diamonds.length, notes === map.times ? 10 : 3)
  }
assert.equal(saves.length, 6)
for (const s of saves) {
  assert(!air(s))
  const r = new Run(map)
  r.advance(s + 0.01, map.times)
  const q = r.revive()
  assert.equal(q.crowns, r.crowns - 1)
  q.advance(
    208,
    map.times.filter((t) => t > s),
  )
  assert(!q.dead)
  assert.equal(q.crowns, 2)
}
// Verify paired checkpoints: reviving at CP 1 and again at CP 2 still consumes only Crown 1.
const pairTest = new Run(map)
pairTest.advance(saves[0] + 0.02, map.times)
assert.equal(pairTest.crowns, 1)
const afterFirst = pairTest.revive()
assert.equal(afterFirst.crowns, 0)
afterFirst.advance(saves[1] + 0.02, map.times.filter((t) => t > saves[0]))
assert.equal(afterFirst.crowns, 0)
const afterSecond = afterFirst.revive()
assert.equal(afterSecond.t, saves[1])
assert.equal(afterSecond.crowns, 0)
// Advancing to Crown 2 & Crown 3 yields 2 unspent crowns (Crown 1 remains spent).
afterSecond.advance(208, map.times.filter((t) => t > saves[1]))
assert(!afterSecond.dead)
assert.equal(afterSecond.crowns, 2)

// Reviving once in each of the 3 crown groups consumes all 3 crowns.
let mixed = new Run(map)
for (let group = 0; group < 3; group++) {
  const s = saves[group * 2 + (group % 2)] // mix crown & beacon checkpoints
  mixed.advance(s + 0.02, map.times.filter((t) => t > mixed.t))
  const fail = mixed.revive()
  fail.advance(s + 3)
  assert(fail.dead)
  const retry = fail.revive()
  assert.equal(retry.crowns, 0)
  assert.equal(retry.t, s)
  mixed = retry
}
const flight = new Run(map, 109)
flight.turn()
assert.equal(flight.turns, 0)
for (let [a, b] of map.forks) {
  const notes = map.times
    .filter((t) => t < a || t > b)
    .concat(map.easy.filter((t) => t > a && t < b))
    .sort((a, b) => a - b)
  let r = new Run(map)
  r.advance(207.28, notes)
  assert(!r.dead)
  assert.equal(r.diamonds.length, 9)
  assert.equal(r.crowns, 3)
}

// All combinations of independent shortcuts must rejoin at the same point.
const finish = map.at(207.28)
for (let mask = 0; mask < 1 << map.forks.length; mask++) {
  let notes = map.times.slice()
  let skipped = 0
  map.forks.forEach(([a, b], i) => {
    if (!(mask & (1 << i))) return
    skipped++
    notes = notes
      .filter((t) => t < a || t > b)
      .concat(map.easy.filter((t) => t > a && t < b))
  })
  const r = new Run(map)
  r.advance(
    207.28,
    notes.sort((a, b) => a - b),
  )
  assert(!r.dead, 'route ' + mask)
  assert.equal(r.diamonds.length, 10 - skipped)
  assert.equal(r.crowns, 3)
  assert(Math.hypot(r.x - finish.x, r.z - finish.z) < 1e-6)
}
console.log(1 << map.forks.length, 'routes OK')

// Compare the same nominal edge on an open ledge and on a walled lane.
assert.equal(speed, 10)
const lip = map.at(flights[0][0])
const edge = lip.dir ? lip.z - half : lip.x - half
const contact = (v) =>
  map.support(lip.dir ? lip.x : v, lip.dir ? v : lip.z, lip.y)
assert(contact(edge))
assert(contact(edge + half - 1e-6))
assert(!contact(edge + half + 1e-6))
// The centre may pass right up to a physical table.
const desk = map.furniture.find((o) => o.type === 'dining')
assert(!map.touches(desk.x, desk.z - desk.d / 2 + 0.1, desk.y))
const face = desk.z - 1.22
assert(!map.touches(desk.x, face - 0.01, desk.y))
assert(map.touches(desk.x, face + 0.01, desk.y))
const crash = new Run(map, (desk.x + face - 0.01) / speed)
Object.assign(crash, { x: desk.x, z: face - 0.01, dir: 1 })
crash.advance(crash.t + 0.002)
assert.equal(crash.dead, 'wall')
const missed = new Run(map, 42)
missed.turn()
missed.advance(42.4)
assert(missed.flying && !missed.dead)
missed.advance(45)
assert.equal(missed.dead, 'fall')
const normal = new Run(map)
for (const [a, b, h] of flights) {
  normal.advance(a - 0.001, map.times)
  assert(!normal.flying)
  normal.advance(a + 0.001, map.times)
  assert(normal.flying)
  assert.equal(normal.vy > 0, h > 0)
  const count = normal.trail.length
  normal.turn()
  normal.advance(b - 0.01, map.times)
  assert.equal(normal.trail.length, count)
  normal.advance(b + 0.01, map.times)
  assert(!normal.flying && !normal.dead)
  assert.equal(normal.y, map.at(b).y)
}
console.log('Ledge, wall, fall and landing tests OK')

// Screenshot regression: late tap after 142 turns. The old leading edge
// touched the wall here; the centre is still safely in the aisle.
const late = new Run(map)
late.advance(map.times[142] + 0.06, map.times.slice(0, 142))
assert.equal(late.turns, 142)
assert(!late.dead)
assert(!map.touches(late.x, late.z, late.y))
late.advance(map.times[142] + 0.15)
assert.equal(late.dead, 'wall')
