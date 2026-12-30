/* =========================================================
 * Terminal · SSH × AI 工作台（交互原型）
 * 纯前端模拟：会话管理 / 终端 / AI 命令提案 / 风险确认执行
 * ========================================================= */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = (p = 'id') => `${p}_${Math.random().toString(36).slice(2, 8)}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------------- 数据 ---------------- */
const HOSTS = [
  { id: 'h1', name: 'prod-web-01', ip: '10.0.12.31', port: 22, user: 'deploy', kernel: '5.15.0-91-generic', spec: '4 vCPU / 8 GiB', diskTotal: '99G', diskUsed: '71G', diskAvail: '24G', diskPct: 76, dataPct: 90, load: '0.62, 0.71, 0.68', uptime: '23 days, 4:12', memTotal: '7.7Gi', memUsed: '3.1Gi', latency: 12, cpu: 23, netUp: 0.34, netDown: 0.28 },
  { id: 'h2', name: 'prod-db-01', ip: '10.0.12.42', port: 22, user: 'dba', kernel: '5.14.0-362.el9.x86_64', spec: '8 vCPU / 32 GiB', diskTotal: '199G', diskUsed: '142G', diskAvail: '48G', diskPct: 72, dataPct: 84, load: '1.24, 1.08, 0.97', uptime: '61 days, 9:40', memTotal: '31Gi', memUsed: '21Gi', latency: 9, cpu: 41, netUp: 1.26, netDown: 0.84 },
  { id: 'h3', name: 'stage-api-02', ip: '10.0.20.17', port: 22, user: 'deploy', kernel: '5.15.0-91-generic', spec: '2 vCPU / 4 GiB', diskTotal: '49G', diskUsed: '21G', diskAvail: '26G', diskPct: 45, dataPct: 38, load: '0.18, 0.22, 0.20', uptime: '6 days, 2:05', memTotal: '3.8Gi', memUsed: '1.6Gi', latency: 18, cpu: 7, netUp: 0.08, netDown: 0.12 },
  { id: 'h4', name: 'stage-worker-01', ip: '10.0.20.23', port: 2222, user: 'deploy', kernel: '6.1.0-18-amd64', spec: '4 vCPU / 8 GiB', diskTotal: '99G', diskUsed: '58G', diskAvail: '36G', diskPct: 62, dataPct: 55, load: '0.95, 1.12, 0.88', uptime: '12 days, 7:31', memTotal: '7.7Gi', memUsed: '4.9Gi', latency: 21, cpu: 58, netUp: 0.62, netDown: 0.45 },
  { id: 'h5', name: 'edge-hk-01', ip: '172.16.8.10', port: 22, user: 'root', kernel: '5.4.0-169-generic', spec: '2 vCPU / 4 GiB', diskTotal: '49G', diskUsed: '37G', diskAvail: '9.8G', diskPct: 79, dataPct: 71, load: '0.41, 0.38, 0.36', uptime: '88 days, 11:02', memTotal: '3.8Gi', memUsed: '2.4Gi', latency: 46, cpu: 19, netUp: 0.46, netDown: 0.38 },
  { id: 'h6', name: 'edge-sg-02', ip: '172.16.8.22', port: 22, user: 'root', kernel: '6.6.7-0-lts', spec: '2 vCPU / 2 GiB', diskTotal: '29G', diskUsed: '11G', diskAvail: '17G', diskPct: 39, dataPct: 33, load: '0.12, 0.15, 0.14', uptime: '34 days, 3:18', memTotal: '1.9Gi', memUsed: '0.7Gi', latency: 63, cpu: 4, netUp: 0.05, netDown: 0.07 },
];

const state = {
  hosts: HOSTS.map((h) => ({ ...h })),
  sessions: [],
  activeId: null,
  aiMode: false,
  aiPendingBy: {},   // 每个会话独立的 AI 生成中状态
  proposals: {},
  editingProp: null,   // 正在 AI 面板提案卡片内联编辑命令的提案 id
  history: [],
  histIdx: -1,
  sideTab: 'hosts',  // 左侧当前 Tab：hosts | sftp
  sftpPath: '~',     // 当前会话 SFTP 浏览路径
  taskPopOpen: false, // AI 区任务列表下拉是否展开
  groups: [],        // 用户自定义的设备分组：{ id, name }
  groupOpen: {},     // 分组折叠状态：{ [groupId]: true 表示收起 }
  groupEditId: null, // 正在重命名的分组 id
  groupEditAt: 0,    // 进入重命名的时间戳（避免重命名结束时的同一次点击误触发折叠）
  dropTarget: null,  // 行拖动到哪个分组上方（高亮）
  dragHostId: null,  // 当前被拖动的设备 id
  themePref: 'system', // 主题偏好：system | black | blue
};

/* ---------------- DOM ---------------- */
const dom = {};
['hostList', 'tabsBar', 'termBody', 'termOut', 'termInputLine', 'termInput',
  'inputPrompt', 'aiMessages', 'aiInput', 'btnAiSend', 'aiSuggest',
  'taskCur', 'taskTitle', 'taskCount', 'taskPop', 'aiResizer', 'hostMask', 'toasts', 'hostCount',
  'topHostCount', 'topSessionCount', 'sidebar', 'aiPanel', 'hostSearch', 'modeIco',
  'btnAddGroup', 'grpMask', 'gName', 'btnGrpCancel', 'btnGrpSave',
  'btnTheme', 'themeMenu', 'themeWrap',
  'termStatus', 'paneHosts', 'paneSftp', 'sftpHead', 'sftpCrumb', 'sftpUp', 'sftpRefresh', 'sftpUploadBtn', 'sftpFileInput',
  'sftpList', 'sftpXfer', 'sftpFoot', 'sftpDrop', 'sftpDropPath', 'sftpTabDot'].forEach((id) => { dom[id] = document.getElementById(id); });

/* ---------------- 基础查询 ---------------- */
const hostOf = (s) => state.hosts.find((h) => h.id === s.hostId) || { name: 'unknown', ip: '0.0.0.0', kernel: '' };
const activeSession = () => state.sessions.find((s) => s.id === state.activeId) || null;
const sessionLabel = (s) => `${s.host.name} · ${s.user}@${s.host.ip}:${s.cwd}`;
const promptHtml = (s) => `<span class="u">${esc(s.user)}</span>@<span class="path">${esc(s.host.name)}</span>:${esc(s.cwd)}$`;

function toast(text, type = 'ok') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<i></i><span>${esc(text)}</span>`;
  dom.toasts.appendChild(el);
  setTimeout(() => { el.style.transition = '.25s'; el.style.opacity = '0'; el.style.transform = 'translateY(6px)'; }, 2400);
  setTimeout(() => el.remove(), 2750);
}

/* ---------------- 会话 ---------------- */
function createSession(host) {
  const s = {
    id: uid('sess'), hostId: host.id, host, user: host.user, cwd: '~',
    createdAt: Date.now(), entries: [], history: [],
    fs: null, xferSeq: 0, sftpPath: '~',
    tasks: [], activeTaskId: null, taskSeq: 0,
  };
  s.fs = makeFs(host, s.user);
  const t = newTask(s, defaultTaskTitle(host.name));
  s.activeTaskId = t.id;
  welcomeEntries(s);
  return s;
}

/* ---------------- AI 任务（按会话隔离，每个会话可有多个任务） ---------------- */
function defaultTaskTitle(hostName) {
  return `会话任务 · ${hostName}`;
}

function newTask(s, title) {
  if (!s) return null;
  s.taskSeq = (s.taskSeq || 0) + 1;
  const t = {
    id: uid('task'),
    seq: s.taskSeq,
    title: (title || '').trim() || `任务 ${s.taskSeq}`,
    autoTitle: !title || !String(title).trim(),
    messages: [{ role: 'ai', text: welcomeText() }],
    createdAt: Date.now(),
  };
  s.tasks = s.tasks || [];
  s.tasks.push(t);
  s.activeTaskId = t.id;
  return t;
}

function activeTask(s) {
  if (!s) return null;
  s.tasks = s.tasks || [];
  let t = s.tasks.find((x) => x.id === s.activeTaskId);
  if (!t) {
    t = s.tasks[s.tasks.length - 1];
    if (!t) t = newTask(s, defaultTaskTitle(s.host.name));
    s.activeTaskId = t.id;
  }
  return t;
}

function taskMessages(s) {
  const t = activeTask(s);
  return t ? t.messages : [];
}

/* 任务列表用的最近时间：该任务里最后一条消息 / 提案的创建时间 */
function taskStamp(t) {
  return t.updatedAt || t.createdAt || Date.now();
}

function taskPreview(t) {
  const lastUser = [...(t.messages || [])].reverse().find((m) => m.role === 'user');
  if (lastUser) return lastUser.text;
  const lastAi = [...(t.messages || [])].reverse().find((m) => m.role === 'ai' && m.text && m.text !== welcomeText());
  if (lastAi) return lastAi.text;
  return '新任务 · 还没有对话';
}

