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
  "version": "V3",
  "date": "2026-12-04",
  "subtitle": "第一单《从空箱开始》：真实 3D 物件、碰撞翻滚与拖拽，等待你实际体验。",
  "criteria": [
    "开局是空箱；托盘中的四件立体物件可以抓取、碰撞、堆叠和晃动，被挡住时也可用名称按钮选中。",
    "四件都能旋转，长伞转竖可装入；取出、撤销、暂停、通关和重玩顺畅。",
    "已实际试玩这一版，画面和操作达到继续制作的要求。"
  ],
  "content": "<p class=\"proposal-intro\">从物品堆里拿起，<br>让一箱东西，刚刚好。</p><div class=\"decision-excerpt\"><a class=\"button primary play-build-link\" href=\"game.html\">打开 3D 首关试玩</a><p>V3 · 真实物件与物理翻滚 · 待你实际体验</p></div><section class=\"content-section\"><h3>这次可以试什么</h3><ul class=\"outline-list\"><li>按“晃一晃”，看四件物件碰撞、翻滚和重新堆叠，每次摆放由物理模拟产生。</li><li>在托盘内抓起、挪动、放下；拿走支撑物，上方物件会接着往下落。</li><li>物件被挡住时，用底部名称选中，再点箱内落点或旋转。</li><li>拖出托盘时显示俯视落点，箱内沿用四乘四格子；三处使用同一套造型。</li><li>取出、撤销、暂停、刷新续玩与封箱重玩保留；晃动和整理不计步。</li></ul></section><section class=\"content-section\"><h3>实现范围</h3><p>待装区是本地 3D 模型和真实刚体模拟，包含重力、支撑、碰撞、摩擦与翻滚。硬物相互推开；没有软体压扁变形或手机摇晃感应。装箱继续按格子解谜。3D 不可用时可回到平面模式继续玩。</p><p>静止后停止连续模拟与渲染；切后台和暂停会停止运动。资源与开源引擎已内置，没有付费素材、账号或外部网络服务。</p></section><section class=\"content-section\"><h3>制作状态</h3><p>当前交付首关 V3。本地测试不代替你的实际体验；新版本保持待验收。后续关卡、广告、平台发布仍未开始。</p></section>"
});

// 测试结果与审核决定分开保存；浏览器验证通过不代表用户已验收。
const firstplayProposal = PROPOSALS.find(proposal => proposal.id === 'firstplay');
firstplayProposal.content += "<section class=\"content-section\"><h3>2026-12-04 · 3D 体验验证</h3><p>本机 Edge 158 隔离浏览器：真实物理碰撞、休眠、随机晃动、触摸抓放、横竖伞装入与拖出、取出和撤销、暂停、四步通关重玩、桌面鼠标、键盘、本地 HTML 与平面兼容检查通过。连续七次随机晃动无越界、数值异常或实体丢失。页面脚本错误、失败和外部资源请求均为 0。</p><table class=\"plain-table\"><thead><tr><th>测试视口</th><th>操作栏位置</th></tr></thead><tbody><tr><td>320 × 568</td><td>保留滚动</td></tr><tr><td>360 × 640</td><td>保留滚动</td></tr><tr><td>360 × 740</td><td>首屏可见</td></tr><tr><td>390 × 844</td><td>首屏可见</td></tr><tr><td>430 × 932</td><td>首屏可见</td></tr><tr><td>1440 × 1000</td><td>首屏可见</td></tr><tr><td>800 × 500</td><td>矮屏保留滚动</td></tr></tbody></table><p>七种窗口均无横向溢出，名称快捷按钮高度至少 44px。物件遮挡由 3D 深度决定，可用名称选取；不再沿用旧版“每件中心都可直接命中”结论。</p><p><a href=\"VALIDATION.md\" target=\"_blank\" rel=\"noopener\">查看验证记录</a> · <a href=\"physics3d-validation-results.json\" target=\"_blank\" rel=\"noopener\">查看 3D 原始结果</a></p><p>尚未做实体 iOS / Android、微信、抖音或快手内实机验收，也没有真人留存和收益数据。当前等待你实际试玩；自动测试不会替你批准。</p></section>";

