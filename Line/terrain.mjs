import { diningWalls, flat, river, stars, plan, seating, triplets } from './furnishing.mjs'
// Cross sections perpendicular to the diagonal of equal travel time.
// End caps use the actual axis of movement to retain precise flight timing.
function clip(poly, axis, limit, sign) {
  const result = []
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i],
      b = poly[(i + 1) % poly.length]
    const da = (a[axis] - limit) * sign,
      db = (b[axis] - limit) * sign
    if (da >= 0) result.push(a)
    if (da * db < 0)
      result.push(a.map((v, k) => v + ((b[k] - v) * da) / (da - db)))
  }
  return result
}
function shape(points, y, t, pad) {
  const x = points.map((p) => p[0]),
    z = points.map((p) => p[1])
  const planes = points.map(([a, b], i) => {
    const [c, d] = points[(i + 1) % points.length]
    const u = d - b,
      v = a - c
    return [u, v, u * a + v * b, Math.abs(u) + Math.abs(v)]
  })
  return {
    points,
    y,
    t,
    pad,
    planes,
    left: Math.min(...x),
    right: Math.max(...x),
    near: Math.min(...z),
    far: Math.max(...z),
  }
}
function overlaps(q, x, z, r) {
  if (x + r < q.left || x - r > q.right || z + r < q.near || z - r > q.far)
    return false
  for (let k = 0; k < q.planes.length; k++) {
    const p = q.planes[k]
    if (p[0] * x + p[1] * z > p[2] + r * p[3] + 1e-8) return false
  }
  return true
}
export function terrain(roads, at, flights, speed, half, alternate) {
  const slabs = []
  const bins = Array.from({ length: 214 }, () => ({ ground: [], walls: [] }))
  const bin = (x, z) => bins[Math.floor((x + z) / speed) + 1]
  // Sample every real corner on both routes. Between knots all four
  // boundaries are linear, so the clearance is bounded over the full edge.
  const delta = (p) => p.x - p.z
  const point = (t, d) => [(speed * t + d) / 2, (speed * t - d) / 2]
  const cuts = Array.from(
    new Set([
      7.18,
      8.18,
      26.48,
      28.44,
      ...stars,
      107.6,
      122,
      141.6,
      149,
      162,
      165,
      ...roads.flatMap((e) => [e.a, e.b]),
    ]),
  ).sort((a, b) => a - b)

  const bursts = triplets(roads.filter(e=>!e.alt))
  const furniture = plan(roads, at)
  function register(prop) {
    for (
      let n = Math.floor(prop.t - (prop.w + prop.d) / 20);
      n <= Math.floor(prop.t + (prop.w + prop.d) / 20);
      n++
    )
      bins[n + 1]?.walls.push(prop)
  }
  for (const [x,z,w,d] of diningWalls)
    register({x,z,w,d,y:0,t:(x+z)/speed})
  for (const o of furniture) {
    if (o.type !== 'dining' && o.type !== 'booth') {
      register(o)
      continue
    }
    const { w, d, chairs } = seating(o.type === 'dining')
    register({ ...o, w: w + 0.05, d: d + 0.05 })
    for (const c of chairs) {
      const x = o.x + c.u,
        z = o.z - c.v
      register({ x, z, y: o.y, t: (x + z) / speed, w: c.w, d: c.d })
    }
  }
  const banks = []
  for (let k = 0; k <= flights.length; k++) {
    const previous = flights[k - 1],
      next = flights[k]
    const start = previous ? previous[1] - 0.55 : -0.5,
      end = next ? next[0] + 0.38 : 211
    const y = previous ? at(previous[1]).y : 0
    const knots = [start, ...cuts.filter((v) => v > start && v < end), end]
    function sample(t) {
      // Duplicate the chart on both sides at exactly the same timestamp.
      // The entire cube must leave a raised road, so .84 is sufficient here.
      if (!flat(t) && bursts.some(r=>t>=r.start-1e-8 && t<=r.end+1e-8)) {
        const d=delta(at(t)), lo=d-1.68, hi=d+1.68
        return {t,lo,hi,innerLo:hi,innerHi:lo}
      }
      const a = delta(at(t)),
        b = delta(alternate(t)),
        branch = Math.abs(a - b) > 1e-5
      const concave = flat(t)
      const margin = concave ? 0.64 : -0.64
      // d=x-z. A square extends 2*half in this coordinate.
      const room =
        (branch ? 1.02 : 1.32) +
        0.14 * Math.sin(t * 5.2) +
        0.07 * Math.sin(t * 13.5)
      const width =
        t >= 7.18 && t <= 8.18
          ? 1.56
          : concave
            ? margin + room
            : Math.max(0.98, room - 0.12)
      const lo = Math.min(a, b),
        hi = Math.max(a, b)
      return {
        t,
        lo: lo - width,
        hi: hi + width,
        innerLo: lo + width,
        innerHi: hi - width,
      }
    }
    function add(poly, t, floor) {
      if (previous) {
        const p = at(previous[1])
        poly = clip(poly, p.dir, (p.dir ? p.z : p.x) - 1.5, 1)
      }
      if (next) {
        const p = at(next[0])
        poly = clip(poly, p.dir, (p.dir ? p.z : p.x) - half, -1)
      }
      // Keep both riverbanks perpendicular (along Z) to the X-axis timber bridge.
      if (floor && t < river[0]) poly = clip(poly, 0, at(river[0]).x, -1)
      if (floor && t > river[1] && t < 16)
        poly = clip(poly, 0, at(river[1]).x, 1)
      if (poly.length < 3) return
      const q = shape(poly, y, t, next?.[2] > 0 && t > next[0] - 0.35)
      if (floor) banks.push(q)
      else slabs.push(q)
      const times = poly.map(([x,z]) => (x+z)/speed)
      const padding = 2*half/speed
      for (let n = Math.floor(Math.min(...times)-padding); n <= Math.floor(Math.max(...times)+padding); n++)
        bins[n + 1]?.['ground'].push(q)
    }
    function band(a, b) {
      const t = (a.t + b.t) / 2
      const strip = (l, r, L, R) => [
        point(a.t, r),
        point(b.t, R),
        point(b.t, L),
        point(a.t, l),
      ]
      const gapA = a.innerHi - a.innerLo,
        gapB = b.innerHi - b.innerLo
      if (gapA * gapB < -1e-9) {
        const f = gapA / (gapA - gapB)
        const m = Object.fromEntries(
          Object.keys(a).map((key) => [key, a[key] + f * (b[key] - a[key])]),
        )
        band(a, m)
        band(m, b)
        return
      }
      if (flat(t)) {
        // Whole connected floor, no raised banks or lane geometry.
        add(strip(-100, 220, -100, 220), t, true)
        return
      }
      if (gapA + gapB > 1e-7) {
        add(strip(a.lo, a.innerLo, b.lo, b.innerLo), t, false)
        add(strip(a.innerHi, a.hi, b.innerHi, b.hi), t, false)
      } else add(strip(a.lo, a.hi, b.lo, b.hi), t, false)
    }
    const allKnots = Array.from(
      new Set([...knots, ...bursts.flatMap(r=>[r.start,r.end])]),
    )
      .filter((v) => v >= start && v <= end)
      .sort((a, b) => a - b)

    for (let i = 1; i < allKnots.length; i++) {
      const a = allKnots[i - 1],
        b = allKnots[i]
      const n = Math.ceil((b - a) / 0.55)
      let v = sample(a)
      for (let j = 1; j <= n; j++) {
        const w = sample(a + ((b - a) * j) / n)
        band(v, w)
        v = w
      }
    }
  }
  function support(x, z, top, bottom = top) {
    for (const q of bin(x, z)?.ground || [])
      if (q.y <= top && q.y >= bottom && overlaps(q, x, z, half + 1e-9))
        return q
  }
  function touches(x, z, y) {
    const hitWall = bin(x, z)?.walls.some((o) => {
      const dx = Math.abs(x - o.x) / o.w,
        dz = Math.abs(z - o.z) / o.d
      return (
        y >= o.y - 1e-5 &&
        y < o.y + 1 &&
        dx <= 0.5 &&
        dz <= 0.5 &&
        (!o.clipped || dx + dz <= 0.74)
      )
    })
    return !!hitWall
  }
  return { banks, slabs, support, touches, furniture }
}
