(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./puzzle-rules.js').TRAY_LIMITS);
  else root.ParcelTrayLayout = factory(root.ParcelPuzzle.TRAY_LIMITS);
}(typeof globalThis === 'object' ? globalThis : this, function (limits) {
  'use strict';
  // 尺寸只由屏幕宽度决定，切关、旋转和剩余数量均不会扩大托盘。
  function measure(width) { return { width, height: Math.round(Math.max(174, Math.min(222, width * .58))) }; }
  function splitFree(free, placed) {
    const result = [];
    for (const rect of free) {
      if (placed.x >= rect.x + rect.w || placed.x + placed.w <= rect.x || placed.y >= rect.y + rect.h || placed.y + placed.h <= rect.y) { result.push(rect); continue; }
      if (placed.x > rect.x) result.push({ x: rect.x, y: rect.y, w: placed.x - rect.x, h: rect.h });
      if (placed.x + placed.w < rect.x + rect.w) result.push({ x: placed.x + placed.w, y: rect.y, w: rect.x + rect.w - placed.x - placed.w, h: rect.h });
      if (placed.y > rect.y) result.push({ x: rect.x, y: rect.y, w: rect.w, h: placed.y - rect.y });
      if (placed.y + placed.h < rect.y + rect.h) result.push({ x: rect.x, y: placed.y + placed.h, w: rect.w, h: rect.y + rect.h - placed.y - placed.h });
    }
    return result.filter((rect, i) => !result.some((other, j) => i !== j && rect.x >= other.x && rect.y >= other.y && rect.x + rect.w <= other.x + other.w && rect.y + rect.h <= other.y + other.h && (j < i || rect.w < other.w || rect.h < other.h)));
  }
  function arrange(items, width, height, { padding = 12, gap = 6, reverse = false } = {}) {
    if (items.length > limits.maxItems) throw new RangeError('托盘最多容纳 ' + limits.maxItems + ' 件物品');
    if (new Set(items.map(item => item.id)).size !== items.length) throw new RangeError('托盘物品编号不能重复');
    const innerWidth = width - padding * 2, innerHeight = height - padding * 2;
    if (items.some(item => !Number.isFinite(item.w) || !Number.isFinite(item.h) || item.w <= 0 || item.h <= 0 || item.w > innerWidth || item.h > innerHeight)) throw new RangeError('物件超出固定托盘尺寸，请调整关卡组合');
    const layers = Array.from({ length: limits.maxLayers }, () => [{ x: padding, y: padding, w: innerWidth + gap, h: innerHeight + gap }]);
    const ordered = items.map((item, index) => ({ ...item, index })).sort((a, b) => b.w * b.h - a.w * a.h || (reverse ? b.index - a.index : a.index - b.index));
    const slots = new Map();
    for (const item of ordered) {
      let found = false;
      for (let layer = 0; layer < layers.length && !found; layer++) {
        const fromRight = !!(layer % 2) !== reverse;
        const candidates = layers[layer].filter(rect => item.w + gap <= rect.w + .00001 && item.h + gap <= rect.h + .00001).sort((a, b) => a.y - b.y || (fromRight ? b.x + b.w - a.x - a.w : a.x - b.x));
        if (!candidates.length) continue;
        const rect = candidates[0];
        const slot = { id: item.id, x: fromRight ? rect.x + rect.w - item.w - gap : rect.x, y: rect.y, w: item.w, h: item.h, layer };
        slots.set(item.id, slot);
        layers[layer] = splitFree(layers[layer], { x: slot.x, y: slot.y, w: slot.w + gap, h: slot.h + gap });
        found = true;
      }
      if (!found) throw new RangeError('固定托盘的两层放不下，请调整关卡物品体积');
    }
    return items.map(item => slots.get(item.id));
  }
  return Object.freeze({ limits, measure, arrange });
}));
