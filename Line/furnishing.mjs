export const diningWalls = [
  [117.4,41,10.8,.6,1.32], [149.7,41,44.6,.6,1.32],
  [112,67,.6,52,1.32], [172,64.75,.6,47.5,1.32],
  [142,94,60,.6,5.8], [122.7,41,.78,.9,1.65], [127.3,41,.78,.9,1.65],
]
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
  (t > 28.44 && t < stars[0]) ||
  (t > stars[1] && t < 107.6) ||
  (t > 122 && t < 141.6) ||
  (t > 149 && t < 162) ||
  t > 165
// Two consecutive sixteenths at 168 BPM. Never infer a bend from a shortcut.
export function triplets(edges) {
  const dt = 60 / (168 * 4)
  const fast = e => Math.abs(e.b-e.a-dt)<.00001
  const runs=[]
  for(let i=1;i<edges.length-2;i++){
    if(!fast(edges[i]) || !fast(edges[i+1]))continue
    const a=edges[i].a, b=edges[i+1].b
    const start=a-Math.min(.11,(a-edges[i-1].a)/2)
    const end=b+Math.min(.11,(edges[i+2].b-b)/2)
    const prev=runs.at(-1)
    if(prev && start<=prev.end+1e-7)prev.end=end
    else runs.push({start,end})
  }
  return runs
}
export function plan(roads, at) {
  const bay = 25 / 14,
    objects = []
  const key = (x, z) => x * 4096 + z
  const mainEdges = roads.filter((e) => !e.alt)
  const preBlockedBoxes=[]
  // Translation by (+h,-h) preserves x+z, hence the exact time of
  // every turn. Both rails are constructed solely from the main chart.
  for(const {start,end} of triplets(mainEdges)){
    if(!flat((start+end)/2))continue
    const type=start<38?'piano':start<150?'ice':'lab'
    const knots=[start,...mainEdges.map(e=>e.a).filter(t=>t>start&&t<end),end]
    const h=1.25, thickness=.32
    for(const sign of [-1,1]){
      let last
      const rail=(x,z,w,d)=>objects.push({x,z,w,d,t:(x+z)/10,y:at((x+z)/10).y,
        type,rhythm:true,id:objects.length})
      for(const t of knots){
        const p=at(t), x=p.x+sign*h, z=p.z-sign*h
        rail(x,z,thickness,thickness)
        if(last){
          const dx=x-last.x,dz=z-last.z
          rail((x+last.x)/2,(z+last.z)/2,dx>.001?dx-thickness:thickness,
            dz>.001?dz-thickness:thickness)
        }
        // Adjacent chart points are at most 1.1 units apart here.
        preBlockedBoxes.push({x:p.x,z:p.z,r:h+thickness/2,type})
        last={x,z}
      }
    }
  }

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

    // Mark only room() cells that physically overlap pre-built precision rhythm blocks or road lanes!
    for (const pb of preBlockedBoxes) {
      if (pb.type !== type) continue
      const reach = pitch * 0.5 + pb.r - 0.14
      for (
        let i = Math.ceil((pb.x - reach) / pitch);
        i <= Math.floor((pb.x + reach) / pitch);
        i++
      )
        for (
          let j = Math.ceil((pb.z - reach) / pitch);
          j <= Math.floor((pb.z + reach) / pitch);
          j++
        )
          occupied.add(cell(i, j))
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
      let fits = false
      const sizes = kind
        ? [
            [2, 2],
            [2, 1],
            [1, 2],
          ]
        : small
          ? [
              [2, 2],
              [2, 1],
              [1, 2],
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

  room(-0.45, 7.06, bay, 'park')
  room(8.3, 16.25, bay, 'orchard')
  room(16.25, 26.48, bay, 'dining')
  room(28.52, 38.4, bay / 2, 'piano')
  room(51.24, 60.9, bay, 'files')
  room(61, 85.45, bay, 'audience')
  room(85.7, 99.4, bay, 'home')
  room(99.5, 107.35, bay, 'roof')
  room(122.25, 141.35, bay / 2, 'ice')
  room(149.2, 161.8, bay / 2, 'snow')
  room(165.6, 188.4, bay / 2, 'lab')
  room(188.6, 200.88, bay / 2, 'final')

  // Symmetrical Grand Concert Hall seating banks flanking the final 60-unit
  // central red-carpet aisle (x = 1035, z = 983..1031) leading to the perpendicular stage!
  const hallY = at(204).y
  for (let row = 0; row < 12; row++) {
    const rz = 984.2 + row * 4.0
    for (const side of [-1, 1]) {
      // Inner aisle seating block + outer grand seating tier
      for (const [offX, bw] of [
        [4.1, 4.4],
        [9.6, 5.4],
        [15.8, 5.6],
      ]) {
        const bx = 1035.0 + side * offX
        objects.push({
          x: bx,
          z: rz,
          t: (bx + rz) / 10,
          y: hallY,
          w: bw,
          d: 2.8,
          type: 'concertRow',
          id: row * 7 + (side > 0 ? 3 : 1) + Math.round(offX),
        })
      }
    }
  }
  // Close walkable-looking gaps along each flank with visible fixtures.
  const occupied=objects.concat(diningWalls.map(([x,z,w,d])=>({x,z,w,d})))
  const bursts=triplets(mainEdges)
  for(const e of mainEdges){
    if(e.b>201 || e.b-e.a<.16)continue
    const n=Math.ceil((e.b-e.a)*10/.72)
    for(const side of [-1,1]){
      let last
      for(let i=0;i<n;i++){
        const t=e.a+(e.b-e.a)*(i+.5)/n
        if(!flat(t)||bursts.some(b=>t>b.start-.15&&t<b.end+.15))continue
        const p=at(t), entrance=t>15.35&&t<16.6
        const dist=entrance?1.82:1.68
        const x=p.x+(e.vertical?side*dist:0),z=p.z+(e.vertical?0:side*dist)
        const len=(e.b-e.a)*10/n,w=e.vertical?.64:len,d=e.vertical?len:.64
        if(roads.some(r=>x+w/2>r.x-1.04&&x-w/2<r.X+1.04&&z+d/2>r.z-1.04&&z-d/2<r.Z+1.04)
          || occupied.some(o=>Math.abs(x-o.x)<(w+o.w)/2-.001&&Math.abs(z-o.z)<(d+o.d)/2-.001)){
          last=null
          continue
        }
        if(last&&Math.abs(t-last.end-len/10)<.00001){
          last.x=(last.x*last.n+x)/(last.n+1)
          last.z=(last.z*last.n+z)/(last.n+1)
          last.n++
          if(e.vertical)last.d+=len
          else last.w+=len
          last.end=t
          last.t=(last.x+last.z)/10
          continue
        }
        last={x,z,w,d,t:(x+z)/10,end:t,n:1,y:p.y,id:objects.length,rhythm:true,
          type:t<16.6?'planter':t<26.48?'seat':t<38?'piano':t>122&&t<162?'ice':t>165&&t<189?'lab':'audience'}
        occupied.push(last)
        objects.push(last)
      }
    }
  }
  return objects
}
