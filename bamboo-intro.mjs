// Nocturnal ink-wash intro animation inspired by Wang Wei's 《竹里馆》 (Bamboo Lodge).
// Driven by a unified progress timeline p in [0, 1] so clicks and swipes accelerate smoothly.

const BASE_DURATION = 5.75; // Natural playback seconds (includes ~1.1s full-poem dwell)

const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
};
const easeOutCubic = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const easeInOutCubic = t => {
    const x = clamp(t, 0, 1);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
// Graceful calligraphy flight curve: gentle lift at start, poised brush landing at end
const easeFlight = t => {
    const x = clamp(t, 0, 1);
    return x < 0.38
        ? 0.5 * Math.pow(x / 0.38, 2.15) * 0.76
        : 0.38 + (1 - 0.38) * (1 - Math.pow(1 - (x - 0.38) / 0.62, 2.75));
};

function createPaperPattern() {
    const tile = document.createElement("canvas");
    tile.width = 128;
    tile.height = 128;
    const c = tile.getContext("2d");
    // Subtle silk / xuan-paper weave fibers
    for (let i = 0; i < 240; i++) {
        const x = (Math.sin(i * 12.9898) * 43758.5453 % 1 + 1) % 1 * 128;
        const y = (Math.sin(i * 78.233 + 1.7) * 29432.123 % 1 + 1) % 1 * 128;
        const len = 4 + (i % 9) * 2.2;
        const horiz = i % 3 !== 0;
        c.strokeStyle = i % 2 === 0 ? "rgba(237,236,232,0.018)" : "rgba(130,168,152,0.016)";
        c.lineWidth = 0.7;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + (horiz ? len : len * 0.2), y + (horiz ? len * 0.12 : len));
        c.stroke();
    }
    return tile;
}

function createMistSprite(stops) {
    const canvas = document.createElement("canvas");
    const w = 320;
    const h = 220;
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext("2d");

    // Multi-lobe billowing cloud puff so mist looks like organic Chinese ink-wash (山岚云气)
    const lobes = [
        { x: 0.50, y: 0.52, rx: 0.44, ry: 0.38, a: 1.00 },
        { x: 0.33, y: 0.56, rx: 0.31, ry: 0.28, a: 0.82 },
        { x: 0.68, y: 0.54, rx: 0.33, ry: 0.29, a: 0.80 },
        { x: 0.44, y: 0.39, rx: 0.28, ry: 0.24, a: 0.72 },
        { x: 0.60, y: 0.41, rx: 0.25, ry: 0.22, a: 0.68 },
        { x: 0.22, y: 0.62, rx: 0.20, ry: 0.17, a: 0.52 },
        { x: 0.79, y: 0.61, rx: 0.21, ry: 0.18, a: 0.50 },
    ];

    for (const lobe of lobes) {
        c.save();
        c.translate(lobe.x * w, lobe.y * h);
        c.scale(1, lobe.ry / lobe.rx);
        const r = lobe.rx * w;
        const grad = c.createRadialGradient(0, 0, r * 0.06, 0, 0, r);
        for (const [offset, color, alpha] of stops) {
            grad.addColorStop(offset, `rgba(${color},${(alpha * lobe.a).toFixed(4)})`);
        }
        c.fillStyle = grad;
        c.beginPath();
        c.arc(0, 0, r, 0, Math.PI * 2);
        c.fill();
        c.restore();
    }
    return canvas;
}

function buildBambooGrove() {
    // Three depth planes of literati ink bamboo (远竹、中景幽篁、近景墨竹剪影 + 右上垂枝)
    return [
        // Far misty bamboo near moon & right horizon
        { x: 0.14, baseY: 1.04, h: 0.78, lean: 0.09, width: 3.2, layer: 0, side: -1, seed: 1.1 },
        { x: 0.20, baseY: 1.05, h: 0.66, lean: 0.13, width: 2.5, layer: 0, side: -1, seed: 2.4 },
        { x: 0.82, baseY: 1.04, h: 0.74, lean: -0.10, width: 2.8, layer: 0, side: 1, seed: 3.7 },
        // Mid-ground jade-ink bamboo
        { x: 0.08, baseY: 1.06, h: 0.90, lean: 0.14, width: 5.0, layer: 1, side: -1, seed: 4.3 },
        { x: 0.16, baseY: 1.08, h: 0.58, lean: 0.20, width: 3.8, layer: 1, side: -1, seed: 5.9 },
        { x: 0.89, baseY: 1.06, h: 0.86, lean: -0.15, width: 4.8, layer: 1, side: 1, seed: 6.6 },
        { x: 0.79, baseY: 1.07, h: 0.56, lean: -0.19, width: 3.5, layer: 1, side: 1, seed: 7.2 },
        // Overhanging upper-right bamboo branch (斜倚垂竹)
        { x: 1.03, baseY: -0.04, h: 0.48, lean: -2.18, width: 3.8, layer: 1, side: 1, seed: 11.4, hanging: true },
        // Foreground dark ink silhouettes framing edges
        { x: 0.03, baseY: 1.08, h: 0.98, lean: 0.18, width: 7.4, layer: 2, side: -1, seed: 8.5 },
        { x: 0.96, baseY: 1.08, h: 0.95, lean: -0.17, width: 7.0, layer: 2, side: 1, seed: 9.8 },
    ];
}

