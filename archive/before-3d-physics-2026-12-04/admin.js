'use strict';

// 根据用户提供的历史要点同步方向批准；首关验收仍需用户决定。
const STORAGE_KEY = 'parcel-proposal-review-v1';
const LABELS = { pending: '待你审核', approved: '已通过', returned: '退回修改' };
const PROPOSALS = [
  {
    id: 'gameplay', title: '玩法方向', version: 'V3', date: '2026-12-03',
    subtitle: '《就差这一件》：把箱内包裹挪一挪，给最后一件留出位置。',
    criteria: [
      '核心是“调整摆放，腾出空间”，不是突然加件刁难。',
      '第一版不倒计时、无付费道具，先验证解题是否有趣。',
      '同意先围绕这一种核心玩法继续细化。'
    ],
    content: '<p class="proposal-intro">“明明还有空间，为什么就是放不下？”<br>我想把乐趣集中在：看出缺口、挪出空间、最后一件刚好放进去。</p>' +
      '<div class="decision-excerpt"><strong>我的推荐</strong>：保留纸箱收纳题材，暂用名《就差这一件》。最后一件从开局就看得见，先不做倒计时，也不把临时追加当作惊喜。</div>' +
      '<section class="content-section"><h3>旧草稿为什么不够</h3><p>现在的操作是“点卡片，再点格子”，物品看起来像带 emoji 的按钮。空间变化不够直观，成功也只是一段文字。它只能说明格子规则跑得通，不能说明玩家愿意留下。</p></section>' +
      '<section class="content-section"><h3>一局具体怎么玩</h3><ol class="outline-list"><li><strong>看清目标：</strong>箱内已有几个包裹，下方摆着还没放进去的最后一件；它的大小和方向从开局就明确。</li><li><strong>尝试调整：</strong>直接拖动物品。移动时出现半透明落点；不能放的位置给出冲突边界，松手回到原处。</li><li><strong>找到关键一步：</strong>通过挪动两三件物品，腾出一块连续的空位。允许撤销，失败不清空进度。</li><li><strong>得到完成反馈：</strong>最后一件吸附到位，箱盖合上、胶带拉过、贴上运单。结果页直接接下一单。</li></ol></section>' +
      '<section class="content-section"><h3>先做三道有区别的题</h3><table class="plain-table"><thead><tr><th>关卡</th><th>要验证的乐趣</th></tr></thead><tbody><tr><td>01 · 腾出一排</td><td>挪动礼盒，为长柄伞让出连续空间；先教会最基本的调整。</td></tr><tr><td>02 · 转个方向</td><td>同一件包裹横放不行、竖放可行，让旋转本身解决一个明确问题。</td></tr><tr><td>03 · 蛋糕别压</td><td>只增加一条“蛋糕保持上层”限制，看看规则变化是否有意思。</td></tr></tbody></table><p>每关都先写出并自动验证解法，再交给玩家。这里描述的是待制作的新关卡，不是已经完成的旧三关。</p></section>' +
      '<section class="content-section"><h3>我主动舍弃的内容</h3><p>首版不做排行榜、体力、每日签到、客户对话系统、突袭加件、广告复活。避免在核心玩法还没成立时堆功能。</p></section>' +
      '<section class="content-section"><h3>仍可能失败的地方</h3><p>它可能依然只是普通空间拼图；静态画面和这段文字证明不了好玩。如果实际操作后，你觉得只是机械挪格子、没有解开的感觉，就退回玩法方向，不继续靠美术掩盖。</p></section>'
  },
  {
    id: 'visual', title: '游戏画面', version: 'V2', date: '2026-12-03',
    subtitle: '纸箱与真实物件优先，界面只保留当前操作需要的信息。',
    criteria: [
      '接受纸箱顶视角和克制的物件画法，不用 emoji 当美术。',
      '包裹轮廓、占用空间和可操作区域能直接分清。',
      '同意以此稿为方向继续细化；这张静态稿不代表完整成品。'
    ],
    content: '<p class="proposal-intro">你看到的应该是一箱东西，<br>而不是一组“物品卡片”和后台按钮。</p>' +
      '<div class="visual-layout"><div><div class="visual-board"><img src="concept-art.svg" width="390" height="800" alt="原创静态美术提案：纸箱内有蛋糕、礼盒和鞋盒，箱下摆着长柄伞。通过上移礼盒腾出最后一排。"></div><p class="visual-caption">原创 SVG 静态方向稿 · 不可操作。物件造型、摆放层级和完成反馈仍需在下一阶段细化。</p></div><div class="visual-notes"><div class="note-block"><h3>物件本身就是界面</h3><p>雨伞是长条，蛋糕有纸托，礼盒有缎带。尽量靠外形辨认，不再靠 emoji 和名称卡片解释。</p></div><div class="note-block"><h3>棋盘占主要画面</h3><p>手机上优先展示纸箱；目标物品留在箱下。去掉“当前选中”“怎么操作”等重复面板。</p></div><div class="note-block"><h3>颜色服务于辨认</h3><p>纸箱保持纸板色，物件用不同明度和轮廓分开。背景不抢眼，不加发光、渐变按钮或成排徽章。</p></div><div class="note-block"><h3>完成时有动作</h3><p>吸附到位 → 合盖 → 封胶 → 出单。这个动作需要真实制作和验收，当前只提交设计。</p></div><a href="concept-art.svg" target="_blank" rel="noopener">单独查看画面稿</a></div></div>' +
      '<section class="content-section"><h3>与旧试玩的明确差别</h3><table class="plain-table"><thead><tr><th>旧草稿</th><th>本轮提案</th></tr></thead><tbody><tr><td>emoji + 文本卡片</td><td>可以直接识别形状和朝向的物件。</td></tr><tr><td>每格重复显示色块</td><td>整件物体连贯显示，格线只做弱辅助。</td></tr><tr><td>点选后再点格子</td><td>拖动时看到真实落点和碰撞预览。</td></tr><tr><td>文字提示“订单完成”</td><td>包裹入箱后有一次完整的封箱动作。</td></tr></tbody></table></section>' +
      '<section class="content-section"><h3>这张稿能证明什么</h3><p>只能帮助你判断美术方向、画面层级和物件辨识。它不能证明手感，也没有达到可投放素材或正式游戏的交付条件；如果你仍觉得廉价，就在这里退回，不带着问题进入正式制作。</p></section>'
  },
  {
    id: 'delivery', title: '制作与验证', version: 'V2', date: '2026-12-03',
    subtitle: '先做一关完整体验，把手感和画面验收过了，再增加关卡。',
    criteria: [
      '同意先交付一关完整体验，验收后再扩展到三关。',
      '广告和商业验证放在玩法、画面、手感成立之后。',
      '理解投入仍可能没有收入，不以画面稿承诺盈利。'
    ],
    content: '<p class="proposal-intro">我不能拿现在的试玩承诺赚钱。<br>下一份交付应该证明“一关值得玩”，而不是继续堆一屏功能。</p>' +
      '<section class="content-section"><h3>制作顺序与验收条件</h3><table class="plain-table"><thead><tr><th>阶段</th><th>交付与停止条件</th></tr></thead><tbody><tr><td>现在 · 方向审核</td><td>你逐项审核玩法、静态画面与本计划。三项未通过，不开始正式可玩版。</td></tr><tr><td>下一步 · 一关完整体验</td><td>按已确认画面做出直接拖拽、旋转、落点预览、冲突回弹、撤销和封箱动作。你验收这一关后，才扩展内容。</td></tr><tr><td>再下一步 · 三关变化</td><td>每关只有一个新增难点，具备已验证解法。检查是否能不读长教程上手，是否愿意主动接下一单。</td></tr><tr><td>最后再谈 · 平台与广告</td><td>另行核实目标平台资质、发布限制和广告接入；未经你明确确认，不接广告、不付费、不上线。</td></tr></tbody></table></section>' +
      '<section class="content-section"><h3>一关的交付底线</h3><ul class="outline-list"><li>真实物件造型和连贯占位，不用 emoji 和重复格子替代美术。</li><li>手机上可拖、可旋转；落点、错误位置和当前规则都看得清。</li><li>撤销后恢复正确，重开不残留状态；每个关卡有可复现的解法。</li><li>有可感知的入箱与封箱反馈，不以弹出“成功”两字作为完成。</li><li>资源本地可用，页面错误检查和目标屏幕布局检查通过。</li></ul></section>' +
      '<section class="content-section"><h3>如何判断是否继续</h3><p>先邀请少量不了解规则的人试玩，记录他们卡在哪里、第一局有没有完成、是否主动开始下一局、为什么退出。记录实际人数和观察，样本不足就写清楚，不能编留存率或把口头喜欢当收入预测。</p><p>如果大家觉得“操作别扭”“看不懂”“只是搬格子”，先改或停止；不靠增加广告位、签到和奖励来掩盖。</p></section>' +
      '<section class="content-section"><h3>关于赚钱，我能给出的判断</h3><div class="profit-note">当前没有玩家样本、留存数据、真实广告收益或获客成本，无法估算收入。更好的 UI 只能解决“愿不愿意尝试、看不看得懂”的一部分问题；最终还取决于玩法、完成率、重复游玩和获客。这个项目可能赚不到钱。</div><p>只有实际数据支持继续，才讨论广告位置与频次。不会为了增加广告次数把关卡故意改成无解或强制看广告续命。</p></section>' +
      '<section class="content-section"><h3>实现边界</h3><dl class="short-spec"><dt>本审核台</dt><dd>本地网页，记录你的审批和修改意见。</dd><dt>下一版</dt><dd>先本地单机；规则、交互、美术资源分层，完成一关验收。</dd><dt>未开始</dt><dd>正式可玩版、后端、广告、平台上线和商业验证。</dd></dl></section>'
  }
];

