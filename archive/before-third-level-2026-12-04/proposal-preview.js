(function (root) {
  'use strict';
  const proposal = root.ParcelThirdProposal;
  const rules = root.ParcelPuzzle.createRules(proposal);
  const start = rules.createState(3);
  const asset = type => 'assets/' + (['lamp', 'thermos'].includes(type) ? 'proposal-' : '') + type + '.svg';
  function pieceImage(piece, x, y, unit) {
    const [w, h] = rules.CATALOG[rules.type(piece)].shape;
    const rotated = rules.size(piece);
    const cx = x + rotated.w * unit / 2, cy = y + rotated.h * unit / 2;
    return '<g transform="translate(' + cx + ' ' + cy + ') rotate(' + piece.rot * 90 + ')"><image href="' + asset(piece.type) + '" x="' + -w * unit / 2 + '" y="' + -h * unit / 2 + '" width="' + w * unit + '" height="' + h * unit + '" preserveAspectRatio="none"/></g>';
  }
  function board(showSolution) {
    const unit = 68, left = 40, top = 37;
    let grid = '';
    for (let x = 1; x < 5; x++) grid += '<path d="M' + (left + x * unit) + ' ' + top + 'v272"/>';
    for (let y = 1; y < 4; y++) grid += '<path d="M' + left + ' ' + (top + y * unit) + 'h340"/>';
    const objects = showSolution ? proposal.solution.map(step => pieceImage({ ...start.pieces.find(piece => piece.id === step.id), rot: step.rot }, left + step.x * unit, top + step.y * unit, unit)).join('') : '<text x="244" y="204" text-anchor="middle" fill="#a58c68" font-size="12">其余物品从下方拿起</text>';
    return '<svg class="proposal-carton" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 352" role="img" aria-label="' + (showSolution ? '第三关参考解法：水壶竖放右侧，T形灯和积木拼入下方，绕开固定冰袋' : '第三关初始纸箱：五列四行，第二行第二列放有固定冰袋，其余待装') + '"><rect x="16" y="18" width="388" height="320" rx="10" fill="#8a6949" opacity=".12"/><path d="M31 18h358l13 21v271l-13 17H31l-13-17V39Z" fill="#cfad7e"/><rect x="32" y="29" width="356" height="288" rx="4" fill="#d7bc92"/><rect x="40" y="37" width="340" height="272" rx="2" fill="#e7d4b2"/><g stroke="#cbb38d" stroke-opacity=".55" stroke-dasharray="2 5">' + grid + '</g><g transform="translate(111 108)"><rect x="2" y="4" width="62" height="62" rx="10" fill="#668e92" opacity=".22"/><rect width="62" height="62" rx="10" fill="#a8c7c7" stroke="#7da5a7"/><rect x="5" y="6" width="52" height="46" rx="8" fill="#c6ddda"/><path d="M31 15v22m-9-16 18 11m0-11L22 32" stroke="#789fa3" stroke-width="2"/><path d="M6 47h50" stroke="#e7d7b5" stroke-width="9"/><text x="31" y="51" text-anchor="middle" fill="#776d52" font-size="10">已固定</text></g>' + objects + '<text x="210" y="343" text-anchor="middle" fill="#9b876a" font-size="9" letter-spacing="3">PACK FOR A LITTLE ADVENTURE</text></svg>';
  }
  function render() {
    const tray = start.pieces.map(piece => '<div class="proposal-tray-item" data-type="' + piece.type + '"><img src="' + asset(piece.type) + '" alt="' + piece.name + '"/></div>').join('');
    return '<div class="proposal-scene"><div class="scene-eyebrow">ORDER 003 · 关卡设计</div><h3>出门露营<span>。</span></h3><p class="scene-subtitle">冰袋别动，灯和水壶也得带上。</p><div class="scene-note">5 × 4 纸箱 · 7 件待装 · 1 格固定占位</div>' + board(false) + '<div class="scene-tray-label"><span>待装物品</span><span>7 件</span></div><div class="proposal-tray">' + tray + '</div><p class="scene-footnote">平面方案预览 · 还没有接入可玩关卡</p></div>' +
      '<div class="new-object-grid"><figure><img src="assets/proposal-thermos.svg" alt="绿色保温水壶造型，横向占三格"/><figcaption><strong>保温水壶 · 3 × 1</strong><span>比长伞短一格，横放和竖放会改变空位。</span></figcaption></figure><figure><img src="assets/proposal-lamp.svg" alt="T形露营灯造型，上方三格、下方中间一格"/><figcaption><strong>T形露营灯 · 4 格</strong><span>下方两个空角可以拼入物件，按真实轮廓判断。</span></figcaption></figure></div>' +
      '<details class="proposal-solution"><summary>看看一种参考解法（会展示答案）</summary>' + board(true) + '<p>水壶旋转一次竖放最右列，蛋糕放右上；T形灯放第三行，积木接住左下角，书填底部。冰袋保持原位。7次放入加1次旋转，共8步。</p></details>';
  }
  root.ParcelProposalView = Object.freeze({ render });
}(typeof globalThis === 'object' ? globalThis : this));