function welcomeEntries(s) {
  const h = s.host;
  const d = new Date();
  const time = d.toLocaleString('en-US', { weekday: 'short', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  s.entries.push({ kind: 'out', text: `Last login: ${time} from 10.0.8.5`, cls: 'dim' });
  s.entries.push({ kind: 'out', text: `Welcome to Linux (GNU/Linux ${h.kernel} x86_64)`, cls: 'dim' });
  s.entries.push({ kind: 'out', text: ' * Documentation:  https://help.ubuntu.com', cls: 'dim' });
  s.entries.push({ kind: 'out', text: '', cls: '' });
}

function connectHost(hostId) {
  const host = state.hosts.find((h) => h.id === hostId);
  if (!host) return;
  const existing = state.sessions.find((s) => s.hostId === hostId);
  if (existing) { activateSession(existing.id); toast(`已切换到会话 ${host.name}`, 'ok'); return; }
  const s = createSession(host);
  state.sessions.push(s);
  state.activeId = s.id;
  renderAll();
  toast(`已连接到 ${host.name}（${host.user}@${host.ip}:${host.port}）`, 'ok');
  pushAiNote(s, `已连接到 ${host.name}（${host.user}@${host.ip}:${host.port}）。会话上下文已同步，后续命令会绑定到这个会话，执行前仍需要你确认。`);
}

function activateSession(id) {
  if (state.activeId === id) return;
  state.activeId = id;
  state.histIdx = -1;
  // 切换会话时退出 AI 区里的内联编辑态，并收起任务列表，避免编辑草稿串到别的会话
  state.editingProp = null; state.editDraft = null; state.editCheck = false;
  state.taskPopOpen = false;
  state.editingTaskId = null;
  renderAll();
}

function closeSession(id) {
  const idx = state.sessions.findIndex((s) => s.id === id);
  if (idx < 0) return;
  const [s] = state.sessions.splice(idx, 1);
  // 会话关闭后，该会话上待确认的 AI 提案全部作废，防止命令被发送到已断开的连接
  Object.values(state.proposals).forEach((p) => {
    if (p.sessionId === id && p.status === 'pending') p.status = 'rejected';
  });
  if (state.activeId === id) {
    const next = state.sessions[idx] || state.sessions[idx - 1] || null;
    state.activeId = next ? next.id : null;
  }
  if (state.editingProp && state.proposals[state.editingProp] && state.proposals[state.editingProp].sessionId === id) state.editingProp = null;
  state.taskPopOpen = false;
  state.editingTaskId = null;
  renderAll();
  toast(`已断开与 ${s.host.name} 的连接${Object.values(state.proposals).some((p) => p.sessionId === id) ? '，该会话上待确认的 AI 命令已作废' : ''}`, 'warn');
}

/* ---------------- 渲染：左侧栏 ---------------- */
let hostKeyword = '';

function hostMatches(h, kw) {
  return !kw || `${h.name} ${h.ip} ${h.user}`.toLowerCase().includes(kw);
}

function hostRowHtml(h) {
  const live = state.sessions.some((s) => s.hostId === h.id);
  return `
      <div class="host ${live ? 'connected' : ''}" data-host="${h.id}" draggable="true" title="${esc(h.user)}@${esc(h.ip)}:${h.port}">
        <div class="h-icon">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M7 9l2.5 2L7 13M12 13h5M8 20h8M12 16v4"/></svg>
        </div>
        <div class="h-main">
          <div class="h-name">${esc(h.name)}</div>
          <div class="h-sub">${esc(h.user)}@${esc(h.ip)}:${h.port}</div>
        </div>
        <span class="h-dot ${live ? 'live' : ''}"></span>
        <button class="h-act" data-connect="${h.id}">${live ? '切换' : '连接'}</button>
      </div>`;
}

function groupOptionsHtml(sel) {
  return `<option value="">未分组</option>` + state.groups.map((g) => `<option value="${g.id}" ${g.id === sel ? 'selected' : ''}>${esc(g.name)}</option>`).join('');
}

function renderHosts() {
  const kw = hostKeyword.trim().toLowerCase();
  const cnt = (gid) => state.hosts.filter((h) => (h.groupId || null) === gid).length;
  const parts = [];

  // 「未分组」始终排在最前面；没有设备且没有其他分组时不显示，保持界面干净
  const ungrouped = state.hosts.filter((h) => !h.groupId && hostMatches(h, kw));
  const hasAnyGroup = state.groups.length > 0;
  if (ungrouped.length || hasAnyGroup || kw) {
    const collapsed = !!state.groupOpen.__none;
    const dropOn = state.dropTarget === '__none' ? ' drop-target' : '';
    parts.push(`
      <div class="host-group ${kw ? 'no-collapse' : ''}${dropOn}" data-group="__none">
        <div class="group-head" data-group-toggle="__none">
          <span class="gh-caret">${collapsed && !kw ? '▸' : '▾'}</span>
          <span class="gh-name">未分组</span>
          <span class="gh-count">${ungrouped.length}</span>
          <span class="gh-spacer"></span>
        </div>
        <div class="group-body" ${collapsed && !kw ? 'hidden' : ''}>${ungrouped.map(hostRowHtml).join('') || `<div class="group-empty">暂无设备，拖一台设备到这里</div>`}</div>
      </div>`);
  }

  state.groups.forEach((g) => {
    const items = state.hosts.filter((h) => h.groupId === g.id && hostMatches(h, kw));
    if (kw && !items.length) return; // 搜索时隐藏没有命中的分组
    const collapsed = !!state.groupOpen[g.id];
    const editing = state.groupEditId === g.id;
    const dropOn = state.dropTarget === g.id ? ' drop-target' : '';
    const total = cnt(g.id);
    parts.push(`
      <div class="host-group${dropOn}" data-group="${g.id}">
        <div class="group-head" data-group-toggle="${g.id}">
          <span class="gh-caret">${collapsed && !kw ? '▸' : '▾'}</span>
          ${editing
            ? `<input class="gh-rename" id="groupRename" value="${esc(g.name)}" maxlength="24" />`
            : `<span class="gh-name" title="双击重命名">${esc(g.name)}</span>`}
          <span class="gh-count">${kw ? items.length : total}</span>
          <span class="gh-spacer"></span>
          <button class="gh-btn" data-group-act="rename" title="重命名分组">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>
          </button>
          <button class="gh-btn" data-group-act="del" title="删除分组（设备移回未分组）">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13"/></svg>
          </button>
        </div>
        <div class="group-body" ${collapsed && !kw ? 'hidden' : ''}>${items.map(hostRowHtml).join('') || `<div class="group-empty">暂无设备，拖一台设备到这里</div>`}</div>
      </div>`);
  });

  const totalMatched = state.hosts.filter((h) => hostMatches(h, kw)).length;
  if (!totalMatched) {
    parts.push(`<div class="empty-mini"><b>没有匹配的主机</b>换个关键词（主机名 / IP / 用户名）试试，或点击右上角 + 添加主机</div>`);
  }
  dom.hostList.innerHTML = parts.join('');
  dom.hostCount.textContent = state.hosts.length;
  dom.topHostCount.textContent = `${state.hosts.length} 台主机`;
  dom.sftpTabDot.classList.toggle('live', !!activeSession());
}

/* ---------------- 设备分组操作 ---------------- */
let grpSeq = 0;
function uniqueGroupName(base) {
  const n = (base || '').trim() || '新分组';
  if (!state.groups.some((g) => g.name === n)) return n;
  let i = 2;
  while (state.groups.some((g) => g.name === `${n} ${i}`)) i++;
  return `${n} ${i}`;
}

function addGroup(name) {
  const g = { id: uid('grp'), name: uniqueGroupName(name) };
  state.groups.push(g);
  state.groupOpen[g.id] = false;
  return g;
}

function renameGroup(id, name) {
  const g = state.groups.find((x) => x.id === id);
  if (!g) return;
  const n = String(name || '').trim();
  state.groupEditId = null;
  state.groupEditAt = Date.now();
  if (!n) { renderHosts(); return; }
  if (state.groups.some((x) => x.id !== id && x.name === n)) { toast(`分组「${n}」已存在`, 'warn'); renderHosts(); return; }
  if (g.name !== n) { g.name = n; toast(`分组已重命名为「${n}」`, 'ok'); }
  renderHosts();
}

function deleteGroup(id) {
  const g = state.groups.find((x) => x.id === id);
  if (!g) return;
  const moved = state.hosts.filter((h) => h.groupId === id).length;
  state.hosts.forEach((h) => { if (h.groupId === id) h.groupId = null; });
  state.groups = state.groups.filter((x) => x.id !== id);
  delete state.groupOpen[id];
  if (state.groupEditId === id) state.groupEditId = null;
  renderHosts();
  toast(`已删除分组「${g.name}」${moved ? `，${moved} 台设备已移回未分组` : ''}`, 'ok');
}

function assignHostToGroup(hostId, groupId) {
  const h = state.hosts.find((x) => x.id === hostId);
  if (!h) return;
  const next = groupId || null;
  if ((h.groupId || null) === next) return;
  const prev = h.groupId;
  h.groupId = next;
  const g = next ? state.groups.find((x) => x.id === next) : null;
  renderHosts();
  if (g) toast(`已将 ${h.name} 移动到「${g.name}」`, 'ok');
  else if (prev) toast(`已将 ${h.name} 移回「未分组」`, 'ok');
}

function openGroupModal() {
  dom.hostMask.classList.remove('show');
  dom.grpMask.classList.add('show');
  dom.gName.value = '';
  setTimeout(() => dom.gName.focus(), 80);
}

function renderSessions() {
  dom.topSessionCount.textContent = `${state.sessions.length} 个活跃会话`;
}

function renderTabs() {
  if (!state.sessions.length) { dom.tabsBar.innerHTML = ''; return; }
  dom.tabsBar.innerHTML = state.sessions.map((s) => `
    <div class="session-tab ${s.id === state.activeId ? 'active' : ''}" data-tab="${s.id}">
      <i></i>${esc(s.host.name)}
      <span class="x" data-close="${s.id}">✕</span>
    </div>`).join('');
}

/* ---------------- 渲染：终端 ---------------- */
/* 终端只展示命令与输出；AI 生成的命令、风险提示与确认/修改/拒绝全部在右侧 AI 面板的提案卡片里完成，
   这样终端内容只保留真实会话交互（命令回显 + 输出），不再被 AI 卡片打断。 */
function entryHtml(e, s, isNew = false) {
  const n = isNew ? ' new' : '';
  if (e.kind === 'out') return `<div class="t-line t-out ${e.cls || ''}${n}">${esc(e.text)}</div>`;
  if (e.kind === 'cmd') {
    return `<div class="t-line t-cmd${n}"><span class="t-prompt">${promptHtml(s)}</span><span class="t-cmd-text">${esc(e.cmd)}</span></div>`;
  }
  // 兼容旧数据里的历史 ai 卡片条目：不再渲染到终端
  return '';
}

function renderTerm() {
  const s = activeSession();
  const out = dom.termOut;
  if (!s) {
    out.innerHTML = `
      <div class="empty-stage">
        <div class="orb">TP</div>
        <h2>还没有活跃的 SSH 会话</h2>
        <p>从左侧「设备列表」选择一台机器点击「连接」，会话会出现在顶部标签栏和右侧 AI 区中。连接后可以直接在终端里输入命令，也可以让 AI 助手生成命令、经你确认后发送到当前会话执行。</p>
        <div class="quick-chips">
          <button class="chip" data-quick-host="h1">连接 prod-web-01</button>
          <button class="chip" data-quick-host="h3">连接 stage-api-02</button>
          <button class="chip" data-quick-host="h5">连接 edge-hk-01</button>
        </div>
      </div>`;
    dom.termInput.disabled = true;
    dom.termInput.placeholder = '请先连接一台主机…';
    dom.termInput.value = '';
    dom.inputPrompt.innerHTML = `<span class="u">—</span>@<span class="path">no-session</span>:~$`;
    // 空状态：输出区占满终端，隐藏输入行（不把提示符挤到空状态下方产生滚动条）
    dom.termOut.classList.add('is-empty');
    dom.termInputLine.classList.add('off');
    return;
  }
  dom.termOut.classList.remove('is-empty');
  dom.termInputLine.classList.remove('off');
  dom.termInput.disabled = false;
  const visible = s.entries.filter((e) => e.kind !== 'ai');
  const n = visible.length;
  out.innerHTML = visible.map((e, i) => entryHtml(e, s, i >= n - 1 && n > 1)).join('');
  dom.inputPrompt.innerHTML = promptHtml(s);
  dom.termInput.placeholder = state.aiMode ? `用自然语言描述：想在 ${s.host.name} 上做什么？` : '输入命令，回车执行';
  scrollTerm();
}

function scrollTerm() {
  if (dom.termBody) dom.termBody.scrollTop = dom.termBody.scrollHeight;
}

/* ---------------- 渲染：终端底部状态栏（连接状态 + 当前机器信息） ---------------- */
const TS_ICONS = {
  host: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M7 9l2.5 2L7 13M12 13h5M8 20h8M12 16v4"/></svg>',
  cpu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="7" width="10" height="10" rx="2"/><rect x="10" y="10" width="4" height="4" rx="1"/><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3"/></svg>',
  mem: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="10" rx="2"/><path d="M7 11v2M11 11v2M15 11v2M7 17v3M12 17v3M17 17v3M7 4v3M12 4v3M17 4v3"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M12 8v3l2 1.5M8 21h8M12 17v4"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.6"/><path d="M4.5 20a7.5 7.5 0 0115 0"/></svg>',
  disk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="12" cy="12" r="3.2"/><circle cx="12" cy="12" r=".8" fill="currentColor" stroke="none"/></svg>',
};
const tsPctCls = (pct) => (pct >= 90 ? ' ts-danger' : pct >= 75 ? ' ts-warn' : '');
/* CPU 曲线：每台主机维护一段历史采样（模拟实时监控），用平滑曲线绘制 sparkline */
const TS_CPU_POINTS = 26;
const tsCpuHist = {};
function cpuHistory(h) {
  let arr = tsCpuHist[h.id];
  if (!arr) {
    const base = Math.max(2, Math.min(100, h.cpu == null ? 10 : h.cpu));
    arr = [];
    let v = base;
    for (let i = 0; i < TS_CPU_POINTS; i++) {
      v = Math.min(100, Math.max(1, v + (Math.random() - 0.5) * 9 + (base - v) * 0.22));
      arr.push(Math.round(v));
    }
    arr[arr.length - 1] = Math.round(base);
    tsCpuHist[h.id] = arr;
  }
  return arr;
}
function pushCpuSample(h, val) {
  const arr = cpuHistory(h);
  arr.push(Math.max(0, Math.min(100, Math.round(val))));
  while (arr.length > TS_CPU_POINTS) arr.shift();
  return arr;
}
function cpuSparkSvg(hist, pct) {
  const W = 68, H = 16, PAD = 2;
  const n = hist.length;
  /* 以固定 40% 作为可视上限基准，低负载时曲线也有明显起伏；超过 40% 的部分会被压缩显示 */
  const span = Math.max(40, Math.min(100, Math.max(...hist, pct) * 1.25));
  const pts = hist.map((v, i) => ({
    x: +(PAD + (i * (W - PAD * 2)) / (n - 1 || 1)).toFixed(2),
    y: +(H - PAD - (Math.max(0, Math.min(100, v)) / span) * (H - PAD * 2)).toFixed(2),
  }));
  let line = `M${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < n - 1; i++) {
    const a = pts[i], b = pts[i + 1], mx = +((a.x + b.x) / 2).toFixed(2);
    line += ` C${mx} ${a.y} ${mx} ${b.y} ${b.x} ${b.y}`;
  }
  const area = `${line} L${pts[n - 1].x} ${H} L${pts[0].x} ${H} Z`;
  const tone = pct >= 90 ? ' ts-danger' : pct >= 75 ? ' ts-warn' : '';
  const last = pts[n - 1];
  return `<svg class="ts-spark${tone}" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="tsCpuFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="currentColor" stop-opacity=".34"/><stop offset="100%" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
    <path d="${area}" fill="url(#tsCpuFill)" stroke="none"/>
    <path d="${line}" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
    <circle cx="${last.x}" cy="${last.y}" r="1.7" fill="currentColor" stroke="none" vector-effect="non-scaling-stroke"/>
  </svg>`;
}
const tsUptime = (u) => String(u || '').split(',')[0].trim() || '—';
const tsMem = (v) => String(v == null ? '—' : v).replace(/Gi\b/, ' GB').replace(/Mi\b/, ' MB');

function termStatusHtml(s) {
  if (!s) {
    return `<div class="ts-cell ts-off"><i class="ts-dot"></i><span>未连接</span><span class="ts-dim">连接一台主机后显示连接状态与机器信息</span></div>`;
  }
  const h = s.host;
  const cpu = Math.max(0, Math.min(100, Math.round(h.cpu == null ? 0 : h.cpu)));
  const memPct = memPercent(h);
  const conns = state.sessions.filter((x) => x.hostId === h.id).length || 1;
  const up = Number(h.netUp == null ? 0 : h.netUp).toFixed(2);
  const down = Number(h.netDown == null ? 0 : h.netDown).toFixed(2);
  return `
    <div class="ts-cell ts-conn" title="SSH 连接状态"><i class="ts-dot live"></i><span class="ts-ok">已连接</span><span class="ts-dim">· ${esc(h.latency == null ? '—' : h.latency)} ms</span></div>
    <div class="ts-cell ts-host" title="当前主机：${esc(h.user)}@${esc(h.ip)}:${h.port}"><span class="ts-ico ts-ico-host">${TS_ICONS.host}</span><span>${esc(h.user)}@${esc(h.name)}</span></div>
    <div class="ts-cell ts-cpu" title="CPU 使用率曲线（负载 ${esc(h.load || '—')}）"><span class="ts-ico ts-ico-cpu">${TS_ICONS.cpu}</span><span class="ts-cpu-num${tsPctCls(cpu)}">${cpu}%</span><span class="ts-cpu-chart">${cpuSparkSvg(cpuHistory(h), cpu)}</span></div>
    <div class="ts-cell" title="内存使用率 ${memPct}%"><span class="ts-ico ts-ico-mem">${TS_ICONS.mem}</span><span class="${tsPctCls(memPct)}">${esc(tsMem(h.memUsed))} / ${esc(tsMem(h.memTotal))}</span></div>
    <div class="ts-cell" title="上行网络速率"><span class="ts-ico ts-ico-up">${TS_ICONS.up}</span><span>${up} Mb/s</span></div>
    <div class="ts-cell" title="下行网络速率"><span class="ts-ico ts-ico-down">${TS_ICONS.down}</span><span>${down} Mb/s</span></div>
    <div class="ts-cell" title="运行时长 ${esc(h.uptime || '—')}"><span class="ts-ico ts-ico-clock">${TS_ICONS.clock}</span><span>${esc(tsUptime(h.uptime))}</span></div>
    <div class="ts-cell" title="当前登录用户"><span class="ts-ico ts-ico-user">${TS_ICONS.user}</span><span>${esc(h.user)} (x${conns})</span></div>
    <div class="ts-cell ts-disk" title="磁盘使用率"><span class="ts-ico ts-ico-disk">${TS_ICONS.disk}</span><span class="${tsPctCls(h.diskPct)}">/: ${esc(h.diskPct == null ? '—' : h.diskPct)}%</span><span class="${tsPctCls(h.dataPct)}">/data: ${esc(h.dataPct == null ? '—' : h.dataPct)}%</span></div>`;
}

function memPercent(h) {
  const used = parseFloat(h.memUsed) || 0;
  const total = parseFloat(h.memTotal) || 0;
  return total ? Math.round((used / total) * 100) : 0;
}

function renderTermStatus() {
  if (!dom.termStatus) return;
  dom.termStatus.innerHTML = termStatusHtml(activeSession());
}

/* 状态栏数值轻微波动（模拟实时监控）；只更新状态栏，不影响终端内容 */
function startStatusTicker() {
  setInterval(() => {
    const s = activeSession();
    if (!s || document.hidden) return;
    const h = s.host;
    if (!h._tsBase) h._tsBase = { cpu: h.cpu == null ? 10 : h.cpu, up: h.netUp == null ? 0.2 : h.netUp, down: h.netDown == null ? 0.2 : h.netDown };
    const b = h._tsBase;
    const jit = (v, pct, min, max) => Math.min(max, Math.max(min, v * (1 + (Math.random() - 0.5) * pct)));
    h.cpu = Math.min(100, Math.max(1, Math.round(b.cpu + (Math.random() - 0.5) * 8)));
    pushCpuSample(h, h.cpu);
    h.netUp = jit(b.up, 0.5, 0.01, 99);
    h.netDown = jit(b.down, 0.5, 0.01, 99);
    renderTermStatus();
  }, 2400);
}

/* 聚焦终端行内输入（点击终端任意位置都会把焦点交给行内 input） */
function focusTermInput() {
  if (!activeSession()) return;
  if (window.getSelection && String(window.getSelection()).trim()) return; // 用户正在选中复制时不抢焦点
  dom.termInput.focus({ preventScroll: true });
}

/* ---------------- 渲染：AI 面板 ---------------- */
let aiSuggestions = [
  '查看磁盘占用最大的目录',
  '检查 nginx 状态和最近的错误日志',
  '哪些端口正在监听',
  '重启 nginx 服务',
];

function renderSuggest() {
  if (!activeSession()) { dom.aiSuggest.innerHTML = ''; return; }
  dom.aiSuggest.innerHTML = aiSuggestions.map((t) => `<button class="chip" data-suggest="${esc(t)}">${esc(t)}</button>`).join('');
}

function renderAi() {
  const s = activeSession();
  if (!s) {
    dom.aiMessages.innerHTML = `<div class="empty-mini" style="margin-top:26px"><b>没有活跃的会话</b>AI 区属于当前 SSH 会话<br>连接一台主机后，可以在这里按任务与 AI 对话</div>`;
    dom.aiSuggest.innerHTML = '';
    dom.aiInput.disabled = true;
    dom.btnAiSend.disabled = true;
    dom.aiInput.placeholder = '请先连接一台主机…';
    renderTaskBar();
    return;
  }
  const t = activeTask(s);
  dom.aiInput.disabled = false;
  dom.btnAiSend.disabled = false;
  dom.aiInput.placeholder = `问 ${s.host.name}（当前任务：${t.title}），例如：查一下磁盘占用最大的目录`;
  dom.aiMessages.innerHTML = t.messages.map((m) => {
    if (m.role === 'user') {
      return `<div class="msg me"><div class="avatar">我</div><div class="bubble">${esc(m.text)}</div></div>`;
    }
    const p = m.proposalId ? state.proposals[m.proposalId] : null;
    return `<div class="msg ai"><div class="avatar">✦</div><div style="min-width:0;flex:1;display:flex;flex-direction:column;gap:8px">
      ${m.text ? `<div class="bubble">${esc(m.text)}</div>` : ''}
      ${p ? proposalHtml(p) : ''}
    </div></div>`;
  }).join('');
  dom.aiMessages.scrollTop = dom.aiMessages.scrollHeight;
  renderSuggest();
  renderTaskBar();
  // 任务栏下拉展开时同步刷新（例如提案状态变化后「待确认 N」计数）
  if (state.taskPopOpen) renderTaskPop();
}

/* AI 区顶部：当前任务 + 任务列表下拉（/new 新建，/resume 切换，「任务 N」可重命名） */
function renderTaskBar() {
  const s = activeSession();
  if (!s) {
    dom.taskTitle.textContent = '未连接';
    dom.taskCount.textContent = '';
    dom.taskPop.classList.remove('show');
    dom.taskPop.innerHTML = '';
    state.taskPopOpen = false;
    return;
  }
  const t = activeTask(s);
  const n = (s.tasks || []).length;
  const ed = state.editingTaskId === t.id;
  dom.taskTitle.innerHTML = ed
    ? `<input class="t-rename" id="taskRename" value="${esc(t.title)}" maxlength="24" />`
    : esc(t.title);
  dom.taskCount.textContent = `任务 ${t.seq}/${n}`;
  dom.taskCur.classList.toggle('renaming', ed);
  dom.taskCur.classList.toggle('open', !!state.taskPopOpen);
  if (state.taskPopOpen) renderTaskPop(); else { dom.taskPop.classList.remove('show'); dom.taskPop.innerHTML = ''; }
}

function renderTaskPop() {
  const s = activeSession();
  if (!s) { dom.taskPop.classList.remove('show'); return; }
  const list = [...(s.tasks || [])].sort((a, b) => taskStamp(b) - taskStamp(a));
  dom.taskPop.innerHTML = `
    <div class="tp-head">
      <span>任务列表</span><span class="tp-hint">/resume &lt;n&gt; 切换 · /new 新建</span>
    </div>
    <div class="tp-list">
      ${list.map((x) => {
        const cur = x.id === s.activeTaskId;
        const pending = x.messages.filter((m) => m.proposalId && state.proposals[m.proposalId] && state.proposals[m.proposalId].status === 'pending').length;
        return `<div class="tp-item ${cur ? 'active' : ''}" data-task-open="${x.id}" title="${esc(taskPreview(x))}">
          <span class="tp-no">#${x.seq}</span>
          <div class="tp-main">
            <div class="tp-nm">${esc(x.title)}${cur ? '<span class="tp-cur">当前</span>' : ''}</div>
            <div class="tp-prev">${esc(taskPreview(x))}</div>
          </div>
          <span class="tp-meta">${x.messages.length} 条${pending ? ` · <b>待确认 ${pending}</b>` : ''}<br>${esc(fmtTime(taskStamp(x)))}</span>
        </div>`;
      }).join('')}
    </div>
    <div class="tp-foot">
      <button class="tp-new" data-task-new="1">＋ 新建任务（/new）</button>
    </div>`;
  dom.taskPop.classList.add('show');
}

function toggleTaskPop(force) {
  const s = activeSession();
  if (!s) { toast('请先连接一台主机', 'warn'); return; }
  state.taskPopOpen = force === undefined ? !state.taskPopOpen : !!force;
  renderTaskBar();
}

/* 新建任务（也支持输入框里 /new） */
function newTaskFromUI(title) {
  const s = activeSession();
  if (!s) { toast('请先连接一台主机', 'warn'); return null; }
  if (state.editingProp) { state.editingProp = null; state.editDraft = null; state.editCheck = false; }
  const t = newTask(s, title);
  state.taskPopOpen = false;
  state.editingTaskId = null;
  renderAi();
  toast(`已新建任务：${t.title}`, 'ai');
  return t;
}

/* 切换任务：相当于 /resume；当前任务里待确认的提案保持不动，执行时仍按它所属会话发送 */
function switchTask(s, taskId) {
  if (!s) return false;
  const t = (s.tasks || []).find((x) => x.id === taskId);
  if (!t) return false;
  if (s.activeTaskId === t.id) { state.taskPopOpen = false; renderTaskBar(); return true; }
  if (state.editingProp) { state.editingProp = null; state.editDraft = null; state.editCheck = false; }
  s.activeTaskId = t.id;
  state.taskPopOpen = false;
  state.editingTaskId = null;
  renderAi();
  return true;
}

function editTask(s, taskId, title) {
  const t = (s.tasks || []).find((x) => x.id === taskId);
  if (!t) return;
  const v = String(title || '').trim();
  if (v) t.title = v.slice(0, 24);
  t.autoTitle = false;
  state.editingTaskId = null;
  renderTaskBar();
}

/* AI 区输入框里的任务命令：/new [标题]、/resume、/resume <n|id>、/clear */
function handleAiSlash(text) {
  const s = activeSession();
  if (!s) { toast('请先连接一台主机', 'warn'); return true; }
  const raw = text.trim();
  if (!raw.startsWith('/')) return false;
  const parts = raw.slice(1).split(/\s+/);
  const cmd = (parts[0] || '').toLowerCase();
  const rest = parts.slice(1).join(' ').trim();

  if (cmd === 'new') {
    newTaskFromUI(rest || undefined);
    return true;
  }
  if (cmd === 'resume' || cmd === 'tasks' || cmd === 'list') {
    if (cmd === 'resume' && rest) {
      let t = null;
      const m = /^#?(\d+)$/.exec(rest);
      if (m) {
        const n = Number(m[1]);
        // 带 # 的按任务编号（/resume #2）；纯数字优先按任务列表里的位置（/resume 2），找不到再按编号兜底
        if (rest.startsWith('#')) t = (s.tasks || []).find((x) => x.seq === n) || null;
        else {
          const ordered = [...(s.tasks || [])].sort((a, b) => taskStamp(b) - taskStamp(a));
          t = ordered[n - 1] || (s.tasks || []).find((x) => x.seq === n) || null;
        }
      } else {
        t = (s.tasks || []).find((x) => x.id === rest || x.title === rest) || null;
      }
      if (!t) { toast(`没有找到任务「${rest}」，输入 /resume 查看任务列表`, 'warn'); return true; }
      switchTask(s, t.id);
      toast(`已切换到任务：${t.title}`, 'ai');
      return true;
    }
    state.taskPopOpen = true;
    renderTaskBar();
    toast(`当前会话共有 ${(s.tasks || []).length} 个任务，已展开任务列表`, 'ai');
    return true;
  }
  if (cmd === 'clear') {
    clearActiveTaskMessages(s);
    return true;
  }
  toast(`未知命令 /${cmd}，支持 /new、/resume、/clear`, 'warn');
  return true;
}

/* 清空当前任务对话（不删除任务本身；当前任务内待确认提案作废） */
function clearActiveTaskMessages(s) {
  if (!s) return;
  const t = activeTask(s);
  if (!t) return;
  if (state.editingProp && state.proposals[state.editingProp] && state.proposals[state.editingProp].taskId === t.id) {
    state.editingProp = null; state.editDraft = null; state.editCheck = false;
  }
  Object.values(state.proposals).forEach((p) => {
    if (p.taskId === t.id && p.status === 'pending') p.status = 'rejected';
  });
  t.messages = [{ role: 'ai', text: welcomeText() }];
  renderAi();
}

function proposalHtml(p) {
  const cmdNow = p.finalCmd || p.cmd;
  const risk = riskOf(cmdNow);
  const s = state.sessions.find((x) => x.id === p.sessionId);
  const target = s ? sessionLabel(s) : '会话已关闭';
  const me = activeSession();
  const inThis = me && me.id === p.sessionId;
  const editing = state.editingProp === p.id;
  const modified = p.status === 'done' && p.finalCmd && p.finalCmd !== p.cmd;

  // 在 AI 面板里内联编辑命令：输入即重算风险；高风险未勾选确认时锁定「确认执行」
  const draft = editing && state.editDraft != null ? state.editDraft : cmdNow;
  const riskDraft = riskOf(draft);
  const needCheck = riskDraft === 'high';
  const checked = !!state.editCheck;
  const canApprove = !!draft.trim() && (!needCheck || checked);

  const body = editing
    ? `<textarea class="pf-cmd-edit" id="editCmd" data-edit-prop="${p.id}" rows="1" spellcheck="false" placeholder="输入命令…">${esc(draft)}</textarea>
      <div class="pf-note ${riskDraft}" id="editNote">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9L2.4 18a2 2 0 001.7 3h15.8a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"/></svg>
        <span id="editNoteText">${esc(warnText(riskDraft))}</span>
      </div>
      <label class="pf-check" id="editCheckWrap" style="display:${needCheck ? 'flex' : 'none'}">
        <input type="checkbox" id="editCheck" data-edit-check="${p.id}" ${checked ? 'checked' : ''} />
        <span>我已了解该命令的影响，确认在目标主机上执行</span>
      </label>
      <div class="pf-edit-tip">直接在上方修改命令，风险会实时重算；Esc 取消编辑</div>`
    : `<div class="cmd">${esc(cmdNow)}</div>`;

  let foot = '';
  if (p.status === 'pending') {
    const taskName = (() => {
      if (!s) return '';
      const t = (s.tasks || []).find((x) => x.id === p.taskId);
      if (!t) return '';
      return t.id === s.activeTaskId ? '' : ` · 任务「${t.title}」`;
    })();
    const targetTxt = `→ ${esc(s ? s.host.name : '已关闭')}${esc(taskName)} · 等待确认${inThis ? '' : '（在切换会话前已发起）'}`;
    if (editing) {
      foot = `<span class="target" title="${esc(target)}">${targetTxt}</span>
        <button class="t-btn" data-p-act="cancel-edit" data-prop="${p.id}">取消</button>
        <button class="t-btn ai" data-p-act="approve" data-prop="${p.id}" id="editApprove" ${canApprove ? '' : 'disabled'}>确认执行</button>`;
    } else {
      foot = `<span class="target" title="${esc(target)}">${targetTxt}</span>
        <button class="t-btn" data-p-act="reject" data-prop="${p.id}">拒绝</button>
        <button class="t-btn" data-p-act="edit" data-prop="${p.id}">修改</button>
        <button class="t-btn ai" data-p-act="approve" data-prop="${p.id}">确认执行</button>`;
    }
  } else if (p.status === 'done') {
    foot = `<span class="target">→ ${esc(target)}</span><span class="status-pill ok">✓ 已确认执行${modified ? ' · 命令已修改' : ''}</span>`;
  } else if (p.status === 'rejected') {
    foot = `<span class="target">→ ${esc(target)}</span><span class="status-pill no">已拒绝 · 未发送</span>`;
  }
  return `<div class="proposal ${p.status}${editing ? ' editing' : ''}" data-prop="${p.id}">
    <div class="proposal-head">
      <span>✦</span> 建议命令
      <span class="spacer"></span>
      <span class="risk ${editing ? riskDraft : risk}">${riskLabel(editing ? riskDraft : risk)}</span>
    </div>
    <div class="why">${esc(p.why || '')}</div>
    ${body}
    <div class="proposal-foot">${foot}</div>
  </div>`;
}

/* 内联编辑时只更新风险徽标 / 提示 / 勾选框 / 确认按钮，避免重建整块对话导致输入焦点丢失 */
function updateEditRiskUI() {
  const p = state.proposals[state.editingProp];
  if (!p) return;
  const draft = state.editDraft != null ? state.editDraft : p.cmd;
  const risk = riskOf(draft);
  const card = dom.aiMessages.querySelector(`.proposal[data-prop="${p.id}"]`);
  if (!card) return;
  const badge = card.querySelector('.proposal-head .risk');
  if (badge) { badge.className = `risk ${risk}`; badge.textContent = riskLabel(risk); }
  const note = card.querySelector('#editNote');
  if (note) note.className = `pf-note ${risk}`;
  const noteText = card.querySelector('#editNoteText');
  if (noteText) noteText.textContent = warnText(risk);
  const wrap = card.querySelector('#editCheckWrap');
  if (wrap) {
    wrap.style.display = risk === 'high' ? 'flex' : 'none';
    if (risk !== 'high' && state.editCheck) {
      // 风险回落后重置勾选，避免下次再变高风险时沿用旧的确认
      state.editCheck = false;
      const cb = wrap.querySelector('input[type="checkbox"]');
      if (cb) cb.checked = false;
    }
  }
  const btn = card.querySelector('#editApprove');
  if (btn) btn.disabled = !String(draft).trim() || (risk === 'high' && !state.editCheck);
}

function renderAll() {
  renderHosts();
  renderSessions();
  renderTabs();
  renderTerm();
  renderTermStatus();
  renderAi();
  renderSideTab();
  renderSftp();
}

/* ---------------- 左侧双 Tab 切换 ---------------- */
function setSideTab(tab) {
  state.sideTab = tab === 'sftp' ? 'sftp' : 'hosts';
  $$('.side-tab').forEach((b) => {
    const on = b.dataset.sideTab === state.sideTab;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  dom.paneHosts.classList.toggle('active', state.sideTab === 'hosts');
  dom.paneSftp.classList.toggle('active', state.sideTab === 'sftp');
}

function renderSideTab() {
  setSideTab(state.sideTab);
  dom.sftpTabDot.classList.toggle('live', !!activeSession());
}

/* ---------------- 风险与文案 ---------------- */
function riskOf(cmd) {
  const s = String(cmd).toLowerCase();
  const high = /(\brm\s|\breboot\b|\bshutdown\b|\bmkfs\b|\bdd\s+if=|drop\s+(table|database)|\btruncate\b|-delete\b|kill\s+-9|chmod\s+-r\s+777|systemctl\s+(restart|stop|disable)|\bsudo\s+reboot|docker\s+(rm|rmi|system\s+prune)|git\s+reset\s+--hard)/;
  const mid = /(systemctl\s+reload|apt(-get)?\s+(install|remove|upgrade)|\byum\s|\bdnf\s|docker\s+(compose\s+up|run|build)|\bkubectl\s+(apply|delete|scale)|git\s+pull|\btar\s+-czf|mysql\s+-e|service\s+\w+\s+restart)/;
  if (high.test(s)) return 'high';
  if (mid.test(s)) return 'mid';
  return 'low';
}
const riskLabel = (r) => ({ low: '低风险 · 只读', mid: '中风险 · 变更', high: '高风险 · 注意' }[r] || '低风险 · 只读');
const warnText = (r) => ({
  low: '该命令为只读操作，不会修改主机状态。',
  mid: '该命令会变更主机状态（服务 / 文件 / 容器），请确认目标会话无误后再执行。',
  high: '该命令具有破坏性或会中断服务，且无法撤销。请确认已了解影响，并勾选确认后再执行。',
}[r] || '该命令为只读操作，不会修改主机状态。');

/* ---------------- 终端输出模拟 ---------------- */
function simOutput(raw, s) {
  const h = s.host;
  const rawCmd = raw.trim();
  const cmd = rawCmd.replace(/^sudo\s+/, '');
  const lines = [];
  const push = (t, c = '') => lines.push({ t, c });
  const HOME = `/home/${s.user}`;

  if (/^df\b/.test(cmd)) {
    push('Filesystem      Size  Used Avail Use% Mounted on');
    push(`/dev/vda1        ${h.diskTotal.padStart(4)}  ${h.diskUsed.padStart(4)}  ${h.diskAvail.padStart(4)}  ${String(h.diskPct).padStart(2)}% /`);
    push('tmpfs           3.9G     0  3.9G   0% /dev/shm');
    push(`/dev/vdb1       492G  418G   50G  90% /data`);
    push('overlay          99G   71G   24G  76% /var/lib/docker/overlay2', 'dim');
    if (h.diskPct >= 70 || h.dataPct >= 85) push('提示：/data 分区使用率已超过 90%，建议尽快清理日志或扩容。', 'warn');
  } else if (/^du\b/.test(cmd)) {
    push('812M\t/data/docker/overlay2', 'dim');
    push('3.1G\t/data/logs');
    push('1.8G\t/data/logs/nginx');
    push('642M\t/data/logs/app');
    push('96M\t/var/log/journal');
    push('12M\t/var/cache/apt');
  } else if (/^free\b/.test(cmd)) {
    push('               total        used        free      shared  buff/cache   available');
    push(`Mem:          ${h.memTotal.padStart(5)}       ${h.memUsed.padStart(5)}       1.2Gi        18Mi       3.4Gi       4.2Gi`);
    push('Swap:          2.0Gi          0B       2.0Gi');
  } else if (/^uptime\b/.test(cmd)) {
    push(` 21:18:42 up ${h.uptime},  2 users,  load average: ${h.load}`);
  } else if (/^top\b/.test(cmd)) {
    push(`top - 21:18:44 up ${h.uptime},  2 users,  load average: ${h.load}`);
    push('Tasks: 128 total,   2 running, 126 sleeping,   0 stopped,   0 zombie');
    push('%Cpu(s):  6.2 us,  1.8 sy,  0.0 ni, 91.2 id,  0.8 wa,  0.0 hi,  0.0 si,  0.0 st');
    push(`MiB Mem :  ${h.memTotal} total,   1.2Gi free,  ${h.memUsed} used,  3.4Gi buff/cache`);
    push('MiB Swap:   2.0Gi total,   2.0Gi free,     0B used.');
    push('');
    push('    PID USER      PR  NI    VIRT    RES  %CPU  %MEM     TIME+ COMMAND');
    push('  1842 www-data  20   0  312480  42210   4.3   0.6   1:12.33 nginx');
    push('  2741 deploy    20   0 1520352 318240   2.8   3.9  22:41.10 node');
    push('  1198 redis     20   0  184320  28160   1.2   0.4   9:02.71 redis-server');
    push('   912 root      20   0   98216  12104   0.3   0.2   3:18.05 sshd');
  } else if (/^ps\b/.test(cmd)) {
    push('  PID  PPID %CPU %MEM     ELAPSED CMD');
    push(' 2741     1  2.8  3.9    5-04:12:44 node /srv/app/server.js');
    push(' 1842     1  4.3  0.6    5-04:12:41 nginx: master process /usr/sbin/nginx');
    push('  912     1  0.3  0.2    23-04:12:09 /usr/sbin/sshd -D');
    push(' 4411     1  0.1  0.1       03:21.5 containerd-shim-runc-v2 -namespace moby');
  } else if (/^ss\b/.test(cmd)) {
    push('Netid State  Recv-Q Send-Q Local Address:Port Peer Address:Port Process');
    push('tcp   LISTEN 0      4096   0.0.0.0:22         0.0.0.0:*         users:(("sshd",pid=912,fd=3))');
    push('tcp   LISTEN 0      511    0.0.0.0:80         0.0.0.0:*         users:(("nginx",pid=1844,fd=6))');
    push('tcp   LISTEN 0      511    0.0.0.0:443        0.0.0.0:*         users:(("nginx",pid=1844,fd=7))');
    push('tcp   LISTEN 0      511    127.0.0.1:8080     0.0.0.0:*         users:(("node",pid=2741,fd=21))');
    push('tcp   LISTEN 0      511    127.0.0.1:6379     0.0.0.0:*         users:(("redis-server",pid=1198,fd=6))');
  } else if (/^systemctl\s+status\s+\S+/.test(cmd)) {
    push('● nginx.service - A high performance web server and a reverse proxy server');
    push('     Loaded: loaded (/lib/systemd/system/nginx.service; enabled; vendor preset: enabled)');
    push('     Active: active (running) since Mon 2026-12-28 09:12:04 CST; 12h ago');
    push('       Docs: man:nginx(8)');
    push('   Main PID: 1842 (nginx)');
    push('      Tasks: 5 (limit: 9414)');
    push('     Memory: 14.2M');
    push('        CPU: 1.482s');
    push('     CGroup: /system.slice/nginx.service');
    push('             ├─1842 "nginx: master process /usr/sbin/nginx -g daemon on; master_process on;"');
    push('             └─1844 "nginx: worker process"', 'dim');
  } else if (/nginx\s+-t/.test(cmd)) {
    push('nginx: the configuration file /etc/nginx/nginx.conf syntax is ok', 'good');
    push('nginx: configuration file /etc/nginx/nginx.conf test is successful', 'good');
  } else if (/tail\b.*error\.log|grep\b.*error/i.test(cmd)) {
    push('2026-12-28 20:41:07 [error] 1844#1844: *88213 upstream timed out (110: Connection timed out) while reading response header from upstream, client: 10.0.8.21, server: api.example.com, request: "GET /api/orders?page=2 HTTP/1.1", upstream: "http://127.0.0.1:8080/api/orders?page=2"', 'err');
    push('2026-12-28 20:41:12 [error] 1844#1844: *88217 connect() failed (111: Connection refused) while connecting to upstream, client: 10.0.8.33, request: "POST /api/pay/callback HTTP/1.1"', 'err');
    push('2026-12-28 20:43:55 [error] 1844#1844: *88240 upstream timed out (110: Connection timed out) while reading response header from upstream, client: 10.0.8.21, request: "GET /api/orders?page=3 HTTP/1.1"', 'err');
    push('2026-12-28 20:47:01 [crit] 1844#1844: *88302 SSL_do_handshake() failed (SSL: error:141CF06C:SSL routines:tls_parse_ctos_key_share) while SSL handshaking', 'err');
    push('共 4 条 error / crit 级别记录（最近 200 行，时间范围 20:41 ~ 20:47）', 'warn');
  } else if (/^journalctl\b/.test(cmd)) {
    push('12月 28 20:41:07 prod-web-01 node[2741]: upstream request timeout after 30000ms path=/api/orders');
    push('12月 28 20:41:12 prod-web-01 node[2741]: ECONNREFUSED 127.0.0.1:5432 (postgres)');
    push('12月 28 20:44:20 prod-web-01 node[2741]: reconnected to postgres successfully');
    push('12月 28 20:47:01 prod-web-01 sshd[9129]: Accepted publickey for deploy from 10.0.8.5 port 51221');
    push('12月 28 20:52:33 prod-web-01 systemd[1]: Started Session 4821 of user deploy.');
  } else if (/^curl\b/.test(cmd)) {
    push('http_code=200 time_total=0.083s', 'good');
  } else if (/^whoami\b/.test(cmd)) {
    push(s.user);
    push(`uid=1000(${s.user}) gid=1000(${s.user}) groups=1000(${s.user}),27(sudo),999(docker)`, 'dim');
  } else if (/^uname\b/.test(cmd)) {
    push(`Linux ${h.name} ${h.kernel} #1 SMP x86_64 GNU/Linux`);
    push('PRETTY_NAME="Linux"', 'dim');
  } else if (/^date\b|timedatectl/.test(cmd)) {
    push('Mon Dec 28 21:18:44 CST 2026');
    push('               Time zone: Asia/Shanghai (CST, +0800)', 'dim');
    push('System clock synchronized: yes · NTP service: active', 'dim');
  } else if (/^ls\b/.test(cmd)) {
    push('total 48K');
    push('drwxr-xr-x  5 deploy deploy 4.0K Dec 28 09:12 .');
    push('drwxr-xr-x  3 root   root   4.0K Nov 02 10:04 ..');
    push('-rw-r--r--  1 deploy deploy  388 Dec 20 15:40 .env');
    push('drwxr-xr-x  6 deploy deploy 4.0K Dec 26 18:22 config');
    push('drwxr-xr-x 12 deploy deploy 4.0K Dec 28 09:05 logs');
    push('-rwxr-xr-x  1 deploy deploy 1.4M Dec 28 09:05 server.js');
  } else if (/^pwd\b/.test(cmd)) {
    push(s.cwd === '~' ? HOME : s.cwd.startsWith('~/') ? `${HOME}/${s.cwd.slice(2)}` : s.cwd);
  } else if (/^docker\s+ps/.test(cmd)) {
    push('NAMES           IMAGE                    STATUS          PORTS');
    push('app-web         app/server:1.14.2        Up 12 hours     0.0.0.0:8080->8080/tcp');
    push('app-worker      app/server:1.14.2        Up 12 hours');
    push('redis           redis:7.2-alpine         Up 5 days       127.0.0.1:6379->6379/tcp');
    push('postgres        postgres:16              Up 5 days       127.0.0.1:5432->5432/tcp');
  } else if (/^kubectl\b/.test(cmd)) {
    push('NAMESPACE     NAME                        READY   STATUS    RESTARTS   AGE');
    push('production    api-gateway-7c9d4b-x2k    1/1     Running   0          12h');
    push('production    order-service-5f8b9-qa1    1/1     Running   1          3d');
    push('production    web-frontend-84c7d-mm2     1/1     Running   0          6d');
  } else if (/^mysql\b/.test(cmd)) {
    push('Id      User    Host            db      Command    Time    State   Info');
    push('48213   app     10.0.12.31:4122 app     Query      0       init    SHOW FULL PROCESSLIST');
    push('48217   app     10.0.12.31:4130 app     Sleep      12      -       NULL');
    push('48219   app     10.0.12.31:4131 app     Query      3       Sending data SELECT * FROM orders WHERE status=...');
  } else if (/^sudo\s+ufw\b|^ufw\b/.test(cmd)) {
    push('Status: active', 'good');
    push('To                         Action      From');
    push('22/tcp                     ALLOW       10.0.0.0/8');
    push('80,443/tcp                 ALLOW       Anywhere');
    push('8080/tcp                   DENY        Anywhere', 'dim');
  } else if (/^find\b.*-delete|-mtime\s+\+7/.test(cmd)) {
    push('/var/log/nginx/access.log.3.gz');
    push('/var/log/nginx/error.log.2.gz');
    push('/var/log/syslog.1');
    push('已删除 3 个文件，共释放 428M', 'good');
  } else if (/^find\b.*-size/.test(cmd)) {
    push('1240.5M /data/logs/nginx/access.log.1');
    push('512.0M /data/backup/db-2026-12-20.sql.gz');
    push('388.2M /data/logs/app/app.log');
    push('241.7M /var/lib/docker/overlay2/8a3f.../merged/tmp/cache.bin');
  } else if (/^tar\b/.test(cmd)) {
    push('已生成 /tmp/backup-2026-12-28.tar.gz（186M）', 'good');
    push('耗时 6.2s，压缩率 38%', 'dim');
  } else if (/^cd\b/.test(cmd)) {
    const target = cmd.replace(/^cd\s*/, '').trim();
    if (target && target !== '~' && !target.startsWith('/')) {
      push(`cd: ${target}: No such file or directory`, 'err');
    } else {
      s.cwd = target === '~' || !target ? '~' : target;
    }
  } else if (/^git\s+pull|^docker\s+compose\s+up/.test(cmd)) {
    push('Already up to date.');
    push('[+] Running 2/2');
    push(' ✔ Container app-web     Started    1.4s');
    push(' ✔ Container app-worker  Started    0.9s', 'good');
  } else if (/^systemctl\s+restart\s+nginx|^service\s+nginx\s+restart/.test(cmd)) {
    push('正在重启 nginx.service …');
    push('● nginx.service - A high performance web server and a reverse proxy server', 'dim');
    push('     Active: active (running) since Mon 2026-12-28 21:19:02 CST; 1s ago', 'good');
    push('   Main PID: 18923 (nginx)');
    push('nginx.service 已重启，监听 80 / 443 正常', 'good');
  } else if (/^systemctl\s+(stop|disable)/.test(cmd)) {
    push('已停止对应服务，相关端口已释放。', 'warn');
  } else if (/^sudo\s+reboot|^reboot\b|^shutdown\b/.test(cmd)) {
    push('Broadcast message from root@' + h.name + ' (pts/0) (Mon 2026-12-28 21:19:05 CST):');
    push('The system is going down for reboot NOW!', 'err');
  } else if (/^echo\b/.test(cmd)) {
    push(rawCmd.replace(/^sudo\s+/, '').replace(/^echo\s+/, '').replace(/^["']|["']$/g, ''));
  } else if (/^cat\s+\/etc\/os-release/.test(cmd)) {
    push('NAME="Linux"', 'dim');
  } else if (/^hostname\b/.test(cmd)) {
    push(h.name);
  } else if (/^exit\b|^logout\b/.test(cmd)) {
    push('logout', 'dim');
    push(`Connection to ${h.ip} closed.`, 'dim');
  } else {
    push(`（原型模拟）命令已发送到 ${h.name}，此处省略真实 SSH 输出。`, 'dim');
  }
  return lines;
}

/* ---------------- 终端执行 ---------------- */
async function runCommand(s, raw, opts = {}) {
  const cmd = raw.trim();
  if (!cmd) return;
  if (cmd === 'clear') {
    s.entries = [];
    if (s.id === state.activeId) renderTerm();
    return;
  }
  s.entries.push({ kind: 'cmd', cmd });
  if (!opts.fromAi) { s.history.push(cmd); state.histIdx = -1; }
  if (s.id === state.activeId) { renderTerm(); scrollTerm(); }
  const outs = simOutput(cmd, s);
  const step = outs.length > 8 ? 28 : 55;
  for (const o of outs) {
    await sleep(step);
    s.entries.push({ kind: 'out', text: o.t, cls: o.c });
    if (s.id === state.activeId) { renderTerm(); scrollTerm(); }
  }
  if (s.id === state.activeId) scrollTerm();
}

/* ---------------- AI 意图匹配 ---------------- */
function matchIntent(text, session) {
  const t = text.trim();
  const low = t.toLowerCase();
  const has = (...kws) => kws.some((k) => (k instanceof RegExp ? k.test(low) : low.includes(k)));

  // 纯对话 / 帮助
  if (/^(你好|hi|hello|嗨|在吗)/i.test(t) || has('你能做什么', '能干什么', '怎么用', '帮助', 'help')) {
    return { reply: '我是 Pilot AI：你把想做的事用日常语言说给我，我会结合当前连接的会话生成一条（或几条）命令，并标注风险等级。只有你在确认弹窗里点下「确认执行」后，命令才会发送到目标主机。\n\n例如：「磁盘占用最大的目录」「检查 nginx 错误日志」「哪些端口在监听」「重启 nginx 服务」。' };
  }

  let r = null;
  const R = (o) => { r = o; return r; };

  if (has('磁盘占用最大', '最大的目录', '哪个目录', '目录占用', /du\s/, '空间最大')) {
    R({ cmd: 'sudo du -xh --max-depth=1 / 2>/dev/null | sort -hr | head -n 10', why: '按一级目录统计占用并从大到小排序，快速定位空间消耗最大的目录。', reply: '我按目录大小排了序来定位占用最大的目录，这条命令是只读的。' });
  } else if (has(/磁盘|disk|空间|df\b/, '存满', '剩余空间')) {
    R({ cmd: 'df -h', why: '查看各挂载点的总容量、已用和可用空间，先确认是哪个分区空间紧张。', reply: '先看一下当前各分区的磁盘使用情况，确认是哪个挂载点比较紧张。' });
  } else if (has(/内存|memory|free\b/, 'swap')) {
    R({ cmd: 'free -h', why: '查看物理内存与 Swap 的使用量及 buff/cache 占用。', reply: '我来查看当前的内存使用情况。' });
  } else if (has(/cpu|负载|load/, '性能', '卡顿')) {
    R({ cmd: 'uptime && top -bn1 | head -n 12', why: '先看系统平均负载，再抓取一次瞬时 CPU 占用最高的进程快照。', reply: '先看负载均值，再抓一帧 CPU 占用最高的进程。' });
  } else if (has('重启', 'restart', '重新启动')) {
    const svc = /(nginx|docker|mysql|redis|node|postgres)/.exec(low)?.[1] || 'nginx';
    R({ cmd: `sudo systemctl restart ${svc}`, why: `重启 ${svc} 服务。重启期间该服务会短暂不可用，如果它前面有负载均衡，流量会切到其他实例。`, reply: `重启 ${svc} 会中断正在处理的请求几秒钟，我把它标记为高风险，需要你明确确认。` });
  } else if (has(/清理|删除|释放|清空/, /日志|log/)) {
    R({ cmd: "sudo find /var/log -type f -name '*.log.*' -mtime +7 -print -delete", why: '删除 /var/log 下 7 天前的归档轮转日志（*.log.*），保留当前正在写入的日志文件。', reply: '清理 7 天前的归档日志可以释放一部分磁盘。注意删除不可恢复，我标记为高风险。' });
  } else if (has(/错误日志|报错|异常|error\s*log/, '出错了', '查错')) {
    R({ cmd: "sudo tail -n 200 /var/log/nginx/error.log | grep -iE 'error|crit|emerg' | tail -n 20", why: '从 nginx 错误日志最近 200 行里筛出 error / crit 级别记录，定位最近的异常请求。', reply: '我准备在 nginx 错误日志里检索最近的异常记录。' });
  } else if (has(/日志/, /journalctl|tail|最近|看/)) {
    R({ cmd: 'journalctl -u nginx -n 50 --no-pager', why: '查看 nginx 服务最近 50 条 systemd 日志，了解启动和运行情况。', reply: '先看 nginx 服务最近的系统日志。' });
  } else if (has('nginx', /web服务|web\s*服务/, '站点') && has(/状态|status|运行|活着|挂了|正常/)) {
    R({ cmd: 'systemctl status nginx --no-pager -l', why: '查看 nginx 服务的运行状态、主进程和最近日志。', reply: '先确认 nginx 服务本身的运行状态。' });
  } else if (has(/nginx.*配置|配置.*检测|nginx\s*-t/, '配置对不对')) {
    R({ cmd: 'sudo nginx -t', why: '校验 nginx 配置文件语法是否正确，不会重载服务。', reply: '用 nginx -t 校验一下配置文件语法。' });
  } else if (has(/端口|监听|port/, 'port')) {
    R({ cmd: 'ss -tunlp', why: '列出所有 TCP/UDP 监听端口及对应进程，确认服务是否监听在预期地址。', reply: '列出当前主机上正在监听的端口和对应进程。' });
  } else if (has(/进程|process/, '谁在跑')) {
    R({ cmd: 'ps -eo pid,ppid,pcpu,pmem,etime,cmd --sort=-pcpu | head -n 12', why: '按 CPU 占用倒序列出前 12 个进程，看是谁在消耗资源。', reply: '按 CPU 占用排序列出当前进程。' });
  } else if (has(/docker|容器/)) {
    R({ cmd: "docker ps -a --format 'table {{.Names}}\\t{{.Image}}\\t{{.Status}}\\t{{.Ports}}'", why: '列出所有容器（含已停止的）及其镜像、状态和端口映射。', reply: '查看一下这台机器上的容器列表。' });
  } else if (has(/k8s|kubectl|pod/, '集群')) {
    R({ cmd: 'kubectl get pods -A -o wide | head -n 30', why: '查看所有命名空间下 Pod 的运行状态与所在节点。', reply: '查看集群里各命名空间的 Pod 状态。' });
  } else if (has(/mysql/, '连接数', '慢查询') || (has('数据库', 'db') && has('连接', '会话', '查询', '状态', '进程'))) {
    R({ cmd: 'mysql -e "SHOW FULL PROCESSLIST"', why: '查看数据库当前连接和正在执行的 SQL，排查慢查询或连接堆积。', reply: '查看数据库当前的连接和查询列表。' });
  } else if (has(/健康|health|探活|接口/, 'curl')) {
    R({ cmd: "curl -sS -m 5 -o /dev/null -w 'http_code=%{http_code} time_total=%{time_total}s\\n' http://127.0.0.1/health", why: '请求本机健康检查接口，只关心状态码和耗时，不输出响应体。', reply: '对本机健康检查接口做一次探活。' });
  } else if (has(/部署|发布|deploy/, '更新代码', '拉代码', 'pull')) {
    R({ cmd: 'cd /srv/app && git pull --ff-only && docker compose up -d --build', why: '拉取最新代码并以 fast-forward 方式合并，然后重建并滚动更新容器。如果本地有冲突会直接中止，不会强行覆盖。', reply: '走一次标准的发布流程：拉代码 → 重建容器。这会变更线上状态，标记为中风险。' });
  } else if (has('防火墙', 'ufw', 'iptables', '安全组')) {
    R({ cmd: 'sudo ufw status verbose', why: '查看防火墙是否启用及当前放行规则。', reply: '查看一下当前防火墙状态与规则。' });
  } else if (has(/时间|时钟|时区|date/, 'ntp')) {
    R({ cmd: "date && timedatectl | grep -E 'Time zone|synchronized'", why: '确认系统时间、时区以及 NTP 同步状态。', reply: '检查系统时间和时区同步情况。' });
  } else if (has('whoami', '当前用户', '什么权限', '我是谁')) {
    R({ cmd: 'whoami && id', why: '确认当前登录用户及其所属用户组（判断是否有 sudo / docker 权限）。', reply: '确认一下当前会话的用户身份和权限组。' });
  } else if (has('系统信息', '系统版本', '环境', 'uname', '内核', '什么系统')) {
    R({ cmd: "uname -a && grep -E '^(PRETTY_NAME|VERSION_ID)=' /etc/os-release", why: '查看内核版本和发行版信息，便于判断可用命令和软件包管理器。', reply: '查看当前主机的内核与发行版信息。' });
  } else if (has('大文件', '最大的文件', '找大文件')) {
    R({ cmd: "sudo find / -xdev -type f -size +200M -printf '%s %p\\n' 2>/dev/null | sort -nr | head -n 10", why: '在根分区查找大于 200MB 的文件并按大小排序，定位异常大文件。', reply: '查找根分区下大于 200MB 的文件，看看有没有异常的大文件。' });
  } else if (has('备份', 'backup')) {
    R({ cmd: 'tar -czf /tmp/backup-$(date +%F).tar.gz /srv/app', why: '把 /srv/app 打包压缩到 /tmp，文件名带当天日期。会占用磁盘空间，标记为中风险。', reply: '对应用目录做一次打包备份。会写入 /tmp，属于变更类操作。' });
  } else if (has('监听', 'nginx') && has('状态')) {
    R({ cmd: 'systemctl status nginx --no-pager -l', why: '查看 nginx 服务状态。', reply: '查看 nginx 服务状态。' });
  } else if (has('文件', 'ls', '目录里', '当前目录')) {
    R({ cmd: 'ls -lah', why: '以易读方式列出当前目录下的文件及其权限、大小、修改时间。', reply: '列出当前目录的内容。' });
  } else if (has('当前路径', '在哪个目录', 'pwd')) {
    R({ cmd: 'pwd', why: '打印当前工作目录。', reply: '确认一下当前所在的目录。' });
  }

  if (r) {
    r.cmd = r.cmd.trim();
    if (!session) {
      return { needSession: true, reply: `我已经知道该执行什么了（候选命令：${r.cmd}），但现在没有绑定任何会话。请先在左侧「主机管理」连接一台主机，再把这条命令发过去。`, cmd: null };
    }
    return r;
  }

  return {
    reply: `我暂时没把「${t}」映射到一条足够可靠的命令，为了避免误操作就不猜了。\n\n可以换个更具体的说法，比如：\n· 「磁盘占用最大的目录」\n· 「nginx 最近有什么错误日志」\n· 「哪些端口正在监听」\n· 「重启 nginx 服务」\n\n也可以直接在终端里手动输入命令；如果你在 AI 指令模式下，按 Esc 可回到普通命令模式。`,
  };
}

/* ---------------- AI 对话（按「会话 · 任务」隔离） ---------------- */
async function pushAiNote(session, text) {
  if (!session) return;
  const t = activeTask(session);
  t.messages.push({ role: 'ai', text });
  t.updatedAt = Date.now();
  if (session.id === state.activeId) renderAi();
}

function showTyping() {
  const el = document.createElement('div');
  el.className = 'msg ai';
  el.innerHTML = `<div class="avatar">✦</div><div class="bubble" style="color:var(--muted)">正在结合当前会话上下文分析…</div>`;
  dom.aiMessages.appendChild(el);
  dom.aiMessages.scrollTop = dom.aiMessages.scrollHeight;
  return el;
}

async function askAI(text) {
  const clean = text.trim();
  if (!clean) return;
  // 输入框里的任务命令（/new、/resume、/clear）
  if (handleAiSlash(clean)) return;
  const session = activeSession();
  if (!session) { toast('请先在左侧「设备列表」连接一台主机', 'warn'); return; }
  if (state.aiPendingBy[session.id]) return;
  // AI 区被折叠时自动展开，保证用户能看到生成中的状态与提案
  if (dom.aiPanel.classList.contains('collapsed')) togglePanel('ai', true);
  const sid = session.id;
  const task = activeTask(session);
  const tid = task.id;
  state.aiPendingBy[sid] = true;
  task.messages.push({ role: 'user', text: clean });
  if (task.autoTitle) {
    task.title = clean.length > 16 ? clean.slice(0, 16) + '…' : clean;
    task.autoTitle = false;
  }
  task.updatedAt = Date.now();
  renderAi();
  const typing = showTyping();
  await sleep(650);
  typing.remove();

  // 等待期间用户可能切换了会话或任务：结果仍写回发起任务的 task.messages
  const res = matchIntent(clean, session);
  if (!res.cmd) {
    task.messages.push({ role: 'ai', text: res.reply });
  } else {
    const p = {
      id: uid('prop'), cmd: res.cmd, why: res.why, risk: riskOf(res.cmd),
      sessionId: sid, taskId: tid, status: 'pending', createdAt: Date.now(),
    };
    state.proposals[p.id] = p;
    // 命令、风险与确认/修改/拒绝只出现在会话内 AI 区的提案卡片里，不写入终端条目
    task.messages.push({ role: 'ai', text: res.reply, proposalId: p.id });
    task.updatedAt = Date.now();
    renderSessions();
    if (sid === state.activeId) renderAi();
    if (dom.aiPanel.classList.contains('collapsed')) togglePanel('ai', true);
    toast(`AI 生成了命令（${riskLabel(p.risk)}），请在会话 AI 区确认`, 'ai');
  }
  state.aiPendingBy[sid] = false;
  if (sid === state.activeId) renderAi();
}

/* ---------------- 提案流转 ---------------- */
function rejectProposal(id) {
  const p = state.proposals[id];
  if (!p || p.status !== 'pending') return;
  p.status = 'rejected';
  renderAll();
  toast('已拒绝该命令，未发送到任何主机', 'warn');
}

async function approveProposal(id, finalCmd) {
  const p = state.proposals[id];
  if (!p || p.status !== 'pending') return;
  const s = state.sessions.find((x) => x.id === p.sessionId);
  if (!s) {
    toast('目标会话已关闭，命令未执行。请重新选择会话后再试。', 'warn');
    renderAll();
    return;
  }
  p.status = 'done';
  p.finalCmd = finalCmd;
  p.executedAt = Date.now();
  state.editingProp = null;
  if (state.activeId !== s.id) state.activeId = s.id;
  renderAll();
  toast(`已确认，正在 ${s.host.name} 上执行`, 'ok');
  await runCommand(s, finalCmd, { fromAi: true });
}

/* ---------------- 确认弹窗 ---------------- */
/* ---------------- AI 面板内联确认 / 修改（不再弹窗，也不再出现在 shell 里） ---------------- */
function openEdit(id) {
  const p = state.proposals[id];
  if (!p || p.status !== 'pending') return;
  state.editingProp = id;
  state.editDraft = p.cmd;
  state.editCheck = false;
  renderAi();
  const ta = dom.aiMessages.querySelector('#editCmd');
  if (ta) {
    autoGrowEdit(ta);
    ta.focus();
    ta.setSelectionRange(ta.value.length, ta.value.length);
    const card = ta.closest('.proposal');
    if (card) card.scrollIntoView({ block: 'nearest' });
  }
}

function autoGrowEdit(ta) {
  ta.style.height = 'auto';
  ta.style.height = Math.min(140, ta.scrollHeight) + 'px';
}

/* 编辑框输入（不重建 DOM，保持光标）：同步草稿 → 实时重算风险与确认按钮状态 */
function onEditInput(e) {
  const ta = e.target.closest('#editCmd');
  if (!ta) return;
  state.editDraft = ta.value;
  autoGrowEdit(ta);
  updateEditRiskUI();
}

function bindAiMessagesEvents() {
  dom.aiMessages.addEventListener('click', (e) => {
    const act = e.target.closest('[data-p-act]');
    if (act) {
      const id = act.dataset.prop;
      const a = act.dataset.pAct;
      if (a === 'approve' && state.editingProp === id) {
        const v = state.editDraft != null ? state.editDraft : '';
        const p = state.proposals[id];
        const risk = riskOf(v);
        if (!v.trim() || (risk === 'high' && !state.editCheck)) return;
        state.editingProp = null;
        approveProposal(id, v);
        return;
      }
      if (a === 'cancel-edit') {
        state.editingProp = null; state.editDraft = null; state.editCheck = false;
        renderAi();
        dom.termInput.focus({ preventScroll: true });
        return;
      }
      onProposalAction(a, id);
      return;
    }
    // 点击卡片空白处（避免点进编辑框）不处理
  });

  dom.aiMessages.addEventListener('input', onEditInput);

  dom.aiMessages.addEventListener('change', (e) => {
    const cb = e.target.closest('#editCheck');
    if (!cb) return;
    const id = cb.dataset.editCheck;
    if (state.editingProp !== id) return;
    state.editCheck = cb.checked;
    updateEditRiskUI();
  });

  dom.aiMessages.addEventListener('keydown', (e) => {
    const ta = e.target.closest('#editCmd');
    if (!ta) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const id = ta.dataset.editProp;
      const p = state.proposals[id];
      if (!p) return;
      const v = ta.value;
      const risk = riskOf(v);
      if (!v.trim() || (risk === 'high' && !state.editCheck)) return;
      state.editingProp = null;
      approveProposal(id, v.trim());
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      state.editingProp = null; state.editDraft = null; state.editCheck = false;
      renderAi();
      dom.termInput.focus({ preventScroll: true });
    }
  });
}

/* ---------------- 面板折叠 ---------------- */
function togglePanel(which, forceOpen) {
  if (which === 'side') {
    const el = dom.sidebar;
    const willCollapse = forceOpen === true ? false : !el.classList.contains('collapsed');
    el.classList.toggle('collapsed', willCollapse);
  } else {
    const el = dom.aiPanel;
    const willCollapse = forceOpen === true ? false : !el.classList.contains('collapsed');
    el.classList.toggle('collapsed', willCollapse);
    syncAiResizer();
  }
}

/* AI 区折叠时隐藏拖动条 */
function syncAiResizer() {
  const rz = dom.aiResizer;
  if (!rz) return;
  rz.classList.toggle('hidden', dom.aiPanel.classList.contains('collapsed'));
}

/* ---------------- AI 模式 ---------------- */
function setAiMode(on) {
  state.aiMode = !!on;
  dom.termInput.classList.toggle('ai-mode', state.aiMode);
  dom.termInputLine.classList.toggle('ai-mode', state.aiMode);
  dom.modeIco.innerHTML = state.aiMode
    ? `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/></svg>`
    : `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 8l5 4-5 4M12 16h7"/></svg>`;
  const s = activeSession();
  dom.inputPrompt.style.display = state.aiMode ? 'none' : '';
  dom.termInput.placeholder = state.aiMode
    ? (s ? `用自然语言描述：想在 ${s.host.name} 上做什么？` : '用自然语言描述你想做什么…')
    : '输入命令，回车执行';
  if (state.aiMode) dom.termInput.focus();
}

/* ---------------- 事件绑定 ---------------- */
function bindSftpEvents() {
  // 左侧 Tab 切换
  document.querySelectorAll('.side-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      setSideTab(btn.dataset.sideTab);
      if (btn.dataset.sideTab === 'sftp') renderSftp();
    });
  });

  // 面包屑
  dom.sftpCrumb.addEventListener('click', (e) => {
    const seg = e.target.closest('[data-sftp-go]');
    if (seg) sftpEnter(seg.dataset.sftpGo);
  });

  // 上级目录 / 刷新
  dom.sftpUp.addEventListener('click', () => {
    const s = activeSession();
    if (!s) { toast('请先连接一台主机', 'warn'); return; }
    const abs = cleanPath(s, sftpPathOf(s));
    if (abs === '/') { toast('已经是根目录', 'ai'); return; }
    const parent = abs.slice(0, abs.lastIndexOf('/')) || '/';
    sftpEnter(parent);
  });
  dom.sftpRefresh.addEventListener('click', () => {
    if (!activeSession()) { toast('请先连接一台主机', 'warn'); return; }
    renderSftp();
    const s = activeSession();
    if (s) logSftp(s, `sftp> ls ${displayPath(s, sftpPathOf(s))}`, 'dim');
  });

  // 目录进入 / 文件下载
  dom.sftpList.addEventListener('click', (e) => {
    const dl = e.target.closest('[data-sf-dl]');
    if (dl) {
      e.stopPropagation();
      downloadFile(dl.dataset.sfDl, dl.dataset.sfName, dl.dataset.sfSize);
      return;
    }
    const folder = e.target.closest('[data-sf-dir]');
    if (folder) sftpEnter(folder.dataset.sfDir);
  });
  dom.sftpList.addEventListener('dblclick', (e) => {
    const row = e.target.closest('[data-sf-dir]');
    if (row) sftpEnter(row.dataset.sfDir);
  });

  // 选择文件上传
  dom.sftpUploadBtn.addEventListener('click', () => {
    if (!activeSession()) { toast('请先连接一台主机', 'warn'); return; }
    dom.sftpFileInput.value = '';
    dom.sftpFileInput.click();
  });
  dom.sftpFileInput.addEventListener('change', (e) => {
    const files = Array.from(e.target.files || []).map((f) => ({
      name: f.name, size: f.size,
      text: () => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => res(null); r.readAsText(f); }),
    }));
    uploadFiles(files);
  });

  // 拖拽上传：整个 SFTP 面板（含未显示状态时也拦截）
  const pane = dom.paneSftp;
  let dragDepth = 0;
  const hasFiles = (e) => {
    const dt = e.dataTransfer;
    if (!dt) return false;
    return Array.from(dt.types || []).includes('Files');
  };
  const showDrop = (on) => {
    dom.sftpDrop.classList.toggle('show', on);
    dom.sftpDrop.style.display = on ? 'flex' : '';
  };
  pane.addEventListener('dragenter', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth++;
    if (!activeSession()) { toast('请先连接一台主机，再上传文件', 'warn'); return; }
    const s = activeSession();
    dom.sftpDropPath.textContent = `到 ${displayPath(s, sftpPathOf(s))}`;
    showDrop(true);
  });
  pane.addEventListener('dragover', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = activeSession() ? 'copy' : 'none';
  });
  pane.addEventListener('dragleave', (e) => {
    if (!hasFiles(e)) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) showDrop(false);
  });
  const readDropped = (dt) => Array.from(dt.files || []).map((f) => ({
    name: f.name, size: f.size,
    text: () => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => res(null); r.readAsText(f); }),
  }));
  pane.addEventListener('drop', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    dragDepth = 0;
    showDrop(false);
    const s = activeSession();
    if (!s) { toast('请先连接一台主机，再上传文件', 'warn'); return; }
    uploadFiles(readDropped(e.dataTransfer));
  });
  // 阻止拖到面板外部时浏览器直接打开文件；拖到其他区域给出引导
  window.addEventListener('dragover', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = (state.sideTab === 'sftp' && activeSession()) ? 'copy' : 'none';
  });
  window.addEventListener('drop', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth = 0;
    showDrop(false);
    if (state.sideTab !== 'sftp') { toast('请切到左侧「SFTP 文件」面板后再拖拽上传', 'ai'); return; }
    const s = activeSession();
    if (!s) { toast('请先连接一台主机，再上传文件', 'warn'); return; }
    uploadFiles(readDropped(e.dataTransfer));
  });
}