PROPOSALS.push({
  id: 'secondplay', title: '第二关体验验收', version: 'V2', date: '2026-12-04',
  subtitle: '第二单《周末大打包》：七件物品、三件新模型，L形缺口拼合与二十格满箱。',
  criteria: [
    '新相机、两本书和L形积木加入后，数量、形状与拼合策略都有实质变化。',
    '只显示剩余数量，直接从托盘操作物品；切关、旋转、撤销、重玩与续玩顺畅。',
    '已实际玩过第二关，难度、画面和操作达到继续制作的要求。'
  ],
  content: '<p class="proposal-intro">七件东西一起带走，<br>这一箱，不留空格。</p>' +
    '<div class="decision-excerpt"><a class="button primary play-build-link" href="game.html?level=2">打开第二关试玩</a><p>第一关已在对话中通过，本关等待实际体验。</p></div>' +
    '<section class="content-section"><h3>根据实际反馈重做</h3><p>原窄箱方案已退回。新第二关改为五列四行，物品从四件增至七件；新增小相机（1格）、两本书（2格）和L形积木（3格），七件合计占满二十格。至少有一次旋转才能完成。</p><p>积木按真实L形占位，缺口能拼入小物件，装箱按实际占格检测。新物件均有原创3D模型、刚体与平面兼容图。托盘开局分散摆放，每件可直接拿起；已移除物品名称标签按钮，只显示剩余数量。</p></section>' +
    '<section class="content-section"><h3>两单连起来玩</h3><ul class="outline-list"><li>第一关封箱后可直接接第二单。</li><li>点击上方订单编号，或暂停后换单；每单各自保存进度、撤销历史和托盘摆放。</li><li>第二单有自己的逐步提示，主动点开才显示。</li><li>两关都可以重玩，不加倒计时、体力和广告。</li></ul></section>' +
    '<section class="content-section"><h3>设计验证与后续规划</h3><p>七件放入，加一次旋转，存在八步通关解。一组落点的5040种装入顺序均已用规则验证；完全不旋转的落点搜索无解。托盘直接触摸、缺口拼入、撤销、续玩和手机窗口检查见 <a href="VALIDATION.md" target="_blank" rel="noopener">验证说明</a>。</p><p><a href="LEVEL-DESIGN.md" target="_blank" rel="noopener">查看前十关递进规划</a>：第三关《出门露营》已交付可玩版；第四关及以后为规划。</p></section>'
});

firstplayProposal.subtitle = '第一单《从空箱开始》：2026-12-04 已在对话中通过，继续第二关制作。';
firstplayProposal.content = firstplayProposal.content.replaceAll('href="game.html"', 'href="game.html?level=1"').replaceAll('待你实际体验', '已在对话中通过').replaceAll('新版本保持待验收。后续关卡、广告、平台发布仍未开始。', '首关已在对话中通过，第二关已制作供体验。广告与平台发布尚未开始。').replaceAll('当前等待你实际试玩；自动测试不会替你批准。', '第一关依据你的实际对话反馈通过；第二关等待实际试玩。');

// 本轮反馈后的操作说明，以当前直接拾取版本为准。
firstplayProposal.criteria[0] = '空箱开局，直接从托盘抓取四件3D物品，剩余数量清楚，晃动与碰撞可用。';
firstplayProposal.content = firstplayProposal.content.replace('物件被挡住时，用底部名称选中，再点箱内落点或旋转。', '已移除底部物品标签，直接从托盘拿起；被挡住时可先取上层或在托盘内整理。').replace('名称快捷按钮高度至少 44px。物件遮挡由 3D 深度决定，可用名称选取；不再沿用旧版“每件中心都可直接命中”结论。', '本轮已移除物品标签，初始摆放重新分散，每件有直接拾取位置。晃动后的遮挡由3D深度决定，可整理或先取上层物件。');
PROPOSALS.find(item => item.id === 'gameplay').content += '<section class="content-section"><h3>2026-12-04 更新</h3><p>原窄箱第二关已退回。当前前两关为《从空箱开始》四件、《周末大打包》七件。后续物品与约束递进见 <a href="LEVEL-DESIGN.md" target="_blank" rel="noopener">前十关规划</a>，早期三关构想不再作为当前排期。</p></section>';

