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
    const dimSwitchEl = options.dimSwitchEl;
    const viewSwitchEl = options.viewSwitchEl;
    const resetCamBtn = options.resetCamBtn;
    const projectionPanelEl = options.projectionPanelEl;
    const axisSelectorsEl = options.axisSelectorsEl;
    const otherDimsFormEl = options.otherDimsFormEl;
    const slicePickerWrapEl = options.slicePickerWrapEl;
    const slicePickerCanvas = options.slicePickerCanvas;
    const onAdd1DPoint = options.onAdd1DPoint;
    const onSettingsChange = options.onSettingsChange;

    function notifySettingsChange() {
      if (typeof onSettingsChange === 'function') onSettingsChange();
    }

    const ctx = canvas.getContext('2d');
    const lossCtx = lossCanvas.getContext('2d');
    const pickerCtx = slicePickerCanvas.getContext('2d');

    const camera = {
      yaw: -0.68,
      pitch: 0.48,
      zoom: 1.0
    };

    // Projection & Slice state (works for ANY inDim -> outDim)
    const proj = {
      preferredMode: 2, // 2 -> '2→1', 1 -> '1→1'
      activeMode: 2,
      axisA: 0,
      axisB: 1,
      outAxis: 0,
      fixedValues: [],
      lastInDim: 0,
      lastOutDim: 0,
      lastUiKey: ''
    };

    let view2DMode = '3d'; // '3d' | '2d'
    let isDragging3D = false;
    let isDraggingPicker = false;
    let lastPointer = { x: 0, y: 0 };
    let hover1D = null;
    let lastBounds1D = null;
    let lastPickerGeom = null;
    let lastState = null;

    function resizeCanvas(el) {
      const rect = el.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(100, Math.round(rect.width));
      const h = Math.max(44, Math.round(rect.height));
      if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) {
        el.width = Math.round(w * dpr);
        el.height = Math.round(h * dpr);
      }
      return { w, h, dpr };
    }

    // ==================== HEADER SWITCHERS ====================
    dimSwitchEl.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        proj.preferredMode = parseInt(btn.dataset.vizDim, 10) === 1 ? 1 : 2;
        if (lastState) render(lastState);
        notifySettingsChange();
      });
    });

    viewSwitchEl.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        view2DMode = btn.dataset.vizView || '3d';
        viewSwitchEl.querySelectorAll('.seg-btn').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        resetCamBtn.hidden = view2DMode !== '3d';
        if (lastState) render(lastState);
        notifySettingsChange();
      });
    });

    resetCamBtn.addEventListener('click', () => {
      camera.yaw = -0.68;
      camera.pitch = 0.48;
      camera.zoom = 1.0;
      if (lastState) render(lastState);
      notifySettingsChange();
    });

    // ==================== MAIN CANVAS POINTERS ====================
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !lastState || !lastState.analysis || !lastState.analysis.validForward) return;
      const { inputDim, outputDim } = lastState.analysis;

      if (proj.activeMode === 2 && view2DMode === '3d') {
        e.preventDefault();
        isDragging3D = true;
        lastPointer = { x: e.clientX, y: e.clientY };
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch (_) {
          // handled by window listeners
        }
        canvas.style.cursor = 'grabbing';
      } else if (
        proj.activeMode === 1 &&
        inputDim === 1 &&
        outputDim === 1 &&
        lastBounds1D &&
        typeof onAdd1DPoint === 'function'
      ) {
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
      } else if (isDraggingPicker) {
        applyPickerPointer(e.clientX, e.clientY);
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      if (isDragging3D || isDraggingPicker) return;
      if (lastState && lastState.analysis && proj.activeMode === 1 && lastBounds1D) {
        const rect = canvas.getBoundingClientRect();
        hover1D = {
          px: e.clientX - rect.left,
          py: e.clientY - rect.top
        };
        renderMainPlot(lastState);
      }
    });

    function endAllDrags(e) {
      let changed = false;
      if (isDragging3D) {
        isDragging3D = false;
        changed = true;
        try {
          if (e && canvas.hasPointerCapture(e.pointerId)) {
            canvas.releasePointerCapture(e.pointerId);
          }
        } catch (_) {
          // ignore
        }
        canvas.style.cursor = 'grab';
      }
      if (isDraggingPicker) {
        isDraggingPicker = false;
        changed = true;
      }
      if (changed) notifySettingsChange();
    }

    window.addEventListener('pointerup', endAllDrags);
    window.addEventListener('pointercancel', endAllDrags);

    canvas.addEventListener('pointerleave', () => {
      if (hover1D && lastState) {
        hover1D = null;
        renderMainPlot(lastState);
      }
    });

    canvas.addEventListener(
      'wheel',
      (e) => {
        if (!lastState || !lastState.analysis) return;
        if (proj.activeMode === 2 && view2DMode === '3d') {
          e.preventDefault();
          const factor = e.deltaY > 0 ? 0.92 : 1.08;
          camera.zoom = clamp(camera.zoom * factor, 0.55, 1.9);
          renderMainPlot(lastState);
        }
      },
      { passive: false }
    );

    // ==================== SLICE PICKER CANVAS INTERACTION ====================
    function applyPickerPointer(clientX, clientY) {
      if (!lastPickerGeom || !lastState) return;
      const rect = slicePickerCanvas.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;

      if (lastPickerGeom.kind === 'line') {
        const { dimIdx, padL, padR, w, minV, maxV } = lastPickerGeom;
        const t = clamp((px - padL) / Math.max(1, w - padL - padR), 0, 1);
        const val = Math.round(lerp(minV, maxV, t) * 100) / 100;
        proj.fixedValues[dimIdx] = val;
        syncOtherDimInputs();
        renderSlicePicker(lastState);
        renderMainPlot(lastState);
      } else if (lastPickerGeom.kind === 'plane') {
        const { dimX, dimY, padL, padR, padT, padB, w, h, xMin, xMax, yMin, yMax } = lastPickerGeom;
        const tx = clamp((px - padL) / Math.max(1, w - padL - padR), 0, 1);
        const ty = clamp((py - padT) / Math.max(1, h - padT - padB), 0, 1);
        const vx = Math.round(lerp(xMin, xMax, tx) * 100) / 100;
        const vy = Math.round(lerp(yMax, yMin, ty) * 100) / 100;
        proj.fixedValues[dimX] = vx;
        proj.fixedValues[dimY] = vy;
        syncOtherDimInputs();
        renderSlicePicker(lastState);
        renderMainPlot(lastState);
      }
    }

    slicePickerCanvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !lastPickerGeom) return;
      e.preventDefault();
      isDraggingPicker = true;
      applyPickerPointer(e.clientX, e.clientY);
    });

    // ==================== PROJECTION STATE & CONTROLS ====================
    function getOtherDimIndices(inDim) {
      const activeSet = proj.activeMode === 2 ? new Set([proj.axisA, proj.axisB]) : new Set([proj.axisA]);
      const others = [];
      for (let i = 0; i < inDim; i++) {
        if (!activeSet.has(i)) others.push(i);
      }
      return others;
    }

    function syncProjectionState(state) {
      const { analysis, samples, inspectedSampleIdx } = state;
      const inDim = analysis.inputDim;
      const outDim = analysis.outputDim;

      if (inDim === 1) {
        proj.activeMode = 1;
      } else {
        proj.activeMode = proj.preferredMode === 1 ? 1 : 2;
      }

      if (proj.lastInDim !== inDim) {
        const refSample = samples[inspectedSampleIdx] || samples[0];
        const nextFixed = new Array(inDim).fill(0);
        for (let i = 0; i < inDim; i++) {
          if (i < proj.fixedValues.length && Number.isFinite(proj.fixedValues[i])) {
            nextFixed[i] = proj.fixedValues[i];
          } else if (refSample && Number.isFinite(Number(refSample.x[i]))) {
            nextFixed[i] = Number(refSample.x[i]);
          }
        }
        proj.fixedValues = nextFixed;
        proj.axisA = 0;
        proj.axisB = inDim >= 2 ? 1 : 0;
        proj.lastInDim = inDim;
      }

      if (proj.lastOutDim !== outDim) {
        proj.outAxis = clamp(proj.outAxis, 0, Math.max(0, outDim - 1));
        proj.lastOutDim = outDim;
      }

      proj.axisA = clamp(proj.axisA, 0, inDim - 1);
      if (proj.activeMode === 2) {
        proj.axisB = clamp(proj.axisB, 0, inDim - 1);
        if (proj.axisB === proj.axisA) {
          proj.axisB = (proj.axisA + 1) % inDim;
        }
      }
      proj.outAxis = clamp(proj.outAxis, 0, outDim - 1);

      // Update header toggle buttons
      dimSwitchEl.querySelectorAll('.seg-btn').forEach((btn) => {
        const d = parseInt(btn.dataset.vizDim, 10);
        btn.disabled = d === 2 && inDim < 2;
        btn.classList.toggle('active', d === proj.activeMode);
      });

      const is2DPlot = proj.activeMode === 2;
      viewSwitchEl.hidden = !is2DPlot;
      resetCamBtn.hidden = !is2DPlot || view2DMode !== '3d';

      const otherDims = getOtherDimIndices(inDim);
      projectionPanelEl.hidden = otherDims.length === 0;

      const uiKey = `${inDim}|${outDim}|${proj.activeMode}|${proj.axisA}|${proj.axisB}|${proj.outAxis}|${otherDims.join(',')}`;
      if (uiKey !== proj.lastUiKey) {
        proj.lastUiKey = uiKey;
        rebuildProjectionControls(inDim, outDim, otherDims);
      } else {
        syncOtherDimInputs();
      }

      return otherDims;
    }

    function rebuildProjectionControls(inDim, outDim, otherDims) {
      axisSelectorsEl.innerHTML = '';
      otherDimsFormEl.innerHTML = '';

      // Always render 2 selectors for 1->1 ([x] -> [y]) or 3 selectors for 2->1 ([x1] [x2] -> [y])
      if (proj.activeMode === 1) {
        axisSelectorsEl.appendChild(
          makeAxisSelect(proj.axisA, inDim, 'x', (idx) => {
            proj.axisA = idx;
            if (lastState) render(lastState);
            notifySettingsChange();
          })
        );
      } else {
        axisSelectorsEl.appendChild(
          makeAxisSelect(proj.axisA, inDim, 'x', (idx) => {
            if (idx === proj.axisB) proj.axisB = proj.axisA;
            proj.axisA = idx;
            if (lastState) render(lastState);
            notifySettingsChange();
          })
        );
        axisSelectorsEl.appendChild(
          makeAxisSelect(proj.axisB, inDim, 'x', (idx) => {
            if (idx === proj.axisA) proj.axisA = proj.axisB;
            proj.axisB = idx;
            if (lastState) render(lastState);
            notifySettingsChange();
          })
        );
      }

      const arrow = document.createElement('span');
      arrow.className = 'proj-arrow';
      arrow.textContent = '→';
      axisSelectorsEl.appendChild(arrow);

      axisSelectorsEl.appendChild(
        makeAxisSelect(proj.outAxis, outDim, 'y', (idx) => {
          proj.outAxis = idx;
          if (lastState) render(lastState);
          notifySettingsChange();
        })
      );

      // Numeric inputs for remaining dimensions ("其余维度值")
      if (otherDims.length > 0) {
        for (const dimIdx of otherDims) {
          const field = document.createElement('label');
          field.className = 'proj-param-field';
          field.innerHTML = `<span>x${dimIdx + 1}=</span>`;
          const inp = document.createElement('input');
          inp.type = 'number';
          inp.step = '0.05';
          inp.dataset.sliceDim = String(dimIdx);
          inp.value = fmtNum(proj.fixedValues[dimIdx] || 0, 2);
          inp.addEventListener('input', () => {
            const v = parseFloat(inp.value);
            if (!Number.isFinite(v)) return;
            proj.fixedValues[dimIdx] = v;
            if (lastState) {
              renderSlicePicker(lastState);
              renderMainPlot(lastState);
            }
            notifySettingsChange();
          });
          field.appendChild(inp);
          otherDimsFormEl.appendChild(field);
        }
      }

      // Interactive picker canvas ("快捷取点") for 1 or 2 remaining dimensions
      if (otherDims.length === 1) {
        slicePickerWrapEl.hidden = false;
        slicePickerCanvas.style.height = '50px';
      } else if (otherDims.length === 2) {
        slicePickerWrapEl.hidden = false;
        slicePickerCanvas.style.height = '136px';
      } else {
        slicePickerWrapEl.hidden = true;
        lastPickerGeom = null;
      }
    }

    function makeAxisSelect(selectedIdx, count, prefix, onChange) {
      const wrap = document.createElement('span');
      wrap.className = 'proj-select-item';
      const sel = document.createElement('select');
      for (let i = 0; i < count; i++) {
        const opt = document.createElement('option');
        opt.value = String(i);
        opt.textContent = count === 1 ? prefix : `${prefix}${i + 1}`;
        if (i === selectedIdx) opt.selected = true;
        sel.appendChild(opt);
      }
      sel.disabled = count <= 1;
      sel.addEventListener('change', () => onChange(parseInt(sel.value, 10) || 0));
      wrap.appendChild(sel);
      return wrap;
    }

    function syncOtherDimInputs() {
      otherDimsFormEl.querySelectorAll('input[data-slice-dim]').forEach((inp) => {
        if (document.activeElement === inp) return;
        const d = parseInt(inp.dataset.sliceDim, 10);
        inp.value = fmtNum(proj.fixedValues[d] || 0, 2);
      });
    }

    function computeDimRange(samples, dimIdx, includeVal) {
      let lo = Infinity;
      let hi = -Infinity;
      for (const s of samples) {
        const v = Number(s.x[dimIdx]);
        if (Number.isFinite(v)) {
          if (v < lo) lo = v;
          if (v > hi) hi = v;
        }
      }
      if (Number.isFinite(includeVal)) {
        if (includeVal < lo) lo = includeVal;
        if (includeVal > hi) hi = includeVal;
      }
      if (!Number.isFinite(lo) || !Number.isFinite(hi)) {
        lo = -1.5;
        hi = 1.5;
      }
      const span = Math.max(1.4, hi - lo);
      return { min: lo - span * 0.25, max: hi + span * 0.25 };
    }

    function renderSlicePicker(state) {
      const { analysis, samples } = state;
      const otherDims = getOtherDimIndices(analysis.inputDim);
      if (otherDims.length !== 1 && otherDims.length !== 2) {
        lastPickerGeom = null;
        return;
      }

      const { w, h, dpr } = resizeCanvas(slicePickerCanvas);
      pickerCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      pickerCtx.clearRect(0, 0, w, h);

      if (otherDims.length === 1) {
        const dimIdx = otherDims[0];
        const curVal = proj.fixedValues[dimIdx] || 0;
        const range = computeDimRange(samples, dimIdx, curVal);
        const padL = 34;
        const padR = 16;
        const lineY = h * 0.52;

        lastPickerGeom = {
          kind: 'line',
          dimIdx,
          padL,
          padR,
          w,
          minV: range.min,
          maxV: range.max
        };

        const toPx = (v) => padL + ((v - range.min) / (range.max - range.min)) * (w - padL - padR);

        // Label on left
        pickerCtx.font = '600 11px "JetBrains Mono", monospace';
        pickerCtx.fillStyle = '#94a3b8';
        pickerCtx.textAlign = 'left';
        pickerCtx.textBaseline = 'middle';
        pickerCtx.fillText(`x${dimIdx + 1}`, 8, lineY);

        // Axis track
        pickerCtx.strokeStyle = '#334155';
        pickerCtx.lineWidth = 2;
        pickerCtx.beginPath();
        pickerCtx.moveTo(padL, lineY);
        pickerCtx.lineTo(w - padR, lineY);
        pickerCtx.stroke();

        // Ticks
        pickerCtx.font = '9.5px "JetBrains Mono", monospace';
        pickerCtx.fillStyle = '#64748b';
        pickerCtx.textAlign = 'center';
        pickerCtx.textBaseline = 'top';
        for (let i = 0; i <= 4; i++) {
          const t = i / 4;
          const vx = lerp(range.min, range.max, t);
          const px = toPx(vx);
          pickerCtx.strokeStyle = '#475569';
          pickerCtx.lineWidth = 1;
          pickerCtx.beginPath();
          pickerCtx.moveTo(px, lineY - 4);
          pickerCtx.lineTo(px, lineY + 4);
          pickerCtx.stroke();
          pickerCtx.fillText(fmtNum(vx, 1), px, lineY + 7);
        }

        // Sample projection ticks
        for (const s of samples) {
          const sv = Number(s.x[dimIdx]);
          if (!Number.isFinite(sv)) continue;
          const spx = toPx(sv);
          pickerCtx.fillStyle = 'rgba(251, 113, 133, 0.75)';
          pickerCtx.beginPath();
          pickerCtx.arc(spx, lineY, 3, 0, Math.PI * 2);
          pickerCtx.fill();
        }

        // Current draggable handle
        const hx = toPx(curVal);
        pickerCtx.fillStyle = 'rgba(56, 189, 248, 0.25)';
        pickerCtx.beginPath();
        pickerCtx.arc(hx, lineY, 10, 0, Math.PI * 2);
        pickerCtx.fill();

        pickerCtx.fillStyle = '#38bdf8';
        pickerCtx.strokeStyle = '#ffffff';
        pickerCtx.lineWidth = 1.6;
        pickerCtx.beginPath();
        pickerCtx.arc(hx, lineY, 5.5, 0, Math.PI * 2);
        pickerCtx.fill();
        pickerCtx.stroke();

        // Value bubble above handle
        pickerCtx.font = '600 10px "JetBrains Mono", monospace';
        pickerCtx.fillStyle = '#bae6fd';
        pickerCtx.textAlign = 'center';
        pickerCtx.textBaseline = 'bottom';
        pickerCtx.fillText(fmtNum(curVal, 2), clamp(hx, padL + 14, w - padR - 14), lineY - 8);
      } else if (otherDims.length === 2) {
        const dimX = otherDims[0];
        const dimY = otherDims[1];
        const curX = proj.fixedValues[dimX] || 0;
        const curY = proj.fixedValues[dimY] || 0;
        const rX = computeDimRange(samples, dimX, curX);
        const rY = computeDimRange(samples, dimY, curY);

        const padL = 34;
        const padR = 14;
        const padT = 14;
        const padB = 22;
        const plotW = w - padL - padR;
        const plotH = h - padT - padB;

        lastPickerGeom = {
          kind: 'plane',
          dimX,
          dimY,
          padL,
          padR,
          padT,
          padB,
          w,
          h,
          xMin: rX.min,
          xMax: rX.max,
          yMin: rY.min,
          yMax: rY.max
        };

        const toPx = (v) => padL + ((v - rX.min) / (rX.max - rX.min)) * plotW;
        const toPy = (v) => padT + ((rY.max - v) / (rY.max - rY.min)) * plotH;

        // Grid
        pickerCtx.strokeStyle = 'rgba(54, 71, 102, 0.35)';
        pickerCtx.lineWidth = 1;
        pickerCtx.font = '9px "JetBrains Mono", monospace';
        pickerCtx.fillStyle = '#64748b';
        for (let i = 0; i <= 4; i++) {
          const t = i / 4;
          const gx = lerp(padL, w - padR, t);
          pickerCtx.beginPath();
          pickerCtx.moveTo(gx, padT);
          pickerCtx.lineTo(gx, h - padB);
          pickerCtx.stroke();
          if (i % 2 === 0) {
            pickerCtx.textAlign = 'center';
            pickerCtx.textBaseline = 'top';
            pickerCtx.fillText(fmtNum(lerp(rX.min, rX.max, t), 1), gx, h - padB + 4);
          }

          const gy = lerp(h - padB, padT, t);
          pickerCtx.beginPath();
          pickerCtx.moveTo(padL, gy);
          pickerCtx.lineTo(w - padR, gy);
          pickerCtx.stroke();
          if (i % 2 === 0) {
            pickerCtx.textAlign = 'right';
            pickerCtx.textBaseline = 'middle';
            pickerCtx.fillText(fmtNum(lerp(rY.min, rY.max, t), 1), padL - 4, gy);
          }
        }

        // Zero axes
        pickerCtx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
        if (rX.min < 0 && rX.max > 0) {
          const zx = toPx(0);
          pickerCtx.beginPath();
          pickerCtx.moveTo(zx, padT);
          pickerCtx.lineTo(zx, h - padB);
          pickerCtx.stroke();
        }
        if (rY.min < 0 && rY.max > 0) {
          const zy = toPy(0);
          pickerCtx.beginPath();
          pickerCtx.moveTo(padL, zy);
          pickerCtx.lineTo(w - padR, zy);
          pickerCtx.stroke();
        }

        // Axis labels
        pickerCtx.fillStyle = '#94a3b8';
        pickerCtx.font = '600 10px "JetBrains Mono", monospace';
        pickerCtx.textAlign = 'right';
        pickerCtx.textBaseline = 'bottom';
        pickerCtx.fillText(`x${dimX + 1}`, w - padR - 2, h - padB - 2);
        pickerCtx.textAlign = 'left';
        pickerCtx.textBaseline = 'top';
        pickerCtx.fillText(`x${dimY + 1}`, padL + 4, padT + 2);

        // Projected samples
        for (const s of samples) {
          const sx = Number(s.x[dimX]);
          const sy = Number(s.x[dimY]);
          if (!Number.isFinite(sx) || !Number.isFinite(sy)) continue;
          pickerCtx.fillStyle = 'rgba(251, 113, 133, 0.65)';
          pickerCtx.beginPath();
          pickerCtx.arc(toPx(sx), toPy(sy), 3, 0, Math.PI * 2);
          pickerCtx.fill();
        }

        // Crosshair & draggable point
        const hx = toPx(curX);
        const hy = toPy(curY);
        pickerCtx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        pickerCtx.lineWidth = 1;
        pickerCtx.setLineDash([3, 3]);
        pickerCtx.beginPath();
        pickerCtx.moveTo(hx, padT);
        pickerCtx.lineTo(hx, h - padB);
        pickerCtx.moveTo(padL, hy);
        pickerCtx.lineTo(w - padR, hy);
        pickerCtx.stroke();
        pickerCtx.setLineDash([]);

        pickerCtx.fillStyle = '#38bdf8';
        pickerCtx.strokeStyle = '#ffffff';
        pickerCtx.lineWidth = 1.6;
        pickerCtx.beginPath();
        pickerCtx.arc(hx, hy, 5, 0, Math.PI * 2);
        pickerCtx.fill();
        pickerCtx.stroke();
      }
    }

    // ==================== SLICE EVALUATION ====================
    function eval1DSlice(analysis, xVal) {
      const vec = new Array(analysis.inputDim);
      for (let i = 0; i < analysis.inputDim; i++) {
        vec[i] = proj.fixedValues[i] || 0;
      }
      vec[proj.axisA] = xVal;
      const pred = NNLab.Engine.predictPoint(analysis, vec);
      return pred ? pred[proj.outAxis] || 0 : 0;
    }

    function eval2DSlice(analysis, x1Val, x2Val) {
      const vec = new Array(analysis.inputDim);
      for (let i = 0; i < analysis.inputDim; i++) {
        vec[i] = proj.fixedValues[i] || 0;
      }
      vec[proj.axisA] = x1Val;
      vec[proj.axisB] = x2Val;
      const pred = NNLab.Engine.predictPoint(analysis, vec);
      return pred ? pred[proj.outAxis] || 0 : 0;
    }

    function sampleSliceAlpha(sample, otherDims) {
      if (otherDims.length === 0) return 1;
      let distSq = 0;
      for (const idx of otherDims) {
        const diff = (Number(sample.x[idx]) || 0) - (proj.fixedValues[idx] || 0);
        distSq += diff * diff;
      }
      return clamp(Math.exp(-distSq * 1.4), 0.22, 1);
    }

    // ==================== 1 -> 1 CURVE PLOT ====================
    function render1DPlane(state, w, h, otherDims) {
      const { analysis, samples, inspectedSampleIdx } = state;
      const axisA = proj.axisA;
      const outIdx = proj.outAxis;
      const padL = 42;
      const padR = 16;
      const padT = 16;
      const padB = 28;

      const xRange = computeDimRange(samples, axisA);
      const xMin = xRange.min;
      const xMax = xRange.max;

      const N = 200;
      const xs = new Array(N);
      const ys = new Array(N);
      let yMin = Infinity;
      let yMax = -Infinity;

      for (let i = 0; i < N; i++) {
        const xv = lerp(xMin, xMax, i / (N - 1));
        xs[i] = xv;
        const yv = eval1DSlice(analysis, xv);
        ys[i] = yv;
        if (Number.isFinite(yv)) {
          if (yv < yMin) yMin = yv;
          if (yv > yMax) yMax = yv;
        }
      }

      for (const s of samples) {
        const dArr = s.d || s.y || [];
        const dVal = Number(dArr[outIdx]);
        if (Number.isFinite(dVal)) {
          if (dVal < yMin) yMin = dVal;
          if (dVal > yMax) yMax = dVal;
        }
      }
      if (!Number.isFinite(yMin)) {
        yMin = -1;
        yMax = 1;
      }
      const ySpan = Math.max(1.0, yMax - yMin);
      yMin -= ySpan * 0.16;
      yMax += ySpan * 0.16;

      lastBounds1D = { w, h, padL, padR, padT, padB, xMin, xMax, yMin, yMax };

      const plotW = w - padL - padR;
      const plotH = h - padT - padB;
      const toPx = (x) => padL + ((x - xMin) / (xMax - xMin)) * plotW;
      const toPy = (y) => padT + ((yMax - y) / (yMax - yMin)) * plotH;

      ctx.fillStyle = '#0b1019';
      ctx.fillRect(0, 0, w, h);

      // Grid & ticks
      ctx.strokeStyle = 'rgba(54, 71, 102, 0.35)';
      ctx.lineWidth = 1;
      const ticks = 4;
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillStyle = '#7c8fae';

      for (let i = 0; i <= ticks; i++) {
        const t = i / ticks;
        const gx = lerp(padL, w - padR, t);
        ctx.beginPath();
        ctx.moveTo(gx, padT);
        ctx.lineTo(gx, h - padB);
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(fmtNum(lerp(xMin, xMax, t), 1), gx, h - padB + 5);

        const gy = lerp(h - padB, padT, t);
        ctx.beginPath();
        ctx.moveTo(padL, gy);
        ctx.lineTo(w - padR, gy);
        ctx.stroke();
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(fmtNum(lerp(yMin, yMax, t), 1), padL - 6, gy);
      }

      // Zero axes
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

      // Minimal axis variable names
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 10.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`x${axisA + 1}`, w - padR - 2, h - padB - 4);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(analysis.outputDim > 1 ? `y${outIdx + 1}` : 'y', padL + 5, padT + 2);

      // Clip plot area
      ctx.save();
      ctx.beginPath();
      ctx.rect(padL, padT, plotW, plotH);
      ctx.clip();

      // Curve
      ctx.beginPath();
      for (let i = 0; i < N; i++) {
        const px = toPx(xs[i]);
        const py = toPy(ys[i]);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Samples
      for (let idx = 0; idx < samples.length; idx++) {
        const s = samples[idx];
        const sx = Number(s.x[axisA]);
        const dArr = s.d || s.y || [];
        const sy = Number(dArr[outIdx]);
        if (!Number.isFinite(sx) || !Number.isFinite(sy)) continue;

        const alpha = sampleSliceAlpha(s, otherDims);
        const pyHat = eval1DSlice(analysis, sx);
        const px = toPx(sx);
        const pyTarget = toPy(sy);
        const pyPred = toPy(pyHat);

        ctx.save();
        ctx.globalAlpha = alpha;

        ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(px, pyTarget);
        ctx.lineTo(px, pyPred);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(px, pyPred, 2.8, 0, Math.PI * 2);
        ctx.fill();

        const isInspected = idx === inspectedSampleIdx;
        if (isInspected) {
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.9)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(px, pyTarget, 8, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = '#fb7185';
        ctx.strokeStyle = '#0b1019';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(px, pyTarget, isInspected ? 5 : 4.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Hover readout
      if (
        hover1D &&
        hover1D.px >= padL &&
        hover1D.px <= w - padR &&
        hover1D.py >= padT &&
        hover1D.py <= h - padB
      ) {
        const hx = xMin + ((hover1D.px - padL) / plotW) * (xMax - xMin);
        const hy = eval1DSlice(analysis, hx);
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
        ctx.arc(hover1D.px, hpy, 4.2, 0, Math.PI * 2);
        ctx.fill();

        const label = `x${axisA + 1}=${fmtNum(hx, 2)}, y=${fmtNum(hy, 3)}`;
        ctx.font = '10px "JetBrains Mono", monospace';
        const tw = ctx.measureText(label).width + 10;
        const bx = clamp(hover1D.px + 8, padL + 4, w - padR - tw - 4);
        const by = clamp(hpy - 22, padT + 4, h - padB - 22);
        ctx.fillStyle = 'rgba(13, 18, 29, 0.92)';
        ctx.strokeStyle = '#364766';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(bx, by, tw, 18, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e2e8f0';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, bx + 5, by + 9);
      }

      ctx.restore();
    }

    // ==================== 2 -> 1 3D SURFACE & HEATMAP ====================
    function compute2DOutputRange(samples, gridVals, analysis, outIdx) {
      const outNode = analysis.outputNode;
      const isProb =
        outNode &&
        outNode.type === 'activation' &&
        (outNode.activation === 'sigmoid' || outNode.activation === 'softmax' || outNode.activation === 'unit_step');
      const isTanh = outNode && outNode.type === 'activation' && outNode.activation === 'tanh';

      if (isProb || isTanh) {
        let lo = isTanh ? -1 : 0;
        let hi = 1;
        for (const s of samples) {
          const dArr = s.d || s.y || [];
          const dVal = Number(dArr[outIdx]);
          if (Number.isFinite(dVal)) {
            if (dVal < lo) lo = dVal;
            if (dVal > hi) hi = dVal;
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
        const dArr = s.d || s.y || [];
        const dVal = Number(dArr[outIdx]);
        if (Number.isFinite(dVal)) {
          if (dVal < yMin) yMin = dVal;
          if (dVal > yMax) yMax = dVal;
        }
      }
      if (!Number.isFinite(yMin)) {
        yMin = -1;
        yMax = 1;
      }
      const span = Math.max(0.8, yMax - yMin);
      return { yMin: yMin - span * 0.12, yMax: yMax + span * 0.12 };
    }

    function render2DSurface3D(state, w, h, otherDims) {
      const { analysis, samples, inspectedSampleIdx } = state;
      const axisA = proj.axisA;
      const axisB = proj.axisB;
      const outIdx = proj.outAxis;

      const r1 = computeDimRange(samples, axisA);
      const r2 = computeDimRange(samples, axisB);

      const G = 20;
      const grid = new Array(G);
      const flatVals = [];
      for (let r = 0; r < G; r++) {
        const row = new Array(G);
        const x2 = lerp(r2.min, r2.max, r / (G - 1));
        for (let c = 0; c < G; c++) {
          const x1 = lerp(r1.min, r1.max, c / (G - 1));
          const y = eval2DSlice(analysis, x1, x2);
          row[c] = { x1, x2, y };
          flatVals.push(y);
        }
        grid[r] = row;
      }

      const yRange = compute2DOutputRange(samples, flatVals, analysis, outIdx);
      const normX1 = (v) => ((v - r1.min) / (r1.max - r1.min)) * 2 - 1;
      const normX2 = (v) => ((v - r2.min) / (r2.max - r2.min)) * 2 - 1;
      const normY = (v) => ((v - yRange.yMin) / Math.max(1e-6, yRange.yMax - yRange.yMin)) * 1.55 - 0.78;

      const cosY = Math.cos(camera.yaw);
      const sinY = Math.sin(camera.yaw);
      const cosP = Math.cos(camera.pitch);
      const sinP = Math.sin(camera.pitch);
      const scale = Math.min(w, h) * 0.37 * camera.zoom;
      const cx = w * 0.5;
      const cy = h * 0.53;
      const camDist = 4.6;

      function project(nx, ny, nz) {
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

      ctx.fillStyle = '#0b1019';
      ctx.fillRect(0, 0, w, h);

      // Floor grid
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

      // Primary axes
      const o = project(-1, yFloor, -1);
      const ax1 = project(1.12, yFloor, -1);
      const ax2 = project(-1, yFloor, 1.12);
      const ay = project(-1, yCeil + 0.14, -1);

      ctx.lineWidth = 1.6;
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.78)';
      ctx.beginPath();
      ctx.moveTo(o.sx, o.sy);
      ctx.lineTo(ax1.sx, ax1.sy);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(167, 139, 250, 0.78)';
      ctx.beginPath();
      ctx.moveTo(o.sx, o.sy);
      ctx.lineTo(ax2.sx, ax2.sy);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.8)';
      ctx.beginPath();
      ctx.moveTo(o.sx, o.sy);
      ctx.lineTo(ay.sx, ay.sy);
      ctx.stroke();

      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#6ee7b7';
      ctx.fillText(`x${axisA + 1}`, ax1.sx, ax1.sy + 9);
      ctx.fillStyle = '#c4b5fd';
      ctx.fillText(`x${axisB + 1}`, ax2.sx, ax2.sy + 9);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText(analysis.outputDim > 1 ? `y${outIdx + 1}` : 'y', ay.sx, ay.sy - 8);

      // Project mesh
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

      const drawables = [];
      for (let r = 0; r < G - 1; r++) {
        for (let c = 0; c < G - 1; c++) {
          const p00 = projGrid[r][c];
          const p10 = projGrid[r][c + 1];
          const p11 = projGrid[r + 1][c + 1];
          const p01 = projGrid[r + 1][c];
          const avgDepth = (p00.depth + p10.depth + p11.depth + p01.depth) * 0.25;
          const avgY = (p00.yNorm + p10.yNorm + p11.yNorm + p01.yNorm) * 0.25;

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

      for (let idx = 0; idx < samples.length; idx++) {
        const s = samples[idx];
        const x1 = Number(s.x[axisA]);
        const x2 = Number(s.x[axisB]);
        const dArr = s.d || s.y || [];
        const yTrue = Number(dArr[outIdx]);
        if (!Number.isFinite(x1) || !Number.isFinite(x2) || !Number.isFinite(yTrue)) continue;

        const yHat = eval2DSlice(analysis, x1, x2);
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
          alpha: sampleSliceAlpha(s, otherDims),
          yNorm: clamp((yTrue - yRange.yMin) / Math.max(1e-6, yRange.yMax - yRange.yMin), 0, 1),
          isInspected: idx === inspectedSampleIdx
        });
      }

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
          ctx.save();
          ctx.globalAlpha = item.alpha;
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.9)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([3, 2]);
          ctx.beginPath();
          ctx.moveTo(item.pTarget.sx, item.pTarget.sy);
          ctx.lineTo(item.pPred.sx, item.pPred.sy);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.arc(item.pPred.sx, item.pPred.sy, 2.3, 0, Math.PI * 2);
          ctx.fill();

          if (item.isInspected) {
            ctx.strokeStyle = '#34d399';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(item.pTarget.sx, item.pTarget.sy, 8, 0, Math.PI * 2);
            ctx.stroke();
          }
          const col = colorRamp(item.yNorm);
          ctx.fillStyle = rgbStr(col, 1);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(item.pTarget.sx, item.pTarget.sy, item.isInspected ? 5.2 : 4.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    function render2DHeatmap(state, w, h, otherDims) {
      const { analysis, samples, inspectedSampleIdx } = state;
      const axisA = proj.axisA;
      const axisB = proj.axisB;
      const outIdx = proj.outAxis;
      const r1 = computeDimRange(samples, axisA);
      const r2 = computeDimRange(samples, axisB);

      const padL = 38;
      const padR = 14;
      const padT = 14;
      const padB = 26;
      const plotW = w - padL - padR;
      const plotH = h - padT - padB;

      const G = 40;
      const vals = new Array(G * G);
      for (let r = 0; r < G; r++) {
        const x2 = lerp(r2.max, r2.min, r / (G - 1));
        for (let c = 0; c < G; c++) {
          const x1 = lerp(r1.min, r1.max, c / (G - 1));
          vals[r * G + c] = eval2DSlice(analysis, x1, x2);
        }
      }
      const yRange = compute2DOutputRange(samples, vals, analysis, outIdx);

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
        ctx.fillText(fmtNum(lerp(r1.min, r1.max, t), 1), px, h - padB + 5);

        const py = lerp(h - padB, padT, t);
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(fmtNum(lerp(r2.min, r2.max, t), 1), padL - 5, py);
      }

      const toPx = (x1) => padL + ((x1 - r1.min) / (r1.max - r1.min)) * plotW;
      const toPy = (x2) => padT + ((r2.max - x2) / (r2.max - r2.min)) * plotH;

      for (let idx = 0; idx < samples.length; idx++) {
        const s = samples[idx];
        const x1 = Number(s.x[axisA]);
        const x2 = Number(s.x[axisB]);
        const dArr = s.d || s.y || [];
        const yTrue = Number(dArr[outIdx]);
        if (!Number.isFinite(x1) || !Number.isFinite(x2)) continue;

        const px = toPx(x1);
        const py = toPy(x2);
        const t = clamp((yTrue - yRange.yMin) / Math.max(1e-6, yRange.yMax - yRange.yMin), 0, 1);
        const isInspected = idx === inspectedSampleIdx;

        ctx.save();
        ctx.globalAlpha = sampleSliceAlpha(s, otherDims);
        if (isInspected) {
          ctx.strokeStyle = '#34d399';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(px, py, 8.5, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = rgbStr(colorRamp(t), 1);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(px, py, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    function renderMainPlot(state) {
      const { w, h, dpr } = resizeCanvas(canvas);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const analysis = state.analysis;
      if (!analysis || !analysis.validForward) {
        ctx.fillStyle = '#0b1019';
        ctx.fillRect(0, 0, w, h);
        return;
      }

      const otherDims = getOtherDimIndices(analysis.inputDim);
      if (proj.activeMode === 1) {
        canvas.style.cursor = analysis.inputDim === 1 && analysis.outputDim === 1 ? 'crosshair' : 'default';
        render1DPlane(state, w, h, otherDims);
      } else if (view2DMode === '3d') {
        canvas.style.cursor = isDragging3D ? 'grabbing' : 'grab';
        render2DSurface3D(state, w, h, otherDims);
      } else {
        canvas.style.cursor = 'default';
        render2DHeatmap(state, w, h, otherDims);
      }
    }

    function render(state) {
      lastState = state;
      const analysis = state.analysis;
      if (!analysis || !analysis.validForward) {
        viewSwitchEl.hidden = true;
        resetCamBtn.hidden = true;
        projectionPanelEl.hidden = true;
        renderMainPlot(state);
        return;
      }

      syncProjectionState(state);
      renderMainPlot(state);
      renderSlicePicker(state);
    }

    // ==================== LOSS HISTORY CHART ====================
    function renderLossChart(history) {
      const { w, h, dpr } = resizeCanvas(lossCanvas);
      lossCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      lossCtx.fillStyle = '#0c121c';
      lossCtx.fillRect(0, 0, w, h);

      if (!history || history.length === 0) {
        lossCtx.fillStyle = '#475569';
        lossCtx.font = '11px "Inter", sans-serif';
        lossCtx.textAlign = 'center';
        lossCtx.textBaseline = 'middle';
        lossCtx.fillText('暂无训练记录', w / 2, h / 2);
        return;
      }

      let minIdx = 0;
      let minVal = Infinity;
      let maxVal = -Infinity;
      for (let i = 0; i < history.length; i++) {
        const v = history[i].loss;
        if (v < minVal) {
          minVal = v;
          minIdx = i;
        }
        if (v > maxVal) maxVal = v;
      }
      const curIdx = history.length - 1;

      const padL = 10;
      const padR = 10;
      const padT = 18;
      const padB = 18;
      const pw = Math.max(20, w - padL - padR);
      const ph = Math.max(16, h - padT - padB);
      const span = Math.max(1e-5, maxVal - minVal);

      const toX = (i) => (history.length === 1 ? padL + pw * 0.5 : padL + (i / (history.length - 1)) * pw);
      const toY = (v) => (maxVal - minVal < 1e-9 ? padT + ph * 0.5 : padT + ((maxVal - v) / span) * ph);

      // Area fill
      const grad = lossCtx.createLinearGradient(0, padT, 0, h - padB);
      grad.addColorStop(0, 'rgba(251, 113, 133, 0.32)');
      grad.addColorStop(1, 'rgba(251, 113, 133, 0.02)');

      if (history.length > 1) {
        lossCtx.beginPath();
        lossCtx.moveTo(toX(0), h - padB);
        for (let i = 0; i < history.length; i++) {
          lossCtx.lineTo(toX(i), toY(history[i].loss));
        }
        lossCtx.lineTo(toX(history.length - 1), h - padB);
        lossCtx.closePath();
        lossCtx.fillStyle = grad;
        lossCtx.fill();

        lossCtx.beginPath();
        for (let i = 0; i < history.length; i++) {
          const px = toX(i);
          const py = toY(history[i].loss);
          if (i === 0) lossCtx.moveTo(px, py);
          else lossCtx.lineTo(px, py);
        }
        lossCtx.strokeStyle = '#fb7185';
        lossCtx.lineWidth = 1.8;
        lossCtx.stroke();
      }

      // Helper to draw an annotated point
      function drawPointAndLabel(pt, px, py, color, preferAbove) {
        lossCtx.fillStyle = color;
        lossCtx.strokeStyle = '#0c121c';
        lossCtx.lineWidth = 1.6;
        lossCtx.beginPath();
        lossCtx.arc(px, py, 3.8, 0, Math.PI * 2);
        lossCtx.fill();
        lossCtx.stroke();

        const label = `${pt.epoch}轮${pt.loss.toFixed(4)}`;
        lossCtx.font = '600 10px "JetBrains Mono", monospace';
        const tw = lossCtx.measureText(label).width;

        // Place text to the left if near right edge, otherwise slightly right
        let tx = px + 6;
        if (tx + tw > w - 4) {
          tx = px - tw - 6;
        }
        tx = clamp(tx, 4, Math.max(4, w - tw - 4));

        let ty = preferAbove ? py - 9 : py + 11;
        ty = clamp(ty, 10, h - 7);

        // Subtle pill background for readability over curve
        lossCtx.fillStyle = 'rgba(12, 18, 28, 0.84)';
        lossCtx.fillRect(tx - 2, ty - 7, tw + 4, 13);

        lossCtx.fillStyle = color;
        lossCtx.textAlign = 'left';
        lossCtx.textBaseline = 'middle';
        lossCtx.fillText(label, tx, ty);
      }

      if (minIdx === curIdx) {
        const pt = history[curIdx];
        drawPointAndLabel(pt, toX(curIdx), toY(pt.loss), '#34d399', true);
      } else {
        const minPt = history[minIdx];
        const curPt = history[curIdx];
        const minX = toX(minIdx);
        const minY = toY(minPt.loss);
        const curX = toX(curIdx);
        const curY = toY(curPt.loss);

        // Put min label below (or above if too close to bottom) and current label above
        const minPreferAbove = minY > h - 22;
        const curPreferAbove = !minPreferAbove || curY > 22;
        drawPointAndLabel(minPt, minX, minY, '#34d399', minPreferAbove);
        drawPointAndLabel(curPt, curX, curY, '#fb7185', curPreferAbove);
      }
    }

    function getSettings() {
      return {
        preferredMode: proj.preferredMode,
        view2DMode,
        axisA: proj.axisA,
        axisB: proj.axisB,
        outAxis: proj.outAxis,
        fixedValues: proj.fixedValues.slice(),
        camera: {
          yaw: camera.yaw,
          pitch: camera.pitch,
          zoom: camera.zoom
        }
      };
    }

    function applySettings(settings) {
      if (!settings || typeof settings !== 'object') return;
      if (settings.preferredMode === 1 || settings.preferredMode === 2) {
        proj.preferredMode = settings.preferredMode;
      }
      if (settings.view2DMode === '2d' || settings.view2DMode === '3d') {
        view2DMode = settings.view2DMode;
        viewSwitchEl.querySelectorAll('.seg-btn').forEach((b) => {
          b.classList.toggle('active', b.dataset.vizView === view2DMode);
        });
      }
      if (Number.isInteger(settings.axisA) && settings.axisA >= 0) proj.axisA = settings.axisA;
      if (Number.isInteger(settings.axisB) && settings.axisB >= 0) proj.axisB = settings.axisB;
      if (Number.isInteger(settings.outAxis) && settings.outAxis >= 0) proj.outAxis = settings.outAxis;
      if (Array.isArray(settings.fixedValues)) {
        proj.fixedValues = settings.fixedValues.map((v) => (Number.isFinite(Number(v)) ? Number(v) : 0));
      }
      if (settings.camera && typeof settings.camera === 'object') {
        if (Number.isFinite(settings.camera.yaw)) camera.yaw = settings.camera.yaw;
        if (Number.isFinite(settings.camera.pitch)) camera.pitch = clamp(settings.camera.pitch, 0.12, 1.38);
        if (Number.isFinite(settings.camera.zoom)) camera.zoom = clamp(settings.camera.zoom, 0.55, 1.9);
      }
      proj.lastUiKey = '';
    }

    return {
      render,
      renderLossChart,
      getSettings,
      applySettings
    };
  }

  NNLab.Visualizer = {
    createVisualizer
  };
})(typeof window !== 'undefined' ? window : globalThis);
