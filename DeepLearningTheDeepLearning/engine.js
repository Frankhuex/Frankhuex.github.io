(function (global) {
  'use strict';

  const NNLab = (global.NNLab = global.NNLab || {});

  const EPS = 1e-7;

  function clamp(val, lo, hi) {
    return val < lo ? lo : val > hi ? hi : val;
  }

  function sigmoid(z) {
    if (z >= 0) {
      const ez = Math.exp(-z);
      return 1 / (1 + ez);
    }
    const ez = Math.exp(z);
    return ez / (1 + ez);
  }

  function softmax(vec) {
    let maxVal = -Infinity;
    for (let i = 0; i < vec.length; i++) {
      if (vec[i] > maxVal) maxVal = vec[i];
    }
    const exps = new Array(vec.length);
    let sum = 0;
    for (let i = 0; i < vec.length; i++) {
      const e = Math.exp(vec[i] - maxVal);
      exps[i] = e;
      sum += e;
    }
    const out = new Array(vec.length);
    for (let i = 0; i < vec.length; i++) {
      out[i] = exps[i] / sum;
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

  function createDenseParams(inDim, outDim) {
    const weights = [];
    const biases = [];
    for (let j = 0; j < outDim; j++) {
      const row = [];
      for (let i = 0; i < inDim; i++) {
        row.push(initWeightValue(inDim, outDim));
      }
      weights.push(row);
      biases.push(initBiasValue());
    }
    return { weights, biases };
  }

  function resizeDenseParams(node, newInDim, newOutDim) {
    const oldW = Array.isArray(node.weights) ? node.weights : [];
    const oldB = Array.isArray(node.biases) ? node.biases : [];
    const weights = [];
    const biases = [];
    for (let j = 0; j < newOutDim; j++) {
      const row = [];
      const oldRow = oldW[j];
      for (let i = 0; i < newInDim; i++) {
        if (oldRow && typeof oldRow[i] === 'number' && Number.isFinite(oldRow[i])) {
          row.push(oldRow[i]);
        } else {
          row.push(initWeightValue(newInDim, newOutDim));
        }
      }
      weights.push(row);
      if (typeof oldB[j] === 'number' && Number.isFinite(oldB[j])) {
        biases.push(oldB[j]);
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

  /**
   * Analyzes graph topology starting from the primary Input node,
   * infers tensor dimensions along connected modules, and reports status.
   */
  function analyzeGraph(graph) {
    const nodeMap = new Map();
    for (const n of graph.nodes) {
      nodeMap.set(n.id, n);
    }

    const outEdgeMap = new Map();
    const inEdgeMap = new Map();
    for (const e of graph.edges) {
      if (nodeMap.has(e.from) && nodeMap.has(e.to)) {
        outEdgeMap.set(e.from, e);
        inEdgeMap.set(e.to, e);
      }
    }

    const inputNodes = graph.nodes.filter((n) => n.type === 'input');
    if (inputNodes.length === 0) {
      return {
        validForward: false,
        validTrain: false,
        statusLevel: 'err',
        statusText: '缺少输入层 (Input)',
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

    // Prefer an input node that actually has an outgoing connection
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
        statusText: '检测到环路连接，请断开循环边',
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

    // Propagate dimensions along the active chain
    let curDim = Math.max(1, Math.min(6, Math.round(inputNode.dim || 1)));
    inputNode.dim = curDim;

    let outputNode = inputNode;
    let lossNode = null;
    const denseNodes = [];

    for (let idx = 1; idx < chain.length; idx++) {
      const node = chain[idx];
      if (node.type === 'dense') {
        const targetOut = Math.max(1, Math.min(8, Math.round(node.outDim || 1)));
        if (
          node.inDim !== curDim ||
          node.outDim !== targetOut ||
          !Array.isArray(node.weights) ||
          node.weights.length !== targetOut ||
          (node.weights[0] && node.weights[0].length !== curDim)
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
        // An extra input connected mid-chain is invalid
        return {
          validForward: false,
          validTrain: false,
          statusLevel: 'err',
          statusText: '输入层只能位于网络起点',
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

    // Ensure disconnected dense nodes still have valid weight arrays
    for (const node of graph.nodes) {
      if (node.type === 'dense' && !activeNodeIds.has(node.id)) {
        const dIn = Math.max(1, Math.min(8, Math.round(node.inDim || 2)));
        const dOut = Math.max(1, Math.min(8, Math.round(node.outDim || 2)));
        if (
          !Array.isArray(node.weights) ||
          node.weights.length !== dOut ||
          (node.weights[0] && node.weights[0].length !== dIn)
        ) {
          resizeDenseParams(node, dIn, dOut);
        }
      }
    }

    const inputDim = inputNode.dim;
    const outputDim = curDim;
    const validForward = chain.length >= 1;
    const validTrain = Boolean(lossNode && denseNodes.length > 0);

    let statusLevel = 'ok';
    let statusText = `网络就绪 (${inputDim}D → ${outputDim}D)`;
    if (!lossNode) {
      statusLevel = 'warn';
      statusText = `仅可前向推理 · 请连接 Loss 模块以启用反向传播`;
    } else if (denseNodes.length === 0) {
      statusLevel = 'warn';
      statusText = `无全连接层 (Dense)，没有可训练权重`;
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
   * Forward pass for a single sample or batch of samples.
   */
  function forward(graph, samples, analysis) {
    const info = analysis || analyzeGraph(graph);
    if (!info.validForward || !samples || samples.length === 0) {
      return null;
    }

    const N = samples.length;
    const chain = info.chain;

    // Reset runtime on all nodes first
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
        const nextBatch = new Array(N);
        const W = node.weights;
        const b = node.biases;
        const outDim = node.outDim;
        const inDim = node.inDim;

        for (let n = 0; n < N; n++) {
          const x = currentBatch[n];
          const z = new Array(outDim);
          for (let j = 0; j < outDim; j++) {
            let sum = b[j];
            const row = W[j];
            for (let i = 0; i < inDim; i++) {
              sum += row[i] * x[i];
            }
            z[j] = sum;
          }
          nextBatch[n] = z;
        }

        node.runtime = {
          inputs: currentBatch,
          outputs: nextBatch,
          gradIn: null,
          gradOut: null
        };
        currentBatch = nextBatch;
      } else if (node.type === 'activation') {
        const nextBatch = new Array(N);
        const act = node.activation || 'linear';

        for (let n = 0; n < N; n++) {
          const z = currentBatch[n];
          if (act === 'linear') {
            nextBatch[n] = z.slice();
          } else if (act === 'sigmoid') {
            const a = new Array(z.length);
            for (let k = 0; k < z.length; k++) {
              a[k] = sigmoid(z[k]);
            }
            nextBatch[n] = a;
          } else if (act === 'softmax') {
            nextBatch[n] = softmax(z);
          } else {
            nextBatch[n] = z.slice();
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
        const sampleLosses = new Array(N);
        let totalLoss = 0;
        let warning = null;
        const targets = samples.map((s) => {
          const vec = new Array(info.outputDim);
          for (let k = 0; k < info.outputDim; k++) {
            const v = Number(s.y[k]);
            vec[k] = Number.isFinite(v) ? v : 0;
          }
          return vec;
        });

        for (let n = 0; n < N; n++) {
          const yHat = currentBatch[n];
          const yTrue = targets[n];
          let L = 0;

          if (lossType === 'half_sse') {
            for (let k = 0; k < yHat.length; k++) {
              const diff = yHat[k] - yTrue[k];
              L += 0.5 * diff * diff;
            }
          } else if (lossType === 'cross_entropy') {
            if (yHat.length === 1) {
              const rawP = yHat[0];
              if (rawP <= 0 || rawP >= 1) {
                warning = '交叉熵建议搭配 Sigmoid（1D）或 Softmax（多维），使输出位于 (0, 1) 概率区间。';
              }
              const p = clamp(rawP, EPS, 1 - EPS);
              const t = yTrue[0];
              L = -(t * Math.log(p) + (1 - t) * Math.log(1 - p));
            } else {
              let probSum = 0;
              for (let k = 0; k < yHat.length; k++) {
                const rawP = yHat[k];
                if (rawP <= 0 || rawP > 1) {
                  warning = '多维交叉熵建议在前面连接 Softmax 激活层以输出合法概率分布。';
                }
                probSum += rawP;
                const p = clamp(rawP, EPS, 1);
                L -= yTrue[k] * Math.log(p);
              }
              if (Math.abs(probSum - 1) > 0.05 && !warning) {
                warning = '输出之和不等于 1，建议在多维交叉熵前接入 Softmax 层。';
              }
            }
          }

          sampleLosses[n] = L;
          totalLoss += L;
        }

        const batchLoss = totalLoss / N;
        node.runtime = {
          inputs: currentBatch,
          targets,
          sampleLosses,
          batchLoss,
          warning,
          gradIn: null
        };

        return {
          analysis: info,
          predictions: currentBatch,
          targets,
          sampleLosses,
          batchLoss,
          warning
        };
      }
    }

    // No Loss node connected: still return predictions
    return {
      analysis: info,
      predictions: currentBatch,
      targets: samples.map((s) => s.y.slice(0, info.outputDim)),
      sampleLosses: null,
      batchLoss: null,
      warning: null
    };
  }

  /**
   * Backward pass computing exact gradients ∂L/∂a, ∂L/∂z, ∂L/∂W, ∂L/∂b.
   */
  function backward(graph, samples, forwardResult) {
    if (!forwardResult || !forwardResult.analysis || !forwardResult.analysis.lossNode) {
      return null;
    }

    const info = forwardResult.analysis;
    const chain = info.chain;
    const N = samples.length;
    const lossNode = info.lossNode;
    const lossType = lossNode.lossType || 'half_sse';
    const lossRt = lossNode.runtime;

    if (!lossRt) return null;

    // 1. Compute dL/d(yHat) for each sample at the Loss node
    const lossGradIn = new Array(N);
    for (let n = 0; n < N; n++) {
      const yHat = lossRt.inputs[n];
      const yTrue = lossRt.targets[n];
      const g = new Array(yHat.length);

      if (lossType === 'half_sse') {
        for (let k = 0; k < yHat.length; k++) {
          g[k] = yHat[k] - yTrue[k];
        }
      } else if (lossType === 'cross_entropy') {
        if (yHat.length === 1) {
          const p = clamp(yHat[0], EPS, 1 - EPS);
          const t = yTrue[0];
          g[0] = -t / p + (1 - t) / (1 - p);
        } else {
          for (let k = 0; k < yHat.length; k++) {
            const p = clamp(yHat[k], EPS, 1);
            g[k] = -yTrue[k] / p;
          }
        }
      }
      lossGradIn[n] = g;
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
        const gradIn = new Array(N);
        const directlyBeforeCE = idx === lossIdx - 1 && lossType === 'cross_entropy';

        for (let n = 0; n < N; n++) {
          const a = rt.outputs[n];
          const gOut = upstreamGrad[n];
          const gIn = new Array(a.length);

          if (act === 'linear') {
            for (let k = 0; k < a.length; k++) {
              gIn[k] = gOut[k];
            }
          } else if (act === 'sigmoid') {
            if (directlyBeforeCE && a.length === 1) {
              // Exact analytical cancellation: dL/dz = a - y
              gIn[0] = a[0] - lossRt.targets[n][0];
            } else {
              for (let k = 0; k < a.length; k++) {
                gIn[k] = gOut[k] * a[k] * (1 - a[k]);
              }
            }
          } else if (act === 'softmax') {
            if (directlyBeforeCE && a.length >= 2) {
              // Exact analytical cancellation for L = -sum(y_i * ln(a_i)):
              // dL/dz_k = a_k * sum(y_i) - y_k
              const yTrue = lossRt.targets[n];
              let ySum = 0;
              for (let i = 0; i < yTrue.length; i++) ySum += yTrue[i];
              for (let k = 0; k < a.length; k++) {
                gIn[k] = a[k] * ySum - yTrue[k];
              }
            } else {
              // Exact general Softmax Jacobian-vector product:
              // dL/dz_k = a_k * (dL/da_k - sum_i(dL/da_i * a_i))
              let dot = 0;
              for (let i = 0; i < a.length; i++) {
                dot += gOut[i] * a[i];
              }
              for (let k = 0; k < a.length; k++) {
                gIn[k] = a[k] * (gOut[k] - dot);
              }
            }
          }

          gradIn[n] = gIn;
        }

        rt.gradIn = gradIn;
        upstreamGrad = gradIn;
      } else if (node.type === 'dense') {
        const inDim = node.inDim;
        const outDim = node.outDim;
        const W = node.weights;

        const gradW = Array.from({ length: outDim }, () => new Array(inDim).fill(0));
        const gradB = new Array(outDim).fill(0);
        const gradIn = new Array(N);

        for (let n = 0; n < N; n++) {
          const x = rt.inputs[n];
          const gOut = upstreamGrad[n];
          const gX = new Array(inDim).fill(0);

          for (let j = 0; j < outDim; j++) {
            const gj = gOut[j];
            gradB[j] += gj;
            const wRow = W[j];
            const gWRow = gradW[j];
            for (let i = 0; i < inDim; i++) {
              gWRow[i] += gj * x[i];
              gX[i] += wRow[i] * gj;
            }
          }
          gradIn[n] = gX;
        }

        const invN = 1 / N;
        for (let j = 0; j < outDim; j++) {
          gradB[j] *= invN;
          for (let i = 0; i < inDim; i++) {
            gradW[j][i] *= invN;
          }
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
   * Gradient descent parameter update: W <- W - lr * gradW, b <- b - lr * gradB
   */
  function updateWeights(graph, lr, analysis) {
    const info = analysis || analyzeGraph(graph);
    const safeLr = Number.isFinite(lr) ? lr : 0.1;
    let updatedCount = 0;

    for (const node of info.denseNodes) {
      if (!node.gradW || !node.gradB) continue;
      const outDim = node.outDim;
      const inDim = node.inDim;
      const deltaW = Array.from({ length: outDim }, () => new Array(inDim).fill(0));
      const deltaB = new Array(outDim).fill(0);

      for (let j = 0; j < outDim; j++) {
        const db = -safeLr * node.gradB[j];
        deltaB[j] = db;
        node.biases[j] += db;
        for (let i = 0; i < inDim; i++) {
          const dw = -safeLr * node.gradW[j][i];
          deltaW[j][i] = dw;
          node.weights[j][i] += dw;
        }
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
        const outDim = node.outDim;
        const inDim = node.inDim;
        const W = node.weights;
        const b = node.biases;
        const next = new Array(outDim);
        for (let j = 0; j < outDim; j++) {
          let sum = b[j];
          const row = W[j];
          for (let i = 0; i < inDim; i++) {
            sum += row[i] * cur[i];
          }
          next[j] = sum;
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
        } else if (act === 'softmax') {
          cur = softmax(cur);
        }
      }
    }

    return cur;
  }

  NNLab.Engine = {
    EPS,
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
    predictPoint
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = NNLab.Engine;
  }
})(typeof window !== 'undefined' ? window : globalThis);
