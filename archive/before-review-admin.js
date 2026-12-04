'use strict';

// 本地样例配置；不与任何平台或服务同步。
const STORAGE_KEY = 'parcel-admin-levels-v1';
const STATES = { live: '已启用', review: '待审核', draft: '草稿', paused: '已停用' };
const DIFFICULTIES = ['基础', '进阶', '挑战'];
const INITIAL = [
  { id: 'LV-001', name: '最后一刻加件', rule: '临时追加包裹', difficulty: '基础', status: 'live', plays: 8294, rate: 72.8, updated: '2026-12-03T09:12:00+08:00' },
  { id: 'LV-002', name: '蛋糕轻拿轻放', rule: '易碎品保护', difficulty: '基础', status: 'live', plays: 6130, rate: 81.2, updated: '2026-12-03T08:45:00+08:00' },
  { id: 'LV-003', name: '仙人掌别压', rule: '包裹不可堆叠', difficulty: '进阶', status: 'live', plays: 5872, rate: 71.0, updated: '2026-12-02T18:30:00+08:00' },
  { id: 'LV-004', name: '超长画筒', rule: '特殊箱型', difficulty: '进阶', status: 'review', plays: null, rate: null, updated: '2026-12-02T16:12:00+08:00' },
  { id: 'LV-005', name: '雨天急件', rule: '限时订单', difficulty: '基础', status: 'draft', plays: null, rate: null, updated: '2026-12-02T14:08:00+08:00' },
  { id: 'LV-006', name: '礼物挤一挤', rule: '组合包裹', difficulty: '挑战', status: 'paused', plays: 2416, rate: 49.6, updated: '2026-12-01T11:20:00+08:00' }
];
const $ = id => document.getElementById(id);
let records = INITIAL.map(record => ({ ...record }));
let filter = 'all';
let editingId = null;
let toastTimer;

function validRecord(row) {
  return row && /^LV-\d{3,}$/.test(row.id) && typeof row.name === 'string' && row.name.trim().length > 0 && row.name.length <= 32
    && typeof row.rule === 'string' && row.rule.length <= 48 && DIFFICULTIES.includes(row.difficulty)
    && Object.hasOwn(STATES, row.status) && Number.isFinite(Date.parse(row.updated))
    && (row.plays === null || (Number.isInteger(row.plays) && row.plays >= 0))
    && (row.rate === null || (Number.isFinite(row.rate) && row.rate >= 0 && row.rate <= 100));
}
try {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed) || !parsed.length || !parsed.every(validRecord)
      || new Set(parsed.map(row => row.id)).size !== parsed.length) throw new Error('Invalid local records');
    records = parsed;
  }
} catch (error) {
  $('saveStatus').textContent = '本地存储不可用或记录损坏；当前使用样例';
}

function notify(message) {
  clearTimeout(toastTimer);
  $('toast').textContent = message;
  $('toast').hidden = false;
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 2600);
}

function saveRecords() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    $('saveStatus').textContent = '已保存到当前浏览器';
    return true;
  } catch (error) {
    $('saveStatus').textContent = '无法保存，刷新后更改将丢失';
    return false;
  }
}

function getFilteredRecords() {
  const query = $('search').value.trim().toLocaleLowerCase();
  return records.filter(row => (filter === 'all' || row.status === filter)
    && (!query || (row.name + row.id + row.rule).toLocaleLowerCase().includes(query)))
    .sort((a, b) => {
      if ($('sort').value === 'rate') return (a.rate ?? Infinity) - (b.rate ?? Infinity) || a.id.localeCompare(b.id);
      if ($('sort').value === 'plays') return (b.plays ?? -1) - (a.plays ?? -1) || a.id.localeCompare(b.id);
      return Date.parse(b.updated) - Date.parse(a.updated) || a.id.localeCompare(b.id);
    });
}

function cell(text, className) {
  const node = document.createElement('td');
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function formatDate(value) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(new Date(value)).map(part => [part.type, part.value]));
  return parts.month + '-' + parts.day + ' ' + parts.hour + ':' + parts.minute;
}