function bindEvents() {
  bindSftpEvents();

  // 任务栏：展开任务列表 / 切换任务 / 新建任务 / 重命名
  dom.taskCur.addEventListener('click', (e) => {
    if (e.target.closest('#taskRename')) return;
    if (e.detail > 1) return; // 双击的第二下不切换列表（双击用于重命名）
    toggleTaskPop();
  });
  dom.taskPop.addEventListener('click', (e) => {
    const open = e.target.closest('[data-task-open]');
    if (open) {
      const s = activeSession();
      if (s) switchTask(s, open.dataset.taskOpen);
      return;
    }
    const nw = e.target.closest('[data-task-new]');
    if (nw) newTaskFromUI();
  });
  document.getElementById('btnNewTask2').addEventListener('click', (e) => { e.stopPropagation(); newTaskFromUI(); });
  // 点击任务栏外部收起任务列表
  document.addEventListener('mousedown', (e) => {
    if (!state.taskPopOpen) return;
    if (e.target.closest('#taskPop, #taskCur')) return;
    toggleTaskPop(false);
  });
  // 任务重命名（双击任务名）
  dom.taskCur.addEventListener('dblclick', (e) => {
    if (e.target.closest('#taskRename')) return;
    const s = activeSession();
    if (!s) return;
    const t = activeTask(s);
    state.taskPopOpen = false;
    state.editingTaskId = t.id;
    renderTaskBar();
    const inp = document.getElementById('taskRename');
    if (inp) { inp.focus(); inp.select(); }
  });
  dom.taskCur.addEventListener('keydown', (e) => {
    const inp = e.target.closest('#taskRename');
    if (!inp) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      const s = activeSession();
      if (s) editTask(s, activeTask(s).id, inp.value);
      dom.aiInput.focus();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      state.editingTaskId = null;
      renderTaskBar();
    }
  });
  dom.taskCur.addEventListener('focusout', (e) => {
    const inp = e.target.closest('#taskRename');
    if (!inp) return;
    const s = activeSession();
    if (s && state.editingTaskId) editTask(s, activeTask(s).id, inp.value);
  });

  // 主机列表：分组折叠、重命名/删除分组、连接设备
  dom.hostList.addEventListener('click', (e) => {
    if (e.target.closest('#groupRename')) return;
    if (Date.now() - state.groupEditAt < 250) return; // 刚结束重命名，忽略这次点击
    const act = e.target.closest('[data-group-act]');
    if (act) {
      e.stopPropagation();
      const gid = act.closest('[data-group]').dataset.group;
      if (act.dataset.groupAct === 'del') { deleteGroup(gid); return; }
      state.groupEditId = gid;
      state.groupEditAt = Date.now();
      renderHosts();
      const inp = document.getElementById('groupRename');
      if (inp) { inp.focus(); inp.select(); }
      return;
    }
    const head = e.target.closest('[data-group-toggle]');
    if (head) {
      if (e.target.closest('#groupRename')) return;
      const gid = head.dataset.groupToggle;
      state.groupOpen[gid] = !state.groupOpen[gid];
      renderHosts();
      return;
    }
    const btn = e.target.closest('[data-connect]');
    const row = e.target.closest('[data-host]');
    if (btn) { e.stopPropagation(); connectHost(btn.dataset.connect); return; }
    if (row) connectHost(row.dataset.host);
  });

  // 分组头双击重命名
  dom.hostList.addEventListener('dblclick', (e) => {
    const nm = e.target.closest('.gh-name');
    if (!nm) return;
    const gid = nm.closest('[data-group]').dataset.group;
    if (gid === '__none') return;
    state.groupEditId = gid;
    state.groupEditAt = Date.now();
    renderHosts();
    const inp = document.getElementById('groupRename');
    if (inp) { inp.focus(); inp.select(); }
  });

  // 分组重命名输入框：Enter 保存 / Esc 取消 / 失焦保存
  dom.hostList.addEventListener('keydown', (e) => {
    const inp = e.target.closest('#groupRename');
    if (!inp) return;
    const gid = inp.closest('[data-group]').dataset.group;
    if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); renameGroup(gid, inp.value); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); state.groupEditId = null; renderHosts(); }
  });
  dom.hostList.addEventListener('focusout', (e) => {
    const inp = e.target.closest('#groupRename');
    if (!inp) return;
    const gid = inp.closest('[data-group]').dataset.group;
    if (state.groupEditId === gid) renameGroup(gid, inp.value);
  });

  // 拖拽设备到分组：dragstart / dragover（高亮）/ drop
  const clearDropHint = () => { if (state.dropTarget) { state.dropTarget = null; $$('.host-group.drop-target').forEach((el) => el.classList.remove('drop-target')); } };
  dom.hostList.addEventListener('dragstart', (e) => {
    const row = e.target.closest('.host');
    if (!row) return;
    state.dragHostId = row.dataset.host;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', row.dataset.host);
    row.classList.add('dragging');
    document.body.classList.add('is-dragging-host');
  });
  dom.hostList.addEventListener('dragend', () => {
    state.dragHostId = null;
    state.dropTarget = null;
    $$('.drag-over, .dragging').forEach((el) => el.classList.remove('drag-over', 'dragging'));
    $$('.host-group.drop-target').forEach((el) => el.classList.remove('drop-target'));
    document.body.classList.remove('is-dragging-host');
  });
  dom.hostList.addEventListener('dragover', (e) => {
    if (!state.dragHostId) return;
    const g = e.target.closest('.host-group');
    if (!g) return;
    const gid = g.dataset.group;
    // 拖到设备行之间时，以该行所在分组为准（设备行属于 group-body，closest 会先命中行）
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (state.dropTarget !== gid) {
      $$('.host-group.drop-target').forEach((el) => el.classList.remove('drop-target'));
      // 高亮整个目标分组
      const targetGroup = g.closest('.host-group') || g;
      targetGroup.classList.add('drop-target');
      state.dropTarget = gid;
    }
  });
  dom.hostList.addEventListener('drop', (e) => {
    if (!state.dragHostId) return; // 不是设备行拖拽（例如外部文件），不拦截
    const g = e.target.closest('.host-group');
    if (!g) return;
    e.preventDefault();
    e.stopPropagation();
    const gid = g.dataset.group;
    const hid = state.dragHostId;
    state.dragHostId = null; state.dropTarget = null;
    $$('.dragging').forEach((el) => el.classList.remove('dragging'));
    $$('.host-group.drop-target').forEach((el) => el.classList.remove('drop-target'));
    document.body.classList.remove('is-dragging-host');
    if (hid) assignHostToGroup(hid, gid === '__none' ? null : gid);
  });

  // 搜索
  dom.hostSearch.addEventListener('input', (e) => { hostKeyword = e.target.value; renderHosts(); });

  // 标签栏
  dom.tabsBar.addEventListener('click', (e) => {
    const close = e.target.closest('[data-close]');
    if (close) { e.stopPropagation(); closeSession(close.dataset.close); return; }
    const tab = e.target.closest('[data-tab]');
    if (tab) { activateSession(tab.dataset.tab); return; }
  });

  // 空状态快捷连接（终端里只保留真实会话内容，不再有 AI 卡片操作）
  dom.termBody.addEventListener('click', (e) => {
    const q = e.target.closest('[data-quick-host]');
    if (q) connectHost(q.dataset.quickHost);
  });

  // 终端任意位置点击 -> 聚焦到行内输入（像 muxterm 一样直接在终端里打字）
  dom.termBody.addEventListener('mouseup', (e) => {
    if (e.target.closest('[data-quick-host],a,button')) return;
    if (e.target === dom.termInput) return;
    focusTermInput();
  });
  // 切换会话等通过 renderTerm 重建后输入是否还在原会话里：保持输入到当前会话
  dom.termInput.addEventListener('focus', () => {
    dom.termInputLine.classList.add('focused');
  });
  dom.termInput.addEventListener('blur', () => {
    dom.termInputLine.classList.remove('focused');
  });

  // AI 面板提案操作（确认 / 修改 / 拒绝 / 内联编辑）
  bindAiMessagesEvents();

  // 终端输入
  dom.termInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const v = dom.termInput.value;
      if (state.aiMode) {
        if (!v.trim()) return;
        dom.termInput.value = '';
        // 终端 AI 模式下也支持任务命令：new / resume / clear（等价 /new、/resume、/clear）
        if (/^(new|resume|clear|tasks)(\s|$)/i.test(v.trim())) handleAiSlash('/' + v.trim());
        else askAI(v);
        setAiMode(false);
        return;
      }
      const s = activeSession();
      if (!s) { toast('请先连接一台主机', 'warn'); return; }
      dom.termInput.value = '';
      state.histIdx = -1;
      if (!v.trim()) {
        // 空回车：像真实终端一样把当前提示符行留在终端内容里，输入行切换到下一行
        s.entries.push({ kind: 'cmd', cmd: '' });
        renderTerm();
        scrollTerm();
        return;
      }
      runCommand(s, v);
    } else if (e.key === '/' && !dom.termInput.value && !state.aiMode) {
      e.preventDefault();
      setAiMode(true);
    } else if (e.key === 'Escape' && state.aiMode) {
      e.preventDefault();
      if (dom.termInput.value) { dom.termInput.value = ''; } else setAiMode(false);
    } else if (e.key === 'Backspace' && state.aiMode && !dom.termInput.value) {
      e.preventDefault();
      setAiMode(false);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const s = activeSession();
      if (!s || state.aiMode || !s.history.length) return;
      e.preventDefault();
      if (e.key === 'ArrowUp') {
        if (state.histIdx === -1) state.histIdx = s.history.length - 1;
        else if (state.histIdx > 0) state.histIdx--;
      } else {
        if (state.histIdx < s.history.length - 1) state.histIdx++;
        else { state.histIdx = -1; dom.termInput.value = ''; return; }
      }
      dom.termInput.value = s.history[state.histIdx];
    }
  });

  // AI 输入框
  dom.aiInput.addEventListener('input', () => {
    dom.aiInput.style.height = 'auto';
    dom.aiInput.style.height = Math.min(110, dom.aiInput.scrollHeight) + 'px';
  });
  dom.aiInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const v = dom.aiInput.value;
      if (!v.trim()) return;
      dom.aiInput.value = '';
      dom.aiInput.style.height = 'auto';
      askAI(v);
    }
  });
  dom.btnAiSend.addEventListener('click', () => {
    const v = dom.aiInput.value;
    if (!v.trim()) return;
    dom.aiInput.value = '';
    dom.aiInput.style.height = 'auto';
    askAI(v);
  });

  dom.aiSuggest.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-suggest]');
    if (chip) askAI(chip.dataset.suggest);
  });

  // 面板折叠按钮
  document.getElementById('btnToggleSide').addEventListener('click', () => togglePanel('side'));
  document.getElementById('btnToggleAi').addEventListener('click', () => togglePanel('ai'));

  // 主题色选择（系统色 / 黑色 / 蓝色）
  dom.btnTheme.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleThemeMenu(!dom.themeMenu.classList.contains('show'));
  });
  dom.themeMenu.addEventListener('click', (e) => {
    const item = e.target.closest('[data-theme-opt]');
    if (!item) return;
    applyThemePref(item.dataset.themeOpt);
    toggleThemeMenu(false);
  });
  document.addEventListener('mousedown', (e) => {
    if (!dom.themeMenu.classList.contains('show')) return;
    if (e.target.closest('#themeWrap')) return;
    toggleThemeMenu(false);
  });

  // 拖动分隔条调整 AI 区宽度（限制在 300 ~ 600px，且给终端至少留 340px）
  dom.aiResizer.addEventListener('mousedown', (e) => {
    e.preventDefault();
    const dock = dom.aiPanel;
    if (dock.classList.contains('collapsed')) return;
    const startX = e.clientX;
    const startW = dock.getBoundingClientRect().width;
    const wrapW = (dock.parentElement || dom.termBody).getBoundingClientRect().width;
    dom.aiResizer.classList.add('dragging');
    document.body.classList.add('resizing');
    const onMove = (ev) => {
      const maxW = Math.max(300, Math.min(600, wrapW - 340));
      const w = Math.max(300, Math.min(maxW, startW + (startX - ev.clientX)));
      dock.style.width = w + 'px';
    };
    const onUp = () => {
      dom.aiResizer.classList.remove('dragging');
      document.body.classList.remove('resizing');
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  });

  // 新增主机
  document.getElementById('btnAddHost').addEventListener('click', () => {
    document.getElementById('nhGroup').innerHTML = groupOptionsHtml('');
    dom.hostMask.classList.add('show');
    setTimeout(() => document.getElementById('nhName').focus(), 80);
  });
  document.getElementById('btnNhCancel').addEventListener('click', () => dom.hostMask.classList.remove('show'));
  dom.hostMask.addEventListener('mousedown', (e) => { if (e.target === dom.hostMask) dom.hostMask.classList.remove('show'); });
  document.getElementById('btnNhSave').addEventListener('click', () => {
    const name = document.getElementById('nhName').value.trim();
    const ip = document.getElementById('nhHost').value.trim() || '10.0.0.1';
    const port = parseInt(document.getElementById('nhPort').value, 10) || 22;
    const user = document.getElementById('nhUser').value.trim() || 'root';
    const dir = document.getElementById('nhDir').value.trim() || '~';
    const groupId = document.getElementById('nhGroup').value || null;
    if (!name) { toast('请填写主机显示名称', 'warn'); return; }
    const h = {
      id: uid('h'), name, ip, port, user, groupId, kernel: '6.1.0-generic', spec: '2 vCPU / 4 GiB',
      diskTotal: '49G', diskUsed: '18G', diskAvail: '29G', diskPct: 37, dataPct: 30,
      load: '0.15, 0.12, 0.10', uptime: '1 day, 2:00', memTotal: '3.8Gi', memUsed: '1.1Gi', latency: 15, cpu: 6, netUp: 0.02, netDown: 0.03, home: dir,
    };
    state.hosts.push(h);
    dom.hostMask.classList.remove('show');
    ['nhName', 'nhHost', 'nhUser'].forEach((id) => { document.getElementById(id).value = ''; });
    renderHosts();
    const g = groupId ? state.groups.find((x) => x.id === groupId) : null;
    if (g && state.groupOpen[g.id]) { state.groupOpen[g.id] = false; renderHosts(); }
    toast(g ? `已保存主机 ${name} 到分组「${g.name}」` : `已保存主机 ${name}`, 'ok');
  });

  // 新建分组
  document.getElementById('btnAddGroup').addEventListener('click', openGroupModal);
  document.getElementById('btnGrpCancel').addEventListener('click', () => dom.grpMask.classList.remove('show'));
  dom.grpMask.addEventListener('mousedown', (e) => { if (e.target === dom.grpMask) dom.grpMask.classList.remove('show'); });
  dom.gName.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); document.getElementById('btnGrpSave').click(); }
  });
  document.getElementById('btnGrpSave').addEventListener('click', () => {
    const name = dom.gName.value.trim();
    if (!name) { toast('请填写分组名称', 'warn'); dom.gName.focus(); return; }
    if (state.groups.some((g) => g.name === name)) { toast(`分组「${name}」已存在`, 'warn'); dom.gName.focus(); return; }
    addGroup(name);
    dom.grpMask.classList.remove('show');
    renderHosts();
    toast(`已创建分组「${name}」`, 'ok');
  });

  // 全局快捷键
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (dom.hostMask.classList.contains('show')) return;
      if (!activeSession()) { togglePanel('side', true); toast('请先连接一台主机，再使用 AI 指令', 'warn'); return; }
      setAiMode(!state.aiMode);
      return;
    }
    if (e.key === 'Escape') {
      if (dom.themeMenu.classList.contains('show')) { toggleThemeMenu(false); return; }
      if (dom.grpMask.classList.contains('show')) { dom.grpMask.classList.remove('show'); return; }
      if (dom.hostMask.classList.contains('show')) { dom.hostMask.classList.remove('show'); return; }
    }
    // Ctrl+Enter：在 AI 面板提案卡片处于内联编辑时确认执行当前草稿
    if (state.editingProp && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      const p = state.proposals[state.editingProp];
      if (!p) return;
      e.preventDefault();
      const v = state.editDraft != null ? state.editDraft : '';
      const risk = riskOf(v);
      if (!v.trim() || (risk === 'high' && !state.editCheck)) return;
      state.editingProp = null;
      approveProposal(p.id, v.trim());
    }
  });
}

