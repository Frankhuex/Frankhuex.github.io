// Shared table and chair dimensions, in floor coordinates. The thin rug
// under each group is walkable all the way to the furniture.
export function seating(big) {
  const chairs = []
  for (const side of [-1, 1]) {
    if (big)
      for (const u of [-1.1, 1.1])
        chairs.push({ u, v: side * 1.88, w: 1.32, d: 1.24, side })
    else chairs.push({ u: 0, v: side * 1.18, w: 1.5, d: 0.88, side })
  }
  return { w: big ? 4.05 : 2.78, d: big ? 2.39 : 1.58, chairs }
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
  const mainEdges = roads.filter((e) => !e.alt)

  function room(a, b, pitch, type) {
    const occupied = new Set(),
      roadCells = new Set(),
      candidates = new Map()
    const cell = (x, z) => key(x, z)
    const kind = type === 'dining'
    const small = pitch < 1
    const dirs8 = [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
      [1, 1],
      [-1, -1],
      [1, -1],
      [-1, 1],
    ]
    const markRoad = (x, z) => {
      roadCells.add(cell(x, z))
      occupied.add(cell(x, z))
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
          markRoad(i, j)
    }

    // In fine-grid (sixteenth-note) sections, keep a generous 1-cell buffer
    // around all road cells so corridors are wide (~1.3-1.5u) instead of 0.67u.
    // Only release specific inside-elbow cells needed to block illegal bypasses.
    const elbowCells = new Set()
    if (small) {
      // Find exact 3-to-1 bypass corner cells of consecutive turns within [a, b].
      // Bypassing e0->e1->e2->e3 cuts through (e2.X, e0.Z) when e0 is horizontal,
      // or (e0.X, e2.Z) when e0 is vertical. Releasing only those cells keeps
      // all straightaways and outer walls wide (~1.3-1.6u) while blocking shortcuts.
      for (let k = 0; k < mainEdges.length - 2; k++) {
        const e0 = mainEdges[k],
          e1 = mainEdges[k + 1],
          e2 = mainEdges[k + 2]
        if (e2.b < a - 0.4 || e0.a > b + 0.4) continue
        const bx = e0.vertical ? e0.X : e2.X
        const bz = e0.vertical ? e2.Z : e0.Z
        const fx = bx / pitch,
          fz = bz / pitch
        const is =
          Math.abs(fx - Math.round(fx)) > 0.24
            ? [Math.floor(fx), Math.ceil(fx)]
            : [Math.round(fx)]
        const js =
          Math.abs(fz - Math.round(fz)) > 0.24
            ? [Math.floor(fz), Math.ceil(fz)]
            : [Math.round(fz)]
        for (const ci of is)
          for (const cj of js)
            if (!roadCells.has(cell(ci, cj))) {
              elbowCells.add(cell(ci, cj))
              candidates.set(cell(ci, cj), [ci, cj])
            }
      }
      // Expand occupied by 1 cell in cardinal + diagonal directions around roadCells,
      // except for elbowCells that block illegal shortcuts.
      for (const k of roadCells) {
        const rx = Math.round(k / 4096),
          rz = k - rx * 4096
        for (const [dx, dz] of dirs8) {
          const u = rx + dx,
            v = rz + dz
          const ck = cell(u, v)
          if (!elbowCells.has(ck)) occupied.add(ck)
        }
      }
      // Build candidate ring around the widened corridor (2 cells from road)
      for (const k of occupied) {
        const rx = Math.round(k / 4096),
          rz = k - rx * 4096
        for (const [dx, dz] of dirs8) {
          const u = rx + dx,
            v = rz + dz
          const ck = cell(u, v)
          if (!occupied.has(ck)) candidates.set(ck, [u, v])
        }
      }
    } else {
      for (const k of roadCells) {
        const rx = Math.round(k / 4096),
          rz = k - rx * 4096
        for (const [dx, dz] of dirs8) {
          const u = rx + dx,
            v = rz + dz
          const ck = cell(u, v)
          if (!occupied.has(ck)) candidates.set(ck, [u, v])
        }
      }
    }

    function put(i, j, w, d, name) {
      for (let u = i; u < i + w; u++)
        for (let v = j; v < j + d; v++) {
          const s = ((u + v) * pitch) / 10
          const wx = u * pitch
          if (
            occupied.has(cell(u, v)) ||
            (kind && (u < 64 || u > 95 || v < 24 || v > 52)) ||
            ((type === 'park' || type === 'orchard') &&
              wx > 63.4 &&
              wx < 75.9) ||
            s < a - 0.06 ||
            s > b + 0.06
          )
            return false
        }
      for (let u = i; u < i + w; u++)
        for (let v = j; v < j + d; v++) occupied.add(cell(u, v))
      const x = (i + (w - 1) / 2) * pitch,
        z = (j + (d - 1) / 2) * pitch
      // Generous clearance gap: widens concave corridors comfortably while
      // keeping rendered meshes and centre-contact tests 100% identical.
      const gap = kind ? 0.28 : small ? 0.36 : 0.48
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

    // Place compact inside-elbow blockers first in fine-grid sections so they
    // cleanly guard tight 16th-note turns without squeezing outer straights.
    if (small) {
      for (const ck of elbowCells) {
        if (occupied.has(ck)) continue
        const i = Math.round(ck / 4096),
          j = ck - i * 4096
        const s = ((i + j) * pitch) / 10
        if (s < a - 0.04 || s > b + 0.04) continue
        // Try a modest 2x2 or 1x2/2x1 if it fits away from roads, else 1x1
        let fits = false
        for (const [w, d] of [
          [2, 2],
          [2, 1],
          [1, 2],
        ]) {
          for (const dx of [0, 1 - w])
            for (const dz of [0, 1 - d]) {
              if (!fits) fits = put(i + dx, j + dz, w, d, type)
            }
          if (fits) break
        }
        if (!fits) put(i, j, 1, 1, type)
      }
    }

    // Fill the surrounding corridor flanks with substantial, readable low-poly sets.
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
              [4, 4],
              [4, 3],
              [3, 4],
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

    // Second outer scenic ring: fills behind-the-flank gaps so every concave
    // corridor looks lush, continuous, and tightly enclosed without blank seams.
    if (!kind && type !== 'audience') {
      const ring2 = new Map()
      for (const [ci, cj] of candidates.values()) {
        for (const [dx, dz] of dirs8) {
          const u = ci + dx,
            v = cj + dz
          const ck = cell(u, v)
          if (!occupied.has(ck)) ring2.set(ck, [u, v])
        }
      }
      for (const [i, j] of ring2.values()) {
        if (occupied.has(cell(i, j))) continue
        const s = ((i + j) * pitch) / 10
        if (s < a - 0.04 || s > b + 0.04) continue
        if (type === 'park' && s < 4.5 && (i + j) % 3 === 0) continue
        let fits = false
        for (const [w, d] of small
          ? [
              [3, 3],
              [3, 2],
              [2, 3],
              [2, 2],
            ]
          : [
              [2, 2],
              [2, 1],
              [1, 2],
            ]) {
          if (!fits) fits = put(i, j, w, d, type)
          if (fits) break
        }
        if (!fits) put(i, j, 1, 1, type)
      }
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
  room(188.6, 200.88, bay / 2, 'final')

  // Three ornate floral pedestals between the balcony and final stage
  // (visual base matches the 0.86 x 0.86 collision footprint 1:1).
  for (const i of [590, 591, 618]) {
    const a = roads[i],
      b = roads[i + 2]
    const x = a.vertical ? a.X : b.X,
      z = a.vertical ? b.Z : a.Z
    const t = (x + z) / 10
    objects.push({ x, z, t, y: at(t).y, w: 0.86, d: 0.86, type: 'post', id: i })
  }
  return objects
}