PROPOSALS.push({
  id: 'release', title: '个人发布准备', version: 'V1', date: '2026-12-04',
  subtitle: '已确认纯个人，有微信和抖音号；建议先核对抖音个人路线，继续按零新增现金支出推进。',
  criteria: [
    '同意先核对抖音个人开发者资格和材料，微信作为后续候选。',
    '开发与材料准备继续按零新增现金支出推进；收费项目先列清楚，不购买代办。',
    '平台适配、真实手机体验、资质与广告资格逐项验证后，再准备正式发布。'
  ],
  content: '<p class="proposal-intro">按个人身份推进，<br>先把能发布、能结算的路径走清楚。</p>' +
    '<div class="decision-excerpt"><strong>当前建议：先核对抖音个人小游戏路线。</strong><p>你已确认纯个人，有微信和抖音号。普通账号已有；开发者账号与个人认证状态尚未核实。这里的路线等待你审核，首发平台尚未确定。</p></div>' +
    '<section class="content-section"><h3>现在的进度</h3><dl class="short-spec"><dt>主体</dt><dd>已确认：个人；微信号、抖音号已有。</dd><dt>游戏</dt><dd>浏览器两关可玩；首关通过，第二关七件版待实际体验；固定托盘不随件数扩容。</dd><dt>平台</dt><dd>未核实开发者认证；平台工程、真实手机验收、提审与广告接入尚未完成。</dd><dt>预算</dt><dd>本轮新增现金支出0元；全流程免费尚未验证。</dd><dt>核对日期</dt><dd>2026-12-04 · Asia/Shanghai。</dd></dl></section>' +
    '<section class="content-section"><h3>你现在只需完成这一步</h3><ol class="outline-list"><li>在电脑打开下方抖音开放平台入口，用现有抖音号登录或注册。</li><li>进入账号中心查看身份认证，按真实身份选择<strong>个人</strong>。已有认证则查看实际状态。</li><li>在官方后台由本人填写认证资料。完成后在对话告诉我“个人认证通过”或页面提示即可；遇到收费先保留要求和金额。</li></ol><p><a class="button" href="https://partner.open-douyin.com/console" target="_blank" rel="noopener noreferrer">打开抖音开放平台</a></p><p>身份证、手机号、银行卡和验证码只在官方后台填写；本审核台不收集这些资料。</p></section>' +
    '<section class="content-section"><h3>为什么优先核对抖音</h3><p>官方入驻资料明确个人可创建小游戏；官方结算指南包含个人开发者的小游戏广告收入，个人无需提供发票，提现时按平台规则扣税。已有个人结算路径，但你的账号是否可发布、可开通广告，仍要实际核实。</p><p>抖音资质规范包含软著真实性、权利人与主体、游戏名称匹配等要求。认证、资质、备案、版本审核和广告资格都要逐项处理，登录账号后还不能直接上线赚钱。官方免费自办软著途径与认证费用目前未核实。</p><p>微信保留为候选；本轮不要求办理企业号、营业执照或购买代办服务。</p></section>' +
    '<section class="content-section"><h3>下一步做什么、由谁做</h3><table class="plain-table"><thead><tr><th>事项</th><th>交付与完成条件</th></tr></thead><tbody><tr><td>你 · 个人认证</td><td>在官方后台核对身份与认证结果，告知状态即可。待核实。</td></tr><tr><td>我 · 发布材料</td><td>按实际账号列出软著、备案、名称图标与截图要求，核实零预算路线。资料核对进行中。</td></tr><tr><td>我 · 平台首关</td><td>复用解谜规则、模型与素材，适配画布界面、触摸、存档与切后台恢复。待开始；开发者工具和实体手机均须可玩。</td></tr><tr><td>你我 · 内容体验</td><td>第二关实际体验后处理意见，再补一关有不同解法特点的内容；记录真实试玩反馈。待验收。</td></tr><tr><td>我 · 广告接入</td><td>取得广告资格后制作主动请求提示的激励入口，验证奖励回调与广告不可用时的体验。未开始。</td></tr></tbody></table><p>正式提交前保留你的审核。通过本项仅表示同意制作路线，不会把个人认证、备案、版本审核或广告资格标成通过。</p></section>' +
    '<section class="content-section"><h3>依据与完整记录</h3><p><a href="https://partner.open-douyin.com/docs/resource/zh-CN/mini-game/guide/minigame/register" target="_blank" rel="noopener noreferrer">官方注册与入驻</a> · <a href="https://partner.open-douyin.com/docs/resource/zh-CN/developer/join/join-into-developer-platform" target="_blank" rel="noopener noreferrer">个人主体资料</a> · <a href="https://partner.open-douyin.com/docs/resource/zh-CN/mini-game/guide/business-guide/revenue/introduction/douyin-games-guide" target="_blank" rel="noopener noreferrer">个人广告收入结算</a> · <a href="https://partner.open-douyin.com/docs/resource/zh-CN/mini-game/operation1/norms/credential-norms-for-mini-game" target="_blank" rel="noopener noreferrer">小游戏资质规范</a></p><p><a href="RELEASE-PREP.md" target="_blank" rel="noopener">完整发布准备</a> · <a href="release-readiness.json" target="_blank" rel="noopener">项目状态快照</a> · <a href="game.html?level=2">继续体验第二关</a></p><p>本页显示已整理的项目状态，不自动读取你的平台后台。审核意见仍保存在当前浏览器，导出记录或在对话反馈后再按意见更新。</p></section>'
});