/* AI 面板提案卡片的操作：确认执行就是最终确认（不再弹窗）；修改在当前卡片内联进行 */
function onProposalAction(act, id) {
  if (act === 'approve') {
    const p = state.proposals[id];
    if (!p || p.status !== 'pending') return;
    approveProposal(id, p.cmd);
  }
  else if (act === 'edit') openEdit(id);
  else if (act === 'reject') rejectProposal(id);
}

/* ---------------- 种子数据 ---------------- */
function welcomeText() {
  return '你好，我是 Pilot AI。\n用自然语言告诉我你想做什么，我会结合当前会话生成命令；每条命令都要经你确认后才会发送到目标主机。';
}

function seed() {
  const t0 = Date.now();
  // 会话 1：prod-web-01（42 分钟前建立，当前激活）
  const h1 = state.hosts[0];
  const s1 = createSession(h1);
  s1.createdAt = t0 - 42 * 60000;
  s1.entries.push({ kind: 'cmd', cmd: 'uptime' });
  simOutput('uptime', s1).forEach((o) => s1.entries.push({ kind: 'out', text: o.t, cls: o.c }));
  // 会话 2：stage-api-02
  const s2 = createSession(state.hosts[2]);
  s2.createdAt = t0 - 18 * 60000;
  // 会话 2 有一个独立的简短任务，体现按「会话 · 任务」隔离
  const t2 = activeTask(s2);
  t2.messages.push({ role: 'user', text: '看看这台机器的内存情况' });
  t2.messages.push({ role: 'ai', text: '会话 stage-api-02 已就绪，可以随时让我检查内存、磁盘或服务状态。' });
  t2.updatedAt = t0 - 17 * 60000;
  state.sessions.push(s1, s2);
  state.activeId = s1.id;

  // 预置会话 1 的「磁盘排查」任务 + 待确认提案
  const t1 = activeTask(s1);
  t1.title = '磁盘排查';
  t1.autoTitle = false;
  t1.updatedAt = t0 - 40 * 60000;
  const prop = { id: uid('prop'), cmd: 'df -h', why: '查看各挂载点的总容量、已用和可用空间，先确认是哪个分区空间紧张。', risk: 'low', sessionId: s1.id, taskId: t1.id, status: 'pending', createdAt: t0 - 40 * 60000 };
  state.proposals[prop.id] = prop;
  t1.messages.push(
    { role: 'user', text: '看看这台机器的磁盘使用情况' },
    { role: 'ai', text: '先看一下当前各分区的磁盘使用情况，确认是哪个挂载点比较紧张。', proposalId: prop.id },
  );
  // 会话 1 第二个任务：nginx 服务检查（展示同一会话下的多任务）
  const t1b = newTask(s1, 'nginx 服务检查');
  t1b.updatedAt = t0 - 12 * 60000;
  const prop2 = { id: uid('prop'), cmd: 'systemctl status nginx --no-pager -l', why: '查看 nginx 服务的运行状态、主进程和最近日志。', risk: 'low', sessionId: s1.id, taskId: t1b.id, status: 'done', finalCmd: 'systemctl status nginx --no-pager -l', createdAt: t0 - 12 * 60000, executedAt: t0 - 12 * 60000 };
  state.proposals[prop2.id] = prop2;
  t1b.messages.push(
    { role: 'user', text: 'nginx 服务现在正常吗' },
    { role: 'ai', text: '先确认 nginx 服务本身的运行状态。', proposalId: prop2.id },
  );
  // 默认回到第一个任务（磁盘排查）
  s1.activeTaskId = t1.id;
}
function fmtSize(n) {
  if (n == null) return '—';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

function fmtTime(ts) {
  const d = new Date(ts);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function makeFs(host, user) {
  const D = (name, children = [], mode = 'drwxr-xr-x') => ({ kind: 'dir', name, mode, children });
  const F = (name, size, daysAgo = 1, mode = '-rw-r--r--') => ({ kind: 'file', name, size, mtime: Date.now() - daysAgo * 86400000, mode });
  const fs = D('/');
  const home = `/home/${user}`;

  if (host.name.includes('web')) {
    const appConfig = D('config', [F('default.conf', 1700, 30), F('app.yaml', 3420, 5), F('db.yaml', 1210, 5)]);
    const appLogs = D('logs', [F('app.log', 407000000, 0.01), F('app.log.1.gz', 64000000, 3)]);
    const appPublic = D('public', [F('index.html', 18400, 12), F('favicon.ico', 4286, 12)]);
    const appNode = D('node_modules', []);
    const app = D('app', [F('server.js', 1468006, 0.1, '-rwxr-xr-x'), F('.env', 388, 8), F('package.json', 921, 12), appConfig, appLogs, appNode, appPublic]);
    const nginxSites = D('sites-enabled', [F('api.example.com.conf', 2180, 21), F('admin.example.com.conf', 1640, 21)]);
    const nginx = D('nginx', [F('access.log', 418000000, 0.01), F('access.log.1', 1300000000, 2), F('error.log', 2640000, 0.02), F('error.log.1.gz', 99000, 4), F('nginx.conf', 2841, 20), nginxSites]);
    const dataBackup = D('backup', [F('db-2026-12-20.sql.gz', 536870912, 8), F('db-2026-12-27.sql.gz', 548000000, 1)]);
    const dataDocker = D('docker', [D('containers', [])]);
    const data = D('data', [nginx, dataBackup, dataDocker]);
    const varLog = D('log', [F('syslog', 12000000, 0.1), F('auth.log', 2400000, 0.1)]);
    const varCache = D('cache', [F('nginx.tar.gz', 4100000, 15), F('pip-wheel.tar', 22000000, 26)]);
    const varDir = D('var', [varLog, varCache]);
    const srv = D('srv', [app, D('scripts', [F('deploy.sh', 4120, 9, '-rwxr-xr-x'), F('backup.sh', 1900, 9, '-rwxr-xr-x')])]);
    const homeSsh = D('.ssh', [F('authorized_keys', 780, 30), F('known_hosts', 1420, 1), F('id_ed25519', 464, 30, '-rw-------'), F('id_ed25519.pub', 98, 30)]);
    const homeConfig = D('.config', [D('systemd', [])]);
    const homeDir = D(user, [D('app'), homeSsh, homeConfig, F('deploy.yml', 2140, 2), F('notes.md', 880, 6), F('backup-2026-12-28.tar.gz', 195000000, 0.2)]);
    const homeRoot = D('home', [homeDir, D('ubuntu', [F('.bashrc', 3771, 120), F('.profile', 807, 120)])]);
    const tmp = D('tmp', [F('systemd-private-abc.tmp', 0, 0, 'drwx------'), F('app.sock', 0, 0.1, 'srw-rw----'), F('backup-2026-12-28.tar.gz', 195000000, 0.2)]);
    const etc = D('etc', [F('hosts', 220, 90), F('os-release', 380, 100), D('nginx', []), D('systemd', [])]);
    fs.children = [D('bin', []), etc, homeRoot, D('opt', [D('term-pilot', [])]), D('root', [], 'drwx------'), srv, tmp, D('usr', []), varDir, data];
    return fs;
  }

  if (host.name.includes('db')) {
    const mysqlData = D('mysql', [D('orderdb', []), D('users', []), F('ibdata1', 24000000000, 30), F('mysql-bin.000042', 250000000, 1), F('mysql-bin.000043', 125000000, 0.2)]);
    const mysqlCnf = D('conf', [F('my.cnf', 1820, 60), F('mysqld.conf', 900, 60)]);
    const dataBackup = D('backup', [F('full-2026-12-20.tar.zst', 9640000000, 8), F('binlog-2026-12-28.tar.zst', 480000000, 0.1)]);
    const dataDir = D('data', [mysqlData, dataBackup, D('scripts', [F('backup.sh', 2300, 5, '-rwxr-xr-x'), F('restore.sh', 1900, 5, '-rwxr-xr-x')])]);
    const etcMysql = D('mysql', [mysqlCnf, D('init', [])]);
    const dbaBackups = D('backups', [F('orderdb-2026-12-27.sql.gz', 1800000000, 1), F('orderdb-2026-12-26.sql.gz', 1810000000, 2), F('users-2026-12-27.sql.gz', 220000000, 1)]);
    const dbaSsh = D('.ssh', [F('authorized_keys', 780, 30), F('known_hosts', 1420, 1)]);
    const homeDir = D(user, [dbaBackups, F('perf.sql', 18400, 3), F('slow-query.log', 64000000, 0.2), F('my.cnf.bak', 1810, 30), dbaSsh]);
    const homeRoot = D('home', [homeDir, D('ubuntu', [F('.bashrc', 3771, 120), F('.profile', 807, 120)])]);
    const etc = D('etc', [etcMysql, D('systemd', []), F('my.cnf', 1820, 60), F('hosts', 220, 90), D('cron.d', [])]);
    const tmp = D('tmp', [F('mysql.sock', 0, 0.1, 'srw-rw----'), F('mysql-upgrade.log', 48000, 4)]);
    fs.children = [D('bin', []), etc, homeRoot, D('opt', []), D('root', [], 'drwx------'), D('srv', []), tmp, D('usr', []), D('var', [D('log', [F('syslog', 18000000, 0.1), F('mysql', [])]), D('cache', [])]), dataDir];
    return fs;
  }

  if (host.name.includes('api') || host.name.includes('worker')) {
    const app = D('app'); app.children = [F('server.js', 98000, 0.2, '-rwxr-xr-x'), F('.env', 300, 4), F('package.json', 1140, 3), D('logs'), D('node_modules'), D('public'), D('config')];
    app.children[3].children = [F('app.log', 48000000, 0.02), F('worker.log', 22000000, 0.02), F('error.log', 3100000, 0.05)];
    const homeDir = D('deploy'); homeDir.children = [D('app'), F('deploy.sh', 1600, 6, '-rwxr-xr-x'), F('README.md', 2100, 10), D('.ssh'), D('uploads')];
    homeDir.children[0] = app;
    homeDir.children[3].children = [F('authorized_keys', 620, 30)];
    homeDir.children[4].children = [F('avatar.png', 220000, 2), F('import-sample.csv', 18000, 5), F('report.pdf', 840000, 1)];
    const tmp = D('tmp'); tmp.children = [F('build-2026-12-28.tgz', 48000000, 0.5), F('session-backup.json', 120000, 3)];
    const root = [D('bin'), D('etc'), D('home'), D('opt'), D('root', 'drwx------'), D('srv'), tmp, D('usr'), D('var'), D('www')];
    root[2].children = [homeDir, D('ubuntu')];
    root[2].children[1].children = [F('.bashrc', 3771, 120)];
    root[5].children = [app];
    root[8].children = [D('log'), D('www'), D('cache')];
    root[8].children[0].children = [F('nginx-access.log', 6400000, 0.05), F('syslog', 1200000, 0.1)];
    root[8].children[2].children = [F('npm-cache.tar', 28000000, 7)];
    root[4].children = [F('.bash_history', 420, 1)];
    fs.children = root;
    return fs;
  }

  if (host.name.includes('edge')) {
    const conf = D('conf'); conf.children = [F('nginx.conf', 2400, 40), F('edge.yaml', 1320, 14), D('certs')];
    conf.children[2].children = [F('fullchain.pem', 3980, 40), F('privkey.pem', 2270, 40, '-rw-------')];
    const etcNginx = D('nginx'); etcNginx.children = conf.children;
    const logDir = D('log'); logDir.children = [F('access.log', 22000000, 0.01), F('error.log', 440000, 0.03), F('edge.log', 7600000, 0.01)];
    const web = D('www'); web.children = [F('index.html', 10240, 20), F('favicon.ico', 4286, 20)];
    const homeDir = D(user); homeDir.children = [F('edge.conf', 1300, 14), F('.ash_history', 240, 1), D('.ssh'), D('scripts')];
    homeDir.children[2].children = [F('authorized_keys', 410, 40)];
    homeDir.children[3].children = [F('healthcheck.sh', 640, 2, '-rwxr-xr-x'), F('rotate-log.sh', 890, 2, '-rwxr-xr-x')];
    const root = [D('bin'), D('dev'), D('etc'), D('home'), D('lib'), D('lost+found'), D('media'), D('mnt'), D('opt'), D('proc'), D('root', 'drwx------'), D('run'), D('sbin'), D('srv'), D('sys'), D('tmp'), D('usr'), D('var'), D('www')];
    root[2].children = [etcNginx, D('init.d'), F('hosts', 180, 80), F('resolv.conf', 92, 2), D('conf.d')];
    root[3].children = [homeDir, D('alpine')];
    root[3].children[1].children = [F('.profile', 807, 120)];
    root[15].children = [F('edge.sock', 0, 0.1, 'srw-rw----'), F('nginx.pid', 5, 0.1)];
    root[17].children = [logDir, D('cache'), D('www')];
    root[17].children[1].children = [F('nginx-cache.tar', 18000000, 5)];
    root[18].children = web.children;
    fs.children = root;
    return fs;
  }

  // 通用兜底（新增主机等）
  const homeDir = D(user); homeDir.children = [D('.ssh'), D('app'), F('README.md', 1200, 3), F('deploy.sh', 980, 5, '-rwxr-xr-x')];
  homeDir.children[0].children = [F('authorized_keys', 500, 20)];
  homeDir.children[1].children = [F('server.js', 64000, 1), F('package.json', 900, 4), D('logs')];
  const etc = D('etc'); etc.children = [F('hosts', 200, 60), F('os-release', 380, 100), D('nginx'), D('ssh')];
  etc.children[3].children = [F('sshd_config', 3200, 90)];
  const tmp = D('tmp'); tmp.children = [F('install.log', 4100, 0.5)];
  const varDir = D('var'); varDir.children = [D('log'), D('www'), D('cache')];
  varDir.children[0].children = [F('syslog', 2400000, 0.1), F('auth.log', 310000, 0.1)];
  const root = [D('bin'), etc, D('home'), D('opt'), D('root', 'drwx------'), D('srv'), tmp, D('usr'), varDir];
  root[2].children = [homeDir];
  root[5].children = [D('app')];
  fs.children = root;
  return fs;
}

function homePath(s) { return `/home/${s.user}`; }

function sftpPathOf(s) { return s ? (s.sftpPath || '~') : '~'; }

function setSftpPath(s, abs) { if (s) s.sftpPath = displayPath(s, abs); }

function cleanPath(s, p) {
  let path = String(p || '/');
  if (path === '~') path = homePath(s);
  else if (path.startsWith('~/')) path = homePath(s) + '/' + path.slice(2);
  const segs = [];
  path.split('/').forEach((x) => { if (x && x !== '.') { if (x === '..') segs.pop(); else segs.push(x); } });
  return '/' + segs.join('/');
}

function nodeAt(s, p) {
  const parts = cleanPath(s, p).split('/').filter(Boolean);
  let cur = s.fs;
  for (const seg of parts) {
    if (!cur || cur.kind !== 'dir') return null;
    cur = (cur.children || []).find((c) => c.name === seg);
    if (!cur) return null;
  }
  return cur || s.fs;
}

function displayPath(s, abs) {
  const a = cleanPath(s, abs);
  const h = homePath(s);
  if (a === h) return '~';
  if (a.startsWith(h + '/')) return '~/' + a.slice(h.length + 1);
  return a;
}

function sortChildren(dir) {
  return [...(dir.children || [])].sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === 'dir' ? -1 : 1));
}

