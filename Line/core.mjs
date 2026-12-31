import { terrain } from './terrain.mjs'
export const half = 0.32,
  gravity = 14
export const speed = 10,
  // 6 checkpoints grouped in pairs; indices 0, 2, 4 hold the 3 crowns,
  // indices 1, 3, 5 are paired beacon checkpoints governed by the same crown.
  saves = [29.55, 60.65, 95.7, 127.95, 151.95, 180.45],
  crownSaves = [saves[0], saves[2], saves[4]],
  checkpointGroup = (s) => {
    const i = saves.indexOf(s)
    return i < 0 ? -1 : Math.floor(i / 2)
  },
  flights = [
    [27.37, 28.35, 0, 0],
    [108.72, 111.14, 12, 5],
    [142.95, 144, 0, -6],
    [146.52, 147.8, 0, -10],
    [163.15, 164.43, 0, 0],
  ]
for (const f of flights) if (!f[2]) f[3] = (-gravity * (f[1] - f[0]) ** 2) / 2
export function height(t) {
  let y = 0
  for (let [a, b, h, d] of flights) {
    if (t <= a) break
    if (t < b) {
      let u = (t - a) / (b - a)
      return y + d * u + (gravity * (b - a) ** 2 * u * (1 - u)) / 2
    }
    y += d
  }
  return y
}
export const air = (t) => flights.some(([a, b]) => a < t && t < b)
export function chart(text) {
  const times = text
    .trim()
    .split(/\s*\n\s*/)
    .filter((l) => !l.startsWith('timegroup'))
    .map(Number)
    .map((n) => n / 1000)
  if (
    times.some(
      (t, i) => !Number.isFinite(t) || t <= (times[i - 1] || 0) || air(t),
    )
  )
    throw Error('采音或腾空区间错误')
  function route(notes) {
    let x = 0,
      z = 0,
      a = 0
    const edges = [...notes, 210].map((b, i) => {
      let edge = { x, z, a, b, vertical: i % 2 }
      if (i % 2) z += (b - a) * speed
      else x += (b - a) * speed
      a = b
      return { ...edge, X: x, Z: z }
    })
    function at(t) {
      let l = 0,
        r = edges.length - 1
      while (l < r) {
        let m = (l + r) >> 1
        if (edges[m].b <= t) l = m + 1
        else r = m
      }
      const e = edges[l],
        d = (t - e.a) * speed
      return {
        x: e.x + (e.vertical ? 0 : d),
        z: e.z + (e.vertical ? d : 0),
        y: height(t),
        dir: e.vertical,
      }
    }
    return { edges, at }
  }
  const main = route(times),
    easy = [...times],
    gems = [40, 54, 63, 176, 225, 335, 343, 368, 409, 552].map((i) => times[i]),
    forks = []
  // [first corner, count]. Three-turn figures become a single turn;
  // some bursts remain compulsory even along the simpler route.
  for (const [i, count] of [
    [38, 5],
    [53, 3],
    [175, 3],
    [223, 5],
    [334, 3],
    [407, 7],
    [550, 7],
  ].reverse()) {
    const a = times[i],
      b = times[i + count - 1],
      p = main.at(a),
      q = main.at(b)
    const mid = a + (i % 2 ? q.z - p.z : q.x - p.x) / speed
    if(count===7){
      // Two separate sixteenth-note triples. Keep the preceding eighth
      // and the connecting eighth intact instead of cutting across both.
      easy.splice(i+1,6,times[i+2],times[i+5])
    } else easy.splice(i, count, mid)
    forks.unshift([a, b])
  }
  const alt = route(easy)
  const roads = [
    ...main.edges,
    ...alt.edges
      .filter((e) => forks.some(([a, b]) => e.b > a && e.a < b))
      .map((e) => ({ ...e, alt: true })),
  ]
  return {
    ...main,
    times,
    gems,
    easy,
    roads,
    forks,
    alt,
    ...terrain(roads, main.at, flights, speed, half, alt.at),
  }
}
export class Run {
  constructor(map, t = 0) {
    this.map = map
    this.t = t
    Object.assign(this, map.at(t))
    this.turns = 0
    this.diamonds = []
    this.checkpoints = []
    this.collected = []
    this.spent = []
    this.trail = []
    this.flying = air(t)
    this.vy = this.flying ? (height(t + 1e-5) - height(t - 1e-5)) / 2e-5 : 0
    this.vertex()
  }
  vertex() {
    this.trail.push({
      x: this.x,
      z: this.z,
      t: this.t,
      y: this.y,
      flying: this.flying,
    })
  }
  turn() {
    if (this.dead || this.flying) return
    this.vertex()
    this.dir = 1 - this.dir
    this.turns++
  }
  advance(end, notes) {
    while (!this.dead && this.t < end) {
      const prev = this.t,
        n = notes?.[this.turns] ?? Infinity
      const t = Math.min(end, n, prev + 0.005),
        d = (t - prev) * speed
      if (this.dir) this.z += d
      else this.x += d
      this.t = t
      let dt = t - prev,
        below = this.map.support(this.x, this.z, this.y)
      if (!this.flying && below?.y !== this.y) {
        // Find the instant the trailing face loses its last contact.
        const supportAt = (back) =>
          this.map.support(
            this.x - (this.dir ? 0 : back),
            this.z - (this.dir ? back : 0),
            this.y,
          )
        let lo = 0,
          hi = d
        for (let k = 0; k < 25; k++) {
          const mid = (lo + hi) / 2
          if (supportAt(mid)) hi = mid
          else lo = mid
        }
        const pad = supportAt(hi)
        dt = hi / speed
        this.flying = true
        const [, , , rise] = flights[1],
          duration = flights[1][1] - flights[1][0]
        this.vy = pad?.pad ? rise / duration + (gravity * duration) / 2 : 0
        this.trail.push({
          x: this.x - (this.dir ? 0 : hi),
          z: this.z - (this.dir ? hi : 0),
          y: this.y,
          t: t - dt,
          flying: true,
        })
      }
      if (this.flying) {
        const old = this.y
        this.y += this.vy * dt - (gravity * dt * dt) / 2
        this.vy -= gravity * dt
        below = this.vy < 0 && this.map.support(this.x, this.z, old, this.y)
        if (below) {
          this.y = below.y
          this.vy = 0
          this.flying = false
          this.vertex()
        } else if (this.y < height(t) - 8) {
          this.dead = 'fall'
          break
        }
      }
      if (!this.flying && this.map.touches(this.x, this.z, this.y)) {
        this.dead = 'wall'
        break
      }
      for (const g of this.map.gems)
        if (Math.abs(g - t) < 0.1 && !this.diamonds.includes(g)) {
          let p = this.map.at(g)
          if (Math.hypot(this.x - p.x, this.z - p.z, this.y - p.y) < 0.57)
            this.diamonds.push(g)
        }
      // x + z = speed * t, including on the alternate roads.
      for (const s of saves)
        if (prev < s && t >= s) {
          this.checkpoints.push(s)
          const g = checkpointGroup(s)
          if (crownSaves.includes(s) && !this.collected.includes(g))
            this.collected.push(g)
        }
      if (t === n) {
        if (this.flying) throw new Error('自动演奏在空中遇到转弯点 ' + n)
        this.turn()
      }
    }
  }
  revive() {
    let s = this.checkpoints.at(-1)
    if (!s) return
    const g = checkpointGroup(s)
    const r = new Run(this.map, s)
    r.checkpoints = this.checkpoints.slice()
    r.collected = this.collected.slice()
    r.spent = [...new Set([...this.spent, g])]
    r.diamonds = this.diamonds.filter((g) => g < s)
    return r
  }
  get crowns() {
    return this.collected.filter((g) => !this.spent.includes(g)).length
  }
}