PROPOSALS.push({
  "id": "firstplay",
  "title": "首关体验验收",
  "version": "V2",
  "date": "2026-12-04",
  "subtitle": "第一单《从空箱开始》：四件物品自行装入，旋转和取出已调整，等待你验收。",
  "criteria": [
    "开局是空箱，四件物品清楚可见，全部由我亲手装入。",
    "蛋糕、礼盒、鞋盒和长柄伞都能旋转；雨伞转竖后完整显示，取出和撤销可用。",
    "已实际试玩这一版，画面和操作达到继续制作的要求。"
  ],
  "content": "<p class=\"proposal-intro\">从一个空纸箱开始。<br>蛋糕、礼盒、鞋盒和长柄伞，都由你亲手装进去。</p><div class=\"decision-excerpt\"><a class=\"button primary play-build-link\" href=\"game.html\">打开新版首关试玩</a><p>V2 · 根据本轮旋转与开局反馈调整 · 待你实际验收</p></div><section class=\"content-section\"><h3>本轮修改</h3><ul class=\"outline-list\"><li>取消默认装入三件物品，改为空箱与四件待装物品；装入顺序由你决定。</li><li>每件物品都能连续顺时针旋转 90°，包括蛋糕和礼盒；方形旋转改变图案朝向，仍占 2 × 2 格。</li><li>长柄伞转竖后保持长度和比例，待装区自动腾出高度，拖动时显示完整形状。</li><li>箱内物品可拖回待装区，也可选中后按“拿出来”；旋转、放入和取出都可撤销。</li><li>保留碰撞落点、错误回弹、续玩和封箱反馈。</li></ul></section><section class=\"content-section\"><h3>这轮请实际看</h3><ol class=\"outline-list\"><li>长柄伞转向时是否还是同一件物品，拿取和拖动是否清楚？</li><li>蛋糕与礼盒能否按你的预期旋转，放错后是否容易重新整理？</li><li>从空箱装好四件物品后，是否愿意继续玩下一箱？</li></ol><p>这次改变了第一关开局，原“预装三件、腾出最后一排”的体验不再是当前版本。原方向提案保留作为历史，首关 V2 需要单独验收。</p></section><section class=\"content-section\"><h3>制作状态</h3><dl class=\"short-spec\"><dt>方向</dt><dd>原三项方向依据你提供的历史要点保留通过记录。</dd><dt>首关 V2</dt><dd>根据你本轮反馈修改，当前等待实际验收，不沿用旧版验收决定。</dd><dt>后续</dt><dd>其余关卡和发布仍等待首关达到要求。</dd></dl></section>"
});

