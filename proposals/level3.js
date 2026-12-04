(function (root) {
  'use strict';
  // 保留用户通过的V1设计，供画稿、解法验证和正式关卡对照。
  const proposal = {
    id: 'thirdplan', version: 'V1', date: '2026-12-04',
    catalog: {
      thermos: { name: '保温水壶', shape: [3, 1] },
      lamp: { name: 'T形露营灯', shape: [3, 2], cells: [[0, 0], [1, 0], [2, 0], [1, 1]] }
    },
    levels: [{
      id: 3, revision: 1, title: '出门露营', cols: 5, rows: 4,
      items: ['cake', 'shoes', 'books', 'camera', 'blocks', 'thermos', 'lamp'],
      fixed: [{ id: 'icepack', name: '固定冰袋', x: 1, y: 1, cells: [[0, 0]] }],
      subtitle: '冰袋已经固定好，其余七件怎么装？',
      note: '冰袋别动，灯和水壶也得带上。',
      intro: '冰袋已固定。把其余七件围着它装好，物品都可以旋转。',
      hints: ['冰袋周围不连成大块，先给蛋糕留出两行两列。', '试试把长水壶竖在最右边。', 'T形灯下方的两个空角可以与积木、书拼起来。']
    }],
    solution: [
      { id: 'cake', x: 2, y: 0, rot: 0 },
      { id: 'shoes', x: 0, y: 0, rot: 0 },
      { id: 'books', x: 3, y: 3, rot: 0 },
      { id: 'camera', x: 0, y: 1, rot: 0 },
      { id: 'blocks', x: 0, y: 2, rot: 0 },
      { id: 'thermos', x: 4, y: 0, rot: 1 },
      { id: 'lamp', x: 1, y: 2, rot: 0 }
    ]
  };
  if (typeof module === 'object' && module.exports) module.exports = proposal;
  else root.ParcelThirdProposal = proposal;
}(typeof globalThis === 'object' ? globalThis : this));
