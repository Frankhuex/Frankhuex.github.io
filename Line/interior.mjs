import { diningWalls, seating } from './furnishing.mjs'
const wood = 0x794532,
  walnut = 0x4a2726,
  brass = 0xe2ad5a,
  pearl = 0xfff0cf,
  velvet = 0x9d3042,
  spruce = 0x21615b,
  iron = 0x23354c,
  marble = 0xf2e8d8,
  terracotta = 0xc47b54,
  cyanGlow = 0x6ef0e3,
  warmBulb = 0xffe49b

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)
const easeOutQuart = (u) => 1 - (1 - u) ** 4
const easeOutBack = (u) => {
  const c1 = 2.1,
    c3 = c1 + 1
  return 1 + c3 * (u - 1) ** 3 + c1 * (u - 1) ** 2
}
// Impact slam curve: fast gravity drop + crisp landing squash-bounce!
const easeSlam = (u) => {
  if (u < 0.72) return (u / 0.72) ** 2
  const b = (u - 0.72) / 0.28
  return 1 - Math.sin(b * Math.PI) * 0.14
}

// Binary-search nearest actual musical note timestamp in map.times!
function snapBeat(times, target) {
  let lo = 0,
    hi = times.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (times[mid] < target) lo = mid + 1
    else hi = mid
  }
  if (lo > 0 && Math.abs(times[lo - 1] - target) < Math.abs(times[lo] - target))
    return times[lo - 1]
  return times[lo]
}