// 测试结果与审核决定分开保存；浏览器验证通过不代表用户已验收。
const firstplayProposal = PROPOSALS.find(proposal => proposal.id === 'firstplay');
firstplayProposal.content += '<section class="content-section"><h3>2026-12-04 · 本轮实测</h3>' +
  '<p>本机 Edge 158 的隔离浏览器触摸测试通过：空箱开局、四件各连续旋转一圈、竖伞拖入最右列、按钮取出与拖回待装、撤销、触摸取消、碰撞与越界回弹、刷新续玩、四次放入通关及重玩。页面脚本错误和失败资源请求均为 0。</p>' +
  '<p>修复了本轮测试发现的两个问题：拖放后轻触操作按钮可能漏响应；封箱后重玩可能因测量隐藏待装区而卡住。当前回归检查已通过。</p>' +
  '<table class="plain-table"><thead><tr><th>测试视口（CSS 像素）</th><th>操作栏位置</th></tr></thead><tbody>' +
  '<tr><td>320 × 568</td><td>需要向下滚动</td></tr><tr><td>360 × 640</td><td>横伞、竖伞均需滚动</td></tr><tr><td>360 × 740</td><td>横伞、竖伞均首屏可见</td></tr><tr><td>390 × 844</td><td>横伞、竖伞均首屏可见</td></tr><tr><td>430 × 932</td><td>横伞、竖伞均首屏可见</td></tr><tr><td>1440 × 1000</td><td>横伞、竖伞均首屏可见</td></tr><tr><td>800 × 500</td><td>矮窗口保留滚动</td></tr></tbody></table>' +
  '<p>按本轮“物品堆”的方向，待装区改成浅盘、较大角度叠放、拿起浮起和阴影，增加“晃一晃”。三种摆法仅改变展示，不计装箱步数、不改朝向和撤销历史，刷新保留摆法。当前是 2.5D 本地 SVG 与 CSS 动画，没有真实 3D 物理翻滚、手机摇晃感应或三消玩法。</p>' +
  '<p>七种窗口下的三种摆法、横竖伞与四件各旋转一圈后的拿取命中均通过。边缘可以重叠，中心及上下左右 8px 采样点均可点中对应物件；拿取热区短边至少 44px，箱内每格至少 44px，无横向溢出。320 × 568 已检查滚动后触摸拖放；不再沿用旧版散放不重叠与滚动结论。</p>' +
  '<p><a href="VALIDATION.md" target="_blank" rel="noopener">查看验证记录</a> · <a href="browser-validation-results.json" target="_blank" rel="noopener">查看原始浏览器报告</a> · <a href="layout-validation-results.json" target="_blank" rel="noopener">查看物品堆布局报告</a></p>' +
  '<p>这些结果来自桌面浏览器模拟触摸，尚未做实体 iOS / Android 或平台内实机验收；也没有玩家留存或收入数据。首关仍待你实际试玩后决定通过或退回。</p></section>';

