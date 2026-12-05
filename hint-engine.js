(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./puzzle-rules.js'));
  else root.ParcelHints = factory(root.ParcelPuzzle);
}(typeof globalThis === 'object' ? globalThis : this, function (Rules) {
  'use strict';
  // 提示只计算建议，不改变状态；已装物品优先保留，确实无解才建议拿出。
  function fingerprint(state) {
    return JSON.stringify([Rules.levelId(state), state.pieces.map(p => [p.id, p.inBox, p.x, p.y, p.rot])]);
  }
  function suggest(state, { maxNodes = 180000, maxMillis = 800 } = {}) {
    if (!Rules.validState(state)) return { kind: 'invalid' };
    if (Rules.solved(state)) return { kind: 'complete' };
    const config = Rules.board(state);
    if (config.cols * config.rows > 30) return { kind: 'unavailable' };
    const started = Date.now();
    let nodes = 0, exhausted = false;
    const placements = new Map();
    const maskOf = (piece, x, y) => Rules.cells(piece).reduce((mask, cell) => mask | (1 << ((y + cell[1]) * config.cols + x + cell[0])), 0);
    let fixedMask = 0;
    for (const fixed of config.fixed || []) for (const [x, y] of fixed.cells || [[0, 0]]) fixedMask |= 1 << ((fixed.y + y) * config.cols + fixed.x + x);
    for (const piece of state.pieces) {
      const choices = [], seen = new Set();
      for (let turns = 0; turns < 4; turns++) {
        const rot = (piece.rot + turns) % 4, rotated = { ...piece, rot };
        const { w, h } = Rules.size(rotated);
        for (let y = 0; y <= config.rows - h; y++) for (let x = 0; x <= config.cols - w; x++) {
          const mask = maskOf(rotated, x, y);
          if ((mask & fixedMask) || seen.has(mask)) continue;
          seen.add(mask); choices.push({ id: piece.id, x, y, rot, turns, mask });
        }
      }
      placements.set(piece.id, choices);
    }
    function solve(released, rotationBudget = Infinity) {
      const locks = state.pieces.filter(p => p.inBox && !released.has(p.id));
      const rest = state.pieces.filter(p => !p.inBox || released.has(p.id));
      const occupied = locks.reduce((mask, piece) => mask | maskOf(piece, piece.x, piece.y), fixedMask);
      const failed = new Set();
      function visit(mask, remaining, budget) {
        if (++nodes > maxNodes || (nodes % 128 === 0 && Date.now() - started > maxMillis)) { exhausted = true; return null; }
        if (!remaining.length) return [];
        const key = mask + '/' + remaining.map(p => p.id).sort().join(',') + '/' + budget;
        if (failed.has(key)) return null;
        let chosen, options, lowerBound = 0;
        for (const piece of remaining) {
          const available = placements.get(piece.id).filter(p => !(p.mask & mask) && p.turns <= budget);
          if (!available.length) { failed.add(key); return null; }
          lowerBound += available[0].turns;
          if (!options || available.length < options.length) { chosen = piece; options = available; }
        }
        if (lowerBound > budget) { failed.add(key); return null; }
        const next = remaining.filter(p => p.id !== chosen.id);
        for (const placement of options) {
          const solution = visit(mask | placement.mask, next, budget - placement.turns);
          if (solution) return [placement, ...solution];
          if (exhausted) return null;
        }
        failed.add(key); return null;
      }
      return visit(occupied, rest, rotationBudget);
    }
    let solution = solve(new Set()), releasedIds = [];
    const packed = state.pieces.filter(p => p.inBox);
    // 按拿出数量递增检查，避免把所有东西一律叫玩家重摆。
    for (let count = 1; !solution && !exhausted && count <= packed.length; count++) {
      function choose(from, selected) {
        if (solution || exhausted) return;
        if (selected.length === count) {
          const candidate = solve(new Set(selected));
          if (candidate) { solution = candidate; releasedIds = selected.slice(); }
          return;
        }
        for (let i = from; i <= packed.length - (count - selected.length); i++) choose(i + 1, [...selected, packed[i].id]);
      }
      choose(0, []);
    }
    // 先找到可行解，再在相同拿出数量下压低顺时针旋转次数。超出预算保留已知可行解。
    let rotationCost = solution?.reduce((sum, p) => sum + p.turns, 0);
    let rotationOptimal = false;
    if (solution) {
      while (rotationCost > 0 && !exhausted) {
        const better = solve(new Set(releasedIds), rotationCost - 1);
        if (!better) { rotationOptimal = !exhausted; break; }
        solution = better; rotationCost = solution.reduce((sum, p) => sum + p.turns, 0);
      }
      if (rotationCost === 0) rotationOptimal = true;
    }
    const stats = { nodes, elapsed: Date.now() - started, rotationCost, rotationOptimal };
    if (!solution) return { kind: exhausted ? 'busy' : 'unavailable', ...stats };
    if (releasedIds.length) return { kind: 'takeOut', id: releasedIds[0], releasedIds, ...stats };
    const target = solution.find(p => !p.turns) || solution.reduce((best, p) => p.turns < best.turns ? p : best);
    return { kind: target.turns ? 'rotate' : 'place', id: target.id, x: target.x, y: target.y, rot: target.rot, turns: target.turns, ...stats };
  }
  return Object.freeze({ suggest, fingerprint });
}));
