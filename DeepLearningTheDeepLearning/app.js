(function (global) {
  'use strict';

  const NNLab = (global.NNLab = global.NNLab || {});

  let uidCounter = 1;
  function nextId(prefix) {
    uidCounter += 1;
    return `${prefix}_${Date.now().toString(36)}_${uidCounter}`;
  }

  const SUP_MAP = {
    '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
    '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
    '+': '⁺', '-': '⁻', '(': '⁽', ')': '⁾', '×': 'ˣ',
    n: 'ⁿ', K: 'ᴷ', P: 'ᴾ', T: 'ᵀ'
  };
  const SUB_MAP = {
    '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄',
    '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉'
  };

  function toSup(val) {
    return String(val).replace(/[0-9+\-()×nKPT]/g, (ch) => SUP_MAP[ch] || ch);
  }

  function toSub(val) {
    return String(val).replace(/[0-9]/g, (ch) => SUB_MAP[ch] || ch);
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

  function createFormulaBox(labelText, lines) {
    const section = document.createElement('div');
    section.className = 'formula-section';

    const title = document.createElement('h3');
    title.className = 'inspector-subheading';
    title.textContent = labelText || '公式';
    section.appendChild(title);

    const box = document.createElement('div');
    box.className = 'formula-box';

    const wrap = document.createElement('div');
    wrap.className = 'formula-lines';

    for (const item of lines) {
      const lineEl = document.createElement('div');
      lineEl.className = 'formula-line';
      if (global.katex && typeof global.katex.render === 'function') {
        try {
          global.katex.render(item.tex, lineEl, {
            displayMode: false,
            throwOnError: false
          });
        } catch (_) {
          lineEl.innerHTML = `<span class="formula-fallback">${item.fallback}</span>`;
        }
      } else {
        lineEl.innerHTML = `<span class="formula-fallback">${item.fallback}</span>`;
      }
      wrap.appendChild(lineEl);
    }

    box.appendChild(wrap);
    section.appendChild(box);
    return section;
  }

  function initApp() {
    // DOM References
    const projectNameText = document.getElementById('projectNameText');
    const btnEditProjectName = document.getElementById('btnEditProjectName');
    const projectNameInput = document.getElementById('projectNameInput');
    const btnOpenPresetModal = document.getElementById('btnOpenPresetModal');
    const btnDownloadProject = document.getElementById('btnDownloadProject');
    const btnLoadProject = document.getElementById('btnLoadProject');
    const btnOpenPromptModal = document.getElementById('btnOpenPromptModal');
    const projectFileInput = document.getElementById('projectFileInput');
    const projectToast = document.getElementById('projectToast');
    const presetModal = document.getElementById('presetModal');
    const presetModalList = document.getElementById('presetModalList');
    const btnClosePresetModal = document.getElementById('btnClosePresetModal');
    const promptModal = document.getElementById('promptModal');
    const btnClosePromptModal = document.getElementById('btnClosePromptModal');
    const toggleIncludeProjectJson = document.getElementById('toggleIncludeProjectJson');
    const aiPromptInput = document.getElementById('aiPromptInput');
    const promptPreviewDetails = document.getElementById('promptPreviewDetails');
    const promptPreviewCode = document.getElementById('promptPreviewCode');
    const btnClearPromptInput = document.getElementById('btnClearPromptInput');
    const btnCopyPrompt = document.getElementById('btnCopyPrompt');
    const btnForward = document.getElementById('btnForward');
    const btnBackward = document.getElementById('btnBackward');
    const btnUpdate = document.getElementById('btnUpdate');
    const btnAutoTrain = document.getElementById('btnAutoTrain');
    const btnResetWeights = document.getElementById('btnResetWeights');
    const lrInput = document.getElementById('lrInput');
    const toggleSgdMode = document.getElementById('toggleSgdMode');

    const modulePalette = document.getElementById('modulePalette');
    const dataCountVal = document.getElementById('dataCountVal');
    const dataDimMapVal = document.getElementById('dataDimMapVal');
    const dataTable = document.getElementById('dataTable');
    const btnAddSample = document.getElementById('btnAddSample');
    const btnOpenGaussModal = document.getElementById('btnOpenGaussModal');
    const btnBatchImport = document.getElementById('btnBatchImport');
    const btnClearSamples = document.getElementById('btnClearSamples');

    // Gaussian Sampling Modal
    const gaussModal = document.getElementById('gaussModal');
    const gaussDimBadge = document.getElementById('gaussDimBadge');
    const btnCloseGaussModal = document.getElementById('btnCloseGaussModal');
    const gaussCountInput = document.getElementById('gaussCountInput');
    const gaussCorrField = document.getElementById('gaussCorrField');
    const gaussCorrInput = document.getElementById('gaussCorrInput');
    const gaussModeSelect = document.getElementById('gaussModeSelect');
    const gaussInputParams = document.getElementById('gaussInputParams');
    const gaussCouplingBlock = document.getElementById('gaussCouplingBlock');
    const btnRandGaussCoupling = document.getElementById('btnRandGaussCoupling');
    const gaussCouplingWrap = document.getElementById('gaussCouplingWrap');
    const gaussOutputTitle = document.getElementById('gaussOutputTitle');
    const gaussOutputParams = document.getElementById('gaussOutputParams');
    const gaussReplaceCheck = document.getElementById('gaussReplaceCheck');
    const btnCancelGauss = document.getElementById('btnCancelGauss');
    const btnRunGaussSample = document.getElementById('btnRunGaussSample');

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
      projectName: 'Multilayer Perceptron (MLP)',
      currentPresetId: 'mlp',
      graph: { nodes: [], edges: [] },
      analysis: null,
      samples: [], // Array<{ x: number[], d: number[] }>
      inspectedSampleIdx: 0,
      selectedNodeId: null,
      sgdMode: false,
      activeScope: { mode: 'batch', sampleIdx: 0 }, // 'batch' | 'sgd'
      activeActionKey: null, // 'batch:fwd' | 'batch:bwd' | 'batch:upd' | 'sgd:k:fwd|bwd|upd' | null
      pipelineStage: 'idle', // 'idle' | 'forwarded' | 'backwarded' | 'updated'
      lastForward: null,
      allPreds: null,
      epoch: 0,
      lossHistory: [] // Array<{ epoch: number, loss: number }>
    };

    // Row drag-reorder state
    let rowDrag = null;

    // Auto-save, auto-train & toast state
    let autoSaveTimer = null;
    let autoSaveSuspended = false;
    let toastTimer = null;
    let autoTrainTimer = null;
    let isAutoTraining = false;

    function stopAutoTrain(flushSave) {
      const wasRunning = isAutoTraining;
      isAutoTraining = false;
      if (autoTrainTimer) {
        clearTimeout(autoTrainTimer);
        autoTrainTimer = null;
      }
      if (btnAutoTrain) {
        btnAutoTrain.classList.remove('is-running');
        btnAutoTrain.textContent = '持续更新';
      }
      if (wasRunning && flushSave) {
        saveAutoSaveNow();
      }
    }

    function scheduleAutoTrainTick() {
      if (!isAutoTraining) return;
      autoTrainTimer = setTimeout(() => {
        autoTrainTimer = null;
        if (!isAutoTraining) return;
        const ok = runBatchUpdate(false);
        const lossOk = state.lastForward && Number.isFinite(state.lastForward.batchLoss);
        if (!ok || !lossOk) {
          stopAutoTrain(true);
          return;
        }
        scheduleAutoTrainTick();
      }, 55);
    }

    function startAutoTrain() {
      if (isAutoTraining) return;
      state.analysis = NNLab.Engine.analyzeGraph(state.graph);
      if (!state.analysis.validTrain) return;
      state.activeActionKey = null;
      isAutoTraining = true;
      btnAutoTrain.classList.add('is-running');
      btnAutoTrain.textContent = '暂停更新';
      const ok = runBatchUpdate(false);
      if (!ok) {
        stopAutoTrain(true);
        return;
      }
      scheduleAutoTrainTick();
    }

    function toggleAutoTrain() {
      if (isAutoTraining) {
        stopAutoTrain(true);
      } else {
        startAutoTrain();
      }
    }

    function showToast(msg, isError) {
      if (!projectToast) return;
      projectToast.textContent = msg;
      projectToast.classList.toggle('is-error', Boolean(isError));
      projectToast.hidden = false;
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        projectToast.hidden = true;
        toastTimer = null;
      }, isError ? 3600 : 2200);
    }

    function buildProjectSnapshot() {
      return NNLab.Project.serializeProject(state, {
        lr: getLearningRate(),
        showWeightLabels: toggleWeightLabels.checked,
        showGradLabels: toggleGradLabels.checked,
        visualizer: visualizer.getSettings()
      });
    }

    function saveAutoSaveNow() {
      if (autoSaveSuspended) return;
      if (autoSaveTimer) {
        clearTimeout(autoSaveTimer);
        autoSaveTimer = null;
      }
      NNLab.Project.saveToStorage(buildProjectSnapshot());
    }

    function scheduleAutoSave() {
      if (autoSaveSuspended) return;
      if (autoSaveTimer) clearTimeout(autoSaveTimer);
      autoSaveTimer = setTimeout(() => {
        autoSaveTimer = null;
        NNLab.Project.saveToStorage(buildProjectSnapshot());
      }, 220);
    }

    // Initialize Visualizer
    const visualizer = NNLab.Visualizer.createVisualizer({
      vizCanvas: document.getElementById('vizCanvas'),
      lossCanvas: document.getElementById('lossCanvas'),
      dimSwitchEl: document.getElementById('vizDimSwitch'),
      viewSwitchEl: document.getElementById('vizViewSwitch'),
      resetCamBtn: document.getElementById('btnResetCamera'),
      projectionPanelEl: document.getElementById('vizProjectionPanel'),
      axisSelectorsEl: document.getElementById('vizAxisSelectors'),
      otherDimsFormEl: document.getElementById('vizOtherDimsForm'),
      slicePickerWrapEl: document.getElementById('vizSlicePickerWrap'),
      slicePickerCanvas: document.getElementById('slicePickerCanvas'),
      onAdd1DPoint(xVal, dVal) {
        state.samples.push({ x: [xVal], d: [dVal] });
        state.inspectedSampleIdx = state.samples.length - 1;
        runBatchForward();
        renderDataTable();
      },
      onSettingsChange() {
        scheduleAutoSave();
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
            scheduleAutoSave();
          }
        },
        onLayoutChanged() {
          scheduleAutoSave();
        },
        onDropNewNode(spec, x, y) {
          const node = createNodeFromSpec(spec, x, y);
          state.graph.nodes.push(node);
          state.selectedNodeId = node.id;
          onTopologyChanged();
        },
        onConnect(fromId, toId) {
          const fromNode = state.graph.nodes.find((n) => n.id === fromId);
          const toNode = state.graph.nodes.find((n) => n.id === toId);
          if (!fromNode || !toNode || fromId === toId) return;
          if (fromNode.type === 'loss' || toNode.type === 'input') return;

          state.graph.edges = state.graph.edges.filter((e) => e.from !== fromId && e.to !== toId);
          state.graph.edges.push({ id: nextId('e'), from: fromId, to: toId });
          onTopologyChanged();
        },
        onDisconnect(edgeId) {
          state.graph.edges = state.graph.edges.filter((e) => e.id !== edgeId);
          onTopologyChanged();
        },
        onDeleteNode(nodeId) {
          state.graph.nodes = state.graph.nodes.filter((n) => n.id !== nodeId);
          state.graph.edges = state.graph.edges.filter((e) => e.from !== nodeId && e.to !== nodeId);
          if (state.selectedNodeId === nodeId) {
            state.selectedNodeId = state.graph.nodes[0] ? state.graph.nodes[0].id : null;
          }
          onTopologyChanged();
        },
        onChangeNodeDim(nodeId, delta) {
          const node = state.graph.nodes.find((n) => n.id === nodeId);
          if (!node) return;
          if (node.type === 'input') {
            const nextDim = Math.max(1, (node.dim || 1) + delta);
            if (nextDim === node.dim) return;
            node.dim = nextDim;
          } else if (node.type === 'dense') {
            const nextOut = Math.max(1, (node.outDim || 1) + delta);
            if (nextOut === node.outDim) return;
            NNLab.Engine.resizeDenseParams(node, node.inDim || 1, nextOut);
          }
          onTopologyChanged();
        },
        onChangeNodeOption(nodeId, key, val) {
          const node = state.graph.nodes.find((n) => n.id === nodeId);
          if (!node) return;
          if (key === 'leakySlope') {
            const num = Number(val);
            node.leakySlope = Number.isFinite(num) && num >= 0 ? num : 0;
            runBatchForward();
            graphUI.rebuild(state);
            renderInspector();
            scheduleAutoSave();
            return;
          }
          node[key] = val;
          if (key === 'activation' && val === 'leaky_relu' && !(Number.isFinite(node.leakySlope) && node.leakySlope >= 0)) {
            node.leakySlope = 0.01;
          }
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
        const act = spec.activation || 'sigmoid';
        const actNode = {
          id,
          type: 'activation',
          x,
          y,
          activation: act,
          dim: state.analysis ? state.analysis.outputDim : 1,
          runtime: null
        };
        if (act === 'leaky_relu') {
          actNode.leakySlope = 0.01;
        }
        return actNode;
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
      const analysis = state.analysis;
      let x = 80;
      let y = 140;
      let attachAfter = null;

      if (analysis && analysis.chain.length > 0) {
        const lastNode = analysis.chain[analysis.chain.length - 1];
        if (spec.type !== 'loss' && spec.type !== 'input' && lastNode.type === 'loss' && analysis.chain.length >= 2) {
          const prevNode = analysis.chain[analysis.chain.length - 2];
          x = Math.round((prevNode.x + lastNode.x) * 0.5);
          y = prevNode.y;
          const node = createNodeFromSpec(spec, x, y);
          state.graph.nodes.push(node);
          state.graph.edges = state.graph.edges.filter((e) => !(e.from === prevNode.id && e.to === lastNode.id));
          state.graph.edges.push({ id: nextId('e'), from: prevNode.id, to: node.id });
          state.graph.edges.push({ id: nextId('e'), from: node.id, to: lastNode.id });
          lastNode.x += 250;
          state.selectedNodeId = node.id;
          onTopologyChanged();
          graphUI.autoLayout(state);
          return;
        }

        if (spec.type !== 'input' && lastNode.type !== 'loss') {
          attachAfter = lastNode;
          x = lastNode.x + 280;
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
        state.samples = [{ x: new Array(inDim).fill(0.5), d: new Array(outDim).fill(0.5) }];
      }

      for (const s of state.samples) {
        if (!Array.isArray(s.d)) s.d = Array.isArray(s.y) ? s.y.slice() : [];
        while (s.x.length < inDim) s.x.push(0);
        if (s.x.length > inDim) s.x.length = inDim;

        while (s.d.length < outDim) s.d.push(0);
        if (s.d.length > outDim) s.d.length = outDim;
      }

      state.inspectedSampleIdx = clamp(state.inspectedSampleIdx, 0, state.samples.length - 1);
    }

    function recordLossPoint(epoch, loss) {
      if (!Number.isFinite(loss)) return;
      state.lossHistory.push({ epoch, loss });
      if (state.lossHistory.length > 360) {
        let minIdx = 0;
        for (let i = 1; i < state.lossHistory.length; i++) {
          if (state.lossHistory[i].loss < state.lossHistory[minIdx].loss) minIdx = i;
        }
        if (minIdx === 0) {
          state.lossHistory.splice(1, 1);
        } else {
          state.lossHistory.shift();
        }
      }
    }

    function computeAllPredictions(analysis) {
      if (!analysis || !analysis.validForward) return null;
      return state.samples.map((s) => NNLab.Engine.predictPoint(analysis, s.x));
    }

    function getLearningRate() {
      const v = parseFloat(lrInput.value);
      return Number.isFinite(v) && v > 0 ? v : 0.1;
    }

    function clearDenseGrads() {
      for (const n of state.graph.nodes) {
        if (n.type === 'dense') {
          n.gradW = null;
          n.gradB = null;
        }
      }
    }

    // ==================== CORE SIMULATION ACTIONS (GD / BATCH) ====================
    function onTopologyChanged() {
      stopAutoTrain(false);
      state.analysis = NNLab.Engine.analyzeGraph(state.graph);
      syncSamplesToDimensions();
      NNLab.Engine.clearRuntime(state.graph);
      state.activeScope = { mode: 'batch', sampleIdx: state.inspectedSampleIdx };
      state.activeActionKey = null;
      state.pipelineStage = 'idle';
      state.lastForward = null;
      state.allPreds = null;
      state.lossHistory = [];
      state.epoch = 0;

      if (state.analysis.validForward) {
        state.lastForward = NNLab.Engine.forward(state.graph, state.samples, state.analysis);
        state.allPreds = state.lastForward ? state.lastForward.predictions : null;
        state.pipelineStage = 'forwarded';
      }

      graphUI.rebuild(state);
      renderDataTable();
      renderInspector();
      updateControlsState();
      visualizer.render(state);
      visualizer.renderLossChart(state.lossHistory);
      scheduleAutoSave();
    }

    function runBatchForward(fromUserClick) {
      state.analysis = NNLab.Engine.analyzeGraph(state.graph);
      if (!state.analysis.validForward) {
        updateControlsState();
        return false;
      }
      clearDenseGrads();
      state.activeScope = { mode: 'batch', sampleIdx: state.inspectedSampleIdx };
      if (fromUserClick) state.activeActionKey = 'batch:fwd';
      state.lastForward = NNLab.Engine.forward(state.graph, state.samples, state.analysis);
      state.allPreds = state.lastForward ? state.lastForward.predictions : null;
      state.pipelineStage = 'forwarded';

      graphUI.refreshValues(state);
      updateDataTablePredictions();
      renderInspector();
      updateControlsState();
      visualizer.render(state);
      scheduleAutoSave();
      return true;
    }

    function runBatchBackward(fromUserClick) {
      state.analysis = NNLab.Engine.analyzeGraph(state.graph);
      if (!state.analysis.lossNode) {
        updateControlsState();
        return false;
      }
      const needFreshFwd =
        !state.lastForward ||
        state.activeScope.mode !== 'batch' ||
        state.pipelineStage === 'idle' ||
        state.pipelineStage === 'updated';

      if (needFreshFwd) {
        state.activeScope = { mode: 'batch', sampleIdx: state.inspectedSampleIdx };
        state.lastForward = NNLab.Engine.forward(state.graph, state.samples, state.analysis);
        state.allPreds = state.lastForward ? state.lastForward.predictions : null;
      }

      NNLab.Engine.backward(state.graph, state.samples, state.lastForward);
      state.pipelineStage = 'backwarded';
      if (fromUserClick) state.activeActionKey = 'batch:bwd';
      graphUI.refreshValues(state);
      renderInspector();
      updateControlsState();
      return true;
    }

    function runBatchUpdate(fromUserClick) {
      state.analysis = NNLab.Engine.analyzeGraph(state.graph);
      if (!state.analysis.validTrain) return false;
      if (state.pipelineStage !== 'backwarded' || state.activeScope.mode !== 'batch') {
        if (!runBatchBackward(false)) return false;
      }
      const alpha = getLearningRate();
      NNLab.Engine.updateWeights(state.graph, alpha, state.analysis);
      state.epoch += 1;

      const freshFwd = NNLab.Engine.forward(state.graph, state.samples, state.analysis);
      state.lastForward = freshFwd;
      state.allPreds = freshFwd ? freshFwd.predictions : null;
      if (freshFwd && Number.isFinite(freshFwd.batchLoss)) {
        recordLossPoint(state.epoch, freshFwd.batchLoss);
      }
      state.pipelineStage = 'updated';
      if (fromUserClick) state.activeActionKey = 'batch:upd';

      graphUI.refreshValues(state);
      updateDataTablePredictions();
      renderInspector();
      updateControlsState();
      visualizer.render(state);
      visualizer.renderLossChart(state.lossHistory);
      scheduleAutoSave();
      return true;
    }

    // ==================== SINGLE-SAMPLE SGD STEP CONTROLS ====================
    function runSgdForward(sampleIdx) {
      stopAutoTrain(false);
      state.analysis = NNLab.Engine.analyzeGraph(state.graph);
      const sample = state.samples[sampleIdx];
      if (!state.analysis.validForward || !sample) return false;

      clearDenseGrads();
      state.inspectedSampleIdx = sampleIdx;
      state.activeScope = { mode: 'sgd', sampleIdx };
      state.activeActionKey = `sgd:${sampleIdx}:fwd`;
      state.lastForward = NNLab.Engine.forward(state.graph, [sample], state.analysis);
      state.allPreds = computeAllPredictions(state.analysis);
      state.pipelineStage = 'forwarded';

      graphUI.refreshValues(state);
      renderDataTable();
      renderInspector();
      updateControlsState();
      visualizer.render(state);
      return true;
    }

    function runSgdBackward(sampleIdx, fromUserClick) {
      if (fromUserClick !== false) stopAutoTrain(false);
      state.analysis = NNLab.Engine.analyzeGraph(state.graph);
      const sample = state.samples[sampleIdx];
      if (!state.analysis.lossNode || !sample) return false;

      const needFreshFwd =
        !state.lastForward ||
        state.activeScope.mode !== 'sgd' ||
        state.activeScope.sampleIdx !== sampleIdx ||
        state.pipelineStage === 'idle' ||
        state.pipelineStage === 'updated';

      state.inspectedSampleIdx = sampleIdx;
      state.activeScope = { mode: 'sgd', sampleIdx };
      if (needFreshFwd) {
        state.lastForward = NNLab.Engine.forward(state.graph, [sample], state.analysis);
        state.allPreds = computeAllPredictions(state.analysis);
      }

      NNLab.Engine.backward(state.graph, [sample], state.lastForward);
      state.pipelineStage = 'backwarded';
      if (fromUserClick !== false) state.activeActionKey = `sgd:${sampleIdx}:bwd`;

      graphUI.refreshValues(state);
      renderDataTable();
      renderInspector();
      updateControlsState();
      return true;
    }

    function runSgdUpdate(sampleIdx) {
      stopAutoTrain(false);
      state.analysis = NNLab.Engine.analyzeGraph(state.graph);
      const sample = state.samples[sampleIdx];
      if (!state.analysis.validTrain || !sample) return false;

      if (
        state.pipelineStage !== 'backwarded' ||
        state.activeScope.mode !== 'sgd' ||
        state.activeScope.sampleIdx !== sampleIdx
      ) {
        if (!runSgdBackward(sampleIdx, false)) return false;
      }

      const alpha = getLearningRate();
      NNLab.Engine.updateWeights(state.graph, alpha, state.analysis);
      state.epoch += 1;

      const batchCheck = NNLab.Engine.forward(state.graph, state.samples, state.analysis);
      state.allPreds = batchCheck ? batchCheck.predictions : null;
      if (batchCheck && Number.isFinite(batchCheck.batchLoss)) {
        recordLossPoint(state.epoch, batchCheck.batchLoss);
      }

      state.inspectedSampleIdx = sampleIdx;
      state.activeScope = { mode: 'sgd', sampleIdx };
      state.activeActionKey = `sgd:${sampleIdx}:upd`;
      state.lastForward = NNLab.Engine.forward(state.graph, [sample], state.analysis);
      state.pipelineStage = 'updated';

      graphUI.refreshValues(state);
      renderDataTable();
      renderInspector();
      updateControlsState();
      visualizer.render(state);
      visualizer.renderLossChart(state.lossHistory);
      scheduleAutoSave();
      return true;
    }

    function updateControlsState() {
      const info = state.analysis;
      const canFwd = Boolean(info && info.validForward);
      const canBwd = Boolean(info && info.lossNode && info.validForward);
      const canTrain = Boolean(info && info.validTrain);
      const hasDense = Boolean(state.graph && state.graph.nodes.some((n) => n.type === 'dense'));

      btnForward.disabled = !canFwd;
      btnBackward.disabled = !canBwd;
      btnUpdate.disabled = !canTrain;
      btnAutoTrain.disabled = !canTrain;
      if (btnResetWeights) btnResetWeights.disabled = !hasDense;
      if (!canTrain && isAutoTraining) {
        stopAutoTrain(true);
      }

      btnForward.classList.toggle('is-lit', state.activeActionKey === 'batch:fwd');
      btnBackward.classList.toggle('is-lit', state.activeActionKey === 'batch:bwd');
      btnUpdate.classList.toggle('is-lit', state.activeActionKey === 'batch:upd');

      dataTable.querySelectorAll('.btn-row-step').forEach((btn) => {
        btn.classList.toggle('is-lit', btn.dataset.actionKey === state.activeActionKey);
      });
    }

    // ==================== ADD SAMPLE HELPER ====================
    function addOneSample() {
      const inDim = state.analysis ? state.analysis.inputDim : 1;
      const outDim = state.analysis ? state.analysis.outputDim : 1;
      const last = state.samples[state.samples.length - 1];
      const newX = last
        ? last.x.map((v) => Math.round((v + (Math.random() - 0.5) * 0.6) * 100) / 100)
        : new Array(inDim).fill(0);
      const newD = last ? last.d.slice() : new Array(outDim).fill(0);
      state.samples.push({ x: newX, d: newD });
      state.inspectedSampleIdx = state.samples.length - 1;
      runBatchForward();
      renderDataTable();
    }

    // ==================== DATA TABLE & ROW DRAG REORDER ====================
    function clearRowDropClasses() {
      dataTable.querySelectorAll('tbody tr').forEach((tr) => {
        tr.classList.remove('drop-before', 'drop-after', 'is-dragging-row');
      });
    }

    window.addEventListener('pointermove', (e) => {
      if (!rowDrag) return;
      const rows = Array.from(dataTable.querySelectorAll('tbody tr'));
      rows.forEach((tr) => tr.classList.remove('drop-before', 'drop-after'));

      let targetIdx = rowDrag.fromIdx;
      let placeAfter = false;

      for (let i = 0; i < rows.length; i++) {
        const rect = rows[i].getBoundingClientRect();
        if (e.clientY >= rect.top && e.clientY <= rect.bottom) {
          targetIdx = i;
          placeAfter = e.clientY > rect.top + rect.height * 0.5;
          break;
        }
        if (i === 0 && e.clientY < rect.top) {
          targetIdx = 0;
          placeAfter = false;
          break;
        }
        if (i === rows.length - 1 && e.clientY > rect.bottom) {
          targetIdx = rows.length - 1;
          placeAfter = true;
        }
      }

      rowDrag.targetIdx = targetIdx;
      rowDrag.placeAfter = placeAfter;
      if (rows[targetIdx]) {
        rows[targetIdx].classList.add(placeAfter ? 'drop-after' : 'drop-before');
      }
    });

    function finishRowDrag() {
      if (!rowDrag) return;
      const { fromIdx, targetIdx, placeAfter } = rowDrag;
      rowDrag = null;
      clearRowDropClasses();

      let insertIdx = targetIdx + (placeAfter ? 1 : 0);
      if (insertIdx > fromIdx) insertIdx -= 1;
      insertIdx = clamp(insertIdx, 0, state.samples.length - 1);

      if (insertIdx !== fromIdx) {
        const inspectedObj = state.samples[state.inspectedSampleIdx];
        const [moved] = state.samples.splice(fromIdx, 1);
        state.samples.splice(insertIdx, 0, moved);
        state.inspectedSampleIdx = Math.max(0, state.samples.indexOf(inspectedObj));
        runBatchForward();
        renderDataTable();
      }
    }

    window.addEventListener('pointerup', finishRowDrag);
    window.addEventListener('pointercancel', finishRowDrag);

    function renderDataTable() {
      const inDim = state.analysis ? state.analysis.inputDim : 1;
      const outDim = state.analysis ? state.analysis.outputDim : 1;
      const canFwd = Boolean(state.analysis && state.analysis.validForward);
      const canBwd = Boolean(state.analysis && state.analysis.lossNode && state.analysis.validForward);
      const canTrain = Boolean(state.analysis && state.analysis.validTrain);

      dataCountVal.textContent = String(state.samples.length);
      dataDimMapVal.textContent = `${inDim}→${outDim}`;

      const thead = dataTable.querySelector('thead');
      const tbody = dataTable.querySelector('tbody');

      let headHtml = '<tr><th>p</th>';
      for (let i = 0; i < inDim; i++) headHtml += `<th class="col-x">${inDim === 1 ? 'x' : `x${i + 1}`}</th>`;
      for (let k = 0; k < outDim; k++) headHtml += `<th class="col-y">${outDim === 1 ? 'd' : `d${k + 1}`}</th>`;
      for (let k = 0; k < outDim; k++) headHtml += `<th class="col-pred">${outDim === 1 ? 'y' : `y${k + 1}`}</th>`;
      headHtml += '<th></th></tr>';
      thead.innerHTML = headHtml;

      tbody.innerHTML = '';
      const preds = state.allPreds;

      state.samples.forEach((sample, rowIdx) => {
        const tr = document.createElement('tr');
        if (rowIdx === state.inspectedSampleIdx) tr.classList.add('is-inspected');

        tr.addEventListener('click', () => {
          state.inspectedSampleIdx = rowIdx;
          if (state.activeScope.mode === 'sgd' && state.activeScope.sampleIdx !== rowIdx) {
            runBatchForward();
          }
          tbody.querySelectorAll('tr').forEach((r, i) => r.classList.toggle('is-inspected', i === rowIdx));
          graphUI.refreshValues(state);
          visualizer.render(state);
          renderInspector();
          scheduleAutoSave();
        });

        // Draggable index handle
        const tdIdx = document.createElement('td');
        tdIdx.className = 'data-idx';
        tdIdx.textContent = String(rowIdx + 1);
        tdIdx.title = '按住上下拖动可调整顺序';
        tdIdx.addEventListener('pointerdown', (e) => {
          if (e.button !== 0 || state.samples.length <= 1) return;
          e.preventDefault();
          e.stopPropagation();
          rowDrag = { fromIdx: rowIdx, targetIdx: rowIdx, placeAfter: false };
          tr.classList.add('is-dragging-row');
        });
        tr.appendChild(tdIdx);

        // Input x cells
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
            runBatchForward();
          });
          td.appendChild(inp);
          tr.appendChild(td);
        }

        // Desired output d cells
        for (let k = 0; k < outDim; k++) {
          const td = document.createElement('td');
          const inp = document.createElement('input');
          inp.type = 'number';
          inp.step = '0.1';
          inp.className = 'data-input';
          inp.value = String(sample.d[k]);
          inp.addEventListener('click', (e) => e.stopPropagation());
          inp.addEventListener('change', () => {
            const val = parseFloat(inp.value);
            sample.d[k] = Number.isFinite(val) ? val : 0;
            runBatchForward();
          });
          td.appendChild(inp);
          tr.appendChild(td);
        }

        // Live network output y1, y2, ... cells
        const pVec = preds && preds[rowIdx] ? preds[rowIdx] : null;
        for (let k = 0; k < outDim; k++) {
          const tdPred = document.createElement('td');
          tdPred.className = 'data-pred';
          tdPred.dataset.predRow = String(rowIdx);
          tdPred.dataset.predCol = String(k);
          tdPred.textContent = pVec && Number.isFinite(pVec[k]) ? pVec[k].toFixed(2) : '—';
          tr.appendChild(tdPred);
        }

        // Operations cell: [前向][反向][更新] (only when SGD checked) + Delete
        const tdOps = document.createElement('td');
        const opsWrap = document.createElement('div');
        opsWrap.className = 'row-ops';

        if (state.sgdMode) {
          const fwdKey = `sgd:${rowIdx}:fwd`;
          const bwdKey = `sgd:${rowIdx}:bwd`;
          const updKey = `sgd:${rowIdx}:upd`;

          const bFwd = document.createElement('button');
          bFwd.type = 'button';
          bFwd.className = 'btn-row-step step-fwd';
          bFwd.dataset.actionKey = fwdKey;
          bFwd.textContent = '前向';
          bFwd.disabled = !canFwd;
          if (state.activeActionKey === fwdKey) bFwd.classList.add('is-lit');
          bFwd.addEventListener('click', (e) => {
            e.stopPropagation();
            runSgdForward(rowIdx);
          });

          const bBwd = document.createElement('button');
          bBwd.type = 'button';
          bBwd.className = 'btn-row-step step-bwd';
          bBwd.dataset.actionKey = bwdKey;
          bBwd.textContent = '反向';
          bBwd.disabled = !canBwd;
          if (state.activeActionKey === bwdKey) bBwd.classList.add('is-lit');
          bBwd.addEventListener('click', (e) => {
            e.stopPropagation();
            runSgdBackward(rowIdx, true);
          });

          const bUpd = document.createElement('button');
          bUpd.type = 'button';
          bUpd.className = 'btn-row-step step-upd';
          bUpd.dataset.actionKey = updKey;
          bUpd.textContent = '更新';
          bUpd.disabled = !canTrain;
          if (state.activeActionKey === updKey) bUpd.classList.add('is-lit');
          bUpd.addEventListener('click', (e) => {
            e.stopPropagation();
            runSgdUpdate(rowIdx);
          });

          opsWrap.appendChild(bFwd);
          opsWrap.appendChild(bBwd);
          opsWrap.appendChild(bUpd);
        }

        const btnDel = document.createElement('button');
        btnDel.type = 'button';
        btnDel.className = 'btn-row-del';
        btnDel.title = '删除该样本';
        btnDel.textContent = '×';
        btnDel.addEventListener('click', (e) => {
          e.stopPropagation();
          if (state.samples.length <= 1) return;
          state.samples.splice(rowIdx, 1);
          state.inspectedSampleIdx = clamp(state.inspectedSampleIdx, 0, state.samples.length - 1);
          runBatchForward();
          renderDataTable();
        });

        opsWrap.appendChild(btnDel);
        tdOps.appendChild(opsWrap);
        tr.appendChild(tdOps);

        tbody.appendChild(tr);
      });
    }

    function updateDataTablePredictions() {
      const preds = state.allPreds;
      dataTable.querySelectorAll('td[data-pred-row]').forEach((td) => {
        const idx = parseInt(td.dataset.predRow, 10);
        const col = parseInt(td.dataset.predCol, 10) || 0;
        const pVec = preds && preds[idx] ? preds[idx] : null;
        td.textContent = pVec && Number.isFinite(pVec[col]) ? pVec[col].toFixed(2) : '—';
      });
    }

    // ==================== RIGHT MODULE INSPECTOR (ALIGNED WITH LECTURE 1-4 NOTATION) ====================
    function renderInspector() {
      const node = state.graph.nodes.find((n) => n.id === state.selectedNodeId);
      if (!node) {
        inspectorTitle.textContent = '积木详解';
        inspectorSubtitle.textContent = '点击画布中任意模块查看公式、权重与梯度';
        inspectorBody.innerHTML =
          '<div class="inspector-note">点击画布中的任意模块即可查看其公式、内部权重矩阵与梯度数值。</div>';
        return;
      }

      inspectorBody.innerHTML = '';
      const isSgd = state.activeScope.mode === 'sgd';
      const sampleIdx = isSgd
        ? clamp(state.activeScope.sampleIdx || 0, 0, Math.max(0, state.samples.length - 1))
        : clamp(state.inspectedSampleIdx, 0, Math.max(0, state.samples.length - 1));
      const rt = node.runtime;
      const rtLen = rt && (rt.outputs || rt.inputs) ? (rt.outputs || rt.inputs).length : 0;
      const rtIdx = rtLen > 0 ? clamp(isSgd ? 0 : sampleIdx, 0, rtLen - 1) : 0;

      if (node.type === 'input') {
        inspectorTitle.textContent = `积木详解：输入层 (n = ${node.dim})`;
        inspectorSubtitle.textContent = `当前查看样本 p = ${sampleIdx + 1}`;

        inspectorBody.appendChild(
          createFormulaBox('公式', [
            {
              tex: `\\mathbf{x}_p = (x_1, \\dots, x_{${node.dim}})^\\top \\in \\mathbb{R}^{${node.dim}}`,
              fallback: `<b>x</b>ₚ = (x₁, …, x${toSub(node.dim)})ᵀ ∈ ℝ${toSup(node.dim)}`
            },
            {
              tex: `X = (\\mathbf{x}_1, \\dots, \\mathbf{x}_P)^\\top \\in \\mathbb{R}^{P \\times ${node.dim}}`,
              fallback: `X = (<b>x</b>₁, …, <b>x</b>ₚ)ᵀ ∈ ℝ${toSup(`P×${node.dim}`)}`
            }
          ])
        );

        const curX = rt && rt.outputs ? rt.outputs[rtIdx] : state.samples[sampleIdx]?.x;
        const curG = rt && rt.gradIn ? rt.gradIn[rtIdx] : null;
        if (curX) {
          const block = document.createElement('div');
          block.className = 'matrix-block';
          let html = `<h3>当前样本输入 (p = ${sampleIdx + 1})</h3><div class="matrix-table-wrap"><table class="matrix-table"><thead><tr><th>i</th><th>xᵢ</th><th>∇xᵢ J</th></tr></thead><tbody>`;
          for (let i = 0; i < curX.length; i++) {
            html += `<tr><td>x${i + 1}</td><td>${fmt(curX[i], 4)}</td><td style="color:#fbbf24">${curG ? fmtSigned(curG[i], 4) : '—'}</td></tr>`;
          }
          html += '</tbody></table></div>';
          block.innerHTML = html;
          inspectorBody.appendChild(block);
        }
      } else if (node.type === 'dense') {
        inspectorTitle.textContent = `积木详解：全连接层 (n=${node.inDim}→K=${node.outDim})`;
        inspectorSubtitle.textContent = `权重矩阵 W ∈ ℝ${toSup(`${node.inDim}×${node.outDim}`)} 与偏置 b ∈ ℝ${toSup(node.outDim)}`;

        const denseFormulas = isSgd
          ? [
              {
                tex: '\\mathbf{u}_p = W^\\top \\mathbf{x}_p + \\mathbf{b}, \\quad W = (\\mathbf{w}_1 \\cdots \\mathbf{w}_K) \\in \\mathbb{R}^{n \\times K}',
                fallback: '<b>u</b>ₚ = Wᵀ <b>x</b>ₚ + <b>b</b>,  W = (<b>w</b>₁ … <b>w</b>ₖ) ∈ ℝⁿˣᴷ'
              },
              {
                tex: '\\nabla_W J_p = \\mathbf{x}_p (\\nabla_{\\mathbf{u}_p} J_p)^\\top, \\quad \\nabla_{\\mathbf{b}} J_p = \\nabla_{\\mathbf{u}_p} J_p',
                fallback: '∇w Jₚ = <b>x</b>ₚ (∇ᵤ Jₚ)ᵀ,  ∇b Jₚ = ∇ᵤ Jₚ'
              },
              {
                tex: '\\nabla_{\\mathbf{x}_p} J_p = W \\nabla_{\\mathbf{u}_p} J_p, \\quad \\Delta W = -\\alpha \\nabla_W J_p',
                fallback: '∇ₓ Jₚ = W ∇ᵤ Jₚ,  ΔW = −α ∇w Jₚ'
              }
            ]
          : [
              {
                tex: '\\mathbf{u}_p = W^\\top \\mathbf{x}_p + \\mathbf{b}, \\quad U = XW + B \\in \\mathbb{R}^{P \\times K}',
                fallback: '<b>u</b>ₚ = Wᵀ <b>x</b>ₚ + <b>b</b>,  U = XW + B ∈ ℝᴾˣᴷ'
              },
              {
                tex: '\\nabla_W J = \\sum_{p=1}^{P} \\mathbf{x}_p (\\nabla_{\\mathbf{u}_p} J_p)^\\top = X^\\top \\nabla_U J, \\quad \\nabla_{\\mathbf{b}} J = \\sum_{p=1}^{P} \\nabla_{\\mathbf{u}_p} J_p',
                fallback: '∇w J = Σ <b>x</b>ₚ (∇ᵤ Jₚ)ᵀ = Xᵀ ∇ᴜ J,  ∇b J = Σ ∇ᵤ Jₚ'
              },
              {
                tex: '\\nabla_{\\mathbf{x}_p} J_p = W \\nabla_{\\mathbf{u}_p} J_p, \\quad \\Delta W = -\\alpha \\nabla_W J',
                fallback: '∇ₓ Jₚ = W ∇ᵤ Jₚ,  ΔW = −α ∇w J'
              }
            ];

        inspectorBody.appendChild(createFormulaBox('公式', denseFormulas));

        // Weight matrix table oriented as W in R^{n x K} (rows = x_1..x_n + bottom row 1 for b^T, cols = u_1..u_K)
        const block = document.createElement('div');
        block.className = 'matrix-block';
        const headerH3 = document.createElement('h3');
        headerH3.innerHTML = `<span>数值详表</span>`;
        block.appendChild(headerH3);

        const wrap = document.createElement('div');
        wrap.className = 'matrix-table-wrap';
        const table = document.createElement('table');
        table.className = 'matrix-table';

        let headHtml = '<thead><tr><th>输入\\节点</th>';
        for (let k = 0; k < node.outDim; k++) headHtml += `<th>u${k + 1} (<b>w</b>${k + 1})</th>`;
        headHtml += '</tr></thead>';
        table.innerHTML = headHtml;

        const tbody = document.createElement('tbody');
        for (let i = 0; i < node.inDim; i++) {
          const tr = document.createElement('tr');
          const th = document.createElement('th');
          th.textContent = `x${i + 1}`;
          tr.appendChild(th);

          for (let k = 0; k < node.outDim; k++) {
            const td = document.createElement('td');
            const w = node.weights[i][k];
            const gw = node.gradW && node.gradW[i] ? node.gradW[i][k] : null;
            const dw = node.deltaW && node.deltaW[i] ? node.deltaW[i][k] : null;

            const cell = document.createElement('div');
            cell.className = 'weight-cell';

            const wInp = document.createElement('input');
            wInp.type = 'number';
            wInp.step = '0.05';
            wInp.className = `weight-cell-input ${w >= 0 ? 'is-pos' : 'is-neg'}`;
            wInp.dataset.wCell = `${i}_${k}`;
            wInp.value = w.toFixed(3);
            wInp.addEventListener('change', () => {
              const nv = parseFloat(wInp.value);
              if (!Number.isFinite(nv)) return;
              node.weights[i][k] = nv;
              wInp.classList.toggle('is-pos', nv >= 0);
              wInp.classList.toggle('is-neg', nv < 0);
              runBatchForward();
            });
            cell.appendChild(wInp);

            const gSpan = document.createElement('span');
            gSpan.className = 'weight-cell-grad';
            gSpan.dataset.gCell = `${i}_${k}`;
            gSpan.textContent = gw !== null ? `∇${fmtSigned(gw, 3)}` : '';
            cell.appendChild(gSpan);

            const dSpan = document.createElement('span');
            dSpan.className = 'weight-cell-delta';
            dSpan.dataset.dCell = `${i}_${k}`;
            dSpan.textContent = dw !== null ? `Δ${fmtSigned(dw, 3)}` : '';
            cell.appendChild(dSpan);

            td.appendChild(cell);
            tr.appendChild(td);
          }
          tbody.appendChild(tr);
        }

        // Bottom row: constant "1" -> bias vector b^T
        const trB = document.createElement('tr');
        const thB = document.createElement('th');
        thB.textContent = '1 (bᵀ)';
        thB.style.color = '#fbbf24';
        trB.appendChild(thB);

        for (let k = 0; k < node.outDim; k++) {
          const tdB = document.createElement('td');
          const b = node.biases[k];
          const gb = node.gradB ? node.gradB[k] : null;
          const db = node.deltaB ? node.deltaB[k] : null;
          const bCell = document.createElement('div');
          bCell.className = 'weight-cell';

          const bInp = document.createElement('input');
          bInp.type = 'number';
          bInp.step = '0.05';
          bInp.className = `weight-cell-input ${b >= 0 ? 'is-pos' : 'is-neg'}`;
          bInp.dataset.bCell = String(k);
          bInp.value = b.toFixed(3);
          bInp.addEventListener('change', () => {
            const nv = parseFloat(bInp.value);
            if (!Number.isFinite(nv)) return;
            node.biases[k] = nv;
            bInp.classList.toggle('is-pos', nv >= 0);
            bInp.classList.toggle('is-neg', nv < 0);
            runBatchForward();
          });
          bCell.appendChild(bInp);

          const gbSpan = document.createElement('span');
          gbSpan.className = 'weight-cell-grad';
          gbSpan.dataset.gbCell = String(k);
          gbSpan.textContent = gb !== null ? `∇${fmtSigned(gb, 3)}` : '';
          bCell.appendChild(gbSpan);

          const dbSpan = document.createElement('span');
          dbSpan.className = 'weight-cell-delta';
          dbSpan.dataset.dbCell = String(k);
          dbSpan.textContent = db !== null ? `Δ${fmtSigned(db, 3)}` : '';
          bCell.appendChild(dbSpan);

          tdB.appendChild(bCell);
          trB.appendChild(tdB);
        }
        tbody.appendChild(trB);

        table.appendChild(tbody);
        wrap.appendChild(table);
        block.appendChild(wrap);
        inspectorBody.appendChild(block);
      } else if (node.type === 'activation') {
        const act = node.activation || 'linear';
        const slopeVal = act === 'leaky_relu' ? NNLab.Engine.getLeakySlope(node) : 0.01;
        const actTitleMap = {
          linear: 'Linear',
          sigmoid: 'Sigmoid',
          tanh: 'Tanh',
          softmax: 'Softmax',
          unit_step: 'Unit Step',
          leaky_relu: slopeVal === 0 ? 'Leaky ReLU (ReLU)' : 'Leaky ReLU'
        };
        inspectorTitle.textContent = `积木详解：激活函数 (${actTitleMap[act] || act})`;
        inspectorSubtitle.textContent = `K = ${node.dim || 1} · 样本 p = ${sampleIdx + 1}`;

        const formulaMap = {
          linear: [
            { tex: '\\mathbf{y} = \\mathrm{linear}(\\mathbf{u}) = \\mathbf{u}', fallback: '<b>y</b> = linear(<b>u</b>) = <b>u</b>' },
            { tex: '\\nabla_{\\mathbf{u}} J = \\nabla_{\\mathbf{y}} J', fallback: '∇_<b>u</b> J = ∇_<b>y</b> J' }
          ],
          sigmoid: [
            {
              tex: 'y_k = \\sigma(u_k) = \\frac{1}{1 + e^{-u_k}}, \\quad \\sigma\'(u_k) = \\sigma(u_k)(1 - \\sigma(u_k))',
              fallback: "yₖ = σ(uₖ) = 1 / (1 + e⁻ᵘᵏ),  σ'(uₖ) = σ(uₖ)(1 − σ(uₖ))"
            },
            {
              tex: '\\nabla_{\\mathbf{u}} J = \\nabla_{\\mathbf{y}} J \\odot \\sigma\'(\\mathbf{u})',
              fallback: "∇_<b>u</b> J = ∇_<b>y</b> J ⊙ σ'(<b>u</b>)"
            }
          ],
          tanh: [
            {
              tex: 'y_k = \\tanh(u_k) = \\frac{e^{u_k} - e^{-u_k}}{e^{u_k} + e^{-u_k}}, \\quad \\tanh\'(u_k) = 1 - y_k^2',
              fallback: "yₖ = tanh(uₖ) = (eᵘᵏ − e⁻ᵘᵏ)/(eᵘᵏ + e⁻ᵘᵏ),  tanh'(uₖ) = 1 − yₖ²"
            },
            {
              tex: '\\nabla_{\\mathbf{u}} J = \\nabla_{\\mathbf{y}} J \\odot (\\mathbf{1} - \\mathbf{y} \\odot \\mathbf{y})',
              fallback: '∇_<b>u</b> J = ∇_<b>y</b> J ⊙ (<b>1</b> − <b>y</b> ⊙ <b>y</b>)'
            }
          ],
          softmax: [
            {
              tex: 'y_k = \\frac{e^{u_k}}{\\sum_{j=1}^{K} e^{u_j}}',
              fallback: 'yₖ = eᵘᵏ / Σⱼ eᵘʲ'
            },
            {
              tex: '(\\nabla_{\\mathbf{u}} J)_k = y_k\\!\\left((\\nabla_{\\mathbf{y}} J)_k - \\sum_{j=1}^{K} (\\nabla_{\\mathbf{y}} J)_j y_j\\right)',
              fallback: '(∇_<b>u</b> J)ₖ = yₖ((∇_<b>y</b> J)ₖ − Σⱼ (∇_<b>y</b> J)ⱼ yⱼ)'
            }
          ],
          unit_step: [
            {
              tex: 'y_k = \\begin{cases} 1, & u_k \\ge 0 \\\\ 0, & u_k < 0 \\end{cases}',
              fallback: 'yₖ = 1 (uₖ ≥ 0) 或 0 (uₖ < 0)'
            },
            {
              tex: '\\nabla_{\\mathbf{u}} J = \\nabla_{\\mathbf{y}} J \\quad (\\text{反向视为 Linear})',
              fallback: '∇_<b>u</b> J = ∇_<b>y</b> J（反向视为 Linear）'
            }
          ],
          leaky_relu: [
            {
              tex: `y_k = \\begin{cases} u_k, & u_k \\ge 0 \\\\ a u_k, & u_k < 0 \\end{cases} \\quad (a = ${slopeVal})`,
              fallback: `yₖ = uₖ (uₖ ≥ 0) 或 ${slopeVal}·uₖ (uₖ < 0)`
            },
            {
              tex: '(\\nabla_{\\mathbf{u}} J)_k = \\begin{cases} (\\nabla_{\\mathbf{y}} J)_k, & u_k \\ge 0 \\\\ a (\\nabla_{\\mathbf{y}} J)_k, & u_k < 0 \\end{cases}',
              fallback: `(∇_<b>u</b> J)ₖ = (∇_<b>y</b> J)ₖ (uₖ ≥ 0) 或 ${slopeVal}·(∇_<b>y</b> J)ₖ (uₖ < 0)`
            }
          ]
        };

        inspectorBody.appendChild(createFormulaBox('公式', formulaMap[act] || formulaMap.linear));

        if (act === 'leaky_relu') {
          const paramRow = document.createElement('div');
          paramRow.className = 'inspector-param-row';
          const lbl = document.createElement('label');
          lbl.innerHTML = '<span>输入 &lt; 0 斜率 a</span><span class="inspector-param-hint">≥ 0 任意数，设为 0 即标准 ReLU</span>';
          const inp = document.createElement('input');
          inp.type = 'number';
          inp.min = '0';
          inp.step = '0.01';
          inp.className = 'inspector-param-input';
          inp.value = String(slopeVal);
          inp.addEventListener('change', () => {
            const v = parseFloat(inp.value);
            const safe = Number.isFinite(v) && v >= 0 ? v : 0;
            inp.value = String(safe);
            node.leakySlope = safe;
            runBatchForward();
            graphUI.rebuild(state);
            renderInspector();
            scheduleAutoSave();
          });
          paramRow.appendChild(lbl);
          paramRow.appendChild(inp);
          inspectorBody.appendChild(paramRow);
        }

        if (rt && rt.inputs && rt.outputs) {
          const uVec = rt.inputs[rtIdx];
          const yVec = rt.outputs[rtIdx];
          const gVec = rt.gradIn ? rt.gradIn[rtIdx] : null;
          const block = document.createElement('div');
          block.className = 'matrix-block';
          let html = `<h3>神经元激活状态 (p = ${sampleIdx + 1})</h3><div class="matrix-table-wrap"><table class="matrix-table"><thead><tr><th>k</th><th>uₖ</th><th>yₖ = f(uₖ)</th><th>∇uₖ J</th></tr></thead><tbody>`;
          for (let k = 0; k < yVec.length; k++) {
            html += `<tr><td>${k + 1}</td><td>${fmt(uVec[k], 4)}</td><td style="color:#c4b5fd">${fmt(yVec[k], 4)}</td><td style="color:#fbbf24">${gVec ? fmtSigned(gVec[k], 4) : '—'}</td></tr>`;
          }
          html += '</tbody></table></div>';
          block.innerHTML = html;
          inspectorBody.appendChild(block);
        }
      } else if (node.type === 'loss') {
        const lt = node.lossType || 'half_sse';
        const dim = node.dim || 1;
        const lossTitleMap = {
          half_sse: '平方和 SE',
          cross_entropy: '交叉熵 CE',
          kl_divergence: 'KL 散度'
        };
        inspectorTitle.textContent = `积木详解：损失函数 (${lossTitleMap[lt] || lt})`;
        inspectorSubtitle.textContent = isSgd ? `K = ${dim} · 单样本 p = ${sampleIdx + 1} (SGD)` : `K = ${dim} · P = ${state.samples.length} (GD)`;

        let lossLines;
        if (lt === 'half_sse') {
          if (dim === 1) {
            lossLines = [
              {
                tex: 'J_p = \\frac{1}{2}(d_p - y_p)^2, \\quad J = \\frac{1}{2}\\sum_{p=1}^{P}(d_p - y_p)^2',
                fallback: 'Jₚ = ½(dₚ − yₚ)²,  J = ½ Σ (dₚ − yₚ)²'
              },
              {
                tex: '\\nabla_{y_p} J_p = -(d_p - y_p)',
                fallback: '∇_y Jₚ = −(dₚ − yₚ)'
              }
            ];
          } else {
            lossLines = [
              {
                tex: 'J_p = \\frac{1}{2}\\|\\mathbf{d}_p - \\mathbf{y}_p\\|_2^2, \\quad J = \\frac{1}{2}\\sum_{p=1}^{P}\\|\\mathbf{d}_p - \\mathbf{y}_p\\|_2^2',
                fallback: 'Jₚ = ½‖<b>d</b>ₚ − <b>y</b>ₚ‖²,  J = ½ Σ ‖<b>d</b>ₚ − <b>y</b>ₚ‖²'
              },
              {
                tex: '\\nabla_{\\mathbf{y}_p} J_p = -(\\mathbf{d}_p - \\mathbf{y}_p)',
                fallback: '∇_<b>y</b> Jₚ = −(<b>d</b>ₚ − <b>y</b>ₚ)'
              }
            ];
          }
        } else if (lt === 'kl_divergence') {
          if (dim === 1) {
            lossLines = [
              {
                tex: 'J_p = d_p\\ln\\frac{d_p}{y_p} + (1 - d_p)\\ln\\frac{1 - d_p}{1 - y_p}, \\quad J = \\sum_{p=1}^{P} J_p',
                fallback: 'Jₚ = dₚ ln(dₚ/yₚ) + (1−dₚ) ln((1−dₚ)/(1−yₚ)),  J = Σ Jₚ'
              },
              {
                tex: '\\nabla_{y_p} J_p = -\\frac{d_p}{y_p} + \\frac{1 - d_p}{1 - y_p}',
                fallback: '∇_y Jₚ = −dₚ/yₚ + (1−dₚ)/(1−yₚ)'
              }
            ];
          } else {
            lossLines = [
              {
                tex: 'J_p = \\sum_{k=1}^{K} d_{pk}\\ln\\frac{d_{pk}}{y_{pk}}, \\quad J = \\sum_{p=1}^{P} J_p',
                fallback: 'Jₚ = Σₖ dₚₖ ln(dₚₖ/yₚₖ),  J = Σ Jₚ'
              },
              {
                tex: '(\\nabla_{\\mathbf{y}_p} J_p)_k = -\\frac{d_{pk}}{y_{pk}}',
                fallback: '(∇_<b>y</b> Jₚ)ₖ = −dₚₖ / yₚₖ'
              }
            ];
          }
        } else if (dim === 1) {
          lossLines = [
            {
              tex: 'J_p = -d_p\\ln y_p - (1 - d_p)\\ln(1 - y_p), \\quad J = \\sum_{p=1}^{P} J_p',
              fallback: 'Jₚ = −dₚ ln(yₚ) − (1−dₚ) ln(1−yₚ),  J = Σ Jₚ'
            },
            {
              tex: '\\nabla_{y_p} J_p = -\\frac{d_p}{y_p} + \\frac{1 - d_p}{1 - y_p}',
              fallback: '∇_y Jₚ = −dₚ/yₚ + (1−dₚ)/(1−yₚ)'
            }
          ];
        } else {
          lossLines = [
            {
              tex: 'J_p = -\\sum_{k=1}^{K} d_{pk}\\ln y_{pk}, \\quad J = \\sum_{p=1}^{P} J_p',
              fallback: 'Jₚ = −Σₖ dₚₖ ln(yₚₖ),  J = Σ Jₚ'
            },
            {
              tex: '(\\nabla_{\\mathbf{y}_p} J_p)_k = -\\frac{d_{pk}}{y_{pk}}',
              fallback: '(∇_<b>y</b> Jₚ)ₖ = −dₚₖ / yₚₖ'
            }
          ];
        }

        inspectorBody.appendChild(createFormulaBox('公式', lossLines));

        const warnList = rt && rt.warnings && rt.warnings.length > 0 ? rt.warnings : rt && rt.warning ? [rt.warning] : [];
        if (warnList.length > 0) {
          const warnWrap = document.createElement('div');
          warnWrap.className = 'inspector-warn-list';
          for (const msg of warnList) {
            const item = document.createElement('div');
            item.className = 'inspector-warn-item';
            item.textContent = `⚠ ${msg}`;
            warnWrap.appendChild(item);
          }
          inspectorBody.appendChild(warnWrap);
        }

        if (rt && rt.sampleLosses) {
          const block = document.createElement('div');
          block.className = 'matrix-block';
          const title = isSgd
            ? `单样本损失明细 (p = ${sampleIdx + 1})`
            : `各样本损失明细 (总损失 J = ${rt.batchLoss.toFixed(4)})`;
          let html = `<h3>${title}</h3><div class="matrix-table-wrap"><table class="matrix-table"><thead><tr><th>p</th><th>输出 y</th><th>期望 d</th><th>Jₚ</th></tr></thead><tbody>`;
          for (let n = 0; n < rt.sampleLosses.length; n++) {
            const rowNum = isSgd ? sampleIdx + 1 : n + 1;
            const yStr = rt.inputs[n].map((v) => v.toFixed(2)).join(',');
            const dStr = rt.targets[n].map((v) => v.toFixed(2)).join(',');
            html += `<tr><td>${rowNum}</td><td style="color:#7dd3fc">${yStr}</td><td style="color:#fda4af">${dStr}</td><td>${rt.sampleLosses[n].toFixed(4)}</td></tr>`;
          }
          html += '</tbody></table></div>';
          block.innerHTML = html;
          inspectorBody.appendChild(block);
        }
      }
    }

    // ==================== PROJECT NAME INLINE EDIT ====================
    function renderProjectName() {
      const name = (state.projectName && state.projectName.trim()) || '未命名工程';
      state.projectName = name;
      projectNameText.textContent = name;
      projectNameText.title = name;
    }

    function startProjectNameEdit() {
      projectNameInput.value = state.projectName || '';
      projectNameText.hidden = true;
      btnEditProjectName.hidden = true;
      projectNameInput.hidden = false;
      projectNameInput.focus();
      projectNameInput.select();
    }

    function finishProjectNameEdit(commit) {
      if (projectNameInput.hidden) return;
      if (commit) {
        const next = projectNameInput.value.trim();
        if (next) {
          state.projectName = next;
          scheduleAutoSave();
        }
      }
      renderProjectName();
      projectNameInput.hidden = true;
      projectNameText.hidden = false;
      btnEditProjectName.hidden = false;
    }

    // ==================== PRESET LOADING & MODAL ====================
    function loadPreset(presetId) {
      const preset = NNLab.Presets.find((p) => p.id === presetId) || NNLab.Presets[0];
      state.currentPresetId = preset.id;
      state.projectName = preset.name;
      renderProjectName();
      const built = preset.build();
      state.graph = {
        nodes: built.nodes,
        edges: built.edges
      };
      state.samples = built.samples.map((s) => ({ x: s.x.slice(), d: (s.d || s.y || []).slice() }));
      state.inspectedSampleIdx = 0;
      state.activeScope = { mode: 'batch', sampleIdx: 0 };
      state.epoch = 0;
      state.lossHistory = [];
      lrInput.value = String(preset.lr);

      const firstDense = state.graph.nodes.find((n) => n.type === 'dense');
      state.selectedNodeId = firstDense ? firstDense.id : state.graph.nodes[0]?.id || null;

      onTopologyChanged();
      requestAnimationFrame(() => {
        graphUI.fitView(state);
      });
    }

    function renderPresetModalList() {
      presetModalList.innerHTML = '';
      const groups = [];
      const groupMap = new Map();

      for (const preset of NNLab.Presets) {
        const gName = preset.group || '教学预设';
        if (!groupMap.has(gName)) {
          const arr = [];
          groupMap.set(gName, arr);
          groups.push({ name: gName, items: arr });
        }
        groupMap.get(gName).push(preset);
      }

      for (const group of groups) {
        const block = document.createElement('div');
        block.className = 'preset-group-block';

        const heading = document.createElement('div');
        heading.className = 'preset-group-heading';
        heading.textContent = group.name;
        block.appendChild(heading);

        for (const preset of group.items) {
          const card = document.createElement('button');
          card.type = 'button';
          card.className = 'preset-card';

          const top = document.createElement('div');
          top.className = 'preset-card-top';

          const nameEl = document.createElement('span');
          nameEl.className = 'preset-card-name';
          nameEl.textContent = preset.name;

          const tagsWrap = document.createElement('div');
          tagsWrap.className = 'preset-card-tags';
          const tagParts = String(preset.tag || '')
            .split('·')
            .map((s) => s.trim())
            .filter(Boolean);
          tagParts.forEach((part, idx) => {
            const tagEl = document.createElement('span');
            tagEl.className = `preset-card-tag ${idx === 0 ? 'tag-dims' : 'tag-funcs'}`;
            tagEl.textContent = part;
            tagsWrap.appendChild(tagEl);
          });

          top.appendChild(nameEl);
          top.appendChild(tagsWrap);

          const descEl = document.createElement('div');
          descEl.className = 'preset-card-desc';
          descEl.textContent = preset.description || '';

          card.appendChild(top);
          card.appendChild(descEl);

          card.addEventListener('click', () => {
            loadPreset(preset.id);
            closePresetModal();
          });

          block.appendChild(card);
        }

        presetModalList.appendChild(block);
      }
    }

    function openPresetModal() {
      renderPresetModalList();
      presetModal.hidden = false;
    }

    function closePresetModal() {
      presetModal.hidden = true;
    }

    // ==================== PROJECT SAVE / LOAD / RESTORE ====================
    function applyProject(project, options) {
      stopAutoTrain(false);
      const opts = options || {};
      autoSaveSuspended = true;
      try {
        state.currentPresetId = project.meta ? project.meta.presetId : null;
        const matchedPreset = state.currentPresetId
          ? NNLab.Presets.find((p) => p.id === state.currentPresetId)
          : null;
        state.projectName =
          (project.meta && project.meta.name) ||
          opts.fallbackName ||
          (matchedPreset && matchedPreset.name) ||
          '未命名工程';
        renderProjectName();
        state.graph = {
          nodes: project.graph.nodes,
          edges: project.graph.edges
        };
        state.samples = project.data.samples.map((s) => ({
          x: s.x.slice(),
          d: s.d.slice()
        }));

        state.sgdMode = Boolean(project.training.sgdMode);
        toggleSgdMode.checked = state.sgdMode;
        lrInput.value = String(project.training.lr);

        state.epoch = project.training.epoch || 0;
        state.lossHistory = (project.training.lossHistory || []).map((pt) => ({
          epoch: pt.epoch,
          loss: pt.loss
        }));

        toggleWeightLabels.checked = project.ui.showWeightLabels;
        toggleGradLabels.checked = project.ui.showGradLabels;
        graphUI.setOptions({
          showWeightLabels: toggleWeightLabels.checked,
          showGradLabels: toggleGradLabels.checked
        });

        state.analysis = NNLab.Engine.analyzeGraph(state.graph);
        syncSamplesToDimensions();
        NNLab.Engine.clearRuntime(state.graph);

        state.inspectedSampleIdx = clamp(
          project.training.inspectedSampleIdx || 0,
          0,
          Math.max(0, state.samples.length - 1)
        );
        state.activeScope = { mode: 'batch', sampleIdx: state.inspectedSampleIdx };
        state.activeActionKey = null;
        state.pipelineStage = 'idle';
        state.lastForward = null;
        state.allPreds = null;

        const firstDense = state.graph.nodes.find((n) => n.type === 'dense');
        state.selectedNodeId =
          project.ui.selectedNodeId || (firstDense ? firstDense.id : state.graph.nodes[0]?.id || null);

        if (project.visualizer) {
          visualizer.applySettings(project.visualizer);
        }

        if (state.analysis.validForward) {
          state.lastForward = NNLab.Engine.forward(state.graph, state.samples, state.analysis);
          state.allPreds = state.lastForward ? state.lastForward.predictions : null;
          state.pipelineStage = 'forwarded';
        }

        graphUI.rebuild(state);
        renderDataTable();
        renderInspector();
        updateControlsState();
        visualizer.render(state);
        visualizer.renderLossChart(state.lossHistory);

        requestAnimationFrame(() => {
          graphUI.fitView(state);
        });
      } finally {
        autoSaveSuspended = false;
      }

      if (!opts.skipSave) {
        saveAutoSaveNow();
      }
    }

    function downloadProjectFile() {
      const snapshot = buildProjectSnapshot();
      const jsonText = JSON.stringify(snapshot, null, 2);
      const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const filename = NNLab.Project.makeFilename(snapshot);

      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      saveAutoSaveNow();
      showToast(`已下载工程：${filename}`);
    }

    async function handleProjectFileImport(file) {
      if (!file) return;
      try {
        let text = '';
        if (typeof file.text === 'function') {
          text = await file.text();
        } else {
          text = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
            reader.onerror = () => reject(new Error('FileReader error'));
            reader.readAsText(file, 'utf-8');
          });
        }
        const parsed = NNLab.Project.parseProject(text);
        if (!parsed.ok) {
          showToast(`加载失败：${parsed.error}`, true);
          return;
        }
        const fallbackName = file.name.replace(/\.dldl\.json$/i, '').replace(/\.json$/i, '');
        applyProject(parsed.project, { fallbackName });
        showToast(`已加载工程：${file.name}`);
      } catch (err) {
        console.error('[DeepLearningTheDeepLearning] Project import error:', err);
        const detail = err && err.message ? `（${err.message}）` : '';
        showToast(`读取或渲染工程失败${detail}`, true);
      } finally {
        projectFileInput.value = '';
      }
    }

    // ==================== AI PROMPT MODAL ====================
    function buildMergedAiPrompt() {
      const currentSnap = toggleIncludeProjectJson.checked ? buildProjectSnapshot() : null;
      return NNLab.Project.buildAiPrompt(aiPromptInput.value, currentSnap);
    }

    function updatePromptPreview() {
      if (promptPreviewCode && (!promptModal.hidden || promptPreviewDetails.open)) {
        promptPreviewCode.textContent = buildMergedAiPrompt();
      }
    }

    function openPromptModal() {
      promptModal.hidden = false;
      updatePromptPreview();
      aiPromptInput.focus();
    }

    function closePromptModal() {
      promptModal.hidden = true;
    }

    async function copyTextToClipboard(text) {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        try {
          await navigator.clipboard.writeText(text);
          return true;
        } catch (_) {
          // fallback below
        }
      }
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try {
        ok = document.execCommand('copy');
      } catch (_) {
        ok = false;
      }
      document.body.removeChild(ta);
      return ok;
    }

    // ==================== EVENT WIRING ====================
    btnEditProjectName.addEventListener('click', startProjectNameEdit);
    projectNameText.addEventListener('dblclick', startProjectNameEdit);
    projectNameInput.addEventListener('blur', () => finishProjectNameEdit(true));
    projectNameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        finishProjectNameEdit(true);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        finishProjectNameEdit(false);
      }
    });

    btnOpenPresetModal.addEventListener('click', openPresetModal);
    btnDownloadProject.addEventListener('click', downloadProjectFile);
    btnLoadProject.addEventListener('click', () => {
      projectFileInput.value = '';
      projectFileInput.click();
    });
    btnOpenPromptModal.addEventListener('click', openPromptModal);
    projectFileInput.addEventListener('change', () => {
      const file = projectFileInput.files && projectFileInput.files[0];
      handleProjectFileImport(file);
    });

    btnClosePromptModal.addEventListener('click', closePromptModal);
    promptModal.addEventListener('click', (e) => {
      if (e.target === promptModal) closePromptModal();
    });
    aiPromptInput.addEventListener('input', updatePromptPreview);
    toggleIncludeProjectJson.addEventListener('change', updatePromptPreview);
    promptPreviewDetails.addEventListener('toggle', updatePromptPreview);
    btnClearPromptInput.addEventListener('click', () => {
      aiPromptInput.value = '';
      updatePromptPreview();
      aiPromptInput.focus();
    });
    btnCopyPrompt.addEventListener('click', async () => {
      const merged = buildMergedAiPrompt();
      const copied = await copyTextToClipboard(merged);
      if (copied) {
        showToast('已复制融合提示词到剪贴板');
      } else {
        showToast('复制失败，请展开下方预览手动复制', true);
      }
    });

    btnClosePresetModal.addEventListener('click', closePresetModal);
    presetModal.addEventListener('click', (e) => {
      if (e.target === presetModal) closePresetModal();
    });

    function resetAllWeightsAction() {
      stopAutoTrain(false);
      if (!state.graph.nodes.some((n) => n.type === 'dense')) return;
      NNLab.Engine.resetAllWeights(state.graph);
      state.analysis = NNLab.Engine.analyzeGraph(state.graph);
      state.activeScope = { mode: 'batch', sampleIdx: state.inspectedSampleIdx };
      state.activeActionKey = null;
      state.pipelineStage = 'idle';
      state.lastForward = null;
      state.allPreds = null;
      state.epoch = 0;
      state.lossHistory = [];

      if (state.analysis.validForward) {
        state.lastForward = NNLab.Engine.forward(state.graph, state.samples, state.analysis);
        state.allPreds = state.lastForward ? state.lastForward.predictions : null;
        state.pipelineStage = 'forwarded';
      }

      graphUI.refreshValues(state);
      updateDataTablePredictions();
      renderInspector();
      updateControlsState();
      visualizer.render(state);
      visualizer.renderLossChart(state.lossHistory);
      scheduleAutoSave();
    }

    btnForward.addEventListener('click', () => {
      stopAutoTrain(true);
      runBatchForward(true);
    });
    btnBackward.addEventListener('click', () => {
      stopAutoTrain(true);
      runBatchBackward(true);
    });
    btnUpdate.addEventListener('click', () => {
      stopAutoTrain(true);
      runBatchUpdate(true);
    });
    btnAutoTrain.addEventListener('click', toggleAutoTrain);
    btnResetWeights.addEventListener('click', resetAllWeightsAction);

    lrInput.addEventListener('change', scheduleAutoSave);
    lrInput.addEventListener('input', scheduleAutoSave);

    toggleSgdMode.addEventListener('change', () => {
      state.sgdMode = toggleSgdMode.checked;
      if (!state.sgdMode && state.activeScope.mode === 'sgd') {
        state.activeActionKey = null;
        runBatchForward(false);
      }
      renderDataTable();
      updateControlsState();
      scheduleAutoSave();
    });

    function renderPaletteFormulas() {
      modulePalette.querySelectorAll('.palette-formula').forEach((el) => {
        const tex = el.dataset.tex || '';
        const fallback = el.dataset.fallback || '';
        if (global.katex && typeof global.katex.render === 'function' && tex) {
          try {
            global.katex.render(tex, el, { displayMode: false, throwOnError: false });
            return;
          } catch (_) {
            // fallback below
          }
        }
        el.innerHTML = fallback;
      });
    }

    renderPaletteFormulas();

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
      scheduleAutoSave();
    });

    toggleGradLabels.addEventListener('change', () => {
      graphUI.setOptions({ showGradLabels: toggleGradLabels.checked });
      graphUI.refreshValues(state);
      scheduleAutoSave();
    });

    btnAutoLayout.addEventListener('click', () => graphUI.autoLayout(state));
    btnFitView.addEventListener('click', () => graphUI.fitView(state));
    btnZoomIn.addEventListener('click', () => graphUI.zoomBy(1.15));
    btnZoomOut.addEventListener('click', () => graphUI.zoomBy(0.87));

    // Data controls
    btnAddSample.addEventListener('click', addOneSample);

    // Gaussian Sampling Modal State & Logic
    const gaussConfig = {
      count: 12,
      corr: 0,
      mode: 'cluster',
      muX: [0.5, 0.5],
      sigmaX: [0.35, 0.35],
      muD: [1],
      sigmaD: [0],
      coupling: [[0.8], [-0.5]]
    };

    function ensureGaussConfigDims(inDim, outDim) {
      while (gaussConfig.muX.length < inDim) gaussConfig.muX.push(0);
      while (gaussConfig.sigmaX.length < inDim) gaussConfig.sigmaX.push(0.35);
      while (gaussConfig.muD.length < outDim) {
        gaussConfig.muD.push(gaussConfig.muD.length === 0 ? 1 : 0);
      }
      while (gaussConfig.sigmaD.length < outDim) gaussConfig.sigmaD.push(0);

      while (gaussConfig.coupling.length < inDim) {
        gaussConfig.coupling.push([]);
      }
      for (let i = 0; i < inDim; i++) {
        if (!Array.isArray(gaussConfig.coupling[i])) gaussConfig.coupling[i] = [];
        while (gaussConfig.coupling[i].length < outDim) {
          const val = Math.round((Math.random() * 1.6 - 0.8) * 100) / 100;
          gaussConfig.coupling[i].push(Object.is(val, -0) ? 0 : val);
        }
      }
    }

    function renderGaussCouplingTable(inDim, outDim) {
      gaussCouplingWrap.innerHTML = '';
      const table = document.createElement('table');
      table.className = 'matrix-table';

      let headHtml = '<thead><tr><th>x\\d</th>';
      for (let k = 0; k < outDim; k++) {
        headHtml += `<th>${outDim === 1 ? 'd' : `d${k + 1}`}</th>`;
      }
      headHtml += '</tr></thead>';
      table.innerHTML = headHtml;

      const tbody = document.createElement('tbody');
      for (let i = 0; i < inDim; i++) {
        const tr = document.createElement('tr');
        const th = document.createElement('th');
        th.textContent = inDim === 1 ? 'x' : `x${i + 1}`;
        tr.appendChild(th);

        for (let k = 0; k < outDim; k++) {
          const td = document.createElement('td');
          const inp = document.createElement('input');
          inp.type = 'number';
          inp.step = '0.1';
          inp.className = 'gauss-coupling-inp';
          inp.value = String(gaussConfig.coupling[i][k]);
          inp.addEventListener('input', () => {
            const v = parseFloat(inp.value);
            if (Number.isFinite(v)) gaussConfig.coupling[i][k] = v;
          });
          td.appendChild(inp);
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
      }

      table.appendChild(tbody);
      gaussCouplingWrap.appendChild(table);
    }

    function syncGaussModeVisibility(inDim, outDim) {
      const mode = gaussModeSelect.value || 'cluster';
      gaussConfig.mode = mode;
      gaussCouplingBlock.hidden = mode !== 'linear';
      if (mode === 'linear') {
        gaussOutputTitle.textContent = '输出中心偏移 μd 与高斯噪声标准差 σd';
        renderGaussCouplingTable(inDim, outDim);
      } else if (mode === 'rbf') {
        gaussOutputTitle.textContent = '高斯峰幅值 μd 与观测噪声标准差 σd';
      } else {
        gaussOutputTitle.textContent = '期望输出参数 d ~ N(μd, σd²)（σd = 0 即固定类别标签）';
      }
    }

    function renderGaussModalControls() {
      const inDim = state.analysis ? state.analysis.inputDim : 1;
      const outDim = state.analysis ? state.analysis.outputDim : 1;
      ensureGaussConfigDims(inDim, outDim);

      gaussDimBadge.textContent = `${inDim}→${outDim}`;
      gaussCountInput.value = String(gaussConfig.count);
      gaussModeSelect.value = gaussConfig.mode;

      if (inDim >= 2) {
        gaussCorrField.hidden = false;
        const minRho = Math.round((-1 / (inDim - 1) + 0.01) * 100) / 100;
        gaussCorrInput.min = String(minRho);
        gaussConfig.corr = clamp(gaussConfig.corr, minRho, 0.99);
        gaussCorrInput.value = String(gaussConfig.corr);
      } else {
        gaussCorrField.hidden = true;
      }

      // Input dims
      gaussInputParams.innerHTML = '';
      for (let i = 0; i < inDim; i++) {
        const row = document.createElement('div');
        row.className = 'gauss-dim-row';

        const tag = document.createElement('span');
        tag.className = 'gauss-dim-tag is-in';
        tag.textContent = inDim === 1 ? 'x' : `x${i + 1}`;

        const muWrap = document.createElement('label');
        muWrap.className = 'gauss-inline-param';
        muWrap.innerHTML = '<span>μ=</span>';
        const muInp = document.createElement('input');
        muInp.type = 'number';
        muInp.step = '0.1';
        muInp.value = String(gaussConfig.muX[i]);
        muInp.addEventListener('input', () => {
          const v = parseFloat(muInp.value);
          if (Number.isFinite(v)) gaussConfig.muX[i] = v;
        });
        muWrap.appendChild(muInp);

        const sigWrap = document.createElement('label');
        sigWrap.className = 'gauss-inline-param';
        sigWrap.innerHTML = '<span>σ=</span>';
        const sigInp = document.createElement('input');
        sigInp.type = 'number';
        sigInp.min = '0';
        sigInp.step = '0.05';
        sigInp.value = String(gaussConfig.sigmaX[i]);
        sigInp.addEventListener('input', () => {
          const v = parseFloat(sigInp.value);
          if (Number.isFinite(v) && v >= 0) gaussConfig.sigmaX[i] = v;
        });
        sigWrap.appendChild(sigInp);

        row.appendChild(tag);
        row.appendChild(muWrap);
        row.appendChild(sigWrap);
        gaussInputParams.appendChild(row);
      }

      // Output dims
      gaussOutputParams.innerHTML = '';
      for (let k = 0; k < outDim; k++) {
        const row = document.createElement('div');
        row.className = 'gauss-dim-row';

        const tag = document.createElement('span');
        tag.className = 'gauss-dim-tag is-out';
        tag.textContent = outDim === 1 ? 'd' : `d${k + 1}`;

        const muWrap = document.createElement('label');
        muWrap.className = 'gauss-inline-param';
        muWrap.innerHTML = '<span>μ=</span>';
        const muInp = document.createElement('input');
        muInp.type = 'number';
        muInp.step = '0.1';
        muInp.value = String(gaussConfig.muD[k]);
        muInp.addEventListener('input', () => {
          const v = parseFloat(muInp.value);
          if (Number.isFinite(v)) gaussConfig.muD[k] = v;
        });
        muWrap.appendChild(muInp);

        const sigWrap = document.createElement('label');
        sigWrap.className = 'gauss-inline-param';
        sigWrap.innerHTML = '<span>σ=</span>';
        const sigInp = document.createElement('input');
        sigInp.type = 'number';
        sigInp.min = '0';
        sigInp.step = '0.05';
        sigInp.value = String(gaussConfig.sigmaD[k]);
        sigInp.addEventListener('input', () => {
          const v = parseFloat(sigInp.value);
          if (Number.isFinite(v) && v >= 0) gaussConfig.sigmaD[k] = v;
        });
        sigWrap.appendChild(sigInp);

        row.appendChild(tag);
        row.appendChild(muWrap);
        row.appendChild(sigWrap);
        gaussOutputParams.appendChild(row);
      }

      syncGaussModeVisibility(inDim, outDim);
    }

    function openGaussModal() {
      renderGaussModalControls();
      gaussModal.hidden = false;
    }

    function closeGaussModal() {
      gaussModal.hidden = true;
    }

    btnOpenGaussModal.addEventListener('click', openGaussModal);
    btnCloseGaussModal.addEventListener('click', closeGaussModal);
    btnCancelGauss.addEventListener('click', closeGaussModal);
    gaussModal.addEventListener('click', (e) => {
      if (e.target === gaussModal) closeGaussModal();
    });
    gaussModeSelect.addEventListener('change', () => {
      const inDim = state.analysis ? state.analysis.inputDim : 1;
      const outDim = state.analysis ? state.analysis.outputDim : 1;
      syncGaussModeVisibility(inDim, outDim);
    });
    btnRandGaussCoupling.addEventListener('click', () => {
      const inDim = state.analysis ? state.analysis.inputDim : 1;
      const outDim = state.analysis ? state.analysis.outputDim : 1;
      ensureGaussConfigDims(inDim, outDim);
      for (let i = 0; i < inDim; i++) {
        for (let k = 0; k < outDim; k++) {
          const v = Math.round((Math.random() * 2.4 - 1.2) * 100) / 100;
          gaussConfig.coupling[i][k] = Object.is(v, -0) ? 0 : v;
        }
      }
      renderGaussCouplingTable(inDim, outDim);
    });

    btnRunGaussSample.addEventListener('click', () => {
      const inDim = state.analysis ? state.analysis.inputDim : 1;
      const outDim = state.analysis ? state.analysis.outputDim : 1;
      ensureGaussConfigDims(inDim, outDim);

      const nPts = clamp(parseInt(gaussCountInput.value, 10) || 12, 1, 500);
      gaussConfig.count = nPts;
      gaussCountInput.value = String(nPts);

      if (inDim >= 2) {
        const minRho = Math.round((-1 / (inDim - 1) + 0.01) * 100) / 100;
        const rawCorr = parseFloat(gaussCorrInput.value);
        gaussConfig.corr = clamp(Number.isFinite(rawCorr) ? rawCorr : 0, minRho, 0.99);
        gaussCorrInput.value = String(gaussConfig.corr);
      } else {
        gaussConfig.corr = 0;
      }
      gaussConfig.mode = gaussModeSelect.value || 'cluster';

      const generated = NNLab.Engine.sampleGaussianDataset(inDim, outDim, gaussConfig);
      if (gaussReplaceCheck.checked) {
        state.samples = generated;
        gaussReplaceCheck.checked = false;
      } else {
        state.samples.push(...generated);
      }
      state.inspectedSampleIdx = Math.max(0, state.samples.length - 1);
      runBatchForward();
      renderDataTable();
      showToast(`已高斯采样添加 ${generated.length} 条数据（共 ${state.samples.length} 条）`);
    });

    btnClearSamples.addEventListener('click', () => {
      const inDim = state.analysis ? state.analysis.inputDim : 1;
      const outDim = state.analysis ? state.analysis.outputDim : 1;
      const first = state.samples[0];
      state.samples = [
        {
          x: first ? first.x.slice(0, inDim) : new Array(inDim).fill(0.5),
          d: first ? first.d.slice(0, outDim) : new Array(outDim).fill(1)
        }
      ];
      state.inspectedSampleIdx = 0;
      runBatchForward();
      renderDataTable();
    });

    // Batch Import Modal
    function openBatchModal() {
      const inDim = state.analysis ? state.analysis.inputDim : 1;
      const outDim = state.analysis ? state.analysis.outputDim : 1;
      batchModalHelp.textContent = `当前网络需要每行 ${inDim + outDim} 个数字：前 ${inDim} 列为输入 x，后 ${outDim} 列为期望 d（用逗号或空格分隔）。`;
      batchTextarea.value = state.samples.map((s) => [...s.x, ...s.d].join(', ')).join('\n');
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
          d: parts.slice(inDim, expected)
        });
      }

      state.samples = parsed;
      state.inspectedSampleIdx = 0;
      closeBatchModal();
      runBatchForward();
      renderDataTable();
    });

    // Collapsible Sidebar Sections
    document.querySelectorAll('.panel-section[data-collapsible]').forEach((section) => {
      const toggle = section.querySelector(':scope > .section-header.section-toggle');
      if (!toggle) return;

      const handleToggle = () => {
        const panel = section.closest('.panel-left, .panel-right');
        const wasScrolledPastHeader = panel && panel.scrollTop > section.offsetTop;
        const collapsed = section.classList.toggle('is-collapsed');
        toggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
        if (collapsed && wasScrolledPastHeader) {
          panel.scrollTop = section.offsetTop;
        }
        if (!collapsed) {
          const kind = section.dataset.collapsible;
          if (kind === 'viz' || kind === 'loss') {
            requestAnimationFrame(() => {
              visualizer.render(state);
              visualizer.renderLossChart(state.lossHistory);
            });
          }
        }
      };

      toggle.addEventListener('click', handleToggle);
      toggle.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleToggle();
        }
      });
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!presetModal.hidden) closePresetModal();
        if (!promptModal.hidden) closePromptModal();
        if (!gaussModal.hidden) closeGaussModal();
        if (!batchModal.hidden) closeBatchModal();
      }
    });

    window.addEventListener('resize', () => {
      visualizer.render(state);
      visualizer.renderLossChart(state.lossHistory);
    });

    window.addEventListener('beforeunload', saveAutoSaveNow);
    window.addEventListener('pagehide', saveAutoSaveNow);

    window.addEventListener('load', () => {
      renderPaletteFormulas();
      graphUI.rebuild(state);
      renderInspector();
    });

    const restoredProject = NNLab.Project.loadFromStorage();
    if (restoredProject && restoredProject.graph.nodes.length > 0) {
      applyProject(restoredProject, { skipSave: true });
    } else {
      loadPreset('mlp');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
})(typeof window !== 'undefined' ? window : globalThis);
