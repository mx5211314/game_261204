(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./puzzle-rules.js'));
  else root.ParcelRecords = factory(root.ParcelPuzzle);
}(typeof globalThis === 'object' ? globalThis : this, function (Rules) {
  'use strict';
  const KEY = 'just-one-more-play-records-v1';
  const LIMIT = 200;
  const statuses = new Set(['playing', 'paused', 'switched', 'restarted', 'completed']);
  const number = value => Number.isFinite(value) && value >= 0;
  const recordKey = id => id + 'v' + Rules.getLevel(id).revision;
  function create({ store, now = Date.now }) {
    let data = { version: 1, nextId: 1, best: {}, attempts: [] }, current = null, runningSince = null, storageOk = true;
    try {
      const saved = store.readJson(KEY);
      if (saved?.version === 1 && Array.isArray(saved.attempts)) {
        data.nextId = Number.isSafeInteger(saved.nextId) && saved.nextId > 0 ? saved.nextId : 1;
        for (const [key, value] of Object.entries(saved.best || {})) {
          if (/^\d+v\d+$/.test(key) && Number.isInteger(value?.moves) && value.moves >= 0 && number(value.completedAt)) data.best[key] = { moves: value.moves, completedAt: value.completedAt };
        }
        data.attempts = saved.attempts.filter(a => a && typeof a.id === 'string' && Rules.getLevel(a.levelId)?.revision === a.revision && statuses.has(a.status) && [a.startedAt, a.updatedAt, a.activeMs, a.hints, a.undos, a.moves].every(number) && (a.firstPlaceMs === null || number(a.firstPlaceMs))).slice(-LIMIT).map(a => ({ id: a.id, levelId: a.levelId, revision: a.revision, startedAt: a.startedAt, updatedAt: a.updatedAt, activeMs: a.activeMs, hints: a.hints, undos: a.undos, moves: a.moves, firstPlaceMs: a.firstPlaceMs, status: a.status, continued: a.continued === true }));
      }
    } catch (error) { storageOk = false; }
    function persist() { try { store.writeJson(KEY, data); storageOk = true; } catch (error) { storageOk = false; } }
    function tick() {
      if (!current) return;
      const time = now();
      if (runningSince !== null) { current.activeMs += Math.max(0, time - runningSince); runningSince = time; }
      current.updatedAt = time;
    }
    function begin(state) {
      current = null; runningSince = null;
      if (Rules.solved(state)) return;
      const levelId = Rules.levelId(state), revision = Rules.getLevel(levelId).revision;
      current = [...data.attempts].reverse().find(a => a.levelId === levelId && a.revision === revision && ['playing', 'paused', 'switched'].includes(a.status)) || null;
      if (!current) {
        const time = now();
        current = { id: time.toString(36) + '-' + data.nextId++, levelId, revision, startedAt: time, updatedAt: time, activeMs: 0, hints: 0, undos: 0, moves: state.moves, firstPlaceMs: null, status: 'playing', continued: state.moves > 0 };
        data.attempts.push(current); data.attempts = data.attempts.slice(-LIMIT);
      }
      current.status = 'playing'; current.moves = state.moves; runningSince = now(); persist();
    }
    function pause(status = 'paused') { tick(); runningSince = null; if (current && current.status !== 'completed') current.status = statuses.has(status) ? status : 'paused'; persist(); }
    function resume() { if (current && !['completed', 'restarted'].includes(current.status)) { current.status = 'playing'; runningSince = now(); } }
    function action(state, type) {
      tick();
      if (current && current.status !== 'completed') {
        current.moves = state.moves;
        if (type === 'hint') current.hints++;
        if (type === 'undo') current.undos++;
        if (type === 'place' && current.firstPlaceMs === null && !current.continued) current.firstPlaceMs = current.activeMs;
      }
      persist();
    }
    function finish(state) {
      if (!Rules.solved(state) || !current || current.status === 'completed') return { newBest: false, first: false, best: best(Rules.levelId(state)) };
      tick(); runningSince = null; current.moves = state.moves; current.status = 'completed';
      const key = recordKey(current.levelId), previous = data.best[key];
      const newBest = !previous || state.moves < previous.moves;
      if (newBest) data.best[key] = { moves: state.moves, completedAt: now() };
      persist(); return { newBest, first: !previous, best: best(current.levelId) };
    }
    function best(id) { const value = data.best[recordKey(id)]; return value ? { ...value } : null; }
    function snapshot() { tick(); return { ...Rules.clone(data), storageOk }; }
    function clear(state, active = false) { data = { version: 1, nextId: 1, best: {}, attempts: [] }; current = null; runningSince = null; if (state && !Rules.solved(state)) { begin(state); if (!active) pause(); } else persist(); }
    function csv() {
      const names = { playing: '进行中', paused: '暂停或离开页面', switched: '切换到其他订单', restarted: '重来', completed: '已完成' };
      const rows = [['记录编号', '关卡', '标题', '版本', '开始时间', '结果', '有效操作秒数', '当前步数', '提示次数', '撤销次数', '首次放入秒数', '从旧摆放继续']];
      for (const a of snapshot().attempts) rows.push([a.id, a.levelId, Rules.getLevel(a.levelId).title, a.revision, new Date(a.startedAt).toISOString(), names[a.status], (a.activeMs / 1000).toFixed(1), a.moves, a.hints, a.undos, a.firstPlaceMs === null ? '' : (a.firstPlaceMs / 1000).toFixed(1), a.continued ? '是' : '否']);
      return '\ufeff' + rows.map(row => row.map(value => '"' + String(value).replace(/"/g, '""') + '"').join(',')).join('\r\n');
    }
    return Object.freeze({ begin, pause, resume, action, finish, best, snapshot, clear, csv });
  }
  return Object.freeze({ create, KEY, LIMIT });
}));