function fileIcon(name, kind, size = 13) {
  if (kind === 'dir') {
    return `<svg width="${size + 2}" height="${size + 2}" viewBox="0 0 24 24" fill="rgba(251,191,36,.16)" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/></svg>`;
  }
  const n = name.toLowerCase();
  if (n.endsWith('.gz') || n.endsWith('.tgz') || n.endsWith('.tar') || n.endsWith('.zip')) return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M20 8l-8-4-8 4v8l8 4 8-4z"/><path d="M4 8l8 4 8-4M12 12v8M12 8v2"/></svg>`;
  if (n.endsWith('.png') || n.endsWith('.jpg') || n.endsWith('.svg') || n.endsWith('.ico')) return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M4 17l5-4 4 3 3-2 4 3"/></svg>`;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>`;
}

function renderSftpHead(s, abs) {
  if (!s) {
    dom.sftpHead.className = 'sftp-head off';
    dom.sftpHead.innerHTML = `<div class="sf-ico">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/></svg>
      </div>
      <div class="sf-main"><div class="sf-name">未连接会话</div><div class="sf-sub">连接主机后可浏览其文件系统</div></div>`;
    dom.sftpCrumb.innerHTML = `<span class="seg cur">—</span>`;
    dom.sftpFoot.innerHTML = `<span>SFTP · 未连接</span>`;
    return;
  }
  dom.sftpHead.className = 'sftp-head';
  dom.sftpHead.innerHTML = `<div class="sf-ico">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/></svg>
    </div>
    <div class="sf-main"><div class="sf-name">${esc(s.host.name)}</div><div class="sf-sub">${esc(s.user)}@${esc(s.host.ip)} · SFTP :22</div></div>
    <span class="sf-live"><i></i>LIVE</span>`;
  const segs = abs.split('/').filter(Boolean);
  const parts = [`<span class="seg ${segs.length ? '' : 'cur'}" data-sftp-go="/">/</span>`];
  let acc = '';
  segs.forEach((sg, i) => {
    acc += '/' + sg;
    parts.push(`<span class="sl">/</span><span class="seg ${i === segs.length - 1 ? 'cur' : ''}" data-sftp-go="${esc(acc)}">${esc(sg)}</span>`);
  });
  dom.sftpCrumb.innerHTML = parts.join('');
}

