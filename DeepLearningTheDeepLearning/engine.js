(function (global) {
  'use strict';

  const NNLab = (global.NNLab = global.NNLab || {});

  const EPS = 1e-7;

  function clamp(val, lo, hi) {
    return val < lo ? lo : val > hi ? hi : val;
  }

  function unitStep(u) {
    return u >= 0 ? 1 : 0;
  }

  function getLeakySlope(node) {
    const raw = node && node.leakySlope !== undefined && node.leakySlope !== null ? Number(node.leakySlope) : 0.01;
    return Number.isFinite(raw) && raw >= 0 ? raw : 0.01;
  }

  function leakyRelu(u, slope) {
    return u >= 0 ? u : slope === 0 ? 0 : slope * u;
  }

  function tanhAct(u) {
    return Math.tanh(u);
  }

  function sigmoid(u) {
    if (u >= 0) {
      const eu = Math.exp(-u);
      return 1 / (1 + eu);
    }
    const eu = Math.exp(u);
    return eu / (1 + eu);
  }

  function softmax(vec) {
    let maxVal = -Infinity;
    for (let k = 0; k < vec.length; k++) {
      if (vec[k] > maxVal) maxVal = vec[k];
    }
    const exps = new Array(vec.length);
    let sum = 0;
    for (let k = 0; k < vec.length; k++) {
      const e = Math.exp(vec[k] - maxVal);
      exps[k] = e;
      sum += e;
    }
    const out = new Array(vec.length);
    for (let k = 0; k < vec.length; k++) {
      out[k] = exps[k] / sum;
    }
    return out;
  }

  function randUniform(limit) {
    return (Math.random() * 2 - 1) * limit;
  }

  function initWeightValue(inDim, outDim) {
    const limit = Math.max(0.85, Math.sqrt(6 / Math.max(2, inDim + outDim)) * 1.15);
    return Math.round(randUniform(limit) * 1000) / 1000;
  }

  function initBiasValue() {
    return Math.round(randUniform(0.35) * 1000) / 1000;
  }

  /**
   * Weight matrix W has shape n x K (inDim x outDim):
   * W = (w_1 ... w_K), where W[i][k] connects input i to neuron k.
   * Bias vector b has shape K (outDim).
   */
  function createDenseParams(inDim, outDim) {
    const weights = [];
    for (let i = 0; i < inDim; i++) {
      const row = [];
      for (let k = 0; k < outDim; k++) {
        row.push(initWeightValue(inDim, outDim));
      }
      weights.push(row);
    }
    const biases = [];
    for (let k = 0; k < outDim; k++) {
      biases.push(initBiasValue());
    }
    return { weights, biases };
  }

  function resizeDenseParams(node, newInDim, newOutDim) {
    const oldW = Array.isArray(node.weights) ? node.weights : [];
    const oldB = Array.isArray(node.biases) ? node.biases : [];
    const weights = [];
    for (let i = 0; i < newInDim; i++) {
      const row = [];
      const oldRow = oldW[i];
      for (let k = 0; k < newOutDim; k++) {
        if (oldRow && typeof oldRow[k] === 'number' && Number.isFinite(oldRow[k])) {
          row.push(oldRow[k]);
        } else {
          row.push(initWeightValue(newInDim, newOutDim));
        }
      }
      weights.push(row);
    }
    const biases = [];
    for (let k = 0; k < newOutDim; k++) {
      if (typeof oldB[k] === 'number' && Number.isFinite(oldB[k])) {
        biases.push(oldB[k]);
      } else {
        biases.push(initBiasValue());
      }
    }
    node.inDim = newInDim;
    node.outDim = newOutDim;
    node.weights = weights;
    node.biases = biases;
    node.gradW = null;
    node.gradB = null;
    node.deltaW = null;
    node.deltaB = null;
  }

  function resetAllWeights(graph) {
    for (const node of graph.nodes) {
      if (node.type === 'dense') {
        const params = createDenseParams(node.inDim || 1, node.outDim || 1);
        node.weights = params.weights;
        node.biases = params.biases;
        node.gradW = null;
        node.gradB = null;
        node.deltaW = null;
        node.deltaB = null;
      }
      node.runtime = null;
    }
  }

  function clearRuntime(graph) {
    for (const node of graph.nodes) {
      node.runtime = null;
      if (node.type === 'dense') {
        node.gradW = null;
        node.gradB = null;
        node.deltaW = null;
        node.deltaB = null;
      }
    }
  }

  function propagateSubchains(graph, nodeMap, outEdgeMap, skipIds) {
    const inCount = new Map();
    for (const e of graph.edges) {
      if (nodeMap.has(e.from) && nodeMap.has(e.to) && !skipIds.has(e.from) && !skipIds.has(e.to)) {
        inCount.set(e.to, (inCount.get(e.to) || 0) + 1);
      }
    }

    const visited = new Set(skipIds);

    function walkFrom(startNode) {
      let cur = startNode;
      let curDim = null;

      while (cur && !visited.has(cur.id)) {
        visited.add(cur.id);
        if (cur.type === 'input') {
          cur.dim = Math.max(1, Math.round(cur.dim || 1));
          curDim = cur.dim;
        } else if (cur.type === 'dense') {
          const dIn = curDim !== null ? curDim : Math.max(1, Math.round(cur.inDim || 2));
          const dOut = Math.max(1, Math.round(cur.outDim || 2));
          if (
            cur.inDim !== dIn ||
            cur.outDim !== dOut ||
            !Array.isArray(cur.weights) ||
            cur.weights.length !== dIn ||
            (cur.weights[0] && cur.weights[0].length !== dOut)
          ) {
            resizeDenseParams(cur, dIn, dOut);
          }
          curDim = cur.outDim;
        } else if (cur.type === 'activation') {
          if (curDim !== null) {
            cur.dim = curDim;
          } else {
            cur.dim = Math.max(1, Math.round(cur.dim || 1));
            curDim = cur.dim;
          }
        } else if (cur.type === 'loss') {
          if (curDim !== null) {
            cur.dim = curDim;
          } else {
            cur.dim = Math.max(1, Math.round(cur.dim || 1));
          }
          break;
        }

        const edge = outEdgeMap.get(cur.id);
        if (!edge) break;
        const next = nodeMap.get(edge.to);
        if (!next || next.type === 'input') break;
        cur = next;
      }
    }

    // First walk from every disconnected root (no incoming edge from another unskipped node)
    for (const node of graph.nodes) {
      if (!visited.has(node.id) && !inCount.get(node.id)) {
        walkFrom(node);
      }
    }
    // Fallback for any disconnected cycle components
    for (const node of graph.nodes) {
      if (!visited.has(node.id)) {
        walkFrom(node);
      }
    }
  }

  function analyzeGraph(graph) {
    const nodeMap = new Map();
    for (const n of graph.nodes) {
      nodeMap.set(n.id, n);
    }

    const outEdgeMap = new Map();
    for (const e of graph.edges) {
      if (nodeMap.has(e.from) && nodeMap.has(e.to)) {
        outEdgeMap.set(e.from, e);
      }
    }

    const inputNodes = graph.nodes.filter((n) => n.type === 'input');
    if (inputNodes.length === 0) {
      propagateSubchains(graph, nodeMap, outEdgeMap, new Set());
      return {
        validForward: false,
        validTrain: false,
        statusLevel: 'err',
        statusText: '缺少输入层',
        chain: [],
        activeNodeIds: new Set(),
        activeEdgeIds: new Set(),
        inputNode: null,
        outputNode: null,
        lossNode: null,
        inputDim: 1,
        outputDim: 1,
        denseNodes: []
      };
    }

    const inputNode = inputNodes.find((n) => outEdgeMap.has(n.id)) || inputNodes[0];

    const chain = [];
    const activeNodeIds = new Set();
    const activeEdgeIds = new Set();
    let hasCycle = false;

    let cursor = inputNode;
    while (cursor) {
      if (activeNodeIds.has(cursor.id)) {
        hasCycle = true;
        break;
      }
      chain.push(cursor);
      activeNodeIds.add(cursor.id);

      if (cursor.type === 'loss') {
        break;
      }

      const edge = outEdgeMap.get(cursor.id);
      if (!edge) break;
      activeEdgeIds.add(edge.id);
      cursor = nodeMap.get(edge.to);
    }

    if (hasCycle) {
      return {
        validForward: false,
        validTrain: false,
        statusLevel: 'err',
        statusText: '检测到环路连接',
        chain,
        activeNodeIds,
        activeEdgeIds,
        inputNode,
        outputNode: null,
        lossNode: null,
        inputDim: inputNode.dim || 1,
        outputDim: 1,
        denseNodes: []
      };
    }

    let curDim = Math.max(1, Math.round(inputNode.dim || 1));
    inputNode.dim = curDim;

    let outputNode = inputNode;
    let lossNode = null;
    const denseNodes = [];

    for (let idx = 1; idx < chain.length; idx++) {
      const node = chain[idx];
      if (node.type === 'dense') {
        const targetOut = Math.max(1, Math.round(node.outDim || 1));
        if (
          node.inDim !== curDim ||
          node.outDim !== targetOut ||
          !Array.isArray(node.weights) ||
          node.weights.length !== curDim ||
          (node.weights[0] && node.weights[0].length !== targetOut)
        ) {
          resizeDenseParams(node, curDim, targetOut);
        }
        curDim = node.outDim;
        outputNode = node;
        denseNodes.push(node);
      } else if (node.type === 'activation') {
        node.dim = curDim;
        outputNode = node;
      } else if (node.type === 'loss') {
        node.dim = curDim;
        lossNode = node;
      } else if (node.type === 'input') {
        return {
          validForward: false,
          validTrain: false,
          statusLevel: 'err',
          statusText: '输入层只能位于起点',
          chain,
          activeNodeIds,
          activeEdgeIds,
          inputNode,
          outputNode,
          lossNode: null,
          inputDim: inputNode.dim,
          outputDim: curDim,
          denseNodes
        };
      }
    }

    propagateSubchains(graph, nodeMap, outEdgeMap, activeNodeIds);

    const inputDim = inputNode.dim;
    const outputDim = curDim;
    const validForward = chain.length >= 1;
    const validTrain = Boolean(lossNode && denseNodes.length > 0);

    let statusLevel = 'ok';
    let statusText = `${inputDim}→${outputDim}`;
    if (!lossNode) {
      statusLevel = 'warn';
      statusText = '未连接损失函数';
    } else if (denseNodes.length === 0) {
      statusLevel = 'warn';
      statusText = '无可训练全连接层';
    }

    return {
      validForward,
      validTrain,
      statusLevel,
      statusText,
      chain,
      activeNodeIds,
      activeEdgeIds,
      inputNode,
      outputNode,
      lossNode,
      inputDim,
      outputDim,
      denseNodes
    };
  }

  /**
   * Forward pass for P samples: {(x_p, d_p)}_{p=1}^P.
   * Dense: u_p = W^T x_p + b  (W in R^{n x K})
   * Activation: y_p = f(u_p)
   * Loss: J = sum_{p=1}^P J_p
   */
  function forward(graph, samples, analysis) {
    const info = analysis || analyzeGraph(graph);
    if (!info.validForward || !samples || samples.length === 0) {
      return null;
    }

    const P = samples.length;
    const chain = info.chain;

    for (const node of graph.nodes) {
      node.runtime = null;
    }

    let currentBatch = samples.map((s) => {
      const vec = new Array(info.inputDim);
      for (let i = 0; i < info.inputDim; i++) {
        const v = Number(s.x[i]);
        vec[i] = Number.isFinite(v) ? v : 0;
      }
      return vec;
    });

    info.inputNode.runtime = {
      inputs: currentBatch,
      outputs: currentBatch,
      gradIn: null,
      gradOut: null
    };

    for (let idx = 1; idx < chain.length; idx++) {
      const node = chain[idx];

      if (node.type === 'dense') {
        const nextBatch = new Array(P);
        const W = node.weights; // shape n x K
        const b = node.biases;  // shape K
        const inDim = node.inDim;
        const outDim = node.outDim;

        for (let p = 0; p < P; p++) {
          const x = currentBatch[p];
          const u = new Array(outDim);
          for (let k = 0; k < outDim; k++) {
            let sum = b[k];
            for (let i = 0; i < inDim; i++) {
              sum += W[i][k] * x[i];
            }
            u[k] = sum;
          }
          nextBatch[p] = u;
        }

        node.runtime = {
          inputs: currentBatch,
          outputs: nextBatch,
          gradIn: null,
          gradOut: null
        };
        currentBatch = nextBatch;
      } else if (node.type === 'activation') {
        const nextBatch = new Array(P);
        const act = node.activation || 'linear';

        for (let p = 0; p < P; p++) {
          const u = currentBatch[p];
          if (act === 'linear') {
            nextBatch[p] = u.slice();
          } else if (act === 'sigmoid') {
            const y = new Array(u.length);
            for (let k = 0; k < u.length; k++) {
              y[k] = sigmoid(u[k]);
            }
            nextBatch[p] = y;
          } else if (act === 'tanh') {
            const y = new Array(u.length);
            for (let k = 0; k < u.length; k++) {
              y[k] = tanhAct(u[k]);
            }
            nextBatch[p] = y;
          } else if (act === 'softmax') {
            nextBatch[p] = softmax(u);
          } else if (act === 'unit_step') {
            const y = new Array(u.length);
            for (let k = 0; k < u.length; k++) {
              y[k] = unitStep(u[k]);
            }
            nextBatch[p] = y;
          } else if (act === 'leaky_relu') {
            const slope = getLeakySlope(node);
            const y = new Array(u.length);
            for (let k = 0; k < u.length; k++) {
              y[k] = leakyRelu(u[k], slope);
            }
            nextBatch[p] = y;
          } else {
            nextBatch[p] = u.slice();
          }
        }

        node.runtime = {
          inputs: currentBatch,
          outputs: nextBatch,
          gradIn: null,
          gradOut: null
        };
        currentBatch = nextBatch;
      } else if (node.type === 'loss') {
        const lossType = node.lossType || 'half_sse';
        const sampleLosses = new Array(P);
        let totalLoss = 0;
        const desiredList = samples.map((s) => {
          const src = s.d || s.y || [];
          const vec = new Array(info.outputDim);
          for (let k = 0; k < info.outputDim; k++) {
            const v = Number(src[k]);
            vec[k] = Number.isFinite(v) ? v : 0;
          }
          return vec;
        });

        const warnings = [];
        const addWarn = (msg) => {
          if (msg && !warnings.includes(msg)) warnings.push(msg);
        };
        const prevNode = idx > 0 ? chain[idx - 1] : null;
        const prevAct = prevNode && prevNode.type === 'activation' ? prevNode.activation : null;

        if (lossType === 'cross_entropy' || lossType === 'kl_divergence') {
          const lossLabel = lossType === 'kl_divergence' ? 'KL 散度' : '交叉熵';
          if (info.outputDim === 1 && prevAct !== 'sigmoid') {
            addWarn(`前一层未接 Sigmoid：当前输出 y 未经概率归一化，继续训练易越出 (0, 1) 导致截断失真或无法收敛。`);
          } else if (info.outputDim >= 2 && prevAct !== 'softmax') {
            addWarn(`前一层未接 Softmax：多维${lossLabel}要求输出 y 为非负且和为 1 的概率分布，直接连接可能导致梯度异常或不收敛。`);
          }
        }

        for (let p = 0; p < P; p++) {
          const yVec = currentBatch[p];
          const dVec = desiredList[p];
          let Jp = 0;

          if (lossType === 'half_sse') {
            for (let k = 0; k < yVec.length; k++) {
              const diff = dVec[k] - yVec[k];
              Jp += 0.5 * diff * diff;
            }
          } else if (lossType === 'cross_entropy' || lossType === 'kl_divergence') {
            const isKL = lossType === 'kl_divergence';
            const lossLabel = isKL ? 'KL 散度' : '交叉熵';
            if (yVec.length === 1) {
              const rawY = yVec[0];
              if (rawY <= 0 || rawY >= 1) {
                addWarn('输出 y 超出 (0, 1) 区间：已截断至 [10⁻⁷, 1−10⁻⁷] 套用公式，梯度可能失真或剧烈震荡。');
              }
              const d = dVec[0];
              if (d < 0 || d > 1) {
                addWarn(`期望值 d 超出 [0, 1]：二元${lossLabel}期望 d ∈ [0, 1]。`);
              }
              const yClamped = clamp(rawY, EPS, 1 - EPS);
              if (isKL) {
                const dClamped = clamp(d, 0, 1);
                if (dClamped > 0) Jp += dClamped * Math.log(dClamped / yClamped);
                if (1 - dClamped > 0) Jp += (1 - dClamped) * Math.log((1 - dClamped) / (1 - yClamped));
              } else {
                Jp = -(d * Math.log(yClamped) + (1 - d) * Math.log(1 - yClamped));
              }
            } else {
              let probSum = 0;
              let desiredSum = 0;
              let badProb = false;
              let badDesired = false;
              for (let k = 0; k < yVec.length; k++) {
                const rawY = yVec[k];
                if (rawY <= 0 || rawY > 1) badProb = true;
                if (dVec[k] < 0) badDesired = true;
                probSum += rawY;
                desiredSum += dVec[k];
                const yClamped = clamp(rawY, EPS, 1);
                if (isKL) {
                  if (dVec[k] > 0) {
                    Jp += dVec[k] * Math.log(dVec[k] / yClamped);
                  }
                } else {
                  Jp -= dVec[k] * Math.log(yClamped);
                }
              }
              if (badProb || Math.abs(probSum - 1) > 0.05) {
                addWarn('输出 y 非合法概率分布（存在 ≤0/>1 分量或 Σy ≠ 1）：已截断套用公式，结果与梯度可能失真。');
              }
              if (badDesired || Math.abs(desiredSum - 1) > 0.05) {
                addWarn(`期望 d 非合法概率分布：多分类${lossLabel}期望各分量 dₖ ≥ 0 且 Σdₖ = 1（如概率分布或 one-hot）。`);
              }
            }
          }

          sampleLosses[p] = Jp;
          totalLoss += Jp;
        }

        const warning = warnings.length > 0 ? warnings.join(' ') : null;
        const batchLoss = totalLoss; // J = sum_{p=1}^P J_p
        node.runtime = {
          inputs: currentBatch,
          targets: desiredList,
          sampleLosses,
          batchLoss,
          warning,
          warnings,
          gradIn: null
        };

        return {
          analysis: info,
          predictions: currentBatch,
          targets: desiredList,
          sampleLosses,
          batchLoss,
          warning,
          warnings
        };
      }
    }

    return {
      analysis: info,
      predictions: currentBatch,
      targets: samples.map((s) => (s.d || s.y || []).slice(0, info.outputDim)),
      sampleLosses: null,
      batchLoss: null,
      warning: null,
      warnings: []
    };
  }

  /**
   * Backward pass computing exact gradients ∇_y J_p, ∇_u J_p, ∇_W J = sum_p x_p (∇_u J_p)^T, ∇_b J = sum_p ∇_u J_p.
   */
  function backward(graph, samples, forwardResult) {
    if (!forwardResult || !forwardResult.analysis || !forwardResult.analysis.lossNode) {
      return null;
    }

    const info = forwardResult.analysis;
    const chain = info.chain;
    const P = samples.length;
    const lossNode = info.lossNode;
    const lossType = lossNode.lossType || 'half_sse';
    const lossRt = lossNode.runtime;

    if (!lossRt) return null;

    // 1. Compute ∇_y J_p at the Loss node
    const lossGradIn = new Array(P);
    for (let p = 0; p < P; p++) {
      const yVec = lossRt.inputs[p];
      const dVec = lossRt.targets[p];
      const g = new Array(yVec.length);

      if (lossType === 'half_sse') {
        for (let k = 0; k < yVec.length; k++) {
          g[k] = -(dVec[k] - yVec[k]);
        }
      } else if (lossType === 'cross_entropy' || lossType === 'kl_divergence') {
        if (yVec.length === 1) {
          const yClamped = clamp(yVec[0], EPS, 1 - EPS);
          const d = lossType === 'kl_divergence' ? clamp(dVec[0], 0, 1) : dVec[0];
          g[0] = -d / yClamped + (1 - d) / (1 - yClamped);
        } else {
          for (let k = 0; k < yVec.length; k++) {
            const yClamped = clamp(yVec[k], EPS, 1);
            const dk = lossType === 'kl_divergence' ? Math.max(0, dVec[k]) : dVec[k];
            g[k] = -dk / yClamped;
          }
        }
      }
      lossGradIn[p] = g;
    }
    lossRt.gradIn = lossGradIn;

    let upstreamGrad = lossGradIn;
    const lossIdx = chain.length - 1;

    // 2. Backpropagate through preceding layers
    for (let idx = lossIdx - 1; idx >= 0; idx--) {
      const node = chain[idx];
      const rt = node.runtime;
      if (!rt) continue;

      rt.gradOut = upstreamGrad;

      if (node.type === 'input') {
        rt.gradIn = upstreamGrad;
        break;
      }

      if (node.type === 'activation') {
        const act = node.activation || 'linear';
        const gradIn = new Array(P);
        const directlyBeforeProbLoss =
          idx === lossIdx - 1 && (lossType === 'cross_entropy' || lossType === 'kl_divergence');

        for (let p = 0; p < P; p++) {
          const y = rt.outputs[p];
          const gOut = upstreamGrad[p];
          const gIn = new Array(y.length);

          if (act === 'linear' || act === 'unit_step') {
            for (let k = 0; k < y.length; k++) {
              gIn[k] = gOut[k];
            }
          } else if (act === 'leaky_relu') {
            const slope = getLeakySlope(node);
            const uVec = rt.inputs[p];
            for (let k = 0; k < y.length; k++) {
              gIn[k] = gOut[k] * (uVec[k] >= 0 ? 1 : slope);
            }
          } else if (act === 'tanh') {
            for (let k = 0; k < y.length; k++) {
              gIn[k] = gOut[k] * (1 - y[k] * y[k]);
            }
          } else if (act === 'sigmoid') {
            if (directlyBeforeProbLoss && y.length === 1) {
              // Exact cancellation: ∇_u J_p = -(d_p - y_p)
              const d = lossType === 'kl_divergence' ? clamp(lossRt.targets[p][0], 0, 1) : lossRt.targets[p][0];
              gIn[0] = -(d - y[0]);
            } else {
              for (let k = 0; k < y.length; k++) {
                gIn[k] = gOut[k] * y[k] * (1 - y[k]);
              }
            }
          } else if (act === 'softmax') {
            if (directlyBeforeProbLoss && y.length >= 2) {
              // Exact cancellation: (∇_u J_p)_k = y_k * sum(d) - d_k
              const dVec = lossRt.targets[p];
              let dSum = 0;
              for (let j = 0; j < dVec.length; j++) {
                dSum += lossType === 'kl_divergence' ? Math.max(0, dVec[j]) : dVec[j];
              }
              for (let k = 0; k < y.length; k++) {
                const dk = lossType === 'kl_divergence' ? Math.max(0, dVec[k]) : dVec[k];
                gIn[k] = y[k] * dSum - dk;
              }
            } else {
              let dot = 0;
              for (let j = 0; j < y.length; j++) {
                dot += gOut[j] * y[j];
              }
              for (let k = 0; k < y.length; k++) {
                gIn[k] = y[k] * (gOut[k] - dot);
              }
            }
          }

          gradIn[p] = gIn;
        }

        rt.gradIn = gradIn;
        upstreamGrad = gradIn;
      } else if (node.type === 'dense') {
        const inDim = node.inDim;   // n
        const outDim = node.outDim; // K
        const W = node.weights;     // n x K

        // ∇_W J in R^{n x K}, ∇_b J in R^K (summed over p = 1..P)
        const gradW = Array.from({ length: inDim }, () => new Array(outDim).fill(0));
        const gradB = new Array(outDim).fill(0);
        const gradIn = new Array(P);

        for (let p = 0; p < P; p++) {
          const x = rt.inputs[p];
          const gU = upstreamGrad[p];
          const gX = new Array(inDim).fill(0);

          for (let k = 0; k < outDim; k++) {
            gradB[k] += gU[k];
          }
          for (let i = 0; i < inDim; i++) {
            const wRow = W[i];
            const gWRow = gradW[i];
            const xi = x[i];
            let sumX = 0;
            for (let k = 0; k < outDim; k++) {
              gWRow[k] += xi * gU[k];
              sumX += wRow[k] * gU[k];
            }
            gX[i] = sumX;
          }
          gradIn[p] = gX;
        }

        node.gradW = gradW;
        node.gradB = gradB;
        rt.gradIn = gradIn;
        upstreamGrad = gradIn;
      }
    }

    return {
      analysis: info,
      batchLoss: forwardResult.batchLoss
    };
  }

  /**
   * Gradient descent update: ΔW = -α ∇_W J, Δb = -α ∇_b J
   */
  function updateWeights(graph, alpha, analysis) {
    const info = analysis || analyzeGraph(graph);
    const safeAlpha = Number.isFinite(alpha) ? alpha : 0.1;
    let updatedCount = 0;

    for (const node of info.denseNodes) {
      if (!node.gradW || !node.gradB) continue;
      const inDim = node.inDim;
      const outDim = node.outDim;
      const deltaW = Array.from({ length: inDim }, () => new Array(outDim).fill(0));
      const deltaB = new Array(outDim).fill(0);

      for (let i = 0; i < inDim; i++) {
        for (let k = 0; k < outDim; k++) {
          const dw = -safeAlpha * node.gradW[i][k];
          deltaW[i][k] = dw;
          node.weights[i][k] += dw;
        }
      }
      for (let k = 0; k < outDim; k++) {
        const db = -safeAlpha * node.gradB[k];
        deltaB[k] = db;
        node.biases[k] += db;
      }

      node.deltaW = deltaW;
      node.deltaB = deltaB;
      updatedCount++;
    }

    return updatedCount;
  }

  /**
   * Fast side-effect-free inference for plotting curves and 3D surfaces.
   */
  function predictPoint(analysis, xVec) {
    if (!analysis || !analysis.validForward) return null;
    const chain = analysis.chain;
    let cur = xVec;

    for (let idx = 1; idx < chain.length; idx++) {
      const node = chain[idx];
      if (node.type === 'loss') break;

      if (node.type === 'dense') {
        const inDim = node.inDim;
        const outDim = node.outDim;
        const W = node.weights; // n x K
        const b = node.biases;
        const next = new Array(outDim);
        for (let k = 0; k < outDim; k++) {
          let sum = b[k];
          for (let i = 0; i < inDim; i++) {
            sum += W[i][k] * cur[i];
          }
          next[k] = sum;
        }
        cur = next;
      } else if (node.type === 'activation') {
        const act = node.activation || 'linear';
        if (act === 'linear') {
          // identity
        } else if (act === 'sigmoid') {
          const next = new Array(cur.length);
          for (let k = 0; k < cur.length; k++) {
            next[k] = sigmoid(cur[k]);
          }
          cur = next;
        } else if (act === 'tanh') {
          const next = new Array(cur.length);
          for (let k = 0; k < cur.length; k++) {
            next[k] = tanhAct(cur[k]);
          }
          cur = next;
        } else if (act === 'softmax') {
          cur = softmax(cur);
        } else if (act === 'unit_step') {
          const next = new Array(cur.length);
          for (let k = 0; k < cur.length; k++) {
            next[k] = unitStep(cur[k]);
          }
          cur = next;
        } else if (act === 'leaky_relu') {
          const slope = getLeakySlope(node);
          const next = new Array(cur.length);
          for (let k = 0; k < cur.length; k++) {
            next[k] = leakyRelu(cur[k], slope);
          }
          cur = next;
        }
      }
    }

    return cur;
  }

  function randNormal() {
    let u1 = 0;
    while (u1 <= 1e-12) u1 = Math.random();
    const u2 = Math.random();
    return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  }

  /**
   * Build Cholesky lower-triangular factor L (n x n) for equicorrelated matrix
   * R_ij = 1 (i=j), rho (i!=j), clamping rho into the strictly positive-definite interval.
   */
  function buildEquicorrCholesky(n, rawRho) {
    if (n <= 1) return [[1]];
    const minRho = -1 / (n - 1) + 0.01;
    const rho = clamp(Number.isFinite(rawRho) ? rawRho : 0, minRho, 0.99);
    const L = Array.from({ length: n }, () => new Array(n).fill(0));
    for (let i = 0; i < n; i++) {
      for (let j = 0; j <= i; j++) {
        let sum = i === j ? 1 : rho;
        for (let t = 0; t < j; t++) {
          sum -= L[i][t] * L[j][t];
        }
        if (i === j) {
          L[i][j] = Math.sqrt(Math.max(1e-9, sum));
        } else {
          L[i][j] = sum / L[j][j];
        }
      }
    }
    return L;
  }

  function round3(v) {
    const r = Math.round(v * 1000) / 1000;
    return Object.is(r, -0) ? 0 : r;
  }

  /**
   * Sample N points {(x_p, d_p)} from the configured Gaussian distribution model.
   * Modes:
   * - 'cluster': d_k ~ N(muD[k], sigmaD[k]^2)
   * - 'linear':  d_k = muD[k] + sum_i coupling[i][k] * (x_i - muX[i]) + N(0, sigmaD[k]^2)
   * - 'rbf':     d_k = muD[k] * exp(-0.5 * sum_i ((x_i - muX[i]) / max(sigmaX[i], 0.05))^2) + N(0, sigmaD[k]^2)
   */
  function sampleGaussianDataset(inDim, outDim, cfg) {
    const n = Math.max(1, Math.round(inDim || 1));
    const K = Math.max(1, Math.round(outDim || 1));
    const count = clamp(Math.round(Number(cfg && cfg.count) || 10), 1, 500);
    const mode = cfg && (cfg.mode === 'linear' || cfg.mode === 'rbf') ? cfg.mode : 'cluster';
    const L = buildEquicorrCholesky(n, Number(cfg && cfg.corr));

    const muX = Array.from({ length: n }, (_, i) => {
      const v = cfg && Array.isArray(cfg.muX) ? Number(cfg.muX[i]) : 0;
      return Number.isFinite(v) ? v : 0;
    });
    const sigmaX = Array.from({ length: n }, (_, i) => {
      const v = cfg && Array.isArray(cfg.sigmaX) ? Number(cfg.sigmaX[i]) : 0.45;
      return Number.isFinite(v) && v >= 0 ? v : 0.45;
    });
    const muD = Array.from({ length: K }, (_, k) => {
      const v = cfg && Array.isArray(cfg.muD) ? Number(cfg.muD[k]) : k === 0 ? 1 : 0;
      return Number.isFinite(v) ? v : 0;
    });
    const sigmaD = Array.from({ length: K }, (_, k) => {
      const v = cfg && Array.isArray(cfg.sigmaD) ? Number(cfg.sigmaD[k]) : 0;
      return Number.isFinite(v) && v >= 0 ? v : 0;
    });

    const out = [];
    for (let p = 0; p < count; p++) {
      const epsX = Array.from({ length: n }, () => randNormal());
      const x = new Array(n);
      for (let i = 0; i < n; i++) {
        let z = 0;
        for (let j = 0; j <= i; j++) {
          z += L[i][j] * epsX[j];
        }
        x[i] = round3(muX[i] + sigmaX[i] * z);
      }

      const d = new Array(K);
      let rbfFactor = 1;
      if (mode === 'rbf') {
        let sq = 0;
        for (let i = 0; i < n; i++) {
          const denom = Math.max(0.05, sigmaX[i]);
          const u = (x[i] - muX[i]) / denom;
          sq += u * u;
        }
        rbfFactor = Math.exp(-0.5 * sq);
      }

      for (let k = 0; k < K; k++) {
        let base = muD[k];
        if (mode === 'linear') {
          let lin = 0;
          for (let i = 0; i < n; i++) {
            const a =
              cfg && Array.isArray(cfg.coupling) && Array.isArray(cfg.coupling[i])
                ? Number(cfg.coupling[i][k])
                : 0;
            lin += (Number.isFinite(a) ? a : 0) * (x[i] - muX[i]);
          }
          base = muD[k] + lin;
        } else if (mode === 'rbf') {
          base = muD[k] * rbfFactor;
        }
        const noise = sigmaD[k] > 0 ? sigmaD[k] * randNormal() : 0;
        d[k] = round3(base + noise);
      }

      out.push({ x, d });
    }
    return out;
  }

  NNLab.Engine = {
    EPS,
    unitStep,
    getLeakySlope,
    leakyRelu,
    tanh: tanhAct,
    sigmoid,
    softmax,
    createDenseParams,
    resizeDenseParams,
    resetAllWeights,
    clearRuntime,
    analyzeGraph,
    forward,
    backward,
    updateWeights,
    predictPoint,
    sampleGaussianDataset
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = NNLab.Engine;
  }
})(typeof window !== 'undefined' ? window : globalThis);