const $ = id => document.getElementById(id);
let activeId = location.hash.slice(1);
if (!PROPOSALS.some(proposal => proposal.id === activeId)) activeId = 'gameplay';
const state = { schema: 1, reviews: {}, history: [], appliedDecisions: [] };
let draftTimer;
let toastTimer;
let storageFailed = false;
const draftKey = proposal => proposal.id + ':' + proposal.version;
const currentProposal = () => PROPOSALS.find(proposal => proposal.id === activeId);
function reviewFor(proposal) {
  const key = draftKey(proposal);
  if (!state.reviews[key]) state.reviews[key] = { status: 'pending', feedback: '', checked: [], decidedAt: null };
  return state.reviews[key];
}
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
  if (saved && saved.schema === 1 && saved.reviews && Array.isArray(saved.history)) {
    for (const proposal of PROPOSALS) {
      const review = saved.reviews[draftKey(proposal)];
      if (review && Object.hasOwn(LABELS, review.status) && typeof review.feedback === 'string' && Array.isArray(review.checked)) {
        state.reviews[draftKey(proposal)] = {
          status: review.status, feedback: review.feedback.slice(0, 10000),
          checked: review.checked.filter(index => Number.isInteger(index) && index >= 0 && index < proposal.criteria.length),
          decidedAt: Number.isFinite(Date.parse(review.decidedAt)) ? review.decidedAt : null,
          approvalSource: review.approvalSource === 'history-summary' ? 'history-summary' : null
        };
      }
    }
    state.appliedDecisions = Array.isArray(saved.appliedDecisions) ? saved.appliedDecisions.filter(item => typeof item === 'string') : [];
    state.history = saved.history.filter(item => item && typeof item.title === 'string' && typeof item.action === 'string' && typeof item.feedback === 'string' && (Number.isFinite(Date.parse(item.time)) || (item.source === 'history-summary' && item.time === null))).slice(-100);
  }
} catch (error) { storageFailed = true; }