// Cutaway Western restaurant (Ch 1): glazed arches, open chef's kitchen,
// back-lit wine bar with colored bottles, and the upright piano!
export function diningRoom(box, t) {
  const b = (x, z, y, w, d, h, c, k = 0, roll = 0, yaw = 0) =>
    box(x, y, -z, w, h, d, c, k, roll, yaw)
  const wall = (x, z, w, d, h) => {
    b(x, z, h / 2, w, d, h, spruce)
    b(x, z, h, w + 0.14, d + 0.14, 0.16, brass)
    b(x, z, 0.12, w + 0.12, d + 0.12, 0.24, walnut)
  }
  for(const dims of diningWalls) wall(...dims)
  for (const x of [122.7, 127.3]) {
    b(x, 41, 2.15, 0.95, 0.95, 0.95, warmBulb, 1)
  }
  for (let x = 118; x < 170; x += 9) {
    b(x, 93.62, 3.4, 7.2, 0.18, 3.4, pearl)
    b(x, 93.5, 3.4, 6.8, 0.15, 3.1, 0x93bfca)
    for (const mx of [-1.7, 0, 1.7])
      b(x + mx, 93.36, 3.4, 0.11, 0.16, 3.15, spruce)
    b(x, 93.36, 3.9, 6.85, 0.16, 0.11, spruce)
    b(x, 93.22, 1.6, 7.8, 0.74, 0.22, wood)
    for (const side of [-3.2, 3.2])
      b(x + side, 93.28, 3.45, 0.72, 0.28, 3.5, velvet)
  }
  b(114.2, 62, 1.04, 3, 34, 2.08, iron)
  b(114.2, 62, 2.12, 3.28, 34, 0.18, marble)
  for (let z of [50, 53, 56, 59]) {
    b(114.2, z, 2.24, 2.16, 1.63, 0.1, iron)
    b(114.2, z, 2.52, 1.5, 1.35, 0.78, z === 53 ? terracotta : 0x728692, 1)
    b(114.2, z, 2.9, 1.55, 1.36, 0.18, iron, 1)
  }
  b(114.2, 54.5, 5.0, 3.9, 11, 0.55, 0x516774)
  b(114.2, 54.5, 6.0, 2.0, 6.2, 1.65, iron)
  b(115, 86, 2.4, 1.2, 10, 4.6, walnut)
  for (let row = 1.2; row <= 4.1; row += 0.95) {
    b(115.5, 86, row, 0.4, 9.2, 0.12, brass)
    for (let bz = 82; bz <= 90; bz += 1.1)
      b(115.5, bz, row + 0.34, 0.26, 0.26, 0.56, (bz * 7 + row * 3) % 2 ? 0x4b8a5f : velvet)
  }
  b(118.7, 68, 1, 1.62, 23, 2, wood)
  b(118.7, 68, 2.04, 2.05, 23, 0.22, marble)
  for (let j = 0; j < 5; j++) {
    b(118.7, 59.5 + j * 4.1, 2.46, 1.32, 1.32, 0.65, j % 2 ? brass : 0xb4cccf, 1)
    b(118.7, 59.5 + j * 4.1, 3.8, 0.62, 0.62, 0.36, brass, 2)
  }
  // Sculpted Upright Restaurant Piano: carved walnut soundboard, brass candle sconces,
  // sheet-music score pages, two-tier 88 keys (ebony sharps + ivory naturals) & 3 brass pedals!
  b(151, 91.85, 1.38, 3.9, 1.32, 2.76, walnut)
  b(151, 91.85, 2.8, 4.1, 1.44, 0.14, brass)
  for (const px of [-1.2, 0, 1.2])
    b(151 + px, 91.16, 2.1, 0.95, 0.08, 0.88, 0x381c1b)
  for (const sx of [-1.55, 1.55]) {
    b(151 + sx, 91.05, 2.05, 0.14, 0.24, 0.12, brass)
    b(151 + sx, 90.96, 2.24, 0.14, 0.14, 0.22, warmBulb, 4)
  }
  b(151, 91.1, 1.72, 1.25, 0.1, 0.52, pearl)
  b(151, 90.98, 1.18, 3.56, 0.72, 0.2, walnut)
  b(151, 90.92, 1.28, 3.42, 0.58, 0.1, pearl)
  for (let k = -8; k <= 8; k++) {
    if ((k + 14) % 7 === 2 || (k + 14) % 7 === 6) continue
    b(151 + k * 0.19, 91.04, 1.35, 0.09, 0.34, 0.08, iron)
  }
  for (const pd of [-0.26, 0, 0.26])
    b(151 + pd, 91.08, 0.12, 0.09, 0.32, 0.07, brass)
  b(151, 89.9, 0.48, 1.85, 0.78, 0.96, velvet)
  // Crimson-and-brass performance rug in front of the upright piano for Beidai's show!
  b(148.5, 88.0, 0.025, 13.5, 3.6, 0.05, velvet, 1)
  b(148.5, 88.0, 0.015, 13.9, 4.0, 0.03, brass, 1)
  b(162, 90.5, 1, 8.6, 2.1, 2, wood)
  b(162, 90.5, 2.08, 8.9, 2.3, 0.22, marble)
  b(163.5, 90.5, 2.58, 1.9, 1.35, 0.86, iron)
  b(159.5, 90.5, 2.52, 2.4, 1.3, 0.78, 0xa8d5de)
  for (let k = -1; k <= 1; k++)
    b(159.5 + k * 0.65, 90.5, 2.4, 0.45, 0.45, 0.32, 0xe59b4c, 1)
  // Open-kitchen chefs in crisp white double-breasted coats & tall pleated chef toques!
  for (const [idx, cz] of [55.5, 64.5].entries()) {
    const chop = Math.sin(t * 7.5 + idx * 2.1) * 0.14
    b(116.5, cz, 0.65, 0.62, 0.56, 1.3, iron, 1)
    b(116.5, cz, 1.65, 0.92, 0.76, 1.25, pearl, 1)
    b(116.5, cz, 2.58, 0.76, 0.76, 0.82, 0xffc398, 1)
    b(116.45, cz, 3.28, 0.84, 0.84, 0.78, pearl, 1)
    b(117.15, cz + 0.25, 1.72 + chop, 0.58, 0.24, 0.24, 0xffc398, 1)
  }
  // Bartender / sommelier in claret waistcoat behind the espresso & pastry counter
  b(161.6, 92.2, 0.65, 0.62, 0.56, 1.3, iron, 1)
  b(161.6, 92.2, 1.65, 0.9, 0.68, 1.22, velvet, 1)
  b(161.6, 92.2, 2.55, 0.74, 0.74, 0.8, 0xffc398, 1)
  b(161.6, 92.28, 2.75, 0.8, 0.78, 0.52, walnut, 1)
}

