(function (global) {
  'use strict';

  const NNLab = (global.NNLab = global.NNLab || {});

  const FORMAT = 'dldl-project';
  const VERSION = 1;
  const AUTOSAVE_KEY = 'dldl_project_autosave_v1';

  const VALID_NODE_TYPES = new Set(['input', 'dense', 'activation', 'loss']);
  const VALID_ACTIVATIONS = new Set(['linear', 'sigmoid', 'tanh', 'softmax', 'unit_step', 'leaky_relu']);
  const VALID_LOSSES = new Set(['half_sse', 'cross_entropy', 'kl_divergence']);

  function posInt(v, fallback) {
    const n = parseInt(v, 10);
    if (!Number.isFinite(n) || n < 1) return fallback;
    return n;
  }

  function finiteNum(v, fallback) {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  }

  function serializeNode(node) {
    const base = {
      id: String(node.id),
      type: node.type,
      x: Math.round(finiteNum(node.x, 40)),
      y: Math.round(finiteNum(node.y, 120))
    };

    if (node.type === 'input') {
      base.dim = posInt(node.dim, 1);
    } else if (node.type === 'dense') {
      const inDim = posInt(node.inDim, 1);
      const outDim = posInt(node.outDim, 1);
      base.inDim = inDim;
      base.outDim = outDim;
      base.weights = Array.from({ length: inDim }, (_, i) =>
        Array.from({ length: outDim }, (_, k) =>
          finiteNum(node.weights && node.weights[i] ? node.weights[i][k] : 0, 0)
        )
      );
      base.biases = Array.from({ length: outDim }, (_, k) =>
        finiteNum(node.biases ? node.biases[k] : 0, 0)
      );
    } else if (node.type === 'activation') {
      base.activation = VALID_ACTIVATIONS.has(node.activation) ? node.activation : 'sigmoid';
      base.dim = posInt(node.dim, 1);
      if (base.activation === 'leaky_relu') {
        const s = Number(node.leakySlope);
        base.leakySlope = Number.isFinite(s) && s >= 0 ? s : 0.01;
      }
    } else if (node.type === 'loss') {
      base.lossType = VALID_LOSSES.has(node.lossType) ? node.lossType : 'half_sse';
      base.dim = posInt(node.dim, 1);
    }

    return base;
  }

  function serializeProject(state, extra) {
    const opts = extra || {};
    const nodes = (state.graph && Array.isArray(state.graph.nodes) ? state.graph.nodes : [])
      .filter((n) => n && VALID_NODE_TYPES.has(n.type))
      .map(serializeNode);

    const nodeIds = new Set(nodes.map((n) => n.id));
    const edges = (state.graph && Array.isArray(state.graph.edges) ? state.graph.edges : [])
      .filter((e) => e && nodeIds.has(String(e.from)) && nodeIds.has(String(e.to)) && String(e.from) !== String(e.to))
      .map((e) => ({
        id: String(e.id),
        from: String(e.from),
        to: String(e.to)
      }));

    const samples = (Array.isArray(state.samples) ? state.samples : []).map((s) => ({
      x: Array.isArray(s.x) ? s.x.map((v) => finiteNum(v, 0)) : [],
      d: Array.isArray(s.d) ? s.d.map((v) => finiteNum(v, 0)) : []
    }));

    const lossHistory = (Array.isArray(state.lossHistory) ? state.lossHistory : [])
      .filter((pt) => pt && Number.isFinite(pt.epoch) && Number.isFinite(pt.loss))
      .slice(-200)
      .map((pt) => ({
        epoch: Math.max(0, Math.round(pt.epoch)),
        loss: Number(pt.loss)
      }));

    const lr = finiteNum(opts.lr, 0.1);
    const projectName =
      typeof state.projectName === 'string' && state.projectName.trim()
        ? state.projectName.trim()
        : '未命名工程';
    const project = {
      format: FORMAT,
      version: VERSION,
      savedAt: new Date().toISOString(),
      meta: {
        name: projectName,
        presetId: state.currentPresetId ? String(state.currentPresetId) : null
      },
      graph: {
        nodes,
        edges
      },
      training: {
        lr: lr > 0 ? lr : 0.1,
        sgdMode: Boolean(state.sgdMode),
        epoch: Math.max(0, Math.round(finiteNum(state.epoch, 0))),
        inspectedSampleIdx: Math.max(0, Math.round(finiteNum(state.inspectedSampleIdx, 0))),
        lossHistory
      },
      data: {
        samples
      },
      ui: {
        selectedNodeId: state.selectedNodeId && nodeIds.has(String(state.selectedNodeId))
          ? String(state.selectedNodeId)
          : null,
        showWeightLabels: opts.showWeightLabels !== undefined ? Boolean(opts.showWeightLabels) : true,
        showGradLabels: opts.showGradLabels !== undefined ? Boolean(opts.showGradLabels) : true
      }
    };

    if (opts.visualizer && typeof opts.visualizer === 'object') {
      const v = opts.visualizer;
      project.visualizer = {
        preferredMode: v.preferredMode === 1 ? 1 : 2,
        view2DMode: v.view2DMode === '2d' ? '2d' : '3d',
        axisA: Math.max(0, Math.round(finiteNum(v.axisA, 0))),
        axisB: Math.max(0, Math.round(finiteNum(v.axisB, 1))),
        outAxis: Math.max(0, Math.round(finiteNum(v.outAxis, 0))),
        fixedValues: Array.isArray(v.fixedValues) ? v.fixedValues.map((x) => finiteNum(x, 0)) : [],
        camera: v.camera && typeof v.camera === 'object'
          ? {
              yaw: finiteNum(v.camera.yaw, -0.68),
              pitch: finiteNum(v.camera.pitch, 0.48),
              zoom: finiteNum(v.camera.zoom, 1.0)
            }
          : { yaw: -0.68, pitch: 0.48, zoom: 1.0 }
      };
    }

    return project;
  }

  function tryParseJsonLenient(text) {
    let cleaned = String(text || '').replace(/^\uFEFF/, '').trim();
    if (!cleaned) {
      return { ok: false, error: '文件内容为空。' };
    }
    if (/^\{\\rtf/i.test(cleaned)) {
      return { ok: false, error: '检测到 RTF 富文本格式，请改用纯文本（UTF-8）保存为 .json。' };
    }

    const fenceMatch = cleaned.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/i);
    if (fenceMatch) {
      cleaned = fenceMatch[1].trim();
    }

    const candidates = [cleaned];
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      const sliced = cleaned.slice(firstBrace, lastBrace + 1);
      if (sliced !== cleaned) candidates.push(sliced);
    }

    let lastErr = null;
    for (const cand of candidates) {
      try {
        return { ok: true, data: JSON.parse(cand) };
      } catch (err) {
        lastErr = err;
      }
      // Fallback: normalize smart/curly quotes & trailing commas
      const normalized = cand
        .replace(/[\u201C\u201D]/g, '"')
        .replace(/,\s*([}\]])/g, '$1');
      if (normalized !== cand) {
        try {
          return { ok: true, data: JSON.parse(normalized) };
        } catch (err2) {
          lastErr = err2;
        }
      }
    }

    const detail = lastErr && lastErr.message ? `（${lastErr.message}）` : '';
    return { ok: false, error: `文件不是有效的 JSON 格式${detail}。` };
  }

  function parseProject(raw) {
    let data = raw;
    if (typeof raw === 'string') {
      const res = tryParseJsonLenient(raw);
      if (!res.ok) return res;
      data = res.data;
    }

    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return { ok: false, error: '工程文件结构无效。' };
    }

    if (data.format !== FORMAT) {
      return { ok: false, error: `无法识别的工程格式（需要 format = "${FORMAT}"）。` };
    }

    const ver = parseInt(data.version, 10);
    if (!Number.isFinite(ver) || ver < 1) {
      return { ok: false, error: '工程版本号无效。' };
    }
    if (ver > VERSION) {
      return { ok: false, error: `工程版本 v${ver} 高于当前支持的版本 v${VERSION}。` };
    }

    if (!data.graph || !Array.isArray(data.graph.nodes) || !Array.isArray(data.graph.edges)) {
      return { ok: false, error: '工程文件缺少有效的模块图数据（graph.nodes / graph.edges）。' };
    }

    const nodes = [];
    const seenNodeIds = new Set();

    for (let idx = 0; idx < data.graph.nodes.length; idx++) {
      const n = data.graph.nodes[idx];
      if (!n || typeof n !== 'object' || !VALID_NODE_TYPES.has(n.type)) {
        return { ok: false, error: `第 ${idx + 1} 个模块节点定义无效。` };
      }
      const id = typeof n.id === 'string' && n.id.trim() ? n.id.trim() : `n_loaded_${idx + 1}`;
      if (seenNodeIds.has(id)) {
        return { ok: false, error: `存在重复的模块 ID：${id}` };
      }
      seenNodeIds.add(id);

      const x = Math.round(finiteNum(n.x, 40 + idx * 240));
      const y = Math.round(finiteNum(n.y, 140));

      if (n.type === 'input') {
        nodes.push({
          id,
          type: 'input',
          x,
          y,
          dim: posInt(n.dim, 1),
          runtime: null
        });
      } else if (n.type === 'dense') {
        const inDim = posInt(n.inDim, 1);
        const outDim = posInt(n.outDim, 1);
        const weights = Array.from({ length: inDim }, (_, i) =>
          Array.from({ length: outDim }, (_, k) => {
            const val = n.weights && Array.isArray(n.weights[i]) ? Number(n.weights[i][k]) : 0;
            return Number.isFinite(val) ? val : 0;
          })
        );
        const biases = Array.from({ length: outDim }, (_, k) => {
          const val = Array.isArray(n.biases) ? Number(n.biases[k]) : 0;
          return Number.isFinite(val) ? val : 0;
        });

        nodes.push({
          id,
          type: 'dense',
          x,
          y,
          inDim,
          outDim,
          weights,
          biases,
          gradW: null,
          gradB: null,
          deltaW: null,
          deltaB: null,
          runtime: null
        });
      } else if (n.type === 'activation') {
        const actName = VALID_ACTIVATIONS.has(n.activation) ? n.activation : 'sigmoid';
        const actNode = {
          id,
          type: 'activation',
          x,
          y,
          activation: actName,
          dim: posInt(n.dim, 1),
          runtime: null
        };
        if (actName === 'leaky_relu') {
          const s = Number(n.leakySlope);
          actNode.leakySlope = Number.isFinite(s) && s >= 0 ? s : 0.01;
        }
        nodes.push(actNode);
      } else if (n.type === 'loss') {
        nodes.push({
          id,
          type: 'loss',
          x,
          y,
          lossType: VALID_LOSSES.has(n.lossType) ? n.lossType : 'half_sse',
          dim: posInt(n.dim, 1),
          runtime: null
        });
      }
    }

    const edges = [];
    const usedFrom = new Set();
    const usedTo = new Set();
    const nodeById = new Map(nodes.map((n) => [n.id, n]));

    for (let idx = 0; idx < data.graph.edges.length; idx++) {
      const e = data.graph.edges[idx];
      if (!e || typeof e !== 'object') continue;
      const from = String(e.from || '');
      const to = String(e.to || '');
      if (!nodeById.has(from) || !nodeById.has(to) || from === to) continue;
      if (nodeById.get(from).type === 'loss' || nodeById.get(to).type === 'input') continue;
      if (usedFrom.has(from) || usedTo.has(to)) continue;
      usedFrom.add(from);
      usedTo.add(to);
      edges.push({
        id: typeof e.id === 'string' && e.id.trim() ? e.id.trim() : `e_loaded_${idx + 1}`,
        from,
        to
      });
    }

    const rawSamples =
      data.data && Array.isArray(data.data.samples)
        ? data.data.samples
        : Array.isArray(data.samples)
        ? data.samples
        : [];

    const samples = rawSamples
      .filter((s) => s && typeof s === 'object')
      .map((s) => {
        const xArr = Array.isArray(s.x) ? s.x.map((v) => finiteNum(v, 0)) : [];
        const dSrc = Array.isArray(s.d) ? s.d : Array.isArray(s.y) ? s.y : [];
        const dArr = dSrc.map((v) => finiteNum(v, 0));
        return { x: xArr, d: dArr };
      });

    const tr = data.training && typeof data.training === 'object' ? data.training : {};
    const lrVal = finiteNum(tr.lr, 0.1);
    const lossHistory = Array.isArray(tr.lossHistory)
      ? tr.lossHistory
          .filter((pt) => pt && Number.isFinite(Number(pt.epoch)) && Number.isFinite(Number(pt.loss)))
          .slice(-200)
          .map((pt) => ({
            epoch: Math.max(0, Math.round(Number(pt.epoch))),
            loss: Number(pt.loss)
          }))
      : [];

    const uiRaw = data.ui && typeof data.ui === 'object' ? data.ui : {};
    const selectedNodeId =
      typeof uiRaw.selectedNodeId === 'string' && seenNodeIds.has(uiRaw.selectedNodeId)
        ? uiRaw.selectedNodeId
        : null;

    const metaRaw = data.meta && typeof data.meta === 'object' ? data.meta : {};
    const presetId = typeof metaRaw.presetId === 'string' && metaRaw.presetId.trim() ? metaRaw.presetId.trim() : null;
    const projectName = typeof metaRaw.name === 'string' && metaRaw.name.trim() ? metaRaw.name.trim() : null;

    let visualizer = null;
    if (data.visualizer && typeof data.visualizer === 'object') {
      const v = data.visualizer;
      visualizer = {
        preferredMode: v.preferredMode === 1 ? 1 : 2,
        view2DMode: v.view2DMode === '2d' ? '2d' : '3d',
        axisA: Math.max(0, Math.round(finiteNum(v.axisA, 0))),
        axisB: Math.max(0, Math.round(finiteNum(v.axisB, 1))),
        outAxis: Math.max(0, Math.round(finiteNum(v.outAxis, 0))),
        fixedValues: Array.isArray(v.fixedValues) ? v.fixedValues.map((x) => finiteNum(x, 0)) : [],
        camera: v.camera && typeof v.camera === 'object'
          ? {
              yaw: finiteNum(v.camera.yaw, -0.68),
              pitch: finiteNum(v.camera.pitch, 0.48),
              zoom: finiteNum(v.camera.zoom, 1.0)
            }
          : null
      };
    }

    return {
      ok: true,
      project: {
        format: FORMAT,
        version: VERSION,
        savedAt: typeof data.savedAt === 'string' ? data.savedAt : null,
        meta: { name: projectName, presetId },
        graph: { nodes, edges },
        training: {
          lr: lrVal > 0 ? lrVal : 0.1,
          sgdMode: Boolean(tr.sgdMode),
          epoch: Math.max(0, Math.round(finiteNum(tr.epoch, 0))),
          inspectedSampleIdx: Math.max(0, Math.round(finiteNum(tr.inspectedSampleIdx, 0))),
          lossHistory
        },
        data: { samples },
        ui: {
          selectedNodeId,
          showWeightLabels: uiRaw.showWeightLabels !== undefined ? Boolean(uiRaw.showWeightLabels) : true,
          showGradLabels: uiRaw.showGradLabels !== undefined ? Boolean(uiRaw.showGradLabels) : true
        },
        visualizer
      }
    };
  }

  function saveToStorage(projectObj) {
    try {
      if (!global.localStorage) return false;
      global.localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(projectObj));
      return true;
    } catch (_) {
      return false;
    }
  }

  function loadFromStorage() {
    try {
      if (!global.localStorage) return null;
      const raw = global.localStorage.getItem(AUTOSAVE_KEY);
      if (!raw) return null;
      const parsed = parseProject(raw);
      return parsed.ok ? parsed.project : null;
    } catch (_) {
      return null;
    }
  }

  function clearStorage() {
    try {
      if (global.localStorage) global.localStorage.removeItem(AUTOSAVE_KEY);
    } catch (_) {
      // ignore
    }
  }

  function makeFilename(projectObj) {
    const rawName =
      projectObj && projectObj.meta && projectObj.meta.name
        ? projectObj.meta.name
        : projectObj && projectObj.meta && projectObj.meta.presetId
        ? projectObj.meta.presetId
        : 'project';
    const base = String(rawName)
      .trim()
      .replace(/[\\/:*?"<>|]+/g, '')
      .replace(/\s+/g, '-')
      .slice(0, 48);
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
    return `${base || 'dldl-project'}-${stamp}.dldl.json`;
  }

  function buildAiPrompt(userInstruction, currentProjectObj) {
    const trimmedUser = typeof userInstruction === 'string' ? userInstruction.trim() : '';
    const sections = [
      '你是一名神经网络工程配置生成器，请为「DeepLearningTheDeepLearning」交互式可视化神经网络模拟器创建或编辑工程文件。',
      '',
      '【严格输出要求】',
      '1. 只输出合法的纯 JSON 文本，不要包含 ```json 或 ``` 代码块标记，不要输出任何额外说明、前后缀或注释。',
      '2. 输出内容必须可直接保存为 .json（或 .dldl.json）文件并被系统无报错导入。',
      '',
      '【工程 JSON 格式规范 (format = "dldl-project", version = 1)】',
      '{',
      '  "format": "dldl-project",',
      '  "version": 1,',
      '  "meta": { "name": "工程名称（简短清晰）", "presetId": null },',
      '  "graph": {',
      '    "nodes": [',
      '      { "id": "n_in", "type": "input", "x": 40, "y": 150, "dim": 2 },',
      '      { "id": "n_d1", "type": "dense", "x": 300, "y": 120, "inDim": 2, "outDim": 3, "weights": [[0.5,-0.4,0.2],[-0.3,0.6,-0.1]], "biases": [0.0,0.1,-0.1] },',
      '      { "id": "n_a1", "type": "activation", "x": 640, "y": 135, "activation": "sigmoid", "dim": 3 },',
      '      { "id": "n_loss", "type": "loss", "x": 920, "y": 140, "lossType": "half_sse", "dim": 3 }',
      '    ],',
      '    "edges": [',
      '      { "id": "e1", "from": "n_in", "to": "n_d1" },',
      '      { "id": "e2", "from": "n_d1", "to": "n_a1" },',
      '      { "id": "e3", "from": "n_a1", "to": "n_loss" }',
      '    ]',
      '  },',
      '  "training": {',
      '    "lr": 0.1,',
      '    "sgdMode": false,',
      '    "epoch": 0,',
      '    "inspectedSampleIdx": 0,',
      '    "lossHistory": []',
      '  },',
      '  "data": {',
      '    "samples": [',
      '      { "x": [0.0, 1.0], "d": [0.2, 0.8, 0.5] }',
      '    ]',
      '  },',
      '  "ui": {',
      '    "selectedNodeId": "n_d1",',
      '    "showWeightLabels": true,',
      '    "showGradLabels": true',
      '  }',
      '}',
      '',
      '【结构与数学约束】',
      '- 节点类型仅限：input（dim ≥ 1，无上限）、dense（inDim ≥ 1, outDim ≥ 1，无上限）、activation（activation: "linear" | "sigmoid" | "tanh" | "softmax" | "unit_step" | "leaky_relu"；当为 "leaky_relu" 时可设 leakySlope ≥ 0，默认 0.01，为 0 即标准 ReLU）、loss（lossType: "half_sse" | "cross_entropy" | "kl_divergence"）。',
      '- dense.weights 的矩阵形状严格为 inDim × outDim（外层长度 = inDim，内层每行长度 = outDim，weights[i][k] 表示第 i+1 个输入到第 k+1 个神经元的权重，计算 u = Wᵀx + b）；biases 长度严格等于 outDim。',
      '- edges 构成从 input 到 loss 的单链拓扑（每个节点最多 1 条入边和 1 条出边），相邻节点维度严格衔接；节点 x 坐标从左到右每次递增约 280~340 以便展示。',
      '- data.samples 中每条样本的 x 长度等于 input.dim，期望输出 d 长度等于最终输出维度。',
      '- 若使用 cross_entropy 或 kl_divergence：单输出（二分类/伯努利分布）前接 sigmoid，d[0] ∈ [0, 1]；多输出（多分类/离散分布）前接 softmax，d 须为合法概率分布（非负且和为 1，如概率分布或 one-hot）。',
      '- GD 总损失按样本求和 J = Σ J_p（非平均），请结合样本数与激活函数设置合理的正学习率 lr（如线性 SE 约 0.02~0.1，Sigmoid/MLP 约 0.2~0.6）。',
      '- 如创建全新网络或大幅改动结构，将 epoch 设为 0、lossHistory 设为 []；如仅微调现有工程并保留训练历史，可保留原 epoch 与 lossHistory。'
    ];

    if (currentProjectObj && typeof currentProjectObj === 'object') {
      sections.push(
        '',
        '【当前工程 JSON（若用户要求编辑当前工程请在此基础上修改；若要求新建可仅作参考）】',
        JSON.stringify(currentProjectObj, null, 2)
      );
    }

    sections.push(
      '',
      '【用户需求】',
      trimmedUser || '请根据以上规范创建一个适合教学演示的神经网络工程，直接输出纯 JSON 文本。'
    );

    return sections.join('\n');
  }

  NNLab.Project = {
    FORMAT,
    VERSION,
    AUTOSAVE_KEY,
    serializeProject,
    parseProject,
    saveToStorage,
    loadFromStorage,
    clearStorage,
    makeFilename,
    buildAiPrompt
  };
})(typeof window !== 'undefined' ? window : globalThis);
