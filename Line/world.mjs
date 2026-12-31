import { diningRoom } from './interior.mjs'
import { props } from './props.mjs'
// Rich architectural & natural worldplan driven by 《无只因生还》.
// Fixed world coordinates; camera-visible emergence animations settle before arrival;
// zero opaque yellow light-pillars.
const red = 0xdd3842,
  ivory = 0xffedce,
  gold = 0xe1a554,
  slate = 0x263b53,
  wood = 0x95563e,
  claret = 0x802442,
  blue = 0x407780,
  warmGlow = 0xffe49e,
  cyanGlow = 0x6ef0e3,
  stone = 0x8b959e
const { PI, sin, cos, SQRT1_2: H } = Math

export function environments({ t, at, box, beam, ramp }) {
  props({ t, at, box, beam, ramp })
  const pos = (u, s, h) => [(u + s * 10 * H) * H, h, (u - s * 10 * H) * H]
  function b(u, s, h, w, v, d, c, k = 0, a = 0, p = 0) {
    box(...pos(u, s, h), w, v, d, c, k, a, -PI / 4, p)
  }
  function line(a, c, w, color) {
    beam(pos(...a), pos(...c), w, color)
  }
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)
  const easeOutCubic = (u) => 1 - (1 - u) ** 3
  const easeOutBack = (u) => 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2

  // Trees visibly sprout & pop open their blossom canopies together (never a bare stick!)
  function tree(s, u, r, h, leaf) {
    const raw = clamp01((t - (s - 4.3)) / 2.4)
    if (raw <= 0.01) return
    const scTrunk = easeOutCubic(raw)
    const scCrown = 0.28 + 0.72 * Math.max(0, easeOutBack(clamp01((t - (s - 4.1)) / 2.2)))
    const hr = h * scTrunk,
      rr = r * scCrown
    const base = at(s)[1]
    b(u, s, base + hr * 0.39, 0.16 * r, hr * 0.78, 0.17 * r, wood)
    for (const side of [-1, 1]) {
      line(
        [u, s, base + 0.36 * hr],
        [u + side * rr * 0.39, s + 0.12 * side, base + 0.72 * hr],
        0.105 * r,
        wood,
      )
      b(
        u + side * rr * 0.34,
        s + 0.14 * side,
        base + hr * (side > 0 ? 0.89 : 0.71),
        rr * 0.96,
        rr * 0.76,
        rr,
        leaf,
        1,
        side * 0.31,
      )
    }
    b(
      u - 0.13 * rr,
      s,
      base + hr,
      rr * 0.88,
      rr * 0.66,
      rr * 0.8,
      leaf === 0xf69a99 ? 0xffcac0 : 0x97be65,
      1,
    )
  }

  // Vintage double-arm wrought-iron streetlamp
  function lamp(u, s, y) {
    const e = easeOutBack(clamp01((t - (s - 3.6)) / 1.8))
    if (e <= 0.02) return
    b(u, s, y + 1.9 * e, 0.18, 3.8 * e, 0.18, slate)
    b(u, s, y + 0.2 * e, 0.44, 0.4 * e, 0.44, slate)
    for (const side of [-0.45, 0.45]) {
      b(u + side, s, y + 3.7 * e, 0.55, 0.1, 0.12, slate)
      b(u + side, s, y + 3.95 * e, 0.38 * e, 0.48 * e, 0.38 * e, warmGlow, 4)
      b(u + side, s, y + 4.26 * e, 0.54 * e, 0.2 * e, 0.54 * e, slate, 2)
    }
  }

  // Townhouses exist solidly as grounded architecture; roofs & warm window lights animate alive!
  function house(u, s, y, w, h, d, wallCol, roofCol) {
    b(u, s, y + 0.35, w + 0.35, 0.7, d + 0.35, stone)
    b(u, s, y + h / 2, w, h, d, wallCol)
    b(u, s, y + h * 0.52, w + 0.28, 0.22, d + 0.28, ivory)
    const eRoof = easeOutBack(clamp01((t - (s - 2.6)) / 0.75))
    if (eRoof > 0.02) {
      const dropR = (1 - easeOutCubic(clamp01((t - (s - 2.6)) / 0.75))) * 3.6
      b(u, s, y + h + dropR + 1.05, w + 1.3, 2.1, d + 1.3, roofCol, 2)
      b(u + w * 0.28, s + 0.1, y + h + dropR + 1.7, 0.85, 1.8, 0.85, 0xa85544)
    }
    const cols = Math.max(2, Math.floor(w / 3.2))
    const faceS = s - d / 14.14 - 0.02
    const lit = t >= s - 2.2
    for (let i = 0; i < cols; i++) {
      const x = u + ((i + 0.5) / cols - 0.5) * (w * 0.76)
      for (const lv of [0.32, 0.72]) {
        b(x, faceS, y + h * lv, 1.38, 1.62, 0.18, slate)
        b(x, faceS - 0.01, y + h * lv, 1.16, 1.4, 0.18, lit ? 0xf7cf8e : 0x3b4d63, lit ? 4 : 0)
        b(x, faceS - 0.02, y + h * lv, 0.1, 1.44, 0.2, wood)
        b(x, faceS - 0.02, y + h * lv, 1.2, 0.1, 0.2, wood)
        b(x, faceS - 0.04, y + h * lv - 0.86, 1.46, 0.24, 0.38, wood)
        if (lv > 0.5 && eRoof > 0.2)
          b(x, faceS - 0.04, y + h * lv - 0.68, 1.25 * eRoof, 0.24 * eRoof, 0.3, 0x67a353, 1)
      }
    }
  }

  // Stepped Art-Deco skyscraper with illuminated crown penthouse & slender silver spire
  function tower(u, s, bottom, w, h, d, accent = gold) {
    const raw = clamp01((t - (s - 4.8)) / 2.8)
    if (raw <= 0.01) return
    const e = easeOutCubic(raw)
    const drop = (1 - e) * -14
    b(u, s, bottom + drop + h * 0.44, w, h * 0.88, d, slate)
    b(u, s, bottom + drop + h * 0.93, w * 0.72, h * 0.14, d * 0.72, 0x1d2f44)
    b(u, s, bottom + drop + h * 1.02, w * 0.44, h * 0.08, d * 0.44, accent, 4)
    b(u, s, bottom + drop + h + 1.5 * e, 0.14, 2.6 * e, 0.14, 0xc8d6e5)
    b(u, s, bottom + drop + h + 2.85 * e, 0.28, 0.28, 0.28, red, 4)
    const rows = Math.min(6, Math.max(2, Math.floor(h / 3.8)))
    for (let n = 1; n <= rows; n++)
      b(
        u,
        s,
        bottom + drop + h * 0.88 - n * 2.5,
        w + 0.12,
        0.36,
        d + 0.12,
        n % 3 === 1 ? accent : blue,
      )
  }

  // Stretch black limousine (Ch 1 & Ch 2: chrome grille, hood ornament, VIP tinted glass & silver rims!)
  function stretchLimo(u, s, y) {
    const e = easeOutCubic(clamp01((t - (s - 4.0)) / 2.0))
    if (e <= 0.02) return
    const drop = (1 - e) * -2.2
    b(u, s, y + drop + 0.62, 8.4, 0.84, 2.28, 0x151620)
    b(u, s, y + drop + 0.28, 8.55, 0.18, 2.34, 0x262938) // lower bumper skirt
    b(u, s, y + drop + 1.32, 5.3, 0.68, 2.02, 0x1d202e)
    // Multi-pane tinted VIP privacy windows + B/C pillars
    for (const wx of [-1.8, -0.5, 0.8, 1.95])
      b(u + wx, s, y + drop + 1.34, 1.05, 0.48, 2.07, 0x456380)
    b(u, s, y + drop + 0.7, 8.46, 0.09, 2.31, gold)
    // Chrome Rolls-style vertical radiator grille & golden Meichuan hood emblem!
    b(u - 4.22, s, y + drop + 0.62, 0.12, 0.56, 0.92, 0xd8e2ec)
    b(u - 4.12, s, y + drop + 1.08, 0.14, 0.22, 0.14, gold, 1)
    for (const dx of [-2.85, 2.85])
      for (const dz of [-1.06, 1.06]) {
        b(u + dx, s + dz * 0.08, y + drop + 0.38, 0.82, 0.78, 0.34, 0x111218, 1)
        b(u + dx, s + dz * 0.09, y + drop + 0.38, 0.44, 0.42, 0.36, 0xd0dae5, 1)
      }
    b(u - 4.21, s - 0.06, y + drop + 0.66, 0.12, 0.24, 0.45, warmGlow, 4)
    b(u - 4.21, s + 0.06, y + drop + 0.66, 0.12, 0.24, 0.45, warmGlow, 4)
    b(u + 4.22, s, y + drop + 0.68, 0.12, 0.24, 1.75, red, 4)
  }

  // Sculpted Concert Steinway Grand Piano in (u, s) diagonal coordinates:
  // Multi-curve harpsichord tail, golden cast-iron soundboard harp, copper strings,
  // 88-key two-tier ebony/ivory keyboard, brass prop stick, music rack & 3-pedal lyre!
  function grandPianoUS(u, s, y) {
    // 3 turned legs with brass caster ferrules
    for (const [lu, ls] of [
      [u - 2.35, s - 0.28],
      [u + 2.35, s - 0.28],
      [u - 1.15, s + 0.34],
    ]) {
      b(lu, ls, y + 0.82, 0.32, 1.48, 0.32, 0x1a1523)
      b(lu, ls, y + 0.12, 0.38, 0.18, 0.38, gold)
    }
    // Central brass pedal lyre & 3 golden foot pedals
    b(u, s - 0.24, y + 0.72, 0.68, 1.24, 0.18, 0x1a1523)
    for (const px of [-0.18, 0, 0.18])
      b(u + px, s - 0.3, y + 0.14, 0.1, 0.08, 0.38, gold)
    // Multi-tiered curved grand piano body (wide bass keyboard front + curved treble waist + tapered tail!)
    b(u, s - 0.14, y + 1.82, 5.6, 0.72, 2.35, 0x1a1523)
    b(u - 0.65, s + 0.12, y + 1.82, 4.1, 0.72, 2.4, 0x1a1523)
    b(u - 1.25, s + 0.32, y + 1.84, 2.5, 0.68, 1.9, 0x1f192b, 1)
    // Interior gilded cast-iron soundboard harp & silver strings!
    b(u - 0.35, s + 0.04, y + 2.18, 4.6, 0.08, 2.8, gold)
    for (let st = -4; st <= 4; st++)
      line(
        [u + st * 0.48, s - 0.24, y + 2.24],
        [u - 1.2 + st * 0.22, s + 0.32, y + 2.24],
        0.05,
        0xdbe4ef,
      )
    // Two-tier 88-key keyboard (ivory naturals + raised black sharps/flats) & music stand with open score
    b(u, s - 0.34, y + 1.72, 5.2, 0.22, 0.78, 0x15111d)
    const pitch=4.95/52
    for(let i=0;i<52;i++){
      const x=u+(i-25.5)*pitch
      b(x,s-.36,y+1.86,pitch-.006,.12,.64,ivory)
      if(i<51 && ![1,4].includes(i%7))
        b(x+pitch/2,s-.34,y+1.965,.057,.095,.38,0x14121a)
    }
    b(u, s - 0.26, y + 2.38, 1.95, 0.58, 0.12, 0x241a2e)
    for (const pg of [-0.46, 0.46])
      b(u + pg, s - 0.28, y + 2.4, 0.82, 0.48, 0.08, ivory)
    // Propped 42° glossy concert lid + brass prop stick!
    b(u - 0.35, s + 0.06, y + 3.35, 5.4, 0.14, 3.6, 0x231b30, 0, 0, -0.52)
    line([u + 2.15, s - 0.12, y + 2.18], [u + 1.75, s - 0.08, y + 3.72], 0.09, gold)
    // Tufted velvet & walnut concert bench
    b(u, s - 0.66, y + 0.56, 2.5, 0.65, 1.05, wood)
    b(u, s - 0.66, y + 0.94, 2.62, 0.18, 1.14, claret)
  }

  // Portal walls exist solidly as grand architecture (no sudden popping walls!)
  function portal(s, u, width, color, y, span = 34) {
    if (t < s - 22 || t > s + 18) return
    const drop = 0
    for (let sign of [-1, 1]) {
      const edge = u + sign * width
      b(u + (sign * (width + span)) / 2, s, y + drop + 3.22, span - width, 7, 1.35, color)
      b(edge, s, y + drop + 3.15, 1.32, 7.2, 1.92, ivory)
      for (let h of [0.33, 5.86, 6.63]) b(edge, s, y + drop + h, 1.74, 0.32, 2.15, gold)
      b(edge, s, y + drop + 7.75, 1.05, 1.6, 1.25, ivory, 2)
      b(edge, s, y + drop + 8.75, 0.55, 0.55, 0.55, gold, 3)
      for (let k = 1; k <= 3; k++) {
        const a = edge + sign * k * 4.3
        b(a, s - 0.102, y + drop + 3.61, 2.6, 3.84, 0.18, slate)
        b(a, s - 0.126, y + drop + 3.61, 2.31, 3.53, 0.18, 0xf6c581)
        b(a, s - 0.146, y + drop + 3.61, 0.13, 3.56, 0.14, wood)
        b(a, s - 0.146, y + drop + 4.2, 2.33, 0.12, 0.14, wood)
        // Pointed Gothic arch cap above each tall window
        b(a, s - 0.12, y + drop + 5.75, 2.5, 0.95, 0.22, ivory, 2)
      }
    }
  }

  function hall(start, end, u, left, right, c, y) {
    if (t < start - 22 || t > end + 18) return
    portal(start, u, start === 62.75 ? 10 : 5.65, c, y)
    const d = (end - start) * 7.071
    for (const x of [left, right]) {
      b(x, (start + end) / 2, y + 3.75, 1.15, 8.2, d, c)
      b(x, (start + end) / 2, y + 6.9, 1.45, 0.28, d, gold)
      b(x, (start + end) / 2, y + 1.35, 1.62, 0.28, d, wood)
      const bays = Math.round(d / 11)
      for (let i = 0; i < bays; i++) {
        let s = start + ((end - start) * (i + 0.5)) / bays
        const e = easeOutCubic(clamp01((t - (s - 4.2)) / 2.2))
        const drop = (1 - e) * -4.5
        b(x, s, y + drop + 3.86, 2.05, 7.8, 1.45, ivory)
        b(x, s, y + drop + 7.65, 2.48, 0.6, 2.0, gold)
        // Ornate brass wall chandelier bracket + twin candle globes (not a yellow slab!)
        const inward = x < u ? 1.25 : -1.25
        b(x + inward * 0.85, s, y + drop + 4.5, 0.55, 0.14, 0.55, gold)
        for (const ds of [-0.14, 0.14])
          b(x + inward, s + ds, y + drop + 4.82, 0.28, 0.36, 0.28, warmGlow, 1)
      }
    }
  }

  // Stationary unlit sea/void datum planes below cliffs (k=4 prevents shadow projection artifacts)
  for (const [s, y, d, c] of [
    [14, -13, 240, 0x49848b],
    [66, -24, 514, 0x1b2540],
    [126, -37, 335, 0x1c6580],
    [183, -49, 490, 0x18334f],
  ])
    b(34, s, y, 310, 1, d, c, 4)

  // Poetic ambient particles (blossom petals, twinkling pinpoint stars, cloud wisps, blizzard, rose petals)
  if (t < 20) {
    for (let k = 0; k < 24; k++) {
      const s = 0.8 + k * 0.78
      const drift = (t * 0.65 + k * 0.37) % 1
      const side = k % 2 ? -10 - (k % 5) * 2.2 : 12 + (k % 4) * 2.5
      const p = at(s)
      const baseU = (p[0] + p[2]) * H
      b(baseU + side, s, 6.8 - drift * 4.8, 0.32, 0.1, 0.24, k % 3 ? 0xffb3ba : 0xffe2e6, 4, t * 2.4 + k)
    }
  }
  if (t > 36 && t < 56) {
    // Twinkling pinpoint star-motes (no long yellow bars!)
    for (let k = 0; k < 24; k++) {
      const s = 39 + k * 0.55
      const side = k % 2 ? -13 - (k % 5) * 2.2 : 13 + (k % 5) * 2.2
      const p = at(s)
      const baseU = (p[0] + p[2]) * H
      const tw = 0.5 + 0.5 * sin(t * 5.5 + k * 1.7)
      b(baseU + side, s, p[1] + 2.5 + sin(k * 3) * 3.5, 0.32 * tw, 0.32 * tw, 0.32 * tw, k % 2 ? warmGlow : cyanGlow, 5)
    }
  }
  if (t > 106 && t < 126) {
    // Soaring white low-poly birds ("如同张开双翼的鸟儿一般向北极星飞去", Ch 5!)
    for (let k = 0; k < 9; k++) {
      const s = 111 + k * 1.3
      const p = at(s)
      const baseU = (p[0] + p[2]) * H
      const side = (k % 2 ? -11 : 12) + sin(t * 0.8 + k) * 2
      const flap = sin(t * 9 + k * 1.4) * 0.48
      const by = p[1] + 4.8 + cos(k * 2) * 1.5
      b(baseU + side - 0.36, s, by, 0.82, 0.08, 0.32, 0xffffff, 0, flap)
      b(baseU + side + 0.36, s, by, 0.82, 0.08, 0.32, 0xffffff, 0, -flap)
    }
  }
  if (t > 120 && t < 165) {
    for (let k = 0; k < 28; k++) {
      const s = 122 + k * 1.55
      const drift = (t * 0.6 + k * 0.41) % 1
      const side = k % 2 ? -14 - (k % 4) * 2 : 14 + (k % 5) * 2
      const p = at(s)
      const baseU = (p[0] + p[2]) * H
      b(baseU + side, s, p[1] + 10.0 - drift * 6.8, 0.26, 0.26, 0.26, 0xeefbff, 4, t * 1.5 + k)
    }
  }
  if (t > 190) {
    for (let k = 0; k < 24; k++) {
      const s = 191 + k * 0.7
      const drift = (t * 0.55 + k * 0.33) % 1
      const side = k % 2 ? -11 - (k % 3) * 2 : 11 + (k % 4) * 2
      const p = at(s)
      const baseU = (p[0] + p[2]) * H
      b(baseU + side, s, p[1] + 8.0 - drift * 5.0, 0.36, 0.12, 0.28, k % 2 ? 0xff6b84 : warmGlow, 4, t * 2.2 + k)
    }
  }

  // ACT 1: Xingcheng Early Spring — Townhouses, Park Bench, Utility Poles with Missing-Person Flyers & Station
  if (t < 34) {
    tree(1.27, -2, 3.8, 4.6, 0xf69a99)
    tree(2.5, 29, 3.4, 4.2, 0x6da752)
    tree(3.8, 15, 5, 6, 0x62894b)
    tree(5.4, 47, 4.2, 4.8, 0xf69a99)
    tree(7.1, 56, 4.2, 4.4, 0xf69a99)
    tree(10.9, 72, 5.8, 6.2, 0xf69a99)
    tree(13.4, 44, 4.8, 4.5, 0x517f54)
    tree(16, 78, 3.8, 5.2, 0x61864a)
    b(12, 2.7, 0.48, 3.4, 0.22, 1.2, wood)
    b(12, 2.84, 1.02, 3.4, 0.96, 0.18, wood)
    for (const dx of [-1.4, 1.4]) b(12 + dx, 2.7, 0.24, 0.18, 0.48, 1.05, slate)
    lamp(9.5, 2.6, 0)
    lamp(32, 6.2, 0)
    lamp(42, 11.4, 0)
    // Street notice board posted with Qianxia missing-person flyers ("走丢两周半", Ch 2!)
    b(39.5, 11.0, 1.35, 2.1, 1.6, 0.18, wood)
    for (const fx of [-0.55, 0, 0.55])
      b(39.5 + fx, 10.96, 1.42, 0.44, 0.62, 0.08, ivory)
    house(-8, 3.2, 0, 10, 6.8, 8, 0xf2c99d, 0xb85c48)
    house(30, 1.2, 0, 9, 6.2, 7.5, 0xe8b489, slate)
    house(42, 12.2, 0, 9.5, 7.2, 7.5, 0xeba476, slate)
    house(76, 12.2, 0, 10, 6.6, 8, 0xf1cfa0, 0x4b6e78)
    // Wrought-iron spring park fencing & stone garden lanterns enriching the outer green lawn!
    for (let s = 1.6; s <= 6.2; s += 1.15) {
      b(-2.8, s, 0.55, 0.16, 1.1, 0.16, slate)
      b(-2.8, s, 1.15, 0.24, 0.22, 0.24, gold, 1)
    }
    b(-2.8, 3.9, 0.85, 0.1, 0.08, 34, slate)
    b(-2.8, 3.9, 0.38, 0.1, 0.08, 34, slate)
    for (const [lu, ls] of [
      [18.5, 2.2],
      [25.5, 5.1],
      [62.0, 10.6],
    ]) {
      b(lu, ls, 0.45, 0.58, 0.9, 0.58, stone)
      b(lu, ls, 1.08, 0.46, 0.44, 0.46, warmGlow, 4)
      b(lu, ls, 1.44, 0.86, 0.32, 0.86, slate, 2)
    }
    // European Clocktower Station with arched platform canopy & weathervane
    const stE = easeOutCubic(clamp01((t - 9.8) / 2.5))
    const stDrop = (1 - stE) * -6
    b(44, 14.4, stDrop + 3.57, 10.5, 6.6, 6.2, 0xe3ad7b)
    b(44, 14.4, stDrop + 7.1, 11.6, 0.65, 7.2, wood)
    // Platform canopy & columns
    b(44, 13.75, stDrop + 3.5, 9.6, 0.25, 2.4, blue)
    for (const cu of [40, 44, 48]) b(cu, 13.62, stDrop + 1.75, 0.28, 3.5, 0.28, ivory)
    b(48, 14.6, stDrop + 5.8, 4.2, 11.4, 4.4, ivory)
    b(48, 14.6, stDrop + 13.0, 6.2, 4.4, 6.2, blue, 2)
    b(48, 14.6, stDrop + 15.8, 0.16, 1.8, 0.16, gold)
    b(48, 14.28, stDrop + 9.2, 3.0, 3.0, 0.26, slate, 1)
    line([48, 14.24, stDrop + 9.2], [48, 14.24, stDrop + 10.2], 0.12, ivory)
    line([48, 14.24, stDrop + 9.2], [48.72, 14.24, stDrop + 8.95], 0.11, ivory)
  }

  // ACT 2: Warm Street Western Restaurant + Meichuan Beidai's Stretch Black Limo OUTSIDE south street!
  if (t > 2 && t < 44) {
    diningRoom(box, t)
    lamp(70, 16.2, 0)
    lamp(94, 22.5, 0)
    // Parked outside the restaurant's south street entrance (x=140, z=35 -> u=74.2, s=17.5)
    stretchLimo(74.2, 17.5, 0)
    // Two stray cats curled beneath the warm entrance streetlamp
    b(71.0, 16.3, 0.28, 0.72, 0.44, 0.56, 0xe89b5a, 1)
    b(71.35, 16.25, 0.52, 0.4, 0.36, 0.38, 0xe89b5a, 1)
    b(70.3, 16.45, 0.24, 0.58, 0.38, 0.48, ivory, 1)
    // Exterior townhouses placed cleanly outside x=112..172, z=41..94
    house(8, 20.5, 0, 11, 7.4, 9, 0xdba072, slate)
    house(98, 21.5, 0, 11, 6.8, 9, 0xe6b98a, 0x5d3948)
    tree(18.5, 95, 3.8, 4.5, 0xf69a99)
    tree(24.5, 12, 4.1, 5.0, 0x5b8c51)
  }

  // ACT 3: Meichuan Gothic Manor — Pointed Gothic Arches, Crackling Fireplace & Steinway Grand Piano
  const manor = at(31)[1]
  hall(29.8, 38.4, 59, 44, 81, 0x49223d, manor)
  if (t > 12 && t < 56) {
    // Gilded wrought-iron Gothic manor gates swinging open
    for (let side of [-1, 1]) {
      const u = 59 + side * (2.53 + 5.3 * ramp(27, 29))
      for (let k = -3; k <= 3; k++)
        b(u + k * 0.76, 29.6, manor + 2.4, 0.11, 4.8, 0.13, gold)
      for (let h of [0.8, 3.8]) b(u, 29.6, manor + h, 5.02, 0.16, 0.15, gold)
    }
    // Carved stone Gothic fireplace with flickering hearth fire on the manor flank
    b(45.6, 35.2, manor + 2.2, 1.8, 4.4, 4.6, ivory)
    b(46.1, 35.2, manor + 1.3, 1.2, 2.2, 2.8, 0x1a131c)
    b(46.3, 35.2, manor + 0.8 + sin(t * 13) * 0.1, 0.7, 1.1, 1.5, 0xff7b29, 2)
    b(46.35, 35.2, manor + 0.7, 0.5, 0.7, 1.0, warmGlow, 1)
    // Sculpted Concert Steinway Grand Piano with gilded soundboard harp & copper strings!
    grandPianoUS(50.8, 34.15, manor)
    // Illuminated Stained-Glass Gothic Lancet Windows & Silver Knight Suits of Armor along the Manor walls!
    for (const [wu, inward] of [
      [44.6, 0.65],
      [80.4, -0.65],
    ]) {
      for (const ws of [31.5, 34.2, 36.8]) {
        b(wu + inward, ws, manor + 4.3, 0.18, 3.4, 1.8, slate)
        b(wu + inward * 1.15, ws, manor + 3.9, 0.12, 2.3, 1.45, ws === 34.2 ? 0xe84a68 : 0x4f9ee8, 4)
        b(wu + inward * 1.15, ws, manor + 5.35, 0.14, 0.85, 0.85, warmGlow, 4)
      }
    }
    for (const ks of [31.8, 36.6]) {
      b(46.2, ks, manor + 0.35, 1.1, 0.7, 1.1, stone)
      b(46.2, ks, manor + 1.45, 0.72, 1.5, 0.58, 0xbcc8d6)
      b(46.2, ks, manor + 2.45, 0.52, 0.58, 0.52, 0xd4dfec, 1)
      b(46.65, ks + 0.05, manor + 1.9, 0.1, 3.1, 0.1, wood) // halberd shaft
      b(46.65, ks + 0.05, manor + 3.45, 0.12, 0.55, 0.38, 0xd4dfec)
    }
  }

  // ACT 4: Starry Morse Code Skyline (Ferris Wheel + Observatory + Andromeda Star) & Police HQ
  if (t > 20 && t < 74) {
    for (let [x, s, w, h, d] of [
      [32, 39, 14, 19, 24],
      [82, 41, 13, 24, 20],
      [36, 44, 11, 22, 20],
      [48, 46, 8, 14, 15],
      [74, 48, 11, 19, 28],
      [24, 49, 18, 17, 16],
      [88, 47, 16, 22, 26],
      [34, 52, 13, 16, 22],
      [80, 53, 14, 20, 22],
      [20, 43, 14, 15, 20],
      [94, 42, 15, 18, 22],
    ])
      tower(x, s, -24, w, h, d, gold)

    // Slowly rotating illuminated Ferris Wheel on the distant night skyline!
    const fwU = 27,
      fwS = 45.5,
      fwY = -1.5
    line([fwU - 3.5, fwS, -11], [fwU, fwS, fwY], 0.45, slate)
    line([fwU + 3.5, fwS, -11], [fwU, fwS, fwY], 0.45, slate)
    for (let k = 0; k < 12; k++) {
      const a = (k * PI) / 6 + t * 0.28
      const gx = fwU + cos(a) * 7.2
      const gy = fwY + sin(a) * 7.2
      line([fwU, fwS, fwY], [gx, fwS, gy], 0.14, blue)
      b(gx, fwS, gy, 0.78, 0.88, 0.78, k % 2 ? warmGlow : cyanGlow, 1)
    }

    // Domed Astronomical Observatory + sleek telescope barrel + Andromeda Morse Star!
    b(81, 45.5, -24 + 19, 9.5, 8.2, 9.5, 0x324763)
    b(81, 45.5, -24 + 24.1, 8.6, 5.2, 8.6, ivory, 1)
    b(81, 45.5, -24 + 25.1, 1.4, 3.4, 8.8, 0x1d2b3f, 1)
    line([79.2, 45.2, -24 + 25.8], [75.2, 44.6, -24 + 29.2], 0.55, 0x26384d)
    const m = '.... . .-.. .--.   ---.. ----. -. -.... ....- .--'
      .split('')
      .map((c) => (c === '-' ? '1110' : c === '.' ? '10' : '00'))
      .join('')
    const morseOn = m[Math.floor(Math.max(0, t - 39) * 7) % m.length] === '1'
    b(
      73,
      44.5,
      9.5,
      morseOn ? 2.6 : 1.1,
      1.2,
      morseOn ? 2.6 : 1.1,
      morseOn ? 0xffffff : gold,
      5,
      0,
      t,
    )
    // Illuminated city highway river of headlights & taillights down in the night canyon + shooting stars!
    for (let c = 0; c < 18; c++) {
      const hs = 39.2 + ((c * 0.72 + t * 0.45) % 12.2)
      const laneU = c % 2 ? 56.5 : 59.2
      b(laneU, hs, -22.6, 0.42, 0.22, 0.95, c % 2 ? warmGlow : red, 4)
    }
    for (let mIdx = 0; mIdx < 3; mIdx++) {
      const prog = ((t * 0.42 + mIdx * 0.33) % 1)
      const mu = 28 + mIdx * 24 + prog * 18
      const ms = 41 + mIdx * 3.5 + prog * 1.4
      b(mu, ms, 11.5 - prog * 6.5, 1.4 * (1 - prog * 0.5), 0.14, 0.14, 0xffffff, 4, -0.35)
    }
  }

  // Police HQ Perimeter Walls & Multi-Screen CCTV Monitor Array (Ch 3: Wen Gang checking theatre CCTV!)
  if (t > 34 && t < 76) {
    for (const x of [39, 75]) {
      b(x, 56, manor + 2.9, 1.1, 5.8, 62, 0x243b4d)
      b(x, 56, manor + 5.9, 1.45, 0.3, 62, gold)
      // Multi-screen police CCTV & city map panels recessed into the station walls
      for (let s = 52; s <= 60; s += 3.6) {
        const inward = x < 57 ? 0.72 : -0.72
        b(x + inward, s, manor + 3.4, 0.22, 2.1, 2.9, 0x13202e)
        for (const dy of [-0.45, 0.45])
          for (const ds of [-0.1, 0.1])
            b(x + inward * 1.15, s + ds, manor + 3.4 + dy, 0.12, 0.78, 1.25, (s + dy) % 2 ? 0x67c5d8 : 0x45809e, 4)
      }
    }
  }

  // ACT 5: Aikun Grand Opera House with Tiered Balconies & Monumental Golden Pipe Organ!
  const theatre = (s, u, end, y) => {
    hall(s, end, u, u - 22, u + 21, claret, y)
    if (t < s - 22 || t > end + 18) return
    for (let sign of [-1, 1]) {
      let x = u + sign * 18.6
      b(x, (s + end) / 2, y + 3.88, 4.7, 0.59, (end - s) * 7, wood)
      b(x - sign * 2, (s + end) / 2, y + 4.63, 0.24, 1.28, (end - s) * 7, claret)
      b(x - sign * 2, (s + end) / 2, y + 5.32, 0.28, 0.13, (end - s) * 7, gold)
    }
    // Monumental Golden Pipe Organ flanking the theatre proscenium
    for (const side of [-1, 1]) {
      const baseU = u + side * 15.5
      b(baseU, s + 2.5, y + 1.8, 3.8, 3.6, 2.2, wood)
      for (let p = -3; p <= 3; p++) {
        const ph = 4.6 - Math.abs(p) * 0.48
        b(baseU + p * 0.46, s + 2.5, y + 3.6 + ph / 2, 0.34, ph, 0.34, gold, 1)
      }
    }
  }
  theatre(62.75, 62, 84.7, manor + 0.26)

  // ACT 6-7: Intermission (Hospital Elevator Suspense!) & Qixing's Cozy Apartment + Night Skyline
  if (t > 68 && t < 118) {
    // Hospital Elevator Bay at Intermission (s = 86.8, Ch 5: passing the black-capped killer!)
    b(61.5, 86.8, manor + 2.8, 1.4, 5.6, 6.8, 0xd8e2e8)
    for (const ds of [-0.14, 0.14])
      b(60.7, 86.8 + ds, manor + 2.3, 0.18, 4.4, 1.8, 0x7b8f9e)
    b(60.6, 86.8, manor + 4.8, 0.18, 0.42, 1.4, red, 4)

    // Cozy apartment perimeter walls with framed casement windows & curtains (no yellow slabs!)
    for (const x of [19, 61]) {
      b(x, 93, manor + 2.6, 1.1, 5.2, 88, 0x3b5868)
      b(x, 93, manor + 5.3, 1.4, 0.26, 88, wood)
      for (let s = 88.5; s <= 98.5; s += 3.4) {
        const inward = x < 40 ? 0.72 : -0.72
        b(x + inward, s, manor + 3.0, 0.2, 2.5, 3.6, ivory)
        b(x + inward * 1.1, s, manor + 3.0, 0.14, 2.1, 3.1, 0x2b4a66)
        b(x + inward * 1.2, s, manor + 3.0, 0.12, 2.15, 0.12, ivory)
        for (const cs of [-0.2, 0.2])
          b(x + inward * 1.25, s + cs, manor + 3.0, 0.24, 2.4, 0.68, claret)
      }
    }
    for (const [u, s, w, h, d] of [
      [4, 88, 12, 24, 16],
      [75, 89, 13, 27, 18],
      [-2, 94, 14, 29, 19],
      [78, 95, 14, 25, 18],
      [6, 99, 11, 22, 16],
      [72, 100, 12, 26, 17],
    ])
      tower(u, s, -24, w, h, d, warmGlow)
  }

  // ACT 8: Villa Rear Terrace Helipad (Ch 5: stone balustrades, water tower, windsock & skyline)
  if (t > 82 && t < 128) {
    for (const x of [5, 48]) {
      b(x, 103.5, manor + 1.1, 1.0, 2.2, 58, slate)
      b(x, 103.5, manor + 2.3, 1.32, 0.24, 58, ivory)
      for (let s = 100; s <= 107; s += 3.5)
        b(x, s, manor + 2.72, 0.34, 0.38, 0.34, red, 4)
    }
    // Windsock fluttering in the night rotor wash!
    b(13, 103.2, manor + 2.4, 0.16, 4.8, 0.16, ivory)
    b(13.8, 103.2, manor + 4.5, 1.7, 0.48, 0.48, 0xff6b35, 2, 1.35 + sin(t * 10) * 0.15)
    for (const dx of [-1.2, 1.2])
      for (const ds of [-0.15, 0.15])
        b(45 + dx, 102 + ds, manor + 2.4, 0.24, 4.8, 0.24, slate)
    b(45, 102, manor + 5.8, 3.6, 3.4, 3.6, wood, 1)
    b(45, 102, manor + 8.1, 4.2, 1.6, 4.2, slate, 2)
    // Rotating rooftop air-traffic radar beacon & perimeter helipad floodlight masts
    b(9.2, 101.2, manor + 1.4, 1.6, 2.8, 1.6, slate)
    box(...pos(9.2,101.2,manor+3.4),2.6,.95,.35,ivory,0,0,t*1.9)
    b(9.2,101.2,manor+4.03,.24,.26,.24,sin(t*5)>.4?red:slate,4)
    for (const fs of [100.5, 105.5]) {
      b(45.5, fs, manor + 2.2, 0.22, 4.4, 0.22, slate)
      b(45.2, fs, manor + 4.4, 0.45, 0.38, 0.72, warmGlow, 4)
    }
    for (const [u, s, w, h, d] of [
      [-10, 102, 14, 28, 18],
      [62, 103, 15, 31, 20],
      [-8, 108, 13, 25, 18],
      [60, 109, 14, 29, 19],
    ])
      tower(u, s, -24, w, h, d, warmGlow)
  }

  // ACT 9: Through the Clouds — Clouds drift laterally inward from both horizons to cradle the sky-road!
  if (t > 94 && t < 140) {
    const skyY = at(116)[1]
    for (const [u, s, dy, w, h, d, col] of [
      [-8, 112, -3.5, 16, 4.2, 14, 0xf6fbff],
      [42, 113, -2.8, 18, 4.6, 15, 0xffffff],
      [-12, 116, -1.5, 19, 5.2, 16, 0xfff5e4],
      [46, 117, -4.0, 21, 5.0, 18, 0xe8f6ff],
      [18, 114, -9.5, 28, 4.5, 22, 0xd8effa],
      [22, 119, -10.0, 30, 4.8, 24, 0xe6f7ff],
      [-6, 120, -2.2, 17, 4.8, 15, 0xffffff],
      [48, 121, -1.8, 18, 5.0, 16, 0xfff3de],
      [-16, 114, 2.5, 14, 3.8, 12, 0xffffff],
      [54, 115, 3.0, 15, 4.0, 13, 0xfff6e8],
    ]) {
      const ce = easeOutCubic(clamp01((t - (s - 3.6)) / 2.2))
      if (ce <= 0.02) continue
      const sideSign = u < 16 ? -1 : u > 24 ? 1 : 0
      const driftU = u + sideSign * (1 - ce) * 14
      const bob = sin(t * 0.9 + s) * 0.35
      b(driftU, s, skyY + dy + bob, w, h, d, col, 1)
      b(driftU + w * 0.25, s + 0.25, skyY + dy + bob + h * 0.28, w * 0.62, h * 0.72, d * 0.65, 0xffffff, 1)
      b(driftU - w * 0.22, s - 0.2, skyY + dy + bob + h * 0.16, w * 0.54, h * 0.62, d * 0.58, 0xdcf1fa, 1)
    }
    for (const [u, s, w, h] of [
      [-26, 115, 26, 24],
      [68, 118, 28, 27],
      [-22, 122, 24, 21],
    ]) {
      b(u, s, skyY - 6 + h * 0.35, w, h, w, 0x7baac4, 2)
      b(u, s, skyY - 6 + h * 0.76, w * 0.42, h * 0.35, w * 0.42, 0xf2fbff, 2)
    }
    // Celestial golden sky-observatory ruins / starlight colonnades rising above the distant cloud sea!
    for (const [ru, rs] of [
      [-3.5, 113.8],
      [43.5, 119.2],
    ]) {
      for (const du of [-2.2, 2.2]) {
        b(ru + du, rs, skyY + 1.8, 0.85, 5.2, 0.85, ivory)
        b(ru + du, rs, skyY + 4.5, 1.15, 0.35, 1.15, gold)
      }
      b(ru, rs, skyY + 4.85, 5.6, 0.48, 1.05, gold)
      b(ru, rs, skyY + 2.6, 0.75, 0.75, 0.75, warmGlow, 3, t * 1.5)
    }
  }

  // ACT 10-11: 89° N & Ice Sea — Glacier Peaks, Natural Ice Arch, Aurora, Dad's Basketball & Tracked Snow-Cat!
  if (t > 104 && t < 182) {
    for (const [u, s, w, h, d] of [
      [-10, 124, 28, 22, 36],
      [56, 126, 26, 20, 38],
      [-6, 131, 32, 26, 40],
      [60, 134, 28, 21, 44],
      [-2, 139, 34, 29, 38],
      [68, 143, 30, 24, 42],
      [14, 149, 28, 19, 34],
      [74, 154, 34, 23, 44],
      [12, 159, 26, 21, 36],
      [76, 162, 32, 22, 38],
    ]) {
      const emerge = easeOutCubic(clamp01((t - (s - 4.8)) / 2.8))
      const base = at(s)[1] - 8 - (1 - emerge) * 14
      b(u, s, base, w, 16, d, 0x4b87a8, 1)
      b(u, s, base + h * 0.42, w, h, d, 0x8cc1d8, 2, 0.14)
      b(u - 0.35, s, base + h * 0.78, w * 0.39, h * 0.32, d * 0.39, 0xe8fcfa, 2, 0.14)
    }
    // Sculpted Crystalline Glacier Spire Clusters flanking the polar valley (no blocky pillars!)
    const archY = at(137)[1]
    for (const [gu, gs, gh] of [
      [10, 136.5, 11],
      [13, 137.8, 8.5],
      [48, 136.8, 11.5],
      [45, 138.0, 8.2],
    ]) {
      b(gu, gs, archY + gh * 0.42, 4.8, gh, 4.8, 0x67b0cc, 2, 0.12)
      b(gu + 0.5, gs, archY + gh * 0.72, 2.4, gh * 0.45, 2.4, 0xe4fbff, 2, -0.1)
    }

    // Shimmering high-altitude Aurora Borealis ribbons
    if (t > 106 && t < 168) {
      const ay = at(132)[1] + 22
      for (let k = 0; k < 6; k++) {
        const s = 124 + k * 4.2
        const wave = sin(t * 0.9 + k * 1.1) * 1.8
        b(-18 + sin(k) * 4, s, ay + sin(k * 1.4) * 2.5 + wave, 2.2, 8.8, 24, k % 2 ? 0x4ff5b8 : 0x54d2f5, 4, 0.18 + 0.05 * sin(t + k))
        b(72 + cos(k) * 4, s + 1.5, ay + 1.5 - wave, 2.2, 7.8, 22, k % 2 ? 0x7b8cff : 0x4ff5b8, 4, -0.18 + 0.05 * cos(t + k))
      }
    }
    // Polar expedition tents & orange tracked Snow-Cat vehicle!
    for (const [tu, ts] of [
      [44, 134],
      [14, 129],
    ]) {
      const th = at(ts)[1]
      const te = easeOutBack(clamp01((t - (ts - 3.6)) / 1.8))
      if (te > 0.02) {
        for (let sign of [-1, 1]) {
          b(tu + sign * 1.52, ts, th + 1.62 * te, 4.52 * te, 0.17, 6 * te, 0xe68a38, 0, -sign * 0.79)
          line([tu, ts, th + 3.17 * te], [tu + sign * 4.65, ts - 0.6, th], 0.06, slate)
        }
        b(tu, ts, th + 1.61 * te, 0.11, 3.3 * te, 6.06 * te, wood)
        b(tu + 4.2, ts + 0.5, th + 2.2 * te, 0.12, 4.4 * te, 0.12, slate)
        b(tu + 4.9, ts + 0.5, th + 3.9 * te, 1.4, 0.75, 0.08, red)
      }
    }
    // Polar tracked Snow-Cat parked near Zhongfeng Arctic Station
    const scY = at(153)[1]
    b(56, 153.5, scY + 0.45, 4.4, 0.75, 2.8, 0x222933)
    b(56, 153.5, scY + 1.35, 3.8, 1.25, 2.4, 0xe67e30)
    b(54.8, 153.5, scY + 1.5, 1.4, 0.85, 2.46, 0x89d2e6)

    // Crawler treads, recessed wheels, warning beacon and rear tow sled.
    for(const side of [-1,1]){
      b(56,153.5+side*.195,scY+.45,4.65,.84,.46,slate)
      for(let j=-2;j<=2;j++)
        b(56+j*.86,153.5+side*.23,scY+.44,.62,.62,.15,stone,1)
      line([57.9,153.5+side*.1,scY+.45],[59.5,153.5+side*.12,scY+.29],.09,slate)
      b(61,153.5+side*.12,scY+.13,3.4,.2,.18,slate)
    }
    b(61,153.5,scY+.33,3.2,.22,2,wood)
    for(const x of [60.3,61.7]){
      b(x,153.5,scY+.96,1.25,1.1,1.78,0xb57537)
      b(x,153.5,scY+1.53,.18,.08,1.8,slate)
    }
    b(56,153.5,scY+2.13,.46,.35,.46,sin(t*8)>0?warmGlow:red,4)
    // Floating tabular icebergs + Dad's Orange Basketball + Waddling Emperor Penguins & Polar Route Flags!
    for (const [idx, [u, s, w, d]] of [
      [18, 145, 10, 12],
      [66, 147, 12, 10],
      [22, 155, 9, 11],
      [68, 158, 11, 12],
    ].entries()) {
      b(u, s, -36.2, w, 2.2, d, 0xbfefff, 6)
      b(u + 1.2, s, -34.2, w * 0.45, 2.8, d * 0.45, 0x73bfd6, 2)
      // Adorable waddling Emperor Penguins watching the smoking helicopter land!
      for (let p = 0; p < 3; p++) {
        const pu = u - 1.8 + p * 1.4,
          ps = s - 0.25 + (p % 2) * 0.3
        const waddle = sin(t * 6.5 + idx * 2 + p * 1.7) * 0.18
        b(pu, ps, -34.55, 0.48, 0.92, 0.46, 0x1a202c, 1, waddle)
        b(pu + 0.06, ps - 0.03, -34.58, 0.34, 0.72, 0.32, 0xffffff, 1, waddle)
        b(pu, ps, -33.98, 0.38, 0.38, 0.38, 0x1a202c, 1)
        b(pu + 0.12, ps - 0.05, -33.98, 0.18, 0.12, 0.22, 0xff9429)
      }
    }
    // Polar expedition trail marker flags & stacked supply drums along the snow ridge
    for (let fs = 124.5; fs <= 140.5; fs += 3.2) {
      const fy = at(fs)[1]
      const fu = fs % 6.4 < 3.2 ? 15.5 : 44.5
      b(fu, fs, fy + 1.1, 0.1, 2.2, 0.1, slate)
      b(fu + 0.48, fs, fy + 1.95, 0.92, 0.48, 0.06, 0xff6b2b, 0, sin(t * 7 + fs) * 0.08)
    }
    b(55, 149.5, at(149.5)[1] + 0.55 + Math.abs(sin(t * 4.5)) * 0.85, 0.92, 0.92, 0.92, 0xee6c29, 1, t * 3)
  }

  // ACT 13: Zhongfeng Oceanic Crustal Research Lab (Ch 6-7: tectonic monitors, trusses & blast doors)
  const lab = at(170)[1]
  if (t > 148 && t < 204) {
    for (let side of [-1, 1]) {
      const x = 24 + side * 18
      b(x, 176.7, lab + 3.0, 1.2, 6.0, 142, slate)
      for (let j = 0; j < 2; j++)
        b(x - side * 0.85, 176.7, lab + 3.4 + j * 1.1, 0.45, 0.42, 142, j ? red : blue)
      for (let s = 168; s <= 187; s += 2.6) {
        const re = easeOutCubic(clamp01((t - (s - 3.8)) / 1.9))
        const drop = (1 - re) * -4.2
        b(x - side * 0.9, s, lab + drop + 3.0, 1.2, 6.2, 0.9, 0x354b63)
        b(x - side * 1.4, s, lab + drop + 4.8, 0.25, 0.4, 1.4, cyanGlow, 4)
      }
      b(26 + side * (4.6 + 3.4 * ramp(165, 167)), 167, lab + 2.8, 9.1, 5.8, 0.52, blue)
    }
    // Giant Oceanic Crustal Tectonic Hologram Wall ("研究大洋底部的地壳变动", Ch 6!)
    b(36, 178.8, lab + 1, 5.5, 2, 18, slate)
    for (let j = 0; j < 4; j++) {
      const ms = 177.6 + j * 0.78
      b(37, ms, lab + 3.3, 0.9, 2.6, 4.1, 0x152330)
      b(36.45, ms, lab + 3.3, 0.14, 2.0, 3.6, j === 2 ? 0xff4c60 : cyanGlow, 4)
    }
    for (let s = 171; s <= 185; s += 4.5) {
      const ce = easeOutCubic(clamp01((t - (s - 3.6)) / 1.8))
      b(11, s, lab + 2.1 * ce, 2.2, 4.2 * ce, 2.2, 0x264154)
      b(11, s, lab + 2.1 * ce, 1.5, 3.2 * ce, 1.5, cyanGlow, 4)
    }
  }

  // ACT 14: One Month Later — Aikun Grand Opera House Foyer & Colossal Perpendicular Symphony Hall!
  theatre(189, 25, 199.9, lab + 0.26)
  if (t > 180) {
    const y = at(207)[1]
    // Direct world X/Z builder (yaw = 0 -> strictly perpendicular to the x = 1035, +Z central aisle!)
    const hallBox = (wx, wy, gz, w, h, d, col, k = 0, roll = 0, yaw = 0) =>
      box(wx, y + wy, -gz, w, h, d, col, k, roll, yaw)

    // 1. Grand Symphony Hall Floor & Flanking Crimson-and-Gold Carpet Borders (x = 1035, z = 978.6..1038.4)
    hallBox(1035, -0.15, 1015, 64, 0.26, 74, 0x3c2128)
    for (const side of [-1, 1]) {
      hallBox(1035 + side * 1.12, 0.015, 1008.3, 1.05, 0.026, 59.2, 0xa81b36)
      hallBox(1035 + side * 1.68, 0.02, 1008.3, 0.14, 0.03, 59.2, gold)
      // Secondary side-aisle carpets between the three seating tiers
      hallBox(1035 + side * 6.85, 0.012, 1006.2, 1.05, 0.02, 48, 0x7b1b31)
      hallBox(1035 + side * 12.6, 0.012, 1006.2, 1.05, 0.02, 48, 0x7b1b31)
    }
    // Warm golden aisle step-lights flanking the central red-carpet walkway
    for (let gz = 983.5; gz <= 1035.5; gz += 4.0) {
      for (const side of [-1, 1]) {
        hallBox(1035 + side * 1.82, 0.12, gz, 0.24, 0.22, 0.34, gold)
        hallBox(1035 + side * 1.82, 0.26, gz, 0.18, 0.12, 0.24, warmGlow, 4)
      }
    }

    // 2. Ceremonial Stage Steps & 60u-Wide Perpendicular Symphony Stage (z = 1038.45..1052.5)
    hallBox(1035, 0.06, 1038.48, 6.4, 0.12, 0.42, gold)
    hallBox(1035, 0.18, 1038.74, 5.8, 0.24, 0.42, 0xa81b36)
    hallBox(1035, 0.04, 1045.6, 60, 0.84, 13.6, wood)
    hallBox(1035, 0.47, 1045.6, 59.6, 0.06, 13.4, 0x8f5339)
    hallBox(1035, 0.48, 1038.92, 60.2, 0.12, 0.26, gold)
    // Crisp rectangular red-carpet runner on stage with gold trim leading to Qixing & Qianxia!
    hallBox(1035, 0.51, 1041.6, 3.3, 0.025, 5.2, 0xa81b36)
    for (const side of [-1, 1])
      hallBox(1035 + side * 1.7, 0.515, 1041.6, 0.12, 0.03, 5.2, gold)
    // Golden clamshell stage footlights across the perpendicular stage apron
    for (let wx = 1011; wx <= 1059; wx += 4) {
      if (Math.abs(wx - 1035) < 2.5) continue
      hallBox(wx, 0.62, 1039.15, 0.72, 0.28, 0.45, gold)
      hallBox(wx, 0.68, 1039.05, 0.52, 0.24, 0.28, warmGlow, 4)
    }

    // 3. Soaring Proscenium Arch, Pleated Crimson Velvet Curtains & Grand Symphony Pipe Organ!
    for (const side of [-1, 1]) {
      const px = 1035 + side * 26.5
      hallBox(px, 8.4, 1039.4, 3.4, 16.8, 2.8, ivory)
      hallBox(px, 1.1, 1039.4, 4.0, 2.2, 3.3, wood)
      hallBox(px, 16.6, 1039.4, 4.2, 0.75, 3.4, gold)
      // Multi-pleated crimson & claret proscenium curtains framing the stage!
      for (let k = 0; k < 6; k++) {
        const cx = 1035 + side * (15.2 + k * 1.65)
        hallBox(cx, 8.0, 1039.8 + (k % 2) * 0.24, 1.45, 15.2, 0.75, k % 2 ? red : claret)
      }
      hallBox(1035 + side * 15.0, 5.2, 1039.6, 1.9, 0.36, 1.05, gold)
    }
    // Gilded Proscenium Crown Beam spanning 58 units overhead
    hallBox(1035, 16.4, 1039.4, 57.5, 1.35, 2.6, claret)
    hallBox(1035, 15.65, 1039.4, 58.2, 0.38, 2.9, gold)
    hallBox(1035, 17.2, 1039.4, 58.6, 0.42, 3.0, gold)

    // Back Stage Acoustic Shell & Monumental 32-Pipe Golden Cathedral Organ (z = 1050.2)
    hallBox(1035, 8.5, 1051.8, 62, 17.5, 1.2, 0x3b1528)
    for (const side of [-1, 1]) {
      const ox = 1035 + side * 15.5
      hallBox(ox, 2.6, 1049.8, 14.5, 4.2, 2.2, wood)
      hallBox(ox, 4.8, 1049.8, 15.0, 0.35, 2.5, gold)
      for (let p = -6; p <= 6; p++) {
        const ph = 9.4 - Math.abs(p) * 0.58 + (p % 2 === 0 ? 0.8 : 0)
        hallBox(ox + p * 1.05, 4.9 + ph / 2, 1049.8, 0.56, ph, 0.56, gold)
      }
    }
    // Stage props: Sculpted Concert Steinway Grand Piano (stage-left), Chamber Music Stands & Floral Urns!
    for (const [lx, lz] of [
      [1020.2, 1042.3],
      [1024.8, 1042.3],
      [1021.4, 1045.5],
    ]) {
      hallBox(lx, 1.0, lz, 0.28, 1.08, 0.28, 0x1b1724)
      hallBox(lx, 0.5, lz, 0.34, 0.14, 0.34, gold)
    }
    hallBox(1022.5, 1.15, 1042.2, 0.58, 0.95, 0.16, 0x1b1724) // pedal lyre
    for (const px of [-0.16, 0, 0.16]) hallBox(1022.5 + px, 0.62, 1041.95, 0.09, 0.07, 0.32, gold)
    hallBox(1022.5, 1.82, 1043.1, 5.2, 0.68, 2.1, 0x1b1724)
    hallBox(1021.9, 1.82, 1044.6, 3.8, 0.68, 2.0, 0x1b1724)
    hallBox(1022.3, 2.18, 1043.7, 4.4, 0.07, 2.7, gold) // gilded soundboard harp!
    hallBox(1022.5, 1.88, 1041.95, 4.7, 0.12, 0.58, ivory) // 88 ivory keys
    for (let k = -9; k <= 9; k += 2)
      hallBox(1022.5 + k * 0.22, 1.96, 1042.05, 0.1, 0.09, 0.34, 0x15121d)
    hallBox(1022.5, 2.34, 1042.3, 1.6, 0.48, 0.1, ivory) // sheet music score
    hallBox(1022.3, 3.12, 1043.8, 5.1, 0.14, 3.2, 0x231d30, 0, -0.44) // propped lid
    hallBox(1024.5, 2.65, 1042.6, 0.09, 1.15, 0.09, gold, 0, 0.22) // brass prop stick
    hallBox(1022.5, 0.92, 1040.95, 2.2, 0.68, 0.85, claret) // concert bench
    for (let ms = 0; ms < 3; ms++) {
      const mx = 1045.5 + ms * 2.8
      const mz = 1043.4 + (ms % 2) * 1.1
      hallBox(mx, 0.96, mz, 1.05, 0.92, 0.85, claret)
      hallBox(mx, 1.25, mz - 0.85, 0.12, 1.4, 0.12, gold)
      hallBox(mx, 1.95, mz - 0.85, 0.95, 0.58, 0.1, ivory)
    }
    for (const ux of [1017.5, 1027.5, 1042.5, 1052.5]) {
      hallBox(ux, 0.98, 1040.1, 1.25, 1.0, 1.25, ivory)
      hallBox(ux, 1.52, 1040.1, 1.38, 0.14, 1.38, gold)
      hallBox(ux, 1.95, 1040.1, 1.55, 0.95, 1.55, ux > 1035 ? red : 0xff8ea2, 1)
      hallBox(ux, 2.45, 1040.1, 0.95, 0.55, 0.95, warmGlow, 1)
    }

    // 4. Classical Side Colonnades, Two-Tier Opera Balconies & Crystal Chandeliers (x = 1004.5 & 1065.5, z = 996..1050)
    for (const side of [-1, 1]) {
      const wx = 1035 + side * 30.5
      hallBox(wx, 8.2, 1023, 1.4, 16.8, 56, 0x4b192f)
      hallBox(wx - side * 0.85, 16.4, 1023, 1.2, 0.55, 56, gold)
      // Classical square fluted ivory marble pilasters & warm crystal sconces every 6 units
      for (let gz = 996; gz <= 1044; gz += 6) {
        hallBox(wx - side * 1.05, 8.0, gz, 1.25, 16.0, 1.25, ivory)
        hallBox(wx - side * 1.05, 15.8, gz, 1.65, 0.55, 1.65, gold)
        hallBox(wx - side * 1.85, 6.8, gz, 0.42, 0.65, 0.42, warmGlow, 4)
      }
      // Two tiers of gilded opera balconies overlooking the central aisle & stage!
      for (const by of [5.0, 9.8]) {
        const bx = wx - side * 3.1
        hallBox(bx, by, 1019, 4.8, 0.48, 44, wood)
        hallBox(bx - side * 2.25, by + 0.68, 1019, 0.3, 1.1, 44, claret)
        hallBox(bx - side * 2.25, by + 1.3, 1019, 0.4, 0.16, 44, gold)
        // Seated opera-box audience cheering from the balconies!
        for (let gz = 999; gz <= 1037; gz += 3.5) {
          hallBox(bx - side * 0.9, by + 0.98, gz, 0.68, 0.82, 0.58, (gz + by) % 2 ? slate : 0x6b2840)
          hallBox(bx - side * 0.9, by + 1.66, gz, 0.52, 0.52, 0.52, 0xffc69e, 1)
        }
      }
    }
    // Overhead Crystal Chandeliers & Floating Golden Celebration Petals!
    for (const gz of [1000, 1016, 1032]) {
      for (const side of [-1, 1]) {
        const cx = 1035 + side * 11.5
        hallBox(cx, 15.6, gz, 0.16, 2.4, 0.16, gold)
        hallBox(cx, 14.2, gz, 2.6, 0.85, 2.6, warmGlow, 4)
        hallBox(cx, 13.5, gz, 1.5, 0.65, 1.5, 0xffffff, 4)
      }
    }
    if (t > 199.5) {
      for (let k = 0; k < 28; k++) {
        const fall = ((t * 0.38 + k * 0.17) % 1)
        const px = 1035 + sin(k * 4.1 + t * 0.9) * 16
        const pz = 988 + ((k * 19.7) % 52)
        hallBox(px, 13.5 - fall * 11.2, pz, 0.36, 0.12, 0.28, k % 2 ? 0xff6b84 : gold, 4, t * 2.4 + k)
      }
    }
  }
}
