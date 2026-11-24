(function (global) {
  'use strict';

  const NNLab = (global.NNLab = global.NNLab || {});

  const SVG_NS = 'http://www.w3.org/2000/svg';

  function svgEl(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        el.setAttribute(k, String(v));
      }
    }
    return el;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function fmt(v, digits) {
    if (v === null || v === undefined || !Number.isFinite(v)) return '—';
    const d = digits === undefined ? 2 : digits;
    if (Math.abs(v) >= 100) return v.toFixed(0);
    if (Math.abs(v) >= 10) return v.toFixed(Math.min(1, d));
    return v.toFixed(d);
  }

  function fmtSigned(v, digits) {
    if (v === null || v === undefined || !Number.isFinite(v)) return '—';
    const s = fmt(v, digits);
    return v > 0 ? '+' + s : s;
  }

  function weightStyle(w) {
    const absW = Math.abs(w);
    const width = clamp(1.15 + Math.tanh(absW * 0.65) * 3.1, 1.15, 4.3);
    const alpha = clamp(0.32 + Math.tanh(absW * 0.7) * 0.68, 0.32, 1.0);
    const color = w >= 0 ? `rgba(56, 189, 248, ${alpha.toFixed(2)})` : `rgba(251, 113, 133, ${alpha.toFixed(2)})`;
    const solid = w >= 0 ? '#38bdf8' : '#fb7185';
    return { width, color, solid };
  }

  function getNodeWidth(node) {
    if (node.type === 'dense') return 262;
    if (node.type === 'loss') return 188;
    if (node.type === 'activation') return 162;
    return 154;
  }

  function getDenseSvgHeight(inDim, outDim) {
    const rows = Math.max(inDim, outDim, 1);
    return Math.max(76, rows * 44 + 14);
  }

  function getListSvgHeight(count) {
    return Math.max(72, Math.max(count, 1) * 42 + 14);
  }

  function createGraphUI(options) {
    const viewport = options.viewport;
    const stage = options.stage;
    const edgesSvg = options.edgesSvg;
    const nodesLayer = options.nodesLayer;
    const tooltip = options.tooltip;
    const zoomReadout = options.zoomReadout;
    const callbacks = options.callbacks;

    const view = {
      x: 24,
      y: 28,
      scale: 0.92
    };

    let currentState = null;
    let showWeightLabels = true;
    let showGradLabels = true;

    // Live references for fast value-only refresh during training
    const nodeDomMap = new Map();
    const edgeDomMap = new Map();

    // Drag states
    let panState = null;
    let nodeDragState = null;
    let wireDragState = null;

    function applyTransform() {
      stage.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.scale})`;
      viewport.style.backgroundPosition = `${view.x}px ${view.y}px`;
      const gridStep = Math.max(10, 22 * view.scale);
      viewport.style.backgroundSize = `${gridStep}px ${gridStep}px`;
      if (zoomReadout) {
        zoomReadout.textContent = `${Math.round(view.scale * 100)}%`;
      }
    }

    function clientToWorld(clientX, clientY) {
      const rect = viewport.getBoundingClientRect();
      return {
        x: (clientX - rect.left - view.x) / view.scale,
        y: (clientY - rect.top - view.y) / view.scale
      };
    }

    function showTooltip(clientX, clientY, html) {
      const rect = viewport.getBoundingClientRect();
      tooltip.innerHTML = html;
      tooltip.hidden = false;
      const left = clamp(clientX - rect.left + 14, 8, Math.max(8, rect.width - 220));
      const top = clamp(clientY - rect.top - 12, 8, Math.max(8, rect.height - 80));
      tooltip.style.left = `${left}px`;
      tooltip.style.top = `${top}px`;
    }

    function hideTooltip() {
      tooltip.hidden = true;
    }

    // ==================== VIEWPORT PAN & ZOOM ====================
    viewport.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const targetEl = e.target instanceof Element ? e.target : null;
      if (targetEl && targetEl.closest('.nn-node, .edge-group, .nn-port, .canvas-legend')) {
        return;
      }
      e.preventDefault();
      panState = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        originX: view.x,
        originY: view.y
      };
      viewport.classList.add('is-panning');
      try {
        viewport.setPointerCapture(e.pointerId);
      } catch (_) {
        // fallback handled by window pointermove/pointerup
      }
    });

    function handlePointerMove(e) {
      if (panState) {
        view.x = panState.originX + (e.clientX - panState.startX);
        view.y = panState.originY + (e.clientY - panState.startY);
        applyTransform();
      } else if (nodeDragState) {
        const dx = (e.clientX - nodeDragState.startX) / view.scale;
        const dy = (e.clientY - nodeDragState.startY) / view.scale;
        nodeDragState.node.x = Math.round(nodeDragState.originX + dx);
        nodeDragState.node.y = Math.round(nodeDragState.originY + dy);
        nodeDragState.el.style.left = `${nodeDragState.node.x}px`;
        nodeDragState.el.style.top = `${nodeDragState.node.y}px`;
        updateAllEdgePaths();
      } else if (wireDragState) {
        const pt = clientToWorld(e.clientX, e.clientY);
        updatePreviewWire(pt.x, pt.y);
      }
    }

    function finishPointerOps(e) {
      if (panState) {
        try {
          if (viewport.hasPointerCapture(panState.pointerId)) {
            viewport.releasePointerCapture(panState.pointerId);
          }
        } catch (_) {
          // ignore
        }
        panState = null;
        viewport.classList.remove('is-panning');
      }
      if (nodeDragState) {
        nodeDragState.el.classList.remove('is-dragging');
        nodeDragState = null;
      }
      if (wireDragState) {
        // Check if released over a compatible port
        const hitEl = document.elementFromPoint(e.clientX, e.clientY);
        const portEl = hitEl ? hitEl.closest('.nn-port') : null;
        if (portEl) {
          const targetNodeId = portEl.dataset.nodeId;
          const targetDir = portEl.dataset.portDir;
          if (targetNodeId && targetNodeId !== wireDragState.nodeId && targetDir !== wireDragState.dir) {
            const fromId = wireDragState.dir === 'out' ? wireDragState.nodeId : targetNodeId;
            const toId = wireDragState.dir === 'out' ? targetNodeId : wireDragState.nodeId;
            callbacks.onConnect(fromId, toId);
          }
        }
        clearPreviewWire();
        wireDragState = null;
        nodesLayer.querySelectorAll('.nn-port.is-compatible').forEach((p) => p.classList.remove('is-compatible'));
      }
    }

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', finishPointerOps);
    window.addEventListener('pointercancel', finishPointerOps);

    viewport.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const rect = viewport.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        const oldScale = view.scale;
        const factor = e.deltaY > 0 ? 0.91 : 1.09;
        const newScale = clamp(oldScale * factor, 0.35, 1.85);
        view.x = mx - ((mx - view.x) / oldScale) * newScale;
        view.y = my - ((my - view.y) / oldScale) * newScale;
        view.scale = newScale;
        applyTransform();
      },
      { passive: false }
    );

    // Drag-and-drop from Palette
    viewport.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      viewport.classList.add('is-drop-over');
    });

    viewport.addEventListener('dragleave', () => {
      viewport.classList.remove('is-drop-over');
    });

    viewport.addEventListener('drop', (e) => {
      e.preventDefault();
      viewport.classList.remove('is-drop-over');
      const raw =
        e.dataTransfer.getData('application/x-nnlab-module') ||
        e.dataTransfer.getData('text/plain');
      if (!raw) return;
      try {
        const spec = JSON.parse(raw);
        if (!spec || !spec.type) return;
        const worldPt = clientToWorld(e.clientX, e.clientY);
        callbacks.onDropNewNode(spec, Math.round(worldPt.x - 85), Math.round(worldPt.y - 50));
      } catch (_) {
        // ignore invalid payload
      }
    });

    // ==================== PORT POSITIONS & WIRES ====================
    function getPortWorldPos(nodeId, dir) {
      const rec = nodeDomMap.get(nodeId);
      if (!rec) return null;
      const el = rec.el;
      const w = el.offsetWidth || getNodeWidth(rec.node);
      const h = el.offsetHeight || 120;
      return {
        x: rec.node.x + (dir === 'out' ? w : 0),
        y: rec.node.y + h * 0.5
      };
    }

    function bezierPath(p1, p2) {
      const dx = Math.abs(p2.x - p1.x);
      const offset = Math.max(42, Math.min(180, dx * 0.45));
      return `M ${p1.x} ${p1.y} C ${p1.x + offset} ${p1.y}, ${p2.x - offset} ${p2.y}, ${p2.x} ${p2.y}`;
    }

    let previewPathEl = null;

    function startWireDrag(e, nodeId, dir) {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      const startPt = getPortWorldPos(nodeId, dir);
      if (!startPt) return;
      wireDragState = { nodeId, dir, startPt };
      previewPathEl = svgEl('path', { class: 'edge-preview' });
      edgesSvg.appendChild(previewPathEl);
      updatePreviewWire(startPt.x, startPt.y);

      // Highlight compatible ports
      const opposite = dir === 'out' ? 'in' : 'out';
      nodesLayer.querySelectorAll(`.nn-port[data-port-dir="${opposite}"]`).forEach((p) => {
        if (p.dataset.nodeId !== nodeId) {
          p.classList.add('is-compatible');
        }
      });
    }

    function updatePreviewWire(wx, wy) {
      if (!previewPathEl || !wireDragState) return;
      const p1 = wireDragState.dir === 'out' ? wireDragState.startPt : { x: wx, y: wy };
      const p2 = wireDragState.dir === 'out' ? { x: wx, y: wy } : wireDragState.startPt;
      previewPathEl.setAttribute('d', bezierPath(p1, p2));
    }

    function clearPreviewWire() {
      if (previewPathEl && previewPathEl.parentNode) {
        previewPathEl.parentNode.removeChild(previewPathEl);
      }
      previewPathEl = null;
    }

    function getEdgeDimLabel(fromNode) {
      if (!fromNode) return '';
      if (fromNode.type === 'dense') return `${fromNode.outDim}D`;
      return `${fromNode.dim || 1}D`;
    }

    function renderEdges() {
      edgesSvg.innerHTML = '';
      edgeDomMap.clear();
      if (!currentState) return;
      const { graph, analysis, pipelineStage } = currentState;

      const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));

      for (const edge of graph.edges) {
        const p1 = getPortWorldPos(edge.from, 'out');
        const p2 = getPortWorldPos(edge.to, 'in');
        if (!p1 || !p2) continue;

        const g = svgEl('g', { class: 'edge-group', 'data-edge-id': edge.id });
        const d = bezierPath(p1, p2);

        const hit = svgEl('path', { class: 'edge-hit', d });
        const path = svgEl('path', { class: 'edge-path', d });
        const isActive = analysis && analysis.activeEdgeIds.has(edge.id);
        if (isActive) {
          path.classList.add('is-active-chain');
          if (pipelineStage === 'forwarded') path.classList.add('is-forward-pulse');
          else if (pipelineStage === 'backwarded') path.classList.add('is-backward-pulse');
        }

        const mx = (p1.x + p2.x) * 0.5;
        const my = (p1.y + p2.y) * 0.5;
        const badge = svgEl('g', { class: 'edge-dim-badge', transform: `translate(${mx}, ${my})` });
        const rect = svgEl('rect', { x: -16, y: -9, width: 32, height: 18, rx: 9 });
        const text = svgEl('text', { x: 0, y: 0 });
        text.textContent = getEdgeDimLabel(nodeMap.get(edge.from));
        badge.appendChild(rect);
        badge.appendChild(text);

        const title = svgEl('title');
        title.textContent = '点击断开连接';
        g.appendChild(title);
        g.appendChild(hit);
        g.appendChild(path);
        g.appendChild(badge);

        g.addEventListener('click', (e) => {
          e.stopPropagation();
          callbacks.onDisconnect(edge.id);
        });

        edgesSvg.appendChild(g);
        edgeDomMap.set(edge.id, { edge, g, hit, path, badge, text });
      }
    }

    function updateAllEdgePaths() {
      if (!currentState) return;
      for (const rec of edgeDomMap.values()) {
        const p1 = getPortWorldPos(rec.edge.from, 'out');
        const p2 = getPortWorldPos(rec.edge.to, 'in');
        if (!p1 || !p2) continue;
        const d = bezierPath(p1, p2);
        rec.hit.setAttribute('d', d);
        rec.path.setAttribute('d', d);
        const mx = (p1.x + p2.x) * 0.5;
        const my = (p1.y + p2.y) * 0.5;
        rec.badge.setAttribute('transform', `translate(${mx}, ${my})`);
      }
    }

    // ==================== INTERNAL MODULE SVG BUILDERS ====================
    function buildInputSvg(node) {
      const dim = node.dim || 1;
      const w = 132;
      const h = getListSvgHeight(dim);
      const svg = svgEl('svg', { class: 'nn-internal-svg', viewBox: `0 0 ${w} ${h}`, height: h });

      const refs = { neurons: [] };
      const stepY = h / (dim + 1);

      for (let i = 0; i < dim; i++) {
        const cy = stepY * (i + 1);
        const label = svgEl('text', {
          x: 18,
          y: cy,
          class: 'neuron-sub-text',
          'dominant-baseline': 'central'
        });
        label.textContent = `x${i + 1}`;
        svg.appendChild(label);

        const circle = svgEl('circle', {
          cx: 66,
          cy,
          r: 16,
          class: 'neuron-circle',
          stroke: '#34d399'
        });
        svg.appendChild(circle);

        const valText = svgEl('text', { x: 66, y: cy, class: 'neuron-val-text' });
        valText.textContent = '0.00';
        svg.appendChild(valText);

        const gradText = svgEl('text', { x: 108, y: cy + 3, class: 'neuron-grad-text' });
        gradText.textContent = '';
        svg.appendChild(gradText);

        refs.neurons.push({ valText, gradText });
      }

      return { svg, refs };
    }

    function buildDenseSvg(node) {
      const inDim = node.inDim || 1;
      const outDim = node.outDim || 1;
      const w = 240;
      const h = getDenseSvgHeight(inDim, outDim);
      const svg = svgEl('svg', { class: 'nn-internal-svg', viewBox: `0 0 ${w} ${h}`, height: h });

      const xLeft = 24;
      const xRight = 196;
      const inYs = [];
      const outYs = [];
      for (let i = 0; i < inDim; i++) {
        inYs.push((h / (inDim + 1)) * (i + 1));
      }
      for (let j = 0; j < outDim; j++) {
        outYs.push((h / (outDim + 1)) * (j + 1));
      }

      const edgesLayer = svgEl('g');
      const labelsLayer = svgEl('g');
      const nodesLayerSvg = svgEl('g');
      svg.appendChild(edgesLayer);
      svg.appendChild(labelsLayer);
      svg.appendChild(nodesLayerSvg);

      const refs = {
        weights: [], // [j][i]
        inNeurons: [],
        outNeurons: []
      };

      const totalEdges = inDim * outDim;
      const allowInlineLabels = showWeightLabels && totalEdges <= 24;

      for (let j = 0; j < outDim; j++) {
        const rowRefs = [];
        for (let i = 0; i < inDim; i++) {
          const y1 = inYs[i];
          const y2 = outYs[j];
          const val = node.weights && node.weights[j] ? node.weights[j][i] : 0;
          const st = weightStyle(val);

          const eg = svgEl('g', { class: 'weight-edge-group' });
          const hitLine = svgEl('line', {
            x1: xLeft + 14,
            y1,
            x2: xRight - 14,
            y2,
            stroke: 'transparent',
            'stroke-width': 11
          });
          const line = svgEl('line', {
            x1: xLeft + 14,
            y1,
            x2: xRight - 14,
            y2,
            class: 'weight-line',
            stroke: st.color,
            'stroke-width': st.width.toFixed(2),
            'stroke-linecap': 'round'
          });
          eg.appendChild(hitLine);
          eg.appendChild(line);
          edgesLayer.appendChild(eg);

          // Staggered label placement along segment to minimize overlap on crossing edges
          let pillRect = null;
          let pillText = null;
          if (allowInlineLabels) {
            let t = 0.5;
            if (inDim > 1 && outDim > 1) {
              const fracI = i / (inDim - 1);
              const fracJ = j / (outDim - 1);
              // Spread horizontally by input index and slightly offset by output index
              t = clamp(0.24 + fracI * 0.36 + fracJ * 0.16, 0.22, 0.78);
            } else if (outDim > 1) {
              t = 0.48 + ((j % 2 === 0 ? -1 : 1) * 0.08);
            } else if (inDim > 1) {
              t = 0.48 + ((i % 2 === 0 ? -1 : 1) * 0.08);
            }

            const lx = xLeft + 14 + (xRight - xLeft - 28) * t;
            const ly = y1 + (y2 - y1) * t;

            const lg = svgEl('g', {
              class: 'weight-edge-group',
              transform: `translate(${lx.toFixed(1)}, ${ly.toFixed(1)})`
            });
            pillRect = svgEl('rect', {
              x: -18,
              y: -7.5,
              width: 36,
              height: 15,
              rx: 4,
              class: 'weight-label-pill',
              stroke: st.solid
            });
            pillText = svgEl('text', {
              x: 0,
              y: 0.2,
              class: 'weight-label-text',
              fill: val >= 0 ? '#bae6fd' : '#fecdd3'
            });
            pillText.textContent = fmtSigned(val, 2);
            lg.appendChild(pillRect);
            lg.appendChild(pillText);
            labelsLayer.appendChild(lg);

            bindWeightHover(lg, node, j, i);
          }

          bindWeightHover(eg, node, j, i);
          rowRefs.push({ line, pillRect, pillText });
        }
        refs.weights.push(rowRefs);
      }

      // Input neurons (left)
      for (let i = 0; i < inDim; i++) {
        const cy = inYs[i];
        const c = svgEl('circle', {
          cx: xLeft,
          cy,
          r: 13.5,
          class: 'neuron-circle',
          stroke: '#475569'
        });
        const t = svgEl('text', { x: xLeft, y: cy, class: 'neuron-val-text' });
        t.textContent = '·';
        nodesLayerSvg.appendChild(c);
        nodesLayerSvg.appendChild(t);
        refs.inNeurons.push({ circle: c, valText: t });
      }

      // Output neurons (right) + bias & gradient
      for (let j = 0; j < outDim; j++) {
        const cy = outYs[j];
        const c = svgEl('circle', {
          cx: xRight,
          cy,
          r: 14.5,
          class: 'neuron-circle',
          stroke: '#38bdf8'
        });
        const t = svgEl('text', { x: xRight, y: cy, class: 'neuron-val-text' });
        t.textContent = '·';

        const bText = svgEl('text', { x: xRight + 26, y: cy - 3, class: 'neuron-sub-text' });
        bText.textContent = `b${fmtSigned(node.biases[j], 1)}`;

        const gText = svgEl('text', { x: xRight + 26, y: cy + 8, class: 'neuron-grad-text' });
        gText.textContent = '';

        nodesLayerSvg.appendChild(c);
        nodesLayerSvg.appendChild(t);
        nodesLayerSvg.appendChild(bText);
        nodesLayerSvg.appendChild(gText);
        refs.outNeurons.push({ circle: c, valText: t, biasText: bText, gradText: gText });
      }

      return { svg, refs };
    }

    function bindWeightHover(el, node, j, i) {
      el.addEventListener('pointerenter', (e) => {
        const w = node.weights && node.weights[j] ? node.weights[j][i] : 0;
        const gw = node.gradW && node.gradW[j] ? node.gradW[j][i] : null;
        const dw = node.deltaW && node.deltaW[j] ? node.deltaW[j][i] : null;
        let html = `<div><strong>w[${j + 1},${i + 1}]</strong> = <span style="color:${w >= 0 ? '#7dd3fc' : '#fda4af'}">${fmtSigned(w, 4)}</span></div>`;
        if (gw !== null) {
          html += `<div>∂L/∂w = <span style="color:#fbbf24">${fmtSigned(gw, 4)}</span></div>`;
        }
        if (dw !== null) {
          html += `<div>上次 Δw = <span style="color:#6ee7b7">${fmtSigned(dw, 4)}</span></div>`;
        }
        html += `<div style="color:#64748b;margin-top:2px;font-size:10px">点击模块可在右侧直接修改权重</div>`;
        showTooltip(e.clientX, e.clientY, html);
      });
      el.addEventListener('pointermove', (e) => {
        if (!tooltip.hidden) {
          const rect = viewport.getBoundingClientRect();
          tooltip.style.left = `${clamp(e.clientX - rect.left + 14, 8, Math.max(8, rect.width - 220))}px`;
          tooltip.style.top = `${clamp(e.clientY - rect.top - 12, 8, Math.max(8, rect.height - 80))}px`;
        }
      });
      el.addEventListener('pointerleave', hideTooltip);
    }

    function buildActivationSvg(node) {
      const dim = node.dim || 1;
      const act = node.activation || 'linear';
      const w = 140;
      const h = getListSvgHeight(dim);
      const svg = svgEl('svg', { class: 'nn-internal-svg', viewBox: `0 0 ${w} ${h}`, height: h });

      const refs = { neurons: [], probBars: [] };
      const stepY = h / (dim + 1);

      if (act === 'softmax') {
        // Draw a coupled Softmax normalization box connecting all channels
        const boxY = Math.max(8, stepY - 14);
        const boxH = Math.max(36, h - boxY * 2);
        svg.appendChild(
          svgEl('rect', {
            x: 10,
            y: boxY,
            width: 44,
            height: boxH,
            rx: 7,
            fill: 'rgba(167, 139, 250, 0.12)',
            stroke: 'rgba(167, 139, 250, 0.55)',
            'stroke-width': 1.2
          })
        );
        const sym = svgEl('text', {
          x: 32,
          y: h * 0.5 - 5,
          fill: '#c4b5fd',
          'font-size': '9.5',
          'font-family': 'JetBrains Mono, monospace',
          'text-anchor': 'middle'
        });
        sym.textContent = 'eᶻ / Σ';
        svg.appendChild(sym);

        const sub = svgEl('text', {
          x: 32,
          y: h * 0.5 + 9,
          fill: '#94a3b8',
          'font-size': '8.5',
          'font-family': 'JetBrains Mono, monospace',
          'text-anchor': 'middle'
        });
        sub.textContent = 'Σp=1';
        svg.appendChild(sub);
      }

      for (let k = 0; k < dim; k++) {
        const cy = stepY * (k + 1);

        if (act !== 'softmax') {
          // Mini transfer curve icon per channel
          svg.appendChild(
            svgEl('rect', {
              x: 10,
              y: cy - 11,
              width: 28,
              height: 22,
              rx: 4,
              fill: 'rgba(167, 139, 250, 0.1)',
              stroke: 'rgba(167, 139, 250, 0.45)',
              'stroke-width': 1
            })
          );
          const curvePath =
            act === 'sigmoid'
              ? `M 14 ${cy + 7} C 21 ${cy + 7}, 27 ${cy - 7}, 34 ${cy - 7}`
              : `M 14 ${cy + 7} L 34 ${cy - 7}`;
          svg.appendChild(
            svgEl('path', {
              d: curvePath,
              fill: 'none',
              stroke: '#c4b5fd',
              'stroke-width': 1.6,
              'stroke-linecap': 'round'
            })
          );
        }

        // Connector line
        svg.appendChild(
          svgEl('line', {
            x1: act === 'softmax' ? 54 : 38,
            y1: cy,
            x2: 67,
            y2: cy,
            stroke: 'rgba(167, 139, 250, 0.55)',
            'stroke-width': 1.4
          })
        );

        const circle = svgEl('circle', {
          cx: 82,
          cy,
          r: 15,
          class: 'neuron-circle',
          stroke: '#a78bfa'
        });
        svg.appendChild(circle);

        const valText = svgEl('text', { x: 82, y: cy, class: 'neuron-val-text' });
        valText.textContent = '·';
        svg.appendChild(valText);

        const gradText = svgEl('text', { x: 118, y: cy + 3, class: 'neuron-grad-text' });
        gradText.textContent = '';
        svg.appendChild(gradText);

        refs.neurons.push({ circle, valText, gradText });
      }

      return { svg, refs };
    }

    function buildLossBody(node) {
      const wrap = document.createElement('div');
      wrap.style.display = 'flex';
      wrap.style.flexDirection = 'column';
      wrap.style.gap = '6px';

      const mainBox = document.createElement('div');
      mainBox.style.cssText =
        'background:#0c121e;border:1px solid rgba(251,113,133,0.35);border-radius:8px;padding:7px 9px;text-align:center;';

      const lossLabel = document.createElement('div');
      lossLabel.style.cssText = 'font-size:10px;color:#94a3b8;margin-bottom:2px;';
      lossLabel.textContent = '批量平均损失 L';

      const lossVal = document.createElement('div');
      lossVal.style.cssText =
        'font-family:var(--font-mono);font-size:16px;font-weight:700;color:#fb7185;';
      lossVal.textContent = '—';

      mainBox.appendChild(lossLabel);
      mainBox.appendChild(lossVal);

      const sampleInfo = document.createElement('div');
      sampleInfo.style.cssText =
        'font-family:var(--font-mono);font-size:10.5px;color:#cbd5e1;display:flex;flex-direction:column;gap:2px;';

      const warnBox = document.createElement('div');
      warnBox.style.cssText =
        'font-size:10px;color:#fde68a;background:rgba(251,191,36,0.1);border:1px solid rgba(251,191,36,0.3);border-radius:5px;padding:4px 6px;display:none;';

      wrap.appendChild(mainBox);
      wrap.appendChild(sampleInfo);
      wrap.appendChild(warnBox);

      return { el: wrap, refs: { lossVal, sampleInfo, warnBox } };
    }

    // ==================== NODE DOM CONSTRUCTION ====================
    function createNodeElement(node, state) {
      const { analysis, selectedNodeId } = state;
      const isActive = analysis && analysis.activeNodeIds.has(node.id);

      const el = document.createElement('div');
      el.className = 'nn-node';
      el.dataset.nodeId = node.id;
      el.dataset.type = node.type;
      el.style.left = `${node.x}px`;
      el.style.top = `${node.y}px`;
      el.style.width = `${getNodeWidth(node)}px`;

      if (node.id === selectedNodeId) el.classList.add('is-selected');
      if (!isActive) el.classList.add('is-inactive');

      // Header
      const header = document.createElement('div');
      header.className = 'nn-node-header';

      const titleGroup = document.createElement('div');
      titleGroup.className = 'nn-node-title-group';

      const titleSpan = document.createElement('span');
      titleSpan.className = 'nn-node-title';
      const shapeSpan = document.createElement('span');
      shapeSpan.className = 'nn-node-shape';

      if (node.type === 'input') {
        titleSpan.textContent = '输入层';
        shapeSpan.textContent = `${node.dim}D`;
      } else if (node.type === 'dense') {
        titleSpan.textContent = '全连接';
        shapeSpan.textContent = `${node.inDim}→${node.outDim}`;
      } else if (node.type === 'activation') {
        titleSpan.textContent = '激活';
        shapeSpan.textContent = `${node.dim || 1}D`;
      } else if (node.type === 'loss') {
        titleSpan.textContent = '损失';
        shapeSpan.textContent = `${node.dim || 1}D`;
      }

      titleGroup.appendChild(titleSpan);
      titleGroup.appendChild(shapeSpan);
      header.appendChild(titleGroup);

      // Header inline controls
      const actions = document.createElement('div');
      actions.className = 'nn-node-actions';

      if (node.type === 'input' || node.type === 'dense') {
        const stepper = document.createElement('div');
        stepper.className = 'node-dim-stepper';
        const btnDec = document.createElement('button');
        btnDec.type = 'button';
        btnDec.textContent = '−';
        btnDec.title = '减少神经元数量';
        const dimVal = document.createElement('span');
        dimVal.textContent = node.type === 'input' ? node.dim : node.outDim;
        const btnInc = document.createElement('button');
        btnInc.type = 'button';
        btnInc.textContent = '+';
        btnInc.title = '增加神经元数量';

        btnDec.addEventListener('pointerdown', (e) => e.stopPropagation());
        btnInc.addEventListener('pointerdown', (e) => e.stopPropagation());
        btnDec.addEventListener('click', (e) => {
          e.stopPropagation();
          callbacks.onChangeNodeDim(node.id, -1);
        });
        btnInc.addEventListener('click', (e) => {
          e.stopPropagation();
          callbacks.onChangeNodeDim(node.id, 1);
        });

        stepper.appendChild(btnDec);
        stepper.appendChild(dimVal);
        stepper.appendChild(btnInc);
        actions.appendChild(stepper);
      } else if (node.type === 'activation') {
        const sel = document.createElement('select');
        sel.className = 'node-inline-select';
        [
          ['linear', 'Linear'],
          ['sigmoid', 'Sigmoid'],
          ['softmax', 'Softmax']
        ].forEach(([val, lbl]) => {
          const opt = document.createElement('option');
          opt.value = val;
          opt.textContent = lbl;
          if ((node.activation || 'linear') === val) opt.selected = true;
          sel.appendChild(opt);
        });
        sel.addEventListener('pointerdown', (e) => e.stopPropagation());
        sel.addEventListener('change', (e) => {
          e.stopPropagation();
          callbacks.onChangeNodeOption(node.id, 'activation', sel.value);
        });
        actions.appendChild(sel);
      } else if (node.type === 'loss') {
        const sel = document.createElement('select');
        sel.className = 'node-inline-select';
        [
          ['half_sse', '½平方和'],
          ['cross_entropy', '交叉熵']
        ].forEach(([val, lbl]) => {
          const opt = document.createElement('option');
          opt.value = val;
          opt.textContent = lbl;
          if ((node.lossType || 'half_sse') === val) opt.selected = true;
          sel.appendChild(opt);
        });
        sel.addEventListener('pointerdown', (e) => e.stopPropagation());
        sel.addEventListener('change', (e) => {
          e.stopPropagation();
          callbacks.onChangeNodeOption(node.id, 'lossType', sel.value);
        });
        actions.appendChild(sel);
      }

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn-node-del';
      delBtn.title = '删除此模块';
      delBtn.textContent = '×';
      delBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        callbacks.onDeleteNode(node.id);
      });
      actions.appendChild(delBtn);
      header.appendChild(actions);

      // Drag node from anywhere on the card (except interactive controls & ports)
      el.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        const targetEl = e.target instanceof Element ? e.target : null;
        if (targetEl && targetEl.closest('button, select, input, .nn-port')) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        callbacks.onSelectNode(node.id);
        el.classList.add('is-dragging');
        nodeDragState = {
          node,
          el,
          startX: e.clientX,
          startY: e.clientY,
          originX: node.x,
          originY: node.y
        };
      });

      el.appendChild(header);

      // Body
      const body = document.createElement('div');
      body.className = 'nn-node-body';
      let refs = null;

      if (node.type === 'input') {
        const built = buildInputSvg(node);
        body.appendChild(built.svg);
        refs = built.refs;
      } else if (node.type === 'dense') {
        const built = buildDenseSvg(node);
        body.appendChild(built.svg);
        refs = built.refs;
      } else if (node.type === 'activation') {
        const built = buildActivationSvg(node);
        body.appendChild(built.svg);
        refs = built.refs;
      } else if (node.type === 'loss') {
        const built = buildLossBody(node);
        body.appendChild(built.el);
        refs = built.refs;
      }

      el.appendChild(body);

      // Footer formula / param count
      const footer = document.createElement('div');
      footer.className = 'nn-node-footer';
      if (node.type === 'input') {
        footer.innerHTML = `<span>输入向量 x</span><span>dim=${node.dim}</span>`;
      } else if (node.type === 'dense') {
        const params = node.inDim * node.outDim + node.outDim;
        footer.innerHTML = `<span>z = Wx + b</span><span>${params} 参数</span>`;
      } else if (node.type === 'activation') {
        const map = { linear: 'a = z', sigmoid: 'a = σ(z)', softmax: 'a = softmax(z)' };
        footer.innerHTML = `<span>${map[node.activation] || 'a = f(z)'}</span><span>逐元素/分布</span>`;
      } else if (node.type === 'loss') {
        const formula = node.lossType === 'cross_entropy' ? 'CE(ŷ, y)' : '½Σ(ŷ−y)²';
        footer.innerHTML = `<span>${formula}</span><span>标量输出</span>`;
      }
      el.appendChild(footer);

      // Ports
      if (node.type !== 'input') {
        const portIn = document.createElement('div');
        portIn.className = 'nn-port nn-port-in';
        portIn.dataset.nodeId = node.id;
        portIn.dataset.portDir = 'in';
        portIn.title = '输入端口（拖出连线）';
        portIn.addEventListener('pointerdown', (e) => startWireDrag(e, node.id, 'in'));
        el.appendChild(portIn);
      }

      if (node.type !== 'loss') {
        const portOut = document.createElement('div');
        portOut.className = 'nn-port nn-port-out';
        portOut.dataset.nodeId = node.id;
        portOut.dataset.portDir = 'out';
        portOut.title = '输出端口（拖到下一模块输入端口）';
        portOut.addEventListener('pointerdown', (e) => startWireDrag(e, node.id, 'out'));
        el.appendChild(portOut);
      }

      return { el, node, refs };
    }

    // ==================== PUBLIC RENDER API ====================
    function rebuild(state) {
      currentState = state;
      nodesLayer.innerHTML = '';
      nodeDomMap.clear();
      hideTooltip();

      for (const node of state.graph.nodes) {
        const rec = createNodeElement(node, state);
        nodesLayer.appendChild(rec.el);
        nodeDomMap.set(node.id, rec);
      }

      renderEdges();
      refreshValues(state);
    }

    /**
     * Fast in-place update of live weights, neuron activations, biases, gradients, and wire pulses.
     */
    function refreshValues(state) {
      currentState = state;
      const { analysis, samples, inspectedSampleIdx, pipelineStage, selectedNodeId } = state;
      const sampleIdx = clamp(inspectedSampleIdx || 0, 0, Math.max(0, samples.length - 1));

      // Update edge pulse styles
      for (const rec of edgeDomMap.values()) {
        const isActive = analysis && analysis.activeEdgeIds.has(rec.edge.id);
        rec.path.classList.toggle('is-active-chain', Boolean(isActive));
        rec.path.classList.toggle('is-forward-pulse', Boolean(isActive && pipelineStage === 'forwarded'));
        rec.path.classList.toggle('is-backward-pulse', Boolean(isActive && pipelineStage === 'backwarded'));
      }

      // Update node internal live values
      for (const rec of nodeDomMap.values()) {
        const { node, el, refs } = rec;
        el.classList.toggle('is-selected', node.id === selectedNodeId);
        const rt = node.runtime;

        if (node.type === 'input') {
          const vals = rt && rt.outputs ? rt.outputs[sampleIdx] : samples[sampleIdx] ? samples[sampleIdx].x : null;
          const grads = showGradLabels && rt && rt.gradIn ? rt.gradIn[sampleIdx] : null;
          for (let i = 0; i < refs.neurons.length; i++) {
            refs.neurons[i].valText.textContent = vals ? fmt(vals[i], 2) : '0.00';
            refs.neurons[i].gradText.textContent = grads ? `∇${fmt(grads[i], 2)}` : '';
          }
        } else if (node.type === 'dense') {
          const inVals = rt && rt.inputs ? rt.inputs[sampleIdx] : null;
          const outVals = rt && rt.outputs ? rt.outputs[sampleIdx] : null;
          const outGrads = showGradLabels && rt && rt.gradOut ? rt.gradOut[sampleIdx] : null;

          // Update every weight line and inline pill
          for (let j = 0; j < node.outDim; j++) {
            for (let i = 0; i < node.inDim; i++) {
              const w = node.weights[j][i];
              const st = weightStyle(w);
              const wRef = refs.weights[j] && refs.weights[j][i];
              if (!wRef) continue;
              wRef.line.setAttribute('stroke', st.color);
              wRef.line.setAttribute('stroke-width', st.width.toFixed(2));
              if (wRef.pillRect && wRef.pillText) {
                wRef.pillRect.setAttribute('stroke', st.solid);
                wRef.pillText.setAttribute('fill', w >= 0 ? '#bae6fd' : '#fecdd3');
                wRef.pillText.textContent = fmtSigned(w, 2);
              }
            }
          }

          for (let i = 0; i < refs.inNeurons.length; i++) {
            refs.inNeurons[i].valText.textContent = inVals ? fmt(inVals[i], 2) : '·';
          }
          for (let j = 0; j < refs.outNeurons.length; j++) {
            refs.outNeurons[j].valText.textContent = outVals ? fmt(outVals[j], 2) : '·';
            refs.outNeurons[j].biasText.textContent = `b${fmtSigned(node.biases[j], 1)}`;
            if (showGradLabels && node.gradB) {
              refs.outNeurons[j].gradText.textContent = `∇b${fmt(node.gradB[j], 2)}`;
            } else if (outGrads) {
              refs.outNeurons[j].gradText.textContent = `δ${fmt(outGrads[j], 2)}`;
            } else {
              refs.outNeurons[j].gradText.textContent = '';
            }
          }
        } else if (node.type === 'activation') {
          const outVals = rt && rt.outputs ? rt.outputs[sampleIdx] : null;
          const inGrads = showGradLabels && rt && rt.gradIn ? rt.gradIn[sampleIdx] : null;
          for (let k = 0; k < refs.neurons.length; k++) {
            refs.neurons[k].valText.textContent = outVals ? fmt(outVals[k], 2) : '·';
            refs.neurons[k].gradText.textContent = inGrads ? `∇${fmt(inGrads[k], 2)}` : '';
          }
        } else if (node.type === 'loss') {
          if (rt && rt.batchLoss !== null && Number.isFinite(rt.batchLoss)) {
            refs.lossVal.textContent = rt.batchLoss.toFixed(4);
            const yHat = rt.inputs[sampleIdx];
            const yTrue = rt.targets[sampleIdx];
            const sLoss = rt.sampleLosses[sampleIdx];
            const gradIn = showGradLabels && rt.gradIn ? rt.gradIn[sampleIdx] : null;

            const hatStr = yHat.map((v) => fmt(v, 2)).join(', ');
            const trueStr = yTrue.map((v) => fmt(v, 2)).join(', ');
            let html = `<div>样本#${sampleIdx + 1}: L=${fmt(sLoss, 4)}</div>`;
            html += `<div style="color:#7dd3fc">ŷ=[${hatStr}]</div>`;
            html += `<div style="color:#fda4af">y=[${trueStr}]</div>`;
            if (gradIn) {
              html += `<div style="color:#fbbf24">∂L/∂ŷ=[${gradIn.map((v) => fmt(v, 2)).join(', ')}]</div>`;
            }
            refs.sampleInfo.innerHTML = html;

            if (rt.warning) {
              refs.warnBox.textContent = rt.warning;
              refs.warnBox.style.display = 'block';
            } else {
              refs.warnBox.style.display = 'none';
            }
          } else {
            refs.lossVal.textContent = '—';
            refs.sampleInfo.innerHTML = '<div style="color:#64748b">点击「前向传播」计算损失</div>';
            refs.warnBox.style.display = 'none';
          }
        }
      }
    }

    function autoLayout(state) {
      const { graph, analysis } = state;
      const chain = analysis ? analysis.chain : [];
      const activeIds = new Set(chain.map((n) => n.id));

      let curX = 48;
      const centerY = 210;
      for (const node of chain) {
        const w = getNodeWidth(node);
        const estH =
          node.type === 'dense'
            ? getDenseSvgHeight(node.inDim, node.outDim) + 74
            : getListSvgHeight(node.dim || 1) + 74;
        node.x = Math.round(curX);
        node.y = Math.round(centerY - estH * 0.5);
        curX += w + 56;
      }

      // Place disconnected nodes neatly below
      let offX = 48;
      const offY = 420;
      for (const node of graph.nodes) {
        if (!activeIds.has(node.id)) {
          node.x = Math.round(offX);
          node.y = offY;
          offX += getNodeWidth(node) + 44;
        }
      }

      rebuild(state);
      fitView(state);
    }

    function fitView(state) {
      const nodes = state.graph.nodes;
      if (!nodes || nodes.length === 0) {
        view.x = 24;
        view.y = 24;
        view.scale = 1;
        applyTransform();
        return;
      }

      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      for (const node of nodes) {
        const rec = nodeDomMap.get(node.id);
        const w = rec && rec.el.offsetWidth ? rec.el.offsetWidth : getNodeWidth(node);
        const h = rec && rec.el.offsetHeight ? rec.el.offsetHeight : 160;
        if (node.x < minX) minX = node.x;
        if (node.y < minY) minY = node.y;
        if (node.x + w > maxX) maxX = node.x + w;
        if (node.y + h > maxY) maxY = node.y + h;
      }

      const rect = viewport.getBoundingClientRect();
      const pad = 42;
      const contentW = Math.max(100, maxX - minX);
      const contentH = Math.max(100, maxY - minY);
      const scaleX = (rect.width - pad * 2) / contentW;
      const scaleY = (rect.height - pad * 2 - 28) / contentH;
      view.scale = clamp(Math.min(scaleX, scaleY, 1.05), 0.42, 1.1);
      view.x = Math.round((rect.width - contentW * view.scale) * 0.5 - minX * view.scale);
      view.y = Math.round((rect.height - 24 - contentH * view.scale) * 0.5 - minY * view.scale);
      applyTransform();
    }

    function zoomBy(factor) {
      const rect = viewport.getBoundingClientRect();
      const cx = rect.width * 0.5;
      const cy = rect.height * 0.5;
      const oldScale = view.scale;
      const newScale = clamp(oldScale * factor, 0.35, 1.85);
      view.x = cx - ((cx - view.x) / oldScale) * newScale;
      view.y = cy - ((cy - view.y) / oldScale) * newScale;
      view.scale = newScale;
      applyTransform();
    }

    function setOptions(opts) {
      if (typeof opts.showWeightLabels === 'boolean') showWeightLabels = opts.showWeightLabels;
      if (typeof opts.showGradLabels === 'boolean') showGradLabels = opts.showGradLabels;
    }

    applyTransform();

    return {
      rebuild,
      refreshValues,
      autoLayout,
      fitView,
      zoomBy,
      setOptions
    };
  }

  NNLab.GraphUI = {
    createGraphUI
  };
})(typeof window !== 'undefined' ? window : globalThis);
