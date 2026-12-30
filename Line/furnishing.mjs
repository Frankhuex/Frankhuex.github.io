// Shared table and chair dimensions, in floor coordinates. The thin rug
// under each group is walkable all the way to the furniture.
export function seating(big) {
  const chairs = []
  for (const side of [-1, 1]) {
    if (big)
      for (const u of [-1.12, 1.12])
        chairs.push({ u, v: side * 1.88, w: 1.42, d: 1.37, side })
    else chairs.push({ u: 0, v: side * 1.21, w: 1.63, d: 0.96, side })
  }
  return { w: big ? 4.05 : 2.86, d: big ? 2.39 : 1.64, chairs }
}
// Plan in chart coordinates. The smallest bay is an eighth note at 168 BPM.
// Mark the cells needed by the player; fit furniture in the remaining space.
export const river = [7.18, 8.18],
  stars = [38.571428571, 51.071428571]
export const flat = (t) =>
  t < river[0] ||
  (t > river[1] && t < 26.48) ||
  (t > 29 && t < stars[0]) ||
  (t > stars[1] && t < 107.6) ||
  (t > 122 && t < 141.6) ||
  (t > 149 && t < 162) ||
  t > 165
export function plan(roads, at) {
  const bay = 25 / 14,
    objects = []
  const key = (x, z) => x * 4096 + z
  function room(a, b, pitch, type) {
    const occupied = new Set(),
      candidates = new Map()
    const cell = (x, z) => key(x, z)
    const kind = type === 'dining'
    const mark = (x, z) => {
      occupied.add(cell(x, z))
      for (const [dx, dz] of [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
        [1, 1],
        [-1, -1],
        [1, -1],
        [-1, 1],
      ]) {
        let u = x + dx,
          v = z + dz
        candidates.set(cell(u, v), [u, v])
      }
    }
    for (const e of roads) {
      if (e.b < a - 0.35 || e.a > b + 0.35) continue
      for (
        let i = Math.floor(e.x / pitch + 0.05);
        i <= Math.ceil(e.X / pitch - 0.05);
        i++
      )
        for (
          let j = Math.floor(e.z / pitch + 0.05);
          j <= Math.ceil(e.Z / pitch - 0.05);
          j++
        )
          mark(i, j)
    }
    function put(i, j, w, d, name) {
      for (let u = i; u < i + w; u++)
        for (let v = j; v < j + d; v++) {
          const s = ((u + v) * pitch) / 10
          if (
            occupied.has(cell(u, v)) ||
            (kind && (u < 64 || u > 95 || v < 24 || v > 52)) ||
            s < a - 0.06 ||
            s > b + 0.06
          )
            return false
        }
      for (let u = i; u < i + w; u++)
        for (let v = j; v < j + d; v++) occupied.add(cell(u, v))
      const x = (i + (w - 1) / 2) * pitch,
        z = (j + (d - 1) / 2) * pitch
      // Leave more space on the sixteenth-note grid. Both meshes and
      // centre-contact tests use these reduced footprints.
      const gap = kind ? 0.19 : pitch < 1 ? 0.44 : 0.29
      objects.push({
        x,
        z,
        w: w * pitch - gap,
        d: d * pitch - gap,
        y: at((x + z) / 10).y,
        type: name,
        clipped: ['park', 'orchard', 'ice', 'snow'].includes(name),
        t: (x + z) / 10,
        id: i + 7 * j,
      })
      return true
    }
    if (kind) {
      // Rectangular dining room, x=112..172, z=41..94. Tables use a
      // regular four-by-four seating bay and a separate service aisle.
      for (let i = 65; i <= 96; i += 4)
        for (let j = 25; j <= 49; j += 4) {
          if (i < 69 || i > 95 || j > 48) continue
          put(i, j, 3, 3, 'dining')
        }
    }
    // Fill the inside of each elbow first. The gaps between objects are
    // physically open, not backed by an invisible collision fence.
    const small = pitch < 1
    for (const [i, j] of candidates.values()) {
      if (occupied.has(cell(i, j))) continue
      const s = ((i + j) * pitch) / 10
      if (s < a - 0.04 || s > b + 0.04) continue
      let style = type
      if (kind) style = 'seat'
      if (type === 'park' && s < 5.5 && i % 6 >= 3) continue
      let fits = false
      const sizes = kind
        ? [
            [2, 2],
            [2, 1],
            [1, 2],
          ]
        : small
          ? [
              [4, 3],
              [3, 3],
              [2, 3],
              [3, 2],
              [2, 2],
              [1, 2],
              [2, 1],
            ]
          : [
              [3, 2],
              [2, 2],
              [2, 1],
              [1, 2],
            ]
      for (const [w, d] of sizes) {
        for (const dx of [0, 1 - w])
          for (const dz of [0, 1 - d]) {
            if (!fits)
              fits = put(
                i + dx,
                j + dz,
                w,
                d,
                kind && w * d >= 4 ? 'booth' : style,
              )
          }
        if (fits) break
      }
      if (!fits) put(i, j, 1, 1, style)
    }
    if (type === 'audience') {
      // Keep the proscenium and the two soloists clear. Side banks share
      // the central seating grid, with cross aisles every fourth row.
      for (let j = 130; j < 235; j++)
        for (let i = j + 33; i <= j + 65; i++) {
          const s = ((i + j) * pitch) / 10,
            u = ((i - j) * pitch) / Math.SQRT2
          if (
            s < 66.4 ||
            s > 84 ||
            u < 46 ||
            u > 77 ||
            j % 4 === 0 ||
            i % 8 === 0 ||
            (s > 77.6 && s < 82 && u > 64)
          )
            continue
          put(i, j, 1, 1, 'audience')
        }
    }
  }
  room(0, 7.06, bay, 'park')
  room(8.3, 16.25, bay, 'orchard')
  room(16.25, 26.48, bay, 'dining')
  room(29.13, 38.4, bay / 2, 'piano')
  room(51.24, 60.9, bay, 'files')
  room(61, 85.45, bay, 'audience')
  room(85.7, 99.4, bay, 'home')
  room(99.5, 107.35, bay, 'roof')
  room(122.25, 141.35, bay / 2, 'ice')
  room(149.2, 161.8, bay / 2, 'snow')
  room(165.6, 188.4, bay / 2, 'lab')
  room(189, 200.88, bay / 2, 'final')
  // Three brass rope posts between the balcony and final stage.
  for (const i of [590, 591, 618]) {
    const a = roads[i],
      b = roads[i + 2]
    const x = a.vertical ? a.X : b.X,
      z = a.vertical ? b.Z : a.Z
    const t = (x + z) / 10
    objects.push({ x, z, t, y: at(t).y, w: 1, d: 1, type: 'post', id: i })
  }
  return objects
}