function renderSftp() {
  const s = activeSession();
  let abs = s ? cleanPath(s, sftpPathOf(s)) : '/';
  let dir = s ? nodeAt(s, abs) : null;
  if (s && (!dir || dir.kind !== 'dir')) { abs = cleanPath(s, sftpPathOf(s)); dir = nodeAt(s, abs); setSftpPath(s, abs); }
  renderSftpHead(s, abs);
  dom.sftpDropPath.textContent = s ? `到 ${displayPath(s, abs)}` : '到当前目录';
  renderXfer(s);
  if (!s) {
    dom.sftpList.innerHTML = `<div class="sf-empty"><b>暂无活跃会话</b>先在「设备列表」连接一台主机<br>这里会显示它当前目录下的文件，可拖拽上传、一键下载</div>`;
    dom.sftpFoot.innerHTML = `<span>SFTP · 未连接</span>`;
    return;
  }
  const kids = sortChildren(dir);
  if (!kids.length) {
    dom.sftpList.innerHTML = `<div class="sf-empty"><b>空目录</b>把文件拖到这里即可上传到 ${esc(displayPath(s, abs))}</div>`;
  } else {
    dom.sftpList.innerHTML = kids.map((c) => {
      const p = (abs === '/' ? '' : abs) + '/' + c.name;
      if (c.kind === 'dir') {
        const n = (c.children || []).length;
        return `<div class="sf-row dir" data-sf-dir="${esc(p)}" title="双击进入 ${esc(c.name)}">
          <span class="sf-ic dir">${fileIcon(c.name, 'dir')}</span>
          <div class="sf-main"><div class="sf-nm">${esc(c.name)}</div><div class="sf-meta">${c.mode || 'drwxr-xr-x'} · ${n} 个项目 · ${fmtTime(Date.now() - 86400000)}</div></div>
          <span class="sf-size">目录</span>
        </div>`;
      }
      return `<div class="sf-row file" data-sf-file="${esc(p)}" data-sf-name="${esc(c.name)}" data-sf-size="${c.size}" title="${esc(c.name)} · ${fmtSize(c.size)}">
        <span class="sf-ic file">${fileIcon(c.name, 'file')}</span>
        <div class="sf-main"><div class="sf-nm">${esc(c.name)}</div><div class="sf-meta">${c.mode || '-rw-r--r--'} · ${fmtTime(c.mtime)}</div></div>
        <span class="sf-size">${fmtSize(c.size)}</span>
        <button class="sf-dl" data-sf-dl="${esc(p)}" data-sf-name="${esc(c.name)}" data-sf-size="${c.size}" title="保存到本地">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5"/><path d="M4 20h16"/></svg>下载
        </button>
      </div>`;
    }).join('');
  }
  dom.sftpFoot.innerHTML = `<span>${kids.length} 个项目 · ${kids.filter((c) => c.kind === 'file').length} 个文件</span><span>${esc(displayPath(s, abs))}</span>`;
}

