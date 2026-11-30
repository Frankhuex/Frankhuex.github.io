/**
 * Riichi Mahjong Hand Efficiency & Shanten Engine
 * Pure JavaScript, zero external dependencies.
 * Tile indices:
 *   0..8   : 1m..9m (Manzu / 万子)
 *   9..17  : 1p..9p (Pinzu / 筒子)
 *   18..26 : 1s..9s (Souzu / 索子)
 *   27..33 : 1z..7z (Ton, Nan, Shaa, Pei, Haku, Hatsu, Chun)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.RiichiEngine = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const TILE_META = [
    // Manzu 0..8
    { id: 0, code: '1m', label: '一万', short: '1万', suit: 'm', num: 1, file: 'Man1.svg' },
    { id: 1, code: '2m', label: '二万', short: '2万', suit: 'm', num: 2, file: 'Man2.svg' },
    { id: 2, code: '3m', label: '三万', short: '3万', suit: 'm', num: 3, file: 'Man3.svg' },
    { id: 3, code: '4m', label: '四万', short: '4万', suit: 'm', num: 4, file: 'Man4.svg' },
    { id: 4, code: '5m', label: '五万', short: '5万', suit: 'm', num: 5, file: 'Man5.svg' },
    { id: 5, code: '6m', label: '六万', short: '6万', suit: 'm', num: 6, file: 'Man6.svg' },
    { id: 6, code: '7m', label: '七万', short: '7万', suit: 'm', num: 7, file: 'Man7.svg' },
    { id: 7, code: '8m', label: '八万', short: '8万', suit: 'm', num: 8, file: 'Man8.svg' },
    { id: 8, code: '9m', label: '九万', short: '9万', suit: 'm', num: 9, file: 'Man9.svg' },
    // Pinzu 9..17
    { id: 9, code: '1p', label: '一筒', short: '1筒', suit: 'p', num: 1, file: 'Pin1.svg' },
    { id: 10, code: '2p', label: '二筒', short: '2筒', suit: 'p', num: 2, file: 'Pin2.svg' },
    { id: 11, code: '3p', label: '三筒', short: '3筒', suit: 'p', num: 3, file: 'Pin3.svg' },
    { id: 12, code: '4p', label: '四筒', short: '4筒', suit: 'p', num: 4, file: 'Pin4.svg' },
    { id: 13, code: '5p', label: '五筒', short: '5筒', suit: 'p', num: 5, file: 'Pin5.svg' },
    { id: 14, code: '6p', label: '六筒', short: '6筒', suit: 'p', num: 6, file: 'Pin6.svg' },
    { id: 15, code: '7p', label: '七筒', short: '7筒', suit: 'p', num: 7, file: 'Pin7.svg' },
    { id: 16, code: '8p', label: '八筒', short: '8筒', suit: 'p', num: 8, file: 'Pin8.svg' },
    { id: 17, code: '9p', label: '九筒', short: '9筒', suit: 'p', num: 9, file: 'Pin9.svg' },
    // Souzu 18..26
    { id: 18, code: '1s', label: '一索', short: '1索', suit: 's', num: 1, file: 'Sou1.svg' },
    { id: 19, code: '2s', label: '二索', short: '2索', suit: 's', num: 2, file: 'Sou2.svg' },
    { id: 20, code: '3s', label: '三索', short: '3索', suit: 's', num: 3, file: 'Sou3.svg' },
    { id: 21, code: '4s', label: '四索', short: '4索', suit: 's', num: 4, file: 'Sou4.svg' },
    { id: 22, code: '5s', label: '五索', short: '5索', suit: 's', num: 5, file: 'Sou5.svg' },
    { id: 23, code: '6s', label: '六索', short: '6索', suit: 's', num: 6, file: 'Sou6.svg' },
    { id: 24, code: '7s', label: '七索', short: '7索', suit: 's', num: 7, file: 'Sou7.svg' },
    { id: 25, code: '8s', label: '八索', short: '8索', suit: 's', num: 8, file: 'Sou8.svg' },
    { id: 26, code: '9s', label: '九索', short: '9索', suit: 's', num: 9, file: 'Sou9.svg' },
    // Honors 27..33
    { id: 27, code: '1z', label: '东', short: '东', suit: 'z', num: 1, file: 'Ton.svg' },
    { id: 28, code: '2z', label: '南', short: '南', suit: 'z', num: 2, file: 'Nan.svg' },
    { id: 29, code: '3z', label: '西', short: '西', suit: 'z', num: 3, file: 'Shaa.svg' },
    { id: 30, code: '4z', label: '北', short: '北', suit: 'z', num: 4, file: 'Pei.svg' },
    { id: 31, code: '5z', label: '白', short: '白', suit: 'z', num: 5, file: 'Haku.svg' },
    { id: 32, code: '6z', label: '发', short: '发', suit: 'z', num: 6, file: 'Hatsu.svg' },
    { id: 33, code: '7z', label: '中', short: '中', suit: 'z', num: 7, file: 'Chun.svg' }
  ];

  const YAOCHU = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];

  function tilesToCounts(tiles) {
    const counts = new Int8Array(34);
    for (let i = 0; i < tiles.length; i++) {
      counts[tiles[i]]++;
    }
    return counts;
  }

  function countsToTiles(counts) {
    const tiles = [];
    for (let i = 0; i < 34; i++) {
      for (let k = 0; k < counts[i]; k++) {
        tiles.push(i);
      }
    }
    return tiles;
  }

  function tilesToNotation(tiles) {
    const sorted = tiles.slice().sort((a, b) => a - b);
    const groups = { m: '', p: '', s: '', z: '' };
    for (let i = 0; i < sorted.length; i++) {
      const meta = TILE_META[sorted[i]];
      groups[meta.suit] += meta.num;
    }
    let out = '';
    if (groups.m) out += groups.m + 'm';
    if (groups.p) out += groups.p + 'p';
    if (groups.s) out += groups.s + 's';
    if (groups.z) out += groups.z + 'z';
    return out;
  }

  function parseNotation(str) {
    if (!str || typeof str !== 'string') return { error: '请输入有效牌谱' };
    const clean = str.trim().toLowerCase().replace(/\s+/g, '');
    if (!clean) return { error: '牌谱不能为空' };

    const counts = new Int8Array(34);
    let digits = [];
    const suitOffset = { m: 0, p: 9, s: 18, z: 27 };

    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (ch >= '0' && ch <= '9') {
        const d = ch === '0' ? 5 : Number(ch); // red 5 notation '0' maps to 5
        digits.push(d);
      } else if (suitOffset[ch] !== undefined) {
        if (digits.length === 0) return { error: `花色 "${ch}" 前缺少数字` };
        const base = suitOffset[ch];
        const maxNum = ch === 'z' ? 7 : 9;
        for (let j = 0; j < digits.length; j++) {
          const n = digits[j];
          if (n < 1 || n > maxNum) {
            return { error: `牌 "${n}${ch}" 超出范围` };
          }
          const id = base + n - 1;
          counts[id]++;
          if (counts[id] > 4) {
            return { error: `${TILE_META[id].label} 超过 4 张` };
          }
        }
        digits = [];
      } else {
        return { error: `无法识别的字符 "${ch}"，请使用如 233445m345p6789s 格式` };
      }
    }

    if (digits.length > 0) {
      return { error: '末尾数字缺少花色字母 (m/p/s/z)' };
    }

    const tiles = countsToTiles(counts);
    if (tiles.length !== 13) {
      return { error: `需要恰好 13 张手牌，当前解析到 ${tiles.length} 张` };
    }
    return { tiles, counts };
  }

  // =========================================================================
  // Shanten Calculation (with Suit Memoization for Ultra-Fast Enumeration)
  // =========================================================================

  const suitCache = new Map();

  function maxTatsuDFS(arr, idx) {
    while (idx < 9 && arr[idx] === 0) idx++;
    if (idx >= 9) return 0;

    let best = maxTatsuDFS(arr, idx + 1); // skip idx

    if (arr[idx] >= 2) {
      arr[idx] -= 2;
      const v = 1 + maxTatsuDFS(arr, idx);
      if (v > best) best = v;
      arr[idx] += 2;
    }
    if (idx <= 7 && arr[idx] >= 1 && arr[idx + 1] >= 1) {
      arr[idx]--;
      arr[idx + 1]--;
      const v = 1 + maxTatsuDFS(arr, idx);
      if (v > best) best = v;
      arr[idx]++;
      arr[idx + 1]++;
    }
    if (idx <= 6 && arr[idx] >= 1 && arr[idx + 2] >= 1) {
      arr[idx]--;
      arr[idx + 2]--;
      const v = 1 + maxTatsuDFS(arr, idx);
      if (v > best) best = v;
      arr[idx]++;
      arr[idx + 2]++;
    }
    return best;
  }

  function analyzeSuit(counts, offset) {
    // Base-5 encoding of 9 tile counts (max 5^9 = 1,953,125 < 2^21)
    let key = 0;
    for (let i = 0; i < 9; i++) {
      key = key * 5 + counts[offset + i];
    }
    const cached = suitCache.get(key);
    if (cached) return cached;

    const arr = [
      counts[offset], counts[offset + 1], counts[offset + 2],
      counts[offset + 3], counts[offset + 4], counts[offset + 5],
      counts[offset + 6], counts[offset + 7], counts[offset + 8]
    ];

    const noHead = [-1, -1, -1, -1, -1];
    const withHead = [-1, -1, -1, -1, -1];

    function dfsMentsu(idx, m, targetArr) {
      while (idx < 9 && arr[idx] === 0) idx++;
      if (idx >= 9) {
        const t = maxTatsuDFS(arr, 0);
        if (t > targetArr[m]) targetArr[m] = t;
        return;
      }

      if (m < 4) {
        // Koutsu (triplet)
        if (arr[idx] >= 3) {
          arr[idx] -= 3;
          dfsMentsu(idx, m + 1, targetArr);
          arr[idx] += 3;
        }
        // Shuntsu (sequence)
        if (idx <= 6 && arr[idx] >= 1 && arr[idx + 1] >= 1 && arr[idx + 2] >= 1) {
          arr[idx]--;
          arr[idx + 1]--;
          arr[idx + 2]--;
          dfsMentsu(idx, m + 1, targetArr);
          arr[idx]++;
          arr[idx + 1]++;
          arr[idx + 2]++;
        }
      }
      // Do not form mentsu starting at idx
      dfsMentsu(idx + 1, m, targetArr);
    }

    // Without pair
    dfsMentsu(0, 0, noHead);

    // With one pair extracted from this suit
    for (let i = 0; i < 9; i++) {
      if (arr[i] >= 2) {
        arr[i] -= 2;
        dfsMentsu(0, 0, withHead);
        arr[i] += 2;
      }
    }

    // Build compact lists of [m, t] pairs
    const noHeadList = [];
    const withHeadList = [];
    for (let m = 0; m <= 4; m++) {
      if (noHead[m] >= 0) noHeadList.push([m, noHead[m]]);
      if (withHead[m] >= 0) withHeadList.push([m, withHead[m]]);
    }

    const res = { noHead: noHeadList, withHead: withHeadList };
    if (suitCache.size < 60000) {
      suitCache.set(key, res);
    }
    return res;
  }

  function analyzeHonors(counts) {
    let trips = 0;
    let pairs = 0;
    for (let i = 27; i < 34; i++) {
      const c = counts[i];
      if (c >= 3) trips++;
      else if (c === 2) pairs++;
    }
    const noHead = [[Math.min(4, trips), pairs]];
    const withHead = [];
    if (pairs > 0) {
      withHead.push([Math.min(4, trips), pairs - 1]);
    }
    if (trips > 0) {
      // Break one triplet into a pair (head) + leftover single
      const m = Math.min(4, trips - 1);
      if (!withHead.some(item => item[0] === m && item[1] === pairs)) {
        withHead.push([m, pairs]);
      }
    }
    return { noHead, withHead };
  }

  function calcStandardShanten(counts) {
    const s0 = analyzeSuit(counts, 0);
    const s1 = analyzeSuit(counts, 9);
    const s2 = analyzeSuit(counts, 18);
    const s3 = analyzeHonors(counts);
    const suits = [s0, s1, s2, s3];

    let best = 8;

    function evalCombo(a0, a1, a2, a3, hasHead) {
      for (let i0 = 0; i0 < a0.length; i0++) {
        const m0 = a0[i0][0], t0 = a0[i0][1];
        for (let i1 = 0; i1 < a1.length; i1++) {
          const m1 = m0 + a1[i1][0], t1 = t0 + a1[i1][1];
          if (m1 > 4) continue;
          for (let i2 = 0; i2 < a2.length; i2++) {
            const m2 = m1 + a2[i2][0], t2 = t1 + a2[i2][1];
            if (m2 > 4) continue;
            for (let i3 = 0; i3 < a3.length; i3++) {
              const m = m2 + a3[i3][0];
              if (m > 4) continue;
              const t = Math.min(t2 + a3[i3][1], 4 - m);
              const sh = 8 - 2 * m - t - hasHead;
              if (sh < best) best = sh;
            }
          }
        }
      }
    }

    // No head
    evalCombo(suits[0].noHead, suits[1].noHead, suits[2].noHead, suits[3].noHead, 0);
    // Head from each suit
    if (suits[0].withHead.length) evalCombo(suits[0].withHead, suits[1].noHead, suits[2].noHead, suits[3].noHead, 1);
    if (suits[1].withHead.length) evalCombo(suits[0].noHead, suits[1].withHead, suits[2].noHead, suits[3].noHead, 1);
    if (suits[2].withHead.length) evalCombo(suits[0].noHead, suits[1].noHead, suits[2].withHead, suits[3].noHead, 1);
    if (suits[3].withHead.length) evalCombo(suits[0].noHead, suits[1].noHead, suits[2].noHead, suits[3].withHead, 1);

    return best;
  }

  function calcChiitoiShanten(counts) {
    let pairs = 0;
    let kinds = 0;
    for (let i = 0; i < 34; i++) {
      if (counts[i] >= 2) pairs++;
      if (counts[i] >= 1) kinds++;
    }
    return 6 - pairs + Math.max(0, 7 - kinds);
  }

  function calcKokushiShanten(counts) {
    let unique = 0;
    let hasPair = 0;
    for (let i = 0; i < YAOCHU.length; i++) {
      const c = counts[YAOCHU[i]];
      if (c > 0) unique++;
      if (c >= 2) hasPair = 1;
    }
    return 13 - unique - hasPair;
  }

  function calcShanten(counts, allowChiitoi = true, allowKokushi = true) {
    const standard = calcStandardShanten(counts);
    const chiitoi = allowChiitoi ? calcChiitoiShanten(counts) : 99;
    const kokushi = allowKokushi ? calcKokushiShanten(counts) : 99;
    const shanten = Math.min(standard, chiitoi, kokushi);
    const modes = [];
    if (standard === shanten) modes.push('standard');
    if (chiitoi === shanten) modes.push('chiitoi');
    if (kokushi === shanten) modes.push('kokushi');
    return { shanten, standard, chiitoi, kokushi, modes };
  }

  // =========================================================================
  // Winning Hand Decomposition (for Wait Pattern Visualization & Labels)
  // =========================================================================

  function decomposeStandardWinning(counts14) {
    const results = [];
    const arr = Array.from(counts14);

    function findMentsu(startIdx, groups) {
      let i = startIdx;
      while (i < 34 && arr[i] === 0) i++;
      if (i >= 34) {
        results.push(groups.slice());
        return;
      }
      if (arr[i] >= 3) {
        arr[i] -= 3;
        groups.push({ type: 'koutsu', tiles: [i, i, i] });
        findMentsu(i, groups);
        groups.pop();
        arr[i] += 3;
      }
      if (i < 27 && (i % 9) <= 6 && arr[i] >= 1 && arr[i + 1] >= 1 && arr[i + 2] >= 1) {
        arr[i]--;
        arr[i + 1]--;
        arr[i + 2]--;
        groups.push({ type: 'shuntsu', tiles: [i, i + 1, i + 2] });
        findMentsu(i, groups);
        groups.pop();
        arr[i]++;
        arr[i + 1]++;
        arr[i + 2]++;
      }
    }

    for (let h = 0; h < 34; h++) {
      if (arr[h] >= 2) {
        arr[h] -= 2;
        findMentsu(0, [{ type: 'head', tiles: [h, h] }]);
        arr[h] += 2;
      }
    }
    return results;
  }

  function describeWaitForTile(counts13, winTile, allowChiitoi = true, allowKokushi = true) {
    const c14 = counts13.slice();
    c14[winTile]++;
    const sh = calcShanten(c14, allowChiitoi, allowKokushi);
    if (sh.shanten !== -1) return null;

    const forms = new Set();
    let bestDecomp = null;

    if (sh.kokushi === -1) {
      forms.add('国士无双');
      bestDecomp = {
        handType: 'kokushi',
        groups: [{ type: 'kokushi', tiles: countsToTiles(c14), highlight: winTile }]
      };
    }

    if (sh.chiitoi === -1) {
      forms.add('七对单骑');
      const groups = [];
      for (let i = 0; i < 34; i++) {
        if (c14[i] === 2) {
          groups.push({ type: 'pair', tiles: [i, i], hasWin: i === winTile });
        }
      }
      if (!bestDecomp) {
        bestDecomp = { handType: 'chiitoi', groups };
      }
    }

    if (sh.standard === -1) {
      const decomps = decomposeStandardWinning(c14);
      const priority = { '两面': 5, '双碰': 4, '嵌张': 3, '边张': 2, '单骑': 1 };
      let bestPrio = -1;

      for (let d = 0; d < decomps.length; d++) {
        const groups = decomps[d];
        for (let g = 0; g < groups.length; g++) {
          const grp = groups[g];
          if (!grp.tiles.includes(winTile)) continue;
          let form = '';
          if (grp.type === 'head') {
            form = '单骑';
          } else if (grp.type === 'koutsu') {
            form = '双碰';
          } else if (grp.type === 'shuntsu') {
            const a = grp.tiles[0];
            const pos = winTile - a; // 0, 1, 2
            const numA = a % 9; // 0..6 (representing 1..7)
            if (pos === 1) {
              form = '嵌张';
            } else if ((pos === 0 && numA === 6) || (pos === 2 && numA === 0)) {
              form = '边张';
            } else {
              form = '两面';
            }
          }
          forms.add(form);
          if ((priority[form] || 0) > bestPrio) {
            bestPrio = priority[form] || 0;
            // Reorder groups: mentsu first, head last; mark the group containing winTile
            const cloned = groups.map((item, idx) => ({
              type: item.type,
              tiles: item.tiles.slice(),
              hasWin: idx === g
            }));
            cloned.sort((x, y) => {
              if (x.hasWin !== y.hasWin) return x.hasWin ? 1 : -1;
              if (x.type === 'head') return 1;
              if (y.type === 'head') return -1;
              return x.tiles[0] - y.tiles[0];
            });
            bestDecomp = { handType: 'standard', form, groups: cloned };
          }
        }
      }
    }

    return {
      tile: winTile,
      remaining: 4 - counts13[winTile],
      forms: Array.from(forms),
      decomp: bestDecomp
    };
  }

  // =========================================================================
  // Tenpai / Iishanten / Ryanshanten Analysis & Ranking
  // =========================================================================

  /**
   * For a 13-tile hand, find all valid winning tiles (must have < 4 copies in hand)
   * and also detect any pure "karaten" (4th copy already held, 0 remaining).
   */
  function analyzeTenpai(counts13, allowChiitoi = true, allowKokushi = true) {
    const waits = [];
    const karaten = [];
    let totalWaitTiles = 0;

    for (let t = 0; t < 34; t++) {
      const rem = 4 - counts13[t];
      if (rem > 0) {
        counts13[t]++;
        const res = calcShanten(counts13, allowChiitoi, allowKokushi);
        counts13[t]--;
        if (res.shanten === -1) {
          const detail = describeWaitForTile(counts13, t, allowChiitoi, allowKokushi);
          waits.push(detail);
          totalWaitTiles += rem;
        }
      } else {
        // Check if mathematically it would complete a standard hand (pure karaten)
        counts13[t]++;
        const res = calcStandardShanten(counts13);
        counts13[t]--;
        if (res === -1) {
          karaten.push(t);
        }
      }
    }

    const isGoodShape = totalWaitTiles >= 6 || waits.length >= 3;
    return {
      waits,
      waitIds: waits.map(w => w.tile),
      karaten,
      totalWaitTiles,
      waitTypes: waits.length,
      isGoodShape
    };
  }

  /**
   * Fast wait count for a 13-tile tenpai hand (without full decomposition).
   */
  function fastTenpaiWaits(counts13, allowChiitoi = true, allowKokushi = true) {
    const waitIds = [];
    let totalWaitTiles = 0;
    for (let t = 0; t < 34; t++) {
      const rem = 4 - counts13[t];
      if (rem <= 0) continue;
      counts13[t]++;
      const sh = calcShanten(counts13, allowChiitoi, allowKokushi).shanten;
      counts13[t]--;
      if (sh === -1) {
        waitIds.push(t);
        totalWaitTiles += rem;
      }
    }
    return { waitIds, totalWaitTiles, isGoodShape: totalWaitTiles >= 6 || waitIds.length >= 3 };
  }

  /**
   * Fast ukeire (effective draws advancing shanten from S to S-1) for a 13-tile hand.
   * For S === 1 (iishanten), verifies that at least one discard produces > 0 real wait tiles.
   */
  function fastIishantenUkeire(counts13, allowChiitoi = true, allowKokushi = true) {
    const draws = [];
    let totalDrawTiles = 0;
    let goodShapeDraws = 0;

    for (let d = 0; d < 34; d++) {
      const rem = 4 - counts13[d];
      if (rem <= 0) continue;
      counts13[d]++;
      const sh14 = calcShanten(counts13, allowChiitoi, allowKokushi).shanten;
      if (sh14 === 0) {
        // Find best discard after drawing d
        let bestWaits = 0;
        let bestGood = false;
        for (let k = 0; k < 34; k++) {
          if (counts13[k] === 0) continue;
          counts13[k]--;
          if (calcShanten(counts13, allowChiitoi, allowKokushi).shanten === 0) {
            const w = fastTenpaiWaits(counts13, allowChiitoi, allowKokushi);
            if (w.totalWaitTiles > bestWaits) {
              bestWaits = w.totalWaitTiles;
              bestGood = w.isGoodShape;
            }
          }
          counts13[k]++;
        }
        if (bestWaits > 0) {
          draws.push(d);
          totalDrawTiles += rem;
          if (bestGood) goodShapeDraws += rem;
        }
      }
      counts13[d]--;
    }
    return {
      draws,
      totalDrawTiles,
      goodShapeDraws,
      goodShapeRate: totalDrawTiles > 0 ? goodShapeDraws / totalDrawTiles : 0
    };
  }

  /**
   * Full analysis of a 13-tile Iishanten hand:
   * Every valid draw -> all valid discards -> exact waits & optimality ranking.
   */
  function analyzeIishanten(counts13, allowChiitoi = true, allowKokushi = true) {
    const branches = [];
    let totalDrawTiles = 0;

    for (let d = 0; d < 34; d++) {
      const rem = 4 - counts13[d];
      if (rem <= 0) continue;
      counts13[d]++;
      const sh14 = calcShanten(counts13, allowChiitoi, allowKokushi).shanten;
      if (sh14 === 0) {
        const discards = [];
        for (let k = 0; k < 34; k++) {
          if (counts13[k] === 0) continue;
          counts13[k]--;
          const shAfter = calcShanten(counts13, allowChiitoi, allowKokushi).shanten;
          if (shAfter === 0) {
            const tenpai = analyzeTenpai(counts13, allowChiitoi, allowKokushi);
            if (tenpai.totalWaitTiles > 0) {
              discards.push({
                discard: k,
                waits: tenpai.waits,
                waitIds: tenpai.waitIds,
                totalWaitTiles: tenpai.totalWaitTiles,
                waitTypes: tenpai.waitTypes,
                isGoodShape: tenpai.isGoodShape
              });
            }
          }
          counts13[k]++;
        }

        if (discards.length > 0) {
          discards.sort((a, b) => {
            if (b.totalWaitTiles !== a.totalWaitTiles) return b.totalWaitTiles - a.totalWaitTiles;
            if (b.waitTypes !== a.waitTypes) return b.waitTypes - a.waitTypes;
            return a.discard - b.discard;
          });
          const bestWaitTiles = discards[0].totalWaitTiles;
          const bestDiscards = discards.filter(x => x.totalWaitTiles === bestWaitTiles);
          branches.push({
            draw: d,
            remaining: rem,
            discards,
            bestWaitTiles,
            bestDiscards,
            bestDiscard: discards[0].discard,
            bestWaitIds: discards[0].waitIds
          });
          totalDrawTiles += rem;
        }
      }
      counts13[d]--;
    }

    // Sort branches by draw id (natural tile order)
    branches.sort((a, b) => a.draw - b.draw);
    return {
      drawIds: branches.map(b => b.draw),
      totalDrawTiles,
      branches
    };
  }

  /**
   * Full analysis of a 13-tile Ryanshanten (2-shanten) hand:
   * Every valid draw advancing to 1-shanten -> all valid discards -> 1-shanten ukeire & ranking.
   */
  function analyzeRyanshanten(counts13, allowChiitoi = true, allowKokushi = true) {
    const branches = [];
    let totalDrawTiles = 0;

    for (let d = 0; d < 34; d++) {
      const rem = 4 - counts13[d];
      if (rem <= 0) continue;
      counts13[d]++;
      const sh14 = calcShanten(counts13, allowChiitoi, allowKokushi).shanten;
      if (sh14 === 1) {
        const discards = [];
        for (let k = 0; k < 34; k++) {
          if (counts13[k] === 0) continue;
          counts13[k]--;
          const shAfter = calcShanten(counts13, allowChiitoi, allowKokushi).shanten;
          if (shAfter === 1) {
            const u1 = fastIishantenUkeire(counts13, allowChiitoi, allowKokushi);
            if (u1.totalDrawTiles > 0) {
              discards.push({
                discard: k,
                nextDraws: u1.draws,
                ukeire1: u1.totalDrawTiles,
                goodShapeDraws: u1.goodShapeDraws,
                goodShapeRate: u1.goodShapeRate
              });
            }
          }
          counts13[k]++;
        }

        if (discards.length > 0) {
          discards.sort((a, b) => {
            if (b.ukeire1 !== a.ukeire1) return b.ukeire1 - a.ukeire1;
            if (b.goodShapeDraws !== a.goodShapeDraws) return b.goodShapeDraws - a.goodShapeDraws;
            return a.discard - b.discard;
          });
          const bestUkeire1 = discards[0].ukeire1;
          const bestDiscards = discards.filter(x => x.ukeire1 === bestUkeire1);
          branches.push({
            draw: d,
            remaining: rem,
            discards,
            bestUkeire1,
            bestDiscards,
            bestDiscard: discards[0].discard,
            bestGoodRate: discards[0].goodShapeRate
          });
          totalDrawTiles += rem;
        }
      }
      counts13[d]--;
    }

    branches.sort((a, b) => a.draw - b.draw);
    // Identify top draw(s) yielding widest iishanten
    let maxPeakUkeire = 0;
    for (let i = 0; i < branches.length; i++) {
      if (branches[i].bestUkeire1 > maxPeakUkeire) {
        maxPeakUkeire = branches[i].bestUkeire1;
      }
    }
    const topDrawIds = branches
      .filter(b => b.bestUkeire1 === maxPeakUkeire)
      .map(b => b.draw);

    return {
      drawIds: branches.map(b => b.draw),
      totalDrawTiles,
      maxPeakUkeire,
      topDrawIds,
      branches
    };
  }

  /**
   * Direct two-step (draw 2, discard 2 -> tenpai) analysis for a 13-tile Ryanshanten hand.
   * Returns all valid unordered draw pairs [a, b] (a <= b) and for each pair, all valid
   * unordered discard pairs [d1, d2] (d1 <= d2) leading to a valid tenpai (> 0 real waits).
   */
  function analyzeRyanshantenPairs(counts13, allowChiitoi = true, allowKokushi = true) {
    const c = counts13.slice();
    const branches = [];
    let totalCombWeight = 0;

    for (let a = 0; a < 34; a++) {
      if (c[a] >= 4) continue;
      const remA = 4 - c[a];
      c[a]++;
      for (let b = a; b < 34; b++) {
        if (c[b] >= 4) continue;
        const remB = 4 - c[b];
        c[b]++;

        // Fast pruning: 15-tile hand must have shanten <= 0 to possibly drop 2 tiles into 0-shanten
        if (calcShanten(c, allowChiitoi, allowKokushi).shanten <= 0) {
          const present = [];
          for (let i = 0; i < 34; i++) {
            if (c[i] > 0) present.push(i);
          }
          const discards = [];
          for (let i = 0; i < present.length; i++) {
            const d1 = present[i];
            c[d1]--;
            for (let j = i; j < present.length; j++) {
              const d2 = present[j];
              if (c[d2] === 0) continue;
              c[d2]--;
              if (calcShanten(c, allowChiitoi, allowKokushi).shanten === 0) {
                const w = fastTenpaiWaits(c, allowChiitoi, allowKokushi);
                if (w.totalWaitTiles > 0) {
                  discards.push({
                    key: `${d1}-${d2}`,
                    discardPair: [d1, d2],
                    waitIds: w.waitIds,
                    totalWaitTiles: w.totalWaitTiles,
                    waitTypes: w.waitIds.length,
                    isGoodShape: w.isGoodShape
                  });
                }
              }
              c[d2]++;
            }
            c[d1]++;
          }

          if (discards.length > 0) {
            discards.sort((x, y) => {
              if (y.totalWaitTiles !== x.totalWaitTiles) return y.totalWaitTiles - x.totalWaitTiles;
              if (y.waitTypes !== x.waitTypes) return y.waitTypes - x.waitTypes;
              if (x.discardPair[0] !== y.discardPair[0]) return x.discardPair[0] - y.discardPair[0];
              return x.discardPair[1] - y.discardPair[1];
            });
            const bestWaitTiles = discards[0].totalWaitTiles;
            const bestDiscards = discards.filter(x => x.totalWaitTiles === bestWaitTiles);
            const combWeight = a === b ? (remA * (remA - 1)) / 2 : remA * remB;
            branches.push({
              key: `${a}-${b}`,
              drawPair: [a, b],
              combWeight,
              discards,
              bestWaitTiles,
              bestDiscards,
              bestDiscardPair: discards[0].discardPair,
              bestWaitIds: discards[0].waitIds
            });
            totalCombWeight += combWeight;
          }
        }
        c[b]--;
      }
      c[a]--;
    }

    let maxBestWaitTiles = 0;
    for (let i = 0; i < branches.length; i++) {
      if (branches[i].bestWaitTiles > maxBestWaitTiles) {
        maxBestWaitTiles = branches[i].bestWaitTiles;
      }
    }

    return {
      drawKeys: branches.map(b => b.key),
      totalCombWeight,
      maxBestWaitTiles,
      branches
    };
  }

  /**
   * Complete analysis wrapper for any 13-tile hand.
   */
  function analyzeHand(tiles, options = {}) {
    const allowChiitoi = options.allowChiitoi !== false;
    const allowKokushi = options.allowKokushi !== false;
    const counts = tilesToCounts(tiles);
    const shInfo = calcShanten(counts, allowChiitoi, allowKokushi);

    const result = {
      tiles: tiles.slice(),
      sortedTiles: tiles.slice().sort((a, b) => a - b),
      notation: tilesToNotation(tiles),
      shanten: shInfo.shanten,
      shantenDetail: shInfo,
      tenpai: null,
      iishanten: null,
      ryanshanten: null,
      ryanshantenPairs: null,
      effectiveShanten: shInfo.shanten
    };

    if (shInfo.shanten === 0) {
      result.tenpai = analyzeTenpai(counts, allowChiitoi, allowKokushi);
      // Edge case: pure karaten (0 real waits)
      if (result.tenpai.totalWaitTiles === 0) {
        result.effectiveShanten = 1;
        result.iishanten = analyzeIishanten(counts, allowChiitoi, allowKokushi);
      }
    } else if (shInfo.shanten === 1) {
      result.iishanten = analyzeIishanten(counts, allowChiitoi, allowKokushi);
    } else if (shInfo.shanten === 2) {
      result.ryanshanten = analyzeRyanshanten(counts, allowChiitoi, allowKokushi);
      result.ryanshantenPairs = analyzeRyanshantenPairs(counts, allowChiitoi, allowKokushi);
    }

    return result;
  }

  // =========================================================================
  // Puzzle Generator (Fast, Natural Middle-Game Hands across All Flavors)
  // =========================================================================

  function randInt(max) {
    return Math.floor(Math.random() * max);
  }

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = randInt(i + 1);
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function buildDeckPool(flavor, suitChoice) {
    const pool = [];
    const addTile = (id, weight = 4) => {
      for (let i = 0; i < weight; i++) pool.push(id);
    };

    if (flavor === 'chinitsu') {
      const base = suitChoice * 9;
      for (let i = 0; i < 9; i++) addTile(base + i, 4);
    } else if (flavor === 'honitsu') {
      const base = suitChoice * 9;
      for (let i = 0; i < 9; i++) addTile(base + i, 4);
      // Pick 2..4 honor types to keep honitsu natural
      const honors = shuffle([27, 28, 29, 30, 31, 32, 33]).slice(0, 3);
      for (let i = 0; i < honors.length; i++) addTile(honors[i], 4);
    } else if (flavor === 'tanyao') {
      for (let s = 0; s < 3; s++) {
        for (let n = 1; n <= 7; n++) addTile(s * 9 + n, 4);
      }
    } else {
      // 'standard' — realistic mid-game pool: all 3 numbered suits + sparse honors
      for (let i = 0; i < 27; i++) addTile(i, 4);
      // Add 2 random honor types to mimic mid-game retained honors (not bloated with useless winds)
      const honors = shuffle([27, 28, 29, 30, 31, 32, 33]).slice(0, 2);
      for (let i = 0; i < honors.length; i++) addTile(honors[i], 4);
    }
    return pool;
  }

  /**
   * Simulate natural draw/discard evolution from a random 13-tile hand until
   * reaching targetShanten (0, 1, 2). Produces very realistic composite shapes.
   */
  function generateByEvolution(targetShanten, flavor, suitChoice, allowChiitoi) {
    const deck = shuffle(buildDeckPool(flavor, suitChoice));
    const counts = new Int8Array(34);
    let ptr = 0;
    for (let i = 0; i < 13; i++) {
      counts[deck[ptr++]]++;
    }

    for (let step = 0; step < 45 && ptr < deck.length; step++) {
      const curS = calcShanten(counts, allowChiitoi, true).shanten;
      if (curS === targetShanten) {
        return counts;
      }
      if (curS < targetShanten) {
        // Overshot (hand is already too close), restart
        return null;
      }

      // Draw next tile from deck
      const drawTile = deck[ptr++];
      if (counts[drawTile] >= 4) continue;
      counts[drawTile]++;

      // Choose a discard that minimizes shanten (with slight randomness among ties)
      let bestS = 99;
      let candidates = [];
      for (let k = 0; k < 34; k++) {
        if (counts[k] === 0) continue;
        counts[k]--;
        const sAfter = calcShanten(counts, allowChiitoi, true).shanten;
        if (sAfter >= targetShanten) {
          if (sAfter < bestS) {
            bestS = sAfter;
            candidates = [k];
          } else if (sAfter === bestS) {
            candidates.push(k);
          }
        }
        counts[k]++;
      }

      if (candidates.length === 0) {
        // Just discard drawn tile
        counts[drawTile]--;
      } else {
        // Slight preference to discard honors / terminals first for rich middle-game shapes
        candidates.sort((a, b) => {
          const scoreA = (a >= 27 ? 0 : (a % 9 === 0 || a % 9 === 8 ? 1 : 2)) + Math.random() * 1.4;
          const scoreB = (b >= 27 ? 0 : (b % 9 === 0 || b % 9 === 8 ? 1 : 2)) + Math.random() * 1.4;
          return scoreA - scoreB;
        });
        counts[candidates[0]]--;
      }
    }

    const finalS = calcShanten(counts, allowChiitoi, true).shanten;
    return finalS === targetShanten ? counts : null;
  }

  /**
   * Constructive generator fallback (builds a valid 14-tile winning hand then perturbs).
   */
  function generateByConstruction(targetShanten, flavor, suitChoice, allowChiitoi) {
    const allowedTiles = [];
    if (flavor === 'chinitsu') {
      for (let i = 0; i < 9; i++) allowedTiles.push(suitChoice * 9 + i);
    } else if (flavor === 'honitsu') {
      for (let i = 0; i < 9; i++) allowedTiles.push(suitChoice * 9 + i);
      for (let i = 27; i < 34; i++) allowedTiles.push(i);
    } else if (flavor === 'tanyao') {
      for (let s = 0; s < 3; s++) {
        for (let n = 1; n <= 7; n++) allowedTiles.push(s * 9 + n);
      }
    } else {
      for (let i = 0; i < 34; i++) allowedTiles.push(i);
    }
    const allowedSet = new Set(allowedTiles);

    const counts = new Int8Array(34);
    const makeChiitoi = allowChiitoi && Math.random() < 0.14;

    if (makeChiitoi && allowedTiles.length >= 7) {
      const picks = shuffle(allowedTiles.slice()).slice(0, 7);
      for (let i = 0; i < 7; i++) counts[picks[i]] = 2;
    } else {
      // Build 4 mentsu + 1 head
      for (let m = 0; m < 4; m++) {
        let placed = false;
        for (let tries = 0; tries < 30 && !placed; tries++) {
          const isSeq = Math.random() < 0.78;
          if (isSeq) {
            const t = allowedTiles[randInt(allowedTiles.length)];
            if (t < 27 && (t % 9) <= 6 && allowedSet.has(t + 1) && allowedSet.has(t + 2)) {
              if (counts[t] < 4 && counts[t + 1] < 4 && counts[t + 2] < 4) {
                counts[t]++;
                counts[t + 1]++;
                counts[t + 2]++;
                placed = true;
              }
            }
          } else {
            const t = allowedTiles[randInt(allowedTiles.length)];
            if (counts[t] <= 1) {
              counts[t] += 3;
              placed = true;
            }
          }
        }
        if (!placed) return null;
      }
      // Head
      let headPlaced = false;
      for (let tries = 0; tries < 30 && !headPlaced; tries++) {
        const h = allowedTiles[randInt(allowedTiles.length)];
        if (counts[h] <= 2) {
          counts[h] += 2;
          headPlaced = true;
        }
      }
      if (!headPlaced) return null;
    }

    // Remove 1 tile -> 13 tiles
    const handTiles = countsToTiles(counts);
    const dropIdx = randInt(handTiles.length);
    counts[handTiles[dropIdx]]--;

    // Perturb for targetShanten > 0
    const swaps = targetShanten === 0 ? 0 : targetShanten + (Math.random() < 0.35 ? 1 : 0);
    for (let s = 0; s < swaps; s++) {
      const curTiles = countsToTiles(counts);
      const outTile = curTiles[randInt(curTiles.length)];
      const inTile = allowedTiles[randInt(allowedTiles.length)];
      if (inTile !== outTile && counts[inTile] < 4) {
        counts[outTile]--;
        counts[inTile]++;
      }
    }

    const sh = calcShanten(counts, allowChiitoi, true).shanten;
    return sh === targetShanten ? counts : null;
  }

  /**
   * Strict shanten gatekeeper:
   * Ensures a candidate hand for targetShanten (0, 1, 2, or >=3) NEVER secretly has
   * a smaller shanten under ANY valid winning shape (standard / chiitoi / kokushi),
   * even when allowChiitoi is toggled off.
   */
  function isStrictTargetShanten(counts, targetShanten, allowChiitoi) {
    const full = calcShanten(counts, true, true);
    if (targetShanten >= 3) {
      if (full.shanten < 3) return false;
      if (!allowChiitoi && full.standard < 3) return false;
      return true;
    }

    // Must never be a smaller shanten under full Riichi rules (standard + chiitoi + kokushi)
    if (full.shanten !== targetShanten) return false;

    // If chiitoi is disabled, ensure standard alone hits targetShanten and chiitoi is strictly worse
    if (!allowChiitoi) {
      if (full.standard !== targetShanten) return false;
      if (full.chiitoi <= targetShanten) return false;
    }

    // Direct tenpai sanity check: n >= 1 hands must have 0 immediate winning tiles under full rules
    if (targetShanten >= 1) {
      if (fastTenpaiWaits(counts, true, true).totalWaitTiles > 0) return false;
    } else {
      if (fastTenpaiWaits(counts, allowChiitoi, true).totalWaitTiles === 0) return false;
    }

    return true;
  }

  /**
   * Generate a "noten" (3+ shanten) hand for mixed mode.
   */
  function generateNoten(flavor, allowChiitoi) {
    // Note: pure chinitsu 13-tile hands almost never reach 3-shanten mathematically.
    // For standard/tanyao/honitsu we sample from full/mixed pool.
    for (let attempt = 0; attempt < 250; attempt++) {
      const pool = [];
      if (flavor === 'tanyao') {
        for (let s = 0; s < 3; s++) {
          for (let n = 1; n <= 7; n++) {
            for (let k = 0; k < 4; k++) pool.push(s * 9 + n);
          }
        }
      } else {
        for (let i = 0; i < 34; i++) {
          for (let k = 0; k < 4; k++) pool.push(i);
        }
      }
      shuffle(pool);
      const counts = new Int8Array(34);
      for (let i = 0; i < 13; i++) counts[pool[i]]++;
      if (!isStrictTargetShanten(counts, 3, allowChiitoi)) continue;
      const sh = calcShanten(counts, true, true).shanten;
      // Prefer 3-shanten (most deceptive & practical) or 4-shanten
      if (sh === 3 || (attempt > 80 && sh >= 3)) {
        return counts;
      }
    }
    return null;
  }

  /**
   * Main puzzle generation API.
   * options:
   *   mode: 'tenpai' | 'iishanten' | 'ryanshanten' | 'mixed'
   *   flavor: 'standard' | 'chinitsu' | 'honitsu' | 'tanyao'
   *   allowChiitoi: boolean (default true)
   *   preferMultiWait: boolean (optional, for tenpai)
   */
  function generatePuzzle(options = {}) {
    const mode = options.mode || 'tenpai';
    const flavor = options.flavor || 'standard';
    const allowChiitoi = options.allowChiitoi !== false;
    const preferMultiWait = Boolean(options.preferMultiWait);

    let targetShanten = 0;
    if (mode === 'tenpai') targetShanten = 0;
    else if (mode === 'iishanten') targetShanten = 1;
    else if (mode === 'ryanshanten') targetShanten = 2;
    else if (mode === 'mixed') {
      if (flavor === 'chinitsu') {
        // Pure chinitsu 13-tile hands practically span 0, 1, 2 shanten
        const roll = Math.random();
        targetShanten = roll < 0.38 ? 0 : (roll < 0.74 ? 1 : 2);
      } else {
        const roll = Math.random();
        if (roll < 0.30) targetShanten = 0;
        else if (roll < 0.60) targetShanten = 1;
        else if (roll < 0.84) targetShanten = 2;
        else targetShanten = 3; // 3+ shanten (noten)
      }
    }

    const suitChoice = randInt(3); // 0=m, 1=p, 2=s
    let counts = null;

    if (targetShanten >= 3) {
      counts = generateNoten(flavor, allowChiitoi);
    } else if (flavor === 'chinitsu' && targetShanten === 2) {
      // Pure chinitsu 2-shanten is rare (~0.1% uniformly); bias toward clustered counts to find authentic ones quickly
      const base = suitChoice * 9;
      for (let i = 0; i < 800; i++) {
        const cand = new Int8Array(34);
        let placed = 0;
        // Seed 2 clusters of 3-4 tiles spaced apart, then fill randomly to 13
        const seedA = randInt(9);
        const seedB = (seedA + 3 + randInt(4)) % 9;
        const cntA = Math.random() < 0.5 ? 4 : 3;
        const cntB = Math.random() < 0.5 ? 4 : 3;
        cand[base + seedA] = cntA;
        cand[base + seedB] = cntB;
        placed = cntA + cntB;
        while (placed < 13) {
          const idx = base + randInt(9);
          if (cand[idx] < 4) {
            cand[idx]++;
            placed++;
          }
        }
        if (isStrictTargetShanten(cand, 2, allowChiitoi)) {
          counts = cand;
          break;
        }
      }
    } else {
      // Try evolution first for rich, realistic shapes
      const maxEvoTries = flavor === 'chinitsu' ? 110 : 80;
      for (let i = 0; i < maxEvoTries; i++) {
        const cand = generateByEvolution(targetShanten, flavor, suitChoice, allowChiitoi);
        if (!cand) continue;
        if (!isStrictTargetShanten(cand, targetShanten, allowChiitoi)) continue;

        if (targetShanten === 0) {
          const w = fastTenpaiWaits(cand, allowChiitoi, true);
          if (w.totalWaitTiles === 0) continue; // avoid pure karaten
          if (preferMultiWait && i < 45 && w.waitIds.length < 2) continue;
          if (flavor === 'chinitsu' && i < 40 && w.waitIds.length < 2) continue;
        } else if (targetShanten === 1) {
          const u1 = fastIishantenUkeire(cand, allowChiitoi, true);
          if (u1.draws.length === 0) continue;
          // Avoid trivially dull 1-draw hands on early tries
          if (i < 35 && u1.draws.length < 2) continue;
        } else if (targetShanten === 2) {
          // Ensure at least 2 valid draws advancing to 1-shanten
          let validDraws = 0;
          for (let d = 0; d < 34; d++) {
            if (cand[d] >= 4) continue;
            cand[d]++;
            if (calcShanten(cand, allowChiitoi, true).shanten === 1) validDraws++;
            cand[d]--;
            if (validDraws >= 3) break;
          }
          if (validDraws === 0 || (i < 30 && validDraws < 3)) continue;
        }

        counts = cand;
        break;
      }

      // Fallback to construction
      if (!counts) {
        for (let i = 0; i < 250; i++) {
          const cand = generateByConstruction(targetShanten, flavor, suitChoice, allowChiitoi);
          if (!cand) continue;
          if (!isStrictTargetShanten(cand, targetShanten, allowChiitoi)) continue;
          if (targetShanten === 1 && fastIishantenUkeire(cand, allowChiitoi, true).draws.length === 0) continue;
          counts = cand;
          break;
        }
      }
    }

    // Ultimate deterministic safety fallback
    if (!counts) {
      const suitChar = ['m', 'p', 's'][suitChoice];
      const fallback = targetShanten === 0
        ? (flavor === 'chinitsu' ? `1123456778899${suitChar}` : '234567m234p5578s')
        : targetShanten === 1
          ? (flavor === 'chinitsu' ? `1123446788999${suitChar}` : '23456m234p5688s1z')
          : targetShanten === 2
            ? (flavor === 'chinitsu' ? `1123335568889${suitChar}` : '123467m246p3588s')
            : '1479m258p148s135z';
      counts = parseNotation(fallback).counts;
    }

    const tiles = countsToTiles(counts);
    const analysis = analyzeHand(tiles, { allowChiitoi, allowKokushi: true });
    analysis.flavor = flavor;
    analysis.suitFocus = (flavor === 'chinitsu' || flavor === 'honitsu') ? ['m', 'p', 's'][suitChoice] : null;
    return analysis;
  }

  return {
    TILE_META,
    YAOCHU,
    tilesToCounts,
    countsToTiles,
    tilesToNotation,
    parseNotation,
    calcShanten,
    calcStandardShanten,
    calcChiitoiShanten,
    calcKokushiShanten,
    analyzeTenpai,
    analyzeIishanten,
    analyzeRyanshanten,
    analyzeRyanshantenPairs,
    analyzeHand,
    generatePuzzle
  };
}));