// 保留原提案与用户的审批；最新安排作为对附加意见的回应展示。
const releaseProposal = PROPOSALS.find(proposal => proposal.id === 'release');
const originalReleaseContent = releaseProposal.content;
releaseProposal.subtitle = '已按审核意见调整：先完善游戏、准备适配与材料；个人认证后置到需要账号的联调及发布前。';
releaseProposal.content = '<p class="proposal-intro">可以往后放。<br>现在继续做游戏，个人认证后续再办。</p>' +
  '<section class="content-section"><h3>你的意见 · 已读取</h3><div class="decision-excerpt">那啥我现在登陆不上抖音个人开发平台 这步能不能往后稍稍<br>还是说必须有这步？ 因为我开着代理 所以进不去</div><p>原V1提案的通过与附加意见保留。以下是按意见调整后的顺序，不要求你重新审批同一安排。</p></section>' +
  '<section class="content-section"><h3>我的答复</h3><p><strong>个人认证可以后置，不影响当前本地制作。</strong>关卡、模型、操作手感、画面、规则整理、平台适配代码和提审材料草稿都能先准备。之前把账号认证列成你现在必须完成的一步，顺序卡得太早，已调整。</p><p>等到需要绑定你名下的小游戏、进行依赖真实账号和AppID的联调、上传提审及广告开通时，再完成对应的认证与权限核实。账号相关步骤暂时待办；正式发布仍要走平台流程。</p><p>你反馈当前开着代理无法登录。这里按登录暂不可用处理，尚未排查网络原因；不需要为了继续开发现在就更改网络设置。</p></section>' +
  '<section class="content-section"><h3>接下来的实际顺序</h3><table class="plain-table"><thead><tr><th>顺序</th><th>工作与交付</th></tr></thead><tbody><tr><td>1 · 继续游戏</td><td>第三关设计已通过，可玩版已交付；继续收集第二关与第三关的实际体验意见，改善拿取、旋转与遮挡手感。</td></tr><tr><td>2 · 准备移植</td><td>整理可复用规则、模型和素材，准备画布界面、触摸、存档、生命周期的适配。先完成不依赖账号的代码，不用占位AppID声称平台验收。</td></tr><tr><td>3 · 整理材料</td><td>名称、图标、简介、实际截图、资源许可与隐私说明先准备；账号相关信息和证件由本人后续在官方后台填写。</td></tr><tr><td>4 · 再办认证</td><td>网络方便或进入账号联调阶段时，再登录核实个人认证，取得对应AppID；确认实际资质、备案及费用要求。</td></tr><tr><td>5 · 联调和提审</td><td>完成平台与真实手机验证，核实资质备案和广告权限，再准备提交及广告测试。</td></tr></tbody></table><p>前3项可先推进。个人认证暂缓，不占当前开发的先后顺序；继续按新增现金支出0元安排。</p></section>' +
  '<section class="content-section"><h3>当前状态</h3><dl class="short-spec"><dt>发布路线</dt><dd>V1已在审核台通过，附加意见已回应；当前调整为先制作、认证后置。</dd><dt>游戏</dt><dd>三关可玩；首关已通过，第二关七件版与第三关成品待体验。第三关设计已通过。</dd><dt>移植准备</dt><dd>独立规则实例、注入式存档接口已接入；画布UI、触摸与生命周期平台适配待做。</dd><dt>账号</dt><dd>个人主体与普通微信、抖音号已确认；开发者认证暂缓，未核实通过。</dd><dt>发布广告</dt><dd>未提交、未公开发布、未接广告。</dd></dl><p><a href="#thirdplay">查看第三关验收项</a> · <a href="game.html?level=3">体验第三关</a> · <a href="RELEASE-PREP.md" target="_blank" rel="noopener">查看最新制作安排</a> · <a href="release-readiness.json" target="_blank" rel="noopener">项目状态快照</a></p></section>' +
  '<details class="content-section"><summary>原V1提案与官方依据（顺序以本页最新安排为准）</summary>' + originalReleaseContent + '</details>';

