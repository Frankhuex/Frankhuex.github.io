(function (global) {
  'use strict';

  const NNLab = (global.NNLab = global.NNLab || {});

  /**
   * W has shape n x K (inDim x outDim), where column k is neuron k's weight vector w_k.
   */
  function makeDense(id, x, y, inDim, outDim, weights, biases) {
    if (!weights || !biases) {
      const p = NNLab.Engine.createDenseParams(inDim, outDim);
      weights = p.weights;
      biases = p.biases;
    }
    return {
      id,
      type: 'dense',
      x,
      y,
      inDim,
      outDim,
      weights: weights.map((r) => r.slice()),
      biases: biases.slice(),
      gradW: null,
      gradB: null,
      deltaW: null,
      deltaB: null,
      runtime: null
    };
  }

  const PRESETS = [
    {
      id: 'linear-neuron',
      name: 'Linear Neuron',
      group: '单神经元 (Neuron)',
      tag: '2→1 · Linear + SE',
      lr: 0.05,
      description: '线性回归单神经元（f = Linear, J = SE），拟合二维输入空间中的超平面。',
      build() {
        return {
          nodes: [
            { id: 'n_in', type: 'input', x: 60, y: 155, dim: 2, runtime: null },
            makeDense('n_d1', 310, 130, 2, 1, [[-0.45], [0.65]], [-0.2]),
            { id: 'n_a1', type: 'activation', x: 655, y: 155, activation: 'linear', dim: 1, runtime: null },
            { id: 'n_loss', type: 'loss', x: 940, y: 150, lossType: 'half_sse', dim: 1, runtime: null }
          ],
          edges: [
            { id: 'e1', from: 'n_in', to: 'n_d1' },
            { id: 'e2', from: 'n_d1', to: 'n_a1' },
            { id: 'e3', from: 'n_a1', to: 'n_loss' }
          ],
          samples: [
            { x: [-1.0, -1.0], d: [-0.1] },
            { x: [-1.0, 1.0], d: [-0.9] },
            { x: [0.0, 0.0], d: [0.2] },
            { x: [1.0, -1.0], d: [1.3] },
            { x: [1.0, 1.0], d: [0.5] },
            { x: [0.5, -0.5], d: [0.75] }
          ]
        };
      }
    },
    {
      id: 'perceptron-neuron',
      name: 'Perceptron Neuron',
      group: '单神经元 (Neuron)',
      tag: '1→1 · Sigmoid + SE',
      lr: 0.6,
      description: '非线性回归感知机神经元（f = Sigmoid, J = SE），拟合平滑 S 形曲线。',
      build() {
        return {
          nodes: [
            { id: 'n_in', type: 'input', x: 60, y: 155, dim: 1, runtime: null },
            makeDense('n_d1', 310, 140, 1, 1, [[0.55]], [-0.35]),
            { id: 'n_a1', type: 'activation', x: 655, y: 155, activation: 'sigmoid', dim: 1, runtime: null },
            { id: 'n_loss', type: 'loss', x: 940, y: 150, lossType: 'half_sse', dim: 1, runtime: null }
          ],
          edges: [
            { id: 'e1', from: 'n_in', to: 'n_d1' },
            { id: 'e2', from: 'n_d1', to: 'n_a1' },
            { id: 'e3', from: 'n_a1', to: 'n_loss' }
          ],
          samples: [
            { x: [-2.0], d: [0.05] },
            { x: [-1.0], d: [0.18] },
            { x: [-0.3], d: [0.42] },
            { x: [0.3], d: [0.65] },
            { x: [1.0], d: [0.86] },
            { x: [2.0], d: [0.96] }
          ]
        };
      }
    },
    {
      id: 'logistic-regression-neuron',
      name: 'Logistic Regression Neuron',
      group: '单神经元 (Neuron)',
      tag: '2→1 · Sigmoid + CE',
      lr: 0.25,
      description: '线性二分类逻辑回归神经元（f = Sigmoid, J = CE），用 Sigmoid 曲面分隔两类样本。',
      build() {
        return {
          nodes: [
            { id: 'n_in', type: 'input', x: 60, y: 155, dim: 2, runtime: null },
            makeDense('n_d1', 310, 130, 2, 1, [[-0.4], [0.3]], [0.1]),
            { id: 'n_a1', type: 'activation', x: 655, y: 155, activation: 'sigmoid', dim: 1, runtime: null },
            { id: 'n_loss', type: 'loss', x: 940, y: 150, lossType: 'cross_entropy', dim: 1, runtime: null }
          ],
          edges: [
            { id: 'e1', from: 'n_in', to: 'n_d1' },
            { id: 'e2', from: 'n_d1', to: 'n_a1' },
            { id: 'e3', from: 'n_a1', to: 'n_loss' }
          ],
          samples: [
            { x: [-1.2, -0.9], d: [0] },
            { x: [-0.9, -0.4], d: [0] },
            { x: [-0.4, -1.1], d: [0] },
            { x: [0.8, 0.9], d: [1] },
            { x: [1.1, 0.4], d: [1] },
            { x: [0.5, 1.2], d: [1] }
          ]
        };
      }
    },
    {
      id: 'linear-layer',
      name: 'Linear Layer',
      group: '单层网络 (Neuron Layer)',
      tag: '2→2 · Linear + SE',
      lr: 0.05,
      description: '多输出线性层（U = XW + B, f = Linear, J = SE），同时拟合两个线性目标分量。',
      build() {
        return {
          nodes: [
            { id: 'n_in', type: 'input', x: 60, y: 145, dim: 2, runtime: null },
            makeDense(
              'n_d1',
              310,
              115,
              2,
              2,
              [
                [0.4, -0.35],
                [-0.25, 0.5]
              ],
              [-0.1, 0.2]
            ),
            { id: 'n_a1', type: 'activation', x: 655, y: 145, activation: 'linear', dim: 2, runtime: null },
            { id: 'n_loss', type: 'loss', x: 940, y: 140, lossType: 'half_sse', dim: 2, runtime: null }
          ],
          edges: [
            { id: 'e1', from: 'n_in', to: 'n_d1' },
            { id: 'e2', from: 'n_d1', to: 'n_a1' },
            { id: 'e3', from: 'n_a1', to: 'n_loss' }
          ],
          samples: [
            { x: [-1.0, -1.0], d: [-0.3, -0.1] },
            { x: [-1.0, 1.0], d: [-1.1, 1.1] },
            { x: [0.0, 0.0], d: [0.2, 0.1] },
            { x: [1.0, -1.0], d: [1.5, -0.9] },
            { x: [1.0, 1.0], d: [0.7, 0.3] },
            { x: [0.5, -0.5], d: [0.85, -0.4] }
          ]
        };
      }
    },
    {
      id: 'perceptron-layer',
      name: 'Perceptron Layer',
      group: '单层网络 (Neuron Layer)',
      tag: '2→2 · Sigmoid + SE',
      lr: 0.3,
      description: '多输出感知机层（Y = σ(XW + B), J = SE），每个输出节点独立进行非线性回归。',
      build() {
        return {
          nodes: [
            { id: 'n_in', type: 'input', x: 60, y: 145, dim: 2, runtime: null },
            makeDense(
              'n_d1',
              310,
              115,
              2,
              2,
              [
                [0.5, -0.4],
                [-0.35, 0.6]
              ],
              [0.1, -0.1]
            ),
            { id: 'n_a1', type: 'activation', x: 655, y: 145, activation: 'sigmoid', dim: 2, runtime: null },
            { id: 'n_loss', type: 'loss', x: 940, y: 140, lossType: 'half_sse', dim: 2, runtime: null }
          ],
          edges: [
            { id: 'e1', from: 'n_in', to: 'n_d1' },
            { id: 'e2', from: 'n_d1', to: 'n_a1' },
            { id: 'e3', from: 'n_a1', to: 'n_loss' }
          ],
          samples: [
            { x: [-1.2, -1.0], d: [0.1, 0.9] },
            { x: [-1.0, 1.0], d: [0.15, 0.2] },
            { x: [0.0, 0.0], d: [0.5, 0.5] },
            { x: [1.0, -1.0], d: [0.88, 0.82] },
            { x: [1.2, 1.0], d: [0.92, 0.12] },
            { x: [0.4, -0.4], d: [0.7, 0.65] }
          ]
        };
      }
    },
    {
      id: 'softmax-layer',
      name: 'Softmax Layer',
      group: '单层网络 (Neuron Layer)',
      tag: '2→3 · Softmax + CE',
      lr: 0.2,
      description: '多分类 Softmax 输出层（f = Softmax, J = CE），输出和为 1 的三类概率分布。',
      build() {
        return {
          nodes: [
            { id: 'n_in', type: 'input', x: 60, y: 150, dim: 2, runtime: null },
            makeDense(
              'n_d1',
              310,
              105,
              2,
              3,
              [
                [0.45, -0.35, 0.2],
                [-0.3, 0.4, -0.25]
              ],
              [0.0, 0.0, 0.0]
            ),
            { id: 'n_a1', type: 'activation', x: 655, y: 120, activation: 'softmax', dim: 3, runtime: null },
            { id: 'n_loss', type: 'loss', x: 940, y: 135, lossType: 'cross_entropy', dim: 3, runtime: null }
          ],
          edges: [
            { id: 'e1', from: 'n_in', to: 'n_d1' },
            { id: 'e2', from: 'n_d1', to: 'n_a1' },
            { id: 'e3', from: 'n_a1', to: 'n_loss' }
          ],
          samples: [
            { x: [-1.1, -0.8], d: [1, 0, 0] },
            { x: [-0.8, -1.1], d: [1, 0, 0] },
            { x: [1.1, -0.6], d: [0, 1, 0] },
            { x: [0.9, -0.9], d: [0, 1, 0] },
            { x: [0.0, 1.1], d: [0, 0, 1] },
            { x: [0.2, 0.9], d: [0, 0, 1] }
          ]
        };
      }
    },
    {
      id: 'mlp',
      name: 'Multilayer Perceptron (MLP)',
      group: '深度前馈网络 (DNN / FNN)',
      tag: '2→4→1 · Sigmoid + CE',
      lr: 0.45,
      description: '双层前馈神经网络（含隐藏层 g = Sigmoid 与输出层 f = Sigmoid），解决非线性可分的 XOR 问题。',
      build() {
        return {
          nodes: [
            { id: 'n_in', type: 'input', x: 40, y: 155, dim: 2, runtime: null },
            makeDense(
              'n_d1',
              295,
              75,
              2,
              4,
              [
                [1.45, -1.35, 1.1, -0.95],
                [-1.2, 1.5, 1.15, -1.05]
              ],
              [-0.35, -0.3, -0.5, 0.7]
            ),
            { id: 'n_a1', type: 'activation', x: 635, y: 95, activation: 'sigmoid', dim: 4, runtime: null },
            makeDense('n_d2', 920, 95, 4, 1, [[1.25], [1.15], [-0.8], [0.65]], [-0.4]),
            { id: 'n_a2', type: 'activation', x: 1260, y: 160, activation: 'sigmoid', dim: 1, runtime: null },
            { id: 'n_loss', type: 'loss', x: 1545, y: 155, lossType: 'cross_entropy', dim: 1, runtime: null }
          ],
          edges: [
            { id: 'e1', from: 'n_in', to: 'n_d1' },
            { id: 'e2', from: 'n_d1', to: 'n_a1' },
            { id: 'e3', from: 'n_a1', to: 'n_d2' },
            { id: 'e4', from: 'n_d2', to: 'n_a2' },
            { id: 'e5', from: 'n_a2', to: 'n_loss' }
          ],
          samples: [
            { x: [0, 0], d: [0] },
            { x: [0, 1], d: [1] },
            { x: [1, 0], d: [1] },
            { x: [1, 1], d: [0] }
          ]
        };
      }
    }
  ];

  NNLab.Presets = PRESETS;
})(typeof window !== 'undefined' ? window : globalThis);
