(function () {
  'use strict';

  const E = window.RiichiEngine;
  const STORAGE_STATS = 'riichi_trainer_stats_v1';
  const STORAGE_MISTAKES = 'riichi_trainer_mistakes_v1';
  const TIMER_LIMIT = 25;

  const SUIT_ROWS = [
    { key: 'm', start: 0, len: 9 },
    { key: 'p', start: 9, len: 9 },
    { key: 's', start: 18, len: 9 },
    { key: 'z', start: 27, len: 7 }
  ];

  // ==================== State ====================
  const state = {
    mode: 'tenpai',
    flavor: 'standard',
    orderMode: 'draw-first', // 'draw-first' (摸→打) | 'discard-first' (打→摸)
    allowChiitoi: true,
    autoSort: true,
    timerEnabled: false,

    puzzle: null,
    discardFirstIndex: null, // Cached reverse index for 打→摸→听
    displayTiles: [],
    isCustom: false,
    effectiveMode: 'tenpai', // 'tenpai' | 'iishanten' | 'ryanshanten' | 'noten'

    mixedDone: false,
    mixedChoice: null,
    mixedCorrect: false,

    rootNode: null,
    submitted: false,
    routeSummaries: [],
    orderSessions: null, // Independent sessions for 'draw-first' and 'discard-first'

    activeModalNode: null,
    modalDraftTiles: [],
    modalDraftIndices: [],

    copyTargetNode: null,
    showAllAnalysisRows: false,
    midHandCollapsed: {}, // level -> boolean (collapsible intermediate hand state)

    recordedResult: false,
    timerHandle: null,
    timerStart: 0
  };

  let stats = loadJSON(STORAGE_STATS, { total: 0, perfect: 0, streak: 0 });
  let mistakes = loadJSON(STORAGE_MISTAKES, []);

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {
      // ignore
    }
  }

  // ==================== DOM ====================
  const $ = (id) => document.getElementById(id);

  const dom = {
    statTotal: $('statTotal'),
    statPerfect: $('statPerfect'),
    statStreak: $('statStreak'),
    mistakeCount: $('mistakeCount'),

    modeTabs: $('modeTabs'),
    flavorTabs: $('flavorTabs'),
    optSort: $('optSort'),
    optTimer: $('optTimer'),

    timerDisplay: $('timerDisplay'),
    timerBarWrap: $('timerBarWrap'),
    timerBar: $('timerBar'),
    notationText: $('notationText'),

    handTray: $('handTray'),

    mixedPanel: $('mixedPanel'),
    mixedChoices: $('mixedChoices'),
    choiceNoten: $('choiceNoten'),
    mixedFeedback: $('mixedFeedback'),

    flowPanel: $('flowPanel'),
    orderBar: $('orderBar'),
    orderTabs: $('orderTabs'),
    flowRows: $('flowRows'),
    btnHuSubmit: $('btnHuSubmit'),

    analysisPanel: $('analysisPanel'),
    analysisTitle: $('analysisTitle'),
    analysisBody: $('analysisBody'),

    pickerModal: $('pickerModal'),
    pickerModalKanji: $('pickerModalKanji'),
    pickerModalHandRef: $('pickerModalHandRef'),
    pickerModalPairBar: $('pickerModalPairBar'),
    pickerModalBody: $('pickerModalBody'),

    customModal: $('customModal'),
    customInput: $('customInput'),
    customError: $('customError'),
    mistakesModal: $('mistakesModal'),
    mistakesList: $('mistakesList'),

    mjKeyboard: $('mjKeyboard'),
    btnToggleKeyboard: $('btnToggleKeyboard'),
    mjKeyboardBody: $('mjKeyboardBody')
  };

  // ==================== Item Key & Tile Helpers ====================
  function makeItemKey(tiles) {
    if (tiles.length === 1) return String(tiles[0]);
    const a = tiles[0] <= tiles[1] ? tiles[0] : tiles[1];
    const b = tiles[0] <= tiles[1] ? tiles[1] : tiles[0];
    return `${a}-${b}`;
  }

  function parseItemKey(key) {
    return key.split('-').map(Number);
  }

  function createTileEl(tileId, sizeClass = 'tile-lg', extraClasses = '') {
    const meta = E.TILE_META[tileId];
    const el = document.createElement('span');
    el.className = `mj-tile ${sizeClass}${extraClasses ? ' ' + extraClasses : ''}`;
    el.dataset.tile = String(tileId);
    el.title = `${meta.label} (${meta.code})`;

    const img = document.createElement('img');
    img.src = `tiles/${meta.file}`;
    img.alt = meta.label;
    img.draggable = false;
    el.appendChild(img);
    return el;
  }

  function shantenLabel(s) {
    if (s <= -1) return '和牌';
    if (s === 0) return '听牌';
    if (s === 1) return '一向听';
    if (s === 2) return '两向听';
    if (s === 3) return '三向听';
    if (s === 4) return '四向听';
    return `${s}向听`;
  }

  function shantenModesNote(shDetail) {
    const map = { standard: '一般型', chiitoi: '七对子', kokushi: '国士无双' };
    return shDetail.modes.map(m => map[m] || m).join('/');
  }

  function tileListText(ids) {
    return ids.map(id => E.TILE_META[id].short).join('、');
  }

  function pairText(pair) {
    return pair.map(id => E.TILE_META[id].short).join('+');
  }

  function shuffleCopy(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function compareKeySets(userSet, ansSet) {
    const hits = [];
    const missed = [];
    const wrong = [];
    ansSet.forEach(k => {
      if (userSet.has(k)) hits.push(k);
      else missed.push(k);
    });
    userSet.forEach(k => {
      if (!ansSet.has(k)) wrong.push(k);
    });
    return { hits, missed, wrong };
  }

  // ==================== Reverse Index for 「打 → 摸 → 听」 ====================
  function buildDiscardFirstIndex(puzzle) {
    if (!puzzle) return null;
    const isIishanten = puzzle.effectiveShanten === 1 && puzzle.iishanten;
    const isRyanshanten = puzzle.effectiveShanten === 2 && puzzle.ryanshantenPairs;
    if (!isIishanten && !isRyanshanten) return null;

    const map = new Map(); // discardKey -> entry

    if (isIishanten) {
      puzzle.iishanten.branches.forEach(b => {
        b.discards.forEach(opt => {
          const dKey = String(opt.discard);
          if (!map.has(dKey)) {
            map.set(dKey, {
              key: dKey,
              discardTiles: [opt.discard],
              draws: [],
              totalDrawWeight: 0,
              maxWaitTiles: 0
            });
          }
          const entry = map.get(dKey);
          entry.draws.push({
            key: String(b.draw),
            drawTiles: [b.draw],
            weight: b.remaining,
            waitIds: opt.waitIds,
            totalWaitTiles: opt.totalWaitTiles,
            isGoodShape: opt.isGoodShape
          });
          entry.totalDrawWeight += b.remaining;
          if (opt.totalWaitTiles > entry.maxWaitTiles) entry.maxWaitTiles = opt.totalWaitTiles;
        });
      });
    } else {
      puzzle.ryanshantenPairs.branches.forEach(b => {
        b.discards.forEach(opt => {
          const dKey = opt.key;
          if (!map.has(dKey)) {
            map.set(dKey, {
              key: dKey,
              discardTiles: opt.discardPair.slice(),
              draws: [],
              totalDrawWeight: 0,
              maxWaitTiles: 0
            });
          }
          const entry = map.get(dKey);
          entry.draws.push({
            key: b.key,
            drawTiles: b.drawPair.slice(),
            weight: b.combWeight,
            waitIds: opt.waitIds,
            totalWaitTiles: opt.totalWaitTiles,
            isGoodShape: opt.isGoodShape
          });
          entry.totalDrawWeight += b.combWeight;
          if (opt.totalWaitTiles > entry.maxWaitTiles) entry.maxWaitTiles = opt.totalWaitTiles;
        });
      });
    }

    const entries = Array.from(map.values());
    entries.forEach(e => {
      e.draws.sort((a, b) => {
        if (b.totalWaitTiles !== a.totalWaitTiles) return b.totalWaitTiles - a.totalWaitTiles;
        if (b.weight !== a.weight) return b.weight - a.weight;
        return a.drawTiles[0] - b.drawTiles[0];
      });
      e.drawKeys = e.draws.map(d => d.key);
    });

    entries.sort((a, b) => {
      if (b.totalDrawWeight !== a.totalDrawWeight) return b.totalDrawWeight - a.totalDrawWeight;
      if (b.draws.length !== a.draws.length) return b.draws.length - a.draws.length;
      if (b.maxWaitTiles !== a.maxWaitTiles) return b.maxWaitTiles - a.maxWaitTiles;
      return a.discardTiles[0] - b.discardTiles[0];
    });

    const maxDrawWeight = entries.length > 0 ? entries[0].totalDrawWeight : 0;
    const byKey = new Map();
    entries.forEach(e => byKey.set(e.key, e));

    return {
      slotSize: isRyanshanten ? 2 : 1,
      entries,
      byKey,
      discardKeys: entries.map(e => e.key),
      maxDrawWeight
    };
  }

  // ==================== Unified 3-Layer Tree Nodes ====================
  // Roles: 'draw' (摸) | 'discard' (打) | 'wait' (听)
  // Tenpai:                  L1 wait(1)
  // Iishanten  draw-first:   L1 draw(1) -> L2 discard(1) -> L3 wait(1)
  // Iishanten  discard-first:L1 discard(1) -> L2 draw(1) -> L3 wait(1)
  // Ryanshanten draw-first:  L1 draw(2) -> L2 discard(2) -> L3 wait(1)
  // Ryanshanten discard-first:L1 discard(2) -> L2 draw(2) -> L3 wait(1)

  function createNode(cfg) {
    return {
      role: cfg.role, // 'draw' | 'discard' | 'wait'
      orderMode: cfg.orderMode, // 'draw-first' | 'discard-first'
      depth: cfg.depth, // puzzle shanten: 0 | 1 | 2
      level: cfg.level, // 1 | 2 | 3
      slotSize: cfg.slotSize, // 1 | 2
      parentNode: cfg.parentNode || null,
      parentKey: cfg.parentKey || null,

      // Hand state at this node
      handUnsorted: cfg.handUnsorted.slice(),
      handSorted: cfg.handUnsorted.slice().sort((a, b) => a - b),
      handCounts: E.tilesToCounts(cfg.handUnsorted),
      countsLimit: cfg.countsLimit ? cfg.countsLimit.slice() : E.tilesToCounts(cfg.handUnsorted),
      drawnTiles: cfg.drawnTiles ? cfg.drawnTiles.slice() : [],

      selectedList: [],
      selected: new Set(),
      expandedKey: null,
      pendingDragTile: null, // For slotSize === 2 when user drags 1 single tile onto "+"
      children: new Map(), // itemKey -> child node
      analysis: cfg.analysis || null,
      eval: null, // For 'draw' or 'wait' nodes (and L1 'discard' in discard-first)
      evals: new Map() // For 'discard' nodes per-item grading
    };
  }

  function createRootNode(puzzle) {
    if (!puzzle || state.effectiveMode === 'noten') return null;

    if (state.effectiveMode === 'tenpai') {
      return createNode({
        role: 'wait',
        orderMode: 'draw-first',
        depth: 0,
        level: 1,
        slotSize: 1,
        handUnsorted: puzzle.sortedTiles,
        analysis: puzzle
      });
    }

    const depth = state.effectiveMode === 'iishanten' ? 1 : 2;
    const slotSize = depth === 2 ? 2 : 1;

    if (state.orderMode === 'discard-first') {
      return createNode({
        role: 'discard',
        orderMode: 'discard-first',
        depth,
        level: 1,
        slotSize,
        handUnsorted: puzzle.sortedTiles,
        drawnTiles: [],
        analysis: puzzle
      });
    }

    return createNode({
      role: 'draw',
      orderMode: 'draw-first',
      depth,
      level: 1,
      slotSize,
      handUnsorted: puzzle.sortedTiles,
      analysis: puzzle
    });
  }

  function addItemToNode(node, key) {
    if (node.selected.has(key)) return;
    node.selected.add(key);
    node.selectedList.push(key);
    if (!isItemInvalidForNode(node, key)) {
      node.expandedKey = key;
    }
  }

  function removeItemFromNode(node, key) {
    if (!node.selected.has(key)) return;
    node.selected.delete(key);
    const idx = node.selectedList.indexOf(key);
    if (idx >= 0) node.selectedList.splice(idx, 1);
    if (node.expandedKey === key) {
      node.expandedKey = null;
      {
        for (let i = node.selectedList.length - 1; i >= 0; i--) {
          const cand = node.selectedList[i];
          if (!isItemInvalidForNode(node, cand)) {
            node.expandedKey = cand;
            break;
          }
        }
      }
    }
  }

  function getOrCreateChild(node, itemKey) {
    if (node.children.has(itemKey)) return node.children.get(itemKey);

    const itemTiles = parseItemKey(itemKey);

    if (node.orderMode === 'draw-first') {
      if (node.role === 'draw') {
        // L1 摸 -> L2 打 (14 or 15 tiles)
        const nextHand = node.handSorted.concat(itemTiles);
        const child = createNode({
          role: 'discard',
          orderMode: 'draw-first',
          depth: node.depth,
          level: 2,
          slotSize: node.slotSize,
          parentNode: node,
          parentKey: itemKey,
          handUnsorted: nextHand,
          drawnTiles: itemTiles
        });
        node.children.set(itemKey, child);
        return child;
      }
      if (node.role === 'discard') {
        // L2 打 -> L3 听 (13 tiles)
        const next13 = node.handUnsorted.slice();
        itemTiles.forEach(t => {
          const idx = next13.indexOf(t);
          if (idx >= 0) next13.splice(idx, 1);
        });
        const child = createNode({
          role: 'wait',
          orderMode: 'draw-first',
          depth: 0,
          level: 3,
          slotSize: 1,
          parentNode: node,
          parentKey: itemKey,
          handUnsorted: next13
        });
        node.children.set(itemKey, child);
        return child;
      }
    } else {
      // discard-first: L1 打 -> L2 摸 -> L3 听
      if (node.role === 'discard') {
        // L1 打 -> L2 摸 (12 or 11 tiles remaining, 4-copy limit uses original 13-tile counts)
        const nextRem = node.handSorted.slice();
        itemTiles.forEach(t => {
          const idx = nextRem.indexOf(t);
          if (idx >= 0) nextRem.splice(idx, 1);
        });
        const child = createNode({
          role: 'draw',
          orderMode: 'discard-first',
          depth: node.depth,
          level: 2,
          slotSize: node.slotSize,
          parentNode: node,
          parentKey: itemKey,
          handUnsorted: nextRem,
          countsLimit: node.handCounts // Original 13 tiles count toward 4-copy wall ceiling
        });
        node.children.set(itemKey, child);
        return child;
      }
      if (node.role === 'draw') {
        // L2 摸 -> L3 听 (12+1 or 11+2 = 13 tiles)
        const next13 = node.handSorted.concat(itemTiles);
        const child = createNode({
          role: 'wait',
          orderMode: 'discard-first',
          depth: 0,
          level: 3,
          slotSize: 1,
          parentNode: node,
          parentKey: itemKey,
          handUnsorted: next13
        });
        node.children.set(itemKey, child);
        return child;
      }
    }

    return null;
  }

  function ensureNodeAnalysis(node) {
    if (!node.analysis && node.handSorted.length === 13) {
      node.analysis = E.analyzeHand(node.handSorted, {
        allowChiitoi: state.allowChiitoi,
        allowKokushi: true
      });
    }
    return node.analysis;
  }

  /**
   * Per-tile missing flags for an item in this node (used for "无" red overlay on invalid copies).
   */
  function getItemMissingFlags(node, key) {
    const tiles = parseItemKey(key);
    if (node.role === 'discard') {
      const avail = node.handCounts.slice();
      return tiles.map(t => {
        if (avail[t] > 0) {
          avail[t]--;
          return false;
        }
        return true;
      });
    }
    const used = node.countsLimit.slice();
    return tiles.map(t => {
      if (used[t] < 4) {
        used[t]++;
        return false;
      }
      return true;
    });
  }

  function isItemInvalidForNode(node, key) {
    return getItemMissingFlags(node, key).some(Boolean);
  }

  function canShowCopyButton(node) {
    return Boolean(node && node.parentNode && node.parentNode.selectedList.length > 1);
  }

  function executeCopyFromParentItem(targetNode, sourceParentKey) {
    const parent = targetNode.parentNode;
    if (!parent) return;
    const sourceChild = parent.children.get(sourceParentKey);
    if (sourceChild && sourceChild.selectedList.length > 0) {
      sourceChild.selectedList.forEach(k => addItemToNode(targetNode, k));
    }
    state.copyTargetNode = null;
    renderFlowPanel();
  }

  // ==================== Timer ====================
  function stopTimer() {
    if (state.timerHandle) {
      clearInterval(state.timerHandle);
      state.timerHandle = null;
    }
  }

  function startTimer() {
    stopTimer();
    if (!state.timerEnabled) {
      dom.timerDisplay.hidden = true;
      dom.timerBarWrap.hidden = true;
      return;
    }
    dom.timerDisplay.hidden = false;
    dom.timerBarWrap.hidden = false;
    state.timerStart = performance.now();

    const tick = () => {
      const elapsed = (performance.now() - state.timerStart) / 1000;
      const left = Math.max(0, TIMER_LIMIT - elapsed);
      const ratio = left / TIMER_LIMIT;
      dom.timerDisplay.textContent = left > 0 ? `${left.toFixed(1)}s` : '超时';
      dom.timerBar.style.width = `${(ratio * 100).toFixed(1)}%`;

      dom.timerDisplay.classList.remove('warning', 'expired');
      dom.timerBar.classList.remove('warning', 'expired');
      if (left <= 0) {
        dom.timerDisplay.classList.add('expired');
        dom.timerBar.classList.add('expired');
        stopTimer();
      } else if (left <= 7) {
        dom.timerDisplay.classList.add('warning');
        dom.timerBar.classList.add('warning');
      }
    };
    tick();
    state.timerHandle = setInterval(tick, 100);
  }

  // ==================== Stats & Mistakes ====================
  function updateStatsUI() {
    dom.statTotal.textContent = String(stats.total);
    const pct = stats.total > 0 ? Math.round((stats.perfect / stats.total) * 100) : 0;
    dom.statPerfect.textContent = `${pct}%`;
    dom.statStreak.textContent = String(stats.streak);
    dom.mistakeCount.textContent = String(mistakes.length);
  }

  function recordOutcome(isPerfect, reasonNote) {
    if (state.recordedResult || state.isCustom) return;
    state.recordedResult = true;
    stats.total++;
    if (isPerfect) {
      stats.perfect++;
      stats.streak++;
    } else {
      stats.streak = 0;
      addMistake(state.puzzle.notation, state.effectiveMode, reasonNote);
    }
    saveJSON(STORAGE_STATS, stats);
    updateStatsUI();
  }

  function addMistake(notation, effMode, reason) {
    const existingIdx = mistakes.findIndex(m => m.notation === notation);
    const entry = {
      notation,
      mode: effMode,
      shanten: state.puzzle.shanten,
      reason: reason || '待复习',
      ts: Date.now()
    };
    if (existingIdx >= 0) mistakes.splice(existingIdx, 1);
    mistakes.unshift(entry);
    if (mistakes.length > 50) mistakes.length = 50;
    saveJSON(STORAGE_MISTAKES, mistakes);
    updateStatsUI();
  }

  // ==================== Puzzle Lifecycle ====================
  function createEmptyOrderSession(analysis, orderMode) {
    const prevOrder = state.orderMode;
    state.orderMode = orderMode;
    const root = createRootNode(analysis);
    state.orderMode = prevOrder;
    return {
      rootNode: root,
      submitted: false,
      routeSummaries: [],
      recordedResult: false
    };
  }

  function saveCurrentSession() {
    if (!state.orderSessions) return;
    state.orderSessions[state.orderMode] = {
      rootNode: state.rootNode,
      submitted: state.submitted,
      routeSummaries: state.routeSummaries,
      recordedResult: state.recordedResult
    };
  }

  function loadOrderSession(orderMode) {
    if (!state.orderSessions || !state.orderSessions[orderMode]) return;
    const s = state.orderSessions[orderMode];
    state.rootNode = s.rootNode;
    state.submitted = s.submitted;
    state.routeSummaries = s.routeSummaries;
    state.recordedResult = s.recordedResult;
  }

  function resetPuzzleState(analysis, isCustom = false) {
    state.puzzle = analysis;
    state.discardFirstIndex = buildDiscardFirstIndex(analysis);
    state.isCustom = isCustom;
    state.displayTiles = state.autoSort
      ? analysis.sortedTiles.slice()
      : shuffleCopy(analysis.tiles);

    if (analysis.effectiveShanten === 0) state.effectiveMode = 'tenpai';
    else if (analysis.effectiveShanten === 1) state.effectiveMode = 'iishanten';
    else if (analysis.effectiveShanten === 2) state.effectiveMode = 'ryanshanten';
    else state.effectiveMode = 'noten';

    state.mixedDone = false;
    state.mixedChoice = null;
    state.mixedCorrect = false;

    state.activeModalNode = null;
    state.modalDraftTiles = [];
    state.modalDraftIndices = [];
    state.copyTargetNode = null;
    state.showAllAnalysisRows = false;
    closeModal('pickerModal');

    // Initialize two independent sessions for 摸→打 and 打→摸
    state.orderSessions = {
      'draw-first': createEmptyOrderSession(analysis, 'draw-first'),
      'discard-first': createEmptyOrderSession(analysis, 'discard-first')
    };
    loadOrderSession(state.orderMode);

    renderAll();
    startTimer();
  }

  function switchOrderMode(newOrder) {
    if (state.orderMode === newOrder) return;
    saveCurrentSession();

    state.orderMode = newOrder;
    dom.orderTabs.querySelectorAll('.seg-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.order === newOrder);
    });

    state.copyTargetNode = null;
    state.showAllAnalysisRows = false;
    closeModal('pickerModal');

    if (state.puzzle && (state.effectiveMode === 'iishanten' || state.effectiveMode === 'ryanshanten')) {
      loadOrderSession(newOrder);
      renderAll();
    }
  }

  function loadNewPuzzle() {
    const puzzle = E.generatePuzzle({
      mode: state.mode,
      flavor: state.flavor,
      allowChiitoi: state.allowChiitoi,
      preferMultiWait: state.flavor === 'chinitsu'
    });
    resetPuzzleState(puzzle, false);
  }

  function loadCustomNotation(notationStr) {
    const parsed = E.parseNotation(notationStr);
    if (parsed.error) return parsed.error;
    const analysis = E.analyzeHand(parsed.tiles, { allowChiitoi: state.allowChiitoi, allowKokushi: true });
    analysis.flavor = 'custom';
    analysis.suitFocus = null;
    resetPuzzleState(analysis, true);
    return null;
  }

  // ==================== Rendering ====================
  function renderAll() {
    const p = state.puzzle;
    if (!p) return;

    document.body.classList.toggle('is-result-locked', state.submitted);
    dom.notationText.textContent = p.notation;

    const isMixedStage = state.mode === 'mixed' && !state.isCustom;
    dom.mixedPanel.hidden = !isMixedStage;
    if (isMixedStage) renderMixedPanel();

    const showFlow = (!isMixedStage || state.mixedDone) && state.effectiveMode !== 'noten';
    dom.flowPanel.hidden = !showFlow;

    // Show 摸→打 / 打→摸 switcher only on iishanten / ryanshanten
    dom.orderBar.hidden = !(showFlow && (state.effectiveMode === 'iishanten' || state.effectiveMode === 'ryanshanten'));

    const showAnalysis =
      (isMixedStage && state.mixedDone && state.effectiveMode === 'noten') ||
      state.submitted;
    dom.analysisPanel.hidden = !showAnalysis;

    renderMainHandTray();
    if (showFlow) renderFlowPanel();
    if (showAnalysis) renderAnalysisPanel();
  }

  function selectedHandHighlights(node) {
    const remaining = node && node.expandedKey !== null
      ? parseItemKey(node.expandedKey).slice() : [];
    return tid => {
      const index = remaining.indexOf(tid);
      if (index < 0) return false;
      remaining.splice(index, 1);
      return true;
    };
  }

  function renderMainHandTray() {
    dom.handTray.innerHTML = '';
    const highlights = selectedHandHighlights(state.rootNode && state.rootNode.role === 'discard' ? state.rootNode : null);
    state.displayTiles.forEach(tid => {
      const tileEl = createTileEl(tid, 'tile-lg', highlights(tid) ? 'tile-selection-highlight tile-selection-discard' : '');
      attachDragSource(tileEl, [tid]);
      dom.handTray.appendChild(tileEl);
    });
  }

  function renderMixedPanel() {
    const isChinitsu = state.flavor === 'chinitsu';
    dom.choiceNoten.disabled = state.mixedDone || isChinitsu;

    const actualBucket = Math.min(3, Math.max(0, state.puzzle.effectiveShanten));
    const btns = dom.mixedChoices.querySelectorAll('.choice-card');
    btns.forEach(btn => {
      const val = Number(btn.dataset.shanten);
      btn.classList.remove('is-correct', 'is-wrong');
      if (state.mixedDone) {
        btn.disabled = true;
        if (val === actualBucket) btn.classList.add('is-correct');
        else if (val === state.mixedChoice) btn.classList.add('is-wrong');
      } else {
        btn.disabled = isChinitsu && val === 3;
      }
    });

    if (!state.mixedDone) {
      dom.mixedFeedback.hidden = true;
      return;
    }

    dom.mixedFeedback.hidden = false;
    const lbl = shantenLabel(state.puzzle.shanten);
    if (state.mixedCorrect) {
      dom.mixedFeedback.className = 'feedback-banner fb-success';
      dom.mixedFeedback.innerHTML = `<strong>✓ ${lbl}</strong>`;
    } else {
      dom.mixedFeedback.className = 'feedback-banner fb-error';
      dom.mixedFeedback.innerHTML = `<strong>✕ 实际为 ${lbl}</strong>`;
    }
  }

  // ==================== Expected & Missed Lookup for Any Node ====================
  function getDrawFirstDiscardBranch(discardNode) {
    const parent = discardNode.parentNode;
    if (!parent) return null;
    const parentAn = ensureNodeAnalysis(parent);
    if (discardNode.depth === 1) {
      const branches = parentAn.iishanten ? parentAn.iishanten.branches : [];
      return branches.find(b => String(b.draw) === discardNode.parentKey) || null;
    }
    const branches = parentAn.ryanshantenPairs ? parentAn.ryanshantenPairs.branches : [];
    return branches.find(b => b.key === discardNode.parentKey) || null;
  }

  function getMissedDiscardOptions(discardNode) {
    if (discardNode.orderMode === 'discard-first') {
      // L1 打 in 打→摸→听
      const idx = state.discardFirstIndex;
      if (!idx) return [];
      return idx.entries
        .filter(e => !discardNode.selected.has(e.key))
        .map(e => ({
          key: e.key,
          loss: idx.maxDrawWeight - e.totalDrawWeight,
          isBest: e.totalDrawWeight === idx.maxDrawWeight,
          showLoss: discardNode.slotSize === 1
        }));
    }

    // L2 打 in 摸→打→听
    const branch = getDrawFirstDiscardBranch(discardNode);
    if (!branch) return [];
    const bestMetric = branch.bestWaitTiles;
    return branch.discards
      .filter(opt => {
        const key = discardNode.slotSize === 2 ? opt.key : String(opt.discard);
        return !discardNode.selected.has(key);
      })
      .map(opt => {
        const key = discardNode.slotSize === 2 ? opt.key : String(opt.discard);
        return {
          key,
          loss: bestMetric - opt.totalWaitTiles,
          isBest: opt.totalWaitTiles === bestMetric,
          showLoss: true
        };
      });
  }

  function evaluatePickerLikeNode(node) {
    let expectedKeys = [];
    let validState = true;

    if (node.role === 'wait') {
      const an = ensureNodeAnalysis(node);
      if (!an || an.effectiveShanten !== 0 || !an.tenpai) {
        validState = false;
      } else {
        expectedKeys = an.tenpai.waitIds.map(String);
      }
    } else if (node.role === 'draw') {
      if (node.orderMode === 'draw-first') {
        const an = ensureNodeAnalysis(node);
        if (node.depth === 1) {
          if (!an || an.effectiveShanten !== 1 || !an.iishanten) validState = false;
          else expectedKeys = an.iishanten.drawIds.map(String);
        } else {
          if (!an || an.effectiveShanten !== 2 || !an.ryanshantenPairs) validState = false;
          else expectedKeys = an.ryanshantenPairs.drawKeys;
        }
      } else {
        // L2 摸 in 打→摸→听
        const idx = state.discardFirstIndex;
        const entry = idx ? idx.byKey.get(node.parentKey) : null;
        if (!entry) validState = false;
        else expectedKeys = entry.drawKeys;
      }
    }

    if (!validState) {
      node.eval = { validState: false, expectedKeys: [], hits: [], missed: [], wrong: [] };
      return node.eval;
    }

    const ansSet = new Set(expectedKeys);
    const cmp = compareKeySets(node.selected, ansSet);
    node.eval = { validState: true, expectedKeys, ...cmp };
    return node.eval;
  }

  // ==================== Flow Rows Rendering ====================
  function collectActiveRowChain() {
    const rows = [];
    let cur = state.rootNode;
    while (cur) {
      if (state.submitted && (cur.role === 'draw' || cur.role === 'wait') && !cur.eval) {
        evaluatePickerLikeNode(cur);
      }
      rows.push(cur);

      // Keep an existing activation; otherwise activate the newest usable item.
      if (cur.expandedKey === null) {
        const firstKey = cur.selectedList.slice().reverse().find(key => !isItemInvalidForNode(cur, key));
        if (firstKey !== undefined) cur.expandedKey = firstKey;
        else if (state.submitted && cur.role === 'wait' && cur.eval && cur.eval.missed.length) {
          cur.expandedKey = cur.eval.missed[0];
        }
      }

      if (cur.role === 'wait') break; // '听' previews the completed hand without recursing

      let canExpand = cur.expandedKey !== null &&
        !isItemInvalidForNode(cur, cur.expandedKey) &&
        cur.selected.has(cur.expandedKey);

      if (!canExpand && state.submitted) {
        if (cur.expandedKey !== null) {
          if (cur.role === 'draw') {
            canExpand = Boolean(cur.eval && cur.eval.missed && cur.eval.missed.includes(cur.expandedKey));
          } else if (cur.role === 'discard') {
            const missedOpts = getMissedDiscardOptions(cur);
            canExpand = missedOpts.some(m => m.key === cur.expandedKey);
          }
        }
        // Auto-expand first available tile (user-selected or missed) when submitted so all layers open recursively
        if (!canExpand) {
          let autoKey = null;
          for (let i = 0; i < cur.selectedList.length; i++) {
            if (!isItemInvalidForNode(cur, cur.selectedList[i])) {
              autoKey = cur.selectedList[i];
              break;
            }
          }
          if (autoKey === null) {
            if (cur.role === 'draw' && cur.eval && cur.eval.missed && cur.eval.missed.length > 0) {
              autoKey = cur.eval.missed[0];
            } else if (cur.role === 'discard') {
              const missedOpts = getMissedDiscardOptions(cur);
              if (missedOpts.length > 0) autoKey = missedOpts[0].key;
            }
          }
          if (autoKey !== null) {
            cur.expandedKey = autoKey;
            canExpand = true;
          }
        }
      }

      if (canExpand) {
        cur = getOrCreateChild(cur, cur.expandedKey);
      } else {
        break;
      }
    }
    return rows;
  }

  function renderFlowPanel() {
    dom.flowRows.innerHTML = '';
    const rows = collectActiveRowChain();
    renderMainHandTray();

    if (state.copyTargetNode && !rows.includes(state.copyTargetNode)) {
      state.copyTargetNode = null;
    }

    rows.forEach((node, idx) => {
      if (idx > 0) {
        dom.flowRows.appendChild(renderMidHandSnapshot(node));
      }
      dom.flowRows.appendChild(renderSingleFlowRow(node));
      if (node.role === 'wait' && node.expandedKey !== null) {
        const drawnTiles = parseItemKey(node.expandedKey);
        const handUnsorted = node.handUnsorted.concat(drawnTiles);
        dom.flowRows.appendChild(renderMidHandSnapshot({
          level: node.level + 1,
          handUnsorted,
          handSorted: handUnsorted.slice().sort((a, b) => a - b),
          drawnTiles,
          parentNode: node,
          parentKey: node.expandedKey,
          role: 'result',
          expandedKey: null
        }));
      }
    });

    // Dynamic SVG overlay for cross-layer arrows pointing to actual target slot
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.className.baseVal = 'flow-arrows-svg';
    dom.flowRows.appendChild(svg);
    requestAnimationFrame(drawFlowArrows);

    dom.btnHuSubmit.disabled = state.submitted;
    dom.btnHuSubmit.classList.remove('is-perfect');
    if (state.submitted && state.rootNode) {
      const isPerfect = isTreeOverallPerfect();
      if (isPerfect) dom.btnHuSubmit.classList.add('is-perfect');
    }
  }

  function renderMidHandSnapshot(childNode) {
    const wrap = document.createElement('div');
    wrap.className = 'mid-hand-wrap';

    const collapsed = Boolean(state.midHandCollapsed[childNode.level]);
    const tiles = state.autoSort ? childNode.handSorted.slice() : childNode.handUnsorted.slice();

    // Determine which indices are newly drawn (for golden "摸" badge)
    const acquiredIndices = new Set();
    const incomingRole = childNode.parentNode && childNode.parentNode.role;
    const incomingTiles = (incomingRole === 'draw' || incomingRole === 'wait') && childNode.parentKey !== null
      ? parseItemKey(childNode.parentKey) : (childNode.drawnTiles || []);
    if (incomingTiles.length > 0) {
      if (state.autoSort) {
        const need = {};
        incomingTiles.forEach(t => { need[t] = (need[t] || 0) + 1; });
        for (let i = tiles.length - 1; i >= 0; i--) {
          if (need[tiles[i]] > 0) {
            acquiredIndices.add(i);
            need[tiles[i]]--;
          }
        }
      } else {
        const start = tiles.length - incomingTiles.length;
        for (let i = start; i < tiles.length; i++) acquiredIndices.add(i);
      }
    }

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'mid-hand-toggle';
    toggle.setAttribute('aria-expanded', String(!collapsed));
    toggle.textContent = `${collapsed ? '▸' : '▾'} ${tiles.length}张`;
    toggle.addEventListener('click', () => {
      state.midHandCollapsed[childNode.level] = !collapsed;
      renderFlowPanel();
    });
    wrap.appendChild(toggle);

    const tray = document.createElement('div');
    tray.className = 'mid-hand-tray';
    tray.hidden = collapsed;
    tray.style.setProperty('--hand-count', String(tiles.length));

    const highlights = selectedHandHighlights(childNode.role === 'discard' ? childNode : null);
    const highlightAcquired = childNode.parentNode &&
      (childNode.parentNode.role === 'draw' || childNode.parentNode.role === 'wait');
    tiles.forEach((tid, i) => {
      const isAcq = acquiredIndices.has(i);
      const isDiscard = highlights(tid);
      const highlightClass = isDiscard ? ' tile-selection-highlight tile-selection-discard'
        : highlightAcquired && isAcq ? ` tile-selection-highlight tile-selection-${incomingRole}` : '';
      const tEl = createTileEl(tid, 'tile-sm', `${isAcq ? 'tile-acquired' : ''}${highlightClass}`);
      attachDragSource(tEl, [tid]);
      tray.appendChild(tEl);
    });

    wrap.appendChild(tray);
    return wrap;
  }

  function drawFlowArrows() {
    const svg = dom.flowRows.querySelector('.flow-arrows-svg');
    if (!svg) return;
    svg.innerHTML = '';

    const rowEls = Array.from(dom.flowRows.querySelectorAll(':scope > .flow-row'));
    if (rowEls.length < 2) return;

    const containerRect = dom.flowRows.getBoundingClientRect();
    if (containerRect.width === 0 || containerRect.height === 0) return;

    const ns = 'http://www.w3.org/2000/svg';

    for (let i = 0; i < rowEls.length - 1; i++) {
      const srcRow = rowEls[i];
      const dstRow = rowEls[i + 1];

      const srcEl = srcRow.querySelector('.slot-tile-btn.is-expanded');
      if (!srcEl) continue;

      // Target priority: expanded node in next row -> first tile in next row -> "+" button (if empty)
      const dstEl =
        dstRow.querySelector('.slot-tile-btn.is-expanded') ||
        dstRow.querySelector('.slot-tile-btn') ||
        dstRow.querySelector('.add-slot-btn');
      if (!dstEl) continue;

      const sRect = srcEl.getBoundingClientRect();
      const dRect = dstEl.getBoundingClientRect();

      const x1 = sRect.left + sRect.width / 2 - containerRect.left;
      const y1 = sRect.bottom - containerRect.top + 3;
      const x2 = dRect.left + dRect.width / 2 - containerRect.left;
      const y2 = dRect.top - containerRect.top - 4;

      const color = srcRow.classList.contains('theme-da')
        ? '#ff8787'
        : (srcRow.classList.contains('theme-ting') ? '#68ebb0' : '#ffe294');

      const midY = (y1 + y2) / 2;
      const shaftEndY = y2 - 9;

      const path = document.createElementNS(ns, 'path');
      path.setAttribute('d', `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${shaftEndY}`);
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', color);
      path.setAttribute('stroke-width', '3');
      path.setAttribute('stroke-linecap', 'round');
      path.style.filter = `drop-shadow(0 0 5px ${color}88)`;

      const head = document.createElementNS(ns, 'polygon');
      head.setAttribute('points', `${x2 - 7.5},${y2 - 11} ${x2 + 7.5},${y2 - 11} ${x2},${y2}`);
      head.setAttribute('fill', color);
      head.style.filter = `drop-shadow(0 2px 5px ${color}99)`;

      svg.appendChild(path);
      svg.appendChild(head);
    }
  }

  function renderSingleFlowRow(node) {
    const row = document.createElement('div');
    const themeClass = node.role === 'discard'
      ? 'theme-da'
      : (node.role === 'wait' ? 'theme-ting' : 'theme-mo');
    const isCopySourceRow = Boolean(state.copyTargetNode && state.copyTargetNode.parentNode === node);
    row.className = `flow-row ${themeClass}${isCopySourceRow ? ' is-copy-source' : ''}`;

    const kanji = document.createElement('div');
    if (node.role === 'wait') {
      kanji.className = 'row-kanji kanji-ting';
      kanji.textContent = '听';
    } else if (node.role === 'draw') {
      kanji.className = 'row-kanji kanji-mo';
      kanji.textContent = '摸';
    } else {
      kanji.className = 'row-kanji kanji-da';
      kanji.textContent = '打';
    }
    row.appendChild(kanji);

    const slots = document.createElement('div');
    slots.className = 'row-slots';

    const isLeafRow = node.role === 'wait';
    const isPair = node.slotSize === 2;

    if (state.submitted && (node.role === 'draw' || node.role === 'wait') && !node.eval) {
      evaluatePickerLikeNode(node);
    }
    const ansSet = (node.role === 'draw' || node.role === 'wait') && node.eval && node.eval.validState
      ? new Set(node.eval.expectedKeys)
      : null;

    const keysToShow = node.selectedList.slice();
    const missedDiscardMap = new Map();

    if (state.submitted) {
      if ((node.role === 'draw' || node.role === 'wait') && node.eval && node.eval.missed) {
        node.eval.missed.forEach(mk => {
          if (!keysToShow.includes(mk)) keysToShow.push(mk);
        });
      } else if (node.role === 'discard') {
        const missedDiscards = getMissedDiscardOptions(node);
        missedDiscards.forEach(m => {
          missedDiscardMap.set(m.key, m);
          if (!keysToShow.includes(m.key)) keysToShow.push(m.key);
        });
      }
    }

    keysToShow.forEach(key => {
      const wrap = document.createElement('div');
      wrap.className = 'slot-tile-wrap';

      const missingFlags = node.selected.has(key) ? getItemMissingFlags(node, key) : [];
      const isInvalid = missingFlags.some(Boolean);
      const isCopySelf = isCopySourceRow && state.copyTargetNode.parentKey === key;

      const tileBtn = document.createElement('button');
      tileBtn.type = 'button';
      tileBtn.className = `slot-tile-btn${isPair ? ' is-pair' : ''}${isLeafRow ? ' is-leaf' : ''}${isInvalid ? ' is-invalid' : ''}${isCopySelf ? ' is-copy-self' : ''}`;

      const isExpanded = !isInvalid && node.expandedKey === key;
      if (isExpanded) tileBtn.classList.add('is-expanded');

      // Grading styles after submit
      let pillText = '';
      let pillClass = '';
      if (state.submitted) {
        if ((node.role === 'draw' || node.role === 'wait') && ansSet) {
          const isSel = node.selected.has(key);
          const isAns = ansSet.has(key);
          if (isSel && isAns) {
            tileBtn.classList.add('res-hit');
            pillText = '✓';
            pillClass = 'pill-hit';
          } else if (!isSel && isAns) {
            tileBtn.classList.add('res-missed');
            pillText = '漏';
            pillClass = 'pill-miss';
          } else if (isSel && !isAns) {
            tileBtn.classList.add('res-wrong');
            pillText = '✕';
            pillClass = 'pill-wrong';
          }
        } else if (node.role === 'discard') {
          if (missedDiscardMap.has(key)) {
            const mInfo = missedDiscardMap.get(key);
            tileBtn.classList.add('res-missed');
            pillText = mInfo.isBest ? '漏★' : (mInfo.showLoss ? `漏-${mInfo.loss}` : '漏');
            pillClass = 'pill-miss';
          } else {
            const ev = node.evals.get(key);
            if (ev) {
              if (ev.grade === 'best') {
                tileBtn.classList.add('res-hit');
                pillText = '★';
                pillClass = 'pill-hit';
              } else if (ev.grade === 'sub') {
                tileBtn.classList.add('res-missed');
                pillText = ev.shortLabel.replace(/^△\s*/, '');
                pillClass = 'pill-sub';
              } else if (ev.grade === 'partial') {
                tileBtn.classList.add('res-missed');
                pillText = '◐';
                pillClass = 'pill-partial';
              } else {
                tileBtn.classList.add('res-wrong');
                pillText = '✕';
                pillClass = 'pill-wrong';
              }
            }
          }
        }
      }

      // Render tile(s)
      const tiles = parseItemKey(key);
      if (isPair) {
        const frame = document.createElement('span');
        frame.className = 'pair-frame';
        tiles.forEach((tid, idx) => {
          const isMissingTile = Boolean(missingFlags[idx]);
          const tEl = createTileEl(tid, 'tile-md', isMissingTile ? 'is-tile-missing' : '');
          if (isMissingTile) {
            const mark = document.createElement('span');
            mark.className = 'tile-invalid-mark';
            mark.textContent = '无';
            tEl.appendChild(mark);
          }
          frame.appendChild(tEl);
        });
        tileBtn.appendChild(frame);
      } else {
        const isMissingTile = Boolean(missingFlags[0]);
        const tEl = createTileEl(tiles[0], 'tile-md', isMissingTile ? 'is-tile-missing' : '');
        if (isMissingTile) {
          const mark = document.createElement('span');
          mark.className = 'tile-invalid-mark';
          mark.textContent = '无';
          tEl.appendChild(mark);
        }
        tileBtn.appendChild(tEl);
      }

      if (isCopySourceRow) {
        if (!isCopySelf && !isInvalid) {
          tileBtn.addEventListener('click', () => {
            if (isClickSuppressed()) return;
            executeCopyFromParentItem(state.copyTargetNode, key);
          });
        }
      } else if (!isInvalid) {
        tileBtn.addEventListener('click', () => {
          if (isClickSuppressed()) return;
          state.copyTargetNode = null;
          if (node.expandedKey !== key) {
            node.expandedKey = key;
            renderFlowPanel();
          }
        });
      }

      // Allow dragging this tile/pair from any layer to any "+" slot
      attachDragSource(tileBtn, tiles);

      wrap.appendChild(tileBtn);

      if (!state.submitted && !isCopySourceRow) {
        const rmBtn = document.createElement('button');
        rmBtn.type = 'button';
        rmBtn.className = 'slot-remove-btn';
        rmBtn.textContent = '×';
        rmBtn.setAttribute('aria-label', '删除');
        rmBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          state.copyTargetNode = null;
          removeItemFromNode(node, key);
          renderFlowPanel();
        });
        wrap.appendChild(rmBtn);
      } else if (state.submitted && pillText) {
        const pill = document.createElement('span');
        pill.className = `slot-grade-pill ${pillClass}`;
        pill.textContent = pillText;
        wrap.appendChild(pill);
      }

      slots.appendChild(wrap);
    });

    // Trailing dashed buttons while editing: "+" first, then "复制" after "+"
    if (!state.submitted) {
      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      const hasPending = isPair && node.pendingDragTile !== null;
      addBtn.className = `add-slot-btn${isPair ? ' is-pair' : ''}${hasPending ? ' has-pending-tile' : ''}`;
      addBtn._targetNode = node;
      if (hasPending) {
        addBtn.appendChild(createTileEl(node.pendingDragTile, 'tile-sm'));
        const plusSpan = document.createElement('span');
        plusSpan.textContent = '+';
        addBtn.appendChild(plusSpan);
      } else {
        addBtn.textContent = '+';
      }
      addBtn.setAttribute('aria-label', node.role === 'discard' ? '选择切牌' : '选择牌');
      addBtn.addEventListener('click', () => {
        state.copyTargetNode = null;
        openPickerPopup(node);
      });
      if (hasPending) {
        const pendingWrap = document.createElement('div');
        pendingWrap.className = 'slot-tile-wrap';
        pendingWrap.appendChild(addBtn);
        const rmBtn = document.createElement('button');
        rmBtn.type = 'button';
        rmBtn.className = 'slot-remove-btn';
        rmBtn.textContent = '×';
        rmBtn.setAttribute('aria-label', '删除待组合的牌');
        rmBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          state.copyTargetNode = null;
          node.pendingDragTile = null;
          renderFlowPanel();
        });
        pendingWrap.appendChild(rmBtn);
        slots.appendChild(pendingWrap);
      } else {
        slots.appendChild(addBtn);
      }

      if (canShowCopyButton(node)) {
        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        const isActiveCopy = state.copyTargetNode === node;
        copyBtn.className = `copy-prev-btn${isPair ? ' is-pair' : ''}${isActiveCopy ? ' is-active' : ''}`;
        copyBtn.textContent = '复制';
        copyBtn.addEventListener('click', () => {
          state.copyTargetNode = state.copyTargetNode === node ? null : node;
          renderFlowPanel();
        });
        slots.appendChild(copyBtn);
      }
    }

    row.appendChild(slots);
    return row;
  }

  // ==================== Picker Popup Modal ====================
  function openPickerPopup(node) {
    if (state.submitted) return;
    state.activeModalNode = node;
    if (node.slotSize === 2 && node.pendingDragTile !== null) {
      state.modalDraftTiles = [node.pendingDragTile];
      state.modalDraftIndices = [];
      node.pendingDragTile = null;
      renderFlowPanel();
    } else {
      state.modalDraftTiles = [];
      state.modalDraftIndices = [];
    }
    renderPickerPopupContent(node);
    openModal('pickerModal');
  }

  function renderPairStagingBar(node) {
    const bar = dom.pickerModalPairBar;
    bar.innerHTML = '';
    if (node.slotSize !== 2) {
      bar.hidden = true;
      return;
    }
    bar.hidden = false;

    const staging = document.createElement('div');
    staging.className = 'pair-staging';
    for (let i = 0; i < 2; i++) {
      if (state.modalDraftTiles[i] !== undefined) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'popup-tile-btn';
        btn.appendChild(createTileEl(state.modalDraftTiles[i], 'tile-sm'));
        btn.addEventListener('click', () => {
          state.modalDraftTiles.splice(i, 1);
          state.modalDraftIndices.splice(i, 1);
          renderPickerPopupContent(node);
        });
        staging.appendChild(btn);
      } else {
        const empty = document.createElement('span');
        empty.className = 'pair-empty-cell';
        staging.appendChild(empty);
      }
    }
    bar.appendChild(staging);

    const list = document.createElement('div');
    list.className = 'pair-picked-list';
    node.selectedList.forEach(key => {
      const chip = document.createElement('div');
      chip.className = 'pair-chip-wrap';
      parseItemKey(key).forEach(tid => {
        chip.appendChild(createTileEl(tid, 'tile-xs'));
      });
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'pair-chip-del';
      del.textContent = '×';
      del.addEventListener('click', () => {
        removeItemFromNode(node, key);
        renderPickerPopupContent(node);
        renderFlowPanel();
      });
      chip.appendChild(del);
      list.appendChild(chip);
    });
    bar.appendChild(list);
  }

  function renderPickerPopupContent(node) {
    const kanjiEl = dom.pickerModalKanji;
    const modalCard = dom.pickerModal.querySelector('.modal-picker');
    modalCard.classList.remove('theme-mo', 'theme-da', 'theme-ting');
    modalCard.classList.add(
      node.role === 'discard' ? 'theme-da' : (node.role === 'wait' ? 'theme-ting' : 'theme-mo')
    );

    renderPairStagingBar(node);
    dom.pickerModalBody.innerHTML = '';
    dom.pickerModalHandRef.innerHTML = '';

    if (node.role === 'draw' || node.role === 'wait') {
      if (node.role === 'wait') {
        kanjiEl.textContent = '听';
        kanjiEl.style.color = 'var(--emerald)';
      } else {
        kanjiEl.textContent = '摸';
        kanjiEl.style.color = 'var(--gold)';
      }

      // Show current hand reference (13 tiles, or 12/11 tiles after discard in 打→摸)
      dom.pickerModalHandRef.hidden = false;
      const refTiles = node.level === 1 && !state.autoSort
        ? state.displayTiles
        : node.handSorted;
      refTiles.forEach(tid => {
        dom.pickerModalHandRef.appendChild(createTileEl(tid, 'tile-xs'));
      });

      const tempCounts = node.countsLimit.slice();
      state.modalDraftTiles.forEach(t => tempCounts[t]++);

      SUIT_ROWS.forEach(suit => {
        const sRow = document.createElement('div');
        sRow.className = 'popup-suit-row';

        for (let i = 0; i < suit.len; i++) {
          const tid = suit.start + i;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'popup-tile-btn';

          const rem = Math.max(0, 4 - tempCounts[tid]);

          if (node.slotSize === 1) {
            const key = String(tid);
            const isPicked = node.selected.has(key);
            if (isPicked) btn.classList.add('is-picked');
            if (rem === 0 && !isPicked) btn.classList.add('is-depleted');

            btn.addEventListener('click', () => {
              if (node.selected.has(key)) removeItemFromNode(node, key);
              else addItemToNode(node, key);
              renderPickerPopupContent(node);
              renderFlowPanel();
            });
          } else {
            const isDrafted = state.modalDraftTiles.includes(tid);
            if (isDrafted) btn.classList.add('is-picked');
            if (rem === 0) {
              btn.classList.add('is-depleted');
              btn.disabled = true;
            }
            btn.addEventListener('click', () => {
              if (rem === 0) return;
              state.modalDraftTiles.push(tid);
              if (state.modalDraftTiles.length === 2) {
                const pairKey = makeItemKey(state.modalDraftTiles);
                addItemToNode(node, pairKey);
                state.modalDraftTiles = [];
                renderFlowPanel();
              }
              renderPickerPopupContent(node);
            });
          }

          const tileEl = createTileEl(tid, 'tile-md');
          const dot = document.createElement('span');
          dot.className = 'tile-rem-dot';
          dot.textContent = String(rem);
          tileEl.appendChild(dot);
          btn.appendChild(tileEl);

          sRow.appendChild(btn);
        }
        dom.pickerModalBody.appendChild(sRow);
      });
    } else {
      // role === 'discard': 13-tile (打→摸 L1), 14-tile (摸→打 一向听), or 15-tile (摸→打 两向听)
      kanjiEl.textContent = '打';
      kanjiEl.style.color = 'var(--coral-bright)';
      dom.pickerModalHandRef.hidden = true;

      let tilesHand;
      const acquiredIndices = new Set();
      if (state.autoSort) {
        tilesHand = node.handSorted.slice();
        if (node.drawnTiles.length > 0) {
          const needMark = {};
          node.drawnTiles.forEach(t => { needMark[t] = (needMark[t] || 0) + 1; });
          for (let i = tilesHand.length - 1; i >= 0; i--) {
            const t = tilesHand[i];
            if (needMark[t] > 0) {
              acquiredIndices.add(i);
              needMark[t]--;
            }
          }
        }
      } else {
        tilesHand = node.level === 1 ? state.displayTiles.slice() : node.handUnsorted.slice();
        if (node.drawnTiles.length > 0) {
          const baseLen = tilesHand.length - node.drawnTiles.length;
          for (let i = baseLen; i < tilesHand.length; i++) acquiredIndices.add(i);
        }
      }

      const hRow = document.createElement('div');
      hRow.className = 'popup-hand-row';
      hRow.style.setProperty('--hand-count', String(tilesHand.length));
      const markedPickedOnce = new Set();
      const tailStart = tilesHand.length - node.drawnTiles.length;

      tilesHand.forEach((tid, idx) => {
        const isAcquired = acquiredIndices.has(idx);
        const tailClass = !state.autoSort && node.drawnTiles.length > 0 && idx === tailStart ? ' tile-acquired-tail' : '';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'popup-tile-btn';

        if (node.slotSize === 1) {
          const key = String(tid);
          const isPicked = node.selected.has(key);
          if (isPicked && !markedPickedOnce.has(key)) {
            const hasAnotherCopyLater = tilesHand.indexOf(tid, idx + 1) !== -1;
            if (!isAcquired || !hasAnotherCopyLater) {
              btn.classList.add('is-picked');
              markedPickedOnce.add(key);
            }
          }
          btn.addEventListener('click', () => {
            if (node.selected.has(key)) removeItemFromNode(node, key);
            else addItemToNode(node, key);
            renderPickerPopupContent(node);
            renderFlowPanel();
          });
        } else {
          const draftPos = state.modalDraftIndices.indexOf(idx);
          if (draftPos >= 0) btn.classList.add('is-picked');

          btn.addEventListener('click', () => {
            const pos = state.modalDraftIndices.indexOf(idx);
            if (pos >= 0) {
              state.modalDraftIndices.splice(pos, 1);
              state.modalDraftTiles.splice(pos, 1);
            } else {
              state.modalDraftIndices.push(idx);
              state.modalDraftTiles.push(tid);
              if (state.modalDraftTiles.length === 2) {
                const pairKey = makeItemKey(state.modalDraftTiles);
                addItemToNode(node, pairKey);
                state.modalDraftIndices = [];
                state.modalDraftTiles = [];
                renderFlowPanel();
              }
            }
            renderPickerPopupContent(node);
          });
        }

        const tileEl = createTileEl(tid, 'tile-md', isAcquired ? `tile-acquired${tailClass}` : '');
        btn.appendChild(tileEl);
        hRow.appendChild(btn);
      });

      dom.pickerModalBody.appendChild(hRow);
    }
  }

  // ==================== Evaluation Engine ====================
  function evaluateTreeFromRoot(root, summaries) {
    if (!root) return;

    if (root.role === 'wait') {
      evaluatePickerLikeNode(root);
      return;
    }

    if (root.orderMode === 'draw-first') {
      evaluatePickerLikeNode(root);
      const an = ensureNodeAnalysis(root);
      const branches = root.depth === 1
        ? (an.iishanten ? an.iishanten.branches : [])
        : (an.ryanshantenPairs ? an.ryanshantenPairs.branches : []);

      root.selectedList.forEach(drawKey => {
        const discNode = root.children.get(drawKey);
        if (!discNode) return;
        discNode.evals.clear();

        const branch = root.depth === 1
          ? branches.find(b => String(b.draw) === drawKey)
          : branches.find(b => b.key === drawKey);

        discNode.selectedList.forEach(discKey => {
          if (isItemInvalidForNode(discNode, discKey)) {
            const ev = { grade: 'miss', shortLabel: '✕ 无' };
            discNode.evals.set(discKey, ev);
            summaries.push(ev);
            return;
          }
          const waitNode = discNode.children.get(discKey) || null;
          if (waitNode) evaluatePickerLikeNode(waitNode);

          const ev = gradeDrawFirstDiscard(discNode.slotSize, discKey, branch, waitNode);
          discNode.evals.set(discKey, ev);
          summaries.push(ev);
        });
      });
    } else {
      // discard-first: L1 打 -> L2 摸 -> L3 听
      const idx = state.discardFirstIndex;
      root.evals.clear();
      const expectedKeys = idx ? idx.discardKeys : [];
      const ansSet = new Set(expectedKeys);
      root.eval = { validState: true, expectedKeys, ...compareKeySets(root.selected, ansSet) };

      root.selectedList.forEach(discKey => {
        if (isItemInvalidForNode(root, discKey)) {
          const ev = { grade: 'miss', shortLabel: '✕ 无' };
          root.evals.set(discKey, ev);
          summaries.push(ev);
          return;
        }

        const entry = idx ? idx.byKey.get(discKey) : null;
        const drawNode = root.children.get(discKey) || null;
        let childPerfect = true;

        if (drawNode) {
          evaluatePickerLikeNode(drawNode);
          if (drawNode.selected.size > 0 && (!drawNode.eval.validState || drawNode.eval.missed.length > 0 || drawNode.eval.wrong.length > 0)) {
            childPerfect = false;
          }
          drawNode.selectedList.forEach(drawKey => {
            const waitNode = drawNode.children.get(drawKey);
            if (waitNode) {
              evaluatePickerLikeNode(waitNode);
              if (waitNode.selected.size > 0 && (!waitNode.eval.validState || waitNode.eval.missed.length > 0 || waitNode.eval.wrong.length > 0)) {
                childPerfect = false;
              }
            }
          });
        }

        let ev;
        if (!entry) {
          ev = { grade: 'miss', shortLabel: '✕ 无效' };
        } else if (!childPerfect) {
          ev = { grade: 'partial', shortLabel: '◐' };
        } else if (entry.totalDrawWeight === idx.maxDrawWeight) {
          ev = { grade: 'best', shortLabel: '★' };
        } else {
          const loss = idx.maxDrawWeight - entry.totalDrawWeight;
          ev = { grade: 'sub', shortLabel: root.slotSize === 1 ? `△ -${loss}枚` : '△ 次优' };
        }
        root.evals.set(discKey, ev);
        summaries.push(ev);
      });
    }
  }

  function gradeDrawFirstDiscard(slotSize, discKey, branch, waitNode) {
    if (!branch) return { grade: 'miss', shortLabel: '✕ 无效' };

    const opt = slotSize === 2
      ? branch.discards.find(d => d.key === discKey)
      : branch.discards.find(d => String(d.discard) === discKey);

    if (!opt) return { grade: 'miss', shortLabel: '✕ 未听' };

    const isBest = opt.totalWaitTiles === branch.bestWaitTiles;
    const loss = branch.bestWaitTiles - opt.totalWaitTiles;

    const hasWaits = waitNode && waitNode.selected.size > 0;
    const waitsExact = hasWaits && waitNode.eval && waitNode.eval.validState &&
      waitNode.eval.missed.length === 0 && waitNode.eval.wrong.length === 0;

    if (hasWaits && !waitsExact) return { grade: 'partial', shortLabel: '◐' };
    if (isBest) return { grade: 'best', shortLabel: '★' };
    return { grade: 'sub', shortLabel: `△ -${loss}枚` };
  }

  function isTreeOverallPerfect() {
    if (!state.rootNode || !state.rootNode.eval) return false;
    const mixedOk = state.mode !== 'mixed' || state.isCustom || state.mixedCorrect;
    if (!mixedOk) return false;

    if (state.rootNode.orderMode === 'discard-first') {
      // In 打→摸, selecting at least the best discard(s) with no wrong discards and all sub-steps optimal/accurate
      const hasAnySelected = state.rootNode.selected.size > 0;
      const allBest = hasAnySelected && state.routeSummaries.every(s => s.grade === 'best');
      const idx = state.discardFirstIndex;
      const bestKeys = idx ? idx.entries.filter(e => e.totalDrawWeight === idx.maxDrawWeight).map(e => e.key) : [];
      const coveredBest = bestKeys.every(k => state.rootNode.selected.has(k));
      return allBest && coveredBest;
    }

    const rootEv = state.rootNode.eval;
    const rootOk = rootEv.validState && rootEv.missed.length === 0 && rootEv.wrong.length === 0;
    const subOk = state.routeSummaries.every(s => s.grade === 'best');
    return rootOk && subOk;
  }

  function submitMixedChoice(choiceBucket) {
    if (state.mixedDone) return;
    state.mixedDone = true;
    state.mixedChoice = choiceBucket;
    const actualBucket = Math.min(3, Math.max(0, state.puzzle.effectiveShanten));
    state.mixedCorrect = choiceBucket === actualBucket;

    if (state.effectiveMode === 'noten') {
      stopTimer();
      recordOutcome(state.mixedCorrect, `误判${shantenLabel(state.puzzle.shanten)}`);
    }
    renderAll();
  }

  function submitAll() {
    if (state.submitted || !state.rootNode) return;
    state.submitted = true;
    state.copyTargetNode = null;
    state.routeSummaries = [];
    closeModal('pickerModal');
    stopTimer();

    evaluateTreeFromRoot(state.rootNode, state.routeSummaries);

    const overallPerfect = isTreeOverallPerfect();
    let reason = '待复习';
    if (state.mode === 'mixed' && !state.isCustom && !state.mixedCorrect) {
      reason = `实为${shantenLabel(state.puzzle.shanten)}`;
    } else if (state.rootNode.eval && state.rootNode.eval.missed.length) {
      reason = `漏 ${state.rootNode.eval.missed.length} 项`;
    } else if (state.routeSummaries.some(s => s.grade === 'sub')) {
      reason = '切牌次优';
    } else if (!overallPerfect) {
      reason = '存在漏选或失误';
    }

    recordOutcome(overallPerfect, reason);
    saveCurrentSession();
    renderAll();
  }

  // ==================== Analysis Table Panel ====================
  function renderAnalysisPanel() {
    const p = state.puzzle;
    const body = dom.analysisBody;
    body.innerHTML = '';

    if (state.effectiveMode === 'noten') {
      dom.analysisTitle.textContent = shantenLabel(p.shanten);
      body.innerHTML = `
        <div class="summary-strip">
          <div class="summary-metric"><small>一般型</small><strong>${p.shantenDetail.standard}向听</strong></div>
          <div class="summary-metric"><small>七对子</small><strong>${p.shantenDetail.chiitoi >= 90 ? '关' : p.shantenDetail.chiitoi + '向听'}</strong></div>
          <div class="summary-metric"><small>国士无双</small><strong>${p.shantenDetail.kokushi}向听</strong></div>
        </div>
      `;
      return;
    }

    if (state.effectiveMode === 'tenpai') {
      const tp = p.tenpai;
      dom.analysisTitle.textContent = `听 ${tp.waitTypes} 种 ${tp.totalWaitTiles} 枚（${shantenModesNote(p.shantenDetail)}）`;

      const list = document.createElement('div');
      list.className = 'decomp-list';

      tp.waits.forEach(w => {
        const row = document.createElement('div');
        row.className = 'decomp-row';

        const head = document.createElement('div');
        head.className = 'decomp-wait-head';
        head.appendChild(createTileEl(w.tile, 'tile-sm', 'tile-win-highlight'));
        const info = document.createElement('div');
        const formTags = w.forms.map(f => `<span class="form-tag ${f === '两面' ? 'tag-good' : 'tag-gold'}">${f}</span>`).join(' ');
        info.innerHTML = `<div><strong>${E.TILE_META[w.tile].short}</strong> <small style="color:var(--text-muted)">${w.remaining}枚</small></div><div style="margin-top:3px">${formTags}</div>`;
        head.appendChild(info);
        row.appendChild(head);

        if (w.decomp && w.decomp.groups) {
          const groupsWrap = document.createElement('div');
          groupsWrap.className = 'decomp-groups';
          w.decomp.groups.forEach(g => {
            const gEl = document.createElement('div');
            gEl.className = `decomp-group${g.hasWin ? ' has-win' : ''}`;
            let highlightedWin = false;
            g.tiles.forEach(tid => {
              const isHighlight = g.hasWin && tid === w.tile && !highlightedWin;
              if (isHighlight) highlightedWin = true;
              gEl.appendChild(createTileEl(tid, 'tile-xs', isHighlight ? 'tile-win-highlight' : ''));
            });
            groupsWrap.appendChild(gEl);
          });
          row.appendChild(groupsWrap);
        }

        list.appendChild(row);
      });

      body.appendChild(list);
      return;
    }

    // Discard-First Analysis Table (for both Iishanten & Ryanshanten when 打→摸 is active)
    if (state.orderMode === 'discard-first' && state.discardFirstIndex) {
      const idx = state.discardFirstIndex;
      const isPair = idx.slotSize === 2;
      dom.analysisTitle.textContent = isPair
        ? `两向听 ${idx.entries.length} 组可行双切（按打→摸排序）`
        : `一向听 ${idx.entries.length} 种可行先切（最宽 ${idx.maxDrawWeight} 枚进张）`;

      const limit = state.showAllAnalysisRows ? idx.entries.length : Math.min(25, idx.entries.length);
      const visible = idx.entries.slice(0, limit);

      const wrap = document.createElement('div');
      wrap.className = 'branch-table-wrap';
      const table = document.createElement('table');
      table.className = 'branch-table';
      table.innerHTML = `<thead><tr><th>${isPair ? '打（双牌）' : '打'}</th><th>${isPair ? '可摸双牌数' : '进张枚数'}</th><th>摸 → 听</th></tr></thead>`;
      const tbody = document.createElement('tbody');

      visible.forEach(e => {
        const tr = document.createElement('tr');
        const isTop = e.totalDrawWeight === idx.maxDrawWeight;
        if (isTop) tr.classList.add('is-top-draw');

        const td1 = document.createElement('td');
        const c1 = document.createElement('div');
        c1.className = 'inline-tiles';
        e.discardTiles.forEach(t => c1.appendChild(createTileEl(t, 'tile-xs')));
        if (isTop) c1.insertAdjacentHTML('beforeend', ' <span class="form-tag tag-gold">★</span>');
        td1.appendChild(c1);

        const td2 = document.createElement('td');
        td2.innerHTML = isPair
          ? `<span class="form-tag ${isTop ? 'tag-good' : 'tag-gold'}">${e.draws.length}组</span>`
          : `<span class="form-tag ${isTop ? 'tag-good' : 'tag-gold'}">${e.totalDrawWeight}枚 (${e.draws.length}种)</span>`;

        const td3 = document.createElement('td');
        const altBox = document.createElement('div');
        altBox.className = 'alt-discards';
        const showDraws = e.draws.slice(0, isPair ? 8 : 12);
        showDraws.forEach(d => {
          const span = document.createElement('span');
          span.className = 'alt-chip';
          const dLabel = isPair ? pairText(d.drawTiles) : E.TILE_META[d.drawTiles[0]].short;
          span.textContent = `摸${dLabel}→听${tileListText(d.waitIds)}(${d.totalWaitTiles}枚)`;
          altBox.appendChild(span);
        });
        if (e.draws.length > showDraws.length) {
          const more = document.createElement('span');
          more.className = 'alt-chip';
          more.textContent = `等${e.draws.length}项`;
          altBox.appendChild(more);
        }
        td3.appendChild(altBox);

        tr.append(td1, td2, td3);
        tbody.appendChild(tr);
      });

      table.appendChild(tbody);
      wrap.appendChild(table);
      body.appendChild(wrap);

      if (idx.entries.length > limit) {
        const moreBtn = document.createElement('button');
        moreBtn.type = 'button';
        moreBtn.className = 'ghost-btn btn-sm';
        moreBtn.style.alignSelf = 'center';
        moreBtn.textContent = `展开全部 ${idx.entries.length} 组`;
        moreBtn.addEventListener('click', () => {
          state.showAllAnalysisRows = true;
          renderAnalysisPanel();
        });
        body.appendChild(moreBtn);
      }
      return;
    }

    // Draw-First Analysis Tables
    if (state.effectiveMode === 'iishanten') {
      const ii = p.iishanten;
      const maxBranchWait = Math.max(...ii.branches.map(b => b.bestWaitTiles));
      dom.analysisTitle.textContent = `一向听 ${ii.drawIds.length} 种进张（${ii.totalDrawTiles} 枚）`;

      const wrap = document.createElement('div');
      wrap.className = 'branch-table-wrap';
      const table = document.createElement('table');
      table.className = 'branch-table';
      table.innerHTML = `<thead><tr><th>摸</th><th>★ 打</th><th>听</th><th>其他</th></tr></thead>`;
      const tbody = document.createElement('tbody');

      ii.branches.forEach(b => {
        const tr = document.createElement('tr');
        if (b.bestWaitTiles === maxBranchWait) tr.classList.add('is-top-draw');

        const td1 = document.createElement('td');
        const c1 = document.createElement('div');
        c1.className = 'inline-tiles';
        c1.appendChild(createTileEl(b.draw, 'tile-xs'));
        c1.insertAdjacentHTML('beforeend', `<small style="color:var(--text-muted)">${b.remaining}枚</small>`);
        td1.appendChild(c1);

        const td2 = document.createElement('td');
        const c2 = document.createElement('div');
        c2.className = 'inline-tiles';
        b.bestDiscards.forEach(opt => c2.appendChild(createTileEl(opt.discard, 'tile-xs')));
        td2.appendChild(c2);

        const td3 = document.createElement('td');
        const bestOpt = b.discards[0];
        const c3 = document.createElement('div');
        c3.className = 'inline-tiles';
        bestOpt.waitIds.forEach(wid => c3.appendChild(createTileEl(wid, 'tile-xs')));
        c3.insertAdjacentHTML('beforeend', ` <span class="form-tag ${bestOpt.isGoodShape ? 'tag-good' : 'tag-gold'}">${bestOpt.totalWaitTiles}枚</span>`);
        td3.appendChild(c3);

        const td4 = document.createElement('td');
        const others = b.discards.slice(1);
        if (others.length === 0) {
          td4.innerHTML = '<span style="color:var(--text-muted)">—</span>';
        } else {
          const altBox = document.createElement('div');
          altBox.className = 'alt-discards';
          others.forEach(o => {
            const diff = b.bestWaitTiles - o.totalWaitTiles;
            const span = document.createElement('span');
            span.className = 'alt-chip';
            span.textContent = `打${E.TILE_META[o.discard].short}→${tileListText(o.waitIds)}(${o.totalWaitTiles}枚${diff ? `,-${diff}` : ''})`;
            altBox.appendChild(span);
          });
          td4.appendChild(altBox);
        }

        tr.append(td1, td2, td3, td4);
        tbody.appendChild(tr);
      });

      table.appendChild(tbody);
      wrap.appendChild(table);
      body.appendChild(wrap);
      return;
    }

    if (state.effectiveMode === 'ryanshanten') {
      const rp = p.ryanshantenPairs;
      dom.analysisTitle.textContent = `两向听 ${rp.branches.length} 组双摸入听（峰值听 ${rp.maxBestWaitTiles} 枚）`;

      const sortedBranches = rp.branches.slice().sort((a, b) => {
        if (b.bestWaitTiles !== a.bestWaitTiles) return b.bestWaitTiles - a.bestWaitTiles;
        if (b.combWeight !== a.combWeight) return b.combWeight - a.combWeight;
        if (a.drawPair[0] !== b.drawPair[0]) return a.drawPair[0] - b.drawPair[0];
        return a.drawPair[1] - b.drawPair[1];
      });

      const limit = state.showAllAnalysisRows ? sortedBranches.length : Math.min(30, sortedBranches.length);
      const visibleBranches = sortedBranches.slice(0, limit);

      const wrap = document.createElement('div');
      wrap.className = 'branch-table-wrap';
      const table = document.createElement('table');
      table.className = 'branch-table';
      table.innerHTML = `<thead><tr><th>摸（双牌）</th><th>★ 打（双牌）</th><th>听</th><th>其他</th></tr></thead>`;
      const tbody = document.createElement('tbody');

      visibleBranches.forEach(b => {
        const tr = document.createElement('tr');
        if (b.bestWaitTiles === rp.maxBestWaitTiles) tr.classList.add('is-top-draw');

        const td1 = document.createElement('td');
        const c1 = document.createElement('div');
        c1.className = 'inline-tiles';
        b.drawPair.forEach(t => c1.appendChild(createTileEl(t, 'tile-xs')));
        td1.appendChild(c1);

        const td2 = document.createElement('td');
        const c2 = document.createElement('div');
        c2.className = 'inline-tiles';
        b.bestDiscardPair.forEach(t => c2.appendChild(createTileEl(t, 'tile-xs')));
        if (b.bestDiscards.length > 1) {
          c2.insertAdjacentHTML('beforeend', ` <small style="color:var(--text-muted)">等${b.bestDiscards.length}组</small>`);
        }
        td2.appendChild(c2);

        const td3 = document.createElement('td');
        const bestOpt = b.discards[0];
        const c3 = document.createElement('div');
        c3.className = 'inline-tiles';
        bestOpt.waitIds.forEach(wid => c3.appendChild(createTileEl(wid, 'tile-xs')));
        c3.insertAdjacentHTML('beforeend', ` <span class="form-tag ${bestOpt.isGoodShape ? 'tag-good' : 'tag-gold'}">${bestOpt.totalWaitTiles}枚</span>`);
        td3.appendChild(c3);

        const td4 = document.createElement('td');
        const others = b.discards.slice(1, 5);
        if (others.length === 0) {
          td4.innerHTML = '<span style="color:var(--text-muted)">—</span>';
        } else {
          const altBox = document.createElement('div');
          altBox.className = 'alt-discards';
          others.forEach(o => {
            const diff = b.bestWaitTiles - o.totalWaitTiles;
            const span = document.createElement('span');
            span.className = 'alt-chip';
            span.textContent = `打${pairText(o.discardPair)}→${tileListText(o.waitIds)}(${o.totalWaitTiles}枚${diff ? `,-${diff}` : ''})`;
            altBox.appendChild(span);
          });
          if (b.discards.length > 5) {
            const more = document.createElement('span');
            more.className = 'alt-chip';
            more.textContent = `共${b.discards.length}组`;
            altBox.appendChild(more);
          }
          td4.appendChild(altBox);
        }

        tr.append(td1, td2, td3, td4);
        tbody.appendChild(tr);
      });

      table.appendChild(tbody);
      wrap.appendChild(table);
      body.appendChild(wrap);

      if (sortedBranches.length > limit) {
        const moreBtn = document.createElement('button');
        moreBtn.type = 'button';
        moreBtn.className = 'ghost-btn btn-sm';
        moreBtn.style.alignSelf = 'center';
        moreBtn.textContent = `展开全部 ${sortedBranches.length} 组`;
        moreBtn.addEventListener('click', () => {
          state.showAllAnalysisRows = true;
          renderAnalysisPanel();
        });
        body.appendChild(moreBtn);
      }
    }
  }

  function revealDirectAnswer() {
    stopTimer();
    state.copyTargetNode = null;
    closeModal('pickerModal');
    if (state.mode === 'mixed' && !state.isCustom && !state.mixedDone) {
      state.mixedDone = true;
      state.mixedChoice = null;
      state.mixedCorrect = false;
    }
    state.recordedResult = true;
    if (state.rootNode && !state.submitted) {
      state.submitted = true;
      state.routeSummaries = [];
      evaluateTreeFromRoot(state.rootNode, state.routeSummaries);
    }
    saveCurrentSession();
    renderAll();
    dom.analysisPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ==================== Modals ====================
  function openModal(id) { $(id).hidden = false; }
  function closeModal(id) { $(id).hidden = true; }

  function renderMistakesModal() {
    dom.mistakesList.innerHTML = '';
    if (mistakes.length === 0) {
      dom.mistakesList.innerHTML = '<div style="text-align:center;color:var(--text-muted);padding:20px 0;">空</div>';
      return;
    }
    mistakes.forEach((m, idx) => {
      const row = document.createElement('div');
      row.className = 'mistake-row';
      row.innerHTML = `
        <div class="mistake-info">
          <code>${m.notation}</code>
          <small>${shantenLabel(m.shanten)} ${m.reason}</small>
        </div>
      `;
      const actions = document.createElement('div');
      actions.style.display = 'flex';
      actions.style.gap = '6px';

      const btnRetry = document.createElement('button');
      btnRetry.type = 'button';
      btnRetry.className = 'primary-btn btn-xs';
      btnRetry.textContent = '重练';
      btnRetry.addEventListener('click', () => {
        closeModal('mistakesModal');
        loadCustomNotation(m.notation);
      });

      const btnDel = document.createElement('button');
      btnDel.type = 'button';
      btnDel.className = 'ghost-btn btn-xs';
      btnDel.textContent = '×';
      btnDel.addEventListener('click', () => {
        mistakes.splice(idx, 1);
        saveJSON(STORAGE_MISTAKES, mistakes);
        updateStatsUI();
        renderMistakesModal();
      });

      actions.append(btnRetry, btnDel);
      row.appendChild(actions);
      dom.mistakesList.appendChild(row);
    });
  }

  // ==================== Event Bindings ====================
  function bindEvents() {
    dom.modeTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      state.mode = btn.dataset.mode;
      dom.modeTabs.querySelectorAll('.seg-btn').forEach(b => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      loadNewPuzzle();
    });

    dom.flavorTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      state.flavor = btn.dataset.flavor;
      dom.flavorTabs.querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', b === btn));
      loadNewPuzzle();
    });

    dom.orderTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      switchOrderMode(btn.dataset.order);
    });

    dom.optSort.addEventListener('change', () => {
      state.autoSort = dom.optSort.checked;
      if (state.puzzle) {
        state.displayTiles = state.autoSort
          ? state.puzzle.sortedTiles.slice()
          : shuffleCopy(state.puzzle.tiles);
        renderMainHandTray();
      }
    });

    dom.optTimer.addEventListener('change', () => {
      state.timerEnabled = dom.optTimer.checked;
      startTimer();
    });

    $('btnNextPuzzle').addEventListener('click', loadNewPuzzle);
    $('btnNextFromAnalysis').addEventListener('click', loadNewPuzzle);
    $('btnRevealDirect').addEventListener('click', revealDirectAnswer);

    $('btnCopyNotation').addEventListener('click', async () => {
      if (!state.puzzle) return;
      const text = state.puzzle.notation;
      try {
        await navigator.clipboard.writeText(text);
        const copyButton = $('btnCopyNotation');
        copyButton.style.minWidth = `${copyButton.getBoundingClientRect().width}px`;
        dom.notationText.textContent = '已复制';
        setTimeout(() => {
          if (state.puzzle) dom.notationText.textContent = state.puzzle.notation;
          copyButton.style.minWidth = '';
        }, 900);
      } catch (_) {
        window.prompt('牌谱：', text);
      }
    });

    dom.mixedChoices.addEventListener('click', (e) => {
      const btn = e.target.closest('.choice-card');
      if (!btn || btn.disabled) return;
      submitMixedChoice(Number(btn.dataset.shanten));
    });

    dom.btnHuSubmit.addEventListener('click', submitAll);

    $('btnCustomHand').addEventListener('click', () => {
      state.copyTargetNode = null;
      dom.customError.hidden = true;
      dom.customInput.value = state.puzzle ? state.puzzle.notation : '';
      openModal('customModal');
      setTimeout(() => dom.customInput.select(), 40);
    });

    $('btnLoadCustom').addEventListener('click', () => {
      const err = loadCustomNotation(dom.customInput.value);
      if (err) {
        dom.customError.textContent = err;
        dom.customError.hidden = false;
      } else {
        closeModal('customModal');
      }
    });

    dom.customInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') $('btnLoadCustom').click();
    });

    dom.customModal.addEventListener('click', (e) => {
      const exBtn = e.target.closest('[data-example]');
      if (exBtn) {
        dom.customInput.value = exBtn.dataset.example;
        dom.customError.hidden = true;
      }
    });

    $('btnMistakes').addEventListener('click', () => {
      state.copyTargetNode = null;
      renderMistakesModal();
      openModal('mistakesModal');
    });

    $('btnClearMistakes').addEventListener('click', () => {
      mistakes = [];
      saveJSON(STORAGE_MISTAKES, mistakes);
      updateStatsUI();
      renderMistakesModal();
    });

    document.querySelectorAll('[data-close-modal]').forEach(btn => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });

    [dom.pickerModal, dom.customModal, dom.mistakesModal].forEach(modal => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.hidden = true;
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        dom.pickerModal.hidden = true;
        dom.customModal.hidden = true;
        dom.mistakesModal.hidden = true;
        if (state.copyTargetNode) {
          state.copyTargetNode = null;
          renderFlowPanel();
        }
        return;
      }
      if (!dom.pickerModal.hidden) {
        if (e.key === 'Enter') {
          e.preventDefault();
          dom.pickerModal.hidden = true;
        }
        return;
      }
      if (!dom.customModal.hidden || !dom.mistakesModal.hidden) return;
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      if (e.key === 'Enter') {
        if (!dom.analysisPanel.hidden) {
          loadNewPuzzle();
        } else if (!dom.flowPanel.hidden && !state.submitted) {
          submitAll();
        }
      }
    });
  }

  // ==================== Drag-to-Copy Engine (Pointer Events) ====================
  const dragCtx = {
    active: false,
    started: false,
    tiles: null,
    startX: 0,
    startY: 0,
    ghostEl: null,
    hoveredAddBtn: null,
    suppressClickUntil: 0
  };

  function isClickSuppressed() {
    return performance.now() < dragCtx.suppressClickUntil;
  }

  function attachDragSource(el, tiles) {
    el.addEventListener('pointerdown', (e) => {
      if (state.submitted) return;
      if (e.button !== 0) return;
      if (e.target.closest('.slot-remove-btn')) return;
      e.preventDefault();
      dragCtx.active = true;
      dragCtx.started = false;
      dragCtx.tiles = tiles.slice();
      dragCtx.startX = e.clientX;
      dragCtx.startY = e.clientY;
    });
  }

  function createDragGhost(tiles) {
    const ghost = document.createElement('div');
    ghost.className = 'drag-ghost';
    if (tiles.length === 2) {
      const frame = document.createElement('span');
      frame.className = 'pair-frame';
      tiles.forEach(t => frame.appendChild(createTileEl(t, 'tile-md')));
      ghost.appendChild(frame);
    } else {
      ghost.appendChild(createTileEl(tiles[0], 'tile-md'));
    }
    document.body.appendChild(ghost);
    return ghost;
  }

  function clearDropHover() {
    if (dragCtx.hoveredAddBtn) {
      dragCtx.hoveredAddBtn.classList.remove('is-drop-hover');
      dragCtx.hoveredAddBtn = null;
    }
  }

  function handleDropOnAddSlot(targetNode, droppedTiles) {
    if (!targetNode || state.submitted) return;
    state.copyTargetNode = null;

    if (targetNode.slotSize === 1) {
      droppedTiles.forEach(t => addItemToNode(targetNode, String(t)));
    } else {
      // slotSize === 2
      if (droppedTiles.length === 2) {
        addItemToNode(targetNode, makeItemKey(droppedTiles));
      } else if (droppedTiles.length === 1) {
        if (targetNode.pendingDragTile !== null) {
          addItemToNode(targetNode, makeItemKey([targetNode.pendingDragTile, droppedTiles[0]]));
          targetNode.pendingDragTile = null;
        } else {
          targetNode.pendingDragTile = droppedTiles[0];
        }
      }
    }
    renderFlowPanel();
  }

  function initDragCopyListeners() {
    window.addEventListener('selectstart', (e) => {
      if (dragCtx.active) e.preventDefault();
    });

    window.addEventListener('pointermove', (e) => {
      if (!dragCtx.active) return;

      if (!dragCtx.started) {
        const dx = e.clientX - dragCtx.startX;
        const dy = e.clientY - dragCtx.startY;
        if (Math.hypot(dx, dy) < 6) return;
        dragCtx.started = true;
        if (window.getSelection) {
          const sel = window.getSelection();
          if (sel && sel.removeAllRanges) sel.removeAllRanges();
        }
        dragCtx.ghostEl = createDragGhost(dragCtx.tiles);
        document.body.classList.add('is-dragging-tile');
      }

      if (dragCtx.ghostEl) {
        dragCtx.ghostEl.style.left = `${e.clientX}px`;
        dragCtx.ghostEl.style.top = `${e.clientY}px`;
      }

      const under = document.elementFromPoint(e.clientX, e.clientY);
      const addBtn = under ? under.closest('.add-slot-btn') : null;
      if (addBtn !== dragCtx.hoveredAddBtn) {
        clearDropHover();
        if (addBtn && addBtn._targetNode) {
          dragCtx.hoveredAddBtn = addBtn;
          addBtn.classList.add('is-drop-hover');
        }
      }
    });

    const finishDrag = (e) => {
      if (!dragCtx.active) return;
      const wasStarted = dragCtx.started;
      const dropBtn = dragCtx.hoveredAddBtn;
      const tiles = dragCtx.tiles;

      dragCtx.active = false;
      dragCtx.started = false;
      dragCtx.tiles = null;
      clearDropHover();
      document.body.classList.remove('is-dragging-tile');

      if (dragCtx.ghostEl) {
        dragCtx.ghostEl.remove();
        dragCtx.ghostEl = null;
      }

      if (wasStarted) {
        dragCtx.suppressClickUntil = performance.now() + 120;
        if (dropBtn && dropBtn._targetNode && tiles) {
          handleDropOnAddSlot(dropBtn._targetNode, tiles);
        }
      }
    };

    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
  }

  // ==================== Floating Mahjong Keyboard ====================
  function syncKeyboardBottomSpacer() {
    const shell = document.querySelector('.app-shell');
    if (!shell) return;
    if (dom.mjKeyboard.classList.contains('is-open') && !dom.mjKeyboardBody.hidden) {
      const kbH = dom.mjKeyboard.offsetHeight;
      shell.style.paddingBottom = `${kbH + 40}px`;
    } else {
      shell.style.paddingBottom = '';
    }
  }

  function initMahjongKeyboard() {
    dom.mjKeyboardBody.innerHTML = '';
    SUIT_ROWS.forEach(suit => {
      const row = document.createElement('div');
      row.className = 'mj-kb-row';
      for (let i = 0; i < suit.len; i++) {
        const tid = suit.start + i;
        const tileEl = createTileEl(tid, 'tile-sm', 'mj-kb-tile');
        attachDragSource(tileEl, [tid]);
        row.appendChild(tileEl);
      }
      dom.mjKeyboardBody.appendChild(row);
    });

    dom.btnToggleKeyboard.addEventListener('click', () => {
      const opening = dom.mjKeyboardBody.hidden;
      dom.mjKeyboardBody.hidden = !opening;
      dom.mjKeyboard.classList.toggle('is-open', opening);
      dom.btnToggleKeyboard.setAttribute('aria-expanded', String(opening));
      requestAnimationFrame(syncKeyboardBottomSpacer);
    });

    window.addEventListener('resize', syncKeyboardBottomSpacer);
  }

  // ==================== Init ====================
  window.addEventListener('resize', drawFlowArrows);
  initDragCopyListeners();
  initMahjongKeyboard();
  updateStatsUI();
  bindEvents();
  loadNewPuzzle();
})();