function buildClouds() {
    const clouds = [];
    // Layered mist curtains covering center, left, right, canopy, and valley floor
    const presets = [
        // Inner veil over the poem & homepage center (parts outward left/right)
        { x: 0.36, y: 0.46, s: 1.55, sideX: -1.05, sideY: -0.18, sprite: 1, baseA: 0.34, surgeA: 0.58, speed: 0.012 },
        { x: 0.64, y: 0.52, s: 1.60, sideX: 1.08, sideY: 0.16, sprite: 2, baseA: 0.32, surgeA: 0.56, speed: -0.011 },
        { x: 0.48, y: 0.34, s: 1.45, sideX: -0.78, sideY: -0.62, sprite: 1, baseA: 0.28, surgeA: 0.52, speed: 0.009 },
        { x: 0.53, y: 0.67, s: 1.58, sideX: 0.82, sideY: 0.55, sprite: 0, baseA: 0.42, surgeA: 0.65, speed: -0.013 },
        // Mid-layer rolling mountain mist
        { x: 0.22, y: 0.36, s: 1.50, sideX: -1.18, sideY: -0.32, sprite: 1, baseA: 0.38, surgeA: 0.55, speed: 0.015 },
        { x: 0.78, y: 0.38, s: 1.52, sideX: 1.18, sideY: -0.28, sprite: 2, baseA: 0.36, surgeA: 0.54, speed: -0.014 },
        { x: 0.25, y: 0.68, s: 1.68, sideX: -1.22, sideY: 0.30, sprite: 0, baseA: 0.52, surgeA: 0.72, speed: 0.010 },
        { x: 0.76, y: 0.70, s: 1.68, sideX: 1.24, sideY: 0.32, sprite: 0, baseA: 0.52, surgeA: 0.72, speed: -0.011 },
        // Deep ambient valley fog at bottom & corners
        { x: 0.12, y: 0.84, s: 1.80, sideX: -1.30, sideY: 0.42, sprite: 2, baseA: 0.48, surgeA: 0.64, speed: 0.016 },
        { x: 0.50, y: 0.88, s: 1.95, sideX: 0.25, sideY: 0.88, sprite: 0, baseA: 0.58, surgeA: 0.74, speed: 0.008 },
        { x: 0.88, y: 0.84, s: 1.80, sideX: 1.30, sideY: 0.42, sprite: 1, baseA: 0.46, surgeA: 0.62, speed: -0.015 },
        { x: 0.14, y: 0.18, s: 1.45, sideX: -1.12, sideY: -0.58, sprite: 1, baseA: 0.30, surgeA: 0.46, speed: 0.011 },
        { x: 0.86, y: 0.20, s: 1.48, sideX: 1.14, sideY: -0.56, sprite: 2, baseA: 0.30, surgeA: 0.46, speed: -0.012 },
        // Foreground dramatic parting clouds (sweep right past the viewer)
        { x: 0.38, y: 0.55, s: 1.85, sideX: -1.42, sideY: 0.08, sprite: 0, baseA: 0.22, surgeA: 0.68, speed: 0.018 },
        { x: 0.62, y: 0.48, s: 1.85, sideX: 1.42, sideY: -0.08, sprite: 0, baseA: 0.22, surgeA: 0.68, speed: -0.018 },
        { x: 0.46, y: 0.50, s: 1.40, sideX: -0.95, sideY: 0.36, sprite: 2, baseA: 0.18, surgeA: 0.52, speed: 0.020 },
        { x: 0.56, y: 0.52, s: 1.40, sideX: 0.95, sideY: -0.36, sprite: 1, baseA: 0.18, surgeA: 0.52, speed: -0.020 },
    ];
    presets.forEach((cfg, idx) => {
        clouds.push({
            ...cfg,
            pushX: 0,
            pushY: 0,
            phase: idx * 1.37,
        });
    });
    return clouds;
}

function buildMotes() {
    const motes = [];
    for (let i = 0; i < 32; i++) {
        motes.push({
            x: ((i * 0.6180339887) % 1),
            y: ((i * 0.3819660113 + 0.13) % 1),
            r: 1.0 + (i % 4) * 0.55,
            speedY: -0.018 - (i % 5) * 0.007,
            driftX: 0.014 + (i % 3) * 0.008,
            phase: i * 2.1,
            tint: i % 3 === 0 ? "169,197,250" : i % 3 === 1 ? "126,186,160" : "237,236,232",
        });
    }
    return motes;
}