// 历史要点支持原三项通过，不推断原批准时间，也不代替首关验收。
const HISTORY_APPROVAL_ID = 'history-summary-direction-v3-v2-v2';
const LEGACY_APPROVAL_ID = 'chat-approval-2026-12-03-direction-v3-v2-v2';
const approvalNote = '来源：用户提供的历史要点；三项方向已通过，已同意制作第一关。原批准时间与逐字原话未提供。';
let approvalRecordChanged = false;
if (state.appliedDecisions.includes(LEGACY_APPROVAL_ID)) {
  for (const proposal of PROPOSALS.filter(item => item.id !== 'firstplay')) {
    const review = reviewFor(proposal);
    const inventedNote = '对话确认：开始吧 都通过了';
    if (review.feedback === inventedNote || review.feedback.endsWith('\n\n' + inventedNote)) {
      review.feedback = review.feedback === inventedNote ? approvalNote : review.feedback.slice(0, -inventedNote.length - 2) + '\n\n' + approvalNote;
      if (review.decidedAt === '2026-12-03') review.decidedAt = null;
      review.approvalSource = 'history-summary';
    }
  }
  state.history = state.history.map(item => item.action === '已通过（对话确认）' && item.feedback === '用户原话：开始吧 都通过了。仅批准方向和首关制作。' ? {...item, action: '已通过（历史确认）', feedback: approvalNote, time: null, source: 'history-summary'} : item);
  state.appliedDecisions = state.appliedDecisions.filter(id => id !== LEGACY_APPROVAL_ID);
  if (!state.appliedDecisions.includes(HISTORY_APPROVAL_ID)) state.appliedDecisions.push(HISTORY_APPROVAL_ID);
  approvalRecordChanged = true;
}
if (!state.appliedDecisions.includes(HISTORY_APPROVAL_ID)) {
  for (const proposal of PROPOSALS.filter(item => item.id !== 'firstplay')) {
    const review = reviewFor(proposal);
    review.status = 'approved';
    review.checked = proposal.criteria.map((item, index) => index);
    review.decidedAt = null;
    review.approvalSource = 'history-summary';
    review.feedback = review.feedback ? review.feedback + '\n\n' + approvalNote : approvalNote;
    state.history.push({ id: proposal.id, title: proposal.title, version: proposal.version, action: '已通过（历史确认）', feedback: approvalNote, time: null, source: 'history-summary' });
  }
  state.appliedDecisions.push(HISTORY_APPROVAL_ID);
  approvalRecordChanged = true;
}
// 修正早期自动记录的条目编号，不改动用户后续审核决定。
for (const review of Object.values(state.reviews)) {
  if (review.approvalSource !== 'history-summary') continue;
  const corrected = review.feedback.replace(/来源：用户提供的历史要点第 [78] 项；/g, '来源：用户提供的历史要点；');
  if (corrected !== review.feedback) { review.feedback = corrected; approvalRecordChanged = true; }
}
for (const item of state.history) {
  if (item.source !== 'history-summary') continue;
  const corrected = item.feedback.replace(/来源：用户提供的历史要点第 [78] 项；/g, '来源：用户提供的历史要点；');
  if (corrected !== item.feedback) { item.feedback = corrected; approvalRecordChanged = true; }
}
if (approvalRecordChanged) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (error) { storageFailed = true; }
}