/* ---------------- SFTP 记录（终端同步 + 传输队列） ---------------- */
function logSftp(s, text, cls = '') {
  s.entries.push({ kind: 'out', text, cls });
  if (s.id === state.activeId) renderTerm();
}

function sftpEnter(abs, opts = {}) {
  const s = activeSession();
  if (!s) return;
  setSftpPath(s, abs);
  renderSftp();
}

function pushXfer(s, kind, name, size) {
  const id = 'x_' + (++s.xferSeq) + '_' + Date.now().toString(36);
  const row = { id, kind, name, size, pct: 0, done: false, failed: false };
  s.xfers = s.xfers || [];
  s.xfers.push(row);
  s.xfers.sort((a, b) => (a.done === b.done ? 0 : a.done ? 1 : -1));
  renderXfer(s);
  return id;
}

function updateXfer(s, id, pct, opts = {}) {
  const row = (s.xfers || []).find((x) => x.id === id);
  if (row) {
    if (pct != null) row.pct = pct;
    if (opts.done) { row.done = true; row.pct = 100; }
    if (opts.failed) { row.failed = true; row.done = true; }
  }
  renderXfer(s);
}

function renderXfer(s) {
  if (!s || !s.xfers || !s.xfers.length) { dom.sftpXfer.innerHTML = ''; return; }
  dom.sftpXfer.innerHTML = s.xfers.slice(-5).map((x) => {
    const cls = `${x.kind} ${x.done ? 'done' : ''} ${x.failed ? 'failed' : ''}`;
    const tag = x.failed ? '失败' : x.done ? (x.kind === 'up' ? '已上传' : '已保存到本地') : `${x.pct}%`;
    return `<div class="xfer ${cls}" data-xfer-id="${x.id}">
      <span class="xi">${x.kind === 'up'
        ? `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V5M7 10l5-5 5 5"/><path d="M4 19h16"/></svg>`
        : `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5"/><path d="M4 20h16"/></svg>`}</span>
      <span class="xn" title="${esc(x.dir || '')}">${x.kind === 'up' ? '↑' : '↓'} ${esc(x.name)} <span style="color:var(--muted);font-family:var(--mono);font-size:10.5px">${fmtSize(x.size)}</span></span>
      <span class="xbar"><i style="width:${x.pct}%"></i></span>
      <span class="xs">${tag}</span>
    </div>`;
  }).join('');
}

/* ---------------- SFTP 上传（拖拽 / 选择文件） ---------------- */
function baseName(name) { return String(name).replace(/^(.*[\\/])/, ''); }

function uniqueName(dir, name) {
  const kids = dir.children || [];
  if (!kids.some((c) => c.name === name)) return name;
  const i = name.lastIndexOf('.');
  const stem = i > 0 ? name.slice(0, i) : name;
  const ext = i > 0 ? name.slice(i) : '';
  let n = 1;
  while (kids.some((c) => c.name === `${stem}-${n}${ext}`)) n++;
  return `${stem}-${n}${ext}`;
}

async function uploadFiles(fileList, targetAbs) {
  const s = activeSession();
  if (!s) { toast('请先连接一台主机', 'warn'); return; }
  if (state.sideTab !== 'sftp') setSideTab('sftp');
  let abs = cleanPath(s, targetAbs || sftpPathOf(s));
  let dir = nodeAt(s, abs);
  if (!dir || dir.kind !== 'dir') { abs = cleanPath(s, sftpPathOf(s)); dir = nodeAt(s, abs); setSftpPath(s, abs); }
  const files = Array.from(fileList || []);
  if (!files.length) return;
  const disp = displayPath(s, abs);
  let ok = 0;
  for (const f of files) {
    const name = baseName(f.name);
    const size = f.size || 0;
    const rowId = pushXfer(s, 'up', name, size);
    await new Promise((resolve) => {
      let pct = 0;
      const timer = setInterval(() => {
        pct = Math.min(100, pct + 18 + Math.floor(Math.random() * 15));
        updateXfer(s, rowId, pct);
        if (pct >= 100) { clearInterval(timer); resolve(); }
      }, 90);
    });
    const finalName = uniqueName(dir, name);
    dir.children.push({
      kind: 'file', name: finalName, size,
      mode: '-rw-r--r--', mtime: Date.now(),
      // 仅保存小文件的内容，供下载时真实写出；大文件只保留元信息
      content: size <= 8 * 1024 * 1024 && typeof f.text === 'function' ? await f.text().catch(() => null) : null,
    });
    updateXfer(s, rowId, 100, { done: true });
    logSftp(s, `sftp> put ${name} → ${disp === '~' ? abs : disp}/${finalName}  (${fmtSize(size)})`, 'good');
    ok++;
    if (s.id === state.activeId) renderSftp();
  }
  const st = state.sessions.find((x) => x.id === s.id);
  if (st) pushAiNote(st, `检测到你在 ${s.host.name} 上传了 ${ok} 个文件到 ${disp}：${files.map((f) => baseName(f.name)).join('、')}。需要我帮你校验或部署这些文件吗？`);
  toast(`已上传 ${ok} 个文件到 ${s.host.name}:${disp}`, 'ok');
}

/* ---------------- SFTP 下载（保存到本地） ---------------- */
async function downloadFile(abs, name, size) {
  const s = activeSession();
  if (!s) return;
  const node = nodeAt(s, abs);
  const realSize = node && node.kind === 'file' ? node.size : Number(size) || 0;
  const rowId = pushXfer(s, 'down', name, realSize);
  logSftp(s, `sftp> get ${name}  ← ${displayPath(s, abs)}`, '');
  await new Promise((resolve) => {
    let pct = 0;
    const timer = setInterval(() => {
      pct = Math.min(100, pct + 16 + Math.floor(Math.random() * 16));
      updateXfer(s, rowId, pct);
      if (pct >= 100) { clearInterval(timer); resolve(); }
    }, 85);
  });

  // 真正触发浏览器保存到本地：有内容写内容，否则写一份带元信息的小文件占位
  let blob;
  if (node && node.content != null) {
    blob = new Blob([node.content], { type: 'application/octet-stream' });
  } else {
    const ext = name.includes('.') ? name.split('.').pop().toLowerCase() : '';
    const textExt = ['txt', 'md', 'json', 'yaml', 'yml', 'conf', 'log', 'sh', 'js', 'ts', 'py', 'csv', 'env', 'cfg', 'ini', 'sql'];
    if (textExt.includes(ext)) {
      blob = new Blob([`# ${name}\n# 来源：${s.host.name}:${cleanPath(s, abs)}\n# 大小：${fmtSize(realSize)}（原型模拟内容）\n\n这是一个 SSHTerm × AI 工作台原型中通过 SFTP 下载的示例文件。\n连接真实 SFTP 后，这里会是 ${name} 的真实内容。\n`], { type: 'text/plain;charset=utf-8' });
    } else {
      const meta = JSON.stringify({ source: `${s.host.name}:${cleanPath(s, abs)}`, name, size: realSize, note: 'Terminal 原型占位文件，真实 SFTP 连接后会保留原文件内容' }, null, 2);
      blob = new Blob([meta], { type: 'application/octet-stream' });
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);

  updateXfer(s, rowId, 100, { done: true });
  logSftp(s, `已保存到本地：${name}（${fmtSize(realSize)}）`, 'good');
  toast(`已开始下载 ${name} 到本地`, 'ok');
}