PROPOSALS.push({
  id: 'thirdplan', title: '第三关设计审核', version: 'V1', date: '2026-12-04',
  subtitle: '《出门露营》：新水壶、T形灯、固定冰袋；五列四行，七件可移动物品。',
  criteria: [
    '同意第三关用水壶、T形露营灯与固定冰袋形成新的拼装思考。',
    '接受预览中的物件造型与占格；仍直接拿物件，不加底部名称按钮。',
    '同意按本方案制作可玩第三关；成品还要单独体验验收。'
  ],
  content: '<p class="proposal-intro">冰袋已经贴好了，<br>这次得绕着它，装下一趟小旅行。</p>' +
    '<div class="decision-excerpt"><strong>推荐这一版：</strong>继续使用第二关的5 × 4纸箱和七件待装数量。礼盒、长伞换成保温水壶与T形露营灯，增加一格固定冰袋。变化来自轮廓和占位。当前交付设计、平面画稿与规则验证，3D模型和正式关卡待制作。</div>' +
    window.ParcelProposalView.render() +
    '<section class="content-section"><h3>这一关具体多了什么</h3><ol class="outline-list"><li><strong>先观察固定占位：</strong>冰袋从开局就在箱内，封条清楚标为“已固定”；点它只说明原因，不计步，也不允许拿出或旋转。</li><li><strong>再安排长条：</strong>三格水壶加入后，要为它留连续空间；一条长边摆得太早，可能挤掉蛋糕的2 × 2位置。</li><li><strong>让缺口相互拼合：</strong>T形灯的两处空角与L形积木、书和相机组合；继续支持撤销与拿出重新摆。</li><li><strong>全部装完照常封箱：</strong>剩余数只统计七件待装，固定冰袋不当作第八件任务；不加倒计时或强制广告。</li></ol></section>' +
    '<section class="content-section"><h3>与第二关的差异</h3><table class="plain-table"><thead><tr><th>项目</th><th>第三关方案</th></tr></thead><tbody><tr><td>物品</td><td>保留蛋糕、鞋盒、书、相机、L形积木；新增三格水壶与四格T形灯，共七件。</td></tr><tr><td>空间</td><td>箱子维持5 × 4；第二行第二列固定冰袋占1格，其余七件合计19格，刚好填满。</td></tr><tr><td>新思考</td><td>围绕固定物安排大件，让T形与L形的缺口拼起来；难度不是单靠增加件数。</td></tr><tr><td>托盘</td><td>沿用固定尺寸和最多两层；方案尺寸在四种可用宽度、四种朝向下均能排入两层，3D遮挡和真机拿取待成品验证。</td></tr></tbody></table></section>' +
    '<section class="content-section"><h3>已经做出的验证</h3><p>独立方案规则中已实现固定占位碰撞；T形按四个实际格子检测，四个朝向的缺口均可拼入小相机。完全不旋转时搜索无解；存在一次旋转、八步完成的解，参考落点的5040种装入顺序通过验证。</p><p>正式试玩仍只有两关。本方案没有写入玩家订单列表或通关存档，3D模型、刚体及真实手机体验还没有完成。<a href="third-proposal-results.json" target="_blank" rel="noopener">查看方案规则验证</a></p></section>' +
    '<section class="content-section"><h3>移植准备也已推进</h3><p>规则支持创建独立实例，方案验证与正式订单分开；装箱进度、撤销历史与3D托盘存档统一接到注入式存储接口。网页仍可本地运行，原键名和旧首关存档保持兼容。这是通用代码准备，平台工程和AppID联调仍待后续。</p><p><a href="PLATFORM-PREP.md" target="_blank" rel="noopener">查看移植准备与剩余工作</a> · <a href="game.html?level=2">体验现有第二关</a></p></section>'
});