function drawBrushLeaf(ctx, x, y, angle, length, width) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    // Upper calligraphy edge: brisk swell at 30%, sweeping taper to needle tip
    ctx.quadraticCurveTo(length * 0.32, -width * 0.58, length, width * 0.08);
    // Lower edge returning to stem
    ctx.quadraticCurveTo(length * 0.36, width * 0.44, 0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

function drawBambooStalk(ctx, stalk, vw, vh, windTime, introFade, partProgress) {
    const minDim = Math.min(vw, vh);
    const scale = clamp(minDim / 900, 0.65, 1.25);
    // Parallax horizontal parting during 拨云见雾
    const partShift = stalk.side * Math.pow(partProgress, 1.55) * vw * (0.26 + stalk.layer * 0.17);
    const alphaFade = introFade * (1 - smoothstep(0.18 + stalk.layer * 0.06, 0.92, partProgress));
    if (alphaFade <= 0.004) return;

    const basePalette = [
        { color: "128,158,150", alpha: 0.16 }, // Far moonlit mist bamboo
        { color: "68,106,91", alpha: 0.34 },   // Mid jade-ink bamboo
        { color: "14,20,19", alpha: 0.78 },    // Foreground crisp silhouette
    ][stalk.layer];

    const alpha = basePalette.alpha * alphaFade;
    const fillStyle = `rgba(${basePalette.color},${alpha.toFixed(4)})`;
    const rimStyle = stalk.layer === 2
        ? `rgba(150,185,175,${(0.16 * alphaFade).toFixed(4)})`
        : null;

    const segments = 6;
    const totalH = stalk.h * vh;
    const segLen = totalH / segments;
    const sway = Math.sin(windTime * 1.15 + stalk.seed) * 0.032
        + Math.sin(windTime * 2.35 + stalk.seed * 1.7) * 0.011;

    let curX = stalk.x * vw + partShift;
    let curY = stalk.baseY * vh;
    let curAngle = -Math.PI / 2 + stalk.lean;

    ctx.save();
    ctx.fillStyle = fillStyle;
    ctx.strokeStyle = fillStyle;
    ctx.lineCap = "round";

    for (let s = 0; s < segments; s++) {
        const t = s / segments;
        const localSway = sway * Math.pow(t + 0.25, 1.5);
        const nextAngle = curAngle + localSway * 0.42 + stalk.lean * 0.05;
        const len = segLen * (1 - t * 0.08);
        const nextX = curX + Math.cos(nextAngle) * len;
        const nextY = curY + Math.sin(nextAngle) * len;
        const segW = stalk.width * scale * (1 - t * 0.48);

        // Internode brush stroke leaving a tiny literati breathing gap at node
        const gapRatio = 0.945;
        const endX = lerp(curX, nextX, gapRatio);
        const endY = lerp(curY, nextY, gapRatio);

        ctx.lineWidth = segW;
        ctx.beginPath();
        ctx.moveTo(curX, curY);
        ctx.quadraticCurveTo(
            (curX + endX) * 0.5 + Math.sin(stalk.seed + s) * 1.2,
            (curY + endY) * 0.5,
            endX,
            endY
        );
        ctx.stroke();

        if (rimStyle) {
            ctx.save();
            ctx.strokeStyle = rimStyle;
            ctx.lineWidth = Math.max(0.8, segW * 0.2);
            ctx.beginPath();
            ctx.moveTo(curX - stalk.side * segW * 0.36, curY);
            ctx.lineTo(endX - stalk.side * segW * 0.36, endY);
            ctx.stroke();
            ctx.restore();
        }

        // Bamboo node joint (竹节)
        if (s < segments - 1) {
            const perp = nextAngle + Math.PI / 2;
            const nodeR = segW * 0.72;
            ctx.lineWidth = Math.max(1.1, segW * 0.34);
            ctx.beginPath();
            ctx.moveTo(nextX - Math.cos(perp) * nodeR, nextY - Math.sin(perp) * nodeR);
            ctx.lineTo(nextX + Math.cos(perp) * nodeR, nextY + Math.sin(perp) * nodeR);
            ctx.stroke();
        }

        // Sprout twigs & "个"/"介" leaf clusters on upper nodes
        if (s >= 2) {
            const dir = ((s + Math.floor(stalk.seed)) % 2 === 0 ? 1 : -1) * (-stalk.side);
            const twigAngle = nextAngle + dir * (0.52 + (s % 2) * 0.16) + sway * 1.3;
            const twigLen = (34 + (s % 3) * 14) * scale;
            const twigX = nextX + Math.cos(twigAngle) * twigLen;
            const twigY = nextY + Math.sin(twigAngle) * twigLen;

            ctx.lineWidth = Math.max(0.8, segW * 0.32);
            ctx.beginPath();
            ctx.moveTo(nextX, nextY);
            ctx.quadraticCurveTo(
                (nextX + twigX) * 0.5,
                (nextY + twigY) * 0.5 - 3 * scale,
                twigX,
                twigY
            );
            ctx.stroke();

            const leafCount = s === segments - 1 ? 4 : 3;
            const baseLeafAngle = Math.atan2(twigY - nextY, twigX - nextX) * 0.45 + 0.38 * dir + Math.PI * 0.18;
            const leafSpread = [-0.36, 0.02, 0.34, 0.62];
            for (let l = 0; l < leafCount; l++) {
                const lAngle = baseLeafAngle + leafSpread[l] + sway * (1.5 + l * 0.25);
                const lLen = (44 + ((l + s) % 3) * 15) * scale * (0.78 + stalk.layer * 0.14);
                const lWid = (5.4 + (l % 2) * 1.6) * scale * (0.82 + stalk.layer * 0.12);
                drawBrushLeaf(ctx, twigX, twigY, lAngle, lLen, lWid);
            }
        }

        curX = nextX;
        curY = nextY;
        curAngle = nextAngle;
    }

    ctx.restore();
}

export function setupBambooIntro({ onSettle } = {}) {
    const root = document.getElementById("bamboo-intro");
    const canvas = document.getElementById("bamboo-intro-canvas");
    const slot = document.getElementById("intro-bamboo-slot");
    const flyer = document.getElementById("intro-bamboo-flyer");
    const heroBamboo = document.getElementById("hero-bamboo");
    const poemWrap = document.getElementById("intro-poem-wrap");
    const hint = document.getElementById("intro-hint");

    if (!root || !canvas || !slot || !flyer || !heroBamboo) {
        document.documentElement.classList.remove("has-intro");
        return;
    }

    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const animatedChars = [...root.querySelectorAll("[data-appear]")];

    const ctx = canvas.getContext("2d");
    const paperTile = createPaperPattern();
    const paperPattern = ctx.createPattern(paperTile, "repeat");
    const mistSprites = [
        // 0: Deep nocturnal ink cloud
        createMistSprite([
            [0.00, "16,21,28", 0.94],
            [0.48, "14,18,24", 0.60],
            [1.00, "12,14,17", 0.00],
        ]),
        // 1: Moonlit silver-blue mist
        createMistSprite([
            [0.00, "182,204,242", 0.42],
            [0.45, "108,136,182", 0.24],
            [1.00, "34,46,66", 0.00],
        ]),
        // 2: Deep bamboo-grove jade mist
        createMistSprite([
            [0.00, "102,154,134", 0.38],
            [0.48, "48,82,70", 0.22],
            [1.00, "18,30,26", 0.00],
        ]),
    ];

    const bambooGrove = buildBambooGrove();
    const clouds = buildClouds();
    const motes = buildMotes();
    const trailMotes = [];

    let vw = window.innerWidth;
    let vh = window.innerHeight;
    let dpr = 1;
    let anchors = null;

    let progress = 0;
    let impulse = 0;
    let windTime = 0;
    let lastNow = 0;
    let rafId = 0;
    let active = false;
    let settledCallbackFired = false;
    let fontReady = false;

    let pointerDown = false;
    let lastPointer = null;

    function resizeCanvas() {
        vw = window.innerWidth;
        vh = window.innerHeight;
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(vw * dpr);
        canvas.height = Math.round(vh * dpr);
        measureAnchors();
    }

    function measureAnchors() {
        const heroStyle = getComputedStyle(heroBamboo);
        const slotStyle = getComputedStyle(slot);

        flyer.style.fontSize = heroStyle.fontSize;
        flyer.style.lineHeight = heroStyle.lineHeight;
        flyer.style.letterSpacing = heroStyle.letterSpacing;

        const heroFontPx = parseFloat(heroStyle.fontSize) || 52;
        const slotFontPx = parseFloat(slotStyle.fontSize) || 68;

        const heroRect = heroBamboo.getBoundingClientRect();
        const slotRect = slot.getBoundingClientRect();
        const flyerW = flyer.offsetWidth || heroRect.width || heroFontPx;
        const flyerH = flyer.offsetHeight || heroRect.height || heroFontPx;

        anchors = {
            startX: slotRect.left + slotRect.width * 0.5,
            startY: slotRect.top + slotRect.height * 0.5,
            startScale: slotFontPx / heroFontPx,
            endX: heroRect.left + heroRect.width * 0.5,
            endY: heroRect.top + heroRect.height * 0.5,
            flyerW,
            flyerH,
            heroFontPx,
        };
    }

    function pushCloudsAt(x, y, vx, vy) {
        const radius = Math.max(vw, vh) * 0.34;
        for (const c of clouds) {
            const cx = c.x * vw + c.pushX;
            const cy = c.y * vh + c.pushY;
            const dx = cx - x;
            const dy = cy - y;
            const dist = Math.hypot(dx, dy);
            if (dist < radius) {
                const falloff = Math.pow(1 - dist / radius, 1.6);
                c.pushX = clamp(c.pushX + vx * 0.22 * falloff + (dx / (dist + 24)) * 6 * falloff, -vw * 0.45, vw * 0.45);
                c.pushY = clamp(c.pushY + vy * 0.22 * falloff + (dy / (dist + 24)) * 6 * falloff, -vh * 0.45, vh * 0.45);
            }
        }
    }

    function renderDOM(p) {
        if (!anchors) measureAnchors();

        // Last verse char finishes at p = 0.435; hold full poem intact until p = 0.625 (~1.1s dwell)
        const poemDissolve = smoothstep(0.625, 0.750, p);

        for (const el of animatedChars) {
            const start = parseFloat(el.dataset.appear) || 0.1;
            const dur = parseFloat(el.dataset.dur) || 0.085;
            const inkIn = smoothstep(start, start + dur, p);
            const alpha = inkIn * (1 - poemDissolve);
            const blurPx = (1 - inkIn) * 6.5 + poemDissolve * 5.5;
            const liftY = (1 - inkIn) * 10 - poemDissolve * 14;
            el.style.opacity = alpha.toFixed(3);
            el.style.transform = `translate3d(0, ${liftY.toFixed(2)}px, 0) scale(${(1 + (1 - inkIn) * 0.06).toFixed(3)})`;
            el.style.filter = blurPx > 0.12 ? `blur(${blurPx.toFixed(2)}px)` : "none";
        }

        if (poemWrap) {
            // Subtle vertical column hairlines fade in with poem and out with mist
            const frameAlpha = smoothstep(0.05, 0.18, p) * (1 - poemDissolve);
            poemWrap.style.setProperty("--column-rule-alpha", (frameAlpha * 0.085).toFixed(4));
        }

        if (hint) {
            const hintAlpha = smoothstep(0.06, 0.18, p) * (1 - smoothstep(0.59, 0.68, p));
            hint.style.opacity = (hintAlpha * 0.56).toFixed(3);
        }

        // Shared "竹" character: ink-in at poem title -> arc flight -> zero-error handoff to #hero-bamboo
        const bambooInkIn = smoothstep(0.045, 0.130, p);
        const rawFlight = clamp((p - 0.655) / (0.955 - 0.655), 0, 1);
        const u = easeFlight(rawFlight);

        // Quadratic Bezier curve lifting gently toward the moonlight before settling onto .hero-title
        const { startX, startY, startScale, endX, endY, flyerW, flyerH } = anchors;
        const midX = lerp(startX, endX, 0.46) - (startX - endX) * 0.08;
        const arcLift = clamp(Math.hypot(endX - startX, endY - startY) * 0.16, 36, 92);
        const midY = Math.min(startY, endY) - arcLift;

        const invU = 1 - u;
        const curX = invU * invU * startX + 2 * invU * u * midX + u * u * endX;
        const curY = invU * invU * startY + 2 * invU * u * midY + u * u * endY;
        const scale = lerp(startScale, 1, easeInOutCubic(rawFlight));

        // Handoff cross-fade once landed (u === 1 at p >= 0.955)
        const handoff = smoothstep(0.955, 0.995, p);
        const flyerAlpha = bambooInkIn * (1 - handoff);
        const inkBlur = (1 - bambooInkIn) * 6.5;

        // Luminous jade + moonlight aura peaking mid-flight
        const flightGlow = Math.sin(rawFlight * Math.PI) * (rawFlight > 0 && rawFlight < 1 ? 1 : 0);
        const standGlow = (1 - rawFlight) * bambooInkIn;
        const jadeAlpha = (flightGlow * 0.62 + standGlow * 0.18).toFixed(3);
        const moonAlpha = (flightGlow * 0.48 + standGlow * 0.28).toFixed(3);

        flyer.style.opacity = flyerAlpha.toFixed(3);
        flyer.style.transform = `translate3d(${(curX - flyerW * 0.5).toFixed(2)}px, ${(curY - flyerH * 0.5).toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
        flyer.style.filter = inkBlur > 0.12 ? `blur(${inkBlur.toFixed(2)}px)` : "none";
        flyer.style.textShadow = rawFlight < 0.98
            ? `0 0 22px rgba(110,166,142,${jadeAlpha}), 0 0 38px rgba(169,197,250,${moonAlpha})`
            : "none";

        heroBamboo.style.opacity = handoff.toFixed(3);

        // Emit subtle trailing moon-jade sparks during active flight
        if (rawFlight > 0.03 && rawFlight < 0.95 && Math.random() < 0.65) {
            trailMotes.push({
                x: curX + (Math.random() - 0.5) * 20 * scale,
                y: curY + (Math.random() - 0.5) * 20 * scale,
                vx: (Math.random() - 0.5) * 22,
                vy: -12 - Math.random() * 24,
                age: 0,
                life: 0.45 + Math.random() * 0.35,
                r: 1.3 + Math.random() * 1.6,
            });
            if (trailMotes.length > 36) trailMotes.shift();
        }
    }

    function renderCanvas(p, dt) {
        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, vw, vh);

        const partProgress = smoothstep(0.630, 0.965, p);
        const skyFade = 1 - smoothstep(0.645, 0.915, p);
        const minDim = Math.min(vw, vh);

        // 1. Nocturnal ink sky & xuan-paper texture (fades away cleanly as clouds part)
        if (skyFade > 0.004) {
            ctx.save();
            ctx.globalAlpha = skyFade;
            const skyGrad = ctx.createRadialGradient(
                vw * 0.24, vh * 0.22, minDim * 0.03,
                vw * 0.42, vh * 0.48, Math.max(vw, vh) * 0.92
            );
            skyGrad.addColorStop(0.00, "#151d28");
            skyGrad.addColorStop(0.38, "#0d1218");
            skyGrad.addColorStop(1.00, "#080a0d");
            ctx.fillStyle = skyGrad;
            ctx.fillRect(0, 0, vw, vh);

            if (paperPattern) {
                ctx.fillStyle = paperPattern;
                ctx.fillRect(0, 0, vw, vh);
            }
            ctx.restore();
        }

        // 2. Full Moon & Moonlight Corona ("明月来相照")
        const moonIntro = smoothstep(0.00, 0.13, p);
        const moonVerseBoost = smoothstep(0.28, 0.42, p) * 0.35;
        const moonFade = moonIntro * (1 - smoothstep(0.680, 0.935, p));
        if (moonFade > 0.004) {
            const mx = vw * (vw < 680 ? 0.20 : 0.22);
            const my = vh * (vw < 680 ? 0.16 : 0.21);
            const mr = clamp(minDim * 0.052, 26, 52);

            ctx.save();
            // Wide atmospheric moonlight halo
            const coronaR = mr * (6.2 + moonVerseBoost * 2.2);
            const corona = ctx.createRadialGradient(mx, my, mr * 0.5, mx, my, coronaR);
            corona.addColorStop(0.00, `rgba(237,236,232,${(0.24 * moonFade * (1 + moonVerseBoost)).toFixed(4)})`);
            corona.addColorStop(0.24, `rgba(169,197,250,${(0.14 * moonFade * (1 + moonVerseBoost)).toFixed(4)})`);
            corona.addColorStop(0.58, `rgba(110,166,142,${(0.05 * moonFade).toFixed(4)})`);
            corona.addColorStop(1.00, "rgba(12,14,17,0)");
            ctx.fillStyle = corona;
            ctx.beginPath();
            ctx.arc(mx, my, coronaR, 0, Math.PI * 2);
            ctx.fill();

            // Soft classical full moon disc
            const disc = ctx.createRadialGradient(mx - mr * 0.2, my - mr * 0.2, mr * 0.1, mx, my, mr);
            disc.addColorStop(0.00, `rgba(248,246,240,${(0.92 * moonFade).toFixed(4)})`);
            disc.addColorStop(0.76, `rgba(225,232,244,${(0.78 * moonFade).toFixed(4)})`);
            disc.addColorStop(1.00, `rgba(185,204,236,0)`);
            ctx.fillStyle = disc;
            ctx.beginPath();
            ctx.arc(mx, my, mr, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        // 2.5 Distant ink-wash mountain ridges (远山如黛, 王维山水意境)
        const mountainAlpha = smoothstep(0.00, 0.13, p) * (1 - smoothstep(0.640, 0.895, p));
        if (mountainAlpha > 0.004) {
            ctx.save();
            // Far ridge
            ctx.fillStyle = `rgba(22,31,42,${(0.62 * mountainAlpha).toFixed(4)})`;
            ctx.beginPath();
            ctx.moveTo(0, vh);
            ctx.lineTo(0, vh * 0.74);
            ctx.bezierCurveTo(vw * 0.22, vh * 0.63, vw * 0.42, vh * 0.77, vw * 0.66, vh * 0.68);
            ctx.bezierCurveTo(vw * 0.82, vh * 0.62, vw * 0.93, vh * 0.70, vw, vh * 0.66);
            ctx.lineTo(vw, vh);
            ctx.closePath();
            ctx.fill();

            // Closer misty ridge
            ctx.fillStyle = `rgba(13,18,24,${(0.78 * mountainAlpha).toFixed(4)})`;
            ctx.beginPath();
            ctx.moveTo(0, vh);
            ctx.lineTo(0, vh * 0.81);
            ctx.bezierCurveTo(vw * 0.18, vh * 0.75, vw * 0.38, vh * 0.86, vw * 0.58, vh * 0.79);
            ctx.bezierCurveTo(vw * 0.78, vh * 0.72, vw * 0.90, vh * 0.82, vw, vh * 0.77);
            ctx.lineTo(vw, vh);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }

        // 3. Guqin silk strings vibrating gently ("弹琴复长啸")
        const qinAlpha = smoothstep(0.13, 0.25, p) * (1 - smoothstep(0.625, 0.755, p));
        if (qinAlpha > 0.004) {
            ctx.save();
            ctx.lineWidth = 0.85;
            for (let i = 0; i < 5; i++) {
                const baseY = vh * (0.60 + i * 0.036);
                const amp = (2.2 + (i % 2) * 1.6) * Math.sin(windTime * 6.4 + i * 1.3);
                ctx.strokeStyle = i === 2
                    ? `rgba(169,197,250,${(0.14 * qinAlpha).toFixed(4)})`
                    : `rgba(237,236,232,${(0.065 * qinAlpha).toFixed(4)})`;
                ctx.beginPath();
                const x0 = vw * 0.14;
                const x1 = vw * 0.86;
                ctx.moveTo(x0, baseY);
                ctx.bezierCurveTo(
                    lerp(x0, x1, 0.33), baseY + amp,
                    lerp(x0, x1, 0.67), baseY - amp * 0.8,
                    x1, baseY
                );
                ctx.stroke();
            }
            ctx.restore();
        }

        // 4. Far & mid bamboo grove (behind mist)
        const groveIntro = smoothstep(0.00, 0.12, p);
        for (const stalk of bambooGrove) {
            if (stalk.layer < 2) {
                drawBambooStalk(ctx, stalk, vw, vh, windTime, groveIntro, partProgress);
            }
        }

        // 5. Drifting moon-dust & bamboo fireflies
        const moteAlpha = smoothstep(0.03, 0.16, p) * (1 - smoothstep(0.750, 0.970, p));
        if (moteAlpha > 0.004) {
            for (const m of motes) {
                m.y = (m.y + m.speedY * dt + 1) % 1;
                const mx = ((m.x + Math.sin(windTime * 0.7 + m.phase) * m.driftX) % 1 + 1) % 1 * vw
                    + (m.x < 0.5 ? -1 : 1) * partProgress * vw * 0.25;
                const my = m.y * vh;
                const twinkle = 0.45 + 0.55 * Math.sin(windTime * 2.6 + m.phase);
                ctx.fillStyle = `rgba(${m.tint},${(moteAlpha * twinkle * 0.58).toFixed(4)})`;
                ctx.beginPath();
                ctx.arc(mx, my, m.r, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // 6. Volumetric ink-mist clouds (拨云见雾)
        const mistSurge = Math.sin(smoothstep(0.57, 0.84, p) * Math.PI);
        const mistFade = 1 - smoothstep(0.84, 0.99, p);
        for (const c of clouds) {
            // Natural spring relaxation on interactive cursor push
            c.pushX *= Math.exp(-2.2 * dt);
            c.pushY *= Math.exp(-2.2 * dt);

            const drift = Math.sin(windTime * 0.45 + c.phase) * vw * 0.025 + windTime * c.speed * vw * 0.2;
            const partEase = Math.pow(partProgress, 1.38);
            const cx = c.x * vw + drift + c.pushX + c.sideX * partEase * vw * 0.76;
            const cy = c.y * vh + c.pushY + c.sideY * partEase * vh * 0.54;

            const scale = c.s * clamp(Math.max(vw, vh) / 1100, 0.78, 1.45) * (1 + partEase * 0.48);
            const sprite = mistSprites[c.sprite];
            const drawW = sprite.width * scale;
            const drawH = sprite.height * scale;

            const alpha = lerp(c.baseA, c.surgeA, mistSurge) * mistFade * (1 - partEase * 0.55);
            if (alpha <= 0.005) continue;

            ctx.save();
            ctx.globalAlpha = clamp(alpha, 0, 1);
            ctx.drawImage(sprite, cx - drawW * 0.5, cy - drawH * 0.5, drawW, drawH);
            ctx.restore();
        }

        // 7. Foreground dark bamboo silhouettes framing edges
        for (const stalk of bambooGrove) {
            if (stalk.layer === 2) {
                drawBambooStalk(ctx, stalk, vw, vh, windTime, groveIntro, partProgress);
            }
        }

        // 8. Trailing sparks from the flying "竹" character
        for (let i = trailMotes.length - 1; i >= 0; i--) {
            const tm = trailMotes[i];
            tm.age += dt;
            if (tm.age >= tm.life) {
                trailMotes.splice(i, 1);
                continue;
            }
            tm.x += tm.vx * dt;
            tm.y += tm.vy * dt;
            const a = (1 - tm.age / tm.life) * 0.65;
            ctx.fillStyle = `rgba(142,202,178,${a.toFixed(4)})`;
            ctx.beginPath();
            ctx.arc(tm.x, tm.y, tm.r * (1 - tm.age / tm.life * 0.5), 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.restore();
    }

    function finishIntro() {
        active = false;
        if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = 0;
        }
        heroBamboo.style.opacity = "1";
        flyer.style.opacity = "0";
        root.classList.add("is-complete");
        root.classList.remove("is-releasing", "is-ready");
        document.documentElement.classList.remove("has-intro");
        if (!settledCallbackFired) {
            settledCallbackFired = true;
            onSettle?.();
        }
    }

    function tick(now) {
        if (!active) return;
        const dt = lastNow ? Math.min((now - lastNow) / 1000, 0.05) : 1 / 60;
        lastNow = now;
        windTime += dt;

        // Hold briefly at atmospheric dawn (p <= 0.04) if brush font is still downloading (<450ms)
        const canAdvance = fontReady || progress < 0.04 || impulse > 0.02;
        if (canAdvance) {
            progress += dt / BASE_DURATION;
        }

        if (impulse > 0.0001) {
            const drain = Math.max(impulse * (1 - Math.exp(-dt * 15)), Math.min(impulse, dt * 1.4));
            progress += drain;
            impulse = Math.max(0, impulse - drain);
        }

        // Re-calibrate hero target right before flight takeoff so any late layout/font settle is exact
        if (progress >= 0.63 && progress <= 0.67) {
            measureAnchors();
        }

        // Release pointer capture near landing so homepage feels immediately responsive
        if (progress >= 0.95 && !root.classList.contains("is-releasing")) {
            root.classList.add("is-releasing");
            measureAnchors();
            if (!settledCallbackFired) {
                settledCallbackFired = true;
                onSettle?.();
            }
        }

        const clampedP = clamp(progress, 0, 1);
        renderDOM(clampedP);
        renderCanvas(clampedP, dt);

        if (progress >= 1) {
            finishIntro();
            return;
        }

        rafId = requestAnimationFrame(tick);
    }

    function startIntro() {
        if (reducedMotion.matches) {
            finishIntro();
            return;
        }
        window.scrollTo({ top: 0, behavior: "instant" });

        progress = 0;
        impulse = 0;
        lastNow = 0;
        settledCallbackFired = false;
        trailMotes.length = 0;
        clouds.forEach(c => { c.pushX = 0; c.pushY = 0; });

        heroBamboo.style.opacity = "0";
        document.documentElement.classList.remove("skip-intro");
        document.documentElement.classList.add("has-intro");
        root.classList.remove("is-complete", "is-releasing");

        resizeCanvas();
        renderDOM(0);
        renderCanvas(0, 1 / 60);
        root.classList.add("is-ready");

        active = true;
        if (rafId) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(tick);
    }

    // --- Interactive acceleration: click jumps a segment; faster swipe/scroll = faster progress ---
    root.addEventListener("pointerdown", event => {
        if (!active) return;
        pointerDown = true;
        lastPointer = { x: event.clientX, y: event.clientY, t: performance.now() };
        // Each click boosts ~24% of total timeline (3-4 rapid clicks briskly skip the entire intro)
        impulse = Math.min(1.2, impulse + 0.24);
        pushCloudsAt(event.clientX, event.clientY, 0, 0);
    });

    window.addEventListener("pointermove", event => {
        if (!active) return;
        const now = performance.now();
        if (!lastPointer) {
            lastPointer = { x: event.clientX, y: event.clientY, t: now };
            return;
        }
        const dx = event.clientX - lastPointer.x;
        const dy = event.clientY - lastPointer.y;
        const dt = Math.max((now - lastPointer.t) / 1000, 0.006);
        const dist = Math.hypot(dx, dy);
        lastPointer = { x: event.clientX, y: event.clientY, t: now };

        if (dist < 1.5) return;
        const diag = Math.hypot(vw, vh) || 1000;
        const normDist = dist / diag;
        const normSpeed = (dist / dt) / diag; // Screen diagonals per second

        pushCloudsAt(event.clientX, event.clientY, dx, dy);

        if (pointerDown || event.pointerType === "touch") {
            // Superlinear speed scaling: faster swipe advances disproportionately more progress
            const speedBoost = 0.34 + 0.62 * Math.min(normSpeed, 4.2);
            impulse = Math.min(1.2, impulse + normDist * speedBoost);
        } else if (normSpeed > 0.75) {
            // Vigorous cursor sweep ("挥袖拨云") also accelerates progress smoothly
            impulse = Math.min(1.2, impulse + normDist * 0.26 * Math.min(normSpeed - 0.55, 3.2));
        }
    }, { passive: true });

    const endPointer = () => { pointerDown = false; };
    window.addEventListener("pointerup", endPointer, { passive: true });
    window.addEventListener("pointercancel", endPointer, { passive: true });

    root.addEventListener("touchmove", event => {
        if (active && progress < 0.95) event.preventDefault();
    }, { passive: false });

    window.addEventListener("wheel", event => {
        if (!active || progress >= 0.95) return;
        event.preventDefault();
        const delta = Math.hypot(event.deltaX, event.deltaY);
        const speedMultiplier = 0.65 + 0.78 * Math.min(delta / 42, 3.6);
        impulse = Math.min(1.2, impulse + (delta / 820) * speedMultiplier);
    }, { passive: false });

    window.addEventListener("keydown", event => {
        if (!active) return;
        if (event.key === "Escape") {
            impulse = 1.2;
        } else if (event.key === " " || event.key === "Enter" || event.key === "ArrowDown" || event.key === "ArrowRight") {
            event.preventDefault();
            impulse = Math.min(1.2, impulse + 0.28);
            pushCloudsAt(vw * 0.5, vh * 0.5, 0, 0);
        }
    });

    window.addEventListener("resize", () => {
        if (active) resizeCanvas();
    });

    reducedMotion.addEventListener("change", () => {
        if (reducedMotion.matches && active) finishIntro();
    });

    // Load brush font promptly (max 450ms grace timeout so slow networks never stall)
    if (document.fonts?.load) {
        Promise.race([
            document.fonts.load('400 64px "Zhi Mang Xing"'),
            new Promise(resolve => setTimeout(resolve, 450)),
        ]).then(() => {
            fontReady = true;
            if (active) measureAnchors();
        });
        document.fonts.ready.then(() => {
            if (active) measureAnchors();
        });
    } else {
        fontReady = true;
    }

    // Easter egg: clicking "竹" in the hero title replays 《竹里馆》 anytime
    heroBamboo.addEventListener("click", () => {
        if (!active) startIntro();
    });
    heroBamboo.addEventListener("keydown", event => {
        if (!active && (event.key === "Enter" || event.key === " ")) {
            event.preventDefault();
            startIntro();
        }
    });

    // Skip automatically only if reduced-motion or navigating directly to a section hash (#music, #code, etc.)
    const hasSectionHash = window.location.hash && window.location.hash !== "#top";
    if (reducedMotion.matches || hasSectionHash || document.documentElement.classList.contains("skip-intro")) {
        finishIntro();
    } else {
        startIntro();
    }
}