function render() {
  const visible = getFilteredRecords();
  const fragment = document.createDocumentFragment();
  for (const record of visible) {
    const row = document.createElement('tr');
    row.dataset.id = record.id;
    const nameCell = cell('');
    const name = document.createElement('span');
    name.className = 'level-name';
    name.textContent = record.name;
    const id = document.createElement('span');
    id.className = 'level-id';
    id.textContent = record.id;
    nameCell.append(name, id);
    const ruleCell = cell('');
    const rule = document.createElement('span');
    rule.className = 'rule-name';
    rule.textContent = record.rule || '未配置';
    const difficulty = document.createElement('span');
    difficulty.className = 'difficulty';
    difficulty.textContent = record.difficulty;
    ruleCell.append(rule, difficulty);
    const statusCell = cell('');
    const state = document.createElement('span');
    state.className = 'status ' + record.status;
    state.textContent = STATES[record.status];
    statusCell.append(state);
    const updated = cell(formatDate(record.updated), 'date');
    updated.title = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(record.updated));
    const actionsCell = cell('');
    const actions = document.createElement('div');
    actions.className = 'row-actions';
    for (const action of ['edit', 'toggle']) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'text-button' + (action === 'toggle' ? ' secondary' : '');
      button.dataset.action = action;
      button.textContent = action === 'edit' ? '编辑' : record.status === 'live' ? '停用' : '启用';
      button.setAttribute('aria-label', button.textContent + record.name);
      actions.append(button);
    }
    actionsCell.append(actions);
    row.append(nameCell, ruleCell, statusCell, cell(record.plays === null ? '—' : record.plays.toLocaleString('en-US'), 'numeric'), cell(record.rate === null ? '—' : record.rate.toFixed(1) + '%', 'numeric'), updated, actionsCell);
    fragment.append(row);
  }
  $('rows').replaceChildren(fragment);
  $('emptyState').hidden = visible.length !== 0;
  $('rowCount').textContent = visible.length === records.length ? '共 ' + records.length + ' 个关卡' : '显示 ' + visible.length + ' 个，共 ' + records.length + ' 个关卡';
  $('navCount').textContent = records.length;
  $('count-all').textContent = records.length;
  for (const state of Object.keys(STATES)) $('count-' + state).textContent = records.filter(row => row.status === state).length;
  document.querySelectorAll('.filter').forEach(button => {
    const active = button.dataset.filter === filter;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
}

function openEditor(id = null) {
  editingId = id;
  const record = id ? records.find(row => row.id === id) : null;
  $('editorForm').reset();
  $('editorTitle').textContent = record ? '编辑关卡 · ' + record.id : '新建关卡';
  $('levelName').value = record?.name ?? '';
  $('levelRule').value = record?.rule ?? '';
  $('levelDifficulty').value = record?.difficulty ?? '基础';
  $('levelStatus').value = record?.status ?? 'draft';
  $('formError').hidden = true;
  $('editor').showModal();
  $('levelName').focus();
}

$('newBtn').addEventListener('click', () => openEditor());
$('closeEditor').addEventListener('click', () => $('editor').close());
$('cancelEditor').addEventListener('click', () => $('editor').close());
$('editor').addEventListener('click', event => {
  if (event.target !== $('editor')) return;
  const rect = $('editor').getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) $('editor').close();
});
$('editorForm').addEventListener('submit', event => {
  event.preventDefault();
  const name = $('levelName').value.trim();
  if (!name || records.some(row => row.id !== editingId && row.name === name)) {
    $('formError').textContent = name ? '已有同名关卡，请修改名称。' : '请填写关卡名称。';
    $('formError').hidden = false;
    $('levelName').focus();
    return;
  }
  const patch = { name, rule: $('levelRule').value.trim(), difficulty: $('levelDifficulty').value, status: $('levelStatus').value, updated: new Date().toISOString() };
  const wasNew = !editingId;
  if (editingId) Object.assign(records.find(row => row.id === editingId), patch);
  else {
    const next = Math.max(0, ...records.map(row => Number(row.id.slice(3)))) + 1;
    records.unshift({ id: 'LV-' + String(next).padStart(3, '0'), plays: null, rate: null, ...patch });
    filter = 'all';
    $('search').value = '';
  }
  const saved = saveRecords();
  $('editor').close();
  render();
  notify(saved ? (wasNew ? '关卡已创建' : '关卡已保存') : '已更新当前页面，但未能写入本地存储');
});
$('rows').addEventListener('click', event => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const record = records.find(row => row.id === button.closest('tr').dataset.id);
  if (button.dataset.action === 'edit') return openEditor(record.id);
  record.status = record.status === 'live' ? 'paused' : 'live';
  record.updated = new Date().toISOString();
  const saved = saveRecords();
  render();
  notify(saved ? record.name + (record.status === 'live' ? '已启用' : '已停用') : '状态已更新，但未能保存到浏览器');
});
document.querySelectorAll('.filter').forEach(button => button.addEventListener('click', () => { filter = button.dataset.filter; render(); }));
$('search').addEventListener('input', render);
$('sort').addEventListener('change', render);
$('clearFilters').addEventListener('click', () => { filter = 'all'; $('search').value = ''; render(); $('search').focus(); });

function csvCell(value) {
  let text = value === null ? '' : String(value);
  // 避免电子表格把用户填写的名称或规则当作公式执行。
  if (/^[=+@\-\t\r]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}
$('exportBtn').addEventListener('click', () => {
  const visible = getFilteredRecords();
  const values = [['编号', '关卡名称', '规则', '难度', '状态', '试玩次数', '通关率', '更新时间'],
    ...visible.map(row => [row.id, row.name, row.rule, row.difficulty, STATES[row.status], row.plays, row.rate === null ? '' : row.rate.toFixed(1) + '%', row.updated])];
  const csv = '\ufeff' + values.map(row => row.map(csvCell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = '关卡列表.csv';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  notify('已导出当前列表，共 ' + visible.length + ' 个关卡');
});
render();