/* ---------------- 主题：系统色 / 黑色 / 蓝色 ---------------- */
const THEME_KEY = 'termpilot.theme';
const THEME_OPTS = [
  { id: 'system', name: '系统色' },
  { id: 'black', name: '黑色主题' },
  { id: 'blue', name: '蓝色主题' },
];
const mqLight = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;

function loadThemePref() {
  let v = null;
  try { v = localStorage.getItem(THEME_KEY); } catch (e) {}
  // 默认跟随系统：系统是浅色 → 系统色浅色主题，否则用蓝色主题
  if (v && THEME_OPTS.some((o) => o.id === v)) return v;
  return 'system';
}

function resolveTheme(pref) {
  if (pref === 'black') return 'black';
  // 系统色：系统为浅色时用浅色主题，系统为深色时用默认的蓝色主题
  if (pref === 'system') return (mqLight && mqLight.matches) ? 'light' : 'blue';
  return 'blue';
}

function applyThemePref(pref, silent = false) {
  const next = THEME_OPTS.some((o) => o.id === pref) ? pref : 'system';
  state.themePref = next;
  try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
  const theme = resolveTheme(next);
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.themePref = next;
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) meta.setAttribute('content', theme === 'light' ? 'light' : 'dark');
  // 顶栏按钮的提示与小圆点色（让当前生效主题一眼可见）
  const btn = dom.btnTheme;
  if (btn) {
    const opt = THEME_OPTS.find((o) => o.id === next);
    const label = next === 'system' ? `系统色（当前：${theme === 'light' ? '浅色' : '深色'}）` : opt.name;
    btn.title = `主题色：${label}（点击切换）`;
    btn.dataset.themeNow = theme;
  }
  $$('.tm-item').forEach((el) => {
    const on = el.dataset.themeOpt === next;
    el.classList.toggle('active', on);
    el.setAttribute('aria-checked', on ? 'true' : 'false');
  });
  if (!silent) {
    const opt = THEME_OPTS.find((o) => o.id === next);
    const themeName = theme === 'light' ? '浅色' : theme === 'black' ? '黑色' : '蓝色';
    toast(`已切换主题：${next === 'system' ? `系统色（${themeName}）` : opt.name}`, 'ok');
  }
}

function toggleThemeMenu(force) {
  if (!dom.themeMenu) return;
  const show = force != null ? !!force : !dom.themeMenu.classList.contains('show');
  dom.themeMenu.classList.toggle('show', show);
  if (dom.btnTheme) {
    dom.btnTheme.classList.toggle('open', show);
    dom.btnTheme.setAttribute('aria-expanded', show ? 'true' : 'false');
  }
}

function initTheme() {
  applyThemePref(loadThemePref(), true);
  if (mqLight) {
    const onChange = () => {
      if (state.themePref === 'system') applyThemePref('system', true);
    };
    if (mqLight.addEventListener) mqLight.addEventListener('change', onChange);
    else if (mqLight.addListener) mqLight.addListener(onChange);
  }
}

/* ---------------- 启动 ---------------- */
initTheme();
seed();
renderSuggest();
bindEvents();
renderAll();
setAiMode(false);
startStatusTicker();