function notify(message) {
  clearTimeout(toastTimer);
  $('toast').textContent = message;
  $('toast').hidden = false;
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 3000);
}
function persist(silent = true) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    storageFailed = false;
    $('storageNote').classList.remove('storage-warning');
    $('storageNote').textContent = '决定保存在当前浏览器，不会自动发到对话。请导出记录或把意见发给我。';
    return true;
  } catch (error) {
    storageFailed = true;
    $('storageNote').classList.add('storage-warning');
    $('storageNote').textContent = '无法写入浏览器。当前意见尚未持久保存，请立即导出记录；刷新会丢失。';
    if (!silent) notify('本地保存失败，请导出记录');
    return false;
  }
}
function captureDraft() {
  const proposal = currentProposal();
  const review = reviewFor(proposal);
  if (review.status !== 'pending') return;
  review.feedback = $('feedback').value.slice(0, 10000);
  review.checked = [...$('criteriaList').querySelectorAll('input:checked')].map(input => Number(input.value));
}
function formatTime(value) {
  if (!value) return '历史确认（原时间未提供）';
  if (value && value.length === 10) return value + '（对话）';
  return new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(value));
}
function renderNavigation() {
  $('proposalNav').replaceChildren();
  PROPOSALS.forEach((proposal, index) => {
    const link = document.createElement('a');
    link.href = '#' + proposal.id;
    link.className = 'nav-item' + (proposal.id === activeId ? ' active' : '');
    if (proposal.id === activeId) link.setAttribute('aria-current', 'page');
    const title = document.createElement('strong');
    const number = document.createElement('span');
    number.className = 'nav-number';
    number.textContent = String(index + 1).padStart(2, '0');
    title.append(number, document.createTextNode(proposal.title));
    const status = document.createElement('span');
    const review = reviewFor(proposal);
    status.className = 'state ' + review.status;
    status.textContent = LABELS[review.status];
    link.append(title, status);
    $('proposalNav').append(link);
  });
  const directions = PROPOSALS.filter(proposal => proposal.id !== 'firstplay');
  const approved = directions.filter(proposal => reviewFor(proposal).status === 'approved').length;
  $('approvedCount').textContent = approved + ' / ' + directions.length + ' 项方向通过';
  const all = approved === directions.length;
  const acceptance = reviewFor(PROPOSALS.find(item => item.id === 'firstplay')).status;
  $('projectState').textContent = !all ? '方向需要重新审核' : acceptance === 'approved' ? '首关已验收' : acceptance === 'returned' ? '首关退回修改' : '首关已制作，待你验收';
  $('projectState').classList.toggle('ready', all);
  $('nextGate').textContent = !all ? '先处理重新打开的方向审核，首关保留供参考。' : acceptance === 'approved' ? '首关已获你验收。可以继续安排旋转解题与新规则关卡；尚未自动开始后续制作。' : acceptance === 'returned' ? '请按你的退回意见修改首关，再交你验收。其余关卡等待首关达到要求。' : '打开第一关实际试玩，在“首关体验验收”里通过或退回。先看清楚、操作顺手，再决定扩展内容。';
  $('gateSteps').replaceChildren();
  ['已完成：方向与画面审核', '当前：第一关完整体验验收', '之后：扩展关卡、验证体验'].forEach((text, index) => {
    const node = document.createElement('div');
    node.className = 'gate-step' + (index === (!all ? 0 : acceptance === 'approved' ? 2 : 1) ? ' current' : '');
    node.textContent = text;
    $('gateSteps').append(node);
  });
}

