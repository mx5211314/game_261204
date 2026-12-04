(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./puzzle-rules.js'));
  else root.ParcelStorage = factory(root.ParcelPuzzle);
}(typeof globalThis === 'object' ? globalThis : this, function (Rules) {
  'use strict';
  const PROGRESS_KEY = 'just-one-more-orders-v1';
  const saveKey = id => {
    const level = Rules.getLevel(id);
    if (!level) throw new RangeError('未知关卡');
    return id === 1 ? 'just-one-more-first-order-v2-empty-box' : 'just-one-more-order-' + id + '-v' + level.revision;
  };
  const physicalKey = (id, revision) => 'just-one-more-physical-tray-v1-direct-order-' + id + '-v' + revision;
  // 注入同步键值接口；这里不访问DOM，也不依赖抖音、微信或浏览器全局对象。
  function createStore(driver) {
    if (!driver || typeof driver.getItem !== 'function' || typeof driver.setItem !== 'function') throw new TypeError('需要同步键值存储接口');
    const readJson = key => {
      const raw = driver.getItem(key);
      return raw === null || raw === undefined || raw === '' ? null : JSON.parse(raw);
    };
    const writeJson = (key, value) => driver.setItem(key, JSON.stringify(value));
    function loadProgress() {
      const saved = readJson(PROGRESS_KEY);
      if (!saved || !Array.isArray(saved.completed)) return { lastLevel: 1, completed: [] };
      return {
        lastLevel: Rules.getLevel(saved.lastLevel)?.id || 1,
        completed: [...new Set(saved.completed.filter(id => {
          const level = Rules.getLevel(id);
          if (!level) return false;
          const revision = saved.revisions?.[id] ?? (id === 1 ? 1 : id === 2 ? saved.secondRevision : undefined);
          return revision === level.revision;
        }))]
      };
    }
    function saveProgress(progress, levelId, state) {
      const completed = [...new Set(progress.completed.filter(id => !!Rules.getLevel(id)))];
      if (Rules.solved(state) && !completed.includes(levelId)) completed.push(levelId);
      const revisions = Object.fromEntries(Rules.LEVELS.map(level => [level.id, level.revision]));
      const next = { lastLevel: levelId, completed, revisions, secondRevision: Rules.getLevel(2).revision };
      writeJson(PROGRESS_KEY, next);
      return next;
    }
    function loadOrder(id) {
      const empty = { state: Rules.createState(id), history: [], trayPose: 0 };
      const saved = readJson(saveKey(id));
      if (!saved || saved.version !== 1 || !Rules.validState(saved.state) || Rules.levelId(saved.state) !== id) return empty;
      return {
        state: { ...saved.state, levelId: id },
        history: Array.isArray(saved.history) ? saved.history.filter(state => Rules.validState(state) && Rules.levelId(state) === id).slice(-100).map(state => ({ ...state, levelId: id })) : [],
        trayPose: Number.isInteger(saved.trayPose) && saved.trayPose >= 0 && saved.trayPose < 3 ? saved.trayPose : 0
      };
    }
    function saveOrder(id, { state, history, trayPose }) {
      if (!Rules.validState(state) || Rules.levelId(state) !== id) throw new TypeError('不能保存无效关卡状态');
      writeJson(saveKey(id), { version: 1, state, history, trayPose });
    }
    return Object.freeze({ loadProgress, saveProgress, loadOrder, saveOrder, readJson, writeJson });
  }
  return Object.freeze({ PROGRESS_KEY, saveKey, physicalKey, createStore });
}));
