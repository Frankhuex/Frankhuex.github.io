(function (global) {
  'use strict';

  const NNLab = (global.NNLab = global.NNLab || {});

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
      id: '2d-xor',
      name: '2D XOR 异或 · 3D 曲面 (Sigmoid + 交叉熵)',
      lr: 1.8,
      description: '经典异或非线性分类问题，观察 3D 输出曲面如何弯折以分开 4 个样本点。',
      build() {
        return {
          nodes: [
            { id: 'n_in', type: 'input', x: 40, y: 155, dim: 2, runtime: null },
            makeDense(
              'n_d1',
              235,
              75,
              2,
              4,
              [
                [1.45, -1.2],
                [-1.35, 1.5],
                [1.1, 1.15],
                [-0.95, -1.05]
              ],
              [-0.35, -0.3, -0.5, 0.7]
            ),
            { id: 'n_a1', type: 'activation', x: 525, y: 95, activation: 'sigmoid', dim: 4, runtime: null },
            makeDense(
              'n_d2',
              710,
              95,
              4,
              1,
              [[1.25, 1.15, -0.8, 0.65]],
              [-0.4]
            ),
            { id: 'n_a2', type: 'activation', x: 995, y: 160, activation: 'sigmoid', dim: 1, runtime: null },
            { id: 'n_loss', type: 'loss', x: 1185, y: 155, lossType: 'cross_entropy', dim: 1, runtime: null }
          ],
          edges: [
            { id: 'e1', from: 'n_in', to: 'n_d1' },
            { id: 'e2', from: 'n_d1', to: 'n_a1' },
            { id: 'e3', from: 'n_a1', to: 'n_d2' },
            { id: 'e4', from: 'n_d2', to: 'n_a2' },
            { id: 'e5', from: 'n_a2', to: 'n_loss' }
          ],
          samples: [
            { x: [0, 0], y: [0] },
            { x: [0, 1], y: [1] },
            { x: [1, 0], y: [1] },
            { x: [1, 1], y: [0] }
          ]
        };
      }
    },
    {
      id: '1d-curve',
      name: '1D 曲线拟合 · 平面坐标系 (Sigmoid + ½平方和)',
      lr: 0.35,
      description: '单输入单输出非线性回归，实时观察 2D 曲线贴合目标数据点与残差缩短。',
      build() {
        return {
          nodes: [
            { id: 'n_in', type: 'input', x: 45, y: 165, dim: 1, runtime: null },
            makeDense(
              'n_d1',
              230,
              75,
              1,
              4,
              [[1.6], [-1.8], [1.2], [-1.1]],
              [-0.8, -0.2, 0.7, 0.9]
            ),
            { id: 'n_a1', type: 'activation', x: 510, y: 95, activation: 'sigmoid', dim: 4, runtime: null },
            makeDense(
              'n_d2',
              695,
              95,
              4,
              1,
              [[1.2, -1.1, 0.9, -0.8]],
              [0.1]
            ),
            { id: 'n_a2', type: 'activation', x: 975, y: 165, activation: 'linear', dim: 1, runtime: null },
            { id: 'n_loss', type: 'loss', x: 1165, y: 160, lossType: 'half_sse', dim: 1, runtime: null }
          ],
          edges: [
            { id: 'e1', from: 'n_in', to: 'n_d1' },
            { id: 'e2', from: 'n_d1', to: 'n_a1' },
            { id: 'e3', from: 'n_a1', to: 'n_d2' },
            { id: 'e4', from: 'n_d2', to: 'n_a2' },
            { id: 'e5', from: 'n_a2', to: 'n_loss' }
          ],
          samples: [
            { x: [-2.0], y: [-0.9] },
            { x: [-1.5], y: [-1.0] },
            { x: [-1.0], y: [-0.84] },
            { x: [-0.5], y: [-0.48] },
            { x: [0.0], y: [0.0] },
            { x: [0.5], y: [0.48] },
            { x: [1.0], y: [0.84] },
            { x: [1.5], y: [1.0] },
            { x: [2.0], y: [0.9] }
          ]
        };
      }
    },
    {
      id: '2d-plane',
      name: '2D 线性平面 · 3D 空间平面 (Linear + ½平方和)',
      lr: 0.25,
      description: '最简单的二维线性模型 y = w₁x₁ + w₂x₂ + b，直观看到权重如何决定 3D 平面倾角。',
      build() {
        return {
          nodes: [
            { id: 'n_in', type: 'input', x: 70, y: 155, dim: 2, runtime: null },
            makeDense(
              'n_d1',
              290,
              140,
              2,
              1,
              [[-0.45, 0.65]],
              [-0.2]
            ),
            { id: 'n_a1', type: 'activation', x: 590, y: 155, activation: 'linear', dim: 1, runtime: null },
            { id: 'n_loss', type: 'loss', x: 790, y: 150, lossType: 'half_sse', dim: 1, runtime: null }
          ],
          edges: [
            { id: 'e1', from: 'n_in', to: 'n_d1' },
            { id: 'e2', from: 'n_d1', to: 'n_a1' },
            { id: 'e3', from: 'n_a1', to: 'n_loss' }
          ],
          samples: [
            { x: [-1.0, -1.0], y: [-0.1] },
            { x: [-1.0, 1.0], y: [-0.9] },
            { x: [0.0, 0.0], y: [0.2] },
            { x: [1.0, -1.0], y: [1.3] },
            { x: [1.0, 1.0], y: [0.5] },
            { x: [0.5, -0.5], y: [0.75] }
          ]
        };
      }
    },
    {
      id: '2d-circle',
      name: '2D 同心圆分类 · 3D 钟形曲面 (Sigmoid + 交叉熵)',
      lr: 1.5,
      description: '中心点为正类 (1)，外环为负类 (0)，观察隐藏层神经元合成三维钟形决策曲面。',
      build() {
        return {
          nodes: [
            { id: 'n_in', type: 'input', x: 40, y: 170, dim: 2, runtime: null },
            makeDense(
              'n_d1',
              235,
              55,
              2,
              5,
              [
                [1.3, 0.8],
                [-1.2, 0.9],
                [0.2, -1.4],
                [-0.9, -1.1],
                [1.0, -0.7]
              ],
              [0.3, 0.2, 0.4, 0.25, -0.15]
            ),
            { id: 'n_a1', type: 'activation', x: 525, y: 75, activation: 'sigmoid', dim: 5, runtime: null },
            makeDense(
              'n_d2',
              710,
              75,
              5,
              1,
              [[0.9, 0.85, 0.8, 0.9, -0.6]],
              [-1.4]
            ),
            { id: 'n_a2', type: 'activation', x: 995, y: 170, activation: 'sigmoid', dim: 1, runtime: null },
            { id: 'n_loss', type: 'loss', x: 1185, y: 165, lossType: 'cross_entropy', dim: 1, runtime: null }
          ],
          edges: [
            { id: 'e1', from: 'n_in', to: 'n_d1' },
            { id: 'e2', from: 'n_d1', to: 'n_a1' },
            { id: 'e3', from: 'n_a1', to: 'n_d2' },
            { id: 'e4', from: 'n_d2', to: 'n_a2' },
            { id: 'e5', from: 'n_a2', to: 'n_loss' }
          ],
          samples: [
            { x: [0.0, 0.0], y: [1] },
            { x: [0.25, 0.2], y: [1] },
            { x: [-0.25, 0.2], y: [1] },
            { x: [0.0, -0.3], y: [1] },
            { x: [-1.1, 0.0], y: [0] },
            { x: [1.1, 0.0], y: [0] },
            { x: [0.0, 1.1], y: [0] },
            { x: [0.0, -1.1], y: [0] },
            { x: [0.85, 0.85], y: [0] },
            { x: [-0.85, -0.85], y: [0] }
          ]
        };
      }
    },
    {
      id: 'softmax-3class',
      name: '3 分类 Softmax + 交叉熵演示',
      lr: 0.9,
      description: '展示多分类网络如何使用 Softmax 输出和为 1 的概率分布，并用交叉熵更新权重。',
      build() {
        return {
          nodes: [
            { id: 'n_in', type: 'input', x: 40, y: 155, dim: 2, runtime: null },
            makeDense(
              'n_d1',
              235,
              95,
              2,
              3,
              [
                [1.1, -0.6],
                [-0.8, 1.2],
                [0.4, 0.9]
              ],
              [0.1, -0.2, 0.15]
            ),
            { id: 'n_a1', type: 'activation', x: 525, y: 115, activation: 'sigmoid', dim: 3, runtime: null },
            makeDense(
              'n_d2',
              710,
              105,
              3,
              3,
              [
                [0.9, -0.5, 0.3],
                [-0.6, 1.0, -0.2],
                [0.2, -0.4, 0.95]
              ],
              [0.0, 0.0, 0.0]
            ),
            { id: 'n_a2', type: 'activation', x: 1000, y: 115, activation: 'softmax', dim: 3, runtime: null },
            { id: 'n_loss', type: 'loss', x: 1195, y: 120, lossType: 'cross_entropy', dim: 3, runtime: null }
          ],
          edges: [
            { id: 'e1', from: 'n_in', to: 'n_d1' },
            { id: 'e2', from: 'n_d1', to: 'n_a1' },
            { id: 'e3', from: 'n_a1', to: 'n_d2' },
            { id: 'e4', from: 'n_d2', to: 'n_a2' },
            { id: 'e5', from: 'n_a2', to: 'n_loss' }
          ],
          samples: [
            { x: [-1.0, -0.8], y: [1, 0, 0] },
            { x: [-0.8, -1.1], y: [1, 0, 0] },
            { x: [1.0, -0.6], y: [0, 1, 0] },
            { x: [0.9, -0.9], y: [0, 1, 0] },
            { x: [0.0, 1.1], y: [0, 0, 1] },
            { x: [0.2, 0.9], y: [0, 0, 1] }
          ]
        };
      }
    },
    {
      id: 'single-neuron',
      name: '单神经元单样本 · 手算链式法则',
      lr: 0.8,
      description: '仅 1 个输入、1 个神经元、1 条数据，适合分步点击前向/反向传播核对每一个梯度。',
      build() {
        return {
          nodes: [
            { id: 'n_in', type: 'input', x: 75, y: 165, dim: 1, runtime: null },
            makeDense('n_d1', 280, 155, 1, 1, [[0.6]], [0.2]),
            { id: 'n_a1', type: 'activation', x: 560, y: 165, activation: 'sigmoid', dim: 1, runtime: null },
            { id: 'n_loss', type: 'loss', x: 760, y: 160, lossType: 'half_sse', dim: 1, runtime: null }
          ],
          edges: [
            { id: 'e1', from: 'n_in', to: 'n_d1' },
            { id: 'e2', from: 'n_d1', to: 'n_a1' },
            { id: 'e3', from: 'n_a1', to: 'n_loss' }
          ],
          samples: [{ x: [1.0], y: [0.9] }]
        };
      }
    }
  ];

  NNLab.Presets = PRESETS;
})(typeof window !== 'undefined' ? window : globalThis);