function renderHistory() {
  $('historyList').replaceChildren();
  if (!state.history.length) {
    const empty = document.createElement('p');
    empty.className = 'history-empty';
    empty.textContent = '还没有新的审核决定。首关体验等待你验收。';
    $('historyList').append(empty);
    return;
  }
  [...state.history].reverse().forEach(item => {
    const row = document.createElement('div');
    row.className = 'history-row';
    const time = document.createElement('time');
    if (item.time) time.dateTime = item.time;
    time.textContent = formatTime(item.time);
    const body = document.createElement('div');
    body.append(document.createTextNode(item.title + ' ' + item.version + ' · ' + item.action));
    if (item.feedback) {
      const comment = document.createElement('p');
      comment.textContent = item.feedback;
      body.append(comment);
    }
    row.append(time, body);
    $('historyList').append(row);
  });
}
function render() {
  const proposal = currentProposal();
  const review = reviewFor(proposal);
  document.title = proposal.title + ' · 方案审核';
  $('proposalMeta').textContent = proposal.version + (proposal.id === 'firstplay' ? ' · 首关交付 · ' : ' · 方向提案原文 · ') + proposal.date;
  $('proposalTitle').textContent = proposal.title;
  $('proposalState').textContent = LABELS[review.status];
  $('proposalState').className = 'state ' + review.status;
  $('proposalContent').innerHTML = proposal.content;
  $('decisionVersion').textContent = proposal.version;
  $('criteriaList').replaceChildren();
  proposal.criteria.forEach((criterion, index) => {
    const label = document.createElement('label');
    label.className = 'criterion';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.value = index;
    input.checked = review.checked.includes(index);
    label.append(input, document.createTextNode(criterion));
    $('criteriaList').append(label);
  });
  $('feedback').value = review.feedback;
  $('feedback').maxLength = 10000;
  $('reviewError').hidden = true;
  const decided = review.status !== 'pending';
  $('reviewForm').hidden = decided;
  $('decidedActions').hidden = !decided;
  $('decisionSummary').hidden = !decided;
  $('decisionSummary').textContent = decided ? LABELS[review.status] + ' · ' + (review.decidedAt ? formatTime(review.decidedAt) : review.approvalSource === 'history-summary' ? '历史确认，原时间未提供' : '') + (review.feedback ? '\n\n你的意见：\n' + review.feedback : '\n\n本项没有附加意见。') : '';
  renderNavigation();
  renderHistory();
  if (storageFailed) {
    $('storageNote').classList.add('storage-warning');
    $('storageNote').textContent = '本地存储不可用或记录读取失败。请导出审核记录，避免刷新丢失。';
  }
}
function decide(status) {
  captureDraft();
  const proposal = currentProposal();
  const review = reviewFor(proposal);
  if (review.status !== 'pending') return;
  const feedback = review.feedback.trim();
  if (status === 'returned' && !feedback) {
    $('reviewError').textContent = '请写明退回原因，我才能按意见修改。';
    $('reviewError').hidden = false;
    $('feedback').focus();
    return;
  }
  if (status === 'approved' && review.checked.length !== proposal.criteria.length) {
    $('reviewError').textContent = '请先确认本项的三条审核要点，再通过。';
    $('reviewError').hidden = false;
    return;
  }
  review.status = status;
  review.feedback = feedback;
  review.decidedAt = new Date().toISOString();
  state.history.push({ id: proposal.id, title: proposal.title, version: proposal.version, action: LABELS[status], feedback, time: review.decidedAt });
  state.history = state.history.slice(-100);
  const saved = persist();
  render();
  notify(saved ? proposal.title + '已' + (status === 'approved' ? '通过' : '退回，修改意见已保存') : '决定已记录在本页，请立即导出');
}
window.addEventListener('hashchange', () => {
  captureDraft();
  persist();
  const next = location.hash.slice(1);
  activeId = PROPOSALS.some(proposal => proposal.id === next) ? next : 'gameplay';
  render();
});
$('criteriaList').addEventListener('change', () => { captureDraft(); persist(); });
$('feedback').addEventListener('input', () => { clearTimeout(draftTimer); captureDraft(); draftTimer = setTimeout(() => persist(), 300); });
$('saveNote').addEventListener('click', () => { captureDraft(); if (persist(false)) notify('修改意见草稿已保存，还没有做出审核决定'); });
$('approveProposal').addEventListener('click', () => decide('approved'));
$('returnProposal').addEventListener('click', () => decide('returned'));
$('reopenProposal').addEventListener('click', () => {
  const proposal = currentProposal();
  const review = reviewFor(proposal);
  state.history.push({ id: proposal.id, title: proposal.title, version: proposal.version, action: '重新审核', feedback: '', time: new Date().toISOString() });
  review.status = 'pending';
  review.checked = [];
  review.decidedAt = null;
  persist();
  render();
  notify('已恢复为待审核，之前的决定保留在记录里');
});
window.addEventListener('pagehide', () => { captureDraft(); try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (error) { /* 无法持久保存时，页面已提示导出。 */ } });
$('exportReview').addEventListener('click', () => {
  captureDraft();
  persist();
  const lines = ['# 快递游戏方案审核记录', '', '导出时间：' + new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', dateStyle: 'medium', timeStyle: 'short' }).format(new Date()), '',
    '此文件记录本地审核操作，以及用户提供的历史要点所记载的方向通过（原批准时间与逐字原话未提供）。首关已制作，首关验收与后续安排以各自状态为准。', ''];
  for (const proposal of PROPOSALS) {
    const review = reviewFor(proposal);
    lines.push('## ' + proposal.title + ' ' + proposal.version, '', '状态：' + LABELS[review.status], '', '提案：' + proposal.subtitle, '', '审核要点：');
    proposal.criteria.forEach((text, index) => lines.push('- [' + (review.checked.includes(index) ? 'x' : ' ') + '] ' + text));
    lines.push('', '你的意见：', review.feedback || '（未填写）', '');
  }
  lines.push('## 操作记录', '');
  if (!state.history.length) lines.push('（尚无审核操作）');
  for (const item of state.history) lines.push('- ' + (item.time || '历史确认，原时间未提供') + ' | ' + item.title + ' ' + item.version + ' | ' + item.action + (item.feedback ? ' | ' + item.feedback.replace(/\n/g, ' / ') : ''));
  const url = URL.createObjectURL(new Blob(['\ufeff' + lines.join('\n')], { type: 'text/markdown;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = '方案审核记录.md';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  notify('审核记录已导出。发到对话后，我才能据此继续修改。');
});
render();
