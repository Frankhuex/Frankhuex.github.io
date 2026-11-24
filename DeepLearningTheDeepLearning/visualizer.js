(function (global) {
  'use strict';

  const NNLab = (global.NNLab = global.NNLab || {});

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function fmtNum(v, digits) {
    if (v === null || v === undefined || !Number.isFinite(v)) return '—';
    const d = digits === undefined ? 2 : digits;
    return v.toFixed(d);
  }

  // Smooth scientific colormap: low (deep blue) -> mid (teal/cyan) -> high (coral/amber)
  function colorRamp(t) {
    const u = clamp(t, 0, 1);
    const stops = [
      [30, 58, 138],   // 0.00 deep royal blue
      [14, 165, 233],  // 0.35 sky cyan
      [52, 211, 153],  // 0.60 mint green
      [251, 191, 36],  // 0.82 warm amber
      [244, 63, 94]    // 1.00 vibrant rose
    ];
    const scaled = u * (stops.length - 1);
    const idx = Math.min(stops.length - 2, Math.floor(scaled));
    const frac = scaled - idx;
    const c0 = stops[idx];
    const c1 = stops[idx + 1];
    return [
      Math.round(lerp(c0[0], c1[0], frac)),
      Math.round(lerp(c0[1], c1[1], frac)),
      Math.round(lerp(c0[2], c1[2], frac))
    ];
  }

  function rgbStr(rgb, alpha) {
    if (alpha === undefined || alpha >= 1) {
      return `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
    }
    return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`;
  }

  function createVisualizer(options) {
    const canvas = options.vizCanvas;
    const lossCanvas = options.lossCanvas;
    const modeDescEl = options.modeDescEl;
    const overlayHintEl = options.overlayHintEl;
    const viewSwitchEl = options.viewSwitchEl;
    const resetCamBtn = options.resetCamBtn;
    const lossTrendEl = options.lossTrendEl;
    const onAdd1DPoint = options.onAdd1DPoint;

    const ctx = canvas.getContext('2d');
    const lossCtx = lossCanvas.getContext('2d');

    const camera = {
      yaw: -0.68,
      pitch: 0.48,
      zoom: 1.0
    };

    let view2DMode = '3d'; // '3d' | '2d'
    let isDragging3D = false;
    let lastPointer = { x: 0, y: 0 };
    let hover1D = null;
    let lastBounds1D = null;
    let lastState = null;

    function resizeCanvas(el) {
      const rect = el.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(120, Math.round(rect.width));
      const h = Math.max(60, Math.round(rect.height));
      if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) {
        el.width = Math.round(w * dpr);
        el.height = Math.round(h * dpr);
      }
      return { w, h, dpr };
    }

    // View toggle buttons for 2D input
    viewSwitchEl.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        view2DMode = btn.dataset.vizView || '3d';
        viewSwitchEl.querySelectorAll('.seg-btn').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        resetCamBtn.hidden = view2DMode !== '3d';
        if (lastState) render(lastState);
      });
    });

    resetCamBtn.addEventListener('click', () => {
      camera.yaw = -0.68;
      camera.pitch = 0.48;
      camera.zoom = 1.0;
      if (lastState) render(lastState);
    });

    // Pointer interaction on vizCanvas (3D orbit OR 1D hover/click-to-add)
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !lastState || !lastState.analysis) return;
      const { inputDim, outputDim } = lastState.analysis;

      if (inputDim === 2 && outputDim === 1 && view2DMode === '3d') {
        e.preventDefault();
        isDragging3D = true;
        lastPointer = { x: e.clientX, y: e.clientY };
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch (_) {
          // handled by window listeners
        }
        canvas.style.cursor = 'grabbing';
      } else if (inputDim === 1 && outputDim === 1 && lastBounds1D && typeof onAdd1DPoint === 'function') {
        const rect = canvas.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        const b = lastBounds1D;
        if (px >= b.padL && px <= b.w - b.padR && py >= b.padT && py <= b.h - b.padB) {
          const xVal = b.xMin + ((px - b.padL) / (b.w - b.padL - b.padR)) * (b.xMax - b.xMin);
          const yVal = b.yMax - ((py - b.padT) / (b.h - b.padT - b.padB)) * (b.yMax - b.yMin);
          onAdd1DPoint(Math.round(xVal * 100) / 100, Math.round(yVal * 100) / 100);
        }
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (isDragging3D) {
        const dx = e.clientX - lastPointer.x;
        const dy = e.clientY - lastPointer.y;
        lastPointer = { x: e.clientX, y: e.clientY };
        camera.yaw -= dx * 0.011;
        camera.pitch = clamp(camera.pitch + dy * 0.009, 0.12, 1.38);
        if (lastState) render(lastState);
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      if (isDragging3D) return;
      if (lastState && lastState.analysis && lastState.analysis.inputDim === 1 && lastState.analysis.outputDim === 1 && lastBounds1D) {
        const rect = canvas.getBoundingClientRect();
        hover1D = {
          px: e.clientX - rect.left,
          py: e.clientY - rect.top
        };
        render(lastState);
      }
    });

    function end3DDrag(e) {
      if (isDragging3D) {
        isDragging3D = false;
        try {
          if (e && canvas.hasPointerCapture(e.pointerId)) {
            canvas.releasePointerCapture(e.pointerId);
          }
        } catch (_) {
          // ignore
        }
        canvas.style.cursor = 'grab';
      }
    }

    window.addEventListener('pointerup', end3DDrag);
    window.addEventListener('pointercancel', end3DDrag);

    canvas.addEventListener('pointerleave', () => {
      if (hover1D) {
        hover1D = null;
        if (lastState) render(lastState);
      }
    });

    canvas.addEventListener(
      'wheel',
      (e) => {
        if (!lastState || !lastState.analysis) return;
        const { inputDim, outputDim } = lastState.analysis;
        if (inputDim === 2 && outputDim === 1 && view2DMode === '3d') {
          e.preventDefault();
          const factor = e.deltaY > 0 ? 0.92 : 1.08;
          camera.zoom = clamp(camera.zoom * factor, 0.55, 1.9);
          render(lastState);
        }
      },
      { passive: false }
    );

    function compute1DBounds(samples, curveYVals) {
      let xMin = Infinity;
      let xMax = -Infinity;
      let yMin = Infinity;
      let yMax = -Infinity;

      for (const s of samples) {
        const x = Number(s.x[0]);
        const y = Number(s.y[0]);
        if (Number.isFinite(x)) {
          if (x < xMin) xMin = x;
          if (x > xMax) xMax = x;
        }
        if (Number.isFinite(y)) {
          if (y < yMin) yMin = y;
          if (y > yMax) yMax = y;
        }
      }

      if (!Number.isFinite(xMin) || !Number.isFinite(xMax)) {
        xMin = -2;
        xMax = 2;
      }
      const xSpan = Math.max(1.5, xMax - xMin);
      xMin -= xSpan * 0.22;
      xMax += xSpan * 0.22;

      for (const yv of curveYVals) {
        if (Number.isFinite(yv)) {
          if (yv < yMin) yMin = yv;
          if (yv > yMax) yMax = yv;
        }
      }

      if (!Number.isFinite(yMin) || !Number.isFinite(yMax)) {
        yMin = -1;
        yMax = 1;
      }
      const ySpan = Math.max(1.0, yMax - yMin);
      yMin -= ySpan * 0.18;
      yMax += ySpan * 0.18;

      return { xMin, xMax, yMin, yMax };
    }

    function render1DPlane(state, w, h) {
      const { analysis, samples, inspectedSampleIdx } = state;
      const padL = 42;
      const padR = 16;
      const padT = 18;
      const padB = 30;

      // Preliminary x-range from samples
      let xMin = Infinity;
      let xMax = -Infinity;
      for (const s of samples) {
        const xv = Number(s.x[0]);
        if (Number.isFinite(xv)) {
          if (xv < xMin) xMin = xv;
          if (xv > xMax) xMax = xv;
        }
      }
      if (!Number.isFinite(xMin)) {
        xMin = -2;
        xMax = 2;
      }
      const xSpan = Math.max(1.6, xMax - xMin);
      xMin -= xSpan * 0.24;
      xMax += xSpan * 0.24;

      const N = 200;
      const xs = new Array(N);
      const ys = new Array(N);
      for (let i = 0; i < N; i++) {
        const xv = lerp(xMin, xMax, i / (N - 1));
        xs[i] = xv;
        const pred = NNLab.Engine.predictPoint(analysis, [xv]);
        ys[i] = pred ? pred[0] : 0;
      }

      const bounds = compute1DBounds(samples, ys);
      bounds.xMin = xMin;
      bounds.xMax = xMax;
      const yMin = bounds.yMin;
      const yMax = bounds.yMax;
      lastBounds1D = { w, h, padL, padR, padT, padB, xMin, xMax, yMin, yMax };

      const plotW = w - padL - padR;
      const plotH = h - padT - padB;
      const toPx = (x) => padL + ((x - xMin) / (xMax - xMin)) * plotW;
      const toPy = (y) => padT + ((yMax - y) / (yMax - yMin)) * plotH;

      // Background
      ctx.fillStyle = '#0b1019';
      ctx.fillRect(0, 0, w, h);

      // Grid lines
      ctx.strokeStyle = 'rgba(54, 71, 102, 0.35)';
      ctx.lineWidth = 1;
      const ticks = 4;
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillStyle = '#7c8fae';

      for (let i = 0; i <= ticks; i++) {
        const t = i / ticks;
        const gx = lerp(padL, w - padR, t);
        const xv = lerp(xMin, xMax, t);
        ctx.beginPath();
        ctx.moveTo(gx, padT);
        ctx.lineTo(gx, h - padB);
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(fmtNum(xv, 1), gx, h - padB + 6);

        const gy = lerp(h - padB, padT, t);
        const yv = lerp(yMin, yMax, t);
        ctx.beginPath();
        ctx.moveTo(padL, gy);
        ctx.lineTo(w - padR, gy);
        ctx.stroke();
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(fmtNum(yv, 1), padL - 6, gy);
      }

      // Zero axes if inside range
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = 1.2;
      if (xMin < 0 && xMax > 0) {
        const zx = toPx(0);
        ctx.beginPath();
        ctx.moveTo(zx, padT);
        ctx.lineTo(zx, h - padB);
        ctx.stroke();
      }
      if (yMin < 0 && yMax > 0) {
        const zy = toPy(0);
        ctx.beginPath();
        ctx.moveTo(padL, zy);
        ctx.lineTo(w - padR, zy);
        ctx.stroke();
      }

      // Axis titles
      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px "Inter", sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText('x', w - padR, h - padB - 4);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('ŷ = f(x)', padL + 6, padT + 2);

      // Clip to plot area for curve
      ctx.save();
      ctx.beginPath();
      ctx.rect(padL, padT, plotW, plotH);
      ctx.clip();

      // Curve glow
      ctx.beginPath();
      for (let i = 0; i < N; i++) {
        const px = toPx(xs[i]);
        const py = toPy(ys[i]);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.lineWidth = 6;
      ctx.stroke();

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Residual lines & sample points
      for (let idx = 0; idx < samples.length; idx++) {
        const s = samples[idx];
        const sx = Number(s.x[0]);
        const sy = Number(s.y[0]);
        if (!Number.isFinite(sx) || !Number.isFinite(sy)) continue;
        const predVec = NNLab.Engine.predictPoint(analysis, [sx]);
        const pyHat = predVec ? predVec[0] : 0;

        const px = toPx(sx);
        const pyTarget = toPy(sy);
        const pyPred = toPy(pyHat);

        // Error residual line
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(px, pyTarget);
        ctx.lineTo(px, pyPred);
        ctx.stroke();
        ctx.setLineDash([]);

        // Predicted point on curve
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(px, pyPred, 3, 0, Math.PI * 2);
        ctx.fill();

        // Target point
        const isInspected = idx === inspectedSampleIdx;
        if (isInspected) {
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(px, pyTarget, 8.5, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = '#fb7185';
        ctx.strokeStyle = '#0b1019';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(px, pyTarget, isInspected ? 5.2 : 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Hover crosshair
      if (
        hover1D &&
        hover1D.px >= padL &&
        hover1D.px <= w - padR &&
        hover1D.py >= padT &&
        hover1D.py <= h - padB
      ) {
        const hx = xMin + ((hover1D.px - padL) / plotW) * (xMax - xMin);
        const pred = NNLab.Engine.predictPoint(analysis, [hx]);
        const hy = pred ? pred[0] : 0;
        const hpy = toPy(hy);

        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(hover1D.px, padT);
        ctx.lineTo(hover1D.px, h - padB);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#34d399';
        ctx.beginPath();
        ctx.arc(hover1D.px, hpy, 4.5, 0, Math.PI * 2);
        ctx.fill();

        const label = `x=${fmtNum(hx, 2)}, ŷ=${fmtNum(hy, 3)}`;
        ctx.font = '10.5px "JetBrains Mono", monospace';
        const tw = ctx.measureText(label).width + 12;
        const bx = clamp(hover1D.px + 8, padL + 4, w - padR - tw - 4);
        const by = clamp(hpy - 24, padT + 4, h - padB - 24);
        ctx.fillStyle = 'rgba(13, 18, 29, 0.92)';
        ctx.strokeStyle = '#364766';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(bx, by, tw, 20, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e2e8f0';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, bx + 6, by + 10);
      }

      ctx.restore();
    }

    function compute2DDomain(samples) {
      let x1Min = Infinity;
      let x1Max = -Infinity;
      let x2Min = Infinity;
      let x2Max = -Infinity;
      for (const s of samples) {
        const a = Number(s.x[0]);
        const b = Number(s.x[1]);
        if (Number.isFinite(a)) {
          if (a < x1Min) x1Min = a;
          if (a > x1Max) x1Max = a;
        }
        if (Number.isFinite(b)) {
          if (b < x2Min) x2Min = b;
          if (b > x2Max) x2Max = b;
        }
      }
      if (!Number.isFinite(x1Min)) {
        x1Min = -1;
        x1Max = 1;
      }
      if (!Number.isFinite(x2Min)) {
        x2Min = -1;
        x2Max = 1;
      }
      const s1 = Math.max(1.2, x1Max - x1Min);
      const s2 = Math.max(1.2, x2Max - x2Min);
      return {
        x1Min: x1Min - s1 * 0.25,
        x1Max: x1Max + s1 * 0.25,
        x2Min: x2Min - s2 * 0.25,
        x2Max: x2Max + s2 * 0.25
      };
    }

    function compute2DOutputRange(samples, gridVals, analysis) {
      // If final activation is sigmoid, [0, 1] is the canonical readable probability range
      const outNode = analysis.outputNode;
      if (outNode && outNode.type === 'activation' && outNode.activation === 'sigmoid') {
        let lo = 0;
        let hi = 1;
        for (const s of samples) {
          const y = Number(s.y[0]);
          if (Number.isFinite(y)) {
            if (y < lo) lo = y;
            if (y > hi) hi = y;
          }
        }
        return { yMin: lo, yMax: hi };
      }

      let yMin = Infinity;
      let yMax = -Infinity;
      for (const v of gridVals) {
        if (Number.isFinite(v)) {
          if (v < yMin) yMin = v;
          if (v > yMax) yMax = v;
        }
      }
      for (const s of samples) {
        const y = Number(s.y[0]);
        if (Number.isFinite(y)) {
          if (y < yMin) yMin = y;
          if (y > yMax) yMax = y;
        }
      }
      if (!Number.isFinite(yMin)) {
        yMin = -1;
        yMax = 1;
      }
      const span = Math.max(0.8, yMax - yMin);
      return { yMin: yMin - span * 0.12, yMax: yMax + span * 0.12 };
    }

    function render2DSurface3D(state, w, h) {
      const { analysis, samples, inspectedSampleIdx } = state;
      const dom = compute2DDomain(samples);

      const G = 20; // 20x20 mesh -> 361 quads, very smooth and 60fps fast
      const grid = new Array(G);
      const flatVals = [];
      for (let r = 0; r < G; r++) {
        const row = new Array(G);
        const x2 = lerp(dom.x2Min, dom.x2Max, r / (G - 1));
        for (let c = 0; c < G; c++) {
          const x1 = lerp(dom.x1Min, dom.x1Max, c / (G - 1));
          const pred = NNLab.Engine.predictPoint(analysis, [x1, x2]);
          const y = pred ? pred[0] : 0;
          row[c] = { x1, x2, y };
          flatVals.push(y);
        }
        grid[r] = row;
      }

      const yRange = compute2DOutputRange(samples, flatVals, analysis);
      const normX1 = (v) => ((v - dom.x1Min) / (dom.x1Max - dom.x1Min)) * 2 - 1;
      const normX2 = (v) => ((v - dom.x2Min) / (dom.x2Max - dom.x2Min)) * 2 - 1;
      const normY = (v) => ((v - yRange.yMin) / Math.max(1e-6, yRange.yMax - yRange.yMin)) * 1.55 - 0.78;

      const cosY = Math.cos(camera.yaw);
      const sinY = Math.sin(camera.yaw);
      const cosP = Math.cos(camera.pitch);
      const sinP = Math.sin(camera.pitch);
      const scale = Math.min(w, h) * 0.36 * camera.zoom;
      const cx = w * 0.5;
      const cy = h * 0.54;
      const camDist = 4.6;

      function project(nx, ny, nz) {
        // nx = x1, nz = x2, ny = height (y)
        const rx = nx * cosY - nz * sinY;
        const rz = nx * sinY + nz * cosY;
        const ry = ny * cosP - rz * sinP;
        const depth = ny * sinP + rz * cosP;
        const persp = camDist / (camDist - depth);
        return {
          sx: cx + rx * scale * persp,
          sy: cy - ry * scale * persp,
          depth
        };
      }

      // Clear background
      ctx.fillStyle = '#0b1019';
      ctx.fillRect(0, 0, w, h);

      // Draw 3D coordinate floor grid & bounding axes
      const yFloor = -0.78;
      const yCeil = 0.77;
      ctx.strokeStyle = 'rgba(71, 85, 105, 0.35)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        const t = -1 + i * 0.5;
        const a1 = project(t, yFloor, -1);
        const a2 = project(t, yFloor, 1);
        ctx.beginPath();
        ctx.moveTo(a1.sx, a1.sy);
        ctx.lineTo(a2.sx, a2.sy);
        ctx.stroke();

        const b1 = project(-1, yFloor, t);
        const b2 = project(1, yFloor, t);
        ctx.beginPath();
        ctx.moveTo(b1.sx, b1.sy);
        ctx.lineTo(b2.sx, b2.sy);
        ctx.stroke();
      }

      // Draw primary axes (x1, x2, y)
      const o = project(-1, yFloor, -1);
      const ax1 = project(1.12, yFloor, -1);
      const ax2 = project(-1, yFloor, 1.12);
      const ay = project(-1, yCeil + 0.14, -1);

      ctx.lineWidth = 1.6;
      // x1 axis
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.78)';
      ctx.beginPath();
      ctx.moveTo(o.sx, o.sy);
      ctx.lineTo(ax1.sx, ax1.sy);
      ctx.stroke();
      // x2 axis
      ctx.strokeStyle = 'rgba(167, 139, 250, 0.78)';
      ctx.beginPath();
      ctx.moveTo(o.sx, o.sy);
      ctx.lineTo(ax2.sx, ax2.sy);
      ctx.stroke();
      // y axis
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.8)';
      ctx.beginPath();
      ctx.moveTo(o.sx, o.sy);
      ctx.lineTo(ay.sx, ay.sy);
      ctx.stroke();

      // Axis labels
      ctx.font = '600 10.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#6ee7b7';
      ctx.fillText(`x₁ [${fmtNum(dom.x1Min, 1)},${fmtNum(dom.x1Max, 1)}]`, ax1.sx, ax1.sy + 10);
      ctx.fillStyle = '#c4b5fd';
      ctx.fillText(`x₂ [${fmtNum(dom.x2Min, 1)},${fmtNum(dom.x2Max, 1)}]`, ax2.sx, ax2.sy + 10);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText(`ŷ [${fmtNum(yRange.yMin, 1)},${fmtNum(yRange.yMax, 1)}]`, ay.sx, ay.sy - 9);

      // Project mesh vertices
      const projGrid = new Array(G);
      for (let r = 0; r < G; r++) {
        const prow = new Array(G);
        for (let c = 0; c < G; c++) {
          const pt = grid[r][c];
          const nx = normX1(pt.x1);
          const nz = normX2(pt.x2);
          const ny = clamp(normY(pt.y), -1.4, 1.4);
          prow[c] = {
            ...project(nx, ny, nz),
            yNorm: clamp((pt.y - yRange.yMin) / Math.max(1e-6, yRange.yMax - yRange.yMin), 0, 1),
            nx,
            ny,
            nz
          };
        }
        projGrid[r] = prow;
      }

      // Build painter's algorithm draw queue (quads + sample points)
      const drawables = [];

      for (let r = 0; r < G - 1; r++) {
        for (let c = 0; c < G - 1; c++) {
          const p00 = projGrid[r][c];
          const p10 = projGrid[r][c + 1];
          const p11 = projGrid[r + 1][c + 1];
          const p01 = projGrid[r + 1][c];
          const avgDepth = (p00.depth + p10.depth + p11.depth + p01.depth) * 0.25;
          const avgY = (p00.yNorm + p10.yNorm + p11.yNorm + p01.yNorm) * 0.25;

          // Simple directional lighting from surface normal
          const ux = p10.nx - p00.nx;
          const uy = p10.ny - p00.ny;
          const uz = p10.nz - p00.nz;
          const vx = p01.nx - p00.nx;
          const vy = p01.ny - p00.ny;
          const vz = p01.nz - p00.nz;
          let nx = uy * vz - uz * vy;
          let ny = uz * vx - ux * vz;
          let nz = ux * vy - uy * vx;
          const nLen = Math.hypot(nx, ny, nz) || 1;
          nx /= nLen;
          ny /= nLen;
          nz /= nLen;
          if (ny < 0) {
            nx = -nx;
            ny = -ny;
            nz = -nz;
          }
          const light = clamp(0.62 + 0.38 * (nx * 0.35 + ny * 0.85 + nz * 0.3), 0.48, 1.12);

          drawables.push({
            kind: 'quad',
            depth: avgDepth,
            pts: [p00, p10, p11, p01],
            avgY,
            light
          });
        }
      }

      // Add dataset points into the same depth buffer
      for (let idx = 0; idx < samples.length; idx++) {
        const s = samples[idx];
        const x1 = Number(s.x[0]);
        const x2 = Number(s.x[1]);
        const yTrue = Number(s.y[0]);
        if (!Number.isFinite(x1) || !Number.isFinite(x2) || !Number.isFinite(yTrue)) continue;

        const pred = NNLab.Engine.predictPoint(analysis, [x1, x2]);
        const yHat = pred ? pred[0] : 0;

        const nx = normX1(x1);
        const nz = normX2(x2);
        const nyT = clamp(normY(yTrue), -1.4, 1.4);
        const nyP = clamp(normY(yHat), -1.4, 1.4);

        const pTarget = project(nx, nyT, nz);
        const pPred = project(nx, nyP, nz);

        drawables.push({
          kind: 'sample',
          depth: Math.max(pTarget.depth, pPred.depth) + 0.04,
          pTarget,
          pPred,
          yNorm: clamp((yTrue - yRange.yMin) / Math.max(1e-6, yRange.yMax - yRange.yMin), 0, 1),
          isInspected: idx === inspectedSampleIdx
        });
      }

      // Painter's sort: farthest first (smallest depth -> largest depth)
      drawables.sort((a, b) => a.depth - b.depth);

      for (const item of drawables) {
        if (item.kind === 'quad') {
          const base = colorRamp(item.avgY);
          const shaded = [
            clamp(Math.round(base[0] * item.light), 0, 255),
            clamp(Math.round(base[1] * item.light), 0, 255),
            clamp(Math.round(base[2] * item.light), 0, 255)
          ];
          const [a, b, c, d] = item.pts;
          ctx.beginPath();
          ctx.moveTo(a.sx, a.sy);
          ctx.lineTo(b.sx, b.sy);
          ctx.lineTo(c.sx, c.sy);
          ctx.lineTo(d.sx, d.sy);
          ctx.closePath();
          ctx.fillStyle = rgbStr(shaded, 0.86);
          ctx.fill();
          ctx.strokeStyle = 'rgba(11, 16, 25, 0.34)';
          ctx.lineWidth = 0.65;
          ctx.stroke();
        } else if (item.kind === 'sample') {
          // Vertical error drop-line from target to surface
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.9)';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([3, 2]);
          ctx.beginPath();
          ctx.moveTo(item.pTarget.sx, item.pTarget.sy);
          ctx.lineTo(item.pPred.sx, item.pPred.sy);
          ctx.stroke();
          ctx.setLineDash([]);

          // Surface anchor dot
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.arc(item.pPred.sx, item.pPred.sy, 2.4, 0, Math.PI * 2);
          ctx.fill();

          // Target sphere
          if (item.isInspected) {
            ctx.strokeStyle = '#34d399';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(item.pTarget.sx, item.pTarget.sy, 8.5, 0, Math.PI * 2);
            ctx.stroke();
          }
          const col = colorRamp(item.yNorm);
          ctx.fillStyle = rgbStr(col, 1);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(item.pTarget.sx, item.pTarget.sy, item.isInspected ? 5.5 : 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    }

    function render2DHeatmap(state, w, h) {
      const { analysis, samples, inspectedSampleIdx } = state;
      const dom = compute2DDomain(samples);
      const padL = 40;
      const padR = 16;
      const padT = 16;
      const padB = 28;
      const plotW = w - padL - padR;
      const plotH = h - padT - padB;

      const G = 42;
      const vals = new Array(G * G);
      for (let r = 0; r < G; r++) {
        const x2 = lerp(dom.x2Max, dom.x2Min, r / (G - 1));
        for (let c = 0; c < G; c++) {
          const x1 = lerp(dom.x1Min, dom.x1Max, c / (G - 1));
          const pred = NNLab.Engine.predictPoint(analysis, [x1, x2]);
          vals[r * G + c] = pred ? pred[0] : 0;
        }
      }
      const yRange = compute2DOutputRange(samples, vals, analysis);

      ctx.fillStyle = '#0b1019';
      ctx.fillRect(0, 0, w, h);

      const cellW = plotW / G;
      const cellH = plotH / G;
      for (let r = 0; r < G; r++) {
        for (let c = 0; c < G; c++) {
          const v = vals[r * G + c];
          const t = clamp((v - yRange.yMin) / Math.max(1e-6, yRange.yMax - yRange.yMin), 0, 1);
          ctx.fillStyle = rgbStr(colorRamp(t), 0.92);
          ctx.fillRect(padL + c * cellW, padT + r * cellH, cellW + 0.8, cellH + 0.8);
        }
      }

      // Plot frame & ticks
      ctx.strokeStyle = '#364766';
      ctx.lineWidth = 1;
      ctx.strokeRect(padL, padT, plotW, plotH);

      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillStyle = '#94a3b8';
      for (let i = 0; i <= 4; i++) {
        const t = i / 4;
        const px = lerp(padL, w - padR, t);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(fmtNum(lerp(dom.x1Min, dom.x1Max, t), 1), px, h - padB + 5);

        const py = lerp(h - padB, padT, t);
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(fmtNum(lerp(dom.x2Min, dom.x2Max, t), 1), padL - 5, py);
      }

      // Draw data points
      const toPx = (x1) => padL + ((x1 - dom.x1Min) / (dom.x1Max - dom.x1Min)) * plotW;
      const toPy = (x2) => padT + ((dom.x2Max - x2) / (dom.x2Max - dom.x2Min)) * plotH;

      for (let idx = 0; idx < samples.length; idx++) {
        const s = samples[idx];
        const x1 = Number(s.x[0]);
        const x2 = Number(s.x[1]);
        const yTrue = Number(s.y[0]);
        if (!Number.isFinite(x1) || !Number.isFinite(x2)) continue;

        const px = toPx(x1);
        const py = toPy(x2);
        const t = clamp((yTrue - yRange.yMin) / Math.max(1e-6, yRange.yMax - yRange.yMin), 0, 1);
        const isInspected = idx === inspectedSampleIdx;

        if (isInspected) {
          ctx.strokeStyle = '#34d399';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(px, py, 9, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = rgbStr(colorRamp(t), 1);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    function renderMultiOutputBars(state, w, h) {
      const { analysis, samples, inspectedSampleIdx } = state;
      const sample = samples[inspectedSampleIdx] || samples[0];
      const pred = sample ? NNLab.Engine.predictPoint(analysis, sample.x) : null;
      const outDim = analysis.outputDim;

      ctx.fillStyle = '#0b1019';
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        `当前结构为 ${analysis.inputDim}D → ${outDim}D（输入≤2D 且输出=1D 时自动显示 2D/3D 函数坐标系）`,
        w / 2,
        18
      );

      if (!sample || !pred) return;

      const padL = 38;
      const padR = 16;
      const padT = 40;
      const padB = 34;
      const plotW = w - padL - padR;
      const plotH = h - padT - padB;

      let vMin = 0;
      let vMax = 1;
      for (let k = 0; k < outDim; k++) {
        vMin = Math.min(vMin, pred[k] || 0, sample.y[k] || 0);
        vMax = Math.max(vMax, pred[k] || 0, sample.y[k] || 0);
      }
      if (vMax - vMin < 0.5) vMax = vMin + 1;

      const toPy = (v) => padT + ((vMax - v) / (vMax - vMin)) * plotH;
      const zeroY = toPy(0);

      // Baseline
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, zeroY);
      ctx.lineTo(w - padR, zeroY);
      ctx.stroke();

      const groupW = plotW / outDim;
      const barW = Math.min(28, groupW * 0.3);

      for (let k = 0; k < outDim; k++) {
        const cx = padL + groupW * (k + 0.5);
        const yHat = pred[k] || 0;
        const yTrue = sample.y[k] || 0;

        // Predicted bar
        const py1 = toPy(yHat);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(cx - barW - 2, Math.min(py1, zeroY), barW, Math.max(2, Math.abs(zeroY - py1)));

        // Target bar
        const py2 = toPy(yTrue);
        ctx.fillStyle = '#fb7185';
        ctx.fillRect(cx + 2, Math.min(py2, zeroY), barW, Math.max(2, Math.abs(zeroY - py2)));

        // Values & labels
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.fillStyle = '#7dd3fc';
        ctx.textAlign = 'center';
        ctx.fillText(fmtNum(yHat, 2), cx - barW / 2 - 2, Math.min(py1, zeroY) - 6);

        ctx.fillStyle = '#fda4af';
        ctx.fillText(fmtNum(yTrue, 2), cx + barW / 2 + 2, Math.min(py2, zeroY) - 6);

        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(`y${k + 1}`, cx, h - padB + 14);
      }

      // Legend
      ctx.font = '10.5px "Inter", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(padL, h - 14, 10, 8);
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('预测 ŷ', padL + 14, h - 7);

      ctx.fillStyle = '#fb7185';
      ctx.fillRect(padL + 68, h - 14, 10, 8);
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(`目标 y (样本 #${inspectedSampleIdx + 1})`, padL + 82, h - 7);
    }

    function render(state) {
      lastState = state;
      const { w, h, dpr } = resizeCanvas(canvas);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const analysis = state.analysis;
      if (!analysis || !analysis.validForward) {
        viewSwitchEl.hidden = true;
        resetCamBtn.hidden = true;
        modeDescEl.textContent = '等待有效网络连接';
        overlayHintEl.textContent = '';
        ctx.fillStyle = '#0b1019';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#64748b';
        ctx.font = '12px "Inter", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('请确保网络从 Input 开始有效连接', w / 2, h / 2);
        return;
      }

      if (analysis.inputDim === 1 && analysis.outputDim === 1) {
        viewSwitchEl.hidden = true;
        resetCamBtn.hidden = true;
        canvas.style.cursor = 'crosshair';
        modeDescEl.textContent = '平面坐标系 · 曲线 ŷ = f(x)';
        overlayHintEl.textContent = '点击坐标系可直接添加样本点 · 虚线为预测残差';
        render1DPlane(state, w, h);
      } else if (analysis.inputDim === 2 && analysis.outputDim === 1) {
        viewSwitchEl.hidden = false;
        resetCamBtn.hidden = view2DMode !== '3d';
        if (view2DMode === '3d') {
          canvas.style.cursor = isDragging3D ? 'grabbing' : 'grab';
          modeDescEl.textContent = '三维空间坐标系 · 曲面 ŷ = f(x₁, x₂)';
          overlayHintEl.textContent = '拖动旋转 3D 曲面 · 滚轮缩放 · 虚线连接目标与曲面';
          render2DSurface3D(state, w, h);
        } else {
          canvas.style.cursor = 'default';
          modeDescEl.textContent = '二维俯视热力图 · ŷ = f(x₁, x₂)';
          overlayHintEl.textContent = '颜色表示输出高度 · 圆点为训练样本目标值';
          render2DHeatmap(state, w, h);
        }
      } else {
        viewSwitchEl.hidden = true;
        resetCamBtn.hidden = true;
        canvas.style.cursor = 'default';
        modeDescEl.textContent = `多维输出对比 · ${analysis.inputDim}D → ${analysis.outputDim}D`;
        overlayHintEl.textContent = '输入≤2D 且输出=1D 时自动切换为 2D 曲线或 3D 曲面';
        renderMultiOutputBars(state, w, h);
      }
    }

    function renderLossChart(history) {
      const { w, h, dpr } = resizeCanvas(lossCanvas);
      lossCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      lossCtx.fillStyle = '#0c121c';
      lossCtx.fillRect(0, 0, w, h);

      if (!history || history.length === 0) {
        lossTrendEl.textContent = '尚未训练';
        lossCtx.fillStyle = '#475569';
        lossCtx.font = '11px "Inter", sans-serif';
        lossCtx.textAlign = 'center';
        lossCtx.textBaseline = 'middle';
        lossCtx.fillText('点击「单步训练」或「自动训练」查看 Loss 收敛曲线', w / 2, h / 2);
        return;
      }

      const latest = history[history.length - 1];
      let minVal = Infinity;
      let maxVal = -Infinity;
      for (const v of history) {
        if (v < minVal) minVal = v;
        if (v > maxVal) maxVal = v;
      }
      lossTrendEl.textContent = `当前 ${latest.toFixed(4)} · 最低 ${minVal.toFixed(4)}`;

      const padL = 6;
      const padR = 6;
      const padT = 6;
      const padB = 6;
      const pw = w - padL - padR;
      const ph = h - padT - padB;
      const span = Math.max(1e-5, maxVal - minVal);

      const toX = (i) => (history.length === 1 ? padL + pw : padL + (i / (history.length - 1)) * pw);
      const toY = (v) => padT + ((maxVal - v) / span) * ph;

      // Area fill
      const grad = lossCtx.createLinearGradient(0, padT, 0, h - padB);
      grad.addColorStop(0, 'rgba(251, 113, 133, 0.34)');
      grad.addColorStop(1, 'rgba(251, 113, 133, 0.02)');

      lossCtx.beginPath();
      lossCtx.moveTo(toX(0), h - padB);
      for (let i = 0; i < history.length; i++) {
        lossCtx.lineTo(toX(i), toY(history[i]));
      }
      lossCtx.lineTo(toX(history.length - 1), h - padB);
      lossCtx.closePath();
      lossCtx.fillStyle = grad;
      lossCtx.fill();

      // Line
      lossCtx.beginPath();
      for (let i = 0; i < history.length; i++) {
        const px = toX(i);
        const py = toY(history[i]);
        if (i === 0) lossCtx.moveTo(px, py);
        else lossCtx.lineTo(px, py);
      }
      lossCtx.strokeStyle = '#fb7185';
      lossCtx.lineWidth = 1.8;
      lossCtx.stroke();
    }

    return {
      render,
      renderLossChart
    };
  }

  NNLab.Visualizer = {
    createVisualizer
  };
})(typeof window !== 'undefined' ? window : globalThis);