const thirdPlan = PROPOSALS.find(proposal => proposal.id === 'thirdplan');
thirdPlan.content = '<div class="decision-excerpt"><strong>设计已通过：</strong>2026-12-04 你已在审核台通过V1设计。本页保留当时的方案；第三关现已交付试玩，成品验收单独进行。<a href="game.html?level=3">打开第三关</a> · <a href="#thirdplay">查看成品验收</a></div><details class="content-section"><summary>查看已通过的V1设计原文与平面画稿</summary>' + thirdPlan.content + '</details>';
PROPOSALS.push({
  id: 'thirdplay', title: '第三关体验验收', version: 'V1', date: '2026-12-04',
  subtitle: '《出门露营》可玩交付：3D水壶、T形灯与固定冰袋，七件填满一箱。',
  criteria: [
    '水壶和T形灯容易辨认；能直接从托盘拿起、旋转和拖进纸箱。',
    '冰袋的固定提示清楚；T形灯和积木的空角可以拼入物品，操作符合轮廓。',
    '拿出、撤销、刷新续玩与三关切换正常；全部装好能封箱，体验可以继续制作。'
  ],
  content: '<p class="proposal-intro">冰袋固定好了。<br>带上灯和水壶，出门露营。</p>' +
    '<p><a class="primary-link" href="game.html?level=3">开始第三关试玩 →</a></p>' +
    '<section class="content-section"><h3>这次交付了什么</h3><p>纸箱保持5 × 4格，共七件待装。保留蛋糕、鞋盒、书、相机和L形积木，新增三格水壶与四格T形露营灯。冰袋从开局固定在第二行第二列，点它可看说明，不计步、不算第八件任务。</p><p>新物品均有3D模型和碰撞体。T形灯的两个空角按实际轮廓判断，箱内和托盘都保留缺口；仍直接操作物品，托盘维持固定尺寸与两层上限。</p></section>' +
    '<section class="content-section"><h3>请实际试一试</h3><ol class="outline-list"><li>直接拖动水壶和灯，试试旋转及碰到冰袋时的回弹。</li><li>把小相机放进T形灯的空角，确认能直接点到、拿出。</li><li>装几件后刷新、撤销或换一关再回来，查看进度是否保留。</li><li>装完七件后查看封箱和重玩；觉得不顺手的地方可直接在下方填写。</li></ol></section>' +
    '<section class="content-section"><h3>验证范围</h3><p>规则验证覆盖5040种参考装入顺序和8步解；浏览器检查覆盖新模型、固定占位、直接拿放、旋转、缺口拿取、撤销、三关续玩、封箱与七种窗口尺寸。<a href="third-level-rules-results.json" target="_blank" rel="noopener">规则结果</a> · <a href="third-level-browser-results.json" target="_blank" rel="noopener">浏览器结果</a></p><p>实体手机和目标平台体验仍待验证。本项供你实际验收，不因设计通过自动勾选。个人认证继续后置，本轮新增现金支出0元。</p></section>'
});