export function furnish(map, t, box) {
  for (const o of map.furniture) {
    if (o.t < t - 11 || o.t > t + 13) continue
    const { x, z, y, w, d, id, type } = o

    // Precompute beat-snapped trigger timestamp & outward slide vector once per object!
    if (o._mode === undefined) {
      const rp = map.at(Math.max(0, Math.min(207, o.t)))
      const dx = x - rp.x,
        dz = z - rp.z
      const dist = Math.hypot(dx, dz) || 1
      o._dist = dist
      // Outward unit vector in Three.js world space (away from road -> never crosses path!)
      o._ox = dx / dist
      o._oz = -dz / dist
      // Snap trigger to an EXACT ms chart note ~1.7s..2.3s ahead of o.t (right in camera view!)
      o._beat = snapBeat(map.times, Math.max(0, o.t - 2.15))
      o._beat2 = snapBeat(map.times, Math.max(0, o.t - 1.55))

      // Assign PPT / Dancing-Line entrance choreography matching each act's story mood:
      // 'static' = exists solidly by default (with beat-synced top accents/lights!)
      // 'sky'    = slams down from overhead on the beat with landing squash!
      // 'slide'  = glides horizontally inward from the side on the beat!
      // 'flip'   = hinges upright 90 deg from flat like a pop-up book!
      // 'pop'    = elastic spring-bloom on the beat!
      // 'twirl'  = graceful 360-deg waltz spin-bloom on the beat!
      // 'rise'   = sharp subterranean thrust on the beat!
      if (o.rhythm) {
        // High-speed 16th-note rhythm curbs & dual-route median dividers exist 100% solidly well ahead!
        o._mode = 'static'
        o._beat = -6
        o._beat2 = -6
      } else if (type === 'park' && o.t < 5.6) {
        // Opening park beds, shrubs & trees exist 100% solidly from t = 0 (zero out-of-bounds gap illusion!)
        o._mode = 'static'
        o._beat = -6
        o._beat2 = -6
      } else if (type === 'dining' || type === 'booth' || type === 'seat') {
        o._mode = 'static' // Restaurant tables exist solidly; chairs & hot dishes animate on beat!
      } else if (type === 'concertRow') {
        // Grand Concert Hall rows: outer tiers anchored solidly, inner corridor tiers glide/hinge gracefully well ahead!
        o._mode = Math.abs(x - 1035) > 6.5 ? 'static' : 'flip'
        o._beat = snapBeat(map.times, Math.max(196.5, o.t - 2.8))
        o._beat2 = snapBeat(map.times, Math.max(197.0, o.t - 2.1))
      } else if (type === 'park' || type === 'orchard') {
        o._mode = id % 3 === 1 ? 'slide' : 'static' // Stone beds solid/slide; blossoms pop on beat!
      } else if (type === 'piano') {
        o._mode = id % 3 === 0 ? 'flip' : id % 3 === 1 ? 'sky' : 'slide'
      } else if (type === 'files') {
        o._mode = id % 3 && w >= 2.2 ? 'static' : 'slide'
      } else if (type === 'audience') {
        o._mode = dist > 3.7 ? 'static' : id % 2 ? 'flip' : 'slide'
      } else if (type === 'final') {
        o._mode = dist > 3.4 ? 'static' : 'twirl'
      } else if (type === 'post') {
        o._mode = 'twirl'
      } else if (type === 'home') {
        o._mode = id % 3 === 0 ? 'sky' : id % 3 === 1 ? 'slide' : 'pop'
      } else if (type === 'roof') {
        o._mode = id % 3 === 0 ? 'static' : 'sky'
      } else if (type === 'ice' || type === 'snow') {
        o._mode = id % 3 === 0 ? 'sky' : id % 3 === 1 ? 'slide' : 'rise'
      } else {
        // 'lab' (collapsing polar crustal research station!)
        o._mode = id % 3 === 0 ? 'static' : id % 3 === 1 ? 'slide' : 'sky'
      }
    }

    // Even across long rests the whole footprint must be visible before contact.
    const deadline=o.t-(w+d)/20-.75
    o._beat=Math.min(o._beat,deadline)
    o._beat2=Math.min(o._beat2,deadline)
    const mode = o._mode
    // Snappy beat-locked animation window (0.58s duration -> crisp musical punch, settled >0.9s before arrival!)
    const raw =
      mode === 'static' ? 1 : clamp01((t - o._beat) / 0.62)
    if (raw <= 0.005) continue
    const raw2 = clamp01((t - o._beat2) / 0.52)
    const eQuart = easeOutQuart(raw)
    const eBack = easeOutBack(raw)
    const eBack2 = easeOutBack(raw2)
    const slam = easeSlam(raw)

    let offX = 0,
      offY = 0,
      offZ = 0,
      sXY = 1,
      sH = 1,
      yawAnim = 0,
      pitchAnim = 0

    if (mode === 'sky') {
      // Slams down from the sky on the beat with impact squash-and-stretch!
      offY = (1 - slam) * 7.8
      const squash = raw > 0.68 && raw < 0.96 ? Math.sin(((raw - 0.68) / 0.28) * Math.PI) * 0.16 : 0
      sXY = 1 + squash * 0.7
      sH = Math.max(0.15, 1 - squash)
    } else if (mode === 'slide') {
      // Glides horizontally inward from outside the corridor right on the beat!
      const slideDist = (1 - eQuart) * 3.6
      offX = o._ox * slideDist
      offZ = o._oz * slideDist
    } else if (mode === 'flip') {
      // Hinges 90 deg upright from the floor on the beat!
      pitchAnim = (1 - eBack) * -1.48
      sH = Math.max(0.08, eQuart)
      offY = (1 - eQuart) * -0.45
    } else if (mode === 'pop') {
      sXY = Math.max(0.08, Math.min(1.15, eBack))
      sH = Math.max(0.08, eBack)
    } else if (mode === 'twirl') {
      sXY = Math.max(0.08, Math.min(1.12, eBack))
      sH = Math.max(0.08, eBack)
      yawAnim = (1 - eQuart) * Math.PI * 1.5
      offY = (1 - eQuart) * 1.4
    } else if (mode === 'rise') {
      offY = (1 - eBack) * -3.4
      yawAnim = (1 - eQuart) * 0.95 * (id % 2 ? 1 : -1)
      sXY = 0.35 + 0.65 * eQuart
    }

    const p = (u, v, h, a, b, c, color, k = 0, angle = 0) =>
      box(
        x + offX + u * sXY,
        y + offY + h * sH,
        -z + offZ + v * sXY,
        a * sXY,
        c * sH,
        b * sXY,
        color,
        k,
        0,
        angle + yawAnim,
        pitchAnim,
      )
    // Secondary beat-synced accent (blossoms popping, dishes dropping, screens flashing!)
    const p2 = (u, v, h, a, b, c, color, k = 0, angle = 0, skyDrop = false) => {
      if (raw2 <= 0.02) return
      const s2 = skyDrop ? 1 : Math.max(0.06, Math.min(1.18, eBack2))
      const drop2 = skyDrop ? (1 - easeSlam(raw2)) * 4.2 : 0
      box(
        x + offX + u * sXY,
        y + offY + h * sH + drop2,
        -z + offZ + v * sXY,
        a * s2,
        c * s2,
        b * s2,
        color,
        k,
        0,
        angle + yawAnim,
      )
    }

    const chair = (u, v, a, b, sign, color, slideOut = 1) => {
      const sv = v * slideOut
      p(u, sv, 0.33, a * 0.86, b * 0.83, 0.65, walnut)
      p(u, sv, 0.69, a, b, 0.21, color)
      p(u, sv + sign * b * 0.434, 1.01, a, b * 0.14, 0.66, color)
      p(u, sv + sign * b * 0.434, 1.36, a, b * 0.16, 0.07, brass)
    }

    if(type==='planter'){
      p(0,0,.23,w,d,.46,terracotta)
      p(0,0,.49,w,d,.09,pearl)
      const count=Math.ceil(Math.max(w,d)/.6)
      for(let i=0;i<count;i++){
        const k=(i+.5)/count-.5,u=w>d?k*w:0,v=d>w?k*d:0
        p(u,v,.66,.69,.69,.58,0x487643,1)
        if(i%2===0)p(u,v,.94,.32,.32,.23,id%2?pearl:0xff9686,1)
      }
    }else if (o.rhythm) {
      // Cohesive architectural balustrade / rhythm curb matching each act's native furniture palette!
      const isIce = type === 'ice',
        isLab = type === 'lab',
        isManor = type === 'piano',
        isDining = type === 'seat'
      const bodyCol = isIce
        ? 0x2b7a9e
        : isLab
          ? 0x243b52
          : isManor
            ? walnut
            : isDining
              ? wood
              : velvet
      const capCol = isIce
        ? 0xdcfaff
        : isLab
          ? 0x5c8a9e
          : isManor
            ? velvet
            : isDining
              ? spruce
              : 0x761d34
      const h = o.median ? 0.52 : 0.64
      p(0, 0, h * 0.48, w, d, h * 0.96, bodyCol)
      p(0, 0, h + 0.02, w * 0.96, d * 0.96, 0.07, capCol)
      p(0, 0, 0.05, w + 0.02, d + 0.02, 0.08, brass)
      if (o.median)
        p(0, 0, h + 0.12, w * 0.45, d * 0.45, 0.1, isIce || isLab ? cyanGlow : brass, isIce || isLab ? 4 : 0)
    } else if (type === 'dining' || type === 'booth') {
      // Tables & rugs exist solidly by default; chairs glide out & hot dishes drop in on the beat!
      const big = type === 'dining',
        { w: a, d: b, chairs } = seating(big)
      const cloth = big ? pearl : spruce
      p(0, 0, 0.024, w, d, 0.046, big ? 0xb2754d : wood)
      for (let s of [-1, 1]) p(s * a * 0.36, 0, 0.71, 0.24, b * 0.84, 1.39, wood)
      const chairSlide = 0.52 + 0.48 * easeOutQuart(raw2)
      const isHeroBooth = Math.hypot(x - 146.43, z - 60.71) < 3.6
      const guestOutfits = [0x35506b, 0x8d3b4d, 0x3b6c5e, 0xc78d58, 0x564166, 0x2d4057]
      const hairTones = [0x2b1d24, 0x4b3028, 0x1e1c26, 0x664638]
      for (const [cIdx, c] of chairs.entries()) {
        chair(c.u, c.v, c.w, c.d, c.side, big ? velvet : wood, chairSlide)
        // Lively seated restaurant patrons chatting, dining & watching Beidai's piano show!
        if (!isHeroBooth && o._dist > 3.15 && (id + cIdx) % 3 !== 2) {
          const sv = c.v * chairSlide
          const bob = Math.sin(t * 3.2 + id * 1.3 + cIdx * 2.1) * 0.04
          const watchShow = t > 16.2 && t < 24.5 ? 0.32 : 0
          const coat = guestOutfits[(id + cIdx * 2) % guestOutfits.length]
          const hCol = hairTones[(id * 3 + cIdx) % hairTones.length]
          p(c.u, sv - c.side * 0.04, 1.24 + bob, 0.66, 0.52, 0.78, coat, 1, watchShow * (x < 151 ? -0.35 : 0.35))
          p(c.u, sv - c.side * 0.04, 1.84 + bob, 0.54, 0.54, 0.56, 0xffc49b, 1, watchShow * -0.5)
          p(c.u, sv + c.side * 0.05, 1.98 + bob, 0.58, 0.56, 0.48, hCol, 1, watchShow * -0.5)
          // Raised dining forearm / clinking glass gesture
          const toast = Math.max(0, Math.sin(t * 2.7 + id + cIdx)) * 0.16
          p(c.u + 0.28, sv - c.side * 0.32, 1.38 + toast, 0.18, 0.42, 0.18, coat, 1)
        }
      }
      p(0, 0, 1.37, a, b, 0.19, wood)
      p(0, 0, 1.49, a + 0.05, b + 0.05, 0.1, cloth)
      p(0, 0, 1.555, 0.54, b + 0.07, 0.044, big ? velvet : brass)
      // Keep the 10% progress booth tabletop clean so the 10% decal is 100% unobstructed!
      const is10PctTable = Math.hypot(x - 138.4, z - 67.0) < 2.2 || Math.hypot(x - 142.0, z - 61.6) < 2.2
      if (!is10PctTable) {
        for (let s of [-1, 1])
          for (let j of big ? [-1, 1] : [1]) {
            const u = s * a * 0.266,
              v = big ? j * 0.62 : 0
            p2(u, v, 1.59, 0.79, 0.79, 0.094, big ? 0x819999 : pearl, 1, 0, true)
            p2(u, v, 1.63, 0.63, 0.63, 0.067, pearl, 1, 0, true)
            p2(u + 0.46, v, 1.58, 0.055, 0.57, 0.04, brass, 0, 0, true)
            if (id % 3 === 1) p2(u, v, 1.73, 0.42, 0.28, 0.22, 0xd19142, 1, 0, true)
          }
        p(0, 0, 1.84, 0.24, 0.24, 0.52, id % 2 ? spruce : brass)
        p2(0, 0, 2.16, 0.48, 0.48, 0.38, id % 2 ? velvet : warmBulb, id % 2 ? 1 : 4)
      }
    } else if (type === 'seat') {
      const nearSouth = z < 47,
        nearNorth = z > 86
      if (w > d * 1.35) {
        const faceSign = nearNorth ? -1 : 1
        for (let s of [-1, 1]) chair((s * w) / 4, 0, w * 0.46, d, faceSign, velvet)
      } else if (d > w * 1.35 || nearSouth || nearNorth) {
        p(0, 0, 0.45, w, d, 0.9, wood)
        p(0, 0, 0.94, w + 0.04, d + 0.04, 0.12, marble)
        p2(0, 0, 1.24, Math.min(w, d) * 0.45, Math.min(w, d) * 0.45, 0.5, id % 2 ? brass : spruce, 1)
        if (id % 2)
          p2(0, 0, 1.62, Math.min(w, d) * 0.55, Math.min(w, d) * 0.55, 0.36, warmBulb, 4)
      } else {
        p(0, 0, 0.36, w * 0.92, d * 0.92, 0.72, terracotta)
        p(0, 0, 0.74, w * 0.96, d * 0.96, 0.08, brass)
        p2(0, 0, 1.22, w * 0.76, d * 0.76, 0.85, 0x3b7a4a, 1)
        p2(0.08, -0.05, 1.74, w * 0.52, d * 0.52, 0.62, 0x5c9b52, 1)
      }
    } else if (type === 'park' || type === 'orchard') {
      // Stone beds grounded; shrubs & apricot/cherry trees burst into bloom right on the beat!
      const blossom = id % 3 === 0
      p(0, 0, 0.22, w, d, 0.44, 0xc9a882, 6)
      p(0, 0, 0.54, w * 0.94, d * 0.94, 0.34, id % 2 ? 0x3f7b47 : 0x558f41, 6)
      const n = Math.min(6, Math.max(2, Math.ceil((w * d) / 3.5)))
      for (let j = 0; j < n; j++) {
        const u = 0.24 * w * Math.sin(13 * j + id),
          v = 0.24 * d * Math.cos(j * 17 - id)
        p2(
          u,
          v,
          0.86,
          Math.min(0.85, w * 0.36),
          Math.min(0.85, d * 0.36),
          0.54,
          blossom ? (j % 2 ? 0xff9e9e : pearl) : 0x7cb04b,
          1,
        )
      }
      if (w > 2.4 && d > 2.4 && id % 3 !== 1) {
        p2(0, 0, 1.25, 0.34, 0.34, 2.1, wood)
        p2(0, 0, 2.48, w * 0.66, d * 0.66, 1.88, blossom ? 0xf6a3a1 : 0x578e47, 1)
        p2(-0.26, 0.14, 3.15, w * 0.48, d * 0.48, 1.38, blossom ? 0xffcdc3 : 0x84b85b, 1)
      } else if (w > 1.8 && id % 7 === 0) {
        p(0, 0, 0.92, 0.24, 0.24, 0.5, marble)
        p2(0, 0, 1.28, 0.42, 0.42, 0.32, warmBulb, 4)
        p(0, 0, 1.54, 0.66, 0.66, 0.24, 0x6f7c85, 2)
      }
    } else if (type === 'piano') {
      // Gothic Meichuan Manor: Hinge-Flip Cabinets, Sky-Drop Candelabra & Lateral-Slide Divans!
      const smallBlock = Math.min(w, d) < 1.1
      if (smallBlock) {
        p(0, 0, 0.48, w, d, 0.96, marble)
        p(0, 0, 0.98, w * 1.02, d * 1.02, 0.1, brass)
        p2(0, 0, 1.26, w * 0.66, d * 0.66, 0.44, velvet, 1)
      } else if (id % 3 === 0) {
        p(0, 0, 0.9, w, d, 1.8, walnut)
        p(0, 0, 1.84, w * 0.94, d * 0.94, 0.1, 0x341918)
        for (const sx of [-0.42, 0.42])
          for (const sz of [-0.42, 0.42])
            p(sx * w, sz * d, 1.94, 0.18, 0.18, 0.16, brass, 1)
        p2(0, 0, 2.08, Math.min(0.62, w * 0.32), Math.min(0.62, d * 0.32), 0.44, marble, 1)
        p2(0, 0, 2.42, Math.min(0.75, w * 0.4), Math.min(0.75, d * 0.4), 0.38, id % 2 ? velvet : brass, 1)
        for (let lv of [0.52, 1.02, 1.48])
          p(0, 0, lv, w * 0.88, d * 0.94, 0.22, lv === 1.02 ? velvet : pearl)
      } else if (id % 3 === 1) {
        p(0, 0, 0.56, w, d, 1.12, walnut)
        p(0, 0, 1.16, w + 0.04, d + 0.04, 0.1, marble)
        p(0, 0, 1.46, 0.18, 0.18, 0.52, brass)
        for (const cx of [-0.28, 0, 0.28]) {
          p(cx, 0, 1.72, 0.08, 0.08, 0.26, pearl)
          p2(cx, 0, 1.9, 0.14, 0.14, 0.18, warmBulb, 4)
        }
      } else {
        p(0, 0, 0.36, w, d, 0.72, velvet)
        p(0, 0, 0.76, w * 0.94, d * 0.94, 0.14, 0x761d34)
        p(0, 0, 0.1, w, d, 0.12, brass)
      }
    } else if (type === 'concertRow') {
      // Grand Perpendicular Symphony Hall Audience Rows (X/Z aligned, facing +gameZ / -worldZ stage!):
      const distAisle = Math.abs(x - 1035)
      const riser = distAisle > 12 ? 0.84 : distAisle > 7 ? 0.42 : 0.1
      p(0, 0, riser * 0.5, w + 0.18, d + 0.16, riser, walnut)
      p(0, -d * 0.46, riser + 0.03, w + 0.22, 0.12, 0.06, brass)
      const n = Math.max(3, Math.round(w / 1.32))
      const outfits = [0x22344e, 0x7c263c, 0x2a5653, 0x4b3556, 0x1e2433, 0x9c6b49]
      for (let i = 0; i < n; i++) {
        const cu = w * ((i + 0.5) / n - 0.5)
        const sw = (w / n) * 0.9
        // Velvet symphony seat facing -worldZ (backrest on +worldZ side!)
        p(cu, 0.08, riser + 0.32, sw * 0.84, 0.95, 0.62, walnut)
        p(cu, 0.04, riser + 0.68, sw, 1.05, 0.22, velvet)
        p(cu, 0.52, riser + 1.06, sw, 0.18, 0.72, velvet)
        p(cu, 0.52, riser + 1.44, sw, 0.2, 0.07, brass)
        // Packed cheering concertgoers applauding Qixing & Qianxia on the perpendicular stage!
        if ((id + i) % 6 !== 5) {
          const stand = t > 204.2 && (id + i) % 2 === 0 ? 0.26 : 0
          const cheer = Math.abs(Math.sin(t * 7.8 + id * 1.9 + i * 1.3)) * 0.18
          const coat = outfits[(id * 3 + i) % outfits.length]
          p(cu, -0.02, riser + 1.2 + stand + cheer, 0.62, 0.48, 0.74 + stand, coat, 1)
          p(cu, -0.02, riser + 1.78 + stand * 1.3 + cheer, 0.5, 0.5, 0.52, 0xffc69e, 1)
          p(cu, 0.06, riser + 1.92 + stand * 1.3 + cheer, 0.54, 0.52, 0.46, (id + i) % 2 ? 0x261a22 : 0x52342c, 1)
          // Applauding hands raised toward the stage!
          for (const hs of [-0.22, 0.22])
            p(cu + hs, -0.28, riser + 1.56 + stand + cheer * 1.35, 0.16, 0.26, 0.18, 0xffc69e, 1)
        }
      }
    } else if (type === 'audience' || type === 'final') {
      const smallBlock = Math.min(w, d) < 1.1
      if (smallBlock) {
        p(0, 0, 0.45, w, d, 0.9, velvet)
        p(0, 0, 0.94, w, d, 0.12, brass)
        p2(0, 0, 1.26, w * 0.72, d * 0.72, 0.48, type === 'final' ? 0xff7b8e : pearl, 1)
      } else {
        const n = Math.max(1, Math.round(w / 1.6)),
          m = Math.max(1, Math.round(d / 1.7))
        for (let i = 0; i < n; i++)
          for (let j = 0; j < m; j++) {
            const cu = w * ((i + 0.5) / n - 0.5),
              cv = d * ((j + 0.5) / m - 0.5)
            chair(cu, cv, (w / n) * 0.94, (d / m) * 0.94, 1, velvet)
            // In Act 14 Finale ('final'), outer seats have enthusiastic concertgoers watching Qianxia!
            if (type === 'final' && o._dist > 3.6 && (id + i + j) % 2 === 0) {
              const cheer = Math.abs(Math.sin(t * 6 + id + i)) * 0.12
              p(cu, cv - 0.05, 1.12 + cheer, 0.56, 0.44, 0.62, (id + i) % 3 ? 0x263850 : 0x5d2e46, 1)
              p(cu, cv - 0.05, 1.62 + cheer, 0.46, 0.46, 0.48, 0xffc69c, 1)
              p(cu, cv - 0.1, 1.74 + cheer, 0.5, 0.48, 0.44, 0x36242c, 1)
            }
          }
      }
    } else if (type === 'ice' || type === 'snow') {
      // Arctic: Sky-Meteor Ice Slam, Lateral Ice-Floe Drift & Crevasse Crystal Thrust!
      const isSnow = type === 'snow'
      const h = 0.82 + (id % 5) * 0.24
      p(0, 0, h * 0.45, w, d, h * 0.9, isSnow ? 0x367899 : 0x226688, 6)
      p(0, 0, h * 0.96, w * 0.86, d * 0.86, 0.26, isSnow ? 0xf0fcff : 0x7fd4e8, 6)
      if (Math.min(w, d) >= 1.0 && id % 3 === 0) {
        p2(0, 0, h + 0.7, w * 0.52, d * 0.52, 1.45, 0x4ca4c6, 2)
        p2(0.1, -0.08, h + 0.48, w * 0.34, d * 0.34, 0.98, 0xd4f8ff, 2)
      } else if (isSnow && Math.min(w, d) >= 1.4 && id % 5 === 2) {
        p2(0, 0, h + 0.36, w * 0.55, d * 0.55, 0.52, 0xe07b39, 0, 0, true)
        p2(0, 0, h + 0.64, w * 0.57, d * 0.57, 0.08, iron, 0, 0, true)
      }
    } else if (type === 'files') {
      // Police HQ: Static desks with beat-dropped case dossiers & lateral-slamming file cabinets!
      if (id % 3 && w >= 2.2) {
        p(0, 0, 0.6, w * 0.92, d * 0.92, 1.2, wood)
        p(0, 0, 1.24, w, d, 0.12, walnut)
        p(-0.36, -0.1, 1.62, 0.82, 0.14, 0.56, iron)
        p2(-0.36, -0.02, 1.62, 0.72, 0.06, 0.44, 0x7ad6e8, 4)
        p2(0.18, 0.16, 1.36, 0.75, 0.55, 0.14, pearl, 0, 0.22, true) // dossier slams onto desk!
        p(0.55, -0.1, 1.52, 0.2, 0.2, 0.5, brass)
        p(0.55, -0.1, 1.84, 0.62, 0.48, 0.38, spruce, 2)
      } else {
        const drawerOut = (1 - easeOutQuart(raw2)) * 0.52
        p(0, 0, 0.78, w, d, 1.56, iron)
        for (let [idx, j] of [0.42, 1.12].entries()) {
          const pull = idx === 1 ? drawerOut : 0
          p(0, d * 0.48 + pull, j, w * 0.88, 0.08 + pull, 0.52, 0x4e717d)
          p(0, d * 0.52 + pull, j, w * 0.26, 0.08, 0.1, brass)
        }
      }
    } else if (type === 'post') {
      p(0, 0, 0.52, w, d, 1.04, marble)
      p(0, 0, 1.08, w, d, 0.12, brass)
      p(0, 0, 1.44, w * 0.76, d * 0.76, 0.56, 0xe85a71, 1)
      p(0.12, -0.1, 1.66, w * 0.48, d * 0.48, 0.36, pearl, 1)
    } else if (type === 'home') {
      if (w >= 2.2 && d >= 2.2 && id % 3 === 0) {
        p(0, 0.35 * d, 0.48, w, d * 0.3, 0.96, spruce)
        p(0, 0.12 * d, 0.28, w, d * 0.44, 0.56, 0x3b817c)
        p(0, -0.28 * d, 0.26, w * 0.72, d * 0.36, 0.52, wood)
        p2(-0.28, -0.28 * d, 0.62, 0.26, 0.26, 0.22, pearl, 0, 0, true)
        p2(0.28, -0.28 * d, 0.62, 0.26, 0.26, 0.22, brass, 0, 0, true)
      } else if (id % 3 === 1) {
        p(0, 0, 0.82, w, d, 1.64, wood)
        p(0, 0, 1.68, w, d, 0.1, walnut)
        for (let lv of [0.42, 0.86, 1.3])
          p(0, 0, lv, w * 0.86, d * 0.92, 0.24, [velvet, spruce, pearl][(id + Math.round(lv * 3)) % 3])
      } else {
        p(0, 0, 0.46, w, d, 0.92, walnut)
        p(0, 0, 0.96, w, d, 0.09, pearl)
        if (id % 2) {
          p(0, 0, 1.32, 0.2, 0.2, 0.6, brass)
          p2(0, 0, 1.72, Math.min(w, d) * 0.6, Math.min(w, d) * 0.6, 0.46, warmBulb, 4)
        } else {
          p2(0, 0, 1.34, Math.min(w, d) * 0.66, Math.min(w, d) * 0.66, 0.74, 0x458b55, 1)
        }
      }
    } else if (type === 'roof') {
      if (id % 3 === 0) {
        p(0, 0, 0.34, w, d, 0.68, iron)
        p2(0, 0, 0.74, w * 0.86, d * 0.86, 0.16, 0xffd584, 4)
      } else if (id % 3 === 1) {
        p(0, 0, 0.56, w, d, 1.12, 0x5c6e7f)
        p(0, 0, 1.16, w * 0.92, d * 0.92, 0.1, iron)
        const fan = Math.min(w, d) * 0.54
        p(0, 0, 1.25, fan, 0.12, 0.06, 0x223242, 0, t * 11 + id)
        p(0, 0, 1.25, 0.12, fan, 0.06, 0x223242, 0, t * 11 + id)
      } else {
        p(0, 0, 0.52, w, d, 1.04, 0x415364)
        p(0, 0, 1.22, 0.18, 0.18, 0.42, brass)
        const blink = Math.sin(t * 6 + id) > 0 ? 0xff3b4e : 0x7a1c28
        p2(0, 0, 1.5, 0.34, 0.34, 0.34, blink, 4)
      }
    } else {
      // Zhongfeng Polar Crustal Lab: Static Cryo-Pods Igniting on Beat + Hydraulic Lateral Racks + Sky-Slam Benches!
      const smallBlock = Math.min(w, d) < 1.1
      if (smallBlock) {
        p(0, 0, 0.56, w, d, 1.12, iron)
        p2(0, 0, 1.18, w * 0.84, d * 0.84, 0.24, cyanGlow, 4)
      } else if (id % 3 === 0) {
        p(0, 0, 0.32, w, d, 0.64, iron)
        p(0, 0, 1.08, w * 0.78, d * 0.78, 0.92, 0x4bb9c7, 1)
        p2(0, 0, 1.08, w * 0.52, d * 0.52, 0.76, cyanGlow, 4)
        p(0, 0, 1.64, w * 0.92, d * 0.92, 0.18, iron)
      } else if (id % 3 === 1) {
        p(0, 0, 0.82, w, d, 1.64, 0x1d2e3f)
        p(0, 0, 1.68, w * 0.92, d * 0.92, 0.1, 0x355366)
        for (const gx of [-0.24, 0.24])
          p(gx * w, 0, 1.78, w * 0.32, d * 0.68, 0.1, 0x13202c)
        p2(0, 0, 1.82, w * 0.14, d * 0.76, 0.12, cyanGlow, 4)
        for (let lv of [0.55, 1.05, 1.42])
          p2(0, d * 0.48, lv, w * 0.76, 0.06, 0.1, lv === 1.42 ? 0xff5a6a : cyanGlow, 4)
      } else {
        p(0, 0, 0.52, w, d, 1.04, 0x2c4257)
        p(0, 0, 1.08, w, d, 0.12, 0x8bb1bd)
        p(0, -d * 0.2, 1.48, w * 0.66, 0.18, 0.68, iron)
        p2(0, -d * 0.11, 1.48, w * 0.56, 0.08, 0.54, cyanGlow, 4)
      }
    }
  }
}
