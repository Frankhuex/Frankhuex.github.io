(function (global) {
  'use strict';

  const NNLab = (global.NNLab = global.NNLab || {});

  let uidCounter = 1;
  function nextId(prefix) {
    uidCounter += 1;
    return `${prefix}_${Date.now().toString(36)}_${uidCounter}`;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function fmt(v, digits) {
    if (v === null || v === undefined || !Number.isFinite(v)) return '—';
    return v.toFixed(digits === undefined ? 3 : digits);
  }

  function fmtSigned(v, digits) {
    if (v === null || v === undefined || !Number.isFinite(v)) return '—';
    const s = v.toFixed(digits === undefined ? 3 : digits);
    return v > 0 ? '+' + s : s;
  }

  function initApp() {
    // DOM References
    const presetSelect = document.getElementById('presetSelect');
    const btnForward = document.getElementById('btnForward');
    const btnBackward = document.getElementById('btnBackward');
    const btnUpdate = document.getElementById('btnUpdate');
    const btnTrainStep = document.getElementById('btnTrainStep');
    const btnAutoTrain = document.getElementById('btnAutoTrain');
    const btnResetWeights = document.getElementById('btnResetWeights');
    const lrInput = document.getElementById('lrInput');
    const statEpoch = document.getElementById('statEpoch');
    const statLoss = document.getElementById('statLoss');

    const modulePalette = document.getElementById('modulePalette');
    const dataSummary = document.getElementById('dataSummary');
    const dataTable = document.getElementById('dataTable');
    const btnAddSample = document.getElementById('btnAddSample');
    const btnBatchImport = document.getElementById('btnBatchImport');
    const btnClearSamples = document.getElementById('btnClearSamples');

    const networkStatusBadge = document.getElementById('networkStatusBadge');
    const pipelineStageBadge = document.getElementById('pipelineStageBadge');
    const toggleWeightLabels = document.getElementById('toggleWeightLabels');
    const toggleGradLabels = document.getElementById('toggleGradLabels');
    const btnAutoLayout = document.getElementById('btnAutoLayout');
    const btnFitView = document.getElementById('btnFitView');
    const btnZoomOut = document.getElementById('btnZoomOut');
    const btnZoomIn = document.getElementById('btnZoomIn');
    const zoomReadout = document.getElementById('zoomReadout');

    const inspectorTitle = document.getElementById('inspectorTitle');
    const inspectorSubtitle = document.getElementById('inspectorSubtitle');
    const inspectorBody = document.getElementById('inspectorBody');

    // Batch Modal
    const batchModal = document.getElementById('batchModal');
    const batchModalHelp = document.getElementById('batchModalHelp');
    const batchTextarea = document.getElementById('batchTextarea');
    const batchModalError = document.getElementById('batchModalError');
    const btnCloseBatchModal = document.getElementById('btnCloseBatchModal');
    const btnCancelBatch = document.getElementById('btnCancelBatch');
    const btnApplyBatch = document.getElementById('btnApplyBatch');

    // Core Application State
    const state = {
      graph: { nodes: [], edges: [] },
      analysis: null,
      samples: [],
      inspectedSampleIdx: 0,
      selectedNodeId: null,
      pipelineStage: 'idle', // 'idle' | 'forwarded' | 'backwarded' | 'updated'
      lastForward: null,
      epoch: 0,
      lossHistory: [],
      isAutoTraining: false,
      rafId: null
    };

    // Initialize Visualizer
    const visualizer = NNLab.Visualizer.createVisualizer({
      vizCanvas: document.getElementById('vizCanvas'),
      lossCanvas: document.getElementById('lossCanvas'),
      modeDescEl: document.getElementById('vizModeDesc'),
      overlayHintEl: document.getElementById('vizOverlayHint'),
      viewSwitchEl: document.getElementById('vizViewSwitch'),
      resetCamBtn: document.getElementById('btnResetCamera'),
      lossTrendEl: document.getElementById('lossTrendText'),
      onAdd1DPoint(xVal, yVal) {
        stopAutoTrain();
        state.samples.push({ x: [xVal], y: [yVal] });
        state.inspectedSampleIdx = state.samples.length - 1;
        runForwardOnly();
        renderDataTable();
      }
    });

    // Initialize Graph Canvas UI
    const graphUI = NNLab.GraphUI.createGraphUI({
      viewport: document.getElementById('graphViewport'),
      stage: document.getElementById('graphStage'),
      edgesSvg: document.getElementById('graphEdgesSvg'),
      nodesLayer: document.getElementById('graphNodesLayer'),
      tooltip: document.getElementById('weightTooltip'),
      zoomReadout,
      callbacks: {
        onSelectNode(nodeId) {
          if (state.selectedNodeId !== nodeId) {
            state.selectedNodeId = nodeId;
            graphUI.refreshValues(state);
            renderInspector();
          }
        },
        onDropNewNode(spec, x, y) {
          stopAutoTrain();
          const node = createNodeFromSpec(spec, x, y);
          state.graph.nodes.push(node);
          state.selectedNodeId = node.id;
          onTopologyChanged();
        },
        onConnect(fromId, toId) {
          stopAutoTrain();
          const fromNode = state.graph.nodes.find((n) => n.id === fromId);
          const toNode = state.graph.nodes.find((n) => n.id === toId);
          if (!fromNode || !toNode || fromId === toId) return;
          if (fromNode.type === 'loss' || toNode.type === 'input') return;

          // Keep sequential clarity: 1 outgoing edge per node, 1 incoming edge per node
          state.graph.edges = state.graph.edges.filter((e) => e.from !== fromId && e.to !== toId);
          state.graph.edges.push({ id: nextId('e'), from: fromId, to: toId });
          onTopologyChanged();
        },
        onDisconnect(edgeId) {
          stopAutoTrain();
          state.graph.edges = state.graph.edges.filter((e) => e.id !== edgeId);
          onTopologyChanged();
        },
        onDeleteNode(nodeId) {
          stopAutoTrain();
          state.graph.nodes = state.graph.nodes.filter((n) => n.id !== nodeId);
          state.graph.edges = state.graph.edges.filter((e) => e.from !== nodeId && e.to !== nodeId);
          if (state.selectedNodeId === nodeId) {
            state.selectedNodeId = state.graph.nodes[0] ? state.graph.nodes[0].id : null;
          }
          onTopologyChanged();
        },
        onChangeNodeDim(nodeId, delta) {
          stopAutoTrain();
          const node = state.graph.nodes.find((n) => n.id === nodeId);
          if (!node) return;
          if (node.type === 'input') {
            const nextDim = clamp((node.dim || 1) + delta, 1, 6);
            if (nextDim === node.dim) return;
            node.dim = nextDim;
          } else if (node.type === 'dense') {
            const nextOut = clamp((node.outDim || 1) + delta, 1, 8);
            if (nextOut === node.outDim) return;
            NNLab.Engine.resizeDenseParams(node, node.inDim || 1, nextOut);
          }
          onTopologyChanged();
        },
        onChangeNodeOption(nodeId, key, val) {
          stopAutoTrain();
          const node = state.graph.nodes.find((n) => n.id === nodeId);
          if (!node) return;
          node[key] = val;
          onTopologyChanged();
        }
      }
    });

    function createNodeFromSpec(spec, x, y) {
      const id = nextId('n');
      if (spec.type === 'input') {
        return { id, type: 'input', x, y, dim: 2, runtime: null };
      }
      if (spec.type === 'dense') {
        const inDim = state.analysis ? state.analysis.outputDim : 2;
        const outDim = Math.min(4, Math.max(1, inDim === 1 ? 3 : 2));
        const p = NNLab.Engine.createDenseParams(inDim, outDim);
        return {
          id,
          type: 'dense',
          x,
          y,
          inDim,
          outDim,
          weights: p.weights,
          biases: p.biases,
          gradW: null,
          gradB: null,
          deltaW: null,
          deltaB: null,
          runtime: null
        };
      }
      if (spec.type === 'activation') {
        return {
          id,
          type: 'activation',
          x,
          y,
          activation: spec.activation || 'sigmoid',
          dim: state.analysis ? state.analysis.outputDim : 1,
          runtime: null
        };
      }
      return {
        id,
        type: 'loss',
        x,
        y,
        lossType: spec.lossType || 'half_sse',
        dim: state.analysis ? state.analysis.outputDim : 1,
        runtime: null
      };
    }

    function appendModuleFromPalette(spec) {
      stopAutoTrain();
      const analysis = state.analysis;
      let x = 80;
      let y = 140;
      let attachAfter = null;

      if (analysis && analysis.chain.length > 0) {
        // Attach before loss if loss is at the end and we are adding a non-loss module
        const lastNode = analysis.chain[analysis.chain.length - 1];
        if (spec.type !== 'loss' && spec.type !== 'input' && lastNode.type === 'loss' && analysis.chain.length >= 2) {
          const prevNode = analysis.chain[analysis.chain.length - 2];
          x = Math.round((prevNode.x + lastNode.x) * 0.5);
          y = prevNode.y;
          const node = createNodeFromSpec(spec, x, y);
          state.graph.nodes.push(node);
          // Rewire prev -> new -> loss
          state.graph.edges = state.graph.edges.filter((e) => !(e.from === prevNode.id && e.to === lastNode.id));
          state.graph.edges.push({ id: nextId('e'), from: prevNode.id, to: node.id });
          state.graph.edges.push({ id: nextId('e'), from: node.id, to: lastNode.id });
          lastNode.x += 220;
          state.selectedNodeId = node.id;
          onTopologyChanged();
          graphUI.autoLayout(state);
          return;
        }

        if (spec.type !== 'input' && lastNode.type !== 'loss') {
          attachAfter = lastNode;
          x = lastNode.x + 260;
          y = lastNode.y;
        } else {
          x = lastNode.x + 60;
          y = lastNode.y + 220;
        }
      }

      const node = createNodeFromSpec(spec, x, y);
      state.graph.nodes.push(node);
      if (attachAfter) {
        state.graph.edges.push({ id: nextId('e'), from: attachAfter.id, to: node.id });
      }
      state.selectedNodeId = node.id;
      onTopologyChanged();
      if (attachAfter) {
        graphUI.autoLayout(state);
      }
    }

    // ==================== SAMPLES DIMENSION SYNC ====================
    function syncSamplesToDimensions() {
      const inDim = state.analysis ? state.analysis.inputDim : 1;
      const outDim = state.analysis ? state.analysis.outputDim : 1;

      if (!state.samples || state.samples.length === 0) {
        state.samples = [{ x: new Array(inDim).fill(0.5), y: new Array(outDim).fill(0.5) }];
      }

      for (const s of state.samples) {
        while (s.x.length < inDim) s.x.push(0);
        if (s.x.length > inDim) s.x.length = inDim;

        while (s.y.length < outDim) s.y.push(0);
        if (s.y.length > outDim) s.y.length = outDim;
      }

      state.inspectedSampleIdx = clamp(state.inspectedSampleIdx, 0, state.samples.length - 1);
    }

    // ==================== CORE SIMULATION ACTIONS ====================
    function onTopologyChanged() {
      state.analysis = NNLab.Engine.analyzeGraph(state.graph);
      syncSamplesToDimensions();
      NNLab.Engine.clearRuntime(state.graph);
      state.pipelineStage = 'idle';
      state.lastForward = null;
      state.lossHistory = [];
      state.epoch = 0;

      // Immediately run an initial forward pass so neurons and plots show live values
      if (state.analysis.validForward) {
        state.lastForward = NNLab.Engine.forward(state.graph, state.samples, state.analysis);
        state.pipelineStage = 'forwarded';
      }

      graphUI.rebuild(state);
      renderDataTable();
      renderInspector();
      updateTopbarAndStatus();
      visualizer.render(state);
      visualizer.renderLossChart(state.lossHistory);
    }

    function runForwardOnly() {
      state.analysis = NNLab.Engine.analyzeGraph(state.graph);
      if (!state.analysis.validForward) {
        updateTopbarAndStatus();
        return false;
      }
      // Clear stale gradients when starting a fresh forward pass
      for (const n of state.graph.nodes) {
        if (n.type === 'dense') {
          n.gradW = null;
          n.gradB = null;
        }
      }
      state.lastForward = NNLab.Engine.forward(state.graph, state.samples, state.analysis);
      state.pipelineStage = 'forwarded';
      graphUI.refreshValues(state);
      updateDataTablePredictions();
      renderInspector();
      updateTopbarAndStatus();
      visualizer.render(state);
      return true;
    }

    function runBackwardOnly() {
      state.analysis = NNLab.Engine.analyzeGraph(state.graph);
      if (!state.analysis.lossNode) {
        updateTopbarAndStatus();
        return false;
      }
      if (!state.lastForward || state.pipelineStage === 'idle' || state.pipelineStage === 'updated') {
        state.lastForward = NNLab.Engine.forward(state.graph, state.samples, state.analysis);
      }
      NNLab.Engine.backward(state.graph, state.samples, state.lastForward);
      state.pipelineStage = 'backwarded';
      graphUI.refreshValues(state);
      renderInspector();
      updateTopbarAndStatus();
      return true;
    }

    function runUpdateOnly() {
      state.analysis = NNLab.Engine.analyzeGraph(state.graph);
      if (!state.analysis.validTrain) return false;
      if (state.pipelineStage !== 'backwarded') {
        if (!runBackwardOnly()) return false;
      }
      const lr = getLearningRate();
      NNLab.Engine.updateWeights(state.graph, lr, state.analysis);
      state.epoch += 1;

      // Re-evaluate new loss & forward outputs right after weight update so metrics & curve are fresh
      const freshFwd = NNLab.Engine.forward(state.graph, state.samples, state.analysis);
      state.lastForward = freshFwd;
      if (freshFwd && Number.isFinite(freshFwd.batchLoss)) {
        state.lossHistory.push(freshFwd.batchLoss);
        if (state.lossHistory.length > 350) state.lossHistory.shift();
      }
      state.pipelineStage = 'updated';

      graphUI.refreshValues(state);
      updateDataTablePredictions();
      renderInspector();
      updateTopbarAndStatus();
      visualizer.render(state);
      visualizer.renderLossChart(state.lossHistory);
      return true;
    }

    function runFullTrainStep(skipHeavyUi) {
      if (!state.analysis || !state.analysis.validTrain) return false;
      const lr = getLearningRate();
      const fwd = NNLab.Engine.forward(state.graph, state.samples, state.analysis);
      if (!fwd) return false;
      NNLab.Engine.backward(state.graph, state.samples, fwd);
      NNLab.Engine.updateWeights(state.graph, lr, state.analysis);
      const afterFwd = NNLab.Engine.forward(state.graph, state.samples, state.analysis);
      state.lastForward = afterFwd;
      state.epoch += 1;
      state.pipelineStage = 'updated';
      if (afterFwd && Number.isFinite(afterFwd.batchLoss)) {
        state.lossHistory.push(afterFwd.batchLoss);
        if (state.lossHistory.length > 350) state.lossHistory.shift();
      }

      if (!skipHeavyUi) {
        graphUI.refreshValues(state);
        updateDataTablePredictions();
        refreshInspectorNumbers();
        updateTopbarAndStatus();
        visualizer.render(state);
        visualizer.renderLossChart(state.lossHistory);
      }
      return true;
    }

    function getLearningRate() {
      const v = parseFloat(lrInput.value);
      return Number.isFinite(v) && v > 0 ? v : 0.1;
    }

    function startAutoTrain() {
      if (state.isAutoTraining) return;
      state.analysis = NNLab.Engine.analyzeGraph(state.graph);
      if (!state.analysis.validTrain) return;
      state.isAutoTraining = true;
      btnAutoTrain.textContent = '⏸ 暂停训练';
      btnAutoTrain.classList.add('is-running');

      function tick() {
        if (!state.isAutoTraining) return;
        const stepsPerFrame = 3;
        for (let k = 0; k < stepsPerFrame; k++) {
          runFullTrainStep(k < stepsPerFrame - 1);
        }
        state.rafId = requestAnimationFrame(tick);
      }
      state.rafId = requestAnimationFrame(tick);
    }

    function stopAutoTrain() {
      if (!state.isAutoTraining) return;
      state.isAutoTraining = false;
      if (state.rafId !== null) {
        cancelAnimationFrame(state.rafId);
        state.rafId = null;
      }
      btnAutoTrain.textContent = '▶ 自动训练';
      btnAutoTrain.classList.remove('is-running');
      renderInspector();
    }

    function updateTopbarAndStatus() {
      const info = state.analysis;
      statEpoch.textContent = String(state.epoch);
      if (state.lastForward && Number.isFinite(state.lastForward.batchLoss)) {
        statLoss.textContent = state.lastForward.batchLoss.toFixed(4);
      } else {
        statLoss.textContent = '—';
      }

      if (info) {
        networkStatusBadge.textContent = info.statusText;
        networkStatusBadge.className = `status-badge status-${info.statusLevel}`;
      }

      const stageTextMap = {
        idle: '等待前向传播',
        forwarded: '① 已完成前向传播 · 可点击「反向传播」计算梯度',
        backwarded: '② 已完成反向传播 · 可点击「更新权重」下降梯度',
        updated: '③ 已更新权重与偏置 · 曲面/曲线已实时刷新'
      };
      pipelineStageBadge.textContent = state.isAutoTraining
        ? '自动梯度下降训练中…'
        : stageTextMap[state.pipelineStage] || '';

      const canFwd = Boolean(info && info.validForward);
      const canBwd = Boolean(info && info.lossNode && info.validForward);
      const canTrain = Boolean(info && info.validTrain);

      btnForward.disabled = !canFwd;
      btnBackward.disabled = !canBwd;
      btnUpdate.disabled = !canTrain;
      btnTrainStep.disabled = !canTrain;
      btnAutoTrain.disabled = !canTrain;

      btnForward.classList.toggle('is-active', state.pipelineStage === 'forwarded');
      btnForward.classList.toggle('is-done', state.pipelineStage === 'backwarded' || state.pipelineStage === 'updated');
      btnBackward.classList.toggle('is-grad-ready', state.pipelineStage === 'backwarded');
      btnUpdate.classList.toggle('is-active', state.pipelineStage === 'backwarded');
      btnUpdate.classList.toggle('is-done', state.pipelineStage === 'updated');
    }

    // ==================== DATA TABLE ====================
    function renderDataTable() {
      const inDim = state.analysis ? state.analysis.inputDim : 1;
      const outDim = state.analysis ? state.analysis.outputDim : 1;
      dataSummary.textContent = `${state.samples.length} 条样本 (${inDim}D → ${outDim}D)`;

      const thead = dataTable.querySelector('thead');
      const tbody = dataTable.querySelector('tbody');

      let headHtml = '<tr><th>#</th>';
      for (let i = 0; i < inDim; i++) headHtml += `<th class="col-x">x${i + 1}</th>`;
      for (let k = 0; k < outDim; k++) headHtml += `<th class="col-y">y${k + 1}</th>`;
      headHtml += '<th class="col-pred">ŷ</th><th></th></tr>';
      thead.innerHTML = headHtml;

      tbody.innerHTML = '';
      const preds = state.lastForward ? state.lastForward.predictions : null;

      state.samples.forEach((sample, rowIdx) => {
        const tr = document.createElement('tr');
        if (rowIdx === state.inspectedSampleIdx) tr.classList.add('is-inspected');

        tr.addEventListener('click', () => {
          state.inspectedSampleIdx = rowIdx;
          tbody.querySelectorAll('tr').forEach((r, i) => r.classList.toggle('is-inspected', i === rowIdx));
          graphUI.refreshValues(state);
          visualizer.render(state);
          renderInspector();
        });

        const tdIdx = document.createElement('td');
        tdIdx.className = 'data-idx';
        tdIdx.textContent = String(rowIdx + 1);
        tr.appendChild(tdIdx);

        // Input cells
        for (let i = 0; i < inDim; i++) {
          const td = document.createElement('td');
          const inp = document.createElement('input');
          inp.type = 'number';
          inp.step = '0.1';
          inp.className = 'data-input';
          inp.value = String(sample.x[i]);
          inp.addEventListener('click', (e) => e.stopPropagation());
          inp.addEventListener('change', () => {
            const val = parseFloat(inp.value);
            sample.x[i] = Number.isFinite(val) ? val : 0;
            stopAutoTrain();
            runForwardOnly();
          });
          td.appendChild(inp);
          tr.appendChild(td);
        }

        // Target cells
        for (let k = 0; k < outDim; k++) {
          const td = document.createElement('td');
          const inp = document.createElement('input');
          inp.type = 'number';
          inp.step = '0.1';
          inp.className = 'data-input';
          inp.value = String(sample.y[k]);
          inp.addEventListener('click', (e) => e.stopPropagation());
          inp.addEventListener('change', () => {
            const val = parseFloat(inp.value);
            sample.y[k] = Number.isFinite(val) ? val : 0;
            stopAutoTrain();
            runForwardOnly();
          });
          td.appendChild(inp);
          tr.appendChild(td);
        }

        // Live prediction cell
        const tdPred = document.createElement('td');
        tdPred.className = 'data-pred';
        tdPred.dataset.predRow = String(rowIdx);
        const pVec = preds && preds[rowIdx] ? preds[rowIdx] : null;
        tdPred.textContent = pVec ? pVec.map((v) => v.toFixed(2)).join(',') : '—';
        tr.appendChild(tdPred);

        // Delete row button
        const tdDel = document.createElement('td');
        const btnDel = document.createElement('button');
        btnDel.type = 'button';
        btnDel.className = 'btn-row-del';
        btnDel.title = '删除该样本';
        btnDel.textContent = '×';
        btnDel.addEventListener('click', (e) => {
          e.stopPropagation();
          if (state.samples.length <= 1) return;
          stopAutoTrain();
          state.samples.splice(rowIdx, 1);
          state.inspectedSampleIdx = clamp(state.inspectedSampleIdx, 0, state.samples.length - 1);
          runForwardOnly();
          renderDataTable();
        });
        tdDel.appendChild(btnDel);
        tr.appendChild(tdDel);

        tbody.appendChild(tr);
      });
    }

    function updateDataTablePredictions() {
      const preds = state.lastForward ? state.lastForward.predictions : null;
      dataTable.querySelectorAll('td[data-pred-row]').forEach((td) => {
        const idx = parseInt(td.dataset.predRow, 10);
        const pVec = preds && preds[idx] ? preds[idx] : null;
        td.textContent = pVec ? pVec.map((v) => v.toFixed(2)).join(',') : '—';
      });
    }

    // ==================== RIGHT MODULE INSPECTOR ====================
    function renderInspector() {
      const node = state.graph.nodes.find((n) => n.id === state.selectedNodeId);
      if (!node) {
        inspectorTitle.textContent = '模块检查器';
        inspectorSubtitle.textContent = '点击画布中任意模块查看权重矩阵、公式与梯度';
        inspectorBody.innerHTML =
          '<div class="inspector-note">提示：点击任意 <strong>全连接层 Dense</strong> 可直接实时查看并编辑完整的权重矩阵 W 与偏置 b。</div>';
        return;
      }

      inspectorBody.innerHTML = '';
      const sampleIdx = clamp(state.inspectedSampleIdx, 0, Math.max(0, state.samples.length - 1));
      const rt = node.runtime;

      if (node.type === 'input') {
        inspectorTitle.textContent = '输入层 Input';
        inspectorSubtitle.textContent = `维度: ${node.dim}D · 当前查看样本 #${sampleIdx + 1}`;

        inspectorBody.innerHTML = `
          <div class="formula-box">
            <span class="formula-label">输入向量</span>
            x = [x₁, …, x_${node.dim}]ᵀ ∈ ℝ^${node.dim}
          </div>
        `;

        const row = document.createElement('div');
        row.className = 'inspector-row';
        row.innerHTML = `<label for="inspInputDim">输入维度 (1–6)</label>`;
        const inp = document.createElement('input');
        inp.id = 'inspInputDim';
        inp.type = 'number';
        inp.min = '1';
        inp.max = '6';
        inp.value = String(node.dim);
        inp.addEventListener('change', () => {
          stopAutoTrain();
          node.dim = clamp(parseInt(inp.value, 10) || 1, 1, 6);
          onTopologyChanged();
        });
        row.appendChild(inp);
        inspectorBody.appendChild(row);

        const curX = rt && rt.outputs ? rt.outputs[sampleIdx] : state.samples[sampleIdx]?.x;
        const curG = rt && rt.gradIn ? rt.gradIn[sampleIdx] : null;
        if (curX) {
          const block = document.createElement('div');
          block.className = 'matrix-block';
          let html = `<h3>当前样本输入值</h3><div class="matrix-table-wrap"><table class="matrix-table"><thead><tr><th>维度</th><th>xᵢ</th><th>∂L/∂xᵢ</th></tr></thead><tbody>`;
          for (let i = 0; i < curX.length; i++) {
            html += `<tr><td>x${i + 1}</td><td>${fmt(curX[i], 4)}</td><td style="color:#fbbf24">${curG ? fmtSigned(curG[i], 4) : '—'}</td></tr>`;
          }
          html += '</tbody></table></div>';
          block.innerHTML = html;
          inspectorBody.appendChild(block);
        }
      } else if (node.type === 'dense') {
        inspectorTitle.textContent = `全连接层 Dense (${node.inDim} → ${node.outDim})`;
        inspectorSubtitle.textContent = `实时权重矩阵 W(${node.outDim}×${node.inDim}) 与偏置 b(${node.outDim})`;

        const formula = document.createElement('div');
        formula.className = 'formula-box';
        formula.innerHTML = `
          <span class="formula-label">前向与反向公式</span>
          zⱼ = Σᵢ Wⱼᵢ · xᵢ + bⱼ<br>
          ∂L/∂Wⱼᵢ = (1/N) Σₙ (∂L/∂zⱼ) · xᵢ
        `;
        inspectorBody.appendChild(formula);

        const ctrlRow = document.createElement('div');
        ctrlRow.className = 'inspector-row';
        ctrlRow.innerHTML = `<label for="inspDenseOut">输出神经元数量 (1–8)</label>`;
        const rightGroup = document.createElement('div');
        rightGroup.style.display = 'flex';
        rightGroup.style.gap = '6px';

        const inpOut = document.createElement('input');
        inpOut.id = 'inspDenseOut';
        inpOut.type = 'number';
        inpOut.min = '1';
        inpOut.max = '8';
        inpOut.style.width = '56px';
        inpOut.value = String(node.outDim);
        inpOut.addEventListener('change', () => {
          stopAutoTrain();
          const v = clamp(parseInt(inpOut.value, 10) || 1, 1, 8);
          NNLab.Engine.resizeDenseParams(node, node.inDim, v);
          onTopologyChanged();
        });

        const btnRand = document.createElement('button');
        btnRand.type = 'button';
        btnRand.className = 'btn-mini';
        btnRand.textContent = '随机此层';
        btnRand.addEventListener('click', () => {
          stopAutoTrain();
          const p = NNLab.Engine.createDenseParams(node.inDim, node.outDim);
          node.weights = p.weights;
          node.biases = p.biases;
          node.gradW = null;
          node.gradB = null;
          node.deltaW = null;
          node.deltaB = null;
          runForwardOnly();
        });

        rightGroup.appendChild(inpOut);
        rightGroup.appendChild(btnRand);
        ctrlRow.appendChild(rightGroup);
        inspectorBody.appendChild(ctrlRow);

        // Live editable Weight Matrix + Bias Table
        const block = document.createElement('div');
        block.className = 'matrix-block';
        const headerH3 = document.createElement('h3');
        headerH3.innerHTML = `<span>权重矩阵 W 与偏置 b（可直接编辑）</span><span class="subtle-text">黄字: 梯度 · 绿字: Δw</span>`;
        block.appendChild(headerH3);

        const wrap = document.createElement('div');
        wrap.className = 'matrix-table-wrap';
        const table = document.createElement('table');
        table.className = 'matrix-table';

        let headHtml = '<thead><tr><th>输出\\输入</th>';
        for (let i = 0; i < node.inDim; i++) headHtml += `<th>in ${i + 1}</th>`;
        headHtml += '<th>偏置 b</th></tr></thead>';
        table.innerHTML = headHtml;

        const tbody = document.createElement('tbody');
        for (let j = 0; j < node.outDim; j++) {
          const tr = document.createElement('tr');
          const th = document.createElement('th');
          th.textContent = `out ${j + 1}`;
          tr.appendChild(th);

          for (let i = 0; i < node.inDim; i++) {
            const td = document.createElement('td');
            const w = node.weights[j][i];
            const gw = node.gradW && node.gradW[j] ? node.gradW[j][i] : null;
            const dw = node.deltaW && node.deltaW[j] ? node.deltaW[j][i] : null;

            const cell = document.createElement('div');
            cell.className = 'weight-cell';

            const wInp = document.createElement('input');
            wInp.type = 'number';
            wInp.step = '0.05';
            wInp.className = `weight-cell-input ${w >= 0 ? 'is-pos' : 'is-neg'}`;
            wInp.dataset.wCell = `${j}_${i}`;
            wInp.value = w.toFixed(3);
            wInp.addEventListener('change', () => {
              const nv = parseFloat(wInp.value);
              if (!Number.isFinite(nv)) return;
              stopAutoTrain();
              node.weights[j][i] = nv;
              wInp.classList.toggle('is-pos', nv >= 0);
              wInp.classList.toggle('is-neg', nv < 0);
              runForwardOnly();
            });
            cell.appendChild(wInp);

            const gSpan = document.createElement('span');
            gSpan.className = 'weight-cell-grad';
            gSpan.dataset.gCell = `${j}_${i}`;
            gSpan.textContent = gw !== null ? `∇${fmtSigned(gw, 3)}` : '';
            cell.appendChild(gSpan);

            const dSpan = document.createElement('span');
            dSpan.className = 'weight-cell-delta';
            dSpan.dataset.dCell = `${j}_${i}`;
            dSpan.textContent = dw !== null ? `Δ${fmtSigned(dw, 3)}` : '';
            cell.appendChild(dSpan);

            td.appendChild(cell);
            tr.appendChild(td);
          }

          // Bias column
          const tdB = document.createElement('td');
          const b = node.biases[j];
          const gb = node.gradB ? node.gradB[j] : null;
          const db = node.deltaB ? node.deltaB[j] : null;
          const bCell = document.createElement('div');
          bCell.className = 'weight-cell';

          const bInp = document.createElement('input');
          bInp.type = 'number';
          bInp.step = '0.05';
          bInp.className = `weight-cell-input ${b >= 0 ? 'is-pos' : 'is-neg'}`;
          bInp.dataset.bCell = String(j);
          bInp.value = b.toFixed(3);
          bInp.addEventListener('change', () => {
            const nv = parseFloat(bInp.value);
            if (!Number.isFinite(nv)) return;
            stopAutoTrain();
            node.biases[j] = nv;
            bInp.classList.toggle('is-pos', nv >= 0);
            bInp.classList.toggle('is-neg', nv < 0);
            runForwardOnly();
          });
          bCell.appendChild(bInp);

          const gbSpan = document.createElement('span');
          gbSpan.className = 'weight-cell-grad';
          gbSpan.dataset.gbCell = String(j);
          gbSpan.textContent = gb !== null ? `∇${fmtSigned(gb, 3)}` : '';
          bCell.appendChild(gbSpan);

          const dbSpan = document.createElement('span');
          dbSpan.className = 'weight-cell-delta';
          dbSpan.dataset.dbCell = String(j);
          dbSpan.textContent = db !== null ? `Δ${fmtSigned(db, 3)}` : '';
          bCell.appendChild(dbSpan);

          tdB.appendChild(bCell);
          tr.appendChild(tdB);
          tbody.appendChild(tr);
        }

        table.appendChild(tbody);
        wrap.appendChild(table);
        block.appendChild(wrap);
        inspectorBody.appendChild(block);
      } else if (node.type === 'activation') {
        const act = node.activation || 'linear';
        inspectorTitle.textContent = `激活层 · ${act.toUpperCase()}`;
        inspectorSubtitle.textContent = `维度: ${node.dim || 1}D · 样本 #${sampleIdx + 1}`;

        const formulas = {
          linear: ['a = z', '∂L/∂z = ∂L/∂a'],
          sigmoid: ['a = σ(z) = 1 / (1 + e⁻ᶻ)', '∂L/∂z = (∂L/∂a) · a(1 − a)'],
          softmax: ['aₖ = e^(zₖ) / Σⱼ e^(zⱼ)', '∂L/∂zₖ = aₖ(∂L/∂aₖ − Σᵢ (∂L/∂aᵢ)·aᵢ)']
        };
        const [fFwd, fBwd] = formulas[act] || formulas.linear;

        const fBox = document.createElement('div');
        fBox.className = 'formula-box';
        fBox.innerHTML = `<span class="formula-label">前向与求导公式</span>${fFwd}<br>${fBwd}`;
        inspectorBody.appendChild(fBox);

        const row = document.createElement('div');
        row.className = 'inspector-row';
        row.innerHTML = `<label for="inspActSelect">激活函数类型</label>`;
        const sel = document.createElement('select');
        sel.id = 'inspActSelect';
        [
          ['linear', 'Linear (线性)'],
          ['sigmoid', 'Sigmoid'],
          ['softmax', 'Softmax']
        ].forEach(([val, lbl]) => {
          const opt = document.createElement('option');
          opt.value = val;
          opt.textContent = lbl;
          if (act === val) opt.selected = true;
          sel.appendChild(opt);
        });
        sel.addEventListener('change', () => {
          stopAutoTrain();
          node.activation = sel.value;
          onTopologyChanged();
        });
        row.appendChild(sel);
        inspectorBody.appendChild(row);

        if (rt && rt.inputs && rt.outputs) {
          const zVec = rt.inputs[sampleIdx];
          const aVec = rt.outputs[sampleIdx];
          const gVec = rt.gradIn ? rt.gradIn[sampleIdx] : null;
          const block = document.createElement('div');
          block.className = 'matrix-block';
          let html = `<h3>神经元激活状态 (样本 #${sampleIdx + 1})</h3><div class="matrix-table-wrap"><table class="matrix-table"><thead><tr><th>#</th><th>输入 z</th><th>输出 a</th><th>∂L/∂z</th></tr></thead><tbody>`;
          for (let k = 0; k < aVec.length; k++) {
            html += `<tr><td>${k + 1}</td><td>${fmt(zVec[k], 4)}</td><td style="color:#c4b5fd">${fmt(aVec[k], 4)}</td><td style="color:#fbbf24">${gVec ? fmtSigned(gVec[k], 4) : '—'}</td></tr>`;
          }
          html += '</tbody></table></div>';
          block.innerHTML = html;
          inspectorBody.appendChild(block);
        }
      } else if (node.type === 'loss') {
        const lt = node.lossType || 'half_sse';
        inspectorTitle.textContent = lt === 'cross_entropy' ? '损失函数 · 交叉熵' : '损失函数 · ½ 平方和';
        inspectorSubtitle.textContent = `维度: ${node.dim || 1}D · 批量平均`;

        const isBinaryCE = lt === 'cross_entropy' && (node.dim || 1) === 1;
        const fBox = document.createElement('div');
        fBox.className = 'formula-box';
        if (lt === 'half_sse') {
          fBox.innerHTML = `<span class="formula-label">1/2 平方和误差 (Half-SSE)</span>L = (1 / 2N) Σₙ Σₖ (ŷₖ − yₖ)²<br>∂L/∂ŷₖ = ŷₖ − yₖ`;
        } else if (isBinaryCE) {
          fBox.innerHTML = `<span class="formula-label">二元交叉熵 (Binary Cross-Entropy)</span>L = −(1/N) Σₙ [y·ln(ŷ) + (1−y)·ln(1−ŷ)]<br>搭配 Sigmoid 时 ∂L/∂z = ŷ − y`;
        } else {
          fBox.innerHTML = `<span class="formula-label">多分类交叉熵 (Categorical Cross-Entropy)</span>L = −(1/N) Σₙ Σₖ yₖ·ln(ŷₖ)<br>搭配 Softmax 时 ∂L/∂zₖ = ŷₖ − yₖ`;
        }
        inspectorBody.appendChild(fBox);

        const row = document.createElement('div');
        row.className = 'inspector-row';
        row.innerHTML = `<label for="inspLossSelect">损失函数类型</label>`;
        const sel = document.createElement('select');
        sel.id = 'inspLossSelect';
        [
          ['half_sse', '1/2 平方和 (Half-SSE)'],
          ['cross_entropy', '交叉熵 (Cross-Entropy)']
        ].forEach(([val, lbl]) => {
          const opt = document.createElement('option');
          opt.value = val;
          opt.textContent = lbl;
          if (lt === val) opt.selected = true;
          sel.appendChild(opt);
        });
        sel.addEventListener('change', () => {
          stopAutoTrain();
          node.lossType = sel.value;
          onTopologyChanged();
        });
        row.appendChild(sel);
        inspectorBody.appendChild(row);

        if (rt && rt.sampleLosses) {
          const block = document.createElement('div');
          block.className = 'matrix-block';
          let html = `<h3>各样本损失明细 (均值 ${rt.batchLoss.toFixed(4)})</h3><div class="matrix-table-wrap"><table class="matrix-table"><thead><tr><th>#</th><th>预测 ŷ</th><th>目标 y</th><th>L⁽ⁿ⁾</th></tr></thead><tbody>`;
          for (let n = 0; n < rt.sampleLosses.length; n++) {
            const pStr = rt.inputs[n].map((v) => v.toFixed(2)).join(',');
            const tStr = rt.targets[n].map((v) => v.toFixed(2)).join(',');
            html += `<tr><td>${n + 1}</td><td style="color:#7dd3fc">${pStr}</td><td style="color:#fda4af">${tStr}</td><td>${rt.sampleLosses[n].toFixed(4)}</td></tr>`;
          }
          html += '</tbody></table></div>';
          block.innerHTML = html;
          inspectorBody.appendChild(block);
        }
      }
    }

    /**
     * Fast in-place update of Dense weight matrix cells during Auto-Train without recreating DOM.
     */
    function refreshInspectorNumbers() {
      const node = state.graph.nodes.find((n) => n.id === state.selectedNodeId);
      if (!node || node.type !== 'dense') return;
      for (let j = 0; j < node.outDim; j++) {
        for (let i = 0; i < node.inDim; i++) {
          const wInp = inspectorBody.querySelector(`input[data-w-cell="${j}_${i}"]`);
          if (wInp && document.activeElement !== wInp) {
            const w = node.weights[j][i];
            wInp.value = w.toFixed(3);
            wInp.classList.toggle('is-pos', w >= 0);
            wInp.classList.toggle('is-neg', w < 0);
          }
          const gSpan = inspectorBody.querySelector(`span[data-g-cell="${j}_${i}"]`);
          if (gSpan) {
            const gw = node.gradW && node.gradW[j] ? node.gradW[j][i] : null;
            gSpan.textContent = gw !== null ? `∇${fmtSigned(gw, 3)}` : '';
          }
          const dSpan = inspectorBody.querySelector(`span[data-d-cell="${j}_${i}"]`);
          if (dSpan) {
            const dw = node.deltaW && node.deltaW[j] ? node.deltaW[j][i] : null;
            dSpan.textContent = dw !== null ? `Δ${fmtSigned(dw, 3)}` : '';
          }
        }
        const bInp = inspectorBody.querySelector(`input[data-b-cell="${j}"]`);
        if (bInp && document.activeElement !== bInp) {
          const b = node.biases[j];
          bInp.value = b.toFixed(3);
          bInp.classList.toggle('is-pos', b >= 0);
          bInp.classList.toggle('is-neg', b < 0);
        }
        const gbSpan = inspectorBody.querySelector(`span[data-gb-cell="${j}"]`);
        if (gbSpan) {
          gbSpan.textContent = node.gradB ? `∇${fmtSigned(node.gradB[j], 3)}` : '';
        }
        const dbSpan = inspectorBody.querySelector(`span[data-db-cell="${j}"]`);
        if (dbSpan) {
          dbSpan.textContent = node.deltaB ? `Δ${fmtSigned(node.deltaB[j], 3)}` : '';
        }
      }
    }

    // ==================== PRESET LOADING ====================
    function loadPreset(presetId) {
      stopAutoTrain();
      const preset = NNLab.Presets.find((p) => p.id === presetId) || NNLab.Presets[0];
      const built = preset.build();
      state.graph = {
        nodes: built.nodes,
        edges: built.edges
      };
      state.samples = built.samples.map((s) => ({ x: s.x.slice(), y: s.y.slice() }));
      state.inspectedSampleIdx = 0;
      state.epoch = 0;
      state.lossHistory = [];
      lrInput.value = String(preset.lr);

      // Select first Dense node by default so the live weight matrix is immediately showcased
      const firstDense = state.graph.nodes.find((n) => n.type === 'dense');
      state.selectedNodeId = firstDense ? firstDense.id : state.graph.nodes[0]?.id || null;

      onTopologyChanged();
      requestAnimationFrame(() => {
        graphUI.fitView(state);
      });
    }

    // ==================== EVENT WIRING ====================
    // Populate Presets dropdown
    NNLab.Presets.forEach((p) => {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.name;
      presetSelect.appendChild(opt);
    });

    presetSelect.addEventListener('change', () => {
      loadPreset(presetSelect.value);
    });

    // Step-by-step buttons
    btnForward.addEventListener('click', () => {
      stopAutoTrain();
      runForwardOnly();
    });

    btnBackward.addEventListener('click', () => {
      stopAutoTrain();
      runBackwardOnly();
    });

    btnUpdate.addEventListener('click', () => {
      stopAutoTrain();
      runUpdateOnly();
    });

    btnTrainStep.addEventListener('click', () => {
      stopAutoTrain();
      runFullTrainStep(false);
    });

    btnAutoTrain.addEventListener('click', () => {
      if (state.isAutoTraining) stopAutoTrain();
      else startAutoTrain();
    });

    btnResetWeights.addEventListener('click', () => {
      stopAutoTrain();
      NNLab.Engine.resetAllWeights(state.graph);
      state.epoch = 0;
      state.lossHistory = [];
      runForwardOnly();
      visualizer.renderLossChart(state.lossHistory);
    });

    // Palette Drag & Click
    modulePalette.querySelectorAll('.palette-item').forEach((item) => {
      const spec = {
        type: item.dataset.type,
        activation: item.dataset.activation,
        lossType: item.dataset.loss
      };

      item.addEventListener('dragstart', (e) => {
        const payload = JSON.stringify(spec);
        e.dataTransfer.setData('application/x-nnlab-module', payload);
        e.dataTransfer.setData('text/plain', payload);
        e.dataTransfer.effectAllowed = 'copy';
      });

      item.addEventListener('click', () => {
        appendModuleFromPalette(spec);
      });
    });

    // Canvas toolbar
    toggleWeightLabels.addEventListener('change', () => {
      graphUI.setOptions({ showWeightLabels: toggleWeightLabels.checked });
      graphUI.rebuild(state);
    });

    toggleGradLabels.addEventListener('change', () => {
      graphUI.setOptions({ showGradLabels: toggleGradLabels.checked });
      graphUI.refreshValues(state);
    });

    btnAutoLayout.addEventListener('click', () => graphUI.autoLayout(state));
    btnFitView.addEventListener('click', () => graphUI.fitView(state));
    btnZoomIn.addEventListener('click', () => graphUI.zoomBy(1.15));
    btnZoomOut.addEventListener('click', () => graphUI.zoomBy(0.87));

    // Data controls
    btnAddSample.addEventListener('click', () => {
      stopAutoTrain();
      const inDim = state.analysis ? state.analysis.inputDim : 1;
      const outDim = state.analysis ? state.analysis.outputDim : 1;
      const last = state.samples[state.samples.length - 1];
      const newX = last
        ? last.x.map((v) => Math.round((v + (Math.random() - 0.5) * 0.6) * 100) / 100)
        : new Array(inDim).fill(0);
      const newY = last ? last.y.slice() : new Array(outDim).fill(0);
      state.samples.push({ x: newX, y: newY });
      state.inspectedSampleIdx = state.samples.length - 1;
      runForwardOnly();
      renderDataTable();
    });

    btnClearSamples.addEventListener('click', () => {
      stopAutoTrain();
      const inDim = state.analysis ? state.analysis.inputDim : 1;
      const outDim = state.analysis ? state.analysis.outputDim : 1;
      const first = state.samples[0];
      state.samples = [
        {
          x: first ? first.x.slice(0, inDim) : new Array(inDim).fill(0.5),
          y: first ? first.y.slice(0, outDim) : new Array(outDim).fill(1)
        }
      ];
      state.inspectedSampleIdx = 0;
      runForwardOnly();
      renderDataTable();
    });

    // Batch Import Modal
    function openBatchModal() {
      stopAutoTrain();
      const inDim = state.analysis ? state.analysis.inputDim : 1;
      const outDim = state.analysis ? state.analysis.outputDim : 1;
      batchModalHelp.textContent = `当前网络需要每行 ${inDim + outDim} 个数字：前 ${inDim} 列为输入 x，后 ${outDim} 列为目标 y（用逗号或空格分隔）。`;
      batchTextarea.value = state.samples.map((s) => [...s.x, ...s.y].join(', ')).join('\n');
      batchModalError.hidden = true;
      batchModal.hidden = false;
      batchTextarea.focus();
    }

    function closeBatchModal() {
      batchModal.hidden = true;
    }

    btnBatchImport.addEventListener('click', openBatchModal);
    btnCloseBatchModal.addEventListener('click', closeBatchModal);
    btnCancelBatch.addEventListener('click', closeBatchModal);
    batchModal.addEventListener('click', (e) => {
      if (e.target === batchModal) closeBatchModal();
    });

    btnApplyBatch.addEventListener('click', () => {
      const inDim = state.analysis ? state.analysis.inputDim : 1;
      const outDim = state.analysis ? state.analysis.outputDim : 1;
      const expected = inDim + outDim;
      const lines = batchTextarea.value
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0 && !l.startsWith('#'));

      if (lines.length === 0) {
        batchModalError.textContent = '请至少输入一条有效数据。';
        batchModalError.hidden = false;
        return;
      }

      const parsed = [];
      for (let i = 0; i < lines.length; i++) {
        const parts = lines[i].split(/[,\s;]+/).filter(Boolean).map(Number);
        if (parts.length !== expected || parts.some((v) => !Number.isFinite(v))) {
          batchModalError.textContent = `第 ${i + 1} 行格式错误：需要 ${expected} 个数字（当前读取到 ${parts.length} 个）。`;
          batchModalError.hidden = false;
          return;
        }
        parsed.push({
          x: parts.slice(0, inDim),
          y: parts.slice(inDim, expected)
        });
      }

      state.samples = parsed;
      state.inspectedSampleIdx = 0;
      closeBatchModal();
      runForwardOnly();
      renderDataTable();
    });

    // Re-render canvases cleanly on window resize
    window.addEventListener('resize', () => {
      visualizer.render(state);
      visualizer.renderLossChart(state.lossHistory);
    });

    // Boot default preset!
    loadPreset('2d-xor');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
})(typeof window !== 'undefined' ? window : globalThis);