PROPOSALS.find(item => item.id === 'gameplay').content = '<div class="decision-excerpt"><strong>2026-12-05 · 十关试玩已制作：</strong>第四至第十关加入重复实例、粉色积木、茶罐、杯子与固定角落包裹。音效、个人最好成绩、画面模式和本地记录可在暂停菜单体验。新增成品待实际体验，原审核记录保留。<a href="game.html?level=4">试玩第四关起 →</a> · <a href="LEVEL-DESIGN.md">查看十关内容</a></div>' + PROPOSALS.find(item => item.id === 'gameplay').content;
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
          approvalSource: ['history-summary', 'conversation', 'review-console'].includes(review.approvalSource) ? review.approvalSource : null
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
  for (const proposal of PROPOSALS.filter(item => ['gameplay', 'visual', 'delivery'].includes(item.id))) {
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
  for (const proposal of PROPOSALS.filter(item => ['gameplay', 'visual', 'delivery'].includes(item.id))) {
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
// 本次真实用户反馈只通过第一关，第二关仍单独等待体验。
const FIRST_ACCEPTANCE_ID = 'conversation-2026-12-04-firstplay-v3';
if (!state.appliedDecisions.includes(FIRST_ACCEPTANCE_ID)) {
  const review = reviewFor(firstplayProposal);
  const note = '2026-12-04 用户在对话中反馈：“可以的 可以继续下一关的设计了 或者说你觉得还有没有更好的优化？”据此通过首关体验，并授权继续第二关。';
  review.status = 'approved'; review.checked = firstplayProposal.criteria.map((_, i) => i);
  review.feedback = review.feedback ? review.feedback + '\n\n' + note : note;
  review.decidedAt = '2026-12-04'; review.approvalSource = 'conversation';
  state.history.push({ id: 'firstplay', title: firstplayProposal.title, version: 'V3', action: '已通过（对话确认）', feedback: note, time: '2026-12-04', source: 'conversation' });
  state.appliedDecisions.push(FIRST_ACCEPTANCE_ID); approvalRecordChanged = true;
}
// 真实设计批准来自审核台导出记录；成品验收保持独立，不覆盖后续重审。
const THIRD_DESIGN_ID = 'review-console-2026-12-04-thirdplan-v1';
const incorrectThirdNote = item => item.source === 'conversation' && item.id === 'thirdplan' && item.version === 'V1' && item.feedback.includes('用户在第三关设计交付后回复：“通过”');
const thirdUiDecision = [...state.history].reverse().find(item => item.id === 'thirdplan' && item.version === 'V1' && item.action === '已通过' && !['conversation', 'history-summary'].includes(item.source) && Number.isFinite(Date.parse(item.time)));
const thirdReview = reviewFor(thirdPlan);
if (thirdReview.approvalSource === 'conversation' && thirdReview.feedback.includes('用户在第三关设计交付后回复：“通过”')) {
  thirdReview.decidedAt = thirdUiDecision?.time || '2026-12-04T10:10:01.445Z';
  thirdReview.feedback = thirdUiDecision?.feedback || ''; thirdReview.approvalSource = 'review-console';
  approvalRecordChanged = true;
}
if (state.history.some(incorrectThirdNote)) {
  state.history = state.history.filter(item => !incorrectThirdNote(item)); approvalRecordChanged = true;
}
if (!state.appliedDecisions.includes(THIRD_DESIGN_ID)) {
  if (!state.history.some(item => item.id === 'thirdplan' && item.version === 'V1')) {
    const decision = { id: 'thirdplan', title: thirdPlan.title, version: 'V1', action: '已通过', feedback: '', time: '2026-12-04T10:10:01.445Z', source: 'review-console' };
    if (thirdReview.status !== 'returned') {
      thirdReview.status = 'approved'; thirdReview.checked = thirdPlan.criteria.map((_, i) => i);
      thirdReview.decidedAt = decision.time; thirdReview.feedback = ''; thirdReview.approvalSource = 'review-console';
    }
    state.history.push(decision);
  }
  state.appliedDecisions = state.appliedDecisions.filter(id => id !== 'conversation-2026-12-04-thirdplan-v1');
  state.appliedDecisions.push(THIRD_DESIGN_ID); approvalRecordChanged = true;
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
  const directions = PROPOSALS.filter(proposal => ['gameplay', 'visual', 'delivery'].includes(proposal.id));
  const approved = directions.filter(proposal => reviewFor(proposal).status === 'approved').length;
  $('approvedCount').textContent = approved + ' / ' + directions.length + ' 项方向通过';
  const all = approved === directions.length;
  const acceptance = reviewFor(PROPOSALS.find(item => item.id === 'firstplay')).status;
  const second = reviewFor(PROPOSALS.find(item => item.id === 'secondplay')).status;
  const release = reviewFor(PROPOSALS.find(item => item.id === 'release')).status;
  const thirdPlay = reviewFor(PROPOSALS.find(item => item.id === 'thirdplay')).status;
  $('projectState').textContent = !all ? '方向需要重新审核' : acceptance !== 'approved' ? '首关需要重新审核' : thirdPlay === 'approved' ? '第三关已验收' : thirdPlay === 'returned' ? '第三关退回修改' : '第三关已交付 · 待体验';
  $('projectState').classList.toggle('ready', all);
  $('nextGate').textContent = !all ? '先处理重新打开的方向审核。' : acceptance !== 'approved' ? '先处理第一关重新审核的意见。' : second === 'returned' ? '按你的第二关意见修改，再交你体验。' : second === 'approved' ? '前两关已验收，第三关《出门露营》可玩版已交付，请实际体验。' : '首关已通过。第二关与第三关成品待实际体验，可以从上方打开试玩。';
  $('gateSteps').replaceChildren();
  const steps = activeId === 'release' ? ['已完成：三关制作与独立存档接口', '当前：第二、三关实际体验', '后续：个人认证、平台联调与发布'] : ['已完成：方向与画面审核', '已完成：三关制作与浏览器验证', '当前：第二、三关实际体验'];
  const currentStep = ['thirdplan', 'thirdplay'].includes(activeId) ? 2 : activeId === 'release' ? 1 : !all ? 0 : acceptance === 'approved' ? 2 : 1;
  if (['thirdplan', 'thirdplay'].includes(activeId)) $('nextGate').textContent = thirdPlay === 'approved' ? '第三关已通过你的体验验收，可以继续下一关设计和平台适配准备。' : thirdPlay === 'returned' ? '按你对第三关的实际体验意见修改，再交付验收。' : '第三关设计已在审核台通过，可玩版本已交付。请打开《出门露营》体验，成品验收单独记录。个人认证继续后置。';
  else if (activeId === 'release') $('nextGate').textContent = release === 'returned' ? '按本项意见调整发布路线，再交你确认。' : '第三关已交付试玩，规则和存档接口已接入；继续处理体验意见，进入账号联调和发布前再核实认证。';
  if (['thirdplan', 'thirdplay'].includes(activeId)) steps.splice(0, steps.length, '已完成：V1设计通过与3D制作', '已完成：三关接入和浏览器验证', '当前：第三关实际体验验收');
  steps.forEach((text, index) => {
    const node = document.createElement('div');
    node.className = 'gate-step' + (index === currentStep ? ' current' : '');
    node.textContent = text;
    $('gateSteps').append(node);
  });
}

function renderHistory() {
  $('historyList').replaceChildren();
  if (!state.history.length) {
    const empty = document.createElement('p');
    empty.className = 'history-empty';
    empty.textContent = '还没有新的审核决定。第二关V2等待你体验。';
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
  $('proposalMeta').textContent = proposal.version + (proposal.id === 'firstplay' ? ' · 首关交付 · ' : proposal.id === 'secondplay' ? ' · 第二关交付 · ' : proposal.id === 'thirdplay' ? ' · 第三关交付 · ' : proposal.id === 'thirdplan' ? ' · 方案与平面预览 · ' : proposal.id === 'release' ? ' · 已回应附加意见 · ' : ' · 方向提案原文 · ') + proposal.date;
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
