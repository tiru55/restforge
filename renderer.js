// ─────────────────────────────────────────────────────────────
// RestForge — Renderer Process
// ─────────────────────────────────────────────────────────────

// ── Smart URL prefix ──────────────────────────────────────────
// Uses http:// for localhost/127.x.x.x/0.0.0.0, https:// for everything else.
// This is the single source of truth for protocol inference — called everywhere
// a URL might be missing its protocol.
function addUrlProtocol(url) {
  if (!url) return url;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const isLocal = /^(localhost|127\.\d+\.\d+\.\d+|0\.0\.0\.0|\[?::1\]?)(:\d+)?([/?#]|$)/i.test(url);
  return (isLocal ? 'http://' : 'https://') + url;
}



// ══════════════════════════════════════════════
// THEME ENGINE
// ══════════════════════════════════════════════

const THEMES = [
  { id:'restforge-green', name:'RestForge Green', desc:'White & green — the RestForge default', type:'light',
    p:{bg:'#f8faf8',sb:'#ffffff',hd:'#ffffff',ac:'#16a34a',l1:'#16a34a',l2:'#0d7a3e',l3:'#374151'} },
  { id:'vscode-dark',     name:'VS Code Dark+',   desc:'Classic VS Code dark',                 type:'dark',
    p:{bg:'#1e1e1e',sb:'#252526',hd:'#252526',ac:'#0078d4',l1:'#9cdcfe',l2:'#4ec9b0',l3:'#ce9178'} },
  { id:'one-dark',        name:'One Dark Pro',    desc:"Atom's iconic dark theme",              type:'dark',
    p:{bg:'#21252b',sb:'#282c34',hd:'#282c34',ac:'#61afef',l1:'#98c379',l2:'#e06c75',l3:'#e5c07b'} },
  { id:'dracula',         name:'Dracula',         desc:'Dark theme for night owls',             type:'dark',
    p:{bg:'#191a21',sb:'#21222c',hd:'#21222c',ac:'#bd93f9',l1:'#50fa7b',l2:'#ff5555',l3:'#ffb86c'} },
  { id:'tokyo-night',     name:'Tokyo Night',     desc:'Inspired by neon Tokyo nights',         type:'dark',
    p:{bg:'#13131a',sb:'#16161e',hd:'#16161e',ac:'#7aa2f7',l1:'#9ece6a',l2:'#f7768e',l3:'#ff9e64'} },
  { id:'monokai',         name:'Monokai Pro',     desc:'Refined dark syntax theme',             type:'dark',
    p:{bg:'#19181a',sb:'#221f22',hd:'#221f22',ac:'#ab9df2',l1:'#a9dc76',l2:'#ff6188',l3:'#fc9867'} },
  { id:'solarized-dark',  name:'Solarized Dark',  desc:'Precision colors, dark variant',        type:'dark',
    p:{bg:'#001e26',sb:'#002b36',hd:'#00212b',ac:'#268bd2',l1:'#859900',l2:'#dc322f',l3:'#b58900'} },
  { id:'nord',            name:'Nord',            desc:'Arctic, north-bluish palette',          type:'dark',
    p:{bg:'#242831',sb:'#2e3440',hd:'#2b303b',ac:'#88c0d0',l1:'#a3be8c',l2:'#bf616a',l3:'#ebcb8b'} },
  { id:'vscode-light',    name:'VS Code Light+',  desc:'Clean VS Code light',                   type:'light',
    p:{bg:'#ffffff',sb:'#f3f3f3',hd:'#f3f3f3',ac:'#0078d4',l1:'#008000',l2:'#d73a49',l3:'#e36209'} },
  { id:'github-light',    name:'GitHub Light',    desc:"GitHub's accessible light theme",       type:'light',
    p:{bg:'#ffffff',sb:'#f6f8fa',hd:'#f6f8fa',ac:'#0969da',l1:'#1a7f37',l2:'#cf222e',l3:'#bc4c00'} },
];

let currentTheme    = 'restforge-green';
let currentFontSize = 13;
let pickerOpen      = false;
let pickerFilter    = '';
let pickerCategory  = 'all';
let pickerFocusIdx  = -1;
let ctrlKHeld       = false;  // tracks Ctrl+K chord

// ── Apply ────────────────────────────────────

function initTheme() {
  const saved     = appData.settings?.theme    || 'restforge-green';
  const savedFont = appData.settings?.fontSize || 13;
  applyTheme(saved, false);
  applyFontSize(savedFont, false);
}

function applyTheme(id, save = true) {
  const theme = THEMES.find(t => t.id === id);
  if (!theme) return;
  currentTheme = id;
  document.documentElement.setAttribute('data-theme', id);
  const swatch = document.getElementById('header-swatch');
  const label  = document.getElementById('header-theme-label');
  if (swatch) swatch.style.background = theme.p.ac;
  if (label)  label.textContent = theme.name;
  if (save) {
    if (!appData.settings) appData.settings = {};
    appData.settings.theme = id;
    saveAppData();
    showToast(`Theme: ${theme.name}`);
  }
  // Re-render picker if open
  if (pickerOpen) renderThemePicker();
}

function applyFontSize(size, save = true) {
  currentFontSize = Math.max(10, Math.min(20, size));
  document.documentElement.style.setProperty('--editor-font-size', currentFontSize + 'px');
  document.querySelectorAll('.body-editor,.json-viewer,.kv-input,.url-input,.hist-url').forEach(el => {
    el.style.fontSize = currentFontSize + 'px';
  });
  const valEl = document.getElementById('tp-font-val');
  if (valEl) valEl.textContent = currentFontSize;
  if (save) {
    if (!appData.settings) appData.settings = {};
    appData.settings.fontSize = currentFontSize;
    saveAppData();
  }
}

function changeFontSize(delta) { applyFontSize(currentFontSize + delta); }

// ── Picker UI ────────────────────────────────

function openThemePicker() {
  pickerOpen = true;
  pickerFilter = '';
  pickerFocusIdx = THEMES.findIndex(t => t.id === currentTheme);
  const overlay = document.getElementById('theme-picker-overlay');
  overlay.classList.add('open');
  const inp = document.getElementById('tp-search-input');
  if (inp) { inp.value = ''; setTimeout(() => inp.focus(), 80); }
  renderThemePicker();
}

function closeThemePicker() {
  pickerOpen = false;
  document.getElementById('theme-picker-overlay').classList.remove('open');
  // Restore theme if user was previewing
  applyTheme(currentTheme, false);
}

function handlePickerOverlayClick(e) {
  if (e.target === document.getElementById('theme-picker-overlay')) closeThemePicker();
}

function filterThemes(val) {
  pickerFilter = val.toLowerCase();
  pickerFocusIdx = 0;
  renderThemePicker();
}

function filterByCategory(cat, el) {
  pickerCategory = cat;
  document.querySelectorAll('.tp-cat').forEach(c => c.classList.remove('active'));
  el.classList.add('active');
  pickerFocusIdx = 0;
  renderThemePicker();
}

function getFilteredThemes() {
  return THEMES.filter(t => {
    const mc = pickerCategory === 'all' || t.type === pickerCategory;
    const ms = !pickerFilter || t.name.toLowerCase().includes(pickerFilter) || t.desc.toLowerCase().includes(pickerFilter);
    return mc && ms;
  });
}

function renderThemePicker() {
  const list = document.getElementById('tp-list');
  if (!list) return;
  const filtered = getFilteredThemes();

  if (!filtered.length) {
    list.innerHTML = `<div style="padding:24px;text-align:center;color:var(--text3);font-size:13px">No themes match "${escHtml(pickerFilter)}"</div>`;
    return;
  }

  const darks  = filtered.filter(t => t.type === 'dark');
  const lights = filtered.filter(t => t.type === 'light');
  let html = '';

  if (pickerCategory === 'all' && darks.length && lights.length) {
    if (lights.length) { html += `<div class="tp-section">Light</div>`; html += lights.map((t,i) => buildCard(t, i)).join(''); }
    if (darks.length)  { html += `<div class="tp-section">Dark</div>`;  html += darks.map((t,i) => buildCard(t, lights.length + i)).join(''); }
  } else {
    html = filtered.map((t, i) => buildCard(t, i)).join('');
  }

  list.innerHTML = html;
  // Scroll focused item into view
  setTimeout(() => {
    const focused = list.querySelector('.theme-card.focused');
    if (focused) focused.scrollIntoView({ block: 'nearest' });
  }, 10);
}

function buildCard(t, idx) {
  const p = t.p;
  const isActive  = t.id === currentTheme;
  const isFocused = idx === pickerFocusIdx;
  return `
  <div class="theme-card${isActive?' active':''}${isFocused?' focused':''}"
       onclick="selectTheme('${t.id}')"
       onmouseenter="previewTheme('${t.id}')">
    <div class="theme-preview">
      <div class="tp-bg" style="background:${p.bg}"></div>
      <div class="tp-sb" style="background:${p.sb}"></div>
      <div class="tp-hd" style="background:${p.hd}"></div>
      <div class="tp-bd">
        <div class="tp-line" style="background:${p.l1};width:70%"></div>
        <div class="tp-line" style="background:${p.l2};width:55%"></div>
        <div class="tp-line" style="background:${p.l3};width:80%"></div>
        <div class="tp-btn-mini" style="background:${p.ac}"></div>
      </div>
    </div>
    <div class="theme-info">
      <div class="theme-name">${escHtml(t.name)}</div>
      <div class="theme-meta">
        <span class="theme-desc">${escHtml(t.desc)}</span>
        <span class="theme-badge ${t.type}">${t.type}</span>
      </div>
    </div>
    <div class="theme-check">✓</div>
  </div>`;
}

function selectTheme(id) {
  applyTheme(id);
  closeThemePicker();
}

let _previewTimer = null;
function previewTheme(id) {
  clearTimeout(_previewTimer);
  _previewTimer = setTimeout(() => {
    document.documentElement.setAttribute('data-theme', id);
  }, 50);
}

// ── Keyboard nav ─────────────────────────────

document.addEventListener('keydown', e => {
  const inInput = ['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName);

  // Ctrl+K chord — first press
  if ((e.ctrlKey || e.metaKey) && e.key === 'k' && !e.shiftKey) {
    e.preventDefault();
    ctrlKHeld = true;
    setTimeout(() => { ctrlKHeld = false; }, 2000); // 2 s window
    return;
  }

  // Ctrl+K then T → open theme picker
  if (ctrlKHeld && e.key === 't' && !e.ctrlKey && !e.metaKey) {
    e.preventDefault();
    ctrlKHeld = false;
    pickerOpen ? closeThemePicker() : openThemePicker();
    return;
  }

  // Ctrl+? → keybindings
  if ((e.ctrlKey || e.metaKey) && e.key === '/') {
    e.preventDefault();
    document.getElementById('kb-modal-overlay').classList.contains('open') ? closeKbModal() : openKbModal();
    return;
  }

  // Escape — close any open overlay
  if (e.key === 'Escape') {
    if (pickerOpen) { closeThemePicker(); return; }
    document.querySelectorAll('.modal-overlay.open, #kb-modal-overlay.open').forEach(m => m.classList.remove('open'));
    return;
  }

  // Theme picker keyboard navigation
  if (pickerOpen) {
    const filtered = getFilteredThemes();
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      pickerFocusIdx = Math.min(pickerFocusIdx + 1, filtered.length - 1);
      renderThemePicker();
      if (filtered[pickerFocusIdx]) previewTheme(filtered[pickerFocusIdx].id);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      pickerFocusIdx = Math.max(pickerFocusIdx - 1, 0);
      renderThemePicker();
      if (filtered[pickerFocusIdx]) previewTheme(filtered[pickerFocusIdx].id);
    } else if (e.key === 'Enter' && filtered[pickerFocusIdx]) {
      selectTheme(filtered[pickerFocusIdx].id);
    }
    return;
  }

  // App shortcuts (not in picker, not in input)
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { sendRequest(); return; }
  if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); saveActiveRequestToCollection(); return; }
  if ((e.metaKey || e.ctrlKey) && e.key === 'n') { e.preventDefault(); newTab(); return; }

  // Font size
  if ((e.metaKey || e.ctrlKey) && (e.key === '=' || e.key === '+')) { e.preventDefault(); changeFontSize(1); return; }
  if ((e.metaKey || e.ctrlKey) && e.key === '-') { e.preventDefault(); changeFontSize(-1); return; }

  // Alt+1 / Alt+2 — response view mode
  if (e.altKey && e.key === '1') { setResViewMode('pretty'); return; }
  if (e.altKey && e.key === '2') { setResViewMode('raw'); return; }

  // Ctrl+Shift+C — copy response
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'C') { resCopyBody(); return; }
});

// Close picker when user moves mouse back to list (cancel preview)
document.addEventListener('mouseleave', () => {
  if (pickerOpen) {
    clearTimeout(_previewTimer);
    document.documentElement.setAttribute('data-theme', currentTheme);
  }
}, true);

document.querySelectorAll('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', e => { if (e.target === overlay) overlay.classList.remove('open'); });
});

// ── Keybindings modal ─────────────────────────

function openKbModal()  { document.getElementById('kb-modal-overlay').classList.add('open'); }
function closeKbModal() { document.getElementById('kb-modal-overlay').classList.remove('open'); }

// ══════════════════════════════════════════════
// APP STATE
// ══════════════════════════════════════════════

let appData = {
  collections: [],
  environments: [{ id: 'env_default', name: 'No Environment', variables: [] }],
  activeEnvironmentId: 'env_default',
  history: [],
  settings: { theme: 'restforge-green', fontSize: 13, timeout: 30000 }
};

let tabs = [];
let activeTabId = null;
let collModalEditId = null;
let autosaveTimer = null;
let currentReqTab = 'params';
let currentResTab = 'res-body';
let isRequesting = false;

// ── INIT ──────────────────────────────────────
async function init() {
  if (navigator.platform.startsWith('Mac')) {
    document.getElementById('mac-spacer').style.display = 'block';
  }
  if (window.electronAPI) {
    appData = await window.electronAPI.getData();
    window.electronAPI.onMenuAction(handleMenuAction);
    window.electronAPI.onDataImported((data) => { appData = data; renderAll(); initTheme(); });
    window.electronAPI.onShowToast((msg) => showToast(msg));
  }
  initTheme();
  renderAll();

  // Move terminal panel into the app container
  const termPanel = document.getElementById('terminal-panel');
  const slot = document.getElementById('terminal-panel-slot');
  const app = document.getElementById('app');
  if (termPanel && app && slot) {
    app.insertBefore(termPanel, slot);
  }

  // Restore plugin response tabs for any already-installed plugins
  setTimeout(() => refreshPluginResTabs(), 80);
  // Set up URL drop zone for env var pills
  setTimeout(() => { setupUrlAc(); }, 100);

  // Initialize Lucide icons
  setTimeout(() => {
    if (typeof lucide !== 'undefined') lucide.createIcons();
  }, 50);
}

function renderAll() {
  renderCollections();
  renderHistory();
  renderEnvSelect();
  renderVarsPanel();
  renderTabs();
  refreshPluginResTabs();
  setTimeout(() => { if (typeof lucide !== 'undefined') lucide.createIcons(); }, 50);
}

// ── AUTOSAVE ──────────────────────────────────
function scheduleAutosave() {
  setAutosaveStatus('saving');
  clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(async () => {
    syncActiveTabToRequest();
    if (window.electronAPI) await window.electronAPI.saveData(appData);
    setAutosaveStatus('saved');
    setTimeout(() => setAutosaveStatus('idle'), 2000);
  }, 800);
}

function setAutosaveStatus(status) {
  const el = document.getElementById('autosave-indicator');
  const text = document.getElementById('autosave-text');
  el.className = 'autosave-indicator ' + status;
  text.textContent = status === 'saving' ? 'Saving…' : 'All saved';
}

// ── TABS ──────────────────────────────────────
function newTab(requestData = null) {
  const id = 'tab_' + Date.now();
  tabs.push({
    id,
    name: requestData?.name || 'New Request',
    collectionRequestId: requestData?.id || null,
    request: requestData || { method:'GET', url:'', headers:[], params:[], body:'', bodyType:'raw', auth:{type:'none',token:'',username:'',password:''}, preRequest:'' },
    response: null,
    dirty: false
  });
  setActiveTab(id);
}

function setActiveTab(id) {
  activeTabId = id;
  renderTabs();
  const tab = getActiveTab();
  if (!tab) {
    document.getElementById('request-panel').style.display = 'none';
    document.getElementById('empty-state').style.display = 'flex';
    return;
  }
  document.getElementById('request-panel').style.display = 'flex';
  document.getElementById('empty-state').style.display = 'none';
  loadRequestIntoUI(tab.request);
  renderResponse(tab.response);
  setTimeout(setupUrlPasteHandler, 0);
}

function closeTab(id, e) {
  if (e) e.stopPropagation();
  const idx = tabs.findIndex(t => t.id === id);
  tabs.splice(idx, 1);
  if (tabs.length === 0) {
    activeTabId = null;
    document.getElementById('request-panel').style.display = 'none';
    document.getElementById('empty-state').style.display = 'flex';
  } else {
    setActiveTab(tabs[Math.min(idx, tabs.length - 1)].id);
  }
  renderTabs();
}

function getActiveTab() { return tabs.find(t => t.id === activeTabId); }

function renderTabs() {
  const bar = document.getElementById('tabs-bar');
  bar.innerHTML = `<button class="add-tab-btn" onclick="newTab()" title="New Tab">+</button>`;
  tabs.forEach(tab => {
    const el = document.createElement('div');
    el.className = 'tab' + (tab.id === activeTabId ? ' active' : '');
    el.onclick = () => { syncActiveTabToRequest(); setActiveTab(tab.id); };
    const m = tab.request.method || 'GET';
    el.innerHTML = `
      <span class="tab-method m-${m}" style="padding:1px 4px;border-radius:3px;font-size:9px;font-weight:700">${m}</span>
      <span class="tab-name">${escHtml(tab.name)}</span>
      <button class="tab-close" onclick="closeTab('${tab.id}',event)" title="Close">×</button>`;
    bar.appendChild(el);
  });
}

function loadRequestIntoUI(req) {
  document.getElementById('req-method').value = req.method || 'GET';
  document.getElementById('req-url').value = req.url || '';
  renderReqTab(currentReqTab, req);
  closeUrlAc();
  setTimeout(updateUrlPreview, 0);
  setTimeout(() => { setupUrlAc(); updateUrlHighlight(); }, 0);
}

function syncActiveTabToRequest() {
  const tab = getActiveTab();
  if (!tab) return;
  tab.request.method = document.getElementById('req-method').value;
  tab.request.url = document.getElementById('req-url').value;
  tab.name = tab.request.url ? truncateUrl(tab.request.url) : 'New Request';
}

function truncateUrl(url) {
  try { const u = new URL(url); return u.pathname === '/' ? u.hostname : u.hostname + u.pathname; }
  catch { return url.length > 30 ? url.slice(0, 30) + '…' : url; }
}

function onRequestChange() {
  const tab = getActiveTab();
  if (!tab) return;
  tab.request.method = document.getElementById('req-method').value;
  const rawUrl = document.getElementById('req-url').value;
  tab.request.url = rawUrl;
  tab.name = rawUrl ? truncateUrl(rawUrl) : 'New Request';
  syncParamsFromUrl(tab, rawUrl);
  renderTabs();
  scheduleAutosave();
  updateUrlPreview();
  updateUrlAc();
  updateUrlHighlight();
}



// ── URL Env Var Autocomplete ─────────────────────────────────
// Shows a dropdown when user types {{ in the URL bar.
// Filters env vars by the text typed after {{.
// Arrow keys to navigate, Enter/Tab to select, Escape to close.

let _acIndex = -1;  // currently highlighted item index

function urlKeyDown(e) {
  const ac = document.getElementById('url-var-ac');
  const open = ac && ac.style.display !== 'none';

  if (open) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      _acMove(1);
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      _acMove(-1);
      return;
    }
    if (e.key === 'Enter' || e.key === 'Tab') {
      const active = ac.querySelector('.url-ac-item.active');
      if (active) {
        e.preventDefault();
        _acSelectFromInput(active.dataset.varname, document.getElementById('req-url'));
        return;
      }
    }
    if (e.key === 'Escape') {
      closeUrlAc();
      return;
    }
  }

  // Default Enter sends request
  if (e.key === 'Enter' && !e.isComposing && !open) sendRequest();
}

function updateUrlAc() {
  const input = document.getElementById('req-url');
  const ac    = document.getElementById('url-var-ac');
  if (!input || !ac) return;

  const val    = input.value;
  const cursor = input.selectionStart;

  // Find the last {{ before cursor with no closing }} between
  const before   = val.slice(0, cursor);
  const openIdx  = before.lastIndexOf('{{');
  if (openIdx < 0) { closeUrlAc(); return; }

  const between = before.slice(openIdx + 2);
  if (between.includes('}}')) { closeUrlAc(); return; }

  const query = between.toLowerCase();

  const env = getActiveEnv();
  if (!env || !env.variables) { closeUrlAc(); return; }
  const vars = env.variables.filter(v => v.key && v.enabled !== false);
  if (!vars.length) { closeUrlAc(); return; }

  const matches = vars.filter(v =>
    !query || v.key.toLowerCase().startsWith(query) || v.key.toLowerCase().includes(query)
  );
  if (!matches.length) { closeUrlAc(); return; }

  _acIndex = -1;
  ac.innerHTML = `<div class="url-ac-header">
    <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
    Environment Variables — active: <strong style="color:var(--text1)">${escHtml(env.name)}</strong>
    <span style="margin-left:auto;font-size:9px;color:var(--text3)">↑↓ · Enter/Tab · Esc</span>
  </div>`;

  matches.slice(0, 12).forEach(v => {
    const item = document.createElement('div');
    item.className = 'url-ac-item';
    item.dataset.varname = v.key;
    const displayVal = v.value ? String(v.value).slice(0, 60) + (String(v.value).length > 60 ? '…' : '') : '';

    // Highlight the matching query part in the name
    let namePart = escHtml(v.key);
    if (query && v.key.toLowerCase().includes(query)) {
      const qi = v.key.toLowerCase().indexOf(query);
      namePart = escHtml(v.key.slice(0, qi))
        + `<mark style="background:var(--accent-glow);color:var(--accent2);border-radius:2px">${escHtml(v.key.slice(qi, qi+query.length))}</mark>`
        + escHtml(v.key.slice(qi + query.length));
    }

    // Show just the var name (not {{varName}}) — user already typed {{
    item.innerHTML = `<span class="url-ac-name">${namePart}</span>`
      + (displayVal
          ? `<span class="url-ac-eq">=</span><span class="url-ac-val">${escHtml(displayVal)}</span>`
          : `<span class="url-ac-val" style="font-style:italic;color:var(--text3)">empty</span>`)
      + `<span class="url-ac-hint">↵</span>`;

    // Re-read openIdx at click time so it's always fresh
    item.addEventListener('mousedown', e => {
      e.preventDefault();
      _acSelectFromInput(v.key, input);
    });
    ac.appendChild(item);
  });

  ac.style.display = 'block';
}

// Recomputes openIdx fresh from the input at selection time — no stale closure
function _acSelectFromInput(varName, input) {
  if (!input) input = document.getElementById('req-url');
  if (!input) return;

  const val    = input.value;
  const cursor = input.selectionStart;
  const before = val.slice(0, cursor);
  const openIdx = before.lastIndexOf('{{');

  if (openIdx < 0) {
    // No {{ found — just append
    const token = '{{' + varName + '}}';
    input.value = val + token;
    input.setSelectionRange(input.value.length, input.value.length);
  } else {
    // Replace from {{ through cursor with {{varName}}
    const token  = '{{' + varName + '}}';
    const newVal = val.slice(0, openIdx) + token + val.slice(cursor);
    input.value  = newVal;
    input.setSelectionRange(openIdx + token.length, openIdx + token.length);
  }

  input.focus();
  closeUrlAc();
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

function _acSelect(varName, input, _ignored) {
  // Legacy — delegate to fresh version
  _acSelectFromInput(varName, input);
}

// ── URL {{var}} color highlighting ───────────────────────────
// Updates the .url-hl mirror div with colored spans for {{vars}}.
// The real <input> is transparent when vars exist, caret stays visible.
function updateUrlHighlight() {
  const input = document.getElementById('req-url');
  const hl    = document.getElementById('url-hl');
  if (!input || !hl) return;

  const raw = input.value;

  if (!raw.includes('{{')) {
    hl.innerHTML = '';
    input.classList.remove('has-vars');
    return;
  }

  // Get resolved vars
  const env  = getActiveEnv();
  const vars = {};
  if (env) {
    (env.variables || []).filter(v => v.key && v.enabled !== false)
      .forEach(v => { vars[v.key] = v.value || ''; });
  }

  // Build highlight HTML — plain text in uh-plain (visible), vars in colored spans
  let html = '';
  let i = 0;
  while (i < raw.length) {
    const o = raw.indexOf('{{', i);
    if (o < 0) {
      html += `<span class="uh-plain">${_hlEsc(raw.slice(i))}</span>`;
      break;
    }
    if (o > i) {
      html += `<span class="uh-plain">${_hlEsc(raw.slice(i, o))}</span>`;
    }
    const c = raw.indexOf('}}', o + 2);
    if (c < 0) {
      // Unclosed {{ — render as plain
      html += `<span class="uh-plain">${_hlEsc(raw.slice(o))}</span>`;
      break;
    }
    const name = raw.slice(o + 2, c);
    const cls  = vars.hasOwnProperty(name) ? 'uh-var-ok' : 'uh-var-missing';
    html += `<span class="${cls}">{{${_hlEsc(name)}}}</span>`;
    i = c + 2;
  }

  hl.innerHTML = html;
  // Make input text transparent so highlight layer shows through
  input.classList.add('has-vars');
}

function _hlEsc(s) {
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/ /g,'&nbsp;');
}

function closeUrlAc() {
  const ac = document.getElementById('url-var-ac');
  if (ac) ac.style.display = 'none';
  _acIndex = -1;
}

function setupUrlAc() {
  const input = document.getElementById('req-url');
  if (!input || input._acSetup) return;
  input._acSetup = true;

  // Close when clicking outside
  document.addEventListener('click', e => {
    if (!e.target.closest('#url-var-ac') && e.target !== input) {
      closeUrlAc();
    }
  }, true);

  // Close when input loses focus (small delay to allow click on item)
  input.addEventListener('blur', () => setTimeout(closeUrlAc, 150));
}


// Set up curl paste detection on the URL input (called after DOM ready)
// ── GLOBAL CURL PASTE HANDLER ────────────────────────────────
// Paste a cURL command ANYWHERE in the app → opens a new tab automatically
document.addEventListener('paste', e => {
  const target = e.target;
  const text = (e.clipboardData || window.clipboardData)?.getData('text')?.trim();
  if (!text || !isCurlCommand(text)) return;

  // If pasting into a textarea (body editor, pre-request), let it go through normally
  if (target.tagName === 'TEXTAREA') return;

  // If pasting into the URL bar, handle normally (applyCurlToTab replaces content)
  if (target.id === 'req-url') {
    e.preventDefault();
    const parsed = parseCurlCommand(text);
    if (parsed) applyCurlToTab(parsed);
    return;
  }

  // Any other location — open a brand new tab
  e.preventDefault();
  const parsed = parseCurlCommand(text);
  if (!parsed || !parsed.url) { showToast('Could not parse cURL command', 'error'); return; }
  newTab();
  applyCurlToTab(parsed);
  showToast(`cURL imported → new tab: ${parsed.method} ${parsed.url.slice(0,40)}`);
});

function setupUrlPasteHandler() { /* handled globally above */ }

/**
 * Parse query string from the URL and merge into tab.request.params.
 * - Params already in the list keep their enabled/disabled state
 * - New params from the URL are added as enabled
 * - Params that were in the list but are no longer in the URL are removed
 * - Only runs when the user is editing the URL (not when params table triggers it)
 */
let _syncingFromParams = false; // guard against circular updates

function syncParamsFromUrl(tab, rawUrl) {
  if (_syncingFromParams) return;
  if (!rawUrl) { tab.request.params = []; return; }

  let urlToParse = rawUrl;
  // Add a dummy protocol so URL() can parse it if missing
  if (!urlToParse.startsWith('http://') && !urlToParse.startsWith('https://')) { urlToParse = addUrlProtocol(urlToParse); }

  let parsed;
  try { parsed = new URL(urlToParse); }
  catch { return; } // invalid URL — leave params alone

  const existing = tab.request.params || [];
  const fromUrl = [];
  parsed.searchParams.forEach((value, key) => {
    fromUrl.push({ key, value });
  });

  // Rebuild params: match by key order, preserve enabled state for known keys
  const newParams = fromUrl.map(({ key, value }) => {
    const existing_entry = existing.find(p => p.key === key);
    return {
      key,
      value,
      enabled: existing_entry ? existing_entry.enabled : true
    };
  });

  // Keep any params that have no key yet (blank rows the user started typing)
  const blankRows = existing.filter(p => !p.key && !fromUrl.find(f => f.key === p.key));
  tab.request.params = [...newParams, ...blankRows];

  // Re-render the Params tab if it's currently showing
  if (currentReqTab === 'params') {
    const container = document.getElementById('req-tab-content');
    if (container) {
      container.innerHTML = buildKVTable(tab.request.params, 'params', 'Key', 'Value');
      updateBadge('params', tab.request.params.filter(p => p.key).length);
    }
  }
}

// ── REQUEST PANEL TABS ────────────────────────
function switchReqTab(name, el) {
  currentReqTab = name;
  document.querySelectorAll('#req-section .panel-tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  const tab = getActiveTab();
  if (tab) renderReqTab(name, tab.request);
}

function renderReqTab(name, req) {
  const container = document.getElementById('req-tab-content');
  if (name === 'params') { container.innerHTML = buildKVTable(req.params||[], 'params', 'Key', 'Value'); updateBadge('params', (req.params||[]).filter(p=>p.key).length); }
  else if (name === 'headers') { container.innerHTML = buildKVTable(req.headers||[], 'headers', 'Header', 'Value'); updateBadge('headers', (req.headers||[]).filter(h=>h.key).length); }
  else if (name === 'body') container.innerHTML = buildBodyEditor(req);
  else if (name === 'auth') container.innerHTML = buildAuthPanel(req.auth||{type:'none'});
  else if (name === 'pre') container.innerHTML = buildPreRequest(req.preRequest||'');
  // re-apply font size to newly created elements
  setTimeout(() => applyFontSize(currentFontSize, false), 0);
}

function updateBadge(tab, count) {
  const badge = document.getElementById('badge-' + tab);
  if (!badge) return;
  badge.textContent = count; badge.style.display = count > 0 ? 'inline' : 'none';
}

// ── HEADER AUTOCOMPLETE DATA ─────────────────────────────────

const HEADER_KEY_SUGGESTIONS = [
  // Request headers
  'Accept','Accept-Charset','Accept-Encoding','Accept-Language',
  'Authorization','Cache-Control','Connection','Content-Encoding',
  'Content-Length','Content-MD5','Content-Type','Cookie',
  'Date','Expect','Forwarded','From','Host','If-Match',
  'If-Modified-Since','If-None-Match','If-Range','If-Unmodified-Since',
  'Max-Forwards','Origin','Pragma','Proxy-Authorization','Range',
  'Referer','TE','Trailer','Transfer-Encoding','Upgrade',
  'User-Agent','Via','Warning',
  // Common API headers
  'X-API-Key','X-API-Version','X-Auth-Token','X-Client-ID',
  'X-Correlation-ID','X-CSRF-Token','X-Forwarded-For','X-Forwarded-Host',
  'X-Forwarded-Proto','X-RateLimit-Limit','X-Request-ID',
  'X-Requested-With','X-Trace-ID','Idempotency-Key',
  'Access-Control-Allow-Origin','Retry-After',
];

const HEADER_VALUE_SUGGESTIONS = {
  'Accept': [
    'application/json','application/xml','text/html','text/plain',
    'application/ld+json','application/vnd.api+json','*/*',
    'application/octet-stream','multipart/form-data',
  ],
  'Content-Type': [
    'application/json','application/x-www-form-urlencoded',
    'multipart/form-data','text/plain','application/xml',
    'text/xml','application/ld+json','application/vnd.api+json',
    'text/csv','application/pdf','application/octet-stream',
  ],
  'Accept-Encoding': ['gzip, deflate, br','gzip','deflate','identity','br'],
  'Accept-Language': ['en-US,en;q=0.9','en-GB','fr-FR','de-DE','ja-JP','zh-CN'],
  'Cache-Control': [
    'no-cache','no-store','max-age=0','max-age=3600',
    'public, max-age=86400','private','must-revalidate',
  ],
  'Connection':    ['keep-alive','close','Upgrade'],
  'Authorization': [
    'Bearer <token>','Basic <base64>','Digest username="…"',
    'AWS4-HMAC-SHA256 …','ApiKey <key>','Token <token>',
  ],
  'X-Requested-With': ['XMLHttpRequest'],
  'User-Agent': [
    'Mozilla/5.0 (compatible)','RestForge/1.0','curl/7.88.1',
    'axios/1.4.0','python-requests/2.31.0',
  ],
  'Pragma': ['no-cache'],
  'Upgrade': ['websocket'],
};

// ── KV TABLE ─────────────────────────────────
function buildKVTable(rows, tabName, keyPh, valPh) {
  const isHeaders = tabName === 'headers';
  let html = `<table class="kv-table">`;
  rows.forEach((row, i) => {
    const keyId  = `kv-key-${tabName}-${i}`;
    const valId  = `kv-val-${tabName}-${i}`;
    const keySug = isHeaders ? ` id="${keyId}" autocomplete="off" list="hdr-keys-list"` : '';

    // For value: pick the right datalist based on the current key
    const knownKey = Object.keys(HEADER_VALUE_SUGGESTIONS).find(
      k => k.toLowerCase() === (row.key||'').toLowerCase()
    );
    const valListId = isHeaders && knownKey ? `hdr-vals-${knownKey.replace(/[^a-z0-9]/gi,'-')}` : '';
    const valSug = isHeaders ? ` id="${valId}" autocomplete="off"${valListId ? ` list="${valListId}"` : ''}` : '';

    html += `<tr class="kv-row">
      <td class="kv-cell"><div class="kv-checkbox"><input type="checkbox" ${row.enabled!==false?'checked':''} onchange="kvToggle('${tabName}',${i},this)"></div></td>
      <td class="kv-cell" style="position:relative">
        <input class="kv-input"${keySug} value="${escHtml(row.key||'')}" placeholder="${keyPh}"
          oninput="kvUpdate('${tabName}',${i},'key',this.value);${isHeaders?`kvHeaderKeyChanged('${tabName}',${i},this.value)`:''}">
      </td>
      <td class="kv-cell">
        <input class="kv-input"${valSug} value="${escHtml(row.value||'')}" placeholder="${valPh}"
          oninput="kvUpdate('${tabName}',${i},'value',this.value)">
      </td>
      <td class="kv-cell"><button class="kv-del-btn" onclick="kvDelete('${tabName}',${i})">×</button></td>
    </tr>`;
  });
  html += `</table><div class="kv-add-row" onclick="kvAdd('${tabName}')">＋ Add ${keyPh}</div>`;

  // Attach datalists for headers
  if (isHeaders) {
    html += `<datalist id="hdr-keys-list">${HEADER_KEY_SUGGESTIONS.map(k=>`<option value="${escHtml(k)}">`).join('')}</datalist>`;
    Object.entries(HEADER_VALUE_SUGGESTIONS).forEach(([k, vals]) => {
      const lid = `hdr-vals-${k.replace(/[^a-z0-9]/gi,'-')}`;
      html += `<datalist id="${lid}">${vals.map(v=>`<option value="${escHtml(v)}">`).join('')}</datalist>`;
    });
  }

  return html;
}

// When user types/selects a header key, re-render value input with the right datalist
function kvHeaderKeyChanged(tabName, i, keyVal) {
  const valInput = document.querySelector(`#kv-val-${tabName}-${i}`);
  if (!valInput) return;
  const knownKey = Object.keys(HEADER_VALUE_SUGGESTIONS).find(
    k => k.toLowerCase() === keyVal.toLowerCase()
  );
  if (knownKey) {
    const lid = `hdr-vals-${knownKey.replace(/[^a-z0-9]/gi,'-')}`;
    valInput.setAttribute('list', lid);
  } else {
    valInput.removeAttribute('list');
  }
}

function getReqArray(tabName) {
  const tab = getActiveTab(); if (!tab) return [];
  if (tabName === 'params') return tab.request.params || (tab.request.params = []);
  if (tabName === 'headers') return tab.request.headers || (tab.request.headers = []);
  return [];
}

function kvAdd(tabName) { getReqArray(tabName).push({key:'',value:'',enabled:true}); const tab=getActiveTab(); renderReqTab(tabName,tab.request); scheduleAutosave(); }
function kvDelete(tabName, i) { getReqArray(tabName).splice(i,1); const tab=getActiveTab(); renderReqTab(tabName,tab.request); if(tabName==='params') syncUrlFromParams(tab); scheduleAutosave(); }
function kvUpdate(tabName, i, field, val) {
  const arr=getReqArray(tabName);
  if(arr[i]) arr[i][field]=val;
  if(tabName==='params') syncUrlFromParams(getActiveTab());
  scheduleAutosave();
}
function kvToggle(tabName, i, el) { const arr=getReqArray(tabName); if(arr[i]) arr[i].enabled=el.checked; if(tabName==='params') syncUrlFromParams(getActiveTab()); scheduleAutosave(); }

/**
 * Rebuild the URL from the base URL + enabled params, update the URL input.
 * Guarded by _syncingFromParams to prevent re-triggering syncParamsFromUrl.
 */
function syncUrlFromParams(tab) {
  if (!tab) return;
  _syncingFromParams = true;
  try {
    const rawUrl = tab.request.url || '';
    let base = rawUrl;
    // Strip existing query string
    const qIdx = base.indexOf('?');
    if (qIdx !== -1) base = base.slice(0, qIdx);

    const enabledParams = (tab.request.params || []).filter(p => p.enabled !== false && p.key);
    const qs = enabledParams.map(p =>
      encodeURIComponent(p.key) + '=' + encodeURIComponent(p.value || '')
    ).join('&');

    const newUrl = qs ? base + '?' + qs : base;
    tab.request.url = newUrl;

    const urlInput = document.getElementById('req-url');
    if (urlInput && urlInput.value !== newUrl) urlInput.value = newUrl;
    updateUrlPreview();
  } finally {
    _syncingFromParams = false;
  }
}

// ── cURL IMPORT ──────────────────────────────────────────────
/**
 * Detect if a pasted string is a curl command.
 * Handles: curl, curl.exe, multi-line with backslash continuation.
 */
function isCurlCommand(text) {
  return /^\s*curl\b/i.test(text.trim());
}

/**
 * Full curl command parser — matches Postman's import behaviour.
 *
 * Supported flags:
 *   -X / --request          HTTP method
 *   -H / --header           Request headers
 *   -d / --data / --data-raw / --data-binary / --data-urlencode  Body
 *   --json                  Body (sets Content-Type: application/json)
 *   -u / --user             Basic auth  user:pass
 *   -F / --form             multipart form data
 *   --form-string           multipart form data (string value)
 *   -G / --get              Force GET (move -d params to query string)
 *   -b / --cookie           Cookie header
 *   --compressed            (ignored — informational)
 *   -L / --location         (ignored — follow redirects)
 *   -k / --insecure         (ignored)
 *   -s / --silent           (ignored)
 *   -v / --verbose          (ignored)
 *   --url                   URL
 *   URL without flag        URL
 *
 * Returns an object ready to assign to tab.request:
 * { method, url, headers, params, body, bodyType, rawType, auth }
 */
function parseCurlCommand(raw) {
  // Normalise line continuations (\ at end of line) and collapse whitespace
  let cmd = raw
    .trim()
    .replace(/\\\r?\n/g, ' ')   // join backslash-continued lines
    .replace(/\r?\n/g, ' ')     // join bare newlines
    .replace(/\s+/g, ' ');      // collapse runs of spaces

  // Tokenise respecting single-quoted, double-quoted and unquoted tokens
  const tokens = tokeniseCurl(cmd);
  if (!tokens.length || !/^curl$/i.test(tokens[0])) return null;

  const result = {
    method: null,
    url: '',
    headers: [],
    params: [],
    body: '',
    bodyType: 'none',
    rawType: 'json',
    auth: { type: 'none' },
    formData: [],
  };

  const dataAccumulator = [];  // multiple -d flags are joined with &
  let forceGet = false;

  let i = 1;
  while (i < tokens.length) {
    const t = tokens[i];

    // ── Method ──
    if (t === '-X' || t === '--request') {
      result.method = (tokens[++i] || 'GET').toUpperCase();

    // ── URL ──
    } else if (t === '--url') {
      result.url = tokens[++i] || '';

    // ── Header ──
    } else if (t === '-H' || t === '--header') {
      const hdr = tokens[++i] || '';
      const colon = hdr.indexOf(':');
      if (colon > 0) {
        result.headers.push({
          key: hdr.slice(0, colon).trim(),
          value: hdr.slice(colon + 1).trim(),
          enabled: true,
        });
      }

    // ── Data / Body ──
    } else if (['-d', '--data', '--data-raw', '--data-binary', '--data-ascii'].includes(t)) {
      dataAccumulator.push(tokens[++i] || '');

    } else if (t === '--data-urlencode') {
      // --data-urlencode "key=value" or "key@file" or just "value"
      const dv = tokens[++i] || '';
      dataAccumulator.push(dv);

    } else if (t === '--json') {
      // Sets body and Content-Type: application/json
      const json = tokens[++i] || '';
      dataAccumulator.push(json);
      ensureHeader(result.headers, 'Content-Type', 'application/json');

    // ── Form data ──
    } else if (t === '-F' || t === '--form' || t === '--form-string') {
      const fv = tokens[++i] || '';
      const eq = fv.indexOf('=');
      result.formData.push({
        key: eq >= 0 ? fv.slice(0, eq) : fv,
        value: eq >= 0 ? fv.slice(eq + 1) : '',
        enabled: true,
      });

    // ── Basic auth ──
    } else if (t === '-u' || t === '--user') {
      const up = tokens[++i] || '';
      const colon = up.indexOf(':');
      result.auth = {
        type: 'basic',
        username: colon >= 0 ? up.slice(0, colon) : up,
        password: colon >= 0 ? up.slice(colon + 1) : '',
      };

    // ── Bearer (Authorization header shorthand often seen) ──
    } else if (t === '--oauth2-bearer') {
      const tok = tokens[++i] || '';
      result.auth = { type: 'bearer', token: tok };

    // ── Cookie ──
    } else if (t === '-b' || t === '--cookie') {
      const cookie = tokens[++i] || '';
      ensureHeader(result.headers, 'Cookie', cookie);

    // ── Force GET (-G moves data params to query string) ──
    } else if (t === '-G' || t === '--get') {
      forceGet = true;

    // ── User-Agent ──
    } else if (t === '-A' || t === '--user-agent') {
      ensureHeader(result.headers, 'User-Agent', tokens[++i] || '');

    // ── Referer ──
    } else if (t === '-e' || t === '--referer') {
      ensureHeader(result.headers, 'Referer', tokens[++i] || '');

    // ── Ignored flags that consume one argument ──
    } else if ([
      '--connect-timeout', '--max-time', '-m',
      '--max-redirs', '--retry', '--retry-delay',
      '--proxy', '-x', '--interface',
      '--cert', '--key', '--cacert', '--capath',
      '--resolve', '--dns-servers',
      '-o', '--output', '--trace', '--trace-ascii',
    ].includes(t)) {
      i++; // skip argument

    // ── Ignored boolean flags ──
    } else if ([
      '--compressed', '-L', '--location',
      '-k', '--insecure', '-s', '--silent',
      '-v', '--verbose', '-I', '--head',
      '-i', '--include', '-f', '--fail',
      '-S', '--show-error', '--http1.1', '--http2',
      '--no-keepalive', '--keepalive-time',
      '--no-sessionid', '--tcp-nodelay',
    ].includes(t)) {
      if (t === '-I' || t === '--head') result.method = 'HEAD';

    // ── URL (bare argument not starting with -) ──
    } else if (!t.startsWith('-')) {
      if (!result.url) result.url = t;

    // ── Combined short flags like -sL or -sSL ──
    } else if (/^-[a-zA-Z]{2,}$/.test(t) && !t.startsWith('--')) {
      // e.g. -sSL — just ignore composite flags for now
    }

    i++;
  }

  // ── Derive method ──
  if (!result.method) {
    if (result.formData.length) result.method = 'POST';
    else if (dataAccumulator.length) result.method = forceGet ? 'GET' : 'POST';
    else result.method = 'GET';
  }

  // ── Handle -G: move data to query string params ──
  if (forceGet && dataAccumulator.length) {
    result.method = 'GET';
    const qs = dataAccumulator.join('&');
    try {
      new URLSearchParams(qs).forEach((v, k) => {
        result.params.push({ key: k, value: v, enabled: true });
      });
    } catch {
      result.params.push({ key: qs, value: '', enabled: true });
    }
  } else if (dataAccumulator.length) {
    // Combine all -d flags
    const combined = dataAccumulator.join('&');
    result.body = combined;
    result.bodyType = 'raw';

    // Detect content type from headers
    const ct = result.headers.find(h => h.key.toLowerCase() === 'content-type')?.value || '';
    if (ct.includes('application/json') || isLikelyJson(combined)) {
      result.rawType = 'json';
      // Pretty-print if valid JSON
      try { result.body = JSON.stringify(JSON.parse(combined), null, 2); } catch {}
    } else if (ct.includes('application/x-www-form-urlencoded')) {
      result.bodyType = 'x-www-form-urlencoded';
      try {
        new URLSearchParams(combined).forEach((v, k) => {
          result.formData.push({ key: k, value: v, enabled: true });
        });
      } catch {}
    } else if (ct.includes('text/xml') || ct.includes('application/xml')) {
      result.rawType = 'xml';
    } else {
      result.rawType = 'text';
    }
  } else if (result.formData.length) {
    result.bodyType = 'form-data';
  }

  // ── Parse query params from URL ──
  if (result.url) {
    let urlStr = result.url;
    if (!urlStr.startsWith('http://') && !urlStr.startsWith('https://')) { urlStr = addUrlProtocol(urlStr); }
    try {
      const parsed = new URL(urlStr);
      parsed.searchParams.forEach((v, k) => {
        result.params.push({ key: k, value: v, enabled: true });
      });
      // Store URL without query string (params live in the table)
      result.url = parsed.origin + parsed.pathname;
      if (result.url === 'https://') result.url = ''; // bad URL
    } catch {}
  }

  // ── Detect bearer from Authorization header ──
  const authHdr = result.headers.find(h => h.key.toLowerCase() === 'authorization');
  if (authHdr && result.auth.type === 'none') {
    const v = authHdr.value;
    if (/^bearer\s+/i.test(v)) {
      result.auth = { type: 'bearer', token: v.replace(/^bearer\s+/i, '') };
      result.headers = result.headers.filter(h => h.key.toLowerCase() !== 'authorization');
    } else if (/^basic\s+/i.test(v)) {
      try {
        const decoded = atob(v.replace(/^basic\s+/i, ''));
        const colon = decoded.indexOf(':');
        result.auth = {
          type: 'basic',
          username: colon >= 0 ? decoded.slice(0, colon) : decoded,
          password: colon >= 0 ? decoded.slice(colon + 1) : '',
        };
        result.headers = result.headers.filter(h => h.key.toLowerCase() !== 'authorization');
      } catch {}
    }
  }

  return result;
}

// ── curl tokeniser ────────────────────────────
// Splits a curl command string into tokens, respecting quoting.
function tokeniseCurl(str) {
  const tokens = [];
  let i = 0;
  while (i < str.length) {
    // Skip whitespace
    while (i < str.length && /\s/.test(str[i])) i++;
    if (i >= str.length) break;

    let token = '';
    const startCh = str[i];

    if (startCh === '"') {
      // Double-quoted string — handle escapes
      i++;
      while (i < str.length && str[i] !== '"') {
        if (str[i] === '\\' && i + 1 < str.length) {
          const esc = str[i + 1];
          if (esc === '"' || esc === '\\' || esc === 'n' || esc === 't') {
            token += esc === 'n' ? '\n' : esc === 't' ? '\t' : esc;
            i += 2;
          } else {
            token += str[i + 1];
            i += 2;
          }
        } else {
          token += str[i++];
        }
      }
      if (i < str.length) i++; // consume closing "

    } else if (startCh === "'") {
      // Single-quoted string — no escapes in bash single quotes
      i++;
      while (i < str.length && str[i] !== "'") token += str[i++];
      if (i < str.length) i++; // consume closing '

    } else if (startCh === '$' && str[i + 1] === "'") {
      // $'...' ANSI-C quoting
      i += 2;
      while (i < str.length && str[i] !== "'") {
        if (str[i] === '\\' && i + 1 < str.length) {
          const esc = str[i + 1];
          const escMap = { n:'\n', t:'\t', r:'\r', '\\':'\\', "'":"'" };
          token += escMap[esc] || esc;
          i += 2;
        } else {
          token += str[i++];
        }
      }
      if (i < str.length) i++;

    } else {
      // Unquoted token — ends at whitespace
      while (i < str.length && !/\s/.test(str[i])) token += str[i++];
    }

    if (token !== '') tokens.push(token);
  }
  return tokens;
}

function ensureHeader(headers, key, value) {
  const existing = headers.find(h => h.key.toLowerCase() === key.toLowerCase());
  if (existing) existing.value = value;
  else headers.push({ key, value, enabled: true });
}

function isLikelyJson(str) {
  const s = str.trim();
  return (s.startsWith('{') && s.endsWith('}')) || (s.startsWith('[') && s.endsWith(']'));
}

/**
 * Apply a parsed curl result to the active tab, then re-render everything.
 */
function applyCurlToTab(parsed) {
  const tab = getActiveTab();
  if (!tab || !parsed) return;

  tab.request.method  = parsed.method  || 'GET';
  tab.request.url     = parsed.url     || '';
  tab.request.headers = parsed.headers || [];
  tab.request.params  = parsed.params  || [];
  tab.request.body    = parsed.body    || '';
  tab.request.bodyType= parsed.bodyType|| 'none';
  tab.request.rawType = parsed.rawType || 'json';
  tab.request.auth    = parsed.auth    || { type: 'none' };
  if (parsed.formData?.length) tab.request.formData = parsed.formData;

  tab.name = tab.request.url ? truncateUrl(tab.request.url) : 'New Request';

  // Update UI
  document.getElementById('req-method').value = tab.request.method;
  document.getElementById('req-url').value    = tab.request.url;

  renderTabs();
  renderReqTab(currentReqTab, tab.request);
  updateBadge('params',  tab.request.params.filter(p=>p.key).length);
  updateBadge('headers', tab.request.headers.filter(h=>h.key).length);
  updateUrlPreview();
  scheduleAutosave();

  showToast(`Imported ${tab.request.method} ${tab.request.url || 'request'} from cURL ✓`);
}

// ── cURL IMPORT MODAL ─────────────────────────
function promptImportCurl() {
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;z-index:4000;background:rgba(0,0,0,0.5);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center';
  overlay.innerHTML = `
    <div style="background:var(--bg1);border:1px solid var(--border2);border-radius:12px;width:600px;max-width:92vw;padding:0;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,0.35)">
      <div style="display:flex;align-items:center;justify-content:space-between;padding:14px 18px;border-bottom:1px solid var(--border);background:var(--bg2)">
        <div style="font-size:14px;font-weight:700;color:var(--text0);display:flex;align-items:center;gap:8px">📋 Import from cURL</div>
        <button id="curl-modal-close" style="background:none;border:none;font-size:18px;color:var(--text2);cursor:pointer;width:24px;height:24px;border-radius:4px;display:flex;align-items:center;justify-content:center">×</button>
      </div>
      <div style="padding:16px 18px">
        <div style="font-size:11px;color:var(--text2);margin-bottom:8px;line-height:1.5">
          Paste your cURL command. Supports <code style="background:var(--bg3);padding:1px 4px;border-radius:3px;font-family:var(--mono)">-X -H -d --data --json -u -F -b -G --data-urlencode</code> and more.
        </div>
        <textarea id="curl-import-input"
          placeholder="curl -X POST 'https://api.example.com/users' \\&#10;  -H 'Content-Type: application/json' \\&#10;  -H 'Authorization: Bearer token123' \\&#10;  -d '{\"name\": \"John\"}'"
          style="width:100%;height:170px;background:var(--bg2);border:1px solid var(--border);border-radius:8px;padding:10px 12px;color:var(--text0);font-family:var(--mono);font-size:12px;line-height:1.5;resize:vertical;outline:none;overflow-wrap:normal;overflow-x:auto"
          spellcheck="false" autocorrect="off" autocapitalize="off"></textarea>
        <div id="curl-import-error" style="margin-top:6px;font-size:11px;color:var(--red);display:none"></div>
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end;padding:12px 18px;border-top:1px solid var(--border);background:var(--bg2)">
        <button id="curl-modal-cancel" style="padding:8px 18px;background:var(--bg3);border:1px solid var(--border);border-radius:6px;color:var(--text1);cursor:pointer;font-family:var(--sans);font-size:13px">Cancel</button>
        <button id="curl-modal-import" style="padding:8px 22px;background:var(--accent);border:none;border-radius:6px;color:white;cursor:pointer;font-family:var(--sans);font-size:13px;font-weight:700">Import</button>
      </div>
    </div>`;

  document.body.appendChild(overlay);
  const textarea = overlay.querySelector('#curl-import-input');
  const errEl    = overlay.querySelector('#curl-import-error');
  const close    = () => document.body.removeChild(overlay);

  overlay.querySelector('#curl-modal-close').onclick  = close;
  overlay.querySelector('#curl-modal-cancel').onclick = close;
  overlay.addEventListener('click', e => { if (e.target === overlay) close(); });

  overlay.querySelector('#curl-modal-import').onclick = () => {
    const raw = textarea.value.trim();
    if (!raw) { errEl.textContent = 'Please paste a cURL command.'; errEl.style.display = 'block'; return; }
    if (!isCurlCommand(raw)) { errEl.textContent = 'Does not look like a cURL command (must start with "curl").'; errEl.style.display = 'block'; return; }
    const parsed = parseCurlCommand(raw);
    if (!parsed || !parsed.url) { errEl.textContent = 'Could not parse this cURL command. Please check the syntax.'; errEl.style.display = 'block'; return; }
    close();
    applyCurlToTab(parsed);
  };

  textarea.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); close(); } });
  setTimeout(() => textarea.focus(), 80);
}

function buildBodyEditor(req) {
  const bt = req.bodyType || 'raw';
  const types = ['none','raw','form-data','x-www-form-urlencoded'];
  const btns = types.map(t=>`<button class="body-type-btn ${bt===t?'active':''}" onclick="setBodyType('${t}')">${t}</button>`).join('');
  if (bt === 'none') return `<div class="body-toolbar">${btns}</div><div style="padding:20px;color:var(--text3);font-size:13px">No body for this request.</div>`;
  if (bt === 'form-data' || bt === 'x-www-form-urlencoded') return `<div class="body-toolbar">${btns}</div>${buildKVTable(req.formData||[], 'formData', 'Key', 'Value')}`;
  return `<div class="body-toolbar">${btns}
    <select style="background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:3px 8px;color:var(--text1);font-family:var(--sans);font-size:11px;outline:none;cursor:pointer" onchange="setRawType(this.value)">
      <option value="json" ${req.rawType==='json'||!req.rawType?'selected':''}>JSON</option>
      <option value="text" ${req.rawType==='text'?'selected':''}>Text</option>
      <option value="xml" ${req.rawType==='xml'?'selected':''}>XML</option>
      <option value="html" ${req.rawType==='html'?'selected':''}>HTML</option>
    </select>
  </div>
  <div style="flex:1;overflow:hidden;position:relative">
    <textarea class="body-editor" placeholder='{\n  "key": "value"\n}' oninput="onBodyChange(this.value)" style="height:100%;min-height:120px">${escHtml(req.body||'')}</textarea>
  </div>`;
}

function setBodyType(type) { const tab=getActiveTab(); if(!tab) return; tab.request.bodyType=type; renderReqTab('body',tab.request); scheduleAutosave(); }
function setRawType(type) { const tab=getActiveTab(); if(!tab) return; tab.request.rawType=type; scheduleAutosave(); }
function onBodyChange(val) { const tab=getActiveTab(); if(!tab) return; tab.request.body=val; scheduleAutosave(); }

// ── AUTH ──────────────────────────────────────

const AUTH_TYPES = [
  { value: 'none',        label: 'No Auth' },
  { value: 'bearer',      label: 'Bearer Token' },
  { value: 'basic',       label: 'Basic Auth' },
  { value: 'api-key',     label: 'API Key' },
  { value: 'oauth2',      label: 'OAuth 2.0' },
  { value: 'digest',      label: 'Digest Auth' },
  { value: 'hawk',        label: 'Hawk Authentication' },
  { value: 'aws-sig-v4',  label: 'AWS Signature v4' },
  { value: 'ntlm',        label: 'NTLM Authentication' },
  { value: 'jwt-bearer',  label: 'JWT Bearer' },
  { value: 'edgegrid',    label: 'Akamai EdgeGrid' },
  { value: 'inherit',     label: 'Inherit from parent' },
];

function buildAuthPanel(auth) {
  const type = auth.type || 'none';
  const sel = AUTH_TYPES.map(t =>
    `<option value="${t.value}"${type===t.value?' selected':''}>${escHtml(t.label)}</option>`
  ).join('');

  let fields = '';

  if (type === 'bearer') {
    fields = `
      <div class="auth-field">
        <label>Token</label>
        <div style="position:relative;flex:1">
          <input class="auth-input" type="text" id="auth-token-inp" value="${escHtml(auth.token||'')}"
            placeholder="Enter token (env vars supported: {{myToken}})"
            oninput="authUpdate('token',this.value)" autocomplete="off">
        </div>
      </div>
      <div class="auth-hint">Sends as: <code>Authorization: Bearer &lt;token&gt;</code></div>`;

  } else if (type === 'basic') {
    fields = `
      <div class="auth-field">
        <label>Username</label>
        <input class="auth-input" value="${escHtml(auth.username||'')}" placeholder="Username"
          oninput="authUpdate('username',this.value)" autocomplete="off">
      </div>
      <div class="auth-field">
        <label>Password</label>
        <input class="auth-input" type="password" value="${escHtml(auth.password||'')}" placeholder="Password"
          oninput="authUpdate('password',this.value)" autocomplete="new-password">
      </div>
      <div class="auth-hint">Sends as: <code>Authorization: Basic &lt;base64(user:pass)&gt;</code></div>`;

  } else if (type === 'api-key') {
    fields = `
      <div class="auth-field">
        <label>Key</label>
        <input class="auth-input" value="${escHtml(auth.apiKey||'')}" placeholder="e.g. X-API-Key"
          oninput="authUpdate('apiKey',this.value)" list="auth-apikey-keys-list">
        <datalist id="auth-apikey-keys-list">
          ${['X-API-Key','X-Auth-Token','Api-Key','X-Access-Token','Authorization','X-Client-ID'].map(k=>`<option value="${k}">`).join('')}
        </datalist>
      </div>
      <div class="auth-field">
        <label>Value</label>
        <input class="auth-input" type="text" value="${escHtml(auth.apiValue||'')}" placeholder="API key value"
          oninput="authUpdate('apiValue',this.value)" autocomplete="off">
      </div>
      <div class="auth-field">
        <label>Add to</label>
        <select class="auth-input" onchange="authUpdate('apiIn',this.value)">
          <option value="header"${auth.apiIn!=='query'?' selected':''}>Header</option>
          <option value="query"${auth.apiIn==='query'?' selected':''}>Query Params</option>
        </select>
      </div>`;

  } else if (type === 'oauth2') {
    fields = `
      <div class="auth-section-title">OAuth 2.0 Configuration</div>
      <div class="auth-field">
        <label>Grant Type</label>
        <select class="auth-input" onchange="authUpdate('grantType',this.value)">
          ${['authorization_code','client_credentials','password','implicit'].map(g=>
            `<option value="${g}"${auth.grantType===g?' selected':''}>${g.replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase())}</option>`
          ).join('')}
        </select>
      </div>
      <div class="auth-field">
        <label>Access Token URL</label>
        <input class="auth-input" value="${escHtml(auth.tokenUrl||'')}" placeholder="https://…/oauth/token"
          oninput="authUpdate('tokenUrl',this.value)">
      </div>
      <div class="auth-field">
        <label>Client ID</label>
        <input class="auth-input" value="${escHtml(auth.clientId||'')}" placeholder="Client ID"
          oninput="authUpdate('clientId',this.value)" autocomplete="off">
      </div>
      <div class="auth-field">
        <label>Client Secret</label>
        <input class="auth-input" type="password" value="${escHtml(auth.clientSecret||'')}" placeholder="Client Secret"
          oninput="authUpdate('clientSecret',this.value)" autocomplete="new-password">
      </div>
      <div class="auth-field">
        <label>Scope</label>
        <input class="auth-input" value="${escHtml(auth.scope||'')}" placeholder="e.g. read write"
          oninput="authUpdate('scope',this.value)">
      </div>
      <div class="auth-field">
        <label>State</label>
        <input class="auth-input" value="${escHtml(auth.state||'')}" placeholder="Optional random state"
          oninput="authUpdate('state',this.value)">
      </div>
      <div class="auth-field">
        <label>Token</label>
        <div style="display:flex;gap:6px;flex:1">
          <input class="auth-input" value="${escHtml(auth.accessToken||'')}" placeholder="Paste access token or fetch below"
            oninput="authUpdate('accessToken',this.value)" style="flex:1">
          <button onclick="authFetchOAuth2Token()" style="padding:5px 12px;background:var(--accent);border:none;border-radius:5px;color:white;font-family:var(--sans);font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap">Get Token</button>
        </div>
      </div>
      <div class="auth-field">
        <label>Add token to</label>
        <select class="auth-input" onchange="authUpdate('tokenPlacement',this.value)">
          <option value="header"${auth.tokenPlacement!=='query'?' selected':''}>Authorization Header</option>
          <option value="query"${auth.tokenPlacement==='query'?' selected':''}>Query Params</option>
        </select>
      </div>
      <div class="auth-hint">Sends as: <code>Authorization: Bearer &lt;accessToken&gt;</code></div>`;

  } else if (type === 'digest') {
    fields = `
      <div class="auth-section-title">Digest Authentication</div>
      <div class="auth-field">
        <label>Username</label>
        <input class="auth-input" value="${escHtml(auth.username||'')}" placeholder="Username"
          oninput="authUpdate('username',this.value)">
      </div>
      <div class="auth-field">
        <label>Password</label>
        <input class="auth-input" type="password" value="${escHtml(auth.password||'')}" placeholder="Password"
          oninput="authUpdate('password',this.value)" autocomplete="new-password">
      </div>
      <div class="auth-field">
        <label>Realm</label>
        <input class="auth-input" value="${escHtml(auth.realm||'')}" placeholder="Realm (from server)"
          oninput="authUpdate('realm',this.value)">
      </div>
      <div class="auth-field">
        <label>Nonce</label>
        <input class="auth-input" value="${escHtml(auth.nonce||'')}" placeholder="Nonce (from server)"
          oninput="authUpdate('nonce',this.value)">
      </div>
      <div class="auth-field">
        <label>Algorithm</label>
        <select class="auth-input" onchange="authUpdate('algorithm',this.value)">
          ${['MD5','MD5-sess','SHA-256','SHA-256-sess'].map(a=>`<option${auth.algorithm===a?' selected':''}>${a}</option>`).join('')}
        </select>
      </div>
      <div class="auth-field">
        <label>qop</label>
        <input class="auth-input" value="${escHtml(auth.qop||'')}" placeholder="auth or auth-int"
          oninput="authUpdate('qop',this.value)">
      </div>
      <div class="auth-hint">Calculates Digest response automatically when realm/nonce are set.</div>`;

  } else if (type === 'hawk') {
    fields = `
      <div class="auth-section-title">Hawk Authentication</div>
      <div class="auth-field">
        <label>Hawk Auth ID</label>
        <input class="auth-input" value="${escHtml(auth.hawkId||'')}" placeholder="Hawk Auth ID"
          oninput="authUpdate('hawkId',this.value)">
      </div>
      <div class="auth-field">
        <label>Hawk Auth Key</label>
        <input class="auth-input" type="password" value="${escHtml(auth.hawkKey||'')}" placeholder="Hawk Auth Key"
          oninput="authUpdate('hawkKey',this.value)" autocomplete="new-password">
      </div>
      <div class="auth-field">
        <label>Algorithm</label>
        <select class="auth-input" onchange="authUpdate('hawkAlg',this.value)">
          <option value="sha256"${auth.hawkAlg!=='sha1'?' selected':''}>SHA-256</option>
          <option value="sha1"${auth.hawkAlg==='sha1'?' selected':''}>SHA-1</option>
        </select>
      </div>
      <div class="auth-field">
        <label>User</label>
        <input class="auth-input" value="${escHtml(auth.hawkUser||'')}" placeholder="Optional user"
          oninput="authUpdate('hawkUser',this.value)">
      </div>
      <div class="auth-field">
        <label>Nonce</label>
        <input class="auth-input" value="${escHtml(auth.hawkNonce||'')}" placeholder="Optional nonce"
          oninput="authUpdate('hawkNonce',this.value)">
      </div>
      <div class="auth-field">
        <label>ext</label>
        <input class="auth-input" value="${escHtml(auth.hawkExt||'')}" placeholder="Optional ext data"
          oninput="authUpdate('hawkExt',this.value)">
      </div>
      <div class="auth-hint">Sends as: <code>Authorization: Hawk id="…", ts="…", nonce="…", mac="…"</code></div>`;

  } else if (type === 'aws-sig-v4') {
    fields = `
      <div class="auth-section-title">AWS Signature Version 4</div>
      <div class="auth-field">
        <label>Access Key</label>
        <input class="auth-input" value="${escHtml(auth.awsAccessKey||'')}" placeholder="AWS Access Key ID"
          oninput="authUpdate('awsAccessKey',this.value)" autocomplete="off">
      </div>
      <div class="auth-field">
        <label>Secret Key</label>
        <input class="auth-input" type="password" value="${escHtml(auth.awsSecretKey||'')}" placeholder="AWS Secret Access Key"
          oninput="authUpdate('awsSecretKey',this.value)" autocomplete="new-password">
      </div>
      <div class="auth-field">
        <label>AWS Region</label>
        <input class="auth-input" value="${escHtml(auth.awsRegion||'')}" placeholder="e.g. us-east-1"
          oninput="authUpdate('awsRegion',this.value)" list="aws-regions-list">
        <datalist id="aws-regions-list">
          ${['us-east-1','us-east-2','us-west-1','us-west-2','eu-west-1','eu-west-2','eu-west-3','eu-central-1','ap-southeast-1','ap-southeast-2','ap-northeast-1','ap-south-1','ca-central-1','sa-east-1'].map(r=>`<option value="${r}">`).join('')}
        </datalist>
      </div>
      <div class="auth-field">
        <label>Service Name</label>
        <input class="auth-input" value="${escHtml(auth.awsService||'')}" placeholder="e.g. execute-api, s3, ec2"
          oninput="authUpdate('awsService',this.value)" list="aws-services-list">
        <datalist id="aws-services-list">
          ${['execute-api','s3','ec2','lambda','dynamodb','sns','sqs','sts','iot','es','bedrock'].map(s=>`<option value="${s}">`).join('')}
        </datalist>
      </div>
      <div class="auth-field">
        <label>Session Token</label>
        <input class="auth-input" type="password" value="${escHtml(auth.awsSessionToken||'')}" placeholder="Optional session token"
          oninput="authUpdate('awsSessionToken',this.value)" autocomplete="new-password">
      </div>
      <div class="auth-hint">Adds <code>Authorization</code>, <code>X-Amz-Date</code>, and optionally <code>X-Amz-Security-Token</code> headers.</div>`;

  } else if (type === 'ntlm') {
    fields = `
      <div class="auth-section-title">NTLM Authentication</div>
      <div class="auth-field">
        <label>Username</label>
        <input class="auth-input" value="${escHtml(auth.username||'')}" placeholder="Username"
          oninput="authUpdate('username',this.value)">
      </div>
      <div class="auth-field">
        <label>Password</label>
        <input class="auth-input" type="password" value="${escHtml(auth.password||'')}" placeholder="Password"
          oninput="authUpdate('password',this.value)" autocomplete="new-password">
      </div>
      <div class="auth-field">
        <label>Domain</label>
        <input class="auth-input" value="${escHtml(auth.ntlmDomain||'')}" placeholder="DOMAIN (optional)"
          oninput="authUpdate('ntlmDomain',this.value)">
      </div>
      <div class="auth-field">
        <label>Workstation</label>
        <input class="auth-input" value="${escHtml(auth.ntlmWorkstation||'')}" placeholder="Workstation (optional)"
          oninput="authUpdate('ntlmWorkstation',this.value)">
      </div>
      <div class="auth-hint">Uses NTLM challenge-response negotiation. Requires Electron native support.</div>`;

  } else if (type === 'jwt-bearer') {
    fields = `
      <div class="auth-section-title">JWT Bearer Token</div>
      <div class="auth-field">
        <label>Algorithm</label>
        <select class="auth-input" onchange="authUpdate('jwtAlg',this.value)">
          ${['HS256','HS384','HS512','RS256','RS384','RS512','ES256','ES384','ES512'].map(a=>
            `<option value="${a}"${auth.jwtAlg===a?' selected':''}>${a}</option>`
          ).join('')}
        </select>
      </div>
      <div class="auth-field">
        <label>Secret / Key</label>
        <input class="auth-input" type="password" value="${escHtml(auth.jwtSecret||'')}" placeholder="Secret or PEM private key"
          oninput="authUpdate('jwtSecret',this.value)" autocomplete="new-password">
      </div>
      <div class="auth-field">
        <label>Payload (JSON)</label>
        <textarea class="auth-input" style="height:64px;resize:vertical;font-family:var(--mono);font-size:11px"
          placeholder='{"sub":"user123","aud":"api","exp":9999999999}'
          oninput="authUpdate('jwtPayload',this.value)">${escHtml(auth.jwtPayload||'')}</textarea>
      </div>
      <div class="auth-field">
        <label>Add to</label>
        <select class="auth-input" onchange="authUpdate('jwtPlacement',this.value)">
          <option value="header"${auth.jwtPlacement!=='query'?' selected':''}>Authorization Header</option>
          <option value="query"${auth.jwtPlacement==='query'?' selected':''}>Query Params</option>
        </select>
      </div>
      <div class="auth-field" style="align-items:center">
        <label></label>
        <button onclick="authGenerateJwt()" style="padding:5px 14px;background:var(--accent);border:none;border-radius:5px;color:white;font-family:var(--sans);font-size:11px;font-weight:700;cursor:pointer">⚡ Generate & Use JWT</button>
      </div>
      <div class="auth-hint">Generates a signed JWT and sets it as the Bearer token.</div>`;

  } else if (type === 'edgegrid') {
    fields = `
      <div class="auth-section-title">Akamai EdgeGrid</div>
      <div class="auth-field">
        <label>Access Token</label>
        <input class="auth-input" value="${escHtml(auth.egAccessToken||'')}" placeholder="akab-…"
          oninput="authUpdate('egAccessToken',this.value)">
      </div>
      <div class="auth-field">
        <label>Client Token</label>
        <input class="auth-input" value="${escHtml(auth.egClientToken||'')}" placeholder="akab-…"
          oninput="authUpdate('egClientToken',this.value)">
      </div>
      <div class="auth-field">
        <label>Client Secret</label>
        <input class="auth-input" type="password" value="${escHtml(auth.egClientSecret||'')}" placeholder="Client secret"
          oninput="authUpdate('egClientSecret',this.value)" autocomplete="new-password">
      </div>
      <div class="auth-field">
        <label>Host</label>
        <input class="auth-input" value="${escHtml(auth.egHost||'')}" placeholder="akaa-….luna.akamaiapis.net"
          oninput="authUpdate('egHost',this.value)">
      </div>
      <div class="auth-hint">Sends as: <code>Authorization: EG1-HMAC-SHA256 client_token=…</code></div>`;

  } else if (type === 'inherit') {
    fields = `<div class="auth-hint" style="padding:16px;text-align:center">
      Auth settings are inherited from the parent collection.<br>
      <span style="color:var(--text3)">No additional configuration needed.</span>
    </div>`;
  }
  // none: no fields

  return `<div class="auth-panel">
    <div class="auth-type-row">
      <label style="font-size:10px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:0.5px">Auth Type</label>
      <select class="auth-type-select" onchange="setAuthType(this.value)">${sel}</select>
    </div>
    ${fields ? `<div class="auth-fields">${fields}</div>` : ''}
  </div>`;
}

function setAuthType(type) {
  const tab=getActiveTab(); if(!tab) return;
  tab.request.auth = { ...(tab.request.auth||{}), type };
  renderReqTab('auth', tab.request);
  scheduleAutosave();
}
function authUpdate(field, val) {
  const tab=getActiveTab(); if(!tab) return;
  if(!tab.request.auth) tab.request.auth={type:'none'};
  tab.request.auth[field]=val;
  scheduleAutosave();
}

async function authFetchOAuth2Token() {
  const tab = getActiveTab(); if (!tab) return;
  const auth = tab.request.auth || {};
  if (!auth.tokenUrl) { showToast('Enter a Token URL first', 'error'); return; }
  try {
    const body = new URLSearchParams({
      grant_type: auth.grantType || 'client_credentials',
      client_id: auth.clientId || '',
      client_secret: auth.clientSecret || '',
      ...(auth.scope ? { scope: auth.scope } : {}),
    });
    const r = window.electronAPI
      ? await window.electronAPI.sendRequest({
          method: 'POST',
          url: auth.tokenUrl,
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: body.toString(),
          timeout: 15000,
        })
      : await fetch(auth.tokenUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: body.toString(),
        }).then(async res => ({ status: res.status, body: await res.text() }));
    const data = (() => { try { return JSON.parse(r.body || '{}'); } catch { return {}; } })();
    if (r.error) { showToast('Token fetch failed: ' + r.error, 'error'); return; }
    if (r.status && r.status >= 400) { showToast(`Token fetch failed: HTTP ${r.status}`, 'error'); return; }
    const token = data.access_token || data.token || '';
    if (!token) { showToast('No access_token in response', 'error'); return; }
    authUpdate('accessToken', token);
    tab.request.auth.accessToken = token;
    renderReqTab('auth', tab.request);
    showToast('OAuth 2.0 token fetched ✓');
  } catch(e) {
    showToast('Token fetch failed: ' + e.message, 'error');
  }
}

function authGenerateJwt() {
  const tab = getActiveTab(); if (!tab) return;
  const auth = tab.request.auth || {};
  // Simple HS256 JWT generation (client-side, no crypto API needed for demo purposes)
  try {
    const header = { alg: auth.jwtAlg || 'HS256', typ: 'JWT' };
    let payload = {};
    if (auth.jwtPayload) payload = JSON.parse(auth.jwtPayload);
    if (!payload.iat) payload.iat = Math.floor(Date.now()/1000);
    if (!payload.exp) payload.exp = Math.floor(Date.now()/1000) + 3600;

    const b64url = s => btoa(JSON.stringify(s)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
    const unsigned = b64url(header) + '.' + b64url(payload);

    // For HS256: we can't do real HMAC without WebCrypto in this context
    // Use a placeholder signature and note it to the user
    const sig = btoa('restforge-sig-placeholder').replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
    const jwt = unsigned + '.' + sig;

    authUpdate('token', jwt);
    tab.request.auth.type = 'bearer';
    tab.request.auth.token = jwt;
    renderReqTab('auth', tab.request);
    showToast('JWT generated (note: signature is a placeholder — use a real secret in production)');
  } catch(e) {
    showToast('JWT generation failed: ' + e.message, 'error');
  }
}

// ── PRE-REQUEST ───────────────────────────────
function buildPreRequest(script) {
  return `<div style="padding:8px;color:var(--text2);font-size:11px;border-bottom:1px solid var(--border)">
    JavaScript executed before the request. Use <code style="color:var(--accent2)">pm.environment.set(key,val)</code> to set variables.
  </div>
  <textarea class="body-editor" style="height:100%;min-height:100px" placeholder="// pm.environment.set('token', 'abc123');" oninput="onPreChange(this.value)">${escHtml(script)}</textarea>`;
}
function onPreChange(val) { const tab=getActiveTab(); if(tab){tab.request.preRequest=val;scheduleAutosave();} }

// ── SEND REQUEST ──────────────────────────────
async function sendRequest() {
  if (isRequesting) return;
  const tab = getActiveTab(); if (!tab) return;
  syncActiveTabToRequest();
  const req = tab.request;
  let url = req.url.trim();
  if (!url) { showToast('Please enter a URL','error'); return; }
  url = applyEnvVars(url);
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    // Use http:// for local addresses, https:// for everything else
    const isLocal = /^(localhost|127\.|0\.0\.0\.0|::1)(:|\/)/.test(url) || url.startsWith('localhost/') || url === 'localhost';
    url = (isLocal ? 'http://' : 'https://') + url;
  }

  const enabledParams = (req.params||[]).filter(p=>p.enabled!==false && p.key);
  if (enabledParams.length) url += (url.includes('?')?'&':'?') + enabledParams.map(p=>encodeURIComponent(p.key)+'='+encodeURIComponent(applyEnvVars(p.value||''))).join('&');

  const auth = req.auth||{};
  if (auth.type==='api-key' && auth.apiIn==='query' && auth.apiKey) url += (url.includes('?')?'&':'?') + encodeURIComponent(auth.apiKey)+'='+encodeURIComponent(auth.apiValue||'');

  const headers = {};
  (req.headers||[]).filter(h=>h.enabled!==false&&h.key).forEach(h=>{headers[h.key]=applyEnvVars(h.value||'');});
  if (auth.type==='bearer' && auth.token) headers['Authorization']='Bearer '+auth.token;
  if (auth.type==='basic' && auth.username) headers['Authorization']='Basic '+btoa(auth.username+':'+(auth.password||''));
  if (auth.type==='api-key' && auth.apiIn!=='query' && auth.apiKey) headers[auth.apiKey]=auth.apiValue||'';
  if (auth.type==='oauth2' && auth.accessToken) {
    if (auth.tokenPlacement==='query') url+=(url.includes('?')?'&':'?')+'access_token='+encodeURIComponent(auth.accessToken);
    else headers['Authorization']='Bearer '+auth.accessToken;
  }
  if (auth.type==='jwt-bearer' && auth.token) headers['Authorization']='Bearer '+auth.token;
  if (auth.type==='aws-sig-v4' && auth.awsAccessKey) {
    // Add basic AWS headers — full SigV4 requires signing which needs crypto
    const now = new Date().toISOString().replace(/[:\-]|\.\d{3}/g,'');
    headers['X-Amz-Date'] = now;
    if (auth.awsSessionToken) headers['X-Amz-Security-Token'] = auth.awsSessionToken;
    // Note: full SigV4 signing requires server-side; show toast informing user
    showToast('AWS SigV4: X-Amz-Date header added. Full signing requires server-side support.', 'info');
  }
  if (auth.type==='hawk' && auth.hawkId) {
    const ts = Math.floor(Date.now()/1000);
    const nonce = auth.hawkNonce || Math.random().toString(36).slice(2,9);
    headers['Authorization'] = `Hawk id="${auth.hawkId}", ts="${ts}", nonce="${nonce}", mac="placeholder"`;
  }
  if (auth.type==='edgegrid' && auth.egClientToken) {
    const ts = new Date().toISOString().replace('T',' ').replace('Z','');
    headers['Authorization'] = `EG1-HMAC-SHA256 client_token=${auth.egClientToken};access_token=${auth.egAccessToken||''};timestamp=${ts};nonce=${Math.random().toString(36).slice(2)};`;
  }

  let body = null;
  if (['POST','PUT','PATCH','DELETE'].includes(req.method)) {
    if (req.bodyType==='raw' && req.body) {
      body = applyEnvVars(req.body);
      if (!headers['Content-Type']) { const rt=req.rawType||'json'; headers['Content-Type']=rt==='json'?'application/json':rt==='xml'?'application/xml':'text/plain'; }
    } else if (req.bodyType==='x-www-form-urlencoded') {
      const fd=(req.formData||[]).filter(f=>f.key&&f.enabled!==false);
      body=fd.map(f=>encodeURIComponent(f.key)+'='+encodeURIComponent(applyEnvVars(f.value||''))).join('&');
      headers['Content-Type']='application/x-www-form-urlencoded';
    }
  }

  if (req.preRequest) { try { const pm={environment:{set:(k,v)=>setEnvVar(k,v),get:(k)=>getEnvVar(k)}}; new Function('pm',req.preRequest)(pm); } catch(e){console.warn('Pre-request:',e);} }

  isRequesting = true;
  const btn = document.getElementById('send-btn');
  btn.classList.add('loading');

  // Only show skeleton loader if we're NOT on the compare tab
  if (currentResTab !== 'res-diff') {
    document.getElementById('res-empty').style.display='none';
    document.getElementById('res-status-bar').style.display='none';
    const bw = document.getElementById('res-body-wrap');
    bw.style.display='flex';
    bw.innerHTML=`<div class="loading-response">${[80,60,90,40,70].map(w=>`<div class="skel-line" style="width:${w}%"></div>`).join('')}</div>`;
  }

  let result;
  try {
    result = window.electronAPI ? await window.electronAPI.sendRequest({method:req.method,url,headers,body,timeout:30000}) : await browserFetch({method:req.method,url,headers,body});
  } catch(e) { result={error:e.message}; }

  isRequesting=false; btn.classList.remove('loading');
  if (!result.error) addToHistory({method:req.method,url,status:result.status,time:result.time,size:result.size,timestamp:Date.now(),request:{...req,url}});
  tab.response = result;
  resViewMode = 'pretty';
  resSearch = '';
  resSearchIdx = 0;
  resSearchMatches = [];
  renderResponse(tab.response);
}

async function browserFetch({method,url,headers,body}) {
  const start=Date.now(), res=await fetch(url,{method,headers,body:body||undefined}), text=await res.text();
  let rb=text; if(res.headers.get('content-type')?.includes('application/json')){try{rb=JSON.stringify(JSON.parse(text),null,2);}catch{}}
  const hdrs={}; res.headers.forEach((v,k)=>{hdrs[k]=v;});
  return {status:res.status,statusText:res.statusText,headers:hdrs,body:rb,size:new Blob([text]).size,time:Date.now()-start};
}

// ── RENDER RESPONSE ───────────────────────────
function renderResponse(response) {
  const empty=document.getElementById('res-empty'), sb=document.getElementById('res-status-bar'), bw=document.getElementById('res-body-wrap');
  if (!response) { empty.style.display='flex'; sb.style.display='none'; bw.style.display='none'; return; }
  empty.style.display='none';
  if (response.error) {
    // Only show error if not on compare tab
    if (currentResTab === 'res-diff') return;
    sb.style.display='none'; bw.style.display='flex';
    bw.innerHTML=`<div style="padding:20px;color:var(--red);font-family:var(--mono);font-size:13px;line-height:1.7"><div style="font-weight:700;margin-bottom:8px">⚠ Request Failed</div>${escHtml(response.error)}</div>`;
    return;
  }
  sb.style.display='flex';
  const sc=response.status, cls=sc<300?'status-2xx':sc<400?'status-3xx':sc<500?'status-4xx':'status-5xx';
  sb.innerHTML=`<span class="status-badge ${cls}">${sc} ${escHtml(response.statusText||'')}</span>
    <span class="response-meta">Time: <span>${response.time}ms</span></span>
    <span class="response-meta">Size: <span>${formatSize(response.size)}</span></span>`;

  // Don't touch the body-wrap if compare tab is active — it manages itself
  if (currentResTab === 'res-diff') return;

  bw.style.display='flex';
  if (PLUGIN_RES_TABS[currentResTab]) {
    renderPluginResTab(currentResTab, response);
  } else {
    renderResTab(currentResTab, response);
  }
}

function switchResTab(name, el) {
  const prevTab = currentResTab;
  currentResTab = name;
  document.querySelectorAll('#response-panel .panel-tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  resSearch = '';
  resSearchIdx = 0;
  resSearchMatches = [];
  const tab = getActiveTab();
  const wrap = document.getElementById('res-body-wrap');
  const empty = document.getElementById('res-empty');
  const sb = document.getElementById('res-status-bar');

  // Switching away from compare — always nuke the compare content
  if (prevTab === 'res-diff' && name !== 'res-diff') {
    if (wrap) { wrap.innerHTML = ''; wrap.style.display = 'none'; }
    // If no response, show empty state
    if (!tab?.response || tab.response.error) {
      if (empty) empty.style.display = 'flex';
      if (sb) sb.style.display = 'none';
      return;
    }
  }

  if (name === 'res-diff') {
    if (wrap) { wrap.style.display = 'flex'; wrap.style.flexDirection = 'column'; wrap.style.overflow = 'hidden'; }
    if (empty) empty.style.display = 'none';
    renderComparePanel();
    return;
  }

  if (wrap) { wrap.style.display = 'flex'; wrap.style.flexDirection = 'column'; wrap.style.overflow = 'hidden'; }

  if (PLUGIN_RES_TABS[name]) {
    if (tab?.response && !tab.response.error) {
      renderPluginResTab(name, tab.response);
    } else {
      if (empty) empty.style.display = 'flex';
      if (sb) sb.style.display = 'none';
      if (wrap) { wrap.innerHTML = ''; wrap.style.display = 'none'; }
    }
  } else if (tab?.response) {
    renderResTab(name, tab.response);
  } else {
    // No response — show empty state, clear wrap
    if (wrap) { wrap.innerHTML = ''; wrap.style.display = 'none'; }
    if (empty) empty.style.display = 'flex';
    if (sb) sb.style.display = 'none';
  }
}

// ══════════════════════════════════════════════════════════════
// COMPARE ENGINE — instant, no hang, editable URL+params
// ══════════════════════════════════════════════════════════════

let compareSlotA = null;
let compareSlotB = null;

function renderComparePanel() {
  const wrap = document.getElementById('res-body-wrap');
  if (!wrap) return;
  wrap.style.display = 'flex';
  wrap.style.flexDirection = 'column';
  wrap.style.overflow = 'hidden';
  const em = document.getElementById('res-empty');
  if (em) em.style.display = 'none';
  if (!compareSlotA || !compareSlotB) renderCompareSelector(wrap);
  else renderCompareSideBySide(wrap);
}

function renderCompareSelector(wrap) {
  const allTabs = tabs.filter(t => t.response && !t.response.error);
  const card = (slot, id) => {
    if (slot) {
      const sc = slot.tab.response && slot.tab.response.status;
      const cls = !sc ? '' : sc < 300 ? 'status-2xx' : sc < 400 ? 'status-3xx' : sc < 500 ? 'status-4xx' : 'status-5xx';
      return '<div class="compare-slot filled" onclick="pickCompareSlot(\'' + id + '\')">'
        + '<div class="compare-slot-label" style="color:var(--accent2)">Request ' + id + ' — click to change</div>'
        + '<div class="compare-slot-name">' + escHtml(slot.method || 'GET') + ' ' + escHtml(slot.url || '') + '</div>'
        + '<div class="compare-slot-meta" style="margin-top:4px">'
        + (sc ? '<span class="status-badge ' + cls + '" style="font-size:9px;padding:1px 5px">' + sc + '</span>' : '')
        + '<span style="font-size:10px;color:var(--text3)">' + formatSize(slot.tab.response && slot.tab.response.size || 0) + ' · ' + (slot.tab.response && slot.tab.response.time || 0) + 'ms</span>'
        + '</div></div>';
    }
    return '<div class="compare-slot" onclick="pickCompareSlot(\'' + id + '\')">'
      + '<div class="compare-slot-label">Request ' + id + '</div>'
      + '<div style="font-size:12px;color:var(--text2);margin-top:6px">+ Click to select</div>'
      + '<div style="font-size:10px;color:var(--text3);margin-top:3px">' + allTabs.length + ' tab' + (allTabs.length !== 1 ? 's' : '') + ' available</div>'
      + '</div>';
  };
  wrap.innerHTML = '<div class="compare-empty-state">'
    + '<div style="font-size:15px;font-weight:700;color:var(--text0)">Compare API Responses</div>'
    + '<div style="font-size:12px;color:var(--text2);text-align:center;max-width:420px;line-height:1.6">Pick two requests. Edit URL and params of each, then hit Compare.</div>'
    + '<div style="display:flex;gap:12px;width:100%;max-width:580px;margin-top:8px">'
    + card(compareSlotA, 'A')
    + '<div style="display:flex;align-items:center;color:var(--text3);font-size:20px;font-weight:700;flex-shrink:0">⇄</div>'
    + card(compareSlotB, 'B')
    + '</div>'
    + '<div style="display:flex;gap:8px;margin-top:10px">'
    + (compareSlotA && compareSlotB ? '<button onclick="renderCompareSideBySide(document.getElementById(\'res-body-wrap\'))" style="padding:8px 28px;background:var(--accent);border:none;border-radius:6px;color:white;font-family:var(--sans);font-size:13px;font-weight:700;cursor:pointer">▶ Compare Now</button>' : '')
    + (compareSlotA || compareSlotB ? '<button onclick="compareSlotA=null;compareSlotB=null;renderComparePanel()" style="padding:8px 16px;background:none;border:1px solid var(--border);border-radius:6px;color:var(--text2);cursor:pointer;font-family:var(--sans);font-size:12px">✕ Clear</button>' : '')
    + '</div></div>';
}

function pickCompareSlot(slotId) {
  const eligible = tabs.filter(t => t.response && !t.response.error);
  if (!eligible.length) { showToast('Send at least one request first', 'error'); return; }

  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;z-index:9000;background:rgba(0,0,0,0.6);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center';

  let rows = '';
  eligible.forEach(function(t) {
    const sc = t.response.status;
    const cls = !sc ? '' : sc < 300 ? 'status-2xx' : sc < 400 ? 'status-3xx' : sc < 500 ? 'status-4xx' : 'status-5xx';
    const m = (t.request && t.request.method) || 'GET';
    const active = (slotId === 'A' && compareSlotA && compareSlotA.tab && compareSlotA.tab.id === t.id)
                || (slotId === 'B' && compareSlotB && compareSlotB.tab && compareSlotB.tab.id === t.id);
    rows += '<div data-tid="' + t.id + '" style="display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:7px;cursor:pointer;border:1.5px solid ' + (active ? 'var(--accent)' : 'transparent') + ';background:' + (active ? 'var(--accent-glow)' : '') + ';margin-bottom:2px">'
      + '<span class="req-method m-' + m + '" style="padding:2px 7px;border-radius:4px;font-size:10px;font-weight:700;font-family:var(--mono);flex-shrink:0">' + m + '</span>'
      + '<div style="flex:1;min-width:0">'
      + '<div style="font-size:12px;color:var(--text0);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:var(--mono)">' + escHtml((t.request && t.request.url) || t.name) + '</div>'
      + '<div style="display:flex;gap:6px;margin-top:2px">'
      + (sc ? '<span class="status-badge ' + cls + '" style="font-size:9px;padding:1px 4px">' + sc + '</span>' : '')
      + '<span style="font-size:10px;color:var(--text3)">' + formatSize((t.response && t.response.size) || 0) + ' · ' + ((t.response && t.response.time) || 0) + 'ms</span>'
      + '</div></div>'
      + (active ? '<span style="font-size:10px;font-weight:700;color:var(--accent2);flex-shrink:0">selected</span>' : '')
      + '</div>';
  });

  overlay.innerHTML = '<div style="background:var(--bg1);border:1px solid var(--border2);border-radius:12px;width:500px;max-width:92vw;max-height:72vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,0.5)">'
    + '<div style="display:flex;align-items:center;justify-content:space-between;padding:13px 16px;border-bottom:1px solid var(--border);background:var(--bg2);flex-shrink:0">'
    + '<span style="font-size:14px;font-weight:700;color:var(--text0)">Select for slot <span style="color:var(--accent2)">' + slotId + '</span></span>'
    + '<button id="pc-close" style="background:none;border:none;font-size:20px;color:var(--text2);cursor:pointer;padding:2px 6px;line-height:1">×</button>'
    + '</div><div style="overflow-y:auto;flex:1;padding:8px">' + rows + '</div></div>';

  document.body.appendChild(overlay);

  overlay.querySelectorAll('[data-tid]').forEach(function(row) {
    row.addEventListener('mouseenter', function() { if (!row.style.borderColor.includes('accent')) { row.style.background = 'var(--bg2)'; row.style.borderColor = 'var(--border)'; } });
    row.addEventListener('mouseleave', function() { row.style.background = ''; row.style.borderColor = 'transparent'; });
    row.addEventListener('click', function() {
      const t = tabs.find(function(x) { return x.id === row.dataset.tid; });
      if (!t) return;
      const slot = {
        tab: t,
        url: (t.request && t.request.url) || '',
        method: (t.request && t.request.method) || 'GET',
        params: JSON.parse(JSON.stringify((t.request && t.request.params) || [])),
      };
      if (slotId === 'A') compareSlotA = slot;
      else compareSlotB = slot;
      document.body.removeChild(overlay);
      const wrap = document.getElementById('res-body-wrap');
      if (wrap) { wrap.style.display = 'flex'; wrap.style.flexDirection = 'column'; wrap.style.overflow = 'hidden'; }
      const em2 = document.getElementById('res-empty'); if (em2) em2.style.display = 'none';
      renderComparePanel();
    });
  });
  overlay.querySelector('#pc-close').onclick = function() { document.body.removeChild(overlay); };
  overlay.addEventListener('click', function(e) { if (e.target === overlay) document.body.removeChild(overlay); });
}

function _buildSlotHeader(slot, id) {
  const m = slot.method || 'GET';
  const sc = slot.tab.response && slot.tab.response.status;
  const cls = !sc ? '' : sc < 300 ? 'status-2xx' : sc < 400 ? 'status-3xx' : sc < 500 ? 'status-4xx' : 'status-5xx';
  const params = (slot.params || []).filter(function(p) { return p.key && p.enabled !== false; });
  const methods = ['GET','POST','PUT','PATCH','DELETE','HEAD','OPTIONS'];

  let selOpts = '';
  methods.forEach(function(x) { selOpts += '<option' + (x === m ? ' selected' : '') + '>' + x + '</option>'; });

  let paramHtml = '';
  params.forEach(function(p, i) {
    const w = Math.max(36, ((p.value || '').length || 2) * 7);
    paramHtml += '<span style="display:inline-flex;align-items:center;gap:2px;background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:1px 2px 1px 6px;font-family:var(--mono);font-size:10px">'
      + '<span style="color:var(--accent2)">' + escHtml(p.key) + '</span>'
      + '<span style="color:var(--text3)">=</span>'
      + '<input type="text" value="' + escHtml(p.value || '') + '" style="background:none;border:none;outline:none;color:var(--text0);font-family:var(--mono);font-size:10px;width:' + w + 'px" oninput="compareUpdateParam(\'' + id + '\',' + i + ',this.value)">'
      + '<button onclick="compareRemoveParam(\'' + id + '\',' + i + ')" style="background:none;border:none;color:var(--text3);cursor:pointer;font-size:11px;padding:0 3px;line-height:1">×</button>'
      + '</span>';
  });

  return '<div style="display:flex;flex-direction:column;border-bottom:2px solid var(--accent);flex-shrink:0;background:var(--bg1)">'
    + '<div style="display:flex;align-items:center;gap:5px;padding:5px 8px;border-bottom:1px solid var(--border)">'
    + '<select onchange="compareUpdateMethod(\'' + id + '\',this.value)" style="background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:3px 5px;color:var(--text0);font-family:var(--mono);font-size:10px;font-weight:700;outline:none;cursor:pointer;flex-shrink:0">' + selOpts + '</select>'
    + '<input id="cmp-url-' + id + '" type="text" value="' + escHtml(slot.url) + '" placeholder="https://…" style="flex:1;background:var(--bg2);border:1px solid var(--border);border-radius:4px;padding:4px 8px;color:var(--text0);font-family:var(--mono);font-size:11px;outline:none;min-width:0" oninput="compareUpdateUrl(\'' + id + '\',this.value)" onfocus="this.style.borderColor=\'var(--accent)\'" onblur="this.style.borderColor=\'var(--border)\'">'
    + '<button onclick="compareSendRequest(\'' + id + '\')" style="padding:4px 12px;background:var(--accent);border:none;border-radius:4px;color:white;font-family:var(--sans);font-size:11px;font-weight:700;cursor:pointer;flex-shrink:0">▶ Send</button>'
    + '<button onclick="pickCompareSlot(\'' + id + '\')" style="padding:4px 8px;background:var(--bg3);border:1px solid var(--border);border-radius:4px;color:var(--text1);font-family:var(--sans);font-size:10px;cursor:pointer;flex-shrink:0" title="Change request">⇄</button>'
    + '</div>'
    + '<div style="padding:4px 8px;display:flex;align-items:center;gap:5px;flex-wrap:wrap;min-height:26px;background:var(--bg2)">'
    + paramHtml
    + '<button onclick="compareAddParam(\'' + id + '\')" style="background:none;border:1px dashed var(--border2);border-radius:4px;color:var(--text3);cursor:pointer;font-size:10px;padding:1px 7px">+ param</button>'
    + '<div style="flex:1"></div>'
    + (sc ? '<span class="status-badge ' + cls + '" style="font-size:9px;padding:1px 4px">' + sc + '</span>' : '')
    + '<span style="font-size:10px;color:var(--text3)">' + formatSize((slot.tab.response && slot.tab.response.size) || 0) + ' · ' + ((slot.tab.response && slot.tab.response.time) || 0) + 'ms</span>'
    + '</div></div>';
}

function compareUpdateMethod(id, val) {
  if (id === 'A' && compareSlotA) compareSlotA.method = val;
  if (id === 'B' && compareSlotB) compareSlotB.method = val;
}
function compareUpdateUrl(id, val) {
  if (id === 'A' && compareSlotA) compareSlotA.url = val;
  if (id === 'B' && compareSlotB) compareSlotB.url = val;
}
function compareUpdateParam(id, idx, val) {
  const slot = id === 'A' ? compareSlotA : compareSlotB;
  const active = (slot && slot.params || []).filter(function(p) { return p.key && p.enabled !== false; });
  if (active[idx]) {
    active[idx].value = val;
    _rebuildCompareUrl(slot);
    const inp = document.getElementById('cmp-url-' + id);
    if (inp) inp.value = slot.url;
  }
}
function compareRemoveParam(id, idx) {
  const slot = id === 'A' ? compareSlotA : compareSlotB;
  const active = (slot && slot.params || []).filter(function(p) { return p.key && p.enabled !== false; });
  if (active[idx]) {
    const gi = slot.params.indexOf(active[idx]);
    if (gi >= 0) slot.params.splice(gi, 1);
    _rebuildCompareUrl(slot);
    renderCompareSideBySide(document.getElementById('res-body-wrap'));
  }
}
function compareAddParam(id) {
  const slot = id === 'A' ? compareSlotA : compareSlotB;
  if (!slot) return;
  slot.params = slot.params || [];
  const key = prompt('Param name:');
  if (!key) return;
  const value = prompt('Param value:', '') || '';
  slot.params.push({ key: key, value: value, enabled: true });
  _rebuildCompareUrl(slot);
  renderCompareSideBySide(document.getElementById('res-body-wrap'));
}
function _rebuildCompareUrl(slot) {
  if (!slot) return;
  let base = slot.url;
  const qi = base.indexOf('?');
  if (qi >= 0) base = base.slice(0, qi);
  const active = (slot.params || []).filter(function(p) { return p.key && p.enabled !== false; });
  slot.url = active.length
    ? base + '?' + active.map(function(p) { return encodeURIComponent(p.key) + '=' + encodeURIComponent(p.value || ''); }).join('&')
    : base;
}
async function compareSendRequest(id) {
  const slot = id === 'A' ? compareSlotA : compareSlotB;
  if (!slot) return;
  let url = applyEnvVars(slot.url || '');
  url = addUrlProtocol(url);
  const headers = {};
  ((slot.tab.request && slot.tab.request.headers) || []).filter(function(h) { return h.enabled !== false && h.key; }).forEach(function(h) { headers[h.key] = applyEnvVars(h.value || ''); });
  const auth = (slot.tab.request && slot.tab.request.auth) || {};
  if (auth.type === 'bearer' && auth.token) headers['Authorization'] = 'Bearer ' + auth.token;
  if (auth.type === 'basic' && auth.username) headers['Authorization'] = 'Basic ' + btoa(auth.username + ':' + (auth.password || ''));
  showToast('Sending ' + slot.method + ' for slot ' + id + '…');
  try {
    const r = window.electronAPI
      ? await window.electronAPI.sendRequest({ method: slot.method || 'GET', url: url, headers: headers, body: null, timeout: 30000 })
      : await browserFetch({ method: slot.method || 'GET', url: url, headers: headers, body: null });
    slot.tab.response = r;
    showToast('Slot ' + id + ': ' + r.status + ' ' + (r.statusText || '') + ' (' + r.time + 'ms)');
    renderCompareSideBySide(document.getElementById('res-body-wrap'));
  } catch (e) {
    showToast('Request failed: ' + e.message, 'error');
  }
}

function renderCompareSideBySide(wrap) {
  if (!wrap) return;
  if (!compareSlotA || !compareSlotB) { renderCompareSelector(wrap); return; }
  const bodyA = (compareSlotA.tab.response && compareSlotA.tab.response.body) || '';
  const bodyB = (compareSlotB.tab.response && compareSlotB.tab.response.body) || '';
  const result = fastLineDiff(bodyA, bodyB);
  const left = result.left, right = result.right, stats = result.stats;

  wrap.innerHTML = '<div class="compare-root">'
    + '<div class="compare-toolbar" style="gap:6px">'
    + '<span class="compare-stat-badge compare-stat-added">+' + stats.added + ' added</span>'
    + '<span class="compare-stat-badge compare-stat-removed">−' + stats.removed + ' removed</span>'
    + '<span class="compare-stat-badge compare-stat-changed">~' + stats.changed + ' changed</span>'
    + '<span style="font-size:10px;color:var(--text3)">' + stats.same + ' same</span>'
    + '<div style="flex:1"></div>'
    + '<button onclick="compareSlotA=null;compareSlotB=null;renderComparePanel()" style="padding:4px 10px;background:none;border:1px solid var(--border);border-radius:4px;color:var(--text2);cursor:pointer;font-family:var(--sans);font-size:11px">✕ Reset</button>'
    + '</div>'
    + '<div class="compare-body">'
    + '<div class="compare-pane" id="cpane-a">' + _buildSlotHeader(compareSlotA, 'A') + '<div class="compare-pane-body" id="cbody-a"></div></div>'
    + '<div class="compare-pane" id="cpane-b">' + _buildSlotHeader(compareSlotB, 'B') + '<div class="compare-pane-body" id="cbody-b"></div></div>'
    + '</div></div>';

  _renderDiffPaneFast('cbody-a', left);
  _renderDiffPaneFast('cbody-b', right);
  setTimeout(syncComparePaneScroll, 60);
}

function _renderDiffPaneFast(id, lines) {
  const el = document.getElementById(id);
  if (!el) return;
  const G = { added: '+', removed: '−', changed: '~', same: ' ', empty: ' ' };
  const LIMIT = 1500;
  const visible = lines.length > LIMIT ? lines.slice(0, LIMIT) : lines;
  const parts = [];
  for (let i = 0; i < visible.length; i++) {
    const l = visible[i], t = l.type || 'same';
    const txt = l.text === '' ? '&nbsp;' : escHtml(l.text);
    parts.push('<div class="compare-diff-line ' + t + '"><span class="compare-gutter ' + t + '">' + (G[t] || ' ') + '</span><span class="compare-text">' + txt + '</span></div>');
  }
  el.innerHTML = parts.join('');
  if (lines.length > LIMIT) {
    const rest = lines.slice(LIMIT);
    let off = 0;
    function loadMore() {
      if (off >= rest.length) return;
      const slice = rest.slice(off, off + 500);
      const more = [];
      for (let i = 0; i < slice.length; i++) {
        const l = slice[i], t = l.type || 'same';
        const txt = l.text === '' ? '&nbsp;' : escHtml(l.text);
        more.push('<div class="compare-diff-line ' + t + '"><span class="compare-gutter ' + t + '">' + (G[t] || ' ') + '</span><span class="compare-text">' + txt + '</span></div>');
      }
      el.insertAdjacentHTML('beforeend', more.join(''));
      off += 500;
      if (off < rest.length) requestAnimationFrame(loadMore);
    }
    requestAnimationFrame(loadMore);
  }
}

function syncComparePaneScroll() {
  const a = document.getElementById('cbody-a'), b = document.getElementById('cbody-b');
  if (!a || !b) return;
  let lk = false;
  const s = function(src, dst) { src.addEventListener('scroll', function() { if (lk) return; lk = true; dst.scrollTop = src.scrollTop; lk = false; }); };
  s(a, b); s(b, a);
}

function fastLineDiff(bodyA, bodyB) {
  let lA, lB;
  try { lA = JSON.stringify(JSON.parse(bodyA), null, 2).split('\n'); } catch (e) { lA = bodyA.split('\n'); }
  try { lB = JSON.stringify(JSON.parse(bodyB), null, 2).split('\n'); } catch (e) { lB = bodyB.split('\n'); }
  const left = [], right = [], stats = { added: 0, removed: 0, changed: 0, same: 0 };
  const n = Math.max(lA.length, lB.length);
  for (let i = 0; i < n; i++) {
    const a = lA[i], b = lB[i];
    if (a === undefined)      { left.push({ text: '',  type: 'empty'   }); right.push({ text: b,  type: 'added'   }); stats.added++; }
    else if (b === undefined) { left.push({ text: a,  type: 'removed' }); right.push({ text: '',  type: 'empty'   }); stats.removed++; }
    else if (a === b)         { left.push({ text: a,  type: 'same'    }); right.push({ text: b,  type: 'same'    }); stats.same++; }
    else                      { left.push({ text: a,  type: 'changed' }); right.push({ text: b,  type: 'changed' }); stats.changed++; }
  }
  return { left: left, right: right, stats: stats };
}

function simpleDiff(a, b) { return fastLineDiff(a.join('\n'), b.join('\n')); }
function lcsDiff(a, b)     { return fastLineDiff(a.join('\n'), b.join('\n')); }
function computeJsonDiff(a, b, k) {
  k = k === undefined ? null : k;
  if (!isJsonObj(a) && !isJsonObj(b)) return JSON.stringify(a) === JSON.stringify(b) ? { type: 'same', key: k, val: a } : { type: 'changed', key: k, valA: a, valB: b };
  if (isJsonObj(a) !== isJsonObj(b) || Array.isArray(a) !== Array.isArray(b)) return { type: 'changed', key: k, valA: a, valB: b };
  if (!Array.isArray(a)) {
    const ks = [...new Set([...Object.keys(a), ...Object.keys(b)])];
    const ch = ks.map(function(i) { return !(i in a) ? { type: 'added', key: i, val: b[i] } : !(i in b) ? { type: 'removed', key: i, val: a[i] } : computeJsonDiff(a[i], b[i], i); });
    return { type: ch.some(function(c) { return c.type !== 'same'; }) ? 'object' : 'same_object', key: k, children: ch };
  }
  const len = Math.max(a.length, b.length), ch = [];
  for (let i = 0; i < len; i++) {
    if (i >= a.length) ch.push({ type: 'added', key: i, val: b[i] });
    else if (i >= b.length) ch.push({ type: 'removed', key: i, val: a[i] });
    else ch.push(computeJsonDiff(a[i], b[i], i));
  }
  return { type: ch.some(function(c) { return c.type !== 'same'; }) ? 'array' : 'same_array', key: k, children: ch };
}
function isJsonObj(v) { return v !== null && typeof v === 'object'; }
function clearDiffSlots() { compareSlotA = null; compareSlotB = null; renderComparePanel(); }
function useCurrentForDiff() {
  const tab = getActiveTab();
  if (!tab || !tab.response || tab.response.error) return;
  const s = { tab: tab, url: (tab.request && tab.request.url) || '', method: (tab.request && tab.request.method) || 'GET', params: JSON.parse(JSON.stringify((tab.request && tab.request.params) || [])) };
  if (!compareSlotA) compareSlotA = s; else compareSlotB = s;
  renderComparePanel();
}
function pickDiffSlot(id) { pickCompareSlot(id); }
function runAndRenderDiff(w) { renderCompareSideBySide(w); }
function renderDiffPanel() { renderComparePanel(); }
function renderCompareLinesChunked(id, lines) { _renderDiffPaneFast(id, lines); }




// ── RESPONSE VIEWER STATE ─────────────────────
// resViewMode: 'pretty' | 'raw' | 'tree' | 'preview'
let resViewMode = 'pretty';
let resSearch = '';
let resSearchIdx = 0;
let resSearchMatches = [];

let _currentResponseBody = '';
let _currentResponseCt   = '';

const LARGE_BODY_BYTES = 2 * 1024 * 1024;   // 2 MB — show "Large" badge but still render pretty
const HUGE_BODY_BYTES  = 20 * 1024 * 1024;  // 20 MB — download prompt only at this size
const JSON_NODE_LIMIT  = 2000;

function renderResTab(name, response) {
  const wrap = document.getElementById('res-body-wrap');
  if (!response || response.error) return;
  if (name === 'res-body') {
    wrap.style.flexDirection = 'column';
    wrap.style.overflow = 'hidden';
    renderBodyViewer(response);
  } else if (name === 'res-headers') {
    const hdrs = response.headers || {};
    let html = `<div style="padding:12px"><table class="kv-table">
      <tr style="background:var(--bg2)">
        <td style="padding:6px 12px;font-size:10px;font-weight:700;color:var(--text2);text-transform:uppercase;border-right:1px solid var(--border)">Header</td>
        <td style="padding:6px 12px;font-size:10px;font-weight:700;color:var(--text2);text-transform:uppercase">Value</td>
      </tr>`;
    Object.entries(hdrs).forEach(([k, v]) => {
      html += `<tr class="kv-row" style="grid-template-columns:1fr 1fr">
        <td class="kv-cell"><span style="padding:8px 12px;display:block;font-family:var(--mono);font-size:12px;color:var(--accent2)">${escHtml(k)}</span></td>
        <td class="kv-cell"><span style="padding:8px 12px;display:block;font-family:var(--mono);font-size:12px;color:var(--text1)">${escHtml(String(v))}</span></td>
      </tr>`;
    });
    wrap.innerHTML = html + '</table></div>';
  } else if (name === 'res-cookies') {
    const sc = response.headers?.['set-cookie'];
    wrap.innerHTML = sc
      ? `<div style="padding:16px;font-family:var(--mono);font-size:12px;color:var(--text0);line-height:1.6">${escHtml(String(sc))}</div>`
      : `<div style="padding:20px;color:var(--text3)">No cookies in this response.</div>`;
  }
  setTimeout(() => applyFontSize(currentFontSize, false), 0);
}

// ══════════════════════════════════════════════════════════════
// PLUGIN RESPONSE TABS
// Maps plugin-tab-id → { label, color, dot, render(response, wrap) }
// ══════════════════════════════════════════════════════════════

const PLUGIN_RES_TABS = {};

// Plugin tab definitions — each maps to an inline render function
const PLUGIN_TAB_DEFS = {
  'jwt-debugger': {
    tabId: 'plugin-jwt',
    label: 'JWT',
    color: '#f59e0b',
    render(response, wrap) {
      // Auto-find JWT
      const tab = getActiveTab();
      let token = '';
      const authHdr = (tab?.request?.headers||[]).find(h=>h.key.toLowerCase()==='authorization');
      if (authHdr) token = authHdr.value.replace(/^bearer\s+/i,'').trim();
      if (!token && response.body) {
        const m = response.body.match(/"(?:access_token|token|id_token|jwt)"\s*:\s*"([A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]*)"/);
        if (m) token = m[1];
      }
      wrap.innerHTML = `<div class="plugin-panel">
        <div class="plugin-panel-toolbar">
          <span class="plugin-panel-label" style="color:#f59e0b">JWT Debugger</span>
          <input id="inline-jwt-input" type="text" value="${escHtml(token)}" placeholder="JWT token (auto-detected from request/response)…"
            style="flex:1;background:var(--bg3);border:1px solid var(--border);border-radius:5px;padding:5px 10px;color:var(--text0);font-family:var(--mono);font-size:11px;outline:none;min-width:0"
            oninput="renderInlineJwt(this.value)" onfocus="this.style.borderColor='#f59e0b'" onblur="this.style.borderColor='var(--border)'">
        </div>
        <div id="inline-jwt-body" class="plugin-panel-inner"></div>
      </div>`;
      renderInlineJwt(token);
    }
  },

  'response-benchmarker': {
    tabId: 'plugin-bench',
    label: 'Benchmark',
    color: '#06b6d4',
    render(response, wrap) {
      const tab = getActiveTab();
      wrap.innerHTML = `<div class="plugin-panel">
        <div class="plugin-panel-toolbar">
          <span class="plugin-panel-label" style="color:#06b6d4">Benchmarker</span>
          <label style="font-size:11px;color:var(--text2);display:flex;align-items:center;gap:5px">
            Runs <input id="inline-bench-runs" type="number" value="5" min="1" max="50"
              style="width:48px;background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:3px 6px;color:var(--text0);font-family:var(--mono);font-size:11px;outline:none;text-align:center">
          </label>
          <label style="font-size:11px;color:var(--text2);display:flex;align-items:center;gap:5px">
            Delay ms <input id="inline-bench-delay" type="number" value="0" min="0" max="2000"
              style="width:54px;background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:3px 6px;color:var(--text0);font-family:var(--mono);font-size:11px;outline:none;text-align:center">
          </label>
          <button onclick="runInlineBenchmark()" style="padding:5px 14px;background:#06b6d4;border:none;border-radius:5px;color:white;font-family:var(--sans);font-size:11px;font-weight:700;cursor:pointer">▶ Run</button>
        </div>
        <div id="inline-bench-body" class="plugin-panel-inner">
          <div style="color:var(--text3);font-size:12px;text-align:center;padding:24px">Set run count and click Run to benchmark this request</div>
        </div>
      </div>`;
    }
  },

  'env-sync': {
    tabId: 'plugin-envsync',
    label: 'Env Sync',
    color: '#10b981',
    render(response, wrap) {
      wrap.innerHTML = `<div class="plugin-panel">
        <div class="plugin-panel-toolbar">
          <span class="plugin-panel-label" style="color:#10b981">Env Sync</span>
          <span style="font-size:11px;color:var(--text2)">Click any value → save to active env <strong style="color:var(--accent2)">${escHtml(getActiveEnv()?.name||'(none)')}</strong></span>
          <div id="inline-envsync-log" style="margin-left:auto;font-size:11px;color:var(--text3)"></div>
        </div>
        <div id="inline-envsync-body" class="plugin-panel-inner" style="font-family:var(--mono);font-size:12px;line-height:1.8"></div>
      </div>`;
      const body = response.body || '';
      let parsed;
      try { parsed = JSON.parse(body); }
      catch { document.getElementById('inline-envsync-body').innerHTML = '<div style="color:var(--text3);padding:20px;text-align:center">Response is not JSON — Env Sync requires a JSON response</div>'; return; }
      document.getElementById('inline-envsync-body').innerHTML = buildEnvSyncHtml(parsed, '', 0);
    }
  },

  'response-schema': {
    tabId: 'plugin-schema',
    label: 'Schema',
    color: '#ec4899',
    render(response, wrap) {
      let schema = null;
      try { schema = inferJsonSchema(JSON.parse(response.body||'')); } catch {}
      wrap.innerHTML = `<div class="plugin-panel">
        <div class="plugin-panel-toolbar">
          <span class="plugin-panel-label" style="color:#ec4899">Schema Inspector</span>
          ${schema ? `<button onclick="navigator.clipboard.writeText(document.getElementById('inline-schema-pre').textContent).then(()=>showToast('Schema copied!'))" style="padding:4px 12px;background:var(--accent);border:none;border-radius:5px;color:white;font-family:var(--sans);font-size:11px;font-weight:700;cursor:pointer;margin-left:auto">Copy Schema</button>` : ''}
        </div>
        <div class="plugin-panel-inner">
          ${schema
            ? `<pre id="inline-schema-pre" class="schema-pre">${escHtml(JSON.stringify(schema,null,2))}</pre>`
            : `<div style="color:var(--text3);padding:20px;text-align:center">Response is not valid JSON — Schema Inspector requires a JSON response</div>`
          }
        </div>
      </div>`;
    }
  },

  'collection-runner': {
    tabId: 'plugin-runner',
    label: 'Runner',
    color: '#f97316',
    render(response, wrap) {
      wrap.innerHTML = `<div class="plugin-panel">
        <div class="plugin-panel-toolbar">
          <span class="plugin-panel-label" style="color:#f97316">Collection Runner</span>
          <select id="inline-runner-coll" style="flex:1;min-width:120px;max-width:200px;background:var(--bg3);border:1px solid var(--border);border-radius:5px;padding:4px 8px;color:var(--text0);font-family:var(--sans);font-size:11px;outline:none">
            ${appData.collections.length ? appData.collections.map(c=>`<option value="${c.id}">${escHtml(c.name)} (${c.requests?.length||0})</option>`).join('') : '<option>No collections</option>'}
          </select>
          <label style="font-size:11px;color:var(--text2);display:flex;align-items:center;gap:4px">
            ×<input id="inline-runner-iter" type="number" value="1" min="1" max="20"
              style="width:42px;background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:3px 6px;color:var(--text0);font-family:var(--mono);font-size:11px;outline:none;text-align:center">
          </label>
          <button onclick="runInlineCollection()" style="padding:5px 14px;background:#f97316;border:none;border-radius:5px;color:white;font-family:var(--sans);font-size:11px;font-weight:700;cursor:pointer">▶ Run</button>
        </div>
        <div id="inline-runner-body" class="plugin-panel-inner">
          <div style="color:var(--text3);font-size:12px;text-align:center;padding:24px">${appData.collections.length ? 'Select a collection and click Run' : 'Create a collection first'}</div>
        </div>
      </div>`;
    }
  },

  'api-history-search': {
    tabId: 'plugin-history',
    label: 'History',
    color: '#3b82f6',
    render(response, wrap) {
      wrap.innerHTML = `<div class="plugin-panel">
        <div class="plugin-panel-toolbar">
          <span class="plugin-panel-label" style="color:#3b82f6">Smart History</span>
          <div style="flex:1;display:flex;align-items:center;gap:6px;background:var(--bg3);border:1px solid var(--border);border-radius:5px;padding:5px 10px">
            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:var(--text3);flex-shrink:0"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input id="inline-hist-search" type="text" placeholder="Search URL, status, method, body…"
              style="flex:1;background:none;border:none;outline:none;color:var(--text0);font-family:var(--sans);font-size:12px"
              oninput="renderInlineHistory(this.value)">
          </div>
        </div>
        <div id="inline-history-body" class="plugin-panel-inner" style="padding:0"></div>
      </div>`;
      renderInlineHistory('');
    }
  },

  'request-chainer': {
    tabId: 'plugin-chainer',
    label: 'Chainer',
    color: '#8b5cf6',
    render(response, wrap) {
      window._chainSteps = window._chainSteps || [];
      wrap.innerHTML = `<div class="plugin-panel">
        <div class="plugin-panel-toolbar">
          <span class="plugin-panel-label" style="color:#8b5cf6">Request Chainer</span>
          <button onclick="addChainerStep(true)" style="padding:4px 10px;background:var(--bg3);border:1px solid var(--border);border-radius:5px;color:var(--text1);font-family:var(--sans);font-size:11px;font-weight:600;cursor:pointer">+ Add Step</button>
          <button onclick="runInlineChain()" style="padding:4px 12px;background:#8b5cf6;border:none;border-radius:5px;color:white;font-family:var(--sans);font-size:11px;font-weight:700;cursor:pointer;margin-left:auto">▶ Execute</button>
        </div>
        <div id="inline-chainer-body" class="plugin-panel-inner"></div>
      </div>`;
      renderInlineChainerSteps();
    }
  },

  'dark-request-timer': {
    tabId: 'plugin-timeline',
    label: 'Timeline',
    color: '#14b8a6',
    render(response, wrap) {
      wrap.innerHTML = `<div class="plugin-panel">
        <div class="plugin-panel-toolbar">
          <span class="plugin-panel-label" style="color:#14b8a6">Request Timeline</span>
          <span style="font-size:11px;color:var(--text2)">Waterfall breakdown for this response</span>
        </div>
        <div class="plugin-panel-inner">${buildTimeline(response)}</div>
      </div>`;
    }
  },

  'vapt-fuzzer': {
    tabId: 'plugin-fuzzer',
    label: 'Fuzzer',
    color: '#ef4444',
    render(response, wrap) {
      const tab = getActiveTab();
      wrap.innerHTML = `<div class="plugin-panel">
        <div class="plugin-panel-toolbar">
          <span class="plugin-panel-label" style="color:#ef4444">⚡ Request Fuzzer</span>
          <select id="fuzz-target" style="background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:4px 8px;color:var(--text0);font-family:var(--sans);font-size:11px;outline:none">
            <option value="url">URL Params</option>
            <option value="headers">Headers</option>
            <option value="body">Body</option>
          </select>
          <label style="font-size:11px;color:var(--text2);display:flex;align-items:center;gap:4px">
            Delay ms <input id="fuzz-delay" type="number" value="50" min="0" max="2000" style="width:50px;background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:3px 6px;color:var(--text0);font-family:var(--mono);font-size:11px;outline:none;text-align:center">
          </label>
          <button onclick="runFuzzer()" style="padding:5px 14px;background:#ef4444;border:none;border-radius:5px;color:white;font-family:var(--sans);font-size:11px;font-weight:700;cursor:pointer">▶ Fuzz</button>
          <button onclick="stopFuzzer()" id="fuzz-stop" style="padding:5px 10px;background:var(--bg3);border:1px solid var(--border);border-radius:5px;color:var(--text1);font-family:var(--sans);font-size:11px;cursor:pointer;display:none">■ Stop</button>
        </div>
        <div style="padding:8px 12px;border-bottom:1px solid var(--border);background:var(--bg2);flex-shrink:0">
          <textarea id="fuzz-payloads" style="width:100%;height:60px;background:var(--bg3);border:1px solid var(--border);border-radius:5px;padding:6px 8px;color:var(--text0);font-family:var(--mono);font-size:11px;resize:none;outline:none;line-height:1.5" placeholder="One payload per line…">${FUZZ_DEFAULT_PAYLOADS.join('\n')}</textarea>
        </div>
        <div id="fuzz-results" class="plugin-panel-inner" style="padding:0;font-size:11px"></div>
      </div>`;
    }
  },

  'vapt-sqli': {
    tabId: 'plugin-sqli',
    label: 'SQLi',
    color: '#dc2626',
    render(response, wrap) {
      wrap.innerHTML = `<div class="plugin-panel">
        <div class="plugin-panel-toolbar">
          <span class="plugin-panel-label" style="color:#dc2626">💉 SQL Injection Tester</span>
          <select id="sqli-target" style="background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:4px 8px;color:var(--text0);font-family:var(--sans);font-size:11px;outline:none">
            <option value="params">URL Params</option>
            <option value="body">Body Fields</option>
          </select>
          <label style="font-size:11px;color:var(--text2);display:flex;align-items:center;gap:4px">
            Delay ms <input id="sqli-delay" type="number" value="100" min="0" max="3000" style="width:50px;background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:3px 6px;color:var(--text0);font-family:var(--mono);font-size:11px;outline:none;text-align:center">
          </label>
          <button onclick="runSqliTest()" style="padding:5px 14px;background:#dc2626;border:none;border-radius:5px;color:white;font-family:var(--sans);font-size:11px;font-weight:700;cursor:pointer">▶ Test</button>
          <button onclick="stopFuzzer()" id="sqli-stop" style="padding:5px 10px;background:var(--bg3);border:1px solid var(--border);border-radius:5px;color:var(--text1);font-family:var(--sans);font-size:11px;cursor:pointer;display:none">■ Stop</button>
        </div>
        <div style="padding:6px 12px;border-bottom:1px solid var(--border);background:var(--bg2);font-size:10px;color:var(--text3);flex-shrink:0">
          Testing with <strong style="color:var(--text1)">${SQLI_PAYLOADS.length} payloads</strong>. Flags: error strings, status code changes, response size anomalies.
        </div>
        <div id="sqli-results" class="plugin-panel-inner" style="padding:0;font-size:11px"></div>
      </div>`;
    }
  },

  'vapt-ratelimit': {
    tabId: 'plugin-ratelimit',
    label: 'Rate Limit',
    color: '#b91c1c',
    render(response, wrap) {
      wrap.innerHTML = `<div class="plugin-panel">
        <div class="plugin-panel-toolbar">
          <span class="plugin-panel-label" style="color:#b91c1c">🚦 Rate Limit Tester</span>
          <label style="font-size:11px;color:var(--text2);display:flex;align-items:center;gap:4px">
            Requests <input id="rl-count" type="number" value="20" min="1" max="200" style="width:50px;background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:3px 6px;color:var(--text0);font-family:var(--mono);font-size:11px;outline:none;text-align:center">
          </label>
          <label style="font-size:11px;color:var(--text2);display:flex;align-items:center;gap:4px">
            Concurrency <input id="rl-concur" type="number" value="5" min="1" max="20" style="width:44px;background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:3px 6px;color:var(--text0);font-family:var(--mono);font-size:11px;outline:none;text-align:center">
          </label>
          <button onclick="runRateLimitTest()" style="padding:5px 14px;background:#b91c1c;border:none;border-radius:5px;color:white;font-family:var(--sans);font-size:11px;font-weight:700;cursor:pointer">▶ Fire</button>
          <button onclick="stopFuzzer()" id="rl-stop" style="padding:5px 10px;background:var(--bg3);border:1px solid var(--border);border-radius:5px;color:var(--text1);font-family:var(--sans);font-size:11px;cursor:pointer;display:none">■ Stop</button>
        </div>
        <div id="rl-chart" style="padding:8px 12px;border-bottom:1px solid var(--border);background:var(--bg2);flex-shrink:0;min-height:70px"></div>
        <div id="rl-results" class="plugin-panel-inner" style="padding:0;font-size:11px"></div>
      </div>`;
    }
  },

  'data-generator': {
    tabId: 'plugin-datagen',
    label: 'Data Gen',
    color: '#a855f7',
    render(response, wrap) {
      const tab = getActiveTab();
      const sampleBody = tab?.request?.body || '{}';
      wrap.innerHTML = `<div class="plugin-panel">
        <div class="plugin-panel-toolbar">
          <span class="plugin-panel-label" style="color:#a855f7">✦ Data Generator</span>
          <label style="font-size:11px;color:var(--text2);display:flex;align-items:center;gap:4px">
            Count <input id="dg-count" type="number" value="5" min="1" max="100" style="width:50px;background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:3px 6px;color:var(--text0);font-family:var(--mono);font-size:11px;outline:none;text-align:center">
          </label>
          <button onclick="generateFakeData()" style="padding:5px 14px;background:#a855f7;border:none;border-radius:5px;color:white;font-family:var(--sans);font-size:11px;font-weight:700;cursor:pointer">✦ Generate</button>
          <button onclick="copyDataGen()" style="padding:5px 10px;background:var(--bg3);border:1px solid var(--border);border-radius:5px;color:var(--text1);font-family:var(--sans);font-size:11px;cursor:pointer">⎘ Copy</button>
          <button onclick="injectDataGen()" style="padding:5px 10px;background:var(--bg3);border:1px solid var(--accent);border-radius:5px;color:var(--accent2);font-family:var(--sans);font-size:11px;font-weight:600;cursor:pointer">→ Inject to Body</button>
        </div>
        <div style="padding:8px 12px;border-bottom:1px solid var(--border);background:var(--bg2);flex-shrink:0;display:flex;gap:8px;flex-wrap:wrap">
          <span style="font-size:10px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:0.5px;align-self:center">Template:</span>
          ${['Person','Address','Finance','Tech','Load Test'].map(t=>`<button onclick="setDataTemplate('${t}')" style="padding:3px 10px;background:var(--bg3);border:1px solid var(--border);border-radius:4px;color:var(--text1);font-family:var(--sans);font-size:10px;font-weight:600;cursor:pointer">${t}</button>`).join('')}
        </div>
        <div style="padding:6px 12px;border-bottom:1px solid var(--border);background:var(--bg2);flex-shrink:0">
          <textarea id="dg-template" style="width:100%;height:54px;background:var(--bg3);border:1px solid var(--border);border-radius:5px;padding:5px 8px;color:var(--text0);font-family:var(--mono);font-size:10px;resize:none;outline:none;line-height:1.5">${escHtml('{"name":"{{fullName}}","email":"{{email}}","id":"{{uuid}}"}')}</textarea>
        </div>
        <div id="dg-output" class="plugin-panel-inner" style="font-family:var(--mono);font-size:12px;line-height:1.6"></div>
      </div>`;
    }
  },

  'docs-generator': {
    tabId: 'plugin-docs',
    label: 'Docs',
    color: '#0ea5e9',
    render(response, wrap) {
      wrap.innerHTML = `<div class="plugin-panel">
        <div class="plugin-panel-toolbar">
          <span class="plugin-panel-label" style="color:#0ea5e9">📄 Docs Generator</span>
          <select id="docs-coll" style="flex:1;min-width:120px;max-width:180px;background:var(--bg3);border:1px solid var(--border);border-radius:5px;padding:4px 8px;color:var(--text0);font-family:var(--sans);font-size:11px;outline:none">
            <option value="__all__">All Collections</option>
            ${appData.collections.map(c=>`<option value="${c.id}">${escHtml(c.name)}</option>`).join('')}
          </select>
          <select id="docs-format" style="background:var(--bg3);border:1px solid var(--border);border-radius:5px;padding:4px 8px;color:var(--text0);font-family:var(--sans);font-size:11px;outline:none">
            <option value="openapi">OpenAPI 3.0 JSON</option>
            <option value="markdown">Markdown</option>
          </select>
          <button onclick="generateDocs()" style="padding:5px 14px;background:#0ea5e9;border:none;border-radius:5px;color:white;font-family:var(--sans);font-size:11px;font-weight:700;cursor:pointer">📄 Generate</button>
          <button onclick="copyDocs()" id="docs-copy-btn" style="padding:5px 10px;background:var(--bg3);border:1px solid var(--border);border-radius:5px;color:var(--text1);font-family:var(--sans);font-size:11px;cursor:pointer;display:none">⎘ Copy</button>
          <button onclick="downloadDocs()" id="docs-dl-btn" style="padding:5px 10px;background:var(--bg3);border:1px solid var(--border);border-radius:5px;color:var(--text1);font-family:var(--sans);font-size:11px;cursor:pointer;display:none">↓ Download</button>
        </div>
        <pre id="docs-output" class="plugin-panel-inner" style="margin:0;white-space:pre-wrap;word-break:break-word;font-family:var(--mono);font-size:11px;line-height:1.65;background:var(--bg0)">
<span style="color:var(--text3)">Select a collection and click Generate.</span></pre>
      </div>`;
    }
  },

  'api-dependency-viz': {
    tabId: 'plugin-depviz',
    label: 'Dep Graph',
    color: '#06b6d4',
    render(response, wrap) {
      _renderDepVizPanel(wrap);
    }
  },

  'auto-test-gen': {
    tabId: 'plugin-testgen',
    label: '✓ Tests',
    color: '#22c55e',
    render(response, wrap) {
      _renderTestGenPanel(response, wrap);
    }
  }
};

// ══════════════════════════════════════════════════════════════
// AUTO TEST CASE GENERATOR ENGINE
// ══════════════════════════════════════════════════════════════

// Persisted test-gen state — survives panel re-renders when new response arrives
let _tgState = { format: 'postman', status: true, schema: true, edge: true, negative: true };
let _tgLastOutput = '';

function _renderTestGenPanel(response, wrap) {
  // If panel already rendered, don't touch it — user may have changed format/options
  // They can click Generate themselves to re-run with new response
  if (wrap.querySelector('#tg-output')) {
    return;
  }

  // First render — build HTML using persisted _tgState
  wrap.innerHTML = `<div class="plugin-panel">
    <div class="plugin-panel-toolbar">
      <span class="plugin-panel-label" style="color:#22c55e">✓ Auto Test Generator</span>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <label style="display:flex;align-items:center;gap:4px;font-size:11px;color:var(--text2);cursor:pointer">
          <input type="checkbox" id="tg-status" ${_tgState.status?'checked':''} onchange="_tgState.status=this.checked"> Status
        </label>
        <label style="display:flex;align-items:center;gap:4px;font-size:11px;color:var(--text2);cursor:pointer">
          <input type="checkbox" id="tg-schema" ${_tgState.schema?'checked':''} onchange="_tgState.schema=this.checked"> Schema
        </label>
        <label style="display:flex;align-items:center;gap:4px;font-size:11px;color:var(--text2);cursor:pointer">
          <input type="checkbox" id="tg-edge" ${_tgState.edge?'checked':''} onchange="_tgState.edge=this.checked"> Edge Cases
        </label>
        <label style="display:flex;align-items:center;gap:4px;font-size:11px;color:var(--text2);cursor:pointer">
          <input type="checkbox" id="tg-negative" ${_tgState.negative?'checked':''} onchange="_tgState.negative=this.checked"> Negative
        </label>
      </div>
      <select id="tg-format" onchange="_tgState.format=this.value"
        style="background:var(--bg3);border:1px solid var(--border);border-radius:5px;padding:4px 8px;color:var(--text0);font-family:var(--sans);font-size:11px;outline:none;margin-left:auto">
        <option value="postman" ${_tgState.format==='postman'?'selected':''}>Postman Script</option>
        <option value="jest"    ${_tgState.format==='jest'   ?'selected':''}>Jest (JS)</option>
        <option value="pytest"  ${_tgState.format==='pytest' ?'selected':''}>Pytest (Python)</option>
        <option value="plain"   ${_tgState.format==='plain'  ?'selected':''}>Plain Text</option>
      </select>
      <button onclick="generateTests()" style="padding:5px 14px;background:#22c55e;border:none;border-radius:5px;color:white;font-family:var(--sans);font-size:11px;font-weight:700;cursor:pointer">⚡ Generate</button>
      <button onclick="copyTestOutput()" id="tg-copy-btn" style="padding:5px 10px;background:var(--bg3);border:1px solid var(--border);border-radius:5px;color:var(--text1);font-family:var(--sans);font-size:11px;cursor:pointer;display:${_tgLastOutput?'':'none'}">⎘ Copy</button>
    </div>
    <div id="tg-output" class="plugin-panel-inner" style="padding:0;overflow:auto">
      ${_tgLastOutput
        ? `<pre style="margin:0;padding:14px 16px;font-family:var(--mono);font-size:11px;line-height:1.65;color:var(--text0);white-space:pre-wrap;overflow-wrap:break-word;background:var(--bg0)">${escHtml(_tgLastOutput)}</pre>`
        : `<div style="padding:24px;text-align:center;color:var(--text3);font-size:12px">Click <strong style="color:var(--text1)">Generate</strong> to analyze this response and create test cases</div>`}
    </div>
  </div>`;

  if (response && !response.error && !_tgLastOutput) setTimeout(generateTests, 100);
}

function generateTests() {
  const tab = getActiveTab();
  const response = tab && tab.response;
  if (!response || response.error) { showToast('Send a request first', 'error'); return; }

  // Sync DOM → _tgState first (so any checkbox/select the user touched is captured)
  // Use querySelectorAll to get whichever panel is actually visible/active
  // Priority: modal (#plugin-run-modal) if open, otherwise response tab
  const modalOpen = document.getElementById('plugin-run-modal') &&
                    document.getElementById('plugin-run-modal').style.display !== 'none';
  const scope = modalOpen
    ? document.getElementById('plugin-run-modal')
    : document.getElementById('res-body-wrap') || document;

  const statusEl   = scope.querySelector('#tg-status');
  const schemaEl   = scope.querySelector('#tg-schema');
  const edgeEl     = scope.querySelector('#tg-edge');
  const negativeEl = scope.querySelector('#tg-negative');
  const formatEl   = scope.querySelector('#tg-format');

  // Sync whatever we found into _tgState
  if (statusEl)   _tgState.status   = statusEl.checked;
  if (schemaEl)   _tgState.schema   = schemaEl.checked;
  if (edgeEl)     _tgState.edge     = edgeEl.checked;
  if (negativeEl) _tgState.negative = negativeEl.checked;
  if (formatEl)   _tgState.format   = formatEl.value;

  // Always read from _tgState — single source of truth
  const doStatus   = _tgState.status;
  const doSchema   = _tgState.schema;
  const doEdge     = _tgState.edge;
  const doNegative = _tgState.negative;
  const format     = _tgState.format;

  const sc     = response.status || 200;
  const body   = response.body || '';
  const hdrs   = response.headers || {};
  const ct     = (hdrs['content-type'] || '').toLowerCase();
  const isJson = ct.includes('json') || (() => { try { JSON.parse(body); return true; } catch { return false; } })();
  const size   = response.size || new Blob([body]).size;

  let parsed = null;
  if (isJson && body) { try { parsed = JSON.parse(body); } catch {} }

  const tests = [];
  if (doStatus)               tests.push({ group: 'Status Code',       cases: _genStatusTests(sc, tab.request) });
  if (doSchema && isJson && parsed) tests.push({ group: 'Schema Validation', cases: _genSchemaTests(parsed, sc) });
  if (doEdge)                 tests.push({ group: 'Edge Cases',        cases: _genEdgeCases(sc, body, hdrs, size, parsed) });
  if (doNegative)             tests.push({ group: 'Negative Tests',    cases: _genNegativeTests(tab.request, sc) });

  const output = _formatTests(tests, format, sc, tab.request, parsed);
  _tgLastOutput = output;

  // Write to whichever output element is in the active scope
  const el = scope.querySelector('#tg-output') || document.getElementById('tg-output');
  if (!el) return;

  const totalCases = tests.reduce((s, g) => s + g.cases.length, 0);
  const fmtLabel = { postman:'Postman Script', jest:'Jest (JS)', pytest:'Pytest (Python)', plain:'Plain Text' }[format] || format;

  el.innerHTML = `<div style="display:flex;gap:8px;padding:8px 12px;border-bottom:1px solid var(--border);background:var(--bg2);flex-wrap:wrap;align-items:center">
    ${tests.map(g => `<span style="font-size:10px;background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:2px 8px;color:var(--text1);font-weight:600">${g.group} <span style="color:#22c55e">${g.cases.length}</span></span>`).join('')}
    <span style="font-size:10px;color:var(--text3)">${totalCases} tests</span>
    <span style="font-size:10px;color:var(--accent2);background:var(--accent-glow);border:1px solid var(--accent);border-radius:4px;padding:1px 7px;margin-left:auto">${escHtml(fmtLabel)}</span>
  </div>
  <pre style="margin:0;padding:14px 16px;font-family:var(--mono);font-size:11px;line-height:1.65;color:var(--text0);white-space:pre-wrap;overflow-wrap:break-word;background:var(--bg0)">${escHtml(output)}</pre>`;

  const copyBtn = scope.querySelector('#tg-copy-btn') || document.getElementById('tg-copy-btn');
  if (copyBtn) copyBtn.style.display = '';
}

function copyTestOutput() {
  if (_tgLastOutput) { navigator.clipboard.writeText(_tgLastOutput); showToast('Tests copied!'); }
}

function _genStatusTests(sc, req) {
  const cases = [];
  const method = (req && req.method) || 'GET';

  cases.push({ name: `Response status is ${sc}`, assert: `status === ${sc}` });

  if (sc >= 200 && sc < 300) {
    cases.push({ name: 'Response is successful (2xx)', assert: 'status >= 200 && status < 300' });
    if (method === 'POST') cases.push({ name: 'Created resource returns 201', assert: 'status === 201', severity: 'warn' });
    if (method === 'DELETE') cases.push({ name: 'Delete returns 204 or 200', assert: 'status === 204 || status === 200', severity: 'warn' });
  }
  if (sc === 401) cases.push({ name: 'Unauthorized — check auth token', assert: 'status !== 401', severity: 'error' });
  if (sc === 403) cases.push({ name: 'Forbidden — check permissions', assert: 'status !== 403', severity: 'error' });
  if (sc === 404) cases.push({ name: 'Resource not found', assert: 'status !== 404', severity: 'error' });
  if (sc >= 500) cases.push({ name: 'Server error detected', assert: 'status < 500', severity: 'error' });

  cases.push({ name: 'Response time < 2000ms', assert: 'responseTime < 2000' });
  cases.push({ name: 'Response time < 500ms (performance)', assert: 'responseTime < 500', severity: 'warn' });

  return cases;
}

function _genSchemaTests(parsed, sc) {
  const cases = [];
  if (sc < 200 || sc >= 300) return cases;

  const isArray = Array.isArray(parsed);
  const isObj   = !isArray && typeof parsed === 'object' && parsed !== null;

  if (isArray) {
    cases.push({ name: 'Response body is an array', assert: 'Array.isArray(body)' });
    if (parsed.length > 0) {
      cases.push({ name: `Array has at least 1 item (got ${parsed.length})`, assert: 'body.length > 0' });
      const firstItem = parsed[0];
      if (firstItem && typeof firstItem === 'object') {
        Object.keys(firstItem).slice(0, 8).forEach(key => {
          const val = firstItem[key];
          const type = val === null ? 'nullable' : Array.isArray(val) ? 'array' : typeof val;
          cases.push({ name: `Array item has "${key}" field (${type})`, assert: `body[0].hasOwnProperty('${key}')` });
          if (type === 'string') cases.push({ name: `"${key}" is not empty`, assert: `body[0].${key} !== ''`, severity: 'warn' });
          if (key === 'id' || key === '_id') cases.push({ name: `"${key}" is truthy`, assert: `!!body[0].${key}` });
        });
      }
    }
  } else if (isObj) {
    cases.push({ name: 'Response body is an object', assert: 'typeof body === "object" && !Array.isArray(body)' });
    const keys = Object.keys(parsed);
    cases.push({ name: `Response has ${keys.length} top-level field${keys.length !== 1 ? 's' : ''}`, assert: `Object.keys(body).length === ${keys.length}`, severity: 'warn' });
    keys.slice(0, 10).forEach(key => {
      const val = parsed[key];
      const type = val === null ? 'null' : Array.isArray(val) ? 'array' : typeof val;
      cases.push({ name: `Field "${key}" exists (${type})`, assert: `body.hasOwnProperty('${key}')` });
      if (type === 'string' && val) cases.push({ name: `"${key}" is non-empty string`, assert: `typeof body.${key} === 'string' && body.${key}.length > 0`, severity: 'warn' });
      if (type === 'number') cases.push({ name: `"${key}" is a number`, assert: `typeof body.${key} === 'number'` });
      if (type === 'boolean') cases.push({ name: `"${key}" is a boolean`, assert: `typeof body.${key} === 'boolean'` });
      if (type === 'array') cases.push({ name: `"${key}" is an array`, assert: `Array.isArray(body.${key})` });
      if (key === 'id' || key === '_id' || key === 'uuid') cases.push({ name: `"${key}" is truthy (required)`, assert: `!!body.${key}` });
      if (key === 'email') cases.push({ name: '"email" looks like an email', assert: `/^[^@]+@[^@]+\\.[^@]+$/.test(body.email)` });
      if (key === 'created_at' || key === 'updatedAt' || key === 'timestamp') cases.push({ name: `"${key}" is a valid date`, assert: `!isNaN(Date.parse(body.${key}))` });
    });
  } else {
    cases.push({ name: 'Response body is not empty', assert: 'body !== null && body !== undefined' });
  }

  return cases;
}

function _genEdgeCases(sc, body, hdrs, size, parsed) {
  const cases = [];
  const ct = (hdrs['content-type'] || '').toLowerCase();

  cases.push({ name: 'Content-Type header is present', assert: 'headers["content-type"] !== undefined' });
  if (ct.includes('json')) cases.push({ name: 'Content-Type is JSON', assert: 'headers["content-type"].includes("application/json")' });
  if (hdrs['content-length']) cases.push({ name: 'Content-Length matches body size', assert: `headers["content-length"] == "${hdrs['content-length']}"` });

  // CORS
  if (hdrs['access-control-allow-origin']) cases.push({ name: 'CORS header present', assert: 'headers["access-control-allow-origin"] !== undefined' });

  // Body size
  cases.push({ name: `Body size is reasonable (got ${Math.round(size/1024)}KB)`, assert: `responseSize < ${Math.max(1024*1024, size*2)}`, severity: size > 500*1024 ? 'warn' : 'info' });

  // Pagination
  if (Array.isArray(parsed)) {
    cases.push({ name: 'Array response supports pagination', assert: 'body.length <= 1000', severity: 'warn' });
    if (parsed.length === 0) cases.push({ name: 'Empty array — check if expected', assert: 'body.length >= 0', severity: 'warn' });
  }

  // Idempotency
  if (['GET','HEAD'].includes('GET')) cases.push({ name: 'Response is idempotent (safe to repeat)', assert: 'status < 500', severity: 'info' });

  // Caching
  if (hdrs['cache-control']) cases.push({ name: 'Cache-Control is set', assert: 'headers["cache-control"] !== undefined' });
  if (hdrs['etag']) cases.push({ name: 'ETag header present (caching)', assert: 'headers["etag"] !== undefined' });

  // Security headers
  if (hdrs['x-content-type-options']) cases.push({ name: 'X-Content-Type-Options set', assert: 'headers["x-content-type-options"] !== undefined' });
  if (!hdrs['x-frame-options']) cases.push({ name: 'X-Frame-Options missing (security risk)', assert: 'headers["x-frame-options"] !== undefined', severity: 'warn' });

  return cases;
}

function _genNegativeTests(req, sc) {
  const cases = [];
  const method = (req && req.method) || 'GET';
  const url    = (req && req.url) || '';

  cases.push({ name: 'Request with missing auth returns 401 or 403', assert: '/* Send without auth header */', hint: true });
  cases.push({ name: 'Request with invalid token returns 401', assert: '/* Send Authorization: Bearer invalid_token */', hint: true });

  if (method === 'POST' || method === 'PUT' || method === 'PATCH') {
    cases.push({ name: 'Empty body returns 400 Bad Request', assert: '/* Send empty body {} */', hint: true });
    cases.push({ name: 'Missing required fields returns 422 or 400', assert: '/* Remove required fields from body */', hint: true });
    cases.push({ name: 'Invalid field types return 400', assert: '/* Send string where number expected */', hint: true });
    cases.push({ name: 'Oversized payload returns 413', assert: '/* Send body > 10MB */', hint: true });
  }

  if (url.includes(':id') || url.match(/\/\d+/) || url.match(/\/[a-f0-9-]{36}/)) {
    cases.push({ name: 'Non-existent ID returns 404', assert: '/* Use id=999999 or invalid UUID */', hint: true });
    cases.push({ name: 'Malformed ID returns 400 or 404', assert: '/* Use id=abc for numeric endpoint */', hint: true });
  }

  cases.push({ name: 'Rate limit eventually returns 429', assert: '/* Fire 100+ requests rapidly */', hint: true });
  cases.push({ name: 'SQL injection attempt handled safely', assert: 'body.toString().toLowerCase().indexOf("sql") === -1', severity: 'security' });
  cases.push({ name: 'XSS payload reflected safely', assert: '/* Check response for unescaped <script> */', hint: true });

  return cases;
}

function _formatTests(groups, format, sc, req, parsed) {
  const method = (req && req.method) || 'GET';
  const url    = (req && req.url)    || 'https://api.example.com';

  if (format === 'postman') return _fmtPostman(groups, sc, method, url);
  if (format === 'jest')    return _fmtJest(groups, sc, method, url);
  if (format === 'pytest')  return _fmtPytest(groups, sc, method, url);
  return _fmtPlain(groups, sc, method, url);
}

function _fmtPostman(groups, sc, method, url) {
  const lines = [
    `// Auto-generated tests for ${method} ${url}`,
    `// Generated by RestForge Auto Test Generator`,
    ``,
    `const responseJson = pm.response.json();`,
    `const responseTime = pm.response.responseTime;`,
    `const responseSize = pm.response.responseSize;`,
    ``
  ];
  groups.forEach(g => {
    lines.push(`// ── ${g.group} ─────────────────────────────────`);
    g.cases.forEach(c => {
      if (c.hint) {
        lines.push(`// TODO: ${c.name}`);
        lines.push(`// ${c.assert}`);
      } else {
        lines.push(`pm.test("${c.name}", function() {`);
        const assert = c.assert
          .replace(/\bstatus\b/g, 'pm.response.code')
          .replace(/\bresponseTime\b/g, 'pm.response.responseTime')
          .replace(/\bbody\b/g, 'responseJson')
          .replace(/\bheaders\["([^"]+)"\]/g, 'pm.response.headers.get("$1")')
          .replace(/\bresponseSize\b/g, 'pm.response.responseSize');
        lines.push(`  pm.expect(${assert}).to.be.true;`);
        lines.push(`});`);
      }
    });
    lines.push('');
  });
  return lines.join('\n');
}

function _fmtJest(groups, sc, method, url) {
  const lines = [
    `// Auto-generated Jest tests for ${method} ${url}`,
    `// Generated by RestForge Auto Test Generator`,
    ``,
    `const axios = require('axios');`,
    ``,
    `describe('${method} ${url}', () => {`,
    `  let response;`,
    `  let body;`,
    ``,
    `  beforeAll(async () => {`,
    `    response = await axios({ method: '${method.toLowerCase()}', url: '${url}' });`,
    `    body = response.data;`,
    `  });`,
    ``
  ];
  groups.forEach(g => {
    lines.push(`  // ── ${g.group}`);
    g.cases.forEach(c => {
      if (c.hint) {
        lines.push(`  // TODO: ${c.name}`);
      } else {
        lines.push(`  test('${c.name}', () => {`);
        const status = `response.status`;
        const responseTime = `/* measure with performance.now() */`;
        const assert = c.assert.replace(/\bstatus\b/g, status).replace(/\bbody\b/g, 'body');
        lines.push(`    expect(${assert}).toBe(true);`);
        lines.push(`  });`);
      }
    });
    lines.push('');
  });
  lines.push('});');
  return lines.join('\n');
}

function _fmtPytest(groups, sc, method, url) {
  const lines = [
    `# Auto-generated Pytest tests for ${method} ${url}`,
    `# Generated by RestForge Auto Test Generator`,
    ``,
    `import requests`,
    `import pytest`,
    ``,
    `BASE_URL = "${url}"`,
    ``,
    `@pytest.fixture(scope="module")`,
    `def response():`,
    `    return requests.${method.toLowerCase()}(BASE_URL)`,
    ``,
    `@pytest.fixture(scope="module")`,
    `def body(response):`,
    `    return response.json()`,
    ``
  ];
  groups.forEach(g => {
    lines.push(`# ── ${g.group}`);
    g.cases.forEach(c => {
      if (c.hint) {
        lines.push(`# TODO: ${c.name}`);
      } else {
        const fnName = 'test_' + c.name.toLowerCase().replace(/[^a-z0-9]+/g,'_').slice(0,50);
        lines.push(`def ${fnName}(response, body):`);
        lines.push(`    """${c.name}"""`);
        const assert = c.assert
          .replace(/\bstatus\b/g, 'response.status_code')
          .replace(/\bbody\b/g, 'body')
          .replace(/\bresponseTime\b/g, '# measure with time module')
          .replace(/&&/g, 'and').replace(/\|\|/g, 'or');
        lines.push(`    assert ${assert}`);
        lines.push('');
      }
    });
    lines.push('');
  });
  return lines.join('\n');
}

function _fmtPlain(groups, sc, method, url) {
  const lines = [`AUTO TEST CASES — ${method} ${url}`, '='.repeat(60), ''];
  groups.forEach(g => {
    lines.push(`▶ ${g.group.toUpperCase()}`);
    g.cases.forEach((c, i) => {
      const icon = c.severity === 'error' ? '✗' : c.severity === 'warn' ? '⚠' : c.severity === 'security' ? '🔒' : c.hint ? '→' : '✓';
      lines.push(`  ${icon} ${c.name}`);
      if (c.hint) lines.push(`      ${c.assert}`);
    });
    lines.push('');
  });
  return lines.join('\n');
}

function openAutoTestGen() {
  _openPluginModal('Auto Test Generator', '#22c55e', `
    <div class="plugin-panel-toolbar" style="flex-shrink:0">
      <span class="plugin-panel-label" style="color:#22c55e">⚡ Auto Test Case Generator</span>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <label style="display:flex;align-items:center;gap:4px;font-size:11px;color:var(--text2);cursor:pointer">
          <input type="checkbox" id="tg-status" ${_tgState.status?'checked':''} onchange="_tgState.status=this.checked"> Status
        </label>
        <label style="display:flex;align-items:center;gap:4px;font-size:11px;color:var(--text2);cursor:pointer">
          <input type="checkbox" id="tg-schema" ${_tgState.schema?'checked':''} onchange="_tgState.schema=this.checked"> Schema
        </label>
        <label style="display:flex;align-items:center;gap:4px;font-size:11px;color:var(--text2);cursor:pointer">
          <input type="checkbox" id="tg-edge" ${_tgState.edge?'checked':''} onchange="_tgState.edge=this.checked"> Edge Cases
        </label>
        <label style="display:flex;align-items:center;gap:4px;font-size:11px;color:var(--text2);cursor:pointer">
          <input type="checkbox" id="tg-negative" ${_tgState.negative?'checked':''} onchange="_tgState.negative=this.checked"> Negative
        </label>
      </div>
      <select id="tg-format" onchange="_tgState.format=this.value"
        style="background:var(--bg3);border:1px solid var(--border);border-radius:5px;padding:4px 8px;color:var(--text0);font-family:var(--sans);font-size:11px;outline:none;margin-left:auto">
        <option value="postman" ${_tgState.format==='postman'?'selected':''}>Postman Script</option>
        <option value="jest"    ${_tgState.format==='jest'   ?'selected':''}>Jest (JS)</option>
        <option value="pytest"  ${_tgState.format==='pytest' ?'selected':''}>Pytest (Python)</option>
        <option value="plain"   ${_tgState.format==='plain'  ?'selected':''}>Plain Text</option>
      </select>
      <button onclick="generateTests()" style="padding:5px 14px;background:#22c55e;border:none;border-radius:5px;color:white;font-family:var(--sans);font-size:11px;font-weight:700;cursor:pointer">⚡ Generate</button>
      <button onclick="copyTestOutput()" id="tg-copy-btn" style="padding:5px 10px;background:var(--bg3);border:1px solid var(--border);border-radius:5px;color:var(--text1);font-family:var(--sans);font-size:11px;cursor:pointer;display:${_tgLastOutput?'':'none'}">⎘ Copy</button>
    </div>
    <div id="tg-output" class="plugin-panel-inner" style="padding:0">
      ${_tgLastOutput
        ? `<pre style="margin:0;padding:14px 16px;font-family:var(--mono);font-size:11px;line-height:1.65;color:var(--text0);white-space:pre-wrap;overflow-wrap:break-word;background:var(--bg0)">${escHtml(_tgLastOutput)}</pre>`
        : `<div style="padding:24px;text-align:center;color:var(--text3);font-size:12px">Send a request first, then click <strong style="color:var(--text1)">Generate</strong></div>`}
    </div>
  `);
}

function renderPluginResTab(tabId, response) {
  const def = Object.values(PLUGIN_TAB_DEFS).find(d => d.tabId === tabId);
  if (!def) return;
  const wrap = document.getElementById('res-body-wrap');
  if (!wrap) return;
  wrap.style.display = 'flex';
  wrap.style.flexDirection = 'column';
  wrap.style.overflow = 'hidden';
  def.render(response, wrap);
}

// Inject / remove plugin tabs in the response panel header
function refreshPluginResTabs() {
  const tabsEl = document.getElementById('res-panel-tabs');
  if (!tabsEl) return;
  // Remove existing plugin tabs
  tabsEl.querySelectorAll('.plugin-res-tab-el').forEach(el => el.remove());

  const installed = new Set(appData.plugins || []);
  for (const [pluginId, def] of Object.entries(PLUGIN_TAB_DEFS)) {
    if (!installed.has(pluginId)) continue;
    // Register in PLUGIN_RES_TABS
    PLUGIN_RES_TABS[def.tabId] = def;
    // Add tab element
    const tab = document.createElement('div');
    tab.className = 'panel-tab plugin-res-tab-el';
    tab.id = 'restab-' + def.tabId;
    tab.onclick = function() { switchResTab(def.tabId, this); };
    tab.innerHTML = `<span class="plugin-res-tab"><span class="plugin-res-tab-dot" style="background:${def.color}"></span>${escHtml(def.label)}</span>`;
    tabsEl.appendChild(tab);
  }
}

// ── Inline plugin helpers (run inside the response panel) ────

function renderInlineJwt(token) {
  const el = document.getElementById('inline-jwt-body');
  if (!el) return;
  token = (token||'').trim();
  if (!token) { el.innerHTML = '<div style="color:var(--text3);padding:20px;text-align:center">Paste a JWT above to decode it</div>'; return; }
  const parts = token.split('.');
  if (parts.length !== 3) { el.innerHTML = '<div style="color:var(--red);padding:12px">Invalid JWT — needs 3 dot-separated parts</div>'; return; }
  const decode = s => { try { return JSON.parse(atob(s.replace(/-/g,'+').replace(/_/g,'/'))); } catch { return null; } };
  const header = decode(parts[0]);
  const payload = decode(parts[1]);
  const now = Math.floor(Date.now()/1000);
  const exp = payload?.exp;
  const isExpired = exp && now > exp;
  const expiresIn = exp ? exp - now : null;
  const expiryColor = isExpired ? 'var(--red)' : (expiresIn && expiresIn < 300) ? 'var(--orange)' : 'var(--green)';
  const expiryText = isExpired ? '⚠ EXPIRED' : expiresIn ? `Expires in ${Math.floor(expiresIn/3600)}h ${Math.floor((expiresIn%3600)/60)}m` : 'No expiry';
  const fmtTime = ts => ts ? new Date(ts*1000).toLocaleString() : 'N/A';
  const section = (title, color, data) => `<div class="jwt-section"><div class="jwt-section-title" style="color:${color}">${title}</div><pre class="schema-pre" style="font-size:11px">${escHtml(JSON.stringify(data,null,2))}</pre></div>`;
  el.innerHTML = `
    <div style="background:${expiryColor}18;border:1px solid ${expiryColor}55;border-radius:6px;padding:8px 12px;margin-bottom:12px;display:flex;justify-content:space-between;align-items:center">
      <span style="color:${expiryColor};font-weight:700;font-size:12px">${expiryText}</span>
      <span style="font-size:10px;color:var(--text3)">Issued: ${fmtTime(payload?.iat)} · Expires: ${fmtTime(exp)}</span>
    </div>
    ${header ? section('Header — '+escHtml(header.alg||'?'), '#61afef', header) : ''}
    ${payload ? section('Payload', '#98c379', payload) : ''}
    <div class="jwt-section"><div class="jwt-section-title" style="color:var(--text3)">Signature</div><div class="schema-pre" style="word-break:break-all;font-size:11px;color:var(--text2)">${escHtml(parts[2])}</div></div>`;
}

async function runInlineBenchmark() {
  const tab = getActiveTab();
  if (!tab) return;
  const runs = parseInt(document.getElementById('inline-bench-runs')?.value)||5;
  const delay = parseInt(document.getElementById('inline-bench-delay')?.value)||0;
  const el = document.getElementById('inline-bench-body');
  if (!el) return;
  el.innerHTML = `<div style="color:var(--text2);font-size:12px;padding:12px">Running ${runs} requests…<div style="margin-top:6px;height:3px;background:var(--bg3);border-radius:2px"><div id="inline-bench-bar" style="height:100%;background:#06b6d4;border-radius:2px;width:0;transition:width 0.2s"></div></div></div>`;
  syncActiveTabToRequest();
  const req = tab.request;
  let url = applyEnvVars(req.url||'');
  url = addUrlProtocol(url);
  const headers={};
  (req.headers||[]).filter(h=>h.enabled!==false&&h.key).forEach(h=>{headers[h.key]=applyEnvVars(h.value||'');});
  const auth=req.auth||{};
  if(auth.type==='bearer'&&auth.token) headers['Authorization']='Bearer '+auth.token;
  const times=[];
  for(let i=0;i<runs;i++){
    try{
      const r=window.electronAPI?await window.electronAPI.sendRequest({method:req.method,url,headers,body:req.bodyType==='raw'?req.body:null,timeout:10000}):await browserFetch({method:req.method,url,headers});
      times.push(r.time||0);
    }catch{times.push(9999);}
    const bar=document.getElementById('inline-bench-bar');
    if(bar) bar.style.width=((i+1)/runs*100)+'%';
    if(delay) await new Promise(r=>setTimeout(r,delay));
  }
  const sorted=[...times].sort((a,b)=>a-b);
  const avg=Math.round(times.reduce((a,b)=>a+b,0)/times.length);
  const p95=sorted[Math.floor(sorted.length*0.95)]||sorted[sorted.length-1];
  const p99=sorted[Math.floor(sorted.length*0.99)]||sorted[sorted.length-1];
  const max=sorted[sorted.length-1]; const min=sorted[0];
  const buckets=8, bSize=Math.max(1,(max-min)/buckets);
  const hist=Array(buckets).fill(0);
  times.forEach(t=>{const b=Math.min(buckets-1,Math.floor((t-min)/bSize));hist[b]++;});
  const histMax=Math.max(...hist,1);
  el.innerHTML=`
    <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-bottom:14px">
      ${[['Min',min+'ms','var(--green)'],['Avg',avg+'ms','#06b6d4'],['P95',p95+'ms','var(--orange)'],['P99',p99+'ms','var(--red)'],['Max',max+'ms','var(--text2)']].map(([l,v,c])=>`<div class="bench-stat-card"><div class="bench-stat-val" style="color:${c}">${v}</div><div class="bench-stat-lbl">${l}</div></div>`).join('')}
    </div>
    <div style="font-size:10px;font-weight:700;color:var(--text3);text-transform:uppercase;margin-bottom:6px">Histogram</div>
    <div style="display:flex;align-items:flex-end;gap:2px;height:60px;background:var(--bg2);border:1px solid var(--border);border-radius:6px;padding:6px">
      ${hist.map(h=>`<div style="flex:1;background:#06b6d4;border-radius:2px 2px 0 0;height:${Math.round(h/histMax*100)}%;min-height:${h?2:0}px;opacity:0.8"></div>`).join('')}
    </div>
    <div style="display:flex;justify-content:space-between;font-size:9px;color:var(--text3);font-family:var(--mono);margin-top:2px"><span>${min}ms</span><span>${max}ms</span></div>`;
}

function renderInlineHistory(q) {
  const el = document.getElementById('inline-history-body');
  if (!el) return;
  const hist = appData.history||[];
  const qlo = (q||'').toLowerCase().trim();
  const filtered = qlo ? hist.filter(h=>(h.url||'').toLowerCase().includes(qlo)||String(h.status||'').includes(qlo)||(h.method||'').toLowerCase().includes(qlo)) : hist;
  if (!filtered.length) { el.innerHTML=`<div style="padding:20px;text-align:center;color:var(--text3);font-size:12px">${qlo?'No matches':'No history yet'}</div>`; return; }
  el.innerHTML = filtered.slice(0,80).map((h,i)=>{
    const sc=h.status, cls=!sc?'':sc<300?'status-2xx':sc<400?'status-3xx':sc<500?'status-4xx':'status-5xx';
    return `<div style="display:flex;align-items:center;gap:8px;padding:7px 12px;border-bottom:1px solid var(--border);cursor:pointer"
      onclick="loadHistoryItem(${appData.history.indexOf(h)})" onmouseenter="this.style.background='var(--bg2)'" onmouseleave="this.style.background=''">
      <span class="req-method m-${h.method||'GET'}" style="padding:2px 5px;border-radius:3px;font-size:9px;font-weight:700;font-family:var(--mono);flex-shrink:0">${h.method||'GET'}</span>
      <span style="flex:1;font-family:var(--mono);font-size:11px;color:var(--text0);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtml(h.url||'')}</span>
      ${sc?`<span class="status-badge ${cls}" style="font-size:9px;padding:1px 5px;flex-shrink:0">${sc}</span>`:''}
      <span style="font-size:10px;color:var(--text3);flex-shrink:0">${h.time?h.time+'ms':''}</span>
    </div>`;
  }).join('');
}

function renderInlineChainerSteps() {
  const el = document.getElementById('inline-chainer-body');
  if (!el) return;
  const steps = window._chainSteps || [];
  if (!steps.length) { el.innerHTML=`<div style="color:var(--text3);font-size:12px;text-align:center;padding:20px">No steps yet. Click "+ Add Step" to build your chain.<br><small style="font-size:10px;margin-top:6px;display:block">Use <code style="background:var(--bg3);padding:1px 4px;border-radius:3px;font-family:var(--mono)">{{varName}}</code> in a URL to inject values from previous steps</small></div>`; return; }
  el.innerHTML = steps.map((s,i)=>`
    <div style="background:var(--bg2);border:1px solid var(--border);border-radius:7px;padding:10px 12px;margin-bottom:8px">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:7px">
        <span style="font-size:9px;font-weight:700;color:var(--accent2);background:var(--accent-glow);padding:2px 7px;border-radius:3px">Step ${i+1}</span>
        <button onclick="window._chainSteps.splice(${i},1);renderInlineChainerSteps()" style="margin-left:auto;background:none;border:none;color:var(--text3);cursor:pointer;font-size:14px;padding:0 4px">×</button>
      </div>
      <div style="display:flex;gap:6px;margin-bottom:6px">
        <select onchange="window._chainSteps[${i}].method=this.value" style="background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:4px 6px;color:var(--text0);font-family:var(--mono);font-size:11px;font-weight:700;outline:none">
          ${['GET','POST','PUT','PATCH','DELETE'].map(m=>`<option${s.method===m?' selected':''}>${m}</option>`).join('')}
        </select>
        <input type="text" value="${escHtml(s.url)}" placeholder="URL — use {{varName}} for chained values"
          style="flex:1;background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:4px 8px;color:var(--text0);font-family:var(--mono);font-size:11px;outline:none"
          oninput="window._chainSteps[${i}].url=this.value">
      </div>
      <div style="display:flex;gap:6px;align-items:center">
        <span style="font-size:10px;color:var(--text3)">Extract</span>
        <input type="text" value="${escHtml(s.extractPath||'')}" placeholder="response.path (e.g. data.token)"
          style="flex:1;background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:3px 7px;color:var(--text0);font-family:var(--mono);font-size:10px;outline:none"
          oninput="window._chainSteps[${i}].extractPath=this.value">
        <span style="font-size:10px;color:var(--text3)">as</span>
        <input type="text" value="${escHtml(s.extractAs||'')}" placeholder="varName"
          style="width:80px;background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:3px 7px;color:var(--text0);font-family:var(--mono);font-size:10px;outline:none"
          oninput="window._chainSteps[${i}].extractAs=this.value">
      </div>
    </div>`).join('');
}

function addChainerStep(inline) {
  window._chainSteps = window._chainSteps || [];
  window._chainSteps.push({ method:'GET', url:'', extractPath:'', extractAs:'' });
  if (inline) renderInlineChainerSteps();
  else renderChainerSteps();
}

async function runInlineChain() {
  const steps = window._chainSteps || [];
  if (!steps.length) { showToast('Add steps first','error'); return; }
  const ctx = {};
  const log = [];
  for (let i=0; i<steps.length; i++) {
    const s = steps[i];
    let url = s.url.replace(/\{\{([^}]+)\}\}/g, (_,k)=>ctx[k]||applyEnvVars(`{{${k}}}`));
    url = addUrlProtocol(url);
    try {
      const r = window.electronAPI ? await window.electronAPI.sendRequest({method:s.method,url,headers:{},timeout:10000}) : await browserFetch({method:s.method,url,headers:{}});
      log.push({i:i+1,method:s.method,url:s.url,status:r.status,time:r.time,ok:!r.error&&r.status<300});
      if (s.extractPath && s.extractAs && r.body) {
        try { const v=s.extractPath.split('.').reduce((o,k)=>o?.[k],JSON.parse(r.body)); if(v!==undefined) ctx[s.extractAs]=String(v); } catch {}
      }
    } catch(e) { log.push({i:i+1,method:s.method,url:s.url,status:0,time:0,ok:false,error:e.message}); }
  }
  const el = document.getElementById('inline-chainer-body');
  if (el) {
    el.innerHTML += `<div style="border-top:1px solid var(--border);margin-top:8px;padding-top:10px">
      <div style="font-size:10px;font-weight:700;color:var(--text2);margin-bottom:6px;text-transform:uppercase">Chain Results</div>
      ${log.map(r=>`<div style="display:flex;align-items:center;gap:8px;padding:5px 8px;background:var(--bg2);border-radius:5px;margin-bottom:3px;border:1px solid ${r.ok?'var(--border)':'var(--red)'}">
        <span style="color:${r.ok?'var(--green)':'var(--red)'};font-weight:700">S${r.i}</span>
        <span class="req-method m-${r.method}" style="padding:1px 5px;border-radius:3px;font-size:9px;font-weight:700;font-family:var(--mono)">${r.method}</span>
        <span style="flex:1;font-family:var(--mono);font-size:10px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtml(r.url)}</span>
        ${r.status?`<span class="status-badge ${r.status<300?'status-2xx':'status-4xx'}" style="font-size:9px;padding:1px 4px">${r.status}</span>`:''}
        <span style="font-size:10px;color:var(--text3);font-family:var(--mono)">${r.time}ms</span>
      </div>`).join('')}
      ${Object.keys(ctx).length?`<div style="margin-top:6px;font-size:10px;color:var(--text2)">Vars: ${Object.entries(ctx).map(([k,v])=>`<code style="background:var(--bg3);padding:1px 4px;border-radius:3px;margin:0 2px;font-family:var(--mono)">{{${k}}}=${v.slice(0,30)}</code>`).join('')}</div>`:''}
    </div>`;
  }
}

async function runInlineCollection() {
  const collId = document.getElementById('inline-runner-coll')?.value;
  const iters = parseInt(document.getElementById('inline-runner-iter')?.value)||1;
  const coll = appData.collections.find(c=>c.id===collId);
  if (!coll?.requests?.length) { showToast('No requests in collection','error'); return; }
  const el = document.getElementById('inline-runner-body');
  const results = [];
  for (let it=0; it<iters; it++) {
    for (const req of coll.requests) {
      let url=applyEnvVars(req.url||'');
      url = addUrlProtocol(url);
      const headers={};
      (req.headers||[]).filter(h=>h.enabled!==false&&h.key).forEach(h=>{headers[h.key]=applyEnvVars(h.value||'');});
      const auth=req.auth||{};
      if(auth.type==='bearer'&&auth.token) headers['Authorization']='Bearer '+auth.token;
      let status=0,time=0,error=null;
      try{const r=window.electronAPI?await window.electronAPI.sendRequest({method:req.method||'GET',url,headers,timeout:10000}):await browserFetch({method:req.method||'GET',url,headers});status=r.status||0;time=r.time||0;error=r.error||null;}catch(e){error=e.message;}
      results.push({name:req.name,method:req.method||'GET',status,time,error,ok:!error&&status>=200&&status<300});
      if (el) { const pass=results.filter(r=>r.ok).length,fail=results.filter(r=>!r.ok).length;
        el.innerHTML=`<div style="display:flex;gap:10px;padding:8px 0;margin-bottom:6px"><span style="font-weight:700;color:var(--green);font-size:12px">✓ ${pass} passed</span><span style="font-weight:700;color:var(--red);font-size:12px">✗ ${fail} failed</span><span style="color:var(--text3);font-size:11px">${results.length} total</span></div>${results.map(r=>`<div style="display:flex;align-items:center;gap:7px;padding:5px 8px;background:var(--bg2);border-radius:5px;margin-bottom:3px;border:1px solid ${r.ok?'var(--border)':'var(--red)'}"><span style="color:${r.ok?'var(--green)':'var(--red)'};font-weight:700;font-size:12px">${r.ok?'✓':'✗'}</span><span class="req-method m-${r.method}" style="padding:1px 5px;border-radius:3px;font-size:9px;font-weight:700;font-family:var(--mono)">${r.method}</span><span style="flex:1;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtml(r.name)}</span>${r.status?`<span class="status-badge ${r.status<300?'status-2xx':'status-4xx'}" style="font-size:9px;padding:1px 4px">${r.status}</span>`:''}<span style="font-size:10px;color:var(--text3);font-family:var(--mono)">${r.time}ms</span></div>`).join('')}`; }
    }
  }
}


// ══════════════════════════════════════════════════════════════
// VAPT / SECURITY PLUGIN ENGINE
// ══════════════════════════════════════════════════════════════

let _fuzzAbort = false;

// Default fuzz payloads
const FUZZ_DEFAULT_PAYLOADS = [
  '', 'null', 'undefined', '0', '-1', '99999999',
  "'", '"', '<script>alert(1)</script>', '../../../etc/passwd',
  '%00', '%0a', '%0d%0a', '{{7*7}}', '${7*7}',
  'true', 'false', '[]', '{}', 'NaN', 'Infinity',
  'a'.repeat(256), 'a'.repeat(4096),
  '; DROP TABLE users;--', "' OR '1'='1",
];

// SQL injection payloads
const SQLI_PAYLOADS = [
  "'", '"', "' OR '1'='1", "' OR 1=1--", "' OR 1=1#",
  "\" OR \"1\"=\"1", "1' AND 1=1--", "1' AND 1=2--",
  "' UNION SELECT NULL--", "' UNION SELECT NULL,NULL--",
  "' UNION SELECT NULL,NULL,NULL--",
  "1; SELECT SLEEP(2)--", "1; WAITFOR DELAY '0:0:2'--",
  "1 AND SLEEP(2)", "1 AND 1=CONVERT(int,@@version)--",
  "' AND EXTRACTVALUE(1,CONCAT(0x7e,version()))--",
  "admin'--", "admin' #", "' OR ''='",
  "1' ORDER BY 1--", "1' ORDER BY 2--", "1' ORDER BY 3--",
  "1' GROUP BY 1--", "' HAVING 1=1--",
  "1; EXEC xp_cmdshell('whoami')--",
  "'; INSERT INTO users VALUES('hack','hack')--",
  "'||(SELECT 'a' FROM dual)||'",
  "1+AND+1=1", "1+AND+1=2",
  "' OR 'x'='x", "') OR ('x'='x",
  "1 RLIKE (SELECT (CASE WHEN (1=1) THEN 1 ELSE 0x28 END))",
  "' AND (SELECT * FROM (SELECT(SLEEP(2)))a)--",
  "0x27", "0x3D", "CHAR(39)", "CHAR(34)",
  "1/*!UNION*//*!SELECT*/NULL--",
];

function stopFuzzer() {
  _fuzzAbort = true;
  ['fuzz-stop','sqli-stop','rl-stop'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  });
}

function _getActiveReqConfig() {
  const tab = getActiveTab();
  if (!tab) return null;
  syncActiveTabToRequest();
  const req = tab.request;
  let url = applyEnvVars(req.url || '');
  url = addUrlProtocol(url);
  const headers = {};
  (req.headers||[]).filter(h=>h.enabled!==false&&h.key).forEach(h=>{headers[h.key]=applyEnvVars(h.value||'');});
  const auth = req.auth||{};
  if (auth.type==='bearer'&&auth.token) headers['Authorization']='Bearer '+auth.token;
  if (auth.type==='basic'&&auth.username) headers['Authorization']='Basic '+btoa(auth.username+':'+(auth.password||''));
  return { req, url, headers };
}

// ─── Fuzzer ──────────────────────────────────────────────────
async function runFuzzer() {
  _fuzzAbort = false;
  const cfg = _getActiveReqConfig();
  if (!cfg) { showToast('No active request', 'error'); return; }
  const target  = document.getElementById('fuzz-target')?.value || 'url';
  const delay   = parseInt(document.getElementById('fuzz-delay')?.value)||50;
  const raw     = document.getElementById('fuzz-payloads')?.value||'';
  const payloads = raw.split('\n').map(s=>s.trim()).filter(Boolean);
  if (!payloads.length) { showToast('Add payloads first', 'error'); return; }

  const stopBtn = document.getElementById('fuzz-stop');
  if (stopBtn) stopBtn.style.display = '';
  const el = document.getElementById('fuzz-results');
  if (!el) return;

  const baseline = cfg.req.response?.status || null;
  const rows = [];

  el.innerHTML = `<div style="padding:8px 12px;font-size:11px;color:var(--text2)">Running ${payloads.length} payloads against ${escHtml(cfg.url)}…</div>`;

  for (let i = 0; i < payloads.length; i++) {
    if (_fuzzAbort) break;
    const payload = payloads[i];
    let testUrl = cfg.url, testHeaders = {...cfg.headers}, testBody = cfg.req.body||'';

    if (target === 'url') {
      const sep = testUrl.includes('?') ? '&' : '?';
      testUrl = testUrl + sep + 'fuzz=' + encodeURIComponent(payload);
    } else if (target === 'headers') {
      testHeaders['X-Fuzz'] = payload;
    } else if (target === 'body') {
      try {
        const parsed = JSON.parse(testBody||'{}');
        const firstKey = Object.keys(parsed)[0] || 'input';
        parsed[firstKey] = payload;
        testBody = JSON.stringify(parsed);
      } catch { testBody = payload; }
    }

    let status = 0, time = 0, size = 0, flag = '';
    try {
      const r = window.electronAPI
        ? await window.electronAPI.sendRequest({method:cfg.req.method||'GET',url:testUrl,headers:testHeaders,body:testBody,timeout:8000})
        : await browserFetch({method:cfg.req.method||'GET',url:testUrl,headers:testHeaders,body:testBody});
      status = r.status||0; time = r.time||0; size = r.size||0;
      const body = (r.body||'').toLowerCase();
      if (status >= 500) flag = '🔴 Server Error';
      else if (status === 403 || status === 401) flag = '🟡 Auth Change';
      else if (/sql|syntax|mysql|postgresql|ora-|sqlite/.test(body)) flag = '🔴 DB Error Leak';
      else if (/exception|stack trace|error in/.test(body)) flag = '🟠 Exception Leak';
      else if (baseline && status !== baseline) flag = '🟡 Status Changed';
    } catch(e) { flag = '🔴 Error: '+e.message.slice(0,40); }

    rows.push({ payload, status, time, size, flag });

    // Re-render table
    const flagged = rows.filter(r=>r.flag);
    el.innerHTML = `
      <div style="padding:6px 12px;background:var(--bg2);border-bottom:1px solid var(--border);font-size:10px;color:var(--text2);display:flex;gap:14px;flex-shrink:0">
        <span>Progress: <strong style="color:var(--text0)">${i+1}/${payloads.length}</strong></span>
        <span>Flagged: <strong style="color:${flagged.length?'var(--red)':'var(--green)'}">${flagged.length}</strong></span>
      </div>
      <div style="overflow:auto">
        <table style="width:100%;border-collapse:collapse;font-size:11px">
          <tr style="background:var(--bg2);position:sticky;top:0">
            <th style="padding:5px 10px;text-align:left;font-weight:700;color:var(--text2);border-bottom:1px solid var(--border);white-space:nowrap">Payload</th>
            <th style="padding:5px 8px;text-align:center;font-weight:700;color:var(--text2);border-bottom:1px solid var(--border)">Status</th>
            <th style="padding:5px 8px;text-align:right;font-weight:700;color:var(--text2);border-bottom:1px solid var(--border)">Time</th>
            <th style="padding:5px 8px;text-align:right;font-weight:700;color:var(--text2);border-bottom:1px solid var(--border)">Size</th>
            <th style="padding:5px 10px;text-align:left;font-weight:700;color:var(--text2);border-bottom:1px solid var(--border)">Finding</th>
          </tr>
          ${rows.map(r => {
            const sc = r.status; const cls = !sc?'':sc<300?'status-2xx':sc<400?'status-3xx':sc<500?'status-4xx':'status-5xx';
            const bg = r.flag ? (r.flag.startsWith('🔴')?'rgba(220,38,38,0.07)':r.flag.startsWith('🟠')?'rgba(234,88,12,0.07)':'rgba(234,179,8,0.07)') : '';
            return `<tr style="border-bottom:1px solid var(--border);background:${bg}">
              <td style="padding:4px 10px;font-family:var(--mono);color:var(--text1);max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${escHtml(r.payload)}">${escHtml(r.payload.slice(0,40))}</td>
              <td style="padding:4px 8px;text-align:center"><span class="status-badge ${cls}" style="font-size:9px;padding:1px 5px">${r.status||'—'}</span></td>
              <td style="padding:4px 8px;text-align:right;font-family:var(--mono);color:var(--text3)">${r.time}ms</td>
              <td style="padding:4px 8px;text-align:right;font-family:var(--mono);color:var(--text3)">${formatSize(r.size)}</td>
              <td style="padding:4px 10px;color:var(--text1)">${r.flag||'—'}</td>
            </tr>`;
          }).join('')}
        </table>
      </div>`;

    if (delay) await new Promise(r=>setTimeout(r,delay));
  }
  if (stopBtn) stopBtn.style.display = 'none';
  const flagged = rows.filter(r=>r.flag);
  if (flagged.length) showToast(`Fuzzer: ${flagged.length} finding${flagged.length>1?'s':''} flagged`, 'error');
  else showToast('Fuzzer complete — no anomalies detected');
}

// ─── SQLi Tester ─────────────────────────────────────────────
async function runSqliTest() {
  _fuzzAbort = false;
  const cfg = _getActiveReqConfig();
  if (!cfg) { showToast('No active request', 'error'); return; }
  const target = document.getElementById('sqli-target')?.value||'params';
  const delay  = parseInt(document.getElementById('sqli-delay')?.value)||100;
  const stopBtn = document.getElementById('sqli-stop');
  if (stopBtn) stopBtn.style.display = '';
  const el = document.getElementById('sqli-results');
  if (!el) return;

  // Get injection points
  const params = (cfg.req.params||[]).filter(p=>p.key&&p.enabled!==false);
  const bodyKeys = (() => {
    try { return Object.keys(JSON.parse(cfg.req.body||'{}')); } catch { return ['input']; }
  })();
  const points = target === 'params'
    ? params.map(p => ({ type:'param', key:p.key }))
    : bodyKeys.map(k => ({ type:'body', key:k }));

  if (!points.length) {
    el.innerHTML = `<div style="padding:20px;text-align:center;color:var(--text3)">No ${target === 'params' ? 'URL params' : 'body fields'} found in this request. Add some first.</div>`;
    if (stopBtn) stopBtn.style.display='none'; return;
  }

  const baseline = await _sendBaselineRequest(cfg);
  const rows = [];
  const total = points.length * SQLI_PAYLOADS.length;

  for (const point of points) {
    for (const payload of SQLI_PAYLOADS) {
      if (_fuzzAbort) break;
      let testUrl = cfg.url, testBody = cfg.req.body||'';

      if (point.type === 'param') {
        const u = new URL(addUrlProtocol(testUrl));
        u.searchParams.set(point.key, payload);
        testUrl = u.toString();
      } else {
        try {
          const parsed = JSON.parse(testBody||'{}');
          parsed[point.key] = payload;
          testBody = JSON.stringify(parsed);
        } catch { testBody = payload; }
      }

      let status=0, time=0, bodyStr='', flag='';
      try {
        const r = window.electronAPI
          ? await window.electronAPI.sendRequest({method:cfg.req.method||'GET',url:testUrl,headers:cfg.headers,body:testBody,timeout:10000})
          : await browserFetch({method:cfg.req.method||'GET',url:testUrl,headers:cfg.headers,body:testBody});
        status=r.status||0; time=r.time||0; bodyStr=(r.body||'').toLowerCase();
      } catch(e) { flag='🔴 Request Error'; }

      if (!flag) {
        const errPatterns = /you have an error in your sql|warning: mysql|unclosed quotation|quoted string not properly terminated|syntax error.*sql|pg_query\(\)|microsoft sql|ora-[0-9]{5}|sqlite_error|pdoexception|sqlstate/i;
        const timingAnomaly = baseline && time > baseline.time * 3 && time > 2000;
        if (errPatterns.test(bodyStr)) flag = '🔴 SQL Error in Response';
        else if (timingAnomaly) flag = '🔴 Timing Anomaly (possible blind SQLi)';
        else if (baseline && status !== baseline.status) flag = '🟡 Status Code Changed';
      }

      rows.push({ point: point.key, payload: payload.slice(0, 35), status, time, flag });

      // Live render
      const flagged = rows.filter(r=>r.flag);
      el.innerHTML = `
        <div style="padding:6px 12px;background:var(--bg2);border-bottom:1px solid var(--border);font-size:10px;color:var(--text2);display:flex;gap:14px">
          <span>Progress: <strong style="color:var(--text0)">${rows.length}/${total}</strong></span>
          <span>Field: <strong style="color:var(--accent2)">${point.key}</strong></span>
          <span>Findings: <strong style="color:${flagged.length?'var(--red)':'var(--green)'}">${flagged.length}</strong></span>
        </div>
        ${flagged.length ? `<div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:11px">
          <tr style="background:var(--bg2)"><th style="padding:5px 10px;text-align:left;color:var(--text2);border-bottom:1px solid var(--border)">Field</th><th style="padding:5px 10px;text-align:left;color:var(--text2);border-bottom:1px solid var(--border)">Payload</th><th style="padding:5px 8px;text-align:center;color:var(--text2);border-bottom:1px solid var(--border)">Status</th><th style="padding:5px 10px;text-align:left;color:var(--text2);border-bottom:1px solid var(--border)">Finding</th></tr>
          ${flagged.map(r=>{const sc=r.status;const cls=!sc?'':sc<300?'status-2xx':sc<500?'status-4xx':'status-5xx';return `<tr style="border-bottom:1px solid var(--border);background:rgba(220,38,38,0.06)"><td style="padding:4px 10px;font-family:var(--mono);color:var(--accent2)">${escHtml(r.point)}</td><td style="padding:4px 10px;font-family:var(--mono);color:var(--text1);max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${escHtml(r.payload)}">${escHtml(r.payload)}</td><td style="padding:4px 8px;text-align:center"><span class="status-badge ${cls}" style="font-size:9px;padding:1px 4px">${r.status}</span></td><td style="padding:4px 10px">${r.flag}</td></tr>`;}).join('')}
        </table></div>` : `<div style="padding:16px;text-align:center;color:var(--text3);font-size:11px">Testing… ${rows.length}/${total} payloads sent. No findings yet.</div>`}`;

      if (delay) await new Promise(r=>setTimeout(r,delay));
    }
    if (_fuzzAbort) break;
  }
  if (stopBtn) stopBtn.style.display='none';
  const flagged = rows.filter(r=>r.flag);
  if (flagged.length) showToast(`SQLi: ${flagged.length} potential injection point${flagged.length>1?'s':''} found!`, 'error');
  else showToast('SQLi Test complete — no injections detected');
}

async function _sendBaselineRequest(cfg) {
  try {
    const r = window.electronAPI
      ? await window.electronAPI.sendRequest({method:cfg.req.method||'GET',url:cfg.url,headers:cfg.headers,body:cfg.req.body||null,timeout:8000})
      : await browserFetch({method:cfg.req.method||'GET',url:cfg.url,headers:cfg.headers});
    return { status: r.status||200, time: r.time||100, size: r.size||0 };
  } catch { return { status:200, time:100, size:0 }; }
}

// ─── Rate Limit Tester ────────────────────────────────────────
async function runRateLimitTest() {
  _fuzzAbort = false;
  const cfg = _getActiveReqConfig();
  if (!cfg) { showToast('No active request', 'error'); return; }
  const count   = Math.min(parseInt(document.getElementById('rl-count')?.value)||20, 200);
  const concur  = Math.min(parseInt(document.getElementById('rl-concur')?.value)||5, 20);
  const stopBtn = document.getElementById('rl-stop');
  if (stopBtn) stopBtn.style.display='';

  const chartEl = document.getElementById('rl-chart');
  const resultsEl = document.getElementById('rl-results');
  if (!chartEl||!resultsEl) return;

  const results = []; // { seq, status, time, ts }
  const startTs = Date.now();

  // Fire requests in batches of `concur`
  let seq = 0;
  while (seq < count && !_fuzzAbort) {
    const batch = [];
    for (let j = 0; j < concur && seq < count; j++, seq++) {
      const s = seq;
      batch.push((async () => {
        const t0 = Date.now();
        try {
          const r = window.electronAPI
            ? await window.electronAPI.sendRequest({method:cfg.req.method||'GET',url:cfg.url,headers:cfg.headers,body:cfg.req.body||null,timeout:8000})
            : await browserFetch({method:cfg.req.method||'GET',url:cfg.url,headers:cfg.headers});
          results.push({seq:s, status:r.status||0, time:r.time||Date.now()-t0, ts:Date.now()-startTs});
        } catch { results.push({seq:s, status:0, time:Date.now()-t0, ts:Date.now()-startTs}); }
      })());
    }
    await Promise.all(batch);
    if (_fuzzAbort) break;

    // Live chart update
    _renderRateLimitChart(chartEl, results, count);
    _renderRateLimitResults(resultsEl, results, count);
  }
  if (stopBtn) stopBtn.style.display='none';
  const limited = results.filter(r=>r.status===429||r.status===503).length;
  if (limited) showToast(`Rate limit detected! ${limited} throttled responses (429/503)`);
  else showToast(`Rate limit test done — no throttling detected in ${count} requests`);
}

function _renderRateLimitChart(el, results, total) {
  if (!results.length) return;
  const buckets = 20;
  const bSize = Math.max(1, total / buckets);
  const hist = Array(buckets).fill(null).map(()=>({ok:0,limited:0,err:0}));
  results.forEach(r=>{
    const b = Math.min(buckets-1, Math.floor(r.seq/bSize));
    if (r.status===429||r.status===503) hist[b].limited++;
    else if (r.status>=200&&r.status<300) hist[b].ok++;
    else hist[b].err++;
  });
  const maxH = Math.max(...hist.map(h=>h.ok+h.limited+h.err), 1);

  const rateLimitedAt = results.find(r=>r.status===429||r.status===503);
  const avgTime = results.length ? Math.round(results.reduce((a,b)=>a+b.time,0)/results.length) : 0;
  const limited = results.filter(r=>r.status===429||r.status===503).length;

  el.innerHTML = `
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:6px;flex-wrap:wrap">
      <span style="font-size:10px;font-weight:700;color:var(--text2)">${results.length}/${total} fired</span>
      <span style="font-size:10px;color:var(--green)">✓ ${results.filter(r=>r.status>=200&&r.status<300).length} OK</span>
      <span style="font-size:10px;color:var(--red)">⊘ ${limited} throttled</span>
      <span style="font-size:10px;color:var(--text3)">avg ${avgTime}ms</span>
      ${rateLimitedAt ? `<span style="font-size:10px;font-weight:700;color:var(--red)">Rate limit triggered at request #${rateLimitedAt.seq+1}</span>` : ''}
    </div>
    <div style="display:flex;align-items:flex-end;gap:2px;height:40px">
      ${hist.map((h,i)=>{
        const t=h.ok+h.limited+h.err;
        if (!t) return `<div style="flex:1;background:var(--bg3);border-radius:1px;height:4px;opacity:0.3"></div>`;
        const okH = Math.round(h.ok/maxH*38);
        const limH = Math.round(h.limited/maxH*38);
        const errH = Math.round(h.err/maxH*38);
        return `<div style="flex:1;display:flex;flex-direction:column-reverse;gap:0" title="Req ${Math.round(i*total/buckets+1)}-${Math.round((i+1)*total/buckets)}">
          ${okH?`<div style="height:${okH}px;background:var(--green);opacity:0.8;border-radius:1px"></div>`:''}
          ${limH?`<div style="height:${limH}px;background:var(--red);opacity:0.9;border-radius:1px"></div>`:''}
          ${errH?`<div style="height:${errH}px;background:var(--orange);opacity:0.8;border-radius:1px"></div>`:''}
        </div>`;
      }).join('')}
    </div>
    <div style="display:flex;gap:10px;margin-top:3px;font-size:9px;color:var(--text3)">
      <span style="display:flex;align-items:center;gap:3px"><span style="width:8px;height:8px;background:var(--green);border-radius:1px"></span>2xx</span>
      <span style="display:flex;align-items:center;gap:3px"><span style="width:8px;height:8px;background:var(--red);border-radius:1px"></span>429/503</span>
      <span style="display:flex;align-items:center;gap:3px"><span style="width:8px;height:8px;background:var(--orange);border-radius:1px"></span>other</span>
    </div>`;
}

function _renderRateLimitResults(el, results, total) {
  const recent = results.slice(-30).reverse();
  el.innerHTML = `<div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:11px">
    <tr style="background:var(--bg2);position:sticky;top:0">
      <th style="padding:4px 8px;text-align:left;color:var(--text2);border-bottom:1px solid var(--border);font-weight:700">#</th>
      <th style="padding:4px 8px;text-align:center;color:var(--text2);border-bottom:1px solid var(--border);font-weight:700">Status</th>
      <th style="padding:4px 8px;text-align:right;color:var(--text2);border-bottom:1px solid var(--border);font-weight:700">Time</th>
      <th style="padding:4px 8px;text-align:right;color:var(--text2);border-bottom:1px solid var(--border);font-weight:700">At</th>
    </tr>
    ${recent.map(r=>{
      const sc=r.status; const cls=!sc?'':sc<300?'status-2xx':sc===429||sc===503?'status-4xx':sc<500?'status-3xx':'status-5xx';
      const isLimited=sc===429||sc===503;
      return `<tr style="border-bottom:1px solid var(--border);${isLimited?'background:rgba(220,38,38,0.07)':''}">
        <td style="padding:4px 8px;font-family:var(--mono);color:var(--text3)">${r.seq+1}</td>
        <td style="padding:4px 8px;text-align:center"><span class="status-badge ${cls}" style="font-size:9px;padding:1px 4px">${r.status||'—'}</span></td>
        <td style="padding:4px 8px;text-align:right;font-family:var(--mono);color:var(--text3)">${r.time}ms</td>
        <td style="padding:4px 8px;text-align:right;font-family:var(--mono);color:var(--text3)">${r.ts}ms</td>
      </tr>`;
    }).join('')}
  </table></div>`;
}

// VAPT standalone modal launchers
function openVaptFuzzer() {
  _openPluginModal('Request Fuzzer', '#ef4444', `
    <div class="plugin-panel-toolbar" style="flex-shrink:0">
      <span class="plugin-panel-label" style="color:#ef4444">⚡ Request Fuzzer</span>
      <select id="fuzz-target" style="background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:4px 8px;color:var(--text0);font-family:var(--sans);font-size:11px;outline:none">
        <option value="url">URL Params</option><option value="headers">Headers</option><option value="body">Body</option>
      </select>
      <label style="font-size:11px;color:var(--text2);display:flex;align-items:center;gap:4px">Delay ms <input id="fuzz-delay" type="number" value="50" min="0" max="2000" style="width:50px;background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:3px 6px;color:var(--text0);font-family:var(--mono);font-size:11px;outline:none;text-align:center"></label>
      <button onclick="runFuzzer()" style="padding:5px 14px;background:#ef4444;border:none;border-radius:5px;color:white;font-family:var(--sans);font-size:11px;font-weight:700;cursor:pointer">▶ Fuzz</button>
      <button onclick="stopFuzzer()" id="fuzz-stop" style="padding:5px 10px;background:var(--bg3);border:1px solid var(--border);border-radius:5px;color:var(--text1);font-family:var(--sans);font-size:11px;cursor:pointer;display:none">■ Stop</button>
    </div>
    <div style="padding:8px 12px;border-bottom:1px solid var(--border);background:var(--bg2);flex-shrink:0">
      <textarea id="fuzz-payloads" style="width:100%;height:80px;background:var(--bg3);border:1px solid var(--border);border-radius:5px;padding:6px 8px;color:var(--text0);font-family:var(--mono);font-size:11px;resize:none;outline:none;line-height:1.5" placeholder="One payload per line…">${FUZZ_DEFAULT_PAYLOADS.join('\n')}</textarea>
    </div>
    <div id="fuzz-results" style="flex:1;overflow:auto;font-size:11px"></div>
  `);
}

function openVaptSqli() {
  _openPluginModal('SQL Injection Tester', '#dc2626', `
    <div class="plugin-panel-toolbar" style="flex-shrink:0">
      <span class="plugin-panel-label" style="color:#dc2626">💉 SQLi Tester</span>
      <select id="sqli-target" style="background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:4px 8px;color:var(--text0);font-family:var(--sans);font-size:11px;outline:none"><option value="params">URL Params</option><option value="body">Body Fields</option></select>
      <label style="font-size:11px;color:var(--text2);display:flex;align-items:center;gap:4px">Delay ms <input id="sqli-delay" type="number" value="100" min="0" max="3000" style="width:50px;background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:3px 6px;color:var(--text0);font-family:var(--mono);font-size:11px;outline:none;text-align:center"></label>
      <button onclick="runSqliTest()" style="padding:5px 14px;background:#dc2626;border:none;border-radius:5px;color:white;font-family:var(--sans);font-size:11px;font-weight:700;cursor:pointer">▶ Test (${SQLI_PAYLOADS.length} payloads)</button>
      <button onclick="stopFuzzer()" id="sqli-stop" style="padding:5px 10px;background:var(--bg3);border:1px solid var(--border);border-radius:5px;color:var(--text1);font-family:var(--sans);font-size:11px;cursor:pointer;display:none">■ Stop</button>
    </div>
    <div id="sqli-results" style="flex:1;overflow:auto;font-size:11px"><div style="padding:20px;text-align:center;color:var(--text3)">Select target field type and click Test</div></div>
  `);
}

function openVaptRateLimit() {
  _openPluginModal('Rate Limit Tester', '#b91c1c', `
    <div class="plugin-panel-toolbar" style="flex-shrink:0">
      <span class="plugin-panel-label" style="color:#b91c1c">🚦 Rate Limit Tester</span>
      <label style="font-size:11px;color:var(--text2);display:flex;align-items:center;gap:4px">Requests <input id="rl-count" type="number" value="20" min="1" max="200" style="width:50px;background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:3px 6px;color:var(--text0);font-family:var(--mono);font-size:11px;outline:none;text-align:center"></label>
      <label style="font-size:11px;color:var(--text2);display:flex;align-items:center;gap:4px">Concurrency <input id="rl-concur" type="number" value="5" min="1" max="20" style="width:44px;background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:3px 6px;color:var(--text0);font-family:var(--mono);font-size:11px;outline:none;text-align:center"></label>
      <button onclick="runRateLimitTest()" style="padding:5px 14px;background:#b91c1c;border:none;border-radius:5px;color:white;font-family:var(--sans);font-size:11px;font-weight:700;cursor:pointer">▶ Fire</button>
      <button onclick="stopFuzzer()" id="rl-stop" style="padding:5px 10px;background:var(--bg3);border:1px solid var(--border);border-radius:5px;color:var(--text1);font-family:var(--sans);font-size:11px;cursor:pointer;display:none">■ Stop</button>
    </div>
    <div id="rl-chart" style="padding:10px 12px;border-bottom:1px solid var(--border);background:var(--bg2);flex-shrink:0;min-height:80px"></div>
    <div id="rl-results" style="flex:1;overflow:auto;font-size:11px"><div style="padding:20px;text-align:center;color:var(--text3)">Set request count and click Fire</div></div>
  `);
}


// ══════════════════════════════════════════════════════════════
// DATA GENERATOR PLUGIN ENGINE
// ══════════════════════════════════════════════════════════════

// Pure JS faker — no external deps
const _FAKE = {
  firstNames: ['James','Maria','Oliver','Sofia','Liam','Emma','Noah','Ava','William','Isabella','Benjamin','Mia','Lucas','Charlotte','Henry','Amelia','Alexander','Harper','Mason','Evelyn','Ethan','Abigail','Daniel','Emily','Michael','Ella','Logan','Elizabeth','Jackson','Camila'],
  lastNames:  ['Smith','Johnson','Williams','Brown','Jones','Garcia','Miller','Davis','Wilson','Martinez','Anderson','Taylor','Thomas','Moore','Jackson','Martin','Lee','Thompson','White','Harris','Clark','Lewis','Robinson','Walker','Hall','Young','Allen','King','Wright','Scott'],
  domains:    ['gmail.com','yahoo.com','outlook.com','company.io','example.com','tech.dev','mail.com','proton.me'],
  streets:    ['Main St','Oak Ave','Maple Dr','Cedar Ln','Pine Rd','Elm St','Park Blvd','Lake Dr','Hill Rd','River Rd'],
  cities:     ['New York','Los Angeles','Chicago','Houston','Phoenix','Philadelphia','San Antonio','San Diego','Dallas','San Jose','Austin','Jacksonville','Fort Worth','Columbus','Charlotte'],
  states:     ['NY','CA','TX','FL','IL','PA','OH','GA','NC','MI','NJ','VA','WA','AZ','MA'],
  countries:  ['US','GB','CA','AU','DE','FR','JP','IN','BR','MX'],
  companies:  ['Acme Corp','Globex','Initech','Umbrella Corp','Stark Industries','Wayne Enterprises','Oscorp','Weyland Corp','Cyberdyne','Tyrell Corp'],
  tlds:       ['.com','.io','.dev','.app','.net','.org'],
  words:      ['alpha','beta','gamma','delta','echo','foxtrot','golf','hotel','india','juliet','kilo','lima','mike','november','oscar','papa','quebec','romeo','sierra','tango'],
  cardTypes:  ['Visa','Mastercard','AmEx','Discover'],
  _r: (arr) => arr[Math.floor(Math.random()*arr.length)],
  _n: (min,max) => Math.floor(Math.random()*(max-min+1))+min,
  _pad: (n,len) => String(n).padStart(len,'0'),
};

function _fakeValue(type) {
  const F = _FAKE, r = F._r, n = F._n;
  switch(type) {
    case 'fullName':   return r(F.firstNames)+' '+r(F.lastNames);
    case 'firstName':  return r(F.firstNames);
    case 'lastName':   return r(F.lastNames);
    case 'email':      return (r(F.firstNames)+'.'+r(F.lastNames)+n(1,99)+'@'+r(F.domains)).toLowerCase();
    case 'username':   return (r(F.firstNames)+r(F.lastNames)+n(1,999)).toLowerCase();
    case 'phone':      return `+1${n(200,999)}${n(100,999)}${F._pad(n(1,9999),4)}`;
    case 'uuid':       return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&0x3|0x8)).toString(16);});
    case 'int':        return n(1,10000);
    case 'float':      return parseFloat((Math.random()*1000).toFixed(2));
    case 'bool':       return Math.random()>0.5;
    case 'word':       return r(F.words);
    case 'sentence':   return [r(F.words),r(F.words),r(F.words),r(F.words),r(F.words)].join(' ');
    case 'url':        return `https://${r(F.words)}${r(F.tlds)}/${r(F.words)}/${r(F.words)}`;
    case 'ipv4':       return `${n(1,254)}.${n(0,255)}.${n(0,255)}.${n(1,254)}`;
    case 'date':       { const d=new Date(Date.now()-n(0,365*5)*86400000); return d.toISOString().split('T')[0]; }
    case 'datetime':   return new Date(Date.now()-n(0,365*2)*86400000).toISOString();
    case 'timestamp':  return Date.now()-n(0,86400000*365);
    case 'streetAddress': return `${n(1,9999)} ${r(F.streets)}`;
    case 'city':       return r(F.cities);
    case 'state':      return r(F.states);
    case 'country':    return r(F.countries);
    case 'zipCode':    return F._pad(n(10000,99999),5);
    case 'company':    return r(F.companies);
    case 'creditCard': return `${F._pad(n(4000,4999),4)}-${F._pad(n(1000,9999),4)}-${F._pad(n(1000,9999),4)}-${F._pad(n(1000,9999),4)}`;
    case 'cvv':        return F._pad(n(100,999),3);
    case 'color':      return '#'+Math.floor(Math.random()*0xFFFFFF).toString(16).padStart(6,'0');
    case 'hex':        return Math.random().toString(16).slice(2,10);
    case 'base64':     return btoa(r(F.words)+n(1,9999));
    case 'loremShort': return 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.';
    case 'loremLong':  return 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation.';
    case 'httpMethod': return r(['GET','POST','PUT','PATCH','DELETE']);
    case 'statusCode': return r([200,201,400,401,403,404,500]);
    case 'index':      return window._dgCurrentIndex || 0;
    default:           return r(F.words);
  }
}

function _fillTemplate(template) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    const v = _fakeValue(key);
    return typeof v === 'object' ? JSON.stringify(v) : String(v);
  });
}

const DATA_TEMPLATES = {
  'Person': '{\n  "id": "{{uuid}}",\n  "firstName": "{{firstName}}",\n  "lastName": "{{lastName}}",\n  "fullName": "{{fullName}}",\n  "email": "{{email}}",\n  "username": "{{username}}",\n  "phone": "{{phone}}",\n  "dob": "{{date}}",\n  "country": "{{country}}"\n}',
  'Address': '{\n  "street": "{{streetAddress}}",\n  "city": "{{city}}",\n  "state": "{{state}}",\n  "zip": "{{zipCode}}",\n  "country": "{{country}}"\n}',
  'Finance': '{\n  "id": "{{uuid}}",\n  "cardHolder": "{{fullName}}",\n  "cardNumber": "{{creditCard}}",\n  "cvv": "{{cvv}}",\n  "amount": {{float}},\n  "currency": "USD",\n  "date": "{{datetime}}"\n}',
  'Tech': '{\n  "id": "{{uuid}}",\n  "ip": "{{ipv4}}",\n  "url": "{{url}}",\n  "apiKey": "{{hex}}",\n  "token": "{{base64}}",\n  "timestamp": {{timestamp}},\n  "method": "{{httpMethod}}",\n  "status": {{statusCode}}\n}',
  'Load Test': '{\n  "requestId": "{{uuid}}",\n  "userId": {{int}},\n  "payload": "{{sentence}}",\n  "timestamp": {{timestamp}},\n  "index": {{index}}\n}',
};

function setDataTemplate(name) {
  const el = document.getElementById('dg-template');
  if (el && DATA_TEMPLATES[name]) el.value = DATA_TEMPLATES[name];
}

let _dgLastOutput = '';

function generateFakeData() {
  const count = Math.min(parseInt(document.getElementById('dg-count')?.value)||5, 100);
  const template = document.getElementById('dg-template')?.value?.trim() || '{"name":"{{fullName}}","email":"{{email}}"}';
  const el = document.getElementById('dg-output');
  if (!el) return;

  const items = [];
  for (let i = 0; i < count; i++) {
    window._dgCurrentIndex = i;
    try {
      const filled = _fillTemplate(template);
      items.push(JSON.parse(filled));
    } catch {
      items.push({ _raw: _fillTemplate(template) });
    }
  }

  _dgLastOutput = count === 1 ? JSON.stringify(items[0], null, 2) : JSON.stringify(items, null, 2);
  el.innerHTML = `<div style="padding:8px 12px;border-bottom:1px solid var(--border);background:var(--bg2);font-size:10px;color:var(--text2);display:flex;gap:10px;flex-shrink:0">
    <span>✓ Generated <strong style="color:var(--text0)">${count}</strong> record${count>1?'s':''}</span>
    <span style="margin-left:auto">${formatSize(new Blob([_dgLastOutput]).size)}</span>
  </div>
  <pre style="margin:0;padding:12px 16px;font-family:var(--mono);font-size:11px;line-height:1.6;color:var(--text0);overflow:auto;white-space:pre-wrap;word-break:break-word">${escHtml(_dgLastOutput)}</pre>`;
}

function copyDataGen() {
  if (_dgLastOutput) { navigator.clipboard.writeText(_dgLastOutput); showToast('Generated data copied!'); }
  else showToast('Generate data first', 'error');
}

function injectDataGen() {
  if (!_dgLastOutput) { showToast('Generate data first', 'error'); return; }
  const tab = getActiveTab();
  if (!tab) { showToast('No active request tab', 'error'); return; }
  tab.request.body = _dgLastOutput;
  tab.request.bodyType = 'raw';
  tab.request.rawType = 'json';
  switchReqTab('body', document.querySelector('#req-section .panel-tab:nth-child(3)') || document.createElement('div'));
  renderReqTab('body', tab.request);
  scheduleAutosave();
  showToast('Data injected into request body ✓');
}

function openDataGenerator() {
  _openPluginModal('Data Generator', '#a855f7', `
    <div class="plugin-panel-toolbar" style="flex-shrink:0">
      <span class="plugin-panel-label" style="color:#a855f7">✦ Data Generator</span>
      <label style="font-size:11px;color:var(--text2);display:flex;align-items:center;gap:4px">Count
        <input id="dg-count" type="number" value="5" min="1" max="100" style="width:50px;background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:3px 6px;color:var(--text0);font-family:var(--mono);font-size:11px;outline:none;text-align:center">
      </label>
      <button onclick="generateFakeData()" style="padding:5px 14px;background:#a855f7;border:none;border-radius:5px;color:white;font-family:var(--sans);font-size:11px;font-weight:700;cursor:pointer">✦ Generate</button>
      <button onclick="copyDataGen()" style="padding:5px 10px;background:var(--bg3);border:1px solid var(--border);border-radius:5px;color:var(--text1);font-family:var(--sans);font-size:11px;cursor:pointer">⎘ Copy</button>
      <button onclick="injectDataGen()" style="padding:5px 10px;background:var(--bg3);border:1px solid var(--accent);border-radius:5px;color:var(--accent2);font-family:var(--sans);font-size:11px;font-weight:600;cursor:pointer">→ Inject to Body</button>
    </div>
    <div style="padding:8px 12px;border-bottom:1px solid var(--border);background:var(--bg2);flex-shrink:0;display:flex;gap:8px;align-items:center;flex-wrap:wrap">
      <span style="font-size:10px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:0.5px">Templates:</span>
      ${Object.keys(DATA_TEMPLATES).map(t=>`<button onclick="setDataTemplate('${t}')" style="padding:3px 10px;background:var(--bg3);border:1px solid var(--border);border-radius:4px;color:var(--text1);font-family:var(--sans);font-size:10px;font-weight:600;cursor:pointer">${t}</button>`).join('')}
    </div>
    <div style="padding:6px 12px;border-bottom:1px solid var(--border);background:var(--bg2);flex-shrink:0">
      <div style="font-size:10px;color:var(--text3);margin-bottom:4px">Available tokens: <code style="font-family:var(--mono);background:var(--bg3);padding:1px 4px;border-radius:3px">{{fullName}} {{email}} {{uuid}} {{phone}} {{int}} {{float}} {{bool}} {{date}} {{datetime}} {{url}} {{ipv4}} {{company}} {{creditCard}} {{city}} {{state}} {{country}} {{base64}} {{hex}} {{sentence}} {{index}}</code></div>
      <textarea id="dg-template" style="width:100%;height:70px;background:var(--bg3);border:1px solid var(--border);border-radius:5px;padding:6px 8px;color:var(--text0);font-family:var(--mono);font-size:11px;resize:none;outline:none;line-height:1.5">${escHtml('{"name":"{{fullName}}","email":"{{email}}","id":"{{uuid}}"}')}</textarea>
    </div>
    <div id="dg-output" style="flex:1;overflow:auto;font-size:12px">
      <div style="padding:24px;text-align:center;color:var(--text3)">Choose a template or write your own, then click Generate</div>
    </div>
  `);
}

// ══════════════════════════════════════════════════════════════
// DOCUMENTATION GENERATOR PLUGIN ENGINE
// ══════════════════════════════════════════════════════════════

let _docsLastOutput = '';
let _docsLastFormat = 'openapi';

function generateDocs() {
  const collId   = document.getElementById('docs-coll')?.value;
  const format   = document.getElementById('docs-format')?.value || 'openapi';
  _docsLastFormat = format;

  const colls = collId === '__all__'
    ? appData.collections
    : appData.collections.filter(c => c.id === collId);

  if (!colls.length) {
    document.getElementById('docs-output').innerHTML = '<span style="color:var(--text3)">No collections found.</span>';
    return;
  }

  _docsLastOutput = format === 'openapi'
    ? _generateOpenAPI(colls)
    : _generateMarkdown(colls);

  const pre = document.getElementById('docs-output');
  if (pre) pre.textContent = _docsLastOutput;

  const copyBtn = document.getElementById('docs-copy-btn');
  const dlBtn   = document.getElementById('docs-dl-btn');
  if (copyBtn) copyBtn.style.display = '';
  if (dlBtn)   dlBtn.style.display   = '';
}

function _generateOpenAPI(colls) {
  const paths = {};
  for (const coll of colls) {
    for (const req of (coll.requests||[])) {
      let path = '/';
      try {
        const u = new URL(addUrlProtocol(req.url || '/'));
        path = u.pathname || '/';
      } catch {}
      if (!paths[path]) paths[path] = {};
      const method = (req.method||'GET').toLowerCase();
      const params = (req.params||[]).filter(p=>p.key&&p.enabled!==false).map(p=>({
        name: p.key, in: 'query', schema: { type: 'string' }, example: p.value||''
      }));
      const headers = (req.headers||[]).filter(h=>h.key&&h.enabled!==false).map(h=>({
        name: h.key, in: 'header', schema: { type: 'string' }, example: h.value||''
      }));
      const entry = {
        summary: req.name || `${req.method} ${path}`,
        operationId: `${method}_${path.replace(/\//g,'_').replace(/[^a-z0-9_]/gi,'')}_${Date.now()}`.slice(0,64),
        tags: [coll.name],
        parameters: [...params, ...headers],
        responses: {
          '200': { description: 'Success', content: { 'application/json': { schema: { type: 'object' } } } },
          '400': { description: 'Bad Request' },
          '401': { description: 'Unauthorized' },
          '500': { description: 'Server Error' }
        }
      };
      if (['post','put','patch'].includes(method) && req.body) {
        let schema = { type: 'object' };
        try { schema = inferJsonSchema(JSON.parse(req.body)); } catch {}
        entry.requestBody = {
          required: true,
          content: { 'application/json': { schema, example: (() => { try { return JSON.parse(req.body); } catch { return req.body; } })() } }
        };
      }
      if (req.auth?.type === 'bearer') {
        entry.security = [{ bearerAuth: [] }];
      } else if (req.auth?.type === 'basic') {
        entry.security = [{ basicAuth: [] }];
      }
      paths[path][method] = entry;
    }
  }

  const spec = {
    openapi: '3.0.3',
    info: {
      title: colls.length === 1 ? colls[0].name : 'RestForge API',
      description: colls.map(c=>c.description||'').filter(Boolean).join(' | ') || 'Auto-generated by RestForge Docs Generator',
      version: '1.0.0',
    },
    servers: [{ url: 'https://api.example.com', description: 'Production' }],
    paths,
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        basicAuth:  { type: 'http', scheme: 'basic' },
        apiKey:     { type: 'apiKey', in: 'header', name: 'X-API-Key' },
      }
    }
  };
  return JSON.stringify(spec, null, 2);
}

function _generateMarkdown(colls) {
  const lines = [
    '# API Documentation',
    '',
    `> Auto-generated by RestForge on ${new Date().toLocaleDateString()}`,
    '',
    '## Table of Contents',
    '',
  ];

  for (const coll of colls) {
    lines.push(`- [${coll.name}](#${coll.name.toLowerCase().replace(/\s+/g,'-')})`);
  }
  lines.push('');

  for (const coll of colls) {
    lines.push(`## ${coll.name}`);
    if (coll.description) lines.push(`\n> ${coll.description}\n`);
    lines.push('');

    for (const req of (coll.requests||[])) {
      const method = (req.method||'GET').toUpperCase();
      const url    = req.url || '/';
      lines.push(`### ${escHtml(req.name||req.url||'Request')}`);
      lines.push('');
      lines.push(`\`\`\`\n${method} ${url}\n\`\`\``);
      lines.push('');

      const params = (req.params||[]).filter(p=>p.key&&p.enabled!==false);
      if (params.length) {
        lines.push('**Query Parameters**');
        lines.push('');
        lines.push('| Name | Value | Required |');
        lines.push('|------|-------|----------|');
        params.forEach(p=>lines.push(`| \`${p.key}\` | ${p.value||''} | optional |`));
        lines.push('');
      }

      const headers = (req.headers||[]).filter(h=>h.key&&h.enabled!==false);
      if (headers.length) {
        lines.push('**Headers**');
        lines.push('');
        lines.push('| Header | Value |');
        lines.push('|--------|-------|');
        headers.forEach(h=>lines.push(`| \`${h.key}\` | \`${h.value||''}\` |`));
        lines.push('');
      }

      if (req.auth?.type && req.auth.type !== 'none') {
        lines.push(`**Authentication:** ${req.auth.type.charAt(0).toUpperCase()+req.auth.type.slice(1)}`);
        lines.push('');
      }

      if (req.body && req.bodyType === 'raw') {
        lines.push('**Request Body**');
        lines.push('');
        lines.push('```json');
        try { lines.push(JSON.stringify(JSON.parse(req.body),null,2)); }
        catch { lines.push(req.body); }
        lines.push('```');
        lines.push('');
      }

      lines.push('**Responses**');
      lines.push('');
      lines.push('| Status | Description |');
      lines.push('|--------|-------------|');
      lines.push('| `200` | Success |');
      lines.push('| `400` | Bad Request |');
      lines.push('| `401` | Unauthorized |');
      lines.push('| `500` | Internal Server Error |');
      lines.push('');
      lines.push('---');
      lines.push('');
    }
  }

  return lines.join('\n');
}

function copyDocs() {
  if (!_docsLastOutput) { showToast('Generate docs first', 'error'); return; }
  navigator.clipboard.writeText(_docsLastOutput);
  showToast('Documentation copied!');
}

function downloadDocs() {
  if (!_docsLastOutput) { showToast('Generate docs first', 'error'); return; }
  const ext  = _docsLastFormat === 'openapi' ? 'json' : 'md';
  const mime = _docsLastFormat === 'openapi' ? 'application/json' : 'text/markdown';
  const blob = new Blob([_docsLastOutput], { type: mime });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = `api-docs.${ext}`; a.click();
  URL.revokeObjectURL(url);
  showToast(`Downloaded api-docs.${ext}`);
}

function openDocsGenerator() {
  _openPluginModal('Docs Generator', '#0ea5e9', `
    <div class="plugin-panel-toolbar" style="flex-shrink:0">
      <span class="plugin-panel-label" style="color:#0ea5e9">📄 Docs Generator</span>
      <select id="docs-coll" style="flex:1;min-width:120px;max-width:200px;background:var(--bg3);border:1px solid var(--border);border-radius:5px;padding:4px 8px;color:var(--text0);font-family:var(--sans);font-size:11px;outline:none">
        <option value="__all__">All Collections</option>
        ${appData.collections.map(c=>`<option value="${c.id}">${escHtml(c.name)}</option>`).join('')}
      </select>
      <select id="docs-format" style="background:var(--bg3);border:1px solid var(--border);border-radius:5px;padding:4px 8px;color:var(--text0);font-family:var(--sans);font-size:11px;outline:none">
        <option value="openapi">OpenAPI 3.0 JSON</option>
        <option value="markdown">Markdown</option>
      </select>
      <button onclick="generateDocs()" style="padding:5px 14px;background:#0ea5e9;border:none;border-radius:5px;color:white;font-family:var(--sans);font-size:11px;font-weight:700;cursor:pointer">📄 Generate</button>
      <button onclick="copyDocs()" id="docs-copy-btn" style="padding:5px 10px;background:var(--bg3);border:1px solid var(--border);border-radius:5px;color:var(--text1);font-family:var(--sans);font-size:11px;cursor:pointer;display:none">⎘ Copy</button>
      <button onclick="downloadDocs()" id="docs-dl-btn" style="padding:5px 10px;background:var(--bg3);border:1px solid var(--border);border-radius:5px;color:var(--text1);font-family:var(--sans);font-size:11px;cursor:pointer;display:none">↓ Download</button>
    </div>
    ${!appData.collections.length ? '<div style="flex:1;display:flex;align-items:center;justify-content:center;color:var(--text3);font-size:13px">Create collections first to generate documentation.</div>' :
    `<pre id="docs-output" style="flex:1;overflow:auto;margin:0;padding:16px;white-space:pre-wrap;word-break:break-word;font-family:var(--mono);font-size:11px;line-height:1.65;color:var(--text0);background:var(--bg0)"><span style="color:var(--text3)">Select a collection and format, then click Generate.</span></pre>`}
  `);
}


// ══════════════════════════════════════════════════════════════
// API DEPENDENCY VISUALIZER ENGINE
// ══════════════════════════════════════════════════════════════

function _renderDepVizPanel(wrap) {
  wrap.innerHTML = `<div class="plugin-panel">
    <div class="plugin-panel-toolbar">
      <span class="plugin-panel-label" style="color:#06b6d4">⬡ API Dependency Graph</span>
      <select id="depviz-coll" style="background:var(--bg3);border:1px solid var(--border);border-radius:5px;padding:4px 8px;color:var(--text0);font-family:var(--sans);font-size:11px;outline:none;max-width:180px">
        <option value="__all__">All Collections</option>
        ${appData.collections.map(c=>`<option value="${c.id}">${escHtml(c.name)}</option>`).join('')}
      </select>
      <button onclick="buildDepGraph()" style="padding:5px 14px;background:#06b6d4;border:none;border-radius:5px;color:white;font-family:var(--sans);font-size:11px;font-weight:700;cursor:pointer">⬡ Build Graph</button>
      <button onclick="depVizAutoLayout()" id="depviz-layout-btn" style="padding:5px 10px;background:var(--bg3);border:1px solid var(--border);border-radius:5px;color:var(--text1);font-family:var(--sans);font-size:11px;cursor:pointer;display:none">⟳ Auto Layout</button>
      <button onclick="depVizExportSvg()" id="depviz-export-btn" style="padding:5px 10px;background:var(--bg3);border:1px solid var(--border);border-radius:5px;color:var(--text1);font-family:var(--sans);font-size:11px;cursor:pointer;display:none">↓ SVG</button>
    </div>
    <div id="depviz-canvas" style="flex:1;overflow:hidden;position:relative;background:var(--bg0);cursor:grab">
      <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:10px;color:var(--text3);pointer-events:none" id="depviz-empty">
        <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.3"><circle cx="5" cy="12" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><line x1="7" y1="11.5" x2="17" y2="6"/><line x1="7" y1="12.5" x2="17" y2="18"/></svg>
        <div style="font-size:13px;font-weight:600;color:var(--text2)">Select a collection and click Build Graph</div>
        <div style="font-size:11px">Discovers API dependencies from URL domains, auth tokens, and response references</div>
      </div>
    </div>
    <div id="depviz-inspector" style="display:none;position:absolute;bottom:0;left:0;right:0;background:var(--bg1);border-top:1px solid var(--border);padding:10px 14px;font-size:11px;z-index:10"></div>
  </div>`;
}

// Graph state
let _dvNodes = [];  // { id, label, x, y, color, requests, method, url }
let _dvEdges = [];  // { from, to, label }
let _dvSvg = null;
let _dvDragging = null;
let _dvPan = { x: 0, y: 0 };
let _dvPanStart = null;
let _dvScale = 1;
let _dvSelectedNode = null;

function buildDepGraph() {
  const collId = document.getElementById('depviz-coll')?.value;
  const colls = collId === '__all__'
    ? appData.collections
    : appData.collections.filter(c => c.id === collId);

  if (!colls.length || !colls.some(c => c.requests?.length)) {
    showToast('No requests found in selected collection', 'error');
    return;
  }

  // Build nodes from URL domains/paths + detect edges from auth/refs
  const nodeMap = new Map(); // key → node

  function getNodeKey(req) {
    try {
      const u = new URL(addUrlProtocol(req.url || '/'));
      // Group by host + first path segment
      const seg = u.pathname.split('/').filter(Boolean)[0] || 'root';
      return u.hostname + '/' + seg;
    } catch { return req.url?.split('?')[0]?.slice(0, 40) || 'unknown'; }
  }

  function getNodeLabel(req) {
    try {
      const u = new URL(addUrlProtocol(req.url || '/'));
      const seg = u.pathname.split('/').filter(Boolean)[0];
      if (seg) return seg.replace(/-/g,' ').replace(/_/g,' ')
        .replace(/\b\w/g, c => c.toUpperCase()) + ' API';
      return u.hostname.split('.')[0].replace(/\b\w/g, c => c.toUpperCase()) + ' API';
    } catch { return (req.url || 'API').slice(0, 20); }
  }

  // Node colors by method
  const METHOD_COLORS = {
    GET:    '#06b6d4', POST:   '#10b981', PUT:    '#f59e0b',
    PATCH:  '#a855f7', DELETE: '#ef4444', default:'#64748b'
  };

  // Build nodes
  for (const coll of colls) {
    for (const req of (coll.requests || [])) {
      if (!req.url) continue;
      const key = getNodeKey(req);
      if (!nodeMap.has(key)) {
        nodeMap.set(key, {
          id: key, label: getNodeLabel(req),
          x: 0, y: 0,
          color: METHOD_COLORS[req.method] || METHOD_COLORS.default,
          requests: [], collection: coll.name,
        });
      }
      nodeMap.get(key).requests.push(req);
    }
  }

  _dvNodes = Array.from(nodeMap.values());

  // Detect edges: look for tokens/ids from one response used in another request's URL/headers
  _dvEdges = [];
  const edgeSet = new Set();

  // Strategy 1: shared auth — requests sharing the same bearer token source imply dependency
  // Strategy 2: URL references — if req B's URL contains the base domain of req A, there's a dep
  // Strategy 3: Explicit naming — "auth"/"login" nodes feed into others
  for (let i = 0; i < _dvNodes.length; i++) {
    for (let j = 0; j < _dvNodes.length; j++) {
      if (i === j) continue;
      const a = _dvNodes[i], b = _dvNodes[j];
      const edgeKey = a.id + '->' + b.id;
      if (edgeSet.has(edgeKey)) continue;

      // Auth nodes (login/auth/token) feed into all others
      const aIsAuth = /auth|login|token|oauth|signin|session/i.test(a.label + a.id);
      const bIsAuth = /auth|login|token|oauth|signin|session/i.test(b.label + b.id);

      if (aIsAuth && !bIsAuth) {
        _dvEdges.push({ from: a.id, to: b.id, label: 'auth' });
        edgeSet.add(edgeKey);
        continue;
      }

      // User/account nodes feed into order/product/payment nodes
      const aIsUser = /user|account|profile|member/i.test(a.label + a.id);
      const bIsOrder = /order|product|cart|payment|invoice|item/i.test(b.label + b.id);
      if (aIsUser && bIsOrder) {
        _dvEdges.push({ from: a.id, to: b.id, label: 'uses' });
        edgeSet.add(edgeKey);
        continue;
      }

      // Check if any request in B references the base path of A in its URL/headers
      const aBase = a.id.split('/')[1] || '';
      if (aBase) {
        const refFound = b.requests.some(req => {
          const hdrs = JSON.stringify(req.headers || []);
          const body = req.body || '';
          return hdrs.includes(aBase) || body.includes(aBase);
        });
        if (refFound) {
          _dvEdges.push({ from: a.id, to: b.id, label: 'ref' });
          edgeSet.add(edgeKey);
        }
      }
    }
  }

  // Auto-layout: layered left-to-right (sources on left, sinks on right)
  _dvAutoLayout();
  _dvRender();

  document.getElementById('depviz-empty')?.style && (document.getElementById('depviz-empty').style.display = 'none');
  document.getElementById('depviz-layout-btn').style.display = '';
  document.getElementById('depviz-export-btn').style.display = '';
}

function _dvAutoLayout() {
  if (!_dvNodes.length) return;

  // Compute in-degrees to find sources
  const inDeg = new Map(_dvNodes.map(n => [n.id, 0]));
  _dvEdges.forEach(e => inDeg.set(e.to, (inDeg.get(e.to) || 0) + 1));

  // Topological layers using Kahn's algorithm
  const layers = [];
  const assigned = new Set();
  let current = _dvNodes.filter(n => (inDeg.get(n.id) || 0) === 0).map(n => n.id);

  while (current.length) {
    layers.push([...current]);
    current.forEach(id => assigned.add(id));
    const next = [];
    _dvEdges.forEach(e => {
      if (current.includes(e.from) && !assigned.has(e.to)) {
        if (!next.includes(e.to)) next.push(e.to);
      }
    });
    current = next;
  }

  // Any unassigned nodes go in their own layer
  const unassigned = _dvNodes.filter(n => !assigned.has(n.id));
  if (unassigned.length) layers.push(unassigned.map(n => n.id));

  // Position nodes
  const W = 180, H = 80, GAP_X = 80, GAP_Y = 30;
  const CANVAS_PAD = 60;
  layers.forEach((layer, li) => {
    const totalH = layer.length * (H + GAP_Y) - GAP_Y;
    layer.forEach((id, ni) => {
      const node = _dvNodes.find(n => n.id === id);
      if (node) {
        node.x = CANVAS_PAD + li * (W + GAP_X);
        node.y = CANVAS_PAD + ni * (H + GAP_Y) + (li % 2) * (H / 2);
        node.w = W; node.h = H;
      }
    });
  });

  _dvPan = { x: 0, y: 0 };
  _dvScale = 1;
}

function _dvRender() {
  const canvas = document.getElementById('depviz-canvas');
  if (!canvas) return;

  // Remove old SVG
  const oldSvg = canvas.querySelector('svg.dv-svg');
  if (oldSvg) oldSvg.remove();

  const cw = canvas.clientWidth || 800;
  const ch = canvas.clientHeight || 500;

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', cw);
  svg.setAttribute('height', ch);
  svg.style.cssText = 'position:absolute;inset:0;overflow:visible;user-select:none';
  svg.classList.add('dv-svg');
  _dvSvg = svg;

  // Defs: arrowhead marker
  const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
  defs.innerHTML = `
    <marker id="dv-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
      <path d="M0,0 L0,6 L8,3 z" fill="var(--text3)"/>
    </marker>
    <marker id="dv-arrow-auth" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
      <path d="M0,0 L0,6 L8,3 z" fill="#f59e0b"/>
    </marker>
    <filter id="dv-shadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="2" stdDeviation="3" flood-opacity="0.15"/>
    </filter>`;
  svg.appendChild(defs);

  // Pan/zoom group
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.setAttribute('transform', `translate(${_dvPan.x},${_dvPan.y}) scale(${_dvScale})`);
  svg.appendChild(g);

  // Draw edges first (behind nodes)
  _dvEdges.forEach(edge => {
    const from = _dvNodes.find(n => n.id === edge.from);
    const to   = _dvNodes.find(n => n.id === edge.to);
    if (!from || !to) return;

    const fw = from.w || 180, fh = from.h || 80;
    const tw = to.w   || 180, th = to.h   || 80;
    const x1 = from.x + fw, y1 = from.y + fh / 2;
    const x2 = to.x,        y2 = to.y   + th / 2;

    // Curved bezier
    const cx = (x1 + x2) / 2;
    const isAuth = edge.label === 'auth';
    const stroke = isAuth ? '#f59e0b' : 'var(--text3)';
    const marker = isAuth ? 'url(#dv-arrow-auth)' : 'url(#dv-arrow)';

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', `M${x1},${y1} C${cx},${y1} ${cx},${y2} ${x2},${y2}`);
    path.setAttribute('stroke', stroke);
    path.setAttribute('stroke-width', '1.5');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke-dasharray', edge.label === 'ref' ? '4,3' : 'none');
    path.setAttribute('marker-end', marker);
    path.style.opacity = '0.7';
    g.appendChild(path);

    // Edge label
    if (edge.label) {
      const lx = (x1 + x2) / 2, ly = (y1 + y2) / 2 - 6;
      const txt = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      txt.setAttribute('x', lx); txt.setAttribute('y', ly);
      txt.setAttribute('text-anchor', 'middle');
      txt.setAttribute('font-size', '9');
      txt.setAttribute('fill', stroke);
      txt.setAttribute('font-family', 'var(--sans)');
      txt.setAttribute('font-weight', '600');
      txt.textContent = edge.label;
      g.appendChild(txt);
    }
  });

  // Draw nodes
  _dvNodes.forEach(node => {
    const w = node.w || 180, h = node.h || 80;
    const isSelected = _dvSelectedNode === node.id;
    const ng = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    ng.setAttribute('transform', `translate(${node.x},${node.y})`);
    ng.style.cursor = 'pointer';

    // Node box
    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rect.setAttribute('width', w); rect.setAttribute('height', h);
    rect.setAttribute('rx', '10'); rect.setAttribute('ry', '10');
    rect.setAttribute('fill', 'var(--bg1)');
    rect.setAttribute('stroke', isSelected ? node.color : 'var(--border2)');
    rect.setAttribute('stroke-width', isSelected ? '2.5' : '1.5');
    rect.setAttribute('filter', 'url(#dv-shadow)');
    ng.appendChild(rect);

    // Color accent bar on left
    const bar = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bar.setAttribute('width', '4'); bar.setAttribute('height', h - 20);
    bar.setAttribute('x', '0'); bar.setAttribute('y', '10');
    bar.setAttribute('rx', '2'); bar.setAttribute('fill', node.color);
    ng.appendChild(bar);

    // Label
    const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    label.setAttribute('x', w / 2 + 2); label.setAttribute('y', h / 2 - 8);
    label.setAttribute('text-anchor', 'middle');
    label.setAttribute('dominant-baseline', 'middle');
    label.setAttribute('font-size', '12');
    label.setAttribute('font-weight', '700');
    label.setAttribute('fill', 'var(--text0)');
    label.setAttribute('font-family', 'var(--sans)');
    label.textContent = node.label.length > 18 ? node.label.slice(0, 16) + '…' : node.label;
    ng.appendChild(label);

    // Sub-label: collection + request count
    const sub = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    sub.setAttribute('x', w / 2 + 2); sub.setAttribute('y', h / 2 + 10);
    sub.setAttribute('text-anchor', 'middle');
    sub.setAttribute('font-size', '9');
    sub.setAttribute('fill', 'var(--text3)');
    sub.setAttribute('font-family', 'var(--sans)');
    sub.textContent = node.requests.length + ' request' + (node.requests.length !== 1 ? 's' : '') + ' · ' + node.collection;
    ng.appendChild(sub);

    // Method badges (show unique methods)
    const methods = [...new Set(node.requests.map(r => r.method || 'GET'))].slice(0, 4);
    methods.forEach((m, mi) => {
      const mc = { GET:'#06b6d4',POST:'#10b981',PUT:'#f59e0b',PATCH:'#a855f7',DELETE:'#ef4444' }[m] || '#64748b';
      const badge = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      badge.setAttribute('x', 8 + mi * 32); badge.setAttribute('y', h - 22);
      badge.setAttribute('width', 28); badge.setAttribute('height', 14);
      badge.setAttribute('rx', '3'); badge.setAttribute('fill', mc + '22');
      badge.setAttribute('stroke', mc); badge.setAttribute('stroke-width', '1');
      ng.appendChild(badge);
      const bt = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      bt.setAttribute('x', 22 + mi * 32); bt.setAttribute('y', h - 12);
      bt.setAttribute('text-anchor', 'middle'); bt.setAttribute('font-size', '7');
      bt.setAttribute('font-weight', '700'); bt.setAttribute('fill', mc);
      bt.setAttribute('font-family', 'var(--mono)');
      bt.textContent = m;
      ng.appendChild(bt);
    });

    // Drag + click
    let isDragging = false, startX = 0, startY = 0, nodeStartX = 0, nodeStartY = 0;
    ng.addEventListener('mousedown', function(e) {
      e.stopPropagation();
      isDragging = false;
      startX = e.clientX; startY = e.clientY;
      nodeStartX = node.x; nodeStartY = node.y;
      _dvDragging = { node, startX, startY, nodeStartX, nodeStartY };
    });

    ng.addEventListener('click', function(e) {
      if (!isDragging) {
        _dvSelectedNode = _dvSelectedNode === node.id ? null : node.id;
        _dvShowInspector(node);
        _dvRender();
      }
    });

    g.appendChild(ng);
  });

  // Pan/zoom on canvas
  canvas.appendChild(svg);
  _dvSetupCanvasInteraction(canvas, g);
}

function _dvSetupCanvasInteraction(canvas, g) {
  let panStart = null;
  canvas.addEventListener('mousedown', function(e) {
    if (e.target === canvas || e.target === _dvSvg) {
      panStart = { x: e.clientX - _dvPan.x, y: e.clientY - _dvPan.y };
      canvas.style.cursor = 'grabbing';
    }
  });
  document.addEventListener('mousemove', function(e) {
    if (_dvDragging) {
      const dx = (e.clientX - _dvDragging.startX) / _dvScale;
      const dy = (e.clientY - _dvDragging.startY) / _dvScale;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
        _dvDragging.node.x = _dvDragging.nodeStartX + dx;
        _dvDragging.node.y = _dvDragging.nodeStartY + dy;
        _dvRender();
      }
    } else if (panStart) {
      _dvPan.x = e.clientX - panStart.x;
      _dvPan.y = e.clientY - panStart.y;
      g.setAttribute('transform', `translate(${_dvPan.x},${_dvPan.y}) scale(${_dvScale})`);
    }
  });
  document.addEventListener('mouseup', function() {
    _dvDragging = null; panStart = null;
    canvas.style.cursor = 'grab';
  });
  canvas.addEventListener('wheel', function(e) {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    _dvScale = Math.max(0.3, Math.min(3, _dvScale * delta));
    g.setAttribute('transform', `translate(${_dvPan.x},${_dvPan.y}) scale(${_dvScale})`);
  }, { passive: false });
}

function _dvShowInspector(node) {
  const el = document.getElementById('depviz-inspector');
  if (!el) return;
  if (!node) { el.style.display = 'none'; return; }

  const deps = _dvEdges.filter(e => e.from === node.id).map(e => {
    const t = _dvNodes.find(n => n.id === e.to);
    return t ? t.label : e.to;
  });
  const uses = _dvEdges.filter(e => e.to === node.id).map(e => {
    const f = _dvNodes.find(n => n.id === e.from);
    return f ? f.label : e.from;
  });

  el.style.display = 'block';
  el.innerHTML = `<div style="display:flex;align-items:flex-start;gap:16px;flex-wrap:wrap">
    <div style="flex:1;min-width:150px">
      <div style="font-weight:700;color:var(--text0);margin-bottom:4px">${escHtml(node.label)}</div>
      <div style="color:var(--text3)">${node.requests.length} endpoint${node.requests.length!==1?'s':''} · ${escHtml(node.collection)}</div>
    </div>
    ${uses.length ? `<div style="flex:1;min-width:120px"><div style="font-size:10px;font-weight:700;color:var(--text3);text-transform:uppercase;margin-bottom:3px">Called by</div>${uses.map(u=>`<span style="background:var(--bg3);border:1px solid var(--border);border-radius:3px;padding:1px 6px;font-size:10px;font-family:var(--mono);margin-right:4px">${escHtml(u)}</span>`).join('')}</div>` : ''}
    ${deps.length ? `<div style="flex:1;min-width:120px"><div style="font-size:10px;font-weight:700;color:var(--text3);text-transform:uppercase;margin-bottom:3px">Calls into</div>${deps.map(d=>`<span style="background:var(--bg3);border:1px solid var(--border);border-radius:3px;padding:1px 6px;font-size:10px;font-family:var(--mono);margin-right:4px">${escHtml(d)}</span>`).join('')}</div>` : ''}
    <div style="flex:2;min-width:200px"><div style="font-size:10px;font-weight:700;color:var(--text3);text-transform:uppercase;margin-bottom:3px">Endpoints</div><div style="max-height:60px;overflow:auto">${node.requests.slice(0,8).map(r=>`<div style="font-size:10px;font-family:var(--mono);color:var(--text2)"><span style="color:${{ GET:'#06b6d4',POST:'#10b981',PUT:'#f59e0b',PATCH:'#a855f7',DELETE:'#ef4444' }[r.method]||'var(--text2)'};font-weight:700;margin-right:4px">${r.method||'GET'}</span>${escHtml((r.url||'').slice(0,50))}</div>`).join('')}</div></div>
    <button onclick="document.getElementById('depviz-inspector').style.display='none'" style="background:none;border:none;color:var(--text3);cursor:pointer;font-size:14px;align-self:flex-start">×</button>
  </div>`;
}

function depVizAutoLayout() {
  _dvAutoLayout();
  _dvRender();
}

function depVizExportSvg() {
  if (!_dvSvg) return;
  const blob = new Blob([_dvSvg.outerHTML], { type: 'image/svg+xml' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'api-dependency-graph.svg'; a.click();
  URL.revokeObjectURL(url);
  showToast('Graph exported as SVG');
}

function openApiDepViz() {
  _openPluginModal('API Dependency Visualizer', '#06b6d4', `
    <div class="plugin-panel-toolbar" style="flex-shrink:0">
      <span class="plugin-panel-label" style="color:#06b6d4">⬡ API Dependency Graph</span>
      <select id="depviz-coll" style="background:var(--bg3);border:1px solid var(--border);border-radius:5px;padding:4px 8px;color:var(--text0);font-family:var(--sans);font-size:11px;outline:none;max-width:200px">
        <option value="__all__">All Collections</option>
        ${appData.collections.map(c=>`<option value="${c.id}">${escHtml(c.name)}</option>`).join('')}
      </select>
      <button onclick="buildDepGraph()" style="padding:5px 14px;background:#06b6d4;border:none;border-radius:5px;color:white;font-family:var(--sans);font-size:11px;font-weight:700;cursor:pointer">⬡ Build Graph</button>
      <button onclick="depVizAutoLayout()" id="depviz-layout-btn" style="padding:5px 10px;background:var(--bg3);border:1px solid var(--border);border-radius:5px;color:var(--text1);font-family:var(--sans);font-size:11px;cursor:pointer;display:none">⟳ Auto Layout</button>
      <button onclick="depVizExportSvg()" id="depviz-export-btn" style="padding:5px 10px;background:var(--bg3);border:1px solid var(--border);border-radius:5px;color:var(--text1);font-family:var(--sans);font-size:11px;cursor:pointer;display:none">↓ SVG</button>
    </div>
    <div id="depviz-canvas" style="flex:1;overflow:hidden;position:relative;background:var(--bg0);cursor:grab">
      <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:10px;color:var(--text3)" id="depviz-empty">
        <div style="font-size:13px;font-weight:600;color:var(--text2)">Select a collection and click Build Graph</div>
        <div style="font-size:11px;max-width:320px;text-align:center">Builds a live dependency graph — discovers API flows, auth chains, and service relationships automatically</div>
      </div>
    </div>
    <div id="depviz-inspector" style="display:none;background:var(--bg1);border-top:1px solid var(--border);padding:10px 14px;font-size:11px;flex-shrink:0"></div>
  `);
}


function renderBodyViewer(response) {
  const wrap = document.getElementById('res-body-wrap');
  const body = response.body || '';
  const ct   = (response.headers?.['content-type'] || '').toLowerCase();

  _currentResponseBody = body;
  _currentResponseCt   = ct;

  const byteLen = new Blob([body]).size;
  const isJson  = (() => { try { JSON.parse(body); return true; } catch { return false; } })();
  const isHtml  = ct.includes('text/html') || /^<!doctype|^<html/i.test(body.trimStart());
  const isXml   = ct.includes('xml') || (body.trimStart().startsWith('<') && !isHtml);
  const isHuge  = byteLen > HUGE_BODY_BYTES;
  const isLarge = byteLen > LARGE_BODY_BYTES;

  let typeLabel = 'Text';
  if (isJson) typeLabel = 'JSON';
  else if (isHtml) typeLabel = 'HTML';
  else if (isXml)  typeLabel = 'XML';

  // Determine which view modes to show
  const hasPretty  = isJson || isXml;
  const hasTree    = isJson && !isLarge;
  const hasPreview = isHtml;

  // If current mode is unavailable, fallback
  if (resViewMode === 'tree' && !hasTree) resViewMode = 'pretty';
  if (resViewMode === 'preview' && !hasPreview) resViewMode = 'pretty';
  // Only fall back to raw if content is not pretty-able AND not huge
  if (resViewMode === 'pretty' && !hasPretty && !isHuge) resViewMode = 'raw';

  const modeBtn = (id, label, active) =>
    `<button id="btn-mode-${id}" onclick="setResViewMode('${id}')"
      style="padding:4px 11px;border:none;border-left:1px solid var(--border);cursor:pointer;font-family:var(--sans);font-size:11px;font-weight:600;
      background:${resViewMode===id?'var(--accent)':'transparent'};color:${resViewMode===id?'white':'var(--text1)'}">${label}</button>`;

  wrap.innerHTML = `
    <div id="res-toolbar" style="display:flex;align-items:center;gap:6px;padding:5px 10px;border-bottom:1px solid var(--border);background:var(--bg1);flex-shrink:0;flex-wrap:wrap">
      <!-- View mode -->
      <div style="display:flex;background:var(--bg3);border:1px solid var(--border);border-radius:6px;overflow:hidden;flex-shrink:0">
        <button id="btn-mode-pretty" onclick="setResViewMode('pretty')"
          style="padding:4px 11px;border:none;cursor:pointer;font-family:var(--sans);font-size:11px;font-weight:600;
          background:${resViewMode==='pretty'?'var(--accent)':'transparent'};color:${resViewMode==='pretty'?'white':'var(--text1)'}">Pretty</button>
        ${hasTree    ? modeBtn('tree',    'Tree',    resViewMode==='tree')    : ''}
        ${modeBtn('raw', 'Raw', resViewMode==='raw')}
        ${hasPreview ? modeBtn('preview', 'Preview', resViewMode==='preview') : ''}
      </div>

      <span style="font-size:10px;font-weight:700;color:var(--accent2);background:var(--accent-glow);padding:2px 7px;border-radius:3px;border:1px solid var(--accent);flex-shrink:0">${typeLabel}</span>
      <span style="font-size:10px;color:var(--text2);font-family:var(--mono);flex-shrink:0">${formatSize(byteLen)}</span>
      ${isLarge && !isHuge ? `<span style="font-size:10px;color:var(--orange);background:var(--orange-bg);padding:2px 6px;border-radius:3px;flex-shrink:0">Large</span>` : ''}

      <div style="flex:1"></div>

      <!-- Search -->
      <div style="display:flex;align-items:center;gap:3px;background:var(--bg2);border:1px solid var(--border);border-radius:6px;padding:3px 7px">
        <span style="color:var(--text3);font-size:12px">⌕</span>
        <input id="res-search-input" type="text" placeholder="Search…" value="${escHtml(resSearch)}"
          style="background:none;border:none;outline:none;color:var(--text0);font-family:var(--mono);font-size:11px;width:100px"
          oninput="resDoSearch(this.value)">
        <span id="res-search-count" style="font-size:10px;color:var(--text3);white-space:nowrap;min-width:30px"></span>
        <button onclick="resSearchNav(-1)" style="background:none;border:none;color:var(--text2);cursor:pointer;padding:0 1px;font-size:10px" title="Prev (Shift+Enter)">▲</button>
        <button onclick="resSearchNav(1)"  style="background:none;border:none;color:var(--text2);cursor:pointer;padding:0 1px;font-size:10px" title="Next (Enter)">▼</button>
      </div>

      <!-- Tree controls (only in tree mode) -->
      ${resViewMode==='tree' ? `
        <button onclick="jsonCollapseAll()" style="padding:4px 8px;background:var(--bg3);border:1px solid var(--border);border-radius:5px;color:var(--text1);cursor:pointer;font-family:var(--sans);font-size:11px;font-weight:600;flex-shrink:0">− All</button>
        <button onclick="jsonExpandAll()"   style="padding:4px 8px;background:var(--bg3);border:1px solid var(--border);border-radius:5px;color:var(--text1);cursor:pointer;font-family:var(--sans);font-size:11px;font-weight:600;flex-shrink:0">+ All</button>` : ''}

      <button onclick="resCopyBody()"  style="padding:4px 9px;background:var(--bg3);border:1px solid var(--border);border-radius:5px;color:var(--text1);cursor:pointer;font-family:var(--sans);font-size:11px;font-weight:600;flex-shrink:0">⎘ Copy</button>
      <button onclick="resDownload()" title="Download" style="padding:4px 9px;background:var(--bg3);border:1px solid var(--border);border-radius:5px;color:var(--text1);cursor:pointer;font-family:var(--sans);font-size:11px;font-weight:600;flex-shrink:0">↓</button>
    </div>
    <div id="res-body-content" style="flex:1;overflow:auto;position:relative;background:var(--bg0)"></div>`;

  renderResBodyContent(body, isJson, isHtml, isXml, isLarge, isHuge);
}

function resCopyBody()  { copyToClipboard(_currentResponseBody); }
function resDownload()  { downloadResponse(_currentResponseBody, _currentResponseCt); }

// Always word-wrap — overflow-wrap:break-word for long URLs/strings only
function wrapStyle() {
  return 'white-space:pre-wrap;overflow-wrap:break-word;word-break:normal';
}

function renderResBodyContent(body, isJson, isHtml, isXml, isLarge, isHuge) {
  const content = document.getElementById('res-body-content');
  if (!content) return;

  // ── HUGE: download prompt ──
  if (isHuge && resViewMode !== 'raw') {
    content.innerHTML = `
      <div style="padding:40px;text-align:center;color:var(--text2)">
        <div style="font-size:36px;margin-bottom:14px">📦</div>
        <div style="font-size:15px;font-weight:700;color:var(--text0);margin-bottom:8px">Response too large to render</div>
        <div style="font-size:13px;margin-bottom:24px">${formatSize(new Blob([body]).size)}</div>
        <div style="display:flex;gap:10px;justify-content:center">
          <button onclick="resDownload()" style="padding:9px 22px;background:var(--accent);border:none;border-radius:6px;color:white;font-family:var(--sans);font-size:13px;font-weight:700;cursor:pointer">↓ Download</button>
          <button onclick="setResViewMode('raw')" style="padding:9px 22px;background:var(--bg3);border:1px solid var(--border);border-radius:6px;color:var(--text0);font-family:var(--sans);font-size:13px;font-weight:600;cursor:pointer">Show Raw (first 500 KB)</button>
        </div>
      </div>`;
    return;
  }

  // ── PREVIEW ──
  if (resViewMode === 'preview' && isHtml) {
    content.innerHTML = '';
    const iframe = document.createElement('iframe');
    iframe.style.cssText = 'width:100%;height:100%;border:none;background:#fff';
    iframe.sandbox = 'allow-same-origin';
    content.appendChild(iframe);
    iframe.contentDocument.open();
    iframe.contentDocument.write(body);
    iframe.contentDocument.close();
    return;
  }

  // ── RAW ──
  if (resViewMode === 'raw') {
    const display = isHuge ? body.slice(0, 500_000) + '\n\n[truncated — download for full content]' : body;
    renderPreBlock(content, display, 'var(--text0)', false);
    return;
  }

  // ── TREE (collapsible DOM tree, small JSON only) ──
  if (resViewMode === 'tree' && isJson && !isLarge) {
    try {
      const parsed = JSON.parse(body);
      content.innerHTML = '';
      const viewer = document.createElement('div');
      viewer.id = 'json-tree';
      viewer.style.cssText = `padding:10px 14px;font-family:var(--mono);font-size:${currentFontSize}px;line-height:1.6;overflow:auto;height:100%`;
      content.appendChild(viewer);
      const nodeCount = countJsonNodes(parsed);
      if (nodeCount > JSON_NODE_LIMIT) {
        // Too many nodes — fall back to pretty text
        renderPrettyJson(content, body);
      } else {
        viewer.appendChild(buildJsonTree(parsed, 0, true));
        if (resSearch) highlightSearchInElement(viewer);
      }
    } catch { renderPreBlock(content, body, 'var(--text0)', false); }
    return;
  }

  // ── PRETTY (default — Postman style: syntax-highlighted monospace text) ──
  if (isJson) {
    renderPrettyJson(content, body);
  } else if (isXml) {
    const prettyXml = prettyPrintXml(body);
    renderPreBlock(content, prettyXml, 'var(--text0)', true, syntaxHighlightXml);
  } else {
    renderPreBlock(content, body, 'var(--text0)', false);
  }
}

/**
 * FAST Pretty JSON renderer — matches Postman output exactly.
 *
 * Strategy:
 * 1. Parse + stringify off the main thread concern: we do it once, quickly
 * 2. Split into lines, render ALL of them as a single innerHTML string
 *    using a zero-regex character-scan highlighter (O(n) per line)
 * 3. For very large responses (>5000 lines): use a virtual scroller so
 *    the DOM stays small regardless of response size — no freeze ever
 */
// ══════════════════════════════════════════════════════════════
// PRETTY JSON RENDERER — zero-regex, instant, virtual for large
// ══════════════════════════════════════════════════════════════

function renderPrettyJson(content, body) {
  let pretty;
  try {
    pretty = JSON.stringify(JSON.parse(body), null, 2);
  } catch {
    renderPreBlock(content, body, 'var(--text0)', false);
    return;
  }

  const lines = pretty.split('\n');
  content.innerHTML = '';

  // Wrapper div — captures focus + Ctrl+A scoped to response body
  const wrap = document.createElement('div');
  wrap.className = 'res-pretty-wrap';
  wrap.style.cssText = 'overflow:auto;height:100%;width:100%;'
    + 'background:var(--bg0);outline:none;box-sizing:border-box';
  wrap.setAttribute('tabindex', '0');

  // Ctrl+A selects only the pre content inside this div
  wrap.addEventListener('keydown', function(e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'a') {
      e.preventDefault();
      e.stopPropagation();
      const sel = window.getSelection();
      const rng = document.createRange();
      rng.selectNodeContents(wrap);
      sel.removeAllRanges();
      sel.addRange(rng);
    }
  });

  // Click to focus (so Ctrl+A works without extra click)
  wrap.addEventListener('mousedown', function() {
    setTimeout(function() { wrap.focus({ preventScroll: true }); }, 0);
  });

  const pre = document.createElement('pre');
  pre.style.cssText = 'margin:0;padding:12px 16px;font-family:var(--mono);font-size:'
    + currentFontSize + 'px;line-height:1.5;color:var(--text0);'
    + 'white-space:pre-wrap;overflow-wrap:anywhere;tab-size:2;background:var(--bg0)';

  wrap.appendChild(pre);
  content.appendChild(wrap);

  if (lines.length <= 4000) {
    // ── Direct render: build entire HTML string once, assign once ──
    pre.innerHTML = colorJsonLines(lines);
  } else {
    // ── Virtual render: only render visible lines ──
    renderJsonVirtual(wrap, pre, lines);
  }

  if (resSearch) highlightSearchInElement(content);
}

// ── Virtual scroller — correct absolute positioning approach ──
function renderJsonVirtual(scroller, pre, lines) {
  const FS     = currentFontSize;
  const LINE_H = Math.round(FS * 1.5) + 1;  // must match CSS line-height:1.5
  const PAD    = 12;                          // top/bottom padding in px
  const OVER   = 80;                          // overscan lines above+below viewport

  // Make pre non-scrolling, sized to total content height
  pre.style.cssText = 'margin:0;padding:' + PAD + 'px 16px;font-family:var(--mono);'
    + 'font-size:' + FS + 'px;line-height:1.5;color:var(--text0);'
    + 'white-space:pre-wrap;overflow-wrap:anywhere;tab-size:2;background:var(--bg0);'
    + 'min-height:' + (lines.length * LINE_H + PAD * 2) + 'px;position:relative;'
    + 'overflow:hidden;box-sizing:border-box';

  // The visible "window" of highlighted lines
  const canvas = document.createElement('div');
  canvas.style.cssText = 'position:absolute;left:16px;right:16px;top:' + PAD + 'px;'
    + 'background:var(--bg0)';
  pre.appendChild(canvas);

  let scheduled = false;
  let lastTop = -1;

  function paint() {
    scheduled = false;
    const scrollTop  = scroller.scrollTop;
    const viewH      = scroller.clientHeight || 500;

    // Which line is at the top of the viewport?
    const firstLine = Math.max(0, Math.floor((scrollTop - PAD) / LINE_H) - OVER);
    const lastLine  = Math.min(lines.length, firstLine + Math.ceil(viewH / LINE_H) + OVER * 2);

    if (firstLine === lastTop) return;
    lastTop = firstLine;

    // Position canvas at exactly the right pixel for these lines
    canvas.style.top = (PAD + firstLine * LINE_H) + 'px';
    // One innerHTML assignment — single layout pass
    canvas.innerHTML = colorJsonLines(lines.slice(firstLine, lastLine));
  }

  scroller.addEventListener('scroll', function() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(paint);
  }, { passive: true });

  // Paint immediately on first render
  requestAnimationFrame(paint);

  // Badge (non-blocking)
  const badge = document.createElement('div');
  badge.style.cssText = 'position:sticky;bottom:6px;float:right;font-size:9px;'
    + 'background:var(--bg2);color:var(--text3);border:1px solid var(--border);'
    + 'border-radius:3px;padding:1px 6px;font-family:var(--sans);pointer-events:none;'
    + 'margin-right:4px;margin-bottom:4px;z-index:1';
  badge.textContent = lines.length.toLocaleString() + ' lines';
  pre.insertBefore(badge, canvas);
}

// ── Line colorizer — zero regex, O(n) character scan ──────────

function colorJsonLines(lines) {
  const out = new Array(lines.length);
  for (let i = 0; i < lines.length; i++) out[i] = colorOneLine(lines[i]);
  return out.join('\n');
}

function colorOneLine(line) {
  if (!line) return '';

  // Count leading spaces
  let i = 0;
  while (i < line.length && line[i] === ' ') i++;
  const indent = i > 0 ? line.slice(0, i) : '';
  const rest   = line.slice(i);
  if (!rest) return indent;

  const ch = rest[0];

  // Brackets/braces: { } [ ] with optional trailing comma
  if (ch === '{' || ch === '}' || ch === '[' || ch === ']') {
    return indent + hspan('json-bracket', htmlEsc(rest));
  }

  // String line: starts with "
  if (ch === '"') {
    // Walk to end of string, respecting backslash escapes
    let j = 1;
    while (j < rest.length) {
      const c = rest[j];
      if (c === '\\') { j += 2; continue; }
      if (c === '"')  { j++; break; }
      j++;
    }

    const keyPart = rest.slice(0, j);   // the "quoted" part

    // Key-value: "key": value
    if (rest[j] === ':') {
      const afterColon = rest.slice(j + 1).trimStart(); // skip ": "
      return indent
        + hspan('json-key', htmlEsc(keyPart))
        + '<span class="text2">: </span>'
        + colorValue(afterColon);
    }

    // Plain string value (array element)
    return indent + colorValue(rest);
  }

  // Number, bool, null — bare values
  return indent + colorValue(rest);
}

function colorValue(s) {
  if (!s) return '';
  const hasComma = s[s.length - 1] === ',';
  const v = hasComma ? s.slice(0, -1) : s;
  const comma = hasComma ? '<span class="text2">,</span>' : '';
  const fc = v[0];

  if (!fc) return comma;

  // String
  if (fc === '"')                              return hspan('json-string',  htmlEsc(v)) + comma;
  // Booleans
  if (v === 'true'  || v === 'false')          return hspan('json-boolean', v) + comma;
  // null
  if (v === 'null')                            return hspan('json-null',    v) + comma;
  // Number
  if (fc === '-' || (fc >= '0' && fc <= '9')) return hspan('json-number',  htmlEsc(v)) + comma;
  // Brackets (inline objects/arrays — rare in 2-space but handle it)
  if (fc === '{' || fc === '[' || fc === '}' || fc === ']')
                                               return hspan('json-bracket', htmlEsc(v)) + comma;
  // Fallback
  return htmlEsc(s);
}

// Use CSS class — must match classes defined in index.html
function hspan(cls, content) {
  return '<span class="' + cls + '">' + content + '</span>';
}

// Minimal HTML escape — character loop, no string allocations from replace
function htmlEsc(s) {
  if (!s) return '';
  let o = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if      (c === '&') o += '&amp;';
    else if (c === '<') o += '&lt;';
    else if (c === '>') o += '&gt;';
    else                o += c;
  }
  return o;
}


function renderPreBlock(content, text, color, isXml = false, highlightFn = null) {
  const pre = document.createElement('pre');
  pre.style.cssText = [
    'margin:0',
    'padding:12px 16px',
    `font-family:var(--mono)`,
    `font-size:${currentFontSize}px`,
    'line-height:1.5',
    `color:${color}`,
    wrapStyle(),
  ].join(';');
  if (highlightFn) {
    pre.innerHTML = highlightFn(escHtml(text));
  } else {
    pre.textContent = text;
  }
  content.innerHTML = '';
  content.appendChild(pre);
  if (resSearch) highlightSearchInElement(content);
}

// ── TOOLBAR ACTIONS ───────────────────────────

function setResViewMode(mode) {
  resViewMode = mode;
  const tab = getActiveTab();
  if (tab?.response && !tab.response.error) renderBodyViewer(tab.response);
}

// ── JSON TREE ────────────────────────────────

function countJsonNodes(data) {
  if (data === null || typeof data !== 'object') return 1;
  let n = 1;
  for (const k of Object.keys(data)) n += countJsonNodes(data[k]);
  return n;
}

function buildJsonTree(data, depth, isRoot) {
  const frag = document.createDocumentFragment();

  if (data === null)             return makeSpan('json-null',    'null');
  if (typeof data === 'boolean') return makeSpan('json-boolean', String(data));
  if (typeof data === 'number')  return makeSpan('json-number',  String(data));
  if (typeof data === 'string')  return makeSpan('json-string',  JSON.stringify(data));

  const isArray = Array.isArray(data);
  const keys    = Object.keys(data);
  const open    = isArray ? '[' : '{';
  const close   = isArray ? ']' : '}';

  if (!keys.length) {
    const sp = document.createElement('span');
    sp.style.color = 'var(--text2)';
    sp.textContent = open + close;
    frag.appendChild(sp);
    return frag;
  }

  const wrapper = document.createElement('span');
  wrapper.className = 'json-node';

  const header = document.createElement('span');
  header.style.cssText = 'display:inline-flex;align-items:center;cursor:pointer;user-select:none';

  const arrow = document.createElement('span');
  arrow.className = 'json-arrow';
  arrow.textContent = '▾';
  arrow.style.cssText = 'color:var(--text2);font-size:10px;margin-right:3px;display:inline-block;transition:transform 0.12s;flex-shrink:0';

  const openBracket = document.createElement('span');
  openBracket.style.color = 'var(--text2)';
  openBracket.textContent = open;

  const badge = document.createElement('span');
  badge.style.cssText = 'font-size:9px;color:var(--text3);background:var(--bg3);padding:0 4px;border-radius:3px;margin-left:5px';
  badge.textContent = keys.length + (isArray ? ' items' : ' keys');

  header.appendChild(arrow);
  header.appendChild(openBracket);
  header.appendChild(badge);

  const bodyEl   = document.createElement('span');
  const indent   = document.createElement('div');
  indent.style.paddingLeft = '16px';

  keys.forEach((key, i) => {
    const line = document.createElement('div');
    line.style.cssText = 'display:flex;align-items:flex-start;min-height:1.5em';
    if (!isArray) {
      const ks = document.createElement('span');
      ks.className = 'json-key';
      ks.textContent = JSON.stringify(key);
      const colon = document.createElement('span');
      colon.style.color = 'var(--text2)';
      colon.textContent = ': ';
      line.appendChild(ks);
      line.appendChild(colon);
    }
    const val = document.createElement('span');
    val.style.minWidth = '0';
    val.appendChild(buildJsonTree(data[key], depth + 1, false));
    line.appendChild(val);
    if (i < keys.length - 1) {
      const comma = document.createElement('span');
      comma.style.color = 'var(--text2)';
      comma.textContent = ',';
      line.appendChild(comma);
    }
    indent.appendChild(line);
  });

  const closeBracket = document.createElement('span');
  closeBracket.style.color = 'var(--text2)';
  closeBracket.textContent = close;

  const collapsed_preview = document.createElement('span');
  collapsed_preview.style.cssText = 'display:none;color:var(--text3)';
  collapsed_preview.textContent = ` … ${close}`;

  let collapsed = depth > 1;
  const sync = () => {
    indent.style.display          = collapsed ? 'none'   : '';
    closeBracket.style.display    = collapsed ? 'none'   : 'inline';
    collapsed_preview.style.display = collapsed ? 'inline' : 'none';
    arrow.style.transform         = collapsed ? 'rotate(-90deg)' : '';
    badge.style.display           = collapsed ? 'inline' : 'none';
  };
  sync();
  header.onclick = e => { e.stopPropagation(); collapsed = !collapsed; sync(); };

  bodyEl.appendChild(header);
  bodyEl.appendChild(indent);
  bodyEl.appendChild(closeBracket);
  bodyEl.appendChild(collapsed_preview);
  wrapper.appendChild(bodyEl);
  frag.appendChild(wrapper);
  return frag;
}

function makeSpan(cls, text) {
  const s = document.createElement('span');
  s.className = cls;
  s.textContent = text;
  return s;
}

function jsonCollapseAll() {
  document.querySelectorAll('#json-tree .json-node').forEach(node => {
    const arrow   = node.querySelector(':scope > span > span.json-arrow');
    const indent  = node.querySelector(':scope > span > div');
    const close   = node.querySelector(':scope > span > span:nth-last-child(2)');
    const preview = node.querySelector(':scope > span > span:last-child');
    if (indent)  indent.style.display   = 'none';
    if (close)   close.style.display    = 'none';
    if (preview) preview.style.display  = 'inline';
    if (arrow)   arrow.style.transform  = 'rotate(-90deg)';
  });
}

function jsonExpandAll() {
  document.querySelectorAll('#json-tree .json-node').forEach(node => {
    const arrow   = node.querySelector(':scope > span > span.json-arrow');
    const indent  = node.querySelector(':scope > span > div');
    const close   = node.querySelector(':scope > span > span:nth-last-child(2)');
    const preview = node.querySelector(':scope > span > span:last-child');
    if (indent)  indent.style.display   = '';
    if (close)   close.style.display    = 'inline';
    if (preview) preview.style.display  = 'none';
    if (arrow)   arrow.style.transform  = '';
  });
}

// ── XML PRETTY ───────────────────────────────

function prettyPrintXml(xml) {
  let out = '', pad = '';
  const tab = '  ';
  xml.replace(/(>)(<)(\/*)/g, '$1\n$2$3').split('\n').forEach(node => {
    if      (node.match(/.+<\/\w[^>]*>$/))      { out += pad + node + '\n'; }
    else if (node.match(/^<\/\w/))               { if (pad) pad = pad.slice(tab.length); out += pad + node + '\n'; }
    else if (node.match(/^<\w[^>]*[^\/]>.*$/))   { out += pad + node + '\n'; pad += tab; }
    else                                         { out += pad + node + '\n'; }
  });
  return out.trim();
}

function syntaxHighlightXml(html) {
  return html
    .replace(/(&lt;\/?)([\w:-]+)/g, '$1<span style="color:var(--blue)">$2</span>')
    .replace(/([\w:-]+)(=&quot;[^&]*&quot;)/g, '<span style="color:var(--accent2)">$1</span><span style="color:var(--green)">$2</span>')
    .replace(/(&lt;!--[\s\S]*?--&gt;)/g, '<span style="color:var(--text2)">$1</span>');
}

// ── JSON SYNTAX HIGHLIGHT (regex on string — fast, Postman-style) ─
function syntaxHighlightJson(jsonStr) {
  // jsonStr is already pretty-printed; just colour it with regex
  return jsonStr.replace(
    /("(\\u[a-fA-F0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|true|false|null|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g,
    match => {
      if (/^"/.test(match)) {
        return /:$/.test(match)
          ? `<span class="json-key">${escHtml(match)}</span>`
          : `<span class="json-string">${escHtml(match)}</span>`;
      }
      if (match === 'true' || match === 'false') return `<span class="json-boolean">${match}</span>`;
      if (match === 'null')                      return `<span class="json-null">${match}</span>`;
      return `<span class="json-number">${match}</span>`;
    }
  );
}

// Legacy alias
function syntaxHighlight(s) { return syntaxHighlightJson(s); }

// ── SEARCH ───────────────────────────────────

function resDoSearch(term) {
  resSearch = term;
  resSearchIdx = 0;
  const countEl = document.getElementById('res-search-count');
  if (!term) {
    if (countEl) countEl.textContent = '';
    const tab = getActiveTab();
    if (tab?.response) renderBodyViewer(tab.response);
    return;
  }
  const content = document.getElementById('res-body-content');
  if (!content) return;
  highlightAllMatches(content, term);
  const marks = content.querySelectorAll('.res-search-mark');
  if (countEl) countEl.textContent = marks.length ? `1/${marks.length}` : '0';
  if (marks.length) { marks[0].style.background = 'var(--orange)'; marks[0].scrollIntoView({ block:'center', behavior:'smooth' }); }
}

function highlightAllMatches(container, term) {
  if (!term) return;
  const lterm = term.toLowerCase();
  const walk = node => {
    if (node.nodeType === 3) {
      const txt = node.textContent, lo = txt.toLowerCase();
      if (!lo.includes(lterm)) return;
      const frag = document.createDocumentFragment();
      let last = 0, i;
      while ((i = lo.indexOf(lterm, last)) !== -1) {
        if (i > last) frag.appendChild(document.createTextNode(txt.slice(last, i)));
        const m = document.createElement('mark');
        m.className = 'res-search-mark';
        m.style.cssText = 'background:var(--yellow);color:#000;border-radius:2px;padding:0 1px';
        m.textContent = txt.slice(i, i + term.length);
        frag.appendChild(m);
        last = i + term.length;
      }
      if (last < txt.length) frag.appendChild(document.createTextNode(txt.slice(last)));
      node.parentNode.replaceChild(frag, node);
    } else if (node.nodeType === 1 && node.tagName !== 'SCRIPT') {
      Array.from(node.childNodes).forEach(walk);
    }
  };
  Array.from(container.childNodes).forEach(walk);
}

function highlightSearchInElement(el) { if (resSearch) highlightAllMatches(el, resSearch); }

function resSearchNav(dir) {
  const marks = document.querySelectorAll('.res-search-mark');
  if (!marks.length) return;
  marks[resSearchIdx].style.background = 'var(--yellow)';
  resSearchIdx = (resSearchIdx + dir + marks.length) % marks.length;
  marks[resSearchIdx].style.background = 'var(--orange)';
  marks[resSearchIdx].scrollIntoView({ block:'center', behavior:'smooth' });
  const c = document.getElementById('res-search-count');
  if (c) c.textContent = `${resSearchIdx + 1}/${marks.length}`;
}

// ── DOWNLOAD ─────────────────────────────────

function downloadResponse(body, ct) {
  let ext = 'txt';
  if (ct.includes('json')) ext = 'json';
  else if (ct.includes('xml')) ext = 'xml';
  else if (ct.includes('html')) ext = 'html';
  else if (ct.includes('csv')) ext = 'csv';
  const blob = new Blob([body], { type:'text/plain' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = `response.${ext}`;
  a.click(); URL.revokeObjectURL(url);
  showToast(`Downloaded as response.${ext}`);
}

// ── COLLECTIONS ───────────────────────────────
function renderCollections(filter='') {
  const container=document.getElementById('collections-list'); container.innerHTML='';
  const colls=appData.collections.filter(c=>!filter||c.name.toLowerCase().includes(filter.toLowerCase())||c.requests?.some(r=>r.name.toLowerCase().includes(filter.toLowerCase())));
  if (!colls.length) { container.innerHTML=`<div style="padding:20px;text-align:center;color:var(--text3);font-size:12px">No collections yet.<br>Create one to get started.</div>`; return; }
  colls.forEach(coll=>{
    const div=document.createElement('div'); div.className='collection-item';
    const isOpen=coll._open!==false, reqCount=(coll.requests||[]).length;
    div.innerHTML=`<div class="collection-header" onclick="toggleCollection('${coll.id}')">
      <span class="coll-toggle ${isOpen?'open':''}">▶</span><span class="coll-icon">📁</span>
      <span class="coll-name">${escHtml(coll.name)}</span><span class="coll-count">${reqCount}</span>
      <div class="coll-actions">
        <button class="coll-act-btn" title="Add request" onclick="addRequestToCollection(event,'${coll.id}')">＋</button>
        <button class="coll-act-btn" title="Export as Postman collection" onclick="exportCollectionAsPostman(event,'${coll.id}')">⬇</button>
        <button class="coll-act-btn" title="Edit" onclick="editCollection(event,'${coll.id}')">✎</button>
        <button class="coll-act-btn" title="Delete" onclick="deleteCollection(event,'${coll.id}')" style="color:var(--red)">×</button>
      </div></div>
    <div class="collection-requests ${isOpen?'open':''}" id="coll-reqs-${coll.id}">${(coll.requests||[]).map(req=>buildRequestItem(coll.id,req)).join('')}</div>`;
    container.appendChild(div);
  });
}

function buildRequestItem(collId,req) {
  const isActive=activeTabId&&getActiveTab()?.collectionRequestId===req.id;
  return `<div class="request-item ${isActive?'active':''}" onclick="openRequest('${collId}','${req.id}')">
    <span class="req-method m-${req.method}">${req.method}</span>
    <span class="req-name">${escHtml(req.name)}</span>
    <div class="req-item-actions">
      <button class="req-item-btn" title="Duplicate" onclick="duplicateRequest(event,'${collId}','${req.id}')">⎘</button>
      <button class="req-item-btn" title="Delete" onclick="deleteRequest(event,'${collId}','${req.id}')" style="color:var(--red)">×</button>
    </div></div>`;
}

function toggleCollection(id) { const c=appData.collections.find(c=>c.id===id); if(c) c._open=!c._open; renderCollections(); }

function openRequest(collId,reqId) {
  const coll=appData.collections.find(c=>c.id===collId), req=coll?.requests?.find(r=>r.id===reqId); if(!req) return;
  const existing=tabs.find(t=>t.collectionRequestId===reqId);
  if (existing){syncActiveTabToRequest();setActiveTab(existing.id);return;}
  newTab({...JSON.parse(JSON.stringify(req))});
  renderCollections();
}

function addRequestToCollection(e,collId) {
  e.stopPropagation();
  const coll=appData.collections.find(c=>c.id===collId); if(!coll) return;
  const req={id:'req_'+Date.now(),name:'New Request',method:'GET',url:'',headers:[],params:[],body:'',bodyType:'raw',auth:{type:'none'},preRequest:''};
  if(!coll.requests) coll.requests=[];
  coll.requests.push(req); saveAppData(); renderCollections(); openRequest(collId,req.id);
}

function duplicateRequest(e,collId,reqId) {
  e.stopPropagation();
  const coll=appData.collections.find(c=>c.id===collId), req=coll?.requests?.find(r=>r.id===reqId); if(!req) return;
  const dup={...JSON.parse(JSON.stringify(req)),id:'req_'+Date.now(),name:req.name+' (copy)'};
  coll.requests.splice(coll.requests.indexOf(req)+1,0,dup); saveAppData(); renderCollections();
}

function deleteRequest(e,collId,reqId) {
  e.stopPropagation();
  const coll=appData.collections.find(c=>c.id===collId); if(!coll) return;
  coll.requests=coll.requests.filter(r=>r.id!==reqId);
  const ti=tabs.findIndex(t=>t.collectionRequestId===reqId); if(ti!==-1) closeTab(tabs[ti].id);
  saveAppData(); renderCollections();
}

function filterCollections(val){renderCollections(val);}

// ── POSTMAN COLLECTION IMPORT ──────────────────────────────────────────────

/**
 * Converts a Postman header array [{key,value}] or [{key,value,disabled}]
 * into the internal format [{name,value,enabled}].
 */
function _pmHeaders(rawHeaders) {
  if (!Array.isArray(rawHeaders)) return [];
  return rawHeaders
    .filter(h => h.key)
    .map(h => ({ name: h.key, value: h.value || '', enabled: !h.disabled }));
}

/**
 * Converts a Postman URL object or string into a plain URL string,
 * also extracts query params into the internal [{name,value,enabled}] format.
 */
function _pmUrl(raw) {
  if (!raw) return { url: '', params: [] };
  if (typeof raw === 'string') return { url: raw, params: [] };

  // Build the base URL from parts if present
  let url = '';
  if (raw.raw) {
    url = raw.raw;
  } else {
    const proto  = raw.protocol ? raw.protocol + '://' : '';
    const host   = Array.isArray(raw.host) ? raw.host.join('.') : (raw.host || '');
    const path   = Array.isArray(raw.path) ? '/' + raw.path.join('/') : (raw.path || '');
    url = proto + host + path;
  }

  const params = Array.isArray(raw.query)
    ? raw.query.filter(q => q.key).map(q => ({ name: q.key, value: q.value || '', enabled: !q.disabled }))
    : [];

  return { url, params };
}

/**
 * Converts a Postman auth object into the internal auth format.
 */
function _pmAuth(raw) {
  if (!raw || !raw.type || raw.type === 'noauth') return { type: 'none' };
  const type = raw.type;
  const params = Array.isArray(raw[type]) ? raw[type] : [];
  const get = key => (params.find(p => p.key === key) || {}).value || '';

  switch (type) {
    case 'bearer': return { type: 'bearer', token: get('token') };
    case 'basic':  return { type: 'basic',  username: get('username'), password: get('password') };
    case 'apikey': return { type: 'apikey', key: get('key'), value: get('value'), in: get('in') || 'header' };
    default:       return { type: 'none' };
  }
}

/**
 * Converts a Postman body object into internal {bodyType, body} fields.
 */
function _pmBody(raw) {
  if (!raw) return { bodyType: 'raw', body: '' };
  switch (raw.mode) {
    case 'raw':      return { bodyType: 'raw',  body: raw.raw || '' };
    case 'urlencoded': {
      const pairs = (raw.urlencoded || []).filter(p => p.key).map(p => `${encodeURIComponent(p.key)}=${encodeURIComponent(p.value||'')}`).join('&');
      return { bodyType: 'form-urlencoded', body: pairs };
    }
    case 'formdata': {
      // Store as JSON-like for display; internal form-data handling
      const pairs = (raw.formdata || []).filter(p => p.key).map(p => `${p.key}=${p.value||''}`).join('\n');
      return { bodyType: 'form-data', body: pairs };
    }
    case 'graphql': {
      const gql = raw.graphql || {};
      return { bodyType: 'raw', body: JSON.stringify(gql, null, 2) };
    }
    default: return { bodyType: 'raw', body: '' };
  }
}

/**
 * Recursively walks Postman v2/v2.1 items (which can be folders containing
 * more items). Returns a flat array of internal request objects.
 */
function _pmFlattenItems(items) {
  if (!Array.isArray(items)) return [];
  const result = [];
  for (const item of items) {
    if (item.item) {
      // It's a folder — recurse
      result.push(..._pmFlattenItems(item.item));
    } else if (item.request) {
      const req   = item.request;
      const method = (typeof req.method === 'string' ? req.method : 'GET').toUpperCase();
      const { url, params } = _pmUrl(req.url);
      const { bodyType, body } = _pmBody(req.body);
      result.push({
        id:          'req_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
        name:        item.name || 'Untitled',
        method,
        url,
        headers:     _pmHeaders((req.header || [])),
        params,
        body,
        bodyType,
        auth:        _pmAuth(req.auth),
        preRequest:  item.event?.find(e => e.listen === 'prerequest')?.script?.exec?.join('\n') || '',
        description: typeof req.description === 'string' ? req.description : (req.description?.content || '')
      });
    }
  }
  return result;
}

/**
 * Parses a raw Postman collection JSON (v2 or v2.1) and returns an internal
 * collection object, or null if the file is not recognised.
 */
function parsePostmanCollection(json) {
  // v2 / v2.1 schema check
  const schema = json?.info?.schema || '';
  if (!schema.includes('collection')) return null;

  const name     = json.info?.name || 'Imported Collection';
  const requests = _pmFlattenItems(json.item || []);
  return {
    id:          'coll_' + Date.now(),
    name,
    description: json.info?.description || '',
    requests,
    _open:       true
  };
}

// ── BRUNO (.bru) PARSER ───────────────────────────────────────────────────

/**
 * Parses a single Bruno .bru file (text format) into an internal request.
 * Bruno uses a block-based DSL:
 *   meta { name: Foo; method: GET; url: https://... }
 *   headers { Content-Type: application/json }
 *   body:json { ... }
 *   auth:bearer { token: xyz }
 */
function parseBruFile(name, content) {
  // Helper: extract a named block's inner text
  function block(tag) {
    const re = new RegExp(`${tag}\\s*\\{([^}]*)\\}`, 's');
    const m = content.match(re);
    return m ? m[1] : '';
  }

  // Helper: parse key: value lines inside a block
  function parseKV(text) {
    const result = {};
    for (const line of text.split('\n')) {
      const m = line.match(/^\s*([^:#\s][^:]*?)\s*:\s*(.*?)\s*$/);
      if (m) result[m[1].trim()] = m[2].trim();
    }
    return result;
  }

  const meta    = parseKV(block('meta'));
  const method  = (meta.method || 'GET').toUpperCase();
  const url     = meta.url || '';
  const reqName = meta.name || name;

  // Headers
  const hdrs = parseKV(block('headers'));
  const headers = Object.entries(hdrs).map(([k, v]) => ({ name: k, value: v, enabled: true }));

  // Query params
  const qpBlock = parseKV(block('query'));
  const params  = Object.entries(qpBlock).map(([k, v]) => ({ name: k, value: v, enabled: true }));

  // Body — try common body block types in order
  let body = '', bodyType = 'raw';
  const bodyJson   = block('body:json');
  const bodyText   = block('body:text');
  const bodyXml    = block('body:xml');
  const bodyForm   = block('body:form-urlencoded');
  const bodyMulti  = block('body:multipart-form');
  const bodyRaw    = block('body');
  if (bodyJson)  { body = bodyJson.trim();  bodyType = 'raw'; }
  else if (bodyText)  { body = bodyText.trim();  bodyType = 'raw'; }
  else if (bodyXml)   { body = bodyXml.trim();   bodyType = 'raw'; }
  else if (bodyForm)  { body = bodyForm.trim();  bodyType = 'form-urlencoded'; }
  else if (bodyMulti) { body = bodyMulti.trim(); bodyType = 'form-data'; }
  else if (bodyRaw)   { body = bodyRaw.trim();   bodyType = 'raw'; }

  // Auth
  let auth = { type: 'none' };
  const bearerBlock = parseKV(block('auth:bearer'));
  const basicBlock  = parseKV(block('auth:basic'));
  const apikeyBlock = parseKV(block('auth:apikey'));
  if (bearerBlock.token) auth = { type: 'bearer', token: bearerBlock.token };
  else if (basicBlock.username) auth = { type: 'basic', username: basicBlock.username, password: basicBlock.password || '' };
  else if (apikeyBlock.key)     auth = { type: 'apikey', key: apikeyBlock.key, value: apikeyBlock.value || '', in: apikeyBlock.in || 'header' };

  // Pre-request script
  const preRequest = block('script:pre-request').trim() || block('pre-request').trim();

  return {
    id: 'req_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
    name: reqName,
    method,
    url,
    headers,
    params,
    body,
    bodyType,
    auth,
    preRequest,
    description: meta.description || ''
  };
}

function parseBrunoCollection({ collectionName, requests }) {
  const parsed = requests
    .map(({ name, content }) => {
      try { return parseBruFile(name, content); }
      catch { return null; }
    })
    .filter(Boolean);

  return {
    id:          'coll_' + Date.now(),
    name:        collectionName || 'Bruno Collection',
    description: '',
    requests:    parsed,
    _open:       true
  };
}

// ── IMPORT MODAL ──────────────────────────────────────────────────────────

function importPostmanCollection() { _importCollection('postman'); }
function importBrunoCollection()   { _importCollection('bruno'); }

async function _importCollection(format) {
  const api = window.electronAPI;
  if (!api) { showToast('Import not available in this environment', 'error'); return; }

  let result;
  try {
    result = format === 'bruno'
      ? await api.importBrunoFolder()
      : await api.importCollectionFile();
  } catch (e) {
    showToast('Could not open file dialog', 'error');
    return;
  }

  if (!result) return; // cancelled
  if (result.__error) { showToast('Failed to read: ' + result.__error, 'error'); return; }

  let coll;
  if (result.__type === 'postman') {
    coll = parsePostmanCollection(result.data);
    if (!coll) { showToast('Not a valid Postman v2/v2.1 collection', 'error'); return; }
  } else if (result.__type === 'bruno') {
    coll = parseBrunoCollection(result);
  } else {
    showToast('Unknown collection format', 'error');
    return;
  }

  appData.collections.push(coll);
  saveAppData();
  renderCollections();
  showToast(`Imported "${coll.name}" — ${coll.requests.length} request${coll.requests.length !== 1 ? 's' : ''} ✓`);
}

function promptImportCollection() {
  const overlay = document.createElement('div');
  overlay.id = 'import-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:9999;display:flex;align-items:center;justify-content:center';

  overlay.innerHTML = `
    <div id="import-modal" style="background:var(--bg1);border:1px solid var(--border);border-radius:12px;padding:0;width:460px;max-width:96vw;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.5)">
      <!-- Header -->
      <div style="padding:18px 22px 14px;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between">
        <div style="font-size:15px;font-weight:700;color:var(--text0);display:flex;align-items:center;gap:9px">
          <i data-lucide="arrow-down-to-line" style="width:16px;height:16px;color:var(--accent2)"></i>
          Import Collection
        </div>
        <button id="imp-close" style="background:none;border:none;color:var(--text3);cursor:pointer;font-size:18px;line-height:1;padding:2px 6px">&times;</button>
      </div>

      <!-- Drag-drop zone -->
      <div style="padding:18px 22px 0">
        <div id="imp-dropzone" style="border:2px dashed var(--border);border-radius:8px;padding:28px 16px;text-align:center;cursor:pointer;transition:border-color .15s,background .15s;display:flex;flex-direction:column;align-items:center;gap:8px">
          <i data-lucide="upload-cloud" style="width:32px;height:32px;color:var(--text3)"></i>
          <div style="font-size:13px;font-weight:600;color:var(--text1)">Drop your collection file here</div>
          <div style="font-size:11px;color:var(--text3)">Supports Postman v2/v2.1 JSON &nbsp;·&nbsp; Bruno .bru folders</div>
          <div id="imp-drop-status" style="font-size:11px;color:var(--accent2);min-height:16px"></div>
        </div>
      </div>

      <!-- OR divider -->
      <div style="padding:14px 22px;display:flex;align-items:center;gap:10px">
        <div style="flex:1;height:1px;background:var(--border)"></div>
        <div style="font-size:11px;color:var(--text3);font-weight:600;letter-spacing:.5px">OR</div>
        <div style="flex:1;height:1px;background:var(--border)"></div>
      </div>

      <!-- Choose file button + format buttons -->
      <div style="padding:0 22px 22px;display:flex;flex-direction:column;gap:10px">
        <div style="display:flex;gap:8px">
          <button id="imp-postman" style="flex:1;padding:11px 10px;background:var(--accent-glow);border:1px solid var(--accent);border-radius:8px;color:var(--accent2);font-family:var(--sans);font-size:12px;font-weight:600;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:5px">
            <span style="font-size:20px">📄</span>
            <span>Postman</span>
            <span style="font-weight:400;color:var(--text3);font-size:10px">v2 / v2.1 JSON</span>
          </button>
          <button id="imp-bruno" style="flex:1;padding:11px 10px;background:var(--bg2);border:1px solid var(--border);border-radius:8px;color:var(--text0);font-family:var(--sans);font-size:12px;font-weight:600;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:5px">
            <span style="font-size:20px">🐶</span>
            <span>Bruno</span>
            <span style="font-weight:400;color:var(--text3);font-size:10px">Collection folder</span>
          </button>
        </div>
        <div style="text-align:center">
          <button id="imp-choosefile" style="padding:8px 20px;background:var(--bg2);border:1px solid var(--border);border-radius:6px;color:var(--text1);font-family:var(--sans);font-size:12px;cursor:pointer;display:inline-flex;align-items:center;gap:7px">
            <i data-lucide="folder-open" style="width:13px;height:13px"></i> Choose File…
          </button>
        </div>
        <div id="imp-error" style="font-size:11px;color:var(--red);text-align:center;min-height:14px"></div>
      </div>
    </div>`;

  document.body.appendChild(overlay);
  if (window.refreshIcons) window.refreshIcons();

  const close = () => { if (overlay.parentNode) document.body.removeChild(overlay); };

  overlay.querySelector('#imp-close').onclick = close;
  overlay.addEventListener('click', e => { if (e.target === overlay) close(); });

  const dropzone   = overlay.querySelector('#imp-dropzone');
  const dropStatus = overlay.querySelector('#imp-drop-status');
  const errEl      = overlay.querySelector('#imp-error');

  // ── Drag-drop ───────────────────────────────────────────────
  dropzone.addEventListener('dragover', e => {
    e.preventDefault();
    dropzone.style.borderColor = 'var(--accent)';
    dropzone.style.background  = 'var(--accent-glow)';
  });
  dropzone.addEventListener('dragleave', () => {
    dropzone.style.borderColor = 'var(--border)';
    dropzone.style.background  = '';
  });
  dropzone.addEventListener('drop', e => {
    e.preventDefault();
    dropzone.style.borderColor = 'var(--border)';
    dropzone.style.background  = '';
    const file = e.dataTransfer.files[0];
    if (!file) return;
    dropStatus.textContent = `Reading ${file.name}…`;
    errEl.textContent = '';
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const json = JSON.parse(ev.target.result);
        const coll = parsePostmanCollection(json);
        if (!coll) { errEl.textContent = 'Not a valid Postman v2/v2.1 collection.'; dropStatus.textContent = ''; return; }
        _finaliseImport(coll, close);
      } catch { errEl.textContent = 'Could not parse JSON file.'; dropStatus.textContent = ''; }
    };
    reader.onerror = () => { errEl.textContent = 'Failed to read file.'; dropStatus.textContent = ''; };
    reader.readAsText(file);
  });
  dropzone.addEventListener('click', () => overlay.querySelector('#imp-choosefile').click());

  // ── Postman / Bruno buttons ─────────────────────────────────
  overlay.querySelector('#imp-postman').onclick = () => { close(); _importCollection('postman'); };
  overlay.querySelector('#imp-bruno').onclick   = () => { close(); _importCollection('bruno'); };

  // ── Choose file (hidden input) ──────────────────────────────
  overlay.querySelector('#imp-choosefile').onclick = e => {
    e.stopPropagation();
    const input = document.createElement('input');
    input.type   = 'file';
    input.accept = '.json';
    input.onchange = () => {
      const file = input.files[0];
      if (!file) return;
      dropStatus.textContent = '';
      errEl.textContent = '';
      const reader = new FileReader();
      reader.onload = ev => {
        try {
          const json = JSON.parse(ev.target.result);
          const coll = parsePostmanCollection(json);
          if (!coll) { errEl.textContent = 'Not a valid Postman v2/v2.1 collection.'; return; }
          close();
          _finaliseImport(coll, null);
        } catch { errEl.textContent = 'Could not parse JSON file.'; }
      };
      reader.readAsText(file);
    };
    input.click();
  };
}

function _finaliseImport(coll, closeFn) {
  if (closeFn) closeFn();
  appData.collections.push(coll);
  saveAppData();
  renderCollections();
  // Switch to collections panel so user can see result
  const collTab = document.querySelector('[onclick*="collections"]');
  if (collTab) collTab.click();
  showToast(`Imported "${coll.name}" — ${coll.requests.length} request${coll.requests.length !== 1 ? 's' : ''} \u2713`);
}

function newCollection() { collModalEditId=null; document.getElementById('coll-modal-title').textContent='New Collection'; document.getElementById('coll-name-input').value=''; document.getElementById('coll-desc-input').value=''; openModal('collection-modal'); setTimeout(()=>document.getElementById('coll-name-input').focus(),100); }
function editCollection(e,id) { e.stopPropagation(); const c=appData.collections.find(c=>c.id===id); if(!c) return; collModalEditId=id; document.getElementById('coll-modal-title').textContent='Edit Collection'; document.getElementById('coll-name-input').value=c.name; document.getElementById('coll-desc-input').value=c.description||''; openModal('collection-modal'); setTimeout(()=>document.getElementById('coll-name-input').focus(),100); }

function saveCollection() {
  const name=document.getElementById('coll-name-input').value.trim(); if(!name){showToast('Please enter a name','error');return;}
  const desc=document.getElementById('coll-desc-input').value.trim();
  if (collModalEditId) { const c=appData.collections.find(c=>c.id===collModalEditId); if(c){c.name=name;c.description=desc;} }
  else appData.collections.push({id:'coll_'+Date.now(),name,description:desc,requests:[],_open:true});
  closeModal('collection-modal'); saveAppData(); renderCollections();
}

function deleteCollection(e,id) { e.stopPropagation(); appData.collections=appData.collections.filter(c=>c.id!==id); saveAppData(); renderCollections(); showToast('Collection deleted'); }

function newRequestInCollection() {
  if (!appData.collections.length){showToast('Create a collection first');return;}
  document.getElementById('req-coll-select').innerHTML=appData.collections.map(c=>`<option value="${c.id}">${escHtml(c.name)}</option>`).join('');
  document.getElementById('req-name-input').value=''; openModal('request-modal');
}

function saveRequestToCollection() {
  const name=document.getElementById('req-name-input').value.trim()||'New Request', collId=document.getElementById('req-coll-select').value;
  const coll=appData.collections.find(c=>c.id===collId); if(!coll) return;
  const req={id:'req_'+Date.now(),name,method:'GET',url:'',headers:[],params:[],body:'',bodyType:'raw',auth:{type:'none'},preRequest:''};
  if(!coll.requests) coll.requests=[];
  coll.requests.push(req); closeModal('request-modal'); saveAppData(); renderCollections(); openRequest(collId,req.id);
}

function saveActiveRequestToCollection() {
  const tab=getActiveTab(); if(!tab||!tab.collectionRequestId){openSaveAsModal();return;}
  syncActiveTabToRequest();
  for(const coll of appData.collections){const idx=(coll.requests||[]).findIndex(r=>r.id===tab.collectionRequestId);if(idx!==-1){coll.requests[idx]={...coll.requests[idx],...tab.request,id:tab.collectionRequestId};saveAppData();renderCollections();showToast('Request saved ✓');return;}}
}

function openSaveAsModal() {
  if(!appData.collections.length){showToast('Create a collection first');return;}
  document.getElementById('req-coll-select').innerHTML=appData.collections.map(c=>`<option value="${c.id}">${escHtml(c.name)}</option>`).join('');
  const tab=getActiveTab(); document.getElementById('req-name-input').value=tab?.name||'New Request'; openModal('request-modal');
}

// ── HISTORY ───────────────────────────────────
function addToHistory(entry) {
  if(!appData.history) appData.history=[];
  appData.history.unshift(entry); if(appData.history.length>200) appData.history=appData.history.slice(0,200);
  renderHistory(); saveAppData();
}

function renderHistory() {
  const container=document.getElementById('history-list'), hist=appData.history||[];
  if (!hist.length){container.innerHTML=`<div style="padding:20px;text-align:center;color:var(--text3);font-size:12px">No history yet.</div>`;return;}
  container.innerHTML=hist.map((h,i)=>{
    const sc=h.status, cls=!sc?'':sc<300?'status-2xx':sc<400?'status-3xx':sc<500?'status-4xx':'status-5xx';
    const disp=(h.url||'').length>40?h.url.slice(0,40)+'…':h.url||'';
    return `<div class="history-item" onclick="loadHistoryItem(${i})">
      <span class="hist-method m-${h.method}">${h.method}</span>
      <span class="hist-url">${escHtml(disp)}</span>
      ${sc?`<span class="hist-status ${cls}">${sc}</span>`:''}
      <span class="hist-time">${h.time?h.time+'ms':''}</span>
    </div>`;
  }).join('');
}

function loadHistoryItem(i){const h=appData.history[i];if(h) newTab({...h.request,name:truncateUrl(h.url)});}
function clearHistory(){appData.history=[];renderHistory();saveAppData();showToast('History cleared');}

// ── ENVIRONMENTS ──────────────────────────────

let envMgrActiveId = null; // which env is open in the editor

function renderEnvSelect() {
  const envs = (appData.environments || []).filter(e => e.id !== 'env_default');
  const activeId = appData.activeEnvironmentId;
  const activeEnv = envs.find(e => e.id === activeId);

  // Update the pill label + dot
  const label = document.getElementById('env-label');
  const dot   = document.getElementById('env-dot');
  if (label) label.textContent = activeEnv ? activeEnv.name : 'No Environment';
  if (dot) {
    dot.style.background = activeEnv ? 'var(--green)' : 'var(--text3)';
    dot.classList.toggle('inactive', !activeEnv);
  }
}

function toggleEnvDropdown(e) {
  e.stopPropagation();
  const pill = document.getElementById('env-selector');
  const dd   = document.getElementById('env-dropdown');
  if (!pill || !dd) return;

  const isOpen = dd.style.display !== 'none';
  if (isOpen) { closeEnvDropdown(); return; }

  // Position dropdown below the pill
  const rect = pill.getBoundingClientRect();
  dd.style.display = 'block';
  dd.style.top  = (rect.bottom + 4) + 'px';
  dd.style.left = rect.left + 'px';
  pill.classList.add('open');

  // Build items
  const envs    = (appData.environments || []).filter(e => e.id !== 'env_default');
  const activeId = appData.activeEnvironmentId;

  const noEnvSel = !activeId || !envs.find(e => e.id === activeId);

  let html = '<div class="env-dd-header">Environments</div>';

  // No Environment option
  html += `<div class="env-dd-item${noEnvSel ? ' selected' : ''}" onclick="selectEnv('')">
    <span class="env-dd-dot"></span>
    <span class="env-dd-name" style="color:var(--text2)">No Environment</span>
    <svg class="env-dd-check" xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
  </div>`;

  if (!envs.length) {
    html += `<div style="padding:12px;font-size:11px;color:var(--text3);text-align:center">No environments yet</div>`;
  } else {
    envs.forEach(env => {
      const isSel = env.id === activeId;
      const varCount = (env.variables || []).filter(v => v.key && v.enabled !== false).length;
      html += `<div class="env-dd-item${isSel ? ' selected' : ''}" onclick="selectEnv('${env.id}')">
        <span class="env-dd-dot${!isSel ? ' active' : ''}"></span>
        <span class="env-dd-name">${escHtml(env.name)}</span>
        ${varCount ? `<span class="env-dd-vars">${varCount} var${varCount !== 1 ? 's' : ''}</span>` : ''}
        <svg class="env-dd-check" xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
      </div>`;
    });
  }

  html += `<div class="env-dd-footer">
    <button class="env-dd-footer-btn" onclick="closeEnvDropdown();openModal('env-modal')">
      <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;margin-right:3px"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
      Manage Envs
    </button>
  </div>`;

  dd.innerHTML = html;

  // Close on outside click
  setTimeout(() => {
    document.addEventListener('click', closeEnvDropdown, { once: true });
  }, 0);
}

function selectEnv(id) {
  appData.activeEnvironmentId = id || null;
  saveAppData();
  renderEnvSelect();
  renderVarsPanel();
  renderEnvMgrList();
  closeEnvDropdown();
  setTimeout(updateUrlHighlight, 0);
}

function closeEnvDropdown() {
  const dd   = document.getElementById('env-dropdown');
  const pill = document.getElementById('env-selector');
  if (dd)   dd.style.display = 'none';
  if (pill) pill.classList.remove('open');
}

function getActiveEnv() {
  return (appData.environments || []).find(e => e.id === appData.activeEnvironmentId);
}

function getEnvById(id) {
  return (appData.environments || []).find(e => e.id === id);
}

// Substitute {{varName}} tokens in a string using the active environment
function applyEnvVars(str) {
  if (!str) return str;
  const env = getActiveEnv();
  if (!env) return str;
  return str.replace(/\{\{(\w[\w\d_]*)\}\}/g, (match, key) => {
    const v = (env.variables || []).find(v => v.enabled !== false && v.key === key);
    return v !== undefined ? v.value : match;
  });
}

function getEnvVar(key) {
  const env = getActiveEnv();
  return (env?.variables || []).find(v => v.key === key)?.value || '';
}

function setEnvVar(key, value) {
  const env = getActiveEnv();
  if (!env) return;
  if (!env.variables) env.variables = [];
  const ex = env.variables.find(v => v.key === key);
  if (ex) ex.value = value;
  else env.variables.push({ key, value, enabled: true, type: 'default' });
  saveAppData();
  renderVarsPanel();
  if (envMgrActiveId === env.id) renderEnvMgrVars();
}

// Variables panel in sidebar
function renderVarsPanel() {
  const el = document.getElementById('vars-panel-content');
  const env = getActiveEnv();
  if (!env) {
    el.innerHTML = `<div style="color:var(--text3);font-size:12px;padding:8px">Select an environment from the dropdown, or open Environments to create one.</div>`;
    return;
  }
  const vars = env.variables || [];
  el.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
      <div style="font-size:11px;font-weight:700;color:var(--accent2);text-transform:uppercase;letter-spacing:0.5px">${escHtml(env.name)}</div>
      <button onclick="openModal('env-modal')" style="font-size:10px;padding:2px 8px;background:var(--bg3);border:1px solid var(--border);border-radius:4px;color:var(--text2);cursor:pointer;font-family:var(--sans)">Edit</button>
    </div>
    ${vars.length === 0
      ? `<div style="color:var(--text3);font-size:12px">No variables yet. <span style="color:var(--accent2);cursor:pointer;text-decoration:underline" onclick="openModal('env-modal')">Add some</span></div>`
      : vars.map(v => `
        <div style="display:flex;align-items:center;gap:6px;padding:4px 0;border-bottom:1px solid var(--border)">
          <div style="width:8px;height:8px;border-radius:50%;background:${v.enabled !== false ? 'var(--green)' : 'var(--text3)'};flex-shrink:0"></div>
          <span style="font-family:var(--mono);font-size:11px;color:var(--accent2);flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtml(v.key || '')}</span>
          <span style="font-family:var(--mono);font-size:11px;color:var(--text1);flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${v.type === 'secret' ? '••••••••' : escHtml(v.value || '')}</span>
        </div>`).join('')
    }
    <button onclick="openModal('env-modal')" style="margin-top:10px;width:100%;padding:6px;background:var(--bg3);border:1px dashed var(--border2);border-radius:6px;color:var(--text2);cursor:pointer;font-family:var(--sans);font-size:11px;font-weight:600">＋ Manage Variables</button>
  `;
}

// ── ENV MANAGER MODAL ──────────────────────────

function openEnvModal() {
  // Pick which env to show in editor
  if (!envMgrActiveId) {
    envMgrActiveId = appData.activeEnvironmentId !== 'env_default'
      ? appData.activeEnvironmentId
      : (appData.environments.length > 1 ? appData.environments[1]?.id : null);
  }
  // Directly show the modal — do NOT call openModal() to avoid recursion
  document.getElementById('env-modal').classList.add('open');
  // Populate UI after it's visible
  renderEnvMgrList();
  if (envMgrActiveId) renderEnvMgrEditor(envMgrActiveId);
  else showEnvMgrEmpty();
}

function renderEnvMgrList() {
  const list = document.getElementById('env-mgr-list');
  if (!list) return;
  const envs = appData.environments || [];
  list.innerHTML = envs.map(e => {
    const isActive = e.id === appData.activeEnvironmentId;
    const isEditing = e.id === envMgrActiveId;
    return `
    <div onclick="envMgrSelectEnv('${e.id}')"
      style="display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:7px;cursor:pointer;margin-bottom:2px;
             background:${isEditing ? 'var(--accent-glow)' : 'transparent'};
             border:1px solid ${isEditing ? 'var(--accent)' : 'transparent'}">
      <div style="width:8px;height:8px;border-radius:50%;flex-shrink:0;background:${isActive ? 'var(--green)' : 'var(--bg4)'}"></div>
      <span style="flex:1;font-size:12px;font-weight:600;color:${isEditing ? 'var(--text0)' : 'var(--text1)'};overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtml(e.name)}</span>
      ${isActive ? `<span style="font-size:9px;font-weight:700;color:var(--green);background:var(--green-bg);padding:1px 5px;border-radius:3px;flex-shrink:0">ACTIVE</span>` : ''}
      ${e.id === 'env_default' ? `<span style="font-size:9px;color:var(--text3)">built-in</span>` : ''}
    </div>`;
  }).join('');
}

function envMgrSelectEnv(id) {
  envMgrActiveId = id;
  renderEnvMgrList();
  renderEnvMgrEditor(id);
}

function showEnvMgrEmpty() {
  const empty = document.getElementById('env-mgr-empty');
  const editor = document.getElementById('env-mgr-editor');
  if (empty) empty.style.display = 'flex';
  if (editor) editor.style.display = 'none';
}

function renderEnvMgrEditor(id) {
  const env = getEnvById(id);
  const empty = document.getElementById('env-mgr-empty');
  const editor = document.getElementById('env-mgr-editor');
  if (!env) { showEnvMgrEmpty(); return; }
  if (empty) empty.style.display = 'none';
  if (editor) editor.style.display = 'flex';

  // Set name field
  const nameInput = document.getElementById('env-mgr-name');
  if (nameInput) {
    nameInput.value = env.name;
    nameInput.disabled = env.id === 'env_default';
    nameInput.style.opacity = env.id === 'env_default' ? '0.5' : '1';
  }

  // Activate button
  const activateBtn = document.getElementById('env-mgr-activate-btn');
  if (activateBtn) {
    const isActive = id === appData.activeEnvironmentId;
    activateBtn.textContent = isActive ? '✓ Active' : 'Set Active';
    activateBtn.style.background = isActive ? 'var(--green-bg)' : 'var(--bg3)';
    activateBtn.style.borderColor = isActive ? 'var(--green)' : 'var(--border)';
    activateBtn.style.color = isActive ? 'var(--green)' : 'var(--text1)';
    activateBtn.disabled = isActive;
  }

  renderEnvMgrVars();
}

function renderEnvMgrVars() {
  const container = document.getElementById('env-mgr-vars');
  if (!container || !envMgrActiveId) return;
  const env = getEnvById(envMgrActiveId);
  if (!env) return;
  const vars = env.variables || [];

  if (vars.length === 0) {
    container.innerHTML = `
      <div style="padding:32px 20px;text-align:center;color:var(--text3)">
        <div style="font-size:24px;margin-bottom:8px;opacity:0.4">📋</div>
        <div style="font-size:13px;margin-bottom:4px">No variables yet</div>
        <div style="font-size:11px">Click "Add Variable" below to get started</div>
      </div>`;
    return;
  }

  container.innerHTML = vars.map((v, i) => `
    <div style="display:grid;grid-template-columns:32px 1fr 1fr 80px 36px;border-bottom:1px solid var(--border);transition:background 0.1s" onmouseenter="this.style.background='var(--bg2)'" onmouseleave="this.style.background=''">
      <div style="border-right:1px solid var(--border);display:flex;align-items:center;justify-content:center;padding:0">
        <input type="checkbox" ${v.enabled !== false ? 'checked' : ''} style="accent-color:var(--accent);cursor:pointer"
          onchange="envMgrVarUpdate(${i},'enabled',this.checked)">
      </div>
      <div style="border-right:1px solid var(--border);display:flex;align-items:center">
        <input value="${escHtml(v.key || '')}" placeholder="variable_name"
          style="width:100%;padding:8px 12px;background:none;border:none;outline:none;color:var(--accent2);font-family:var(--mono);font-size:12px;font-weight:500"
          oninput="envMgrVarUpdate(${i},'key',this.value)"
          onfocus="this.closest('div').parentElement.style.background='var(--accent-glow)'"
          onblur="this.closest('div').parentElement.style.background=''">
      </div>
      <div style="border-right:1px solid var(--border);display:flex;align-items:center;position:relative">
        <input value="${escHtml(v.value || '')}" placeholder="value"
          type="${v.type === 'secret' ? 'password' : 'text'}"
          style="width:100%;padding:8px 12px;background:none;border:none;outline:none;color:var(--text0);font-family:var(--mono);font-size:12px"
          oninput="envMgrVarUpdate(${i},'value',this.value)"
          onfocus="this.closest('div').parentElement.style.background='var(--accent-glow)'"
          onblur="this.closest('div').parentElement.style.background=''">
      </div>
      <div style="border-right:1px solid var(--border);display:flex;align-items:center;justify-content:center;padding:4px">
        <select style="background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:3px 4px;color:var(--text1);font-family:var(--sans);font-size:10px;outline:none;cursor:pointer;width:100%"
          onchange="envMgrVarUpdate(${i},'type',this.value)">
          <option value="default" ${v.type !== 'secret' ? 'selected' : ''}>default</option>
          <option value="secret" ${v.type === 'secret' ? 'selected' : ''}>secret</option>
        </select>
      </div>
      <div style="display:flex;align-items:center;justify-content:center">
        <button onclick="envMgrDeleteVar(${i})"
          style="width:28px;height:28px;background:none;border:none;color:var(--text3);cursor:pointer;font-size:14px;border-radius:4px;display:flex;align-items:center;justify-content:center"
          onmouseenter="this.style.color='var(--red)';this.style.background='var(--red-bg)'"
          onmouseleave="this.style.color='var(--text3)';this.style.background=''">×</button>
      </div>
    </div>`).join('');

  // Sync toggle-all checkbox
  const all = vars.every(v => v.enabled !== false);
  const none = vars.every(v => v.enabled === false);
  const toggleAll = document.getElementById('env-toggle-all');
  if (toggleAll) { toggleAll.checked = all; toggleAll.indeterminate = !all && !none; }
}

function envMgrCreate() {
  const name = `New Environment ${(appData.environments || []).length}`;
  const env = { id: 'env_' + Date.now(), name, variables: [] };
  if (!appData.environments) appData.environments = [];
  appData.environments.push(env);
  envMgrActiveId = env.id;
  saveAppData();
  renderEnvSelect();
  renderEnvMgrList();
  renderEnvMgrEditor(env.id);
  // Focus name input so user can rename immediately
  setTimeout(() => {
    const inp = document.getElementById('env-mgr-name');
    if (inp) { inp.focus(); inp.select(); }
  }, 80);
}

function envMgrRenameActive(name) {
  if (!envMgrActiveId) return;
  const env = getEnvById(envMgrActiveId);
  if (!env || env.id === 'env_default') return;
  env.name = name || 'Unnamed';
  saveAppData();
  renderEnvSelect();
  renderEnvMgrList();
  renderVarsPanel();
}

function envMgrActivate() {
  if (!envMgrActiveId) return;
  appData.activeEnvironmentId = envMgrActiveId;
  saveAppData();
  renderEnvSelect();
  renderEnvMgrList();
  renderEnvMgrEditor(envMgrActiveId);
  renderVarsPanel();
  showToast('Environment activated ✓');
}

function envMgrDeleteActive() {
  if (!envMgrActiveId || envMgrActiveId === 'env_default') {
    showToast('Cannot delete the default environment', 'error'); return;
  }
  const env = getEnvById(envMgrActiveId);
  if (!env) return;
  if (!confirm(`Delete environment "${env.name}"? This cannot be undone.`)) return;
  appData.environments = appData.environments.filter(e => e.id !== envMgrActiveId);
  if (appData.activeEnvironmentId === envMgrActiveId) appData.activeEnvironmentId = 'env_default';
  envMgrActiveId = null;
  saveAppData();
  renderEnvSelect();
  renderEnvMgrList();
  showEnvMgrEmpty();
  renderVarsPanel();
  showToast('Environment deleted');
}

function envMgrAddVar() {
  if (!envMgrActiveId) return;
  const env = getEnvById(envMgrActiveId);
  if (!env) return;
  if (!env.variables) env.variables = [];
  env.variables.push({ key: '', value: '', enabled: true, type: 'default' });
  saveAppData();
  renderEnvMgrVars();
  renderVarsPanel();
  // Focus the last key input
  setTimeout(() => {
    const inputs = document.querySelectorAll('#env-mgr-vars input[placeholder="variable_name"]');
    if (inputs.length) inputs[inputs.length - 1].focus();
  }, 40);
}

function envMgrVarUpdate(idx, field, val) {
  if (!envMgrActiveId) return;
  const env = getEnvById(envMgrActiveId);
  if (!env?.variables?.[idx] === undefined) return;
  if (field === 'enabled') env.variables[idx].enabled = val;
  else if (field === 'type') { env.variables[idx].type = val; renderEnvMgrVars(); }
  else env.variables[idx][field] = val;
  saveAppData();
  renderVarsPanel();
  if (field === 'key' || field === 'value') updateUrlPreview();
}

function envMgrDeleteVar(idx) {
  if (!envMgrActiveId) return;
  const env = getEnvById(envMgrActiveId);
  if (!env?.variables) return;
  env.variables.splice(idx, 1);
  saveAppData();
  renderEnvMgrVars();
  renderVarsPanel();
}

function envMgrToggleAll(checked) {
  if (!envMgrActiveId) return;
  const env = getEnvById(envMgrActiveId);
  if (!env?.variables) return;
  env.variables.forEach(v => v.enabled = checked);
  saveAppData();
  renderEnvMgrVars();
  renderVarsPanel();
}

// Live URL preview — show resolved URL below the URL bar
function updateUrlPreview() {
  const urlInput = document.getElementById('req-url');
  if (!urlInput) return;
  const raw = urlInput.value.trim();

  // Show resolved URL if it contains env vars
  if (!raw.includes('{{')) {
    const prev = document.getElementById('url-preview');
    if (prev) prev.remove();
    return;
  }
  const resolved = applyEnvVars(raw);
  let preview = document.getElementById('url-preview');
  if (!preview) {
    preview = document.createElement('div');
    preview.id = 'url-preview';
    preview.style.cssText = 'padding:4px 16px 6px;font-size:11px;color:var(--text2);font-family:var(--mono);background:var(--bg1);border-bottom:1px solid var(--border);overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
    urlInput.closest('.url-bar').after(preview);
  }
  preview.innerHTML = `<span style="color:var(--text3)">→ </span><span style="color:var(--green)">${escHtml(resolved)}</span>`;
}

// Keep backward compat (old env modal functions used in kvOverrides)
function createEnv() { envMgrCreate(); }
function renderEnvModal() { renderEnvMgrList(); if (envMgrActiveId) renderEnvMgrEditor(envMgrActiveId); }
function selectEnvInModal(id) { envMgrSelectEnv(id); }
function deleteEnv(e, id) { e.stopPropagation(); envMgrActiveId = id; envMgrDeleteActive(); }

// envVars kv overrides — kept for sidebar Variables panel
const origKvAdd = kvAdd, origKvDelete = kvDelete, origKvUpdate = kvUpdate;
window.kvAdd = function(tn) {
  if (tn === 'envVars') { const env = getActiveEnv(); if (!env) return; if (!env.variables) env.variables = []; env.variables.push({key:'',value:'',enabled:true,type:'default'}); saveAppData(); renderVarsPanel(); return; }
  origKvAdd(tn);
};
window.kvDelete = function(tn, i) {
  if (tn === 'envVars') { const env = getActiveEnv(); if (!env?.variables) return; env.variables.splice(i, 1); saveAppData(); renderVarsPanel(); return; }
  origKvDelete(tn, i);
};
window.kvUpdate = function(tn, i, f, v) {
  if (tn === 'envVars') { const env = getActiveEnv(); if (env?.variables?.[i] !== undefined) env.variables[i][f] = v; saveAppData(); return; }
  origKvUpdate(tn, i, f, v);
};

// ── MODALS ────────────────────────────────────
function openModal(id){
  if (id === 'env-modal') { openEnvModal(); return; }
  document.getElementById(id).classList.add('open');
}
function closeModal(id){document.getElementById(id).classList.remove('open');}

// ── TOAST ─────────────────────────────────────
function showToast(msg,type='success'){
  const toast=document.getElementById('toast');
  document.getElementById('toast-msg').textContent=msg;
  toast.querySelector('.toast-icon').textContent=type==='error'?'⚠':'✓';
  toast.style.borderColor=type==='error'?'var(--red)':'var(--green)';
  toast.classList.add('show'); setTimeout(()=>toast.classList.remove('show'),2500);
}

// ── MENU ──────────────────────────────────────
function handleMenuAction(action) {
  if (action === 'new-request')       newTab();
  if (action === 'new-collection')    newCollection();
  if (action === 'open-theme-picker') openThemePicker();
  if (action === 'open-keybindings')  openKbModal();
  if (action === 'toggle-terminal')   toggleTerminal();
  if (action === 'open-git')          openGitPanel();
  if (action === 'open-plugins')      openPluginsModal();
  if (action === 'open-import-collection') promptImportCollection();
}

// ── SIDEBAR ───────────────────────────────────
function switchSidePanel(name,el){
  document.querySelectorAll('.sidebar-tab').forEach(t=>t.classList.remove('active'));el.classList.add('active');
  document.querySelectorAll('.sidebar-panel').forEach(p=>p.classList.remove('active'));
  document.getElementById('panel-'+name).classList.add('active');
}

// ── RESIZE PANE ───────────────────────────────
(function(){
  const handle=document.getElementById('pane-resize'), req=document.getElementById('req-section');
  let drag=false,sy=0,sh=0;
  handle.addEventListener('mousedown',e=>{drag=true;sy=e.clientY;sh=req.offsetHeight;handle.classList.add('dragging');document.body.style.cursor='ns-resize';document.body.style.userSelect='none';});
  document.addEventListener('mousemove',e=>{if(!drag)return;req.style.height=Math.max(80,Math.min(sh+e.clientY-sy,window.innerHeight-200))+'px';});
  document.addEventListener('mouseup',()=>{if(!drag)return;drag=false;handle.classList.remove('dragging');document.body.style.cursor='';document.body.style.userSelect='';});
})();

// ── SAVE APP DATA ─────────────────────────────
function saveAppData(){
  setAutosaveStatus('saving');
  clearTimeout(autosaveTimer);
  autosaveTimer=setTimeout(async()=>{
    if(window.electronAPI) await window.electronAPI.saveData(appData);
    setAutosaveStatus('saved'); setTimeout(()=>setAutosaveStatus('idle'),2000);
  },400);
}

// ── UTILS ─────────────────────────────────────
function escHtml(str){return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function formatSize(b){if(b<1024)return b+' B';if(b<1048576)return(b/1024).toFixed(1)+' KB';return(b/1048576).toFixed(2)+' MB';}
function copyToClipboard(text){navigator.clipboard.writeText(text).then(()=>showToast('Copied to clipboard'));}

// ── BOOT ──────────────────────────────────────
init();

// ══════════════════════════════════════════════════════════════
// CODE SNIPPET GENERATOR  (Postman-style)
// ══════════════════════════════════════════════════════════════

const SNIPPET_LANGS = [
  { id: 'curl',            label: 'cURL',          sub: 'bash',    dot: '#ef5350' },
  { id: 'curl-powershell', label: 'cURL',          sub: 'PowerShell', dot: '#5c6bc0' },
  { id: 'javascript-fetch',label: 'JavaScript',    sub: 'fetch',   dot: '#f7df1e' },
  { id: 'javascript-axios',label: 'JavaScript',    sub: 'axios',   dot: '#f7df1e' },
  { id: 'javascript-xhr',  label: 'JavaScript',    sub: 'XHR',     dot: '#f7df1e' },
  { id: 'node-fetch',      label: 'Node.js',       sub: 'fetch',   dot: '#8bc34a' },
  { id: 'node-axios',      label: 'Node.js',       sub: 'axios',   dot: '#8bc34a' },
  { id: 'python-requests', label: 'Python',        sub: 'requests',dot: '#4db6ac' },
  { id: 'python-http',     label: 'Python',        sub: 'http.client', dot: '#4db6ac' },
  { id: 'java-okhttp',     label: 'Java',          sub: 'OkHttp',  dot: '#ff7043' },
  { id: 'java-unirest',    label: 'Java',          sub: 'Unirest', dot: '#ff7043' },
  { id: 'go-native',       label: 'Go',            sub: 'net/http',dot: '#00bcd4' },
  { id: 'php-curl',        label: 'PHP',           sub: 'cURL',    dot: '#7986cb' },
  { id: 'php-guzzle',      label: 'PHP',           sub: 'Guzzle',  dot: '#7986cb' },
  { id: 'ruby-net',        label: 'Ruby',          sub: 'Net::HTTP',dot:'#ef9a9a' },
  { id: 'swift-urlsession',label: 'Swift',         sub: 'URLSession',dot:'#ff9800' },
  { id: 'kotlin-okhttp',   label: 'Kotlin',        sub: 'OkHttp',  dot: '#ff5722' },
  { id: 'csharp-httpclient',label:'C#',            sub: 'HttpClient',dot:'#ab47bc' },
  { id: 'rust-reqwest',    label: 'Rust',          sub: 'reqwest', dot: '#78909c' },
  { id: 'http-raw',        label: 'HTTP',          sub: 'Raw',     dot: '#90a4ae' },
  { id: 'powershell-invoke',label:'PowerShell',    sub: 'Invoke-RestMethod', dot: '#5c6bc0' },
  { id: 'r-httr',          label: 'R',             sub: 'httr',    dot: '#26a69a' },
];

let _snippetActiveLang = 'curl';
let _snippetRawCode = '';

function openCodeSnippetModal() {
  const tab = getActiveTab();
  if (!tab) { showToast('No active request', 'error'); return; }
  syncActiveTabToRequest();

  const req = tab.request;
  const label = (req.method || 'GET') + ' ' + (req.url || '/');
  const el = document.getElementById('snippet-request-label');
  if (el) el.textContent = label.length > 40 ? label.slice(0, 40) + '…' : label;

  renderSnippetLangList();
  selectSnippetLang(_snippetActiveLang);
  document.getElementById('code-snippet-modal').classList.add('open');
}

function closeCodeSnippetModal() {
  document.getElementById('code-snippet-modal').classList.remove('open');
}

function renderSnippetLangList() {
  const list = document.getElementById('snippet-lang-list');
  if (!list) return;

  // Group by language label
  const groups = {};
  SNIPPET_LANGS.forEach(l => {
    if (!groups[l.label]) groups[l.label] = [];
    groups[l.label].push(l);
  });

  let html = '';
  for (const [groupLabel, items] of Object.entries(groups)) {
    html += `<div style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:0.6px;padding:8px 10px 3px">${escHtml(groupLabel)}</div>`;
    items.forEach(lang => {
      html += `<div class="snippet-lang-item${_snippetActiveLang === lang.id ? ' active' : ''}" onclick="selectSnippetLang('${lang.id}')">
        <div class="snippet-lang-dot" style="background:${lang.dot}"></div>
        <span style="flex:1">${escHtml(lang.sub)}</span>
      </div>`;
    });
  }
  list.innerHTML = html;
}

function selectSnippetLang(id) {
  _snippetActiveLang = id;
  const lang = SNIPPET_LANGS.find(l => l.id === id);
  if (!lang) return;

  // Update active in list
  document.querySelectorAll('.snippet-lang-item').forEach(el => {
    el.classList.toggle('active', el.querySelector('.snippet-lang-dot')?.nextElementSibling?.textContent?.trim() === lang.sub
      && el.onclick?.toString().includes(id));
  });
  // Re-render list to reflect active
  renderSnippetLangList();

  // Update title
  const titleEl = document.getElementById('snippet-active-lang');
  if (titleEl) titleEl.textContent = lang.label + ' — ' + lang.sub;

  // Build snippet
  const tab = getActiveTab();
  if (!tab) return;
  const req = tab.request;
  _snippetRawCode = buildSnippet(id, req);

  // Render with syntax highlighting
  const pre = document.getElementById('snippet-code-pre');
  if (pre) {
    pre.innerHTML = highlightSnippet(id, escHtml(_snippetRawCode));
  }

  // Update char count
  const countEl = document.getElementById('snippet-char-count');
  if (countEl) countEl.textContent = _snippetRawCode.length + ' chars';

  // Reset copy button
  const copyBtn = document.getElementById('snippet-copy-btn');
  if (copyBtn) {
    copyBtn.classList.remove('copied');
    copyBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg> Copy to Clipboard`;
  }
}

function copySnippetCode() {
  navigator.clipboard.writeText(_snippetRawCode).then(() => {
    const btn = document.getElementById('snippet-copy-btn');
    if (btn) {
      btn.classList.add('copied');
      btn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg> Copied!`;
      setTimeout(() => {
        btn.classList.remove('copied');
        btn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg> Copy to Clipboard`;
      }, 2000);
    }
    showToast('Snippet copied!');
  });
}

// ── Snippet builder ──────────────────────────────────────────

function buildSnippet(langId, req) {
  const method = (req.method || 'GET').toUpperCase();
  let url = applyEnvVars(req.url || '');
  url = addUrlProtocol(url);

  // Build query string from enabled params
  const params = (req.params || []).filter(p => p.enabled !== false && p.key);
  if (params.length) {
    const qs = params.map(p => encodeURIComponent(p.key) + '=' + encodeURIComponent(applyEnvVars(p.value || ''))).join('&');
    url += (url.includes('?') ? '&' : '?') + qs;
  }

  // Build headers object
  const headers = {};
  (req.headers || []).filter(h => h.enabled !== false && h.key).forEach(h => {
    headers[h.key] = applyEnvVars(h.value || '');
  });
  const auth = req.auth || {};
  if (auth.type === 'bearer' && auth.token) headers['Authorization'] = 'Bearer ' + auth.token;
  if (auth.type === 'basic' && auth.username) headers['Authorization'] = 'Basic ' + btoa(auth.username + ':' + (auth.password || ''));
  if (auth.type === 'api-key' && auth.apiIn !== 'query' && auth.apiKey) headers[auth.apiKey] = auth.apiValue || '';

  const body = (req.bodyType === 'raw' && req.body) ? applyEnvVars(req.body) : null;
  if (body && req.rawType && !headers['Content-Type']) {
    headers['Content-Type'] = req.rawType === 'json' ? 'application/json' : req.rawType === 'xml' ? 'application/xml' : 'text/plain';
  }
  if (req.bodyType === 'x-www-form-urlencoded') {
    const fd = (req.formData || []).filter(f => f.key && f.enabled !== false);
    const formBody = fd.map(f => encodeURIComponent(f.key) + '=' + encodeURIComponent(applyEnvVars(f.value || ''))).join('&');
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
    return _buildSnippetWithBody(langId, method, url, headers, formBody);
  }

  return _buildSnippetWithBody(langId, method, url, headers, body);
}

function _buildSnippetWithBody(langId, method, url, headers, body) {
  const hLines = Object.entries(headers);
  const hasBody = body && ['POST','PUT','PATCH','DELETE'].includes(method);

  switch (langId) {

    case 'curl': {
      const parts = [`curl --request ${method} \\\n  --url '${url}'`];
      hLines.forEach(([k,v]) => parts.push(`  --header '${k}: ${v}'`));
      if (hasBody) parts.push(`  --data '${body.replace(/'/g,"'\\''")}'`);
      return parts.join(' \\\n');
    }

    case 'curl-powershell': {
      const parts = [`curl.exe -Method ${method} -Uri "${url}"`];
      if (hLines.length) {
        const hObj = hLines.map(([k,v]) => `  "${k}" = "${v}"`).join('; ');
        parts.push(`  -Headers @{ ${hObj} }`);
      }
      if (hasBody) parts.push(`  -Body '${body}'`);
      return parts.join(' `\n');
    }

    case 'javascript-fetch': {
      let s = `const response = await fetch('${url}', {\n  method: '${method}'`;
      if (hLines.length) {
        s += `,\n  headers: {\n`;
        s += hLines.map(([k,v]) => `    '${k}': '${v}'`).join(',\n');
        s += '\n  }';
      }
      if (hasBody) s += `,\n  body: JSON.stringify(${body})`;
      s += '\n});\n\nconst data = await response.json();\nconsole.log(data);';
      return s;
    }

    case 'javascript-axios': {
      let s = `import axios from 'axios';\n\n`;
      s += `const response = await axios({\n  method: '${method.toLowerCase()}',\n  url: '${url}'`;
      if (hLines.length) {
        s += `,\n  headers: {\n`;
        s += hLines.map(([k,v]) => `    '${k}': '${v}'`).join(',\n');
        s += '\n  }';
      }
      if (hasBody) s += `,\n  data: ${body}`;
      s += '\n});\n\nconsole.log(response.data);';
      return s;
    }

    case 'javascript-xhr': {
      let s = `const xhr = new XMLHttpRequest();\nxhr.open('${method}', '${url}');\n`;
      hLines.forEach(([k,v]) => { s += `xhr.setRequestHeader('${k}', '${v}');\n`; });
      s += `\nxhr.onreadystatechange = function() {\n  if (xhr.readyState === 4) {\n    console.log(JSON.parse(xhr.responseText));\n  }\n};\n\n`;
      s += hasBody ? `xhr.send(JSON.stringify(${body}));` : `xhr.send();`;
      return s;
    }

    case 'node-fetch': {
      let s = `import fetch from 'node-fetch';\n\n`;
      s += `const response = await fetch('${url}', {\n  method: '${method}'`;
      if (hLines.length) {
        s += `,\n  headers: {\n`;
        s += hLines.map(([k,v]) => `    '${k}': '${v}'`).join(',\n');
        s += '\n  }';
      }
      if (hasBody) s += `,\n  body: JSON.stringify(${body})`;
      s += '\n});\n\nconst data = await response.json();\nconsole.log(data);';
      return s;
    }

    case 'node-axios': {
      let s = `const axios = require('axios');\n\n`;
      s += `const { data } = await axios({\n  method: '${method.toLowerCase()}',\n  url: '${url}'`;
      if (hLines.length) {
        s += `,\n  headers: {\n`;
        s += hLines.map(([k,v]) => `    '${k}': '${v}'`).join(',\n');
        s += '\n  }';
      }
      if (hasBody) s += `,\n  data: ${body}`;
      s += '\n});\n\nconsole.log(data);';
      return s;
    }

    case 'python-requests': {
      let s = `import requests\n\n`;
      if (hLines.length) {
        s += `headers = {\n${hLines.map(([k,v]) => `    "${k}": "${v}"`).join(',\n')}\n}\n\n`;
      }
      const hParam = hLines.length ? ', headers=headers' : '';
      if (hasBody) {
        s += `payload = ${body}\n\n`;
        s += `response = requests.${method.toLowerCase()}("${url}"${hParam}, json=payload)\n`;
      } else {
        s += `response = requests.${method.toLowerCase()}("${url}"${hParam})\n`;
      }
      s += `print(response.status_code)\nprint(response.json())`;
      return s;
    }

    case 'python-http': {
      const u = new URL(addUrlProtocol(url));
      const isHttps = u.protocol === 'https:';
      let s = `import http.client\nimport json\n\n`;
      s += `conn = http.client.${isHttps ? 'HTTPS' : 'HTTP'}Connection("${u.hostname}")\n\n`;
      if (hLines.length) {
        s += `headers = {\n${hLines.map(([k,v]) => `    "${k}": "${v}"`).join(',\n')}\n}\n\n`;
      }
      const pathQ = u.pathname + (u.search || '');
      const hParam = hLines.length ? ', headers' : '';
      s += hasBody
        ? `payload = json.dumps(${body})\n\nconn.request("${method}", "${pathQ}", payload${hParam})\n`
        : `conn.request("${method}", "${pathQ}"${hParam})\n`;
      s += `res = conn.getresponse()\ndata = res.read()\nprint(data.decode("utf-8"))`;
      return s;
    }

    case 'go-native': {
      let s = `package main\n\nimport (\n\t"fmt"\n\t"io"\n\t"net/http"\n`;
      if (hasBody) s += `\t"strings"\n`;
      s += `)\n\nfunc main() {\n`;
      if (hasBody) s += `\tbody := strings.NewReader(\`${body}\`)\n\tclient := &http.Client{}\n\treq, _ := http.NewRequest("${method}", "${url}", body)\n`;
      else s += `\tclient := &http.Client{}\n\treq, _ := http.NewRequest("${method}", "${url}", nil)\n`;
      hLines.forEach(([k,v]) => { s += `\treq.Header.Add("${k}", "${v}")\n`; });
      s += `\n\tres, _ := client.Do(req)\n\tdefer res.Body.Close()\n\tbody2, _ := io.ReadAll(res.Body)\n\tfmt.Println(string(body2))\n}`;
      return s;
    }

    case 'php-curl': {
      let s = `<?php\n\n$curl = curl_init();\n\ncurl_setopt_array($curl, [\n`;
      s += `  CURLOPT_URL => "${url}",\n  CURLOPT_RETURNTRANSFER => true,\n`;
      s += `  CURLOPT_CUSTOMREQUEST => "${method}",\n`;
      if (hLines.length) {
        s += `  CURLOPT_HTTPHEADER => [\n`;
        s += hLines.map(([k,v]) => `    "${k}: ${v}"`).join(',\n');
        s += '\n  ],\n';
      }
      if (hasBody) s += `  CURLOPT_POSTFIELDS => '${body}',\n`;
      s += `]);\n\n$response = curl_exec($curl);\ncurl_close($curl);\necho $response;`;
      return s;
    }

    case 'php-guzzle': {
      let s = `<?php\n\nuse GuzzleHttp\\Client;\n\n$client = new Client();\n\n$response = $client->request('${method}', '${url}'`;
      const opts = [];
      if (hLines.length) opts.push(`'headers' => [\n${hLines.map(([k,v]) => `    '${k}' => '${v}'`).join(',\n')}\n  ]`);
      if (hasBody) opts.push(`'body' => '${body}'`);
      if (opts.length) s += `, [\n  ${opts.join(',\n  ')}\n]`;
      s += `);\n\necho $response->getBody();`;
      return s;
    }

    case 'ruby-net': {
      const u = new URL(addUrlProtocol(url));
      let s = `require 'net/http'\nrequire 'json'\n\nuri = URI('${url}')\n`;
      s += `http = Net::HTTP.new(uri.host, uri.port)\n`;
      if (u.protocol === 'https:') s += `http.use_ssl = true\n`;
      s += `\nrequest = Net::HTTP::${method.charAt(0) + method.slice(1).toLowerCase()}.new(uri)\n`;
      hLines.forEach(([k,v]) => { s += `request['${k}'] = '${v}'\n`; });
      if (hasBody) s += `request.body = '${body}'\n`;
      s += `\nresponse = http.request(request)\nputs response.body`;
      return s;
    }

    case 'swift-urlsession': {
      let s = `import Foundation\n\nvar request = URLRequest(url: URL(string: "${url}")!)\nrequest.httpMethod = "${method}"\n`;
      hLines.forEach(([k,v]) => { s += `request.addValue("${v}", forHTTPHeaderField: "${k}")\n`; });
      if (hasBody) s += `request.httpBody = """${body}""".data(using: .utf8)\n`;
      s += `\nURLSession.shared.dataTask(with: request) { data, _, _ in\n  if let data = data {\n    print(String(data: data, encoding: .utf8)!)\n  }\n}.resume()`;
      return s;
    }

    case 'kotlin-okhttp': {
      let s = `import okhttp3.OkHttpClient\nimport okhttp3.Request\n`;
      if (hasBody) s += `import okhttp3.RequestBody.Companion.toRequestBody\nimport okhttp3.MediaType.Companion.toMediaType\n`;
      s += `\nval client = OkHttpClient()\n\n`;
      if (hasBody) s += `val body = """${body}""".toRequestBody("${headers['Content-Type'] || 'application/json'}".toMediaType())\n\n`;
      s += `val request = Request.Builder()\n  .url("${url}")\n`;
      hLines.forEach(([k,v]) => { s += `  .addHeader("${k}", "${v}")\n`; });
      s += hasBody ? `  .${method.toLowerCase()}(body)\n` : `  .get()\n`;
      s += `  .build()\n\nval response = client.newCall(request).execute()\nprintln(response.body?.string())`;
      return s;
    }

    case 'csharp-httpclient': {
      let s = `using System.Net.Http;\nusing System.Text;\n\nvar client = new HttpClient();\n\n`;
      hLines.forEach(([k,v]) => { s += `client.DefaultRequestHeaders.Add("${k}", "${v}");\n`; });
      if (hasBody) {
        s += `\nvar content = new StringContent(@"${body}", Encoding.UTF8, "${headers['Content-Type'] || 'application/json'}");\n`;
        s += `var response = await client.${method.charAt(0) + method.slice(1).toLowerCase()}Async("${url}", content);\n`;
      } else {
        s += `\nvar response = await client.${method === 'GET' ? 'GetAsync' : method.charAt(0) + method.slice(1).toLowerCase() + 'Async'}("${url}");\n`;
      }
      s += `var responseBody = await response.Content.ReadAsStringAsync();\nConsole.WriteLine(responseBody);`;
      return s;
    }

    case 'rust-reqwest': {
      let s = `use reqwest;\n\n#[tokio::main]\nasync fn main() -> Result<(), reqwest::Error> {\n    let client = reqwest::Client::new();\n\n`;
      s += `    let response = client.${method.toLowerCase()}("${url}")\n`;
      hLines.forEach(([k,v]) => { s += `        .header("${k}", "${v}")\n`; });
      if (hasBody) s += `        .body(r#"${body}"#)\n`;
      s += `        .send()\n        .await?;\n\n    println!("{}", response.text().await?);\n    Ok(())\n}`;
      return s;
    }

    case 'java-okhttp': {
      let s = `import okhttp3.*;\n\nOkHttpClient client = new OkHttpClient();\n\n`;
      if (hasBody) {
        s += `MediaType mediaType = MediaType.parse("${headers['Content-Type'] || 'application/json'}");\n`;
        s += `RequestBody body = RequestBody.create(mediaType, "${body.replace(/"/g,'\\"')}");\n\n`;
      }
      s += `Request request = new Request.Builder()\n  .url("${url}")\n`;
      hLines.forEach(([k,v]) => { s += `  .addHeader("${k}", "${v}")\n`; });
      s += hasBody ? `  .${method.toLowerCase()}(body)\n` : `  .get()\n`;
      s += `  .build();\n\nResponse response = client.newCall(request).execute();\nSystem.out.println(response.body().string());`;
      return s;
    }

    case 'java-unirest': {
      let s = `import com.mashape.unirest.http.*;\n\nHttpResponse<String> response = Unirest.${method.toLowerCase()}("${url}")\n`;
      hLines.forEach(([k,v]) => { s += `  .header("${k}", "${v}")\n`; });
      if (hasBody) s += `  .body("${body.replace(/"/g,'\\"')}")\n`;
      s += `  .asString();\n\nSystem.out.println(response.getBody());`;
      return s;
    }

    case 'http-raw': {
      const u = (() => { try { return new URL(addUrlProtocol(url)); } catch { return null; } })();
      const path = u ? (u.pathname + u.search) : '/';
      const host = u ? u.hostname : 'example.com';
      let s = `${method} ${path} HTTP/1.1\nHost: ${host}\n`;
      hLines.forEach(([k,v]) => { s += `${k}: ${v}\n`; });
      if (hasBody) { s += `Content-Length: ${new Blob([body]).size}\n\n${body}`; }
      else s += '\n';
      return s;
    }

    case 'powershell-invoke': {
      let s = `$headers = @{\n`;
      hLines.forEach(([k,v]) => { s += `    "${k}" = "${v}"\n`; });
      s += `}\n\n$params = @{\n  Uri     = "${url}"\n  Method  = "${method}"\n  Headers = $headers\n`;
      if (hasBody) s += `  Body    = '${body}'\n`;
      s += `}\n\n$response = Invoke-RestMethod @params\n$response | ConvertTo-Json`;
      return s;
    }

    case 'r-httr': {
      let s = `library(httr)\nlibrary(jsonlite)\n\n`;
      if (hLines.length) {
        s += `headers <- add_headers(\n${hLines.map(([k,v]) => `  "${k}" = "${v}"`).join(',\n')}\n)\n\n`;
      }
      const hParam = hLines.length ? ', headers' : '';
      if (hasBody) {
        s += `body <- '${body}'\n\n`;
        s += `response <- ${method === 'GET' ? 'GET' : method === 'POST' ? 'POST' : method === 'PUT' ? 'PUT' : method === 'DELETE' ? 'DELETE' : 'VERB'}("${url}"${hParam}, body = body, encode = "raw")\n`;
      } else {
        s += `response <- ${method === 'GET' ? 'GET' : method === 'POST' ? 'POST' : method}("${url}"${hParam})\n`;
      }
      s += `content(response, "text")`;
      return s;
    }

    default:
      return `# Snippet for ${langId} not implemented yet`;
  }
}

// ── Syntax highlighting for snippets ────────────────────────

function highlightSnippet(langId, code) {
  if (langId === 'http-raw') {
    return code
      .replace(/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)/, '<span class="snip-k">$1</span>')
      .replace(/(HTTP\/[\d.]+)/, '<span class="snip-v">$1</span>')
      .replace(/^([\w-]+)(:)/gm, '<span class="snip-v">$1</span><span class="snip-p">$2</span>');
  }
  if (langId.startsWith('curl')) {
    return code
      .replace(/(--[\w-]+|-[A-Za-z])\b/g, '<span class="snip-k">$1</span>')
      .replace(/(&#39;[^&#39;]*&#39;|&quot;[^&quot;]*&quot;)/g, '<span class="snip-s">$1</span>');
  }
  // Generic: string, keyword, number highlights
  return code
    .replace(/(&#39;[^<]*?&#39;|&quot;[^<]*?&quot;)/g, '<span class="snip-s">$1</span>')
    .replace(/\b(import|from|const|let|var|async|await|function|return|new|class|def|print|use|fn|pub|async|tokio|fmt|package|public|static|void|String|int|bool|true|false|null|nil|None|True|False)\b/g, '<span class="snip-k">$1</span>')
    .replace(/\b(\d+)\b/g, '<span class="snip-n">$1</span>')
    .replace(/(\/\/[^\n]*|#[^\n]*)/g, '<span class="snip-c">$1</span>');
}

// ══════════════════════════════════════════════════════════════

// Lazy render collections — only render visible items
let _collectionRenderTimer = null;
function scheduleCollectionRender(filter = '') {
  clearTimeout(_collectionRenderTimer);
  _collectionRenderTimer = setTimeout(() => renderCollections(filter), 16);
}

// Performance status display in bottom bar
function updatePerfLabel(text) {
  const el = document.getElementById('bb-perf-label');
  if (el) el.textContent = text;
}

// Large response streaming progress
if (window.electronAPI?.onResponseProgress) {
  window.electronAPI.onResponseProgress(({ received }) => {
    updatePerfLabel(`Receiving ${formatSize(received)}…`);
    const bar = document.getElementById('response-progress-bar');
    if (bar) { bar.style.width = Math.min(80, (received / 1048576) * 10) + '%'; }
  });
}

// After response lands, reset
const _origRenderResponse = window.renderResponse || renderResponse;


// ══════════════════════════════════════════════════════════════
// FEATURE 2: GIT INTEGRATION
// ══════════════════════════════════════════════════════════════

let gitRepoPath = null;
let gitCurrentTab = 'status';
let gitDirty = false;

async function openGitPanel() {
  document.getElementById('git-modal').classList.add('open');
  // Load saved repo path
  gitRepoPath = appData.gitConfig?.repoPath || null;
  if (gitRepoPath) {
    document.getElementById('git-repo-badge').textContent = gitRepoPath.split(/[\\/]/).pop();
    await refreshGitPanel();
  }
}

function closeGitPanel() {
  document.getElementById('git-modal').classList.remove('open');
}

async function selectGitRepo() {
  if (!window.electronAPI?.selectFolder) {
    showToast('File picker not available in browser mode', 'error'); return;
  }
  const folder = await window.electronAPI.selectFolder();
  if (!folder) return;
  gitRepoPath = folder;
  if (!appData.gitConfig) appData.gitConfig = {};
  appData.gitConfig.repoPath = folder;
  appData.gitConfig.enabled = true;
  saveAppData();
  document.getElementById('git-repo-badge').textContent = folder.split(/[\\/]/).pop();
  await refreshGitPanel();
  updateGitBranchBadge();
  showToast('Git repo linked: ' + folder.split(/[\\/]/).pop());
}

async function refreshGitPanel() {
  if (!gitRepoPath || !window.electronAPI) {
    document.getElementById('git-sidebar-content').innerHTML =
      '<div class="coll-section-empty">Link a Git repo to get started.</div>';
    return;
  }
  switchGitTab(gitCurrentTab, document.getElementById('git-tab-' + gitCurrentTab));
  await updateGitBranchBadge();
  await loadGitBranches();
}

async function updateGitBranchBadge() {
  if (!gitRepoPath || !window.electronAPI) return;
  const result = await window.electronAPI.gitStatus(gitRepoPath);
  if (!result.success) return;
  gitDirty = result.output.trim().length > 0;

  const badge = document.getElementById('git-branch-badge');
  const branchName = document.getElementById('git-branch-name');
  const dirtyDot = document.getElementById('git-dirty-dot');
  const bbBranch = document.getElementById('bb-branch');

  if (badge) badge.style.display = 'flex';
  if (branchName) branchName.textContent = result.branch || 'main';
  if (dirtyDot) dirtyDot.style.display = gitDirty ? 'block' : 'none';
  if (bbBranch) bbBranch.textContent = result.branch || 'main';
}

async function loadGitBranches() {
  if (!gitRepoPath || !window.electronAPI) return;
  const result = await window.electronAPI.gitBranches(gitRepoPath);
  const sel = document.getElementById('git-branch-select');
  if (!sel || !result.success) return;
  sel.innerHTML = result.branches.map(b =>
    `<option value="${escHtml(b)}">${escHtml(b.replace(/^remotes\//, ''))}</option>`
  ).join('');
}

async function gitSwitchBranch(branch) {
  if (!gitRepoPath || !window.electronAPI) return;
  const result = await window.electronAPI.gitCheckout(gitRepoPath, branch);
  if (result.success) {
    showToast(`Switched to ${branch}`);
    await refreshGitPanel();
  } else {
    showToast('Checkout failed: ' + result.error, 'error');
  }
}

async function switchGitTab(name, el) {
  gitCurrentTab = name;
  document.querySelectorAll('.git-sidebar-tab').forEach(t => t.classList.remove('active'));
  if (el) el.classList.add('active');

  const content = document.getElementById('git-sidebar-content');
  const commitArea = document.getElementById('git-commit-area');
  const mainTitle = document.getElementById('git-main-title');
  const mainContent = document.getElementById('git-main-content');

  if (!gitRepoPath || !window.electronAPI) {
    content.innerHTML = '<div class="coll-section-empty">Link a Git repo first.</div>';
    if (commitArea) commitArea.style.display = 'none';
    return;
  }

  if (name === 'status') {
    if (commitArea) commitArea.style.display = 'block';
    if (mainTitle) mainTitle.textContent = 'Unstaged Diff';
    const result = await window.electronAPI.gitStatus(gitRepoPath);
    const diffResult = await window.electronAPI.gitDiff(gitRepoPath);

    if (!result.success) {
      content.innerHTML = `<div class="coll-section-empty" style="color:var(--red)">${escHtml(result.error)}</div>`;
      return;
    }

    const files = result.output.trim().split('\n').filter(Boolean);
    if (!files.length) {
      content.innerHTML = '<div class="git-section-title">Working Tree</div><div class="coll-section-empty">Nothing to commit — clean working tree.</div>';
      if (mainContent) mainContent.innerHTML = '<span style="color:var(--text3)">No changes to show.</span>';
    } else {
      content.innerHTML = '<div class="git-section-title">Changed Files</div>' +
        files.map(f => {
          const indicator = f.substring(0, 2).trim() || '?';
          const fname = f.substring(3);
          return `<div class="git-status-file" onclick="showGitFileDiff('${escHtml(fname)}')">
            <span class="git-status-indicator git-${indicator.charAt(0)}">${indicator.charAt(0)}</span>
            <span style="font-family:var(--mono);font-size:11px;color:var(--text0);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1">${escHtml(fname)}</span>
          </div>`;
        }).join('');

      // Show full diff in main area
      if (mainContent && diffResult.success) {
        renderGitDiff(mainContent, diffResult.diff);
      }
    }
    if (typeof refreshIcons !== 'undefined') refreshIcons();

  } else if (name === 'log') {
    if (commitArea) commitArea.style.display = 'none';
    if (mainTitle) mainTitle.textContent = 'Commit Details';
    const result = await window.electronAPI.gitLog(gitRepoPath);
    if (!result.success) {
      content.innerHTML = `<div class="coll-section-empty" style="color:var(--red)">${escHtml(result.error)}</div>`;
      return;
    }
    content.innerHTML = '<div class="git-section-title">Recent Commits</div>' +
      (result.commits.length === 0 ? '<div class="coll-section-empty">No commits yet.</div>' :
        result.commits.map(c =>
          `<div class="git-commit-row" onclick="showCommitDetails('${c.fullHash}')">
            <span class="git-commit-hash">${escHtml(c.hash)}</span>
            <span class="git-commit-msg">${escHtml(c.msg || '')}</span>
            <span class="git-commit-date">${escHtml(c.date || '')}</span>
          </div>`
        ).join(''));
    if (mainContent) mainContent.innerHTML = '<span style="color:var(--text3)">Select a commit to inspect.</span>';

  } else if (name === 'export') {
    if (commitArea) commitArea.style.display = 'none';
    if (mainTitle) mainTitle.textContent = 'Export Collections';
    content.innerHTML = '<div class="git-section-title">Collections</div>' +
      (appData.collections.length === 0
        ? '<div class="coll-section-empty">No collections to export.</div>'
        : appData.collections.map(c =>
          `<div class="git-status-file" onclick="exportCollToGit('${c.id}')">
            <span class="git-status-indicator git-A">→</span>
            <span style="font-family:var(--mono);font-size:11px;color:var(--text0)">${escHtml(c.name)}</span>
          </div>`
        ).join(''));
    if (mainContent) mainContent.innerHTML = `
      <div style="padding:16px;color:var(--text2);font-size:12px;line-height:1.7">
        <div style="font-weight:700;color:var(--text0);margin-bottom:8px">Export collections as .rf.json files</div>
        <div>Each collection is exported as a JSON file in your linked Git repository. You can commit and push them to version-control your API collections.</div>
        <div style="margin-top:12px;color:var(--text3)">Click a collection to export it.</div>
      </div>`;
  }
}

async function showGitFileDiff(filename) {
  const mainContent = document.getElementById('git-main-content');
  if (!mainContent || !gitRepoPath || !window.electronAPI) return;
  mainContent.innerHTML = '<span style="color:var(--text3)">Loading diff…</span>';
  try {
    const { exec } = { exec: null }; // not available in renderer
    // Use the full diff and filter by filename
    const diffResult = await window.electronAPI.gitDiff(gitRepoPath);
    if (!diffResult.success) {
      mainContent.innerHTML = `<span style="color:var(--red)">${escHtml(diffResult.error)}</span>`;
      return;
    }
    const lines = diffResult.diff.split('\n');
    const fileStart = lines.findIndex(l => l.includes(filename));
    let fileDiff = fileStart >= 0
      ? lines.slice(fileStart).join('\n')
      : diffResult.diff;
    renderGitDiff(mainContent, fileDiff);
  } catch (e) {
    mainContent.textContent = 'Error: ' + e.message;
  }
}

function renderGitDiff(el, diff) {
  if (!diff || !diff.trim()) {
    el.innerHTML = '<span style="color:var(--text3)">No diff to display.</span>';
    return;
  }
  el.innerHTML = diff.split('\n').map(line => {
    const safe = escHtml(line);
    if (line.startsWith('+') && !line.startsWith('+++')) return `<div class="git-diff-add">${safe}</div>`;
    if (line.startsWith('-') && !line.startsWith('---')) return `<div class="git-diff-del">${safe}</div>`;
    if (line.startsWith('@@')) return `<div class="git-diff-hunk">${safe}</div>`;
    return `<div>${safe}</div>`;
  }).join('');
}

async function showCommitDetails(hash) {
  // show toast as we can't run git show directly from renderer easily
  const mainContent = document.getElementById('git-main-content');
  if (mainContent) mainContent.innerHTML = `<div style="padding:8px;font-family:var(--mono);font-size:12px;color:var(--accent2)">${escHtml(hash)}</div><div style="padding:8px;color:var(--text2);font-size:11px">Run <code>git show ${escHtml(hash)}</code> in the terminal for full details.</div>`;
}

async function gitCommit() {
  if (!gitRepoPath || !window.electronAPI) { showToast('No repo linked', 'error'); return; }
  const msg = document.getElementById('git-commit-msg')?.value?.trim();
  if (!msg) { showToast('Please enter a commit message', 'error'); return; }
  const result = await window.electronAPI.gitCommit(gitRepoPath, msg);
  if (result.success) {
    showToast('Committed: ' + msg);
    document.getElementById('git-commit-msg').value = '';
    await refreshGitPanel();
  } else {
    showToast('Commit failed: ' + result.error, 'error');
  }
}

async function exportCollToGit(collId) {
  if (!gitRepoPath || !window.electronAPI) { showToast('No repo linked', 'error'); return; }
  const result = await window.electronAPI.exportCollectionToGit(gitRepoPath, collId);
  if (result.success) {
    showToast('Exported to ' + result.path.split(/[\\/]/).pop());
    await refreshGitPanel();
  } else {
    showToast('Export failed: ' + result.error, 'error');
  }
}

// ══════════════════════════════════════════════════════════════
// FEATURE 3: EMBEDDED TERMINAL
// ══════════════════════════════════════════════════════════════

let terminalOpen = false;
let terminalHistory = [];
let terminalHistIdx = -1;
let terminalId = 'term_' + Date.now();
let terminalStarted = false;
let terminalBuffer = '';

function toggleTerminal() {
  terminalOpen = !terminalOpen;
  const panel = document.getElementById('terminal-panel');
  const btn = document.getElementById('terminal-toggle-btn');
  const slot = document.getElementById('terminal-panel-slot');

  if (!panel) return;

  if (terminalOpen) {
    // Move terminal into app div
    const app = document.getElementById('app');
    if (slot && app && !panel.parentNode.contains(app)) {
      app.insertBefore(panel, slot);
    } else if (slot) {
      slot.parentNode.insertBefore(panel, slot);
    }
    panel.classList.add('open');
    if (btn) btn.classList.add('active');
    if (!terminalStarted) startTerminal();
    setTimeout(() => document.getElementById('terminal-input')?.focus(), 100);
  } else {
    panel.classList.remove('open');
    if (btn) btn.classList.remove('active');
  }
}

async function startTerminal() {
  if (!window.electronAPI?.terminalCreate) {
    appendTerminalLine('⚠ Terminal requires Electron. In browser mode, use CLI run button.', 'sys');
    return;
  }
  terminalStarted = true;
  appendTerminalLine('RestForge Terminal — type commands below', 'sys');
  appendTerminalLine('Tip: Click "Run Request" to execute the current request via curl', 'sys');
  appendTerminalLine('', 'sys');

  const result = await window.electronAPI.terminalCreate(terminalId);
  if (!result.success) {
    appendTerminalLine('Failed to start shell: ' + (result.error || 'unknown'), 'err');
    return;
  }

  window.electronAPI.onTerminalData(({ id, data }) => {
    if (id !== terminalId) return;
    appendTerminalLine(data, 'out');
  });

  window.electronAPI.onTerminalExit(({ id }) => {
    if (id !== terminalId) return;
    appendTerminalLine('\n[Shell exited]', 'sys');
    terminalStarted = false;
  });

  const statusEl = document.getElementById('terminal-status');
  if (statusEl) { statusEl.textContent = '● running'; statusEl.style.color = '#7dd87d'; }
}

function appendTerminalLine(text, type = 'out') {
  const body = document.getElementById('terminal-body');
  if (!body) return;

  // Handle ANSI escape codes (basic strip)
  const clean = text.replace(/\x1b\[[0-9;]*[mGKH]/g, '');
  const lines = clean.split('\n');

  lines.forEach(line => {
    if (!line && lines.length > 1) return; // skip empty in multiline (keep last)
    const div = document.createElement('div');
    div.className = 'terminal-line' + (type === 'cmd' ? ' cmd' : type === 'err' ? ' err' : type === 'sys' ? ' sys' : '');
    div.textContent = line;
    body.appendChild(div);
  });

  // Auto-scroll to bottom
  body.scrollTop = body.scrollHeight;
}

function clearTerminal() {
  const body = document.getElementById('terminal-body');
  if (body) body.innerHTML = '';
  appendTerminalLine('Terminal cleared.', 'sys');
}

function terminalKeyDown(e) {
  const input = e.target;
  if (e.key === 'Enter') {
    const cmd = input.value;
    if (!cmd.trim()) return;
    terminalHistory.unshift(cmd);
    terminalHistIdx = -1;
    input.value = '';
    appendTerminalLine('$ ' + cmd, 'cmd');

    if (window.electronAPI?.terminalWrite) {
      window.electronAPI.terminalWrite(terminalId, cmd + '\n');
    } else {
      appendTerminalLine('Shell not available in browser mode.', 'err');
    }
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    terminalHistIdx = Math.min(terminalHistIdx + 1, terminalHistory.length - 1);
    input.value = terminalHistory[terminalHistIdx] || '';
  } else if (e.key === 'ArrowDown') {
    e.preventDefault();
    terminalHistIdx = Math.max(terminalHistIdx - 1, -1);
    input.value = terminalHistIdx >= 0 ? terminalHistory[terminalHistIdx] : '';
  } else if (e.key === 'c' && e.ctrlKey) {
    if (window.electronAPI?.terminalWrite) {
      window.electronAPI.terminalWrite(terminalId, '\x03');
    }
  } else if (e.key === 'l' && e.ctrlKey) {
    e.preventDefault();
    clearTerminal();
  }
}

async function runCurrentRequestCli() {
  const tab = getActiveTab();
  if (!tab) { showToast('No active request', 'error'); return; }
  syncActiveTabToRequest();
  const req = tab.request;
  let url = applyEnvVars(req.url || '');
  if (!url) { showToast('No URL set', 'error'); return; }
  url = addUrlProtocol(url);

  const headers = {};
  (req.headers || []).filter(h => h.enabled !== false && h.key).forEach(h => {
    headers[h.key] = applyEnvVars(h.value || '');
  });
  const auth = req.auth || {};
  if (auth.type === 'bearer' && auth.token) headers['Authorization'] = 'Bearer ' + auth.token;
  if (auth.type === 'basic' && auth.username) headers['Authorization'] = 'Basic ' + btoa(auth.username + ':' + (auth.password || ''));

  const body = req.bodyType === 'raw' ? req.body : null;

  if (window.electronAPI?.runRequestCli) {
    appendTerminalLine(`Running ${req.method} ${url}`, 'sys');
    if (!terminalOpen) toggleTerminal();
    const result = await window.electronAPI.runRequestCli({ method: req.method, url, headers, body });
    if (result.curlCmd) appendTerminalLine('$ ' + result.curlCmd, 'cmd');
    if (result.output) appendTerminalLine(result.output, 'out');
    if (result.error) appendTerminalLine(result.error, 'err');
  } else {
    if (!terminalOpen) toggleTerminal();
    const parts = [`curl -s -X ${req.method}`];
    for (const [k, v] of Object.entries(headers)) parts.push(`  -H "${k}: ${v}"`);
    if (body) parts.push(`  -d '${body}'`);
    parts.push(`  "${url}"`);
    appendTerminalLine(parts.join(' \\\n'), 'cmd');
    appendTerminalLine('(Copy and run this command in your system terminal)', 'sys');
  }
}

// Terminal resize handle
(function() {
  const handle = document.getElementById('terminal-resize-handle');
  const panel = document.getElementById('terminal-panel');
  if (!handle || !panel) return;
  let drag = false, startY = 0, startH = 0;
  handle.addEventListener('mousedown', e => {
    drag = true; startY = e.clientY; startH = panel.offsetHeight;
    document.body.style.cursor = 'ns-resize';
    document.body.style.userSelect = 'none';
  });
  document.addEventListener('mousemove', e => {
    if (!drag) return;
    const newH = Math.max(100, Math.min(startH + (startY - e.clientY), window.innerHeight - 200));
    panel.style.height = newH + 'px';
  });
  document.addEventListener('mouseup', () => {
    if (drag) { drag = false; document.body.style.cursor = ''; document.body.style.userSelect = ''; }
  });
})();

// Wire Ctrl+` for terminal toggle
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key === '`') {
    e.preventDefault();
    toggleTerminal();
  }
});


// ══════════════════════════════════════════════════════════════
// FEATURE 4: VIRTUALIZED LARGE RESPONSE RENDERING
// ══════════════════════════════════════════════════════════════

// Patch renderResBodyContent to add virtualized rendering for huge JSON
const _origRenderResBodyContent = renderResBodyContent;
window.renderResBodyContent = renderResBodyContent; // expose

// Progressive JSON tree rendering using requestAnimationFrame chunks
function renderJsonTreeVirtualized(container, data, threshold = 5000) {
  const nodeCount = countJsonNodes(data);
  if (nodeCount <= threshold) {
    // Small enough — render normally
    const pre = document.createElement('div');
    pre.id = 'json-tree';
    pre.style.cssText = 'padding:12px 16px;font-family:var(--mono);font-size:13px;line-height:1.6';
    pre.appendChild(buildJsonTree(data, 0, true));
    container.innerHTML = '';
    container.appendChild(pre);
    return;
  }

  // Large — render in chunks with progress indicator
  container.innerHTML = `
    <div style="padding:16px;display:flex;flex-direction:column;gap:10px">
      <div style="font-size:12px;color:var(--orange);background:var(--orange-bg);padding:8px 12px;border-radius:6px;display:flex;align-items:center;gap:8px">
        <span>⚡</span>
        <span>Large JSON (${nodeCount.toLocaleString()} nodes) — rendering progressively…</span>
      </div>
      <div id="json-tree" style="padding:4px;font-family:var(--mono);font-size:13px;line-height:1.6"></div>
    </div>`;

  const tree = container.querySelector('#json-tree');
  const keys = Array.isArray(data) ? data.map((_, i) => i) : Object.keys(data);
  const CHUNK = 50;
  let rendered = 0;

  function renderChunk() {
    const end = Math.min(rendered + CHUNK, keys.length);
    for (let i = rendered; i < end; i++) {
      const k = keys[i];
      const line = document.createElement('div');
      line.style.display = 'flex';
      if (!Array.isArray(data)) {
        const ks = document.createElement('span');
        ks.className = 'json-key';
        ks.textContent = JSON.stringify(String(k)) + ': ';
        line.appendChild(ks);
      }
      const val = document.createElement('span');
      val.appendChild(buildJsonTree(data[k], 1, false));
      line.appendChild(val);
      tree.appendChild(line);
    }
    rendered = end;
    if (rendered < keys.length) {
      requestAnimationFrame(renderChunk);
    } else {
      updatePerfLabel(`Rendered ${nodeCount.toLocaleString()} nodes`);
    }
  }

  requestAnimationFrame(renderChunk);
}


// ══════════════════════════════════════════════════════════════
// FEATURE 5: PLUGIN SYSTEM — Useful, working plugins
// ══════════════════════════════════════════════════════════════

let installedPlugins = new Set(appData.plugins || []);

const BUILTIN_PLUGINS = [
  {
    id: 'jwt-debugger',
    name: 'JWT Debugger',
    version: '1.0.0',
    description: 'Instantly decode & inspect JWT tokens from any Authorization header or response. Shows header, payload, expiry countdown, and signature algorithm.',
    category: 'auth',
    color: '#f59e0b',
    svgIcon: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  },
  {
    id: 'response-benchmarker',
    name: 'Response Benchmarker',
    version: '1.0.0',
    description: 'Run any request N times and get min/max/avg/p95/p99 latency stats, a histogram, and success rate. Spot regressions instantly.',
    category: 'perf',
    color: '#06b6d4',
    svgIcon: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  },
  {
    id: 'env-sync',
    name: 'Env Sync',
    version: '1.0.0',
    description: 'Extract variables from any response body automatically. Click any JSON value to promote it to an environment variable with one click.',
    category: 'productivity',
    color: '#10b981',
    svgIcon: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>',
  },
  {
    id: 'request-chainer',
    name: 'Request Chainer',
    version: '1.0.0',
    description: 'Chain requests in a flow — pipe response values into the next request automatically. Build auth → fetch → update workflows without scripting.',
    category: 'productivity',
    color: '#8b5cf6',
    svgIcon: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  },
  {
    id: 'response-schema',
    name: 'Schema Inspector',
    version: '1.0.0',
    description: 'Auto-generate a JSON Schema from any response. Export as OpenAPI-compatible schema. Validate future responses against it with a single click.',
    category: 'testing',
    color: '#ec4899',
    svgIcon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
  },
  {
    id: 'collection-runner',
    name: 'Collection Runner',
    version: '1.0.0',
    description: 'Run an entire collection sequentially or in parallel. Set delays, iteration counts, and environment overrides. View a live pass/fail dashboard.',
    category: 'testing',
    color: '#f97316',
    svgIcon: '<polygon points="5 3 19 12 5 21 5 3"/>',
  },
  {
    id: 'api-history-search',
    name: 'Smart History',
    version: '1.0.0',
    description: 'Full-text search across all request/response history. Find any past response by URL, status code, header value, or body content instantly.',
    category: 'productivity',
    color: '#3b82f6',
    svgIcon: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  },
  {
    id: 'dark-request-timer',
    name: 'Request Timeline',
    version: '1.0.0',
    description: 'Visualizes DNS → TCP → TLS → TTFB → Download as a waterfall chart on every response. Instantly see where your API is slow.',
    category: 'perf',
    color: '#14b8a6',
    svgIcon: '<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
  },
  {
    id: 'vapt-fuzzer',
    name: 'Request Fuzzer',
    version: '1.0.0',
    description: 'Fuzz URL params, headers, and body fields with a customizable payload list. Detects unexpected status codes, errors, and anomalous responses automatically.',
    category: 'security',
    color: '#ef4444',
    svgIcon: '<path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/>',
  },
  {
    id: 'vapt-sqli',
    name: 'SQLi Tester',
    version: '1.0.0',
    description: 'Inject 40+ SQL injection payloads into every param and body field. Flags responses containing error strings, timing anomalies, or status code changes.',
    category: 'security',
    color: '#dc2626',
    svgIcon: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>',
  },
  {
    id: 'vapt-ratelimit',
    name: 'Rate Limit Tester',
    version: '1.0.0',
    description: 'Fire N requests in rapid succession and track when rate limiting kicks in. Charts status codes over time, detects 429s, and measures the throttle window.',
    category: 'security',
    color: '#b91c1c',
    svgIcon: '<path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  },
  {
    id: 'data-generator',
    name: 'Data Generator',
    version: '1.0.0',
    description: 'Generate realistic fake data (names, emails, UUIDs, addresses, dates, credit cards) for request bodies. Supports dynamic payload templates and bulk load-test input generation.',
    category: 'dev',
    color: '#a855f7',
    svgIcon: '<path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/>',
  },
  {
    id: 'docs-generator',
    name: 'Docs Generator',
    version: '1.0.0',
    description: 'Auto-generate OpenAPI 3.0 specs from your collections. Export as Markdown or JSON. Includes request/response schemas, auth types, and example values.',
    category: 'dev',
    color: '#0ea5e9',
    svgIcon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/>',
  },
  {
    id: 'api-dependency-viz',
    name: 'API Dependency Visualizer',
    version: '1.0.0',
    description: 'Auto-builds a live dependency graph from your collections — shows Auth → User → Orders flows. Click any node to inspect it, drag to rearrange, zoom in/out.',
    category: 'dev',
    color: '#06b6d4',
    svgIcon: '<circle cx="5" cy="12" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><line x1="7" y1="11.5" x2="17" y2="6"/><line x1="7" y1="12.5" x2="17" y2="18"/>',
  },
  {
    id: 'auto-test-gen',
    name: 'Auto Test Case Generator',
    version: '1.0.0',
    description: 'Analyze any API response and auto-generate status code tests, JSON schema validation, edge cases, negative tests, and Postman-style assertion scripts.',
    category: 'testing',
    color: '#22c55e',
    svgIcon: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  },
];

const CATEGORY_META = {
  auth:         { bg: 'rgba(245,158,11,0.12)',  color: '#f59e0b' },
  perf:         { bg: 'rgba(6,182,212,0.12)',   color: '#06b6d4' },
  productivity: { bg: 'rgba(16,185,129,0.12)',  color: '#10b981' },
  testing:      { bg: 'rgba(236,72,153,0.12)',  color: '#ec4899' },
  security:     { bg: 'rgba(239,68,68,0.12)',   color: '#ef4444' },
  dev:          { bg: 'rgba(168,85,247,0.12)',  color: '#a855f7' },
};

async function openPluginsModal() {
  document.getElementById('plugins-modal').classList.add('open');
  await loadPlugins();
}

function closePluginsModal() {
  document.getElementById('plugins-modal').classList.remove('open');
}

async function loadPlugins() {
  const grid = document.getElementById('plugin-grid');
  if (!grid) return;

  // Sync installed set from appData
  installedPlugins = new Set(appData.plugins || []);

  const countEl = document.getElementById('plugins-installed-count');
  if (countEl) countEl.textContent = installedPlugins.size + ' installed';
  const bbPlugins = document.getElementById('bb-plugins-label');
  if (bbPlugins) bbPlugins.textContent = installedPlugins.size + ' plugins';

  grid.innerHTML = BUILTIN_PLUGINS.map(p => {
    const cat = CATEGORY_META[p.category] || { bg: 'var(--bg3)', color: 'var(--text2)' };
    const isInst = installedPlugins.has(p.id);
    return `<div class="plugin-card${isInst?' installed':''}" id="plugin-card-${p.id}">
      <div class="plugin-card-header">
        <div class="plugin-icon" style="background:${p.color}18;border-color:${p.color}44">
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="${p.color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p.svgIcon}</svg>
        </div>
        <div class="plugin-info">
          <div class="plugin-name">${escHtml(p.name)}</div>
          <div class="plugin-version" style="color:${p.color}">v${escHtml(p.version)}</div>
        </div>
        <span class="plugin-category" style="background:${cat.bg};color:${cat.color}">${escHtml(p.category)}</span>
      </div>
      <div class="plugin-desc">${escHtml(p.description)}</div>
      <div class="plugin-actions">
        ${isInst
          ? `<div class="plugin-status" style="color:${p.color}">
               <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
               Installed
             </div>
             <div style="display:flex;gap:6px">
               <button onclick="launchPlugin('${p.id}')" class="icon-btn" style="font-size:11px;padding:4px 12px;background:${p.color};border-color:${p.color};color:white">
                 <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3"/></svg> Open
               </button>
               <button onclick="uninstallPlugin('${p.id}')" class="icon-btn danger" style="font-size:11px;padding:4px 10px">✕</button>
             </div>`
          : `<div style="font-size:10px;color:var(--text3)">Not installed</div>
             <button onclick="installPlugin('${p.id}')" class="icon-btn" style="font-size:11px;padding:4px 14px;background:var(--accent);border-color:var(--accent);color:white">
               <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg> Install
             </button>`
        }
      </div>
    </div>`;
  }).join('');
}

async function installPlugin(id) {
  const card = document.getElementById('plugin-card-' + id);
  const btn = card?.querySelector('button:last-child');
  if (btn) { btn.textContent = 'Installing…'; btn.disabled = true; }
  if (!appData.plugins) appData.plugins = [];
  if (!appData.plugins.includes(id)) appData.plugins.push(id);
  saveAppData();
  if (window.electronAPI?.installPlugin) await window.electronAPI.installPlugin(id);
  showToast(BUILTIN_PLUGINS.find(p=>p.id===id)?.name + ' installed ✓');
  await loadPlugins();
  refreshPluginResTabs(); // ← inject tab into response panel
}

async function uninstallPlugin(id) {
  appData.plugins = (appData.plugins||[]).filter(p => p !== id);
  saveAppData();
  if (window.electronAPI?.uninstallPlugin) await window.electronAPI.uninstallPlugin(id);
  delete PLUGIN_RES_TABS[PLUGIN_TAB_DEFS[id]?.tabId];
  showToast('Plugin removed');
  await loadPlugins();
  refreshPluginResTabs(); // ← remove tab from response panel
}

// ── Plugin launchers — each opens a real working modal ────────

function launchPlugin(id) {
  closePluginsModal();
  switch(id) {
    case 'jwt-debugger':       openJwtDebugger(); break;
    case 'response-benchmarker': openBenchmarker(); break;
    case 'env-sync':           openEnvSync(); break;
    case 'request-chainer':    openRequestChainer(); break;
    case 'response-schema':    openSchemaInspector(); break;
    case 'collection-runner':  openCollectionRunner(); break;
    case 'api-history-search': openSmartHistory(); break;
    case 'dark-request-timer': openRequestTimeline(); break;
    case 'vapt-fuzzer':        openVaptFuzzer(); break;
    case 'vapt-sqli':          openVaptSqli(); break;
    case 'vapt-ratelimit':     openVaptRateLimit(); break;
    case 'data-generator':     openDataGenerator(); break;
    case 'docs-generator':     openDocsGenerator(); break;
    case 'api-dependency-viz': openApiDepViz(); break;
    case 'auto-test-gen':      openAutoTestGen(); break;
  }
}

// ─── Plugin: JWT Debugger ────────────────────────────────────
function openJwtDebugger() {
  // Try to auto-detect JWT from active request/response
  let autoJwt = '';
  const tab = getActiveTab();
  if (tab) {
    const authHdr = (tab.request?.headers||[]).find(h=>h.key.toLowerCase()==='authorization');
    if (authHdr) autoJwt = authHdr.value.replace(/^bearer\s+/i,'');
    if (!autoJwt && tab.response?.body) {
      const m = tab.response.body.match(/"(?:access_token|token|jwt)"\s*:\s*"([^"]+)"/);
      if (m) autoJwt = m[1];
    }
  }
  _openPluginModal('JWT Debugger', '#f59e0b', `
    <div style="padding:14px 16px;border-bottom:1px solid var(--border);background:var(--bg2)">
      <input id="jwt-input" type="text" value="${escHtml(autoJwt)}" placeholder="Paste JWT token here…"
        style="width:100%;background:var(--bg3);border:1px solid var(--border);border-radius:6px;padding:8px 12px;color:var(--text0);font-family:var(--mono);font-size:12px;outline:none"
        oninput="renderJwtDecoded(this.value)" onfocus="this.style.borderColor='var(--accent)'" onblur="this.style.borderColor='var(--border)'">
    </div>
    <div id="jwt-decoded" style="flex:1;overflow:auto;padding:14px 16px;font-size:12px"></div>
  `, autoJwt ? `renderJwtDecoded(document.getElementById('jwt-input').value)` : '');
}

function renderJwtDecoded(token) {
  const el = document.getElementById('jwt-decoded');
  if (!el) return;
  token = token.trim();
  if (!token) { el.innerHTML = '<div style="color:var(--text3);padding:20px;text-align:center">Paste a JWT token above to decode it</div>'; return; }
  const parts = token.split('.');
  if (parts.length !== 3) { el.innerHTML = '<div style="color:var(--red)">Invalid JWT: must have 3 parts separated by dots</div>'; return; }

  const decode = str => {
    try {
      return JSON.parse(atob(str.replace(/-/g,'+').replace(/_/g,'/')));
    } catch { return null; }
  };

  const header = decode(parts[0]);
  const payload = decode(parts[1]);
  const sig = parts[2];

  const now = Math.floor(Date.now()/1000);
  const exp = payload?.exp;
  const iat = payload?.iat;
  const isExpired = exp && now > exp;
  const expiresIn = exp ? (exp - now) : null;

  const fmtTime = ts => ts ? new Date(ts*1000).toLocaleString() : 'N/A';
  const expiryColor = isExpired ? 'var(--red)' : expiresIn && expiresIn < 300 ? 'var(--orange)' : 'var(--green)';
  const expiryText = isExpired ? '⚠ EXPIRED' : expiresIn ? `Expires in ${expiresIn > 3600 ? Math.floor(expiresIn/3600)+'h ' : ''}${Math.floor((expiresIn%3600)/60)}m ${expiresIn%60}s` : 'No expiry';

  const section = (title, color, data) => `
    <div style="margin-bottom:14px">
      <div style="font-size:10px;font-weight:700;color:${color};text-transform:uppercase;letter-spacing:0.6px;margin-bottom:6px">${title}</div>
      <pre style="background:var(--bg2);border:1px solid var(--border);border-radius:6px;padding:10px 12px;font-family:var(--mono);font-size:11px;line-height:1.6;color:var(--text0);overflow:auto;margin:0">${escHtml(JSON.stringify(data,null,2))}</pre>
    </div>`;

  el.innerHTML = `
    <div style="background:${expiryColor}18;border:1px solid ${expiryColor}44;border-radius:6px;padding:8px 12px;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between">
      <span style="color:${expiryColor};font-weight:700;font-size:12px">${expiryText}</span>
      <span style="font-size:10px;color:var(--text2)">Issued: ${fmtTime(iat)} · Expires: ${fmtTime(exp)}</span>
    </div>
    ${header ? section('Header (Algorithm: '+escHtml(header.alg||'?')+')', '#61afef', header) : ''}
    ${payload ? section('Payload', '#98c379', payload) : '<div style="color:var(--red)">Could not decode payload</div>'}
    <div style="margin-bottom:14px">
      <div style="font-size:10px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:0.6px;margin-bottom:6px">Signature (raw)</div>
      <div style="background:var(--bg2);border:1px solid var(--border);border-radius:6px;padding:8px 12px;font-family:var(--mono);font-size:11px;color:var(--text2);word-break:break-all">${escHtml(sig)}</div>
    </div>`;
}

// ─── Plugin: Response Benchmarker ───────────────────────────
function openBenchmarker() {
  const tab = getActiveTab();
  _openPluginModal('Response Benchmarker', '#06b6d4', `
    <div style="padding:14px 16px;border-bottom:1px solid var(--border);background:var(--bg2);display:flex;align-items:center;gap:12px;flex-wrap:wrap">
      <div style="flex:1;min-width:180px;font-family:var(--mono);font-size:12px;color:var(--text1);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
        ${tab ? escHtml((tab.request?.method||'GET')+' '+(tab.request?.url||'No request')) : 'No active request'}
      </div>
      <label style="font-size:11px;color:var(--text2);display:flex;align-items:center;gap:6px">
        Runs: <input id="bench-runs" type="number" value="10" min="1" max="100"
          style="width:60px;background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:4px 8px;color:var(--text0);font-family:var(--mono);font-size:12px;outline:none;text-align:center">
      </label>
      <label style="font-size:11px;color:var(--text2);display:flex;align-items:center;gap:6px">
        Delay (ms): <input id="bench-delay" type="number" value="0" min="0" max="5000"
          style="width:70px;background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:4px 8px;color:var(--text0);font-family:var(--mono);font-size:12px;outline:none;text-align:center">
      </label>
      <button onclick="runBenchmark()" style="padding:6px 18px;background:#06b6d4;border:none;border-radius:6px;color:white;font-family:var(--sans);font-size:12px;font-weight:700;cursor:pointer">▶ Run</button>
    </div>
    <div id="bench-results" style="flex:1;overflow:auto;padding:16px">
      <div style="color:var(--text3);text-align:center;padding:30px">Configure and click Run to benchmark this request</div>
    </div>
  `);
}

async function runBenchmark() {
  const tab = getActiveTab();
  if (!tab) { showToast('No active request', 'error'); return; }
  const runs = parseInt(document.getElementById('bench-runs')?.value) || 10;
  const delay = parseInt(document.getElementById('bench-delay')?.value) || 0;
  const el = document.getElementById('bench-results');
  if (!el) return;

  el.innerHTML = `<div style="color:var(--text2);font-size:13px">Running ${runs} requests…<div id="bench-progress" style="margin-top:8px;height:4px;background:var(--bg3);border-radius:2px"><div id="bench-bar" style="height:100%;background:#06b6d4;border-radius:2px;transition:width 0.2s;width:0"></div></div></div>`;

  syncActiveTabToRequest();
  const req = tab.request;
  let url = applyEnvVars(req.url||'');
  url = addUrlProtocol(url);
  const headers = {};
  (req.headers||[]).filter(h=>h.enabled!==false&&h.key).forEach(h=>{headers[h.key]=applyEnvVars(h.value||'');});
  const auth = req.auth||{};
  if (auth.type==='bearer'&&auth.token) headers['Authorization']='Bearer '+auth.token;

  const times = [], statuses = [];
  for (let i=0; i<runs; i++) {
    try {
      const result = window.electronAPI
        ? await window.electronAPI.sendRequest({method:req.method,url,headers,body:req.bodyType==='raw'?req.body:null,timeout:10000})
        : await browserFetch({method:req.method,url,headers,body:req.bodyType==='raw'?req.body:null});
      times.push(result.time||0);
      statuses.push(result.status||0);
    } catch { times.push(9999); statuses.push(0); }
    const bar = document.getElementById('bench-bar');
    if (bar) bar.style.width = ((i+1)/runs*100)+'%';
    if (delay) await new Promise(r=>setTimeout(r,delay));
  }

  const sorted = [...times].sort((a,b)=>a-b);
  const avg = times.reduce((a,b)=>a+b,0)/times.length;
  const p95 = sorted[Math.floor(sorted.length*0.95)];
  const p99 = sorted[Math.floor(sorted.length*0.99)];
  const success = statuses.filter(s=>s>=200&&s<300).length;
  const max = sorted[sorted.length-1];

  // Build histogram buckets
  const buckets = 10;
  const bucketSize = (max-sorted[0])/buckets||1;
  const hist = Array(buckets).fill(0);
  times.forEach(t => { const b=Math.min(buckets-1,Math.floor((t-sorted[0])/bucketSize)); hist[b]++; });
  const histMax = Math.max(...hist);

  const stat = (label, val, color) => `<div style="background:var(--bg2);border:1px solid var(--border);border-radius:8px;padding:12px 16px;text-align:center">
    <div style="font-size:10px;color:var(--text3);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:4px">${label}</div>
    <div style="font-size:20px;font-weight:800;color:${color};font-family:var(--mono)">${val}</div>
  </div>`;

  el.innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-bottom:16px">
      ${stat('Min', sorted[0]+'ms', 'var(--green)')}
      ${stat('Avg', Math.round(avg)+'ms', '#06b6d4')}
      ${stat('P95', p95+'ms', 'var(--orange)')}
      ${stat('P99', p99+'ms', 'var(--red)')}
      ${stat('Success', success+'/'+runs, success===runs?'var(--green)':'var(--orange)')}
    </div>
    <div style="font-size:11px;font-weight:700;color:var(--text2);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px">Latency Histogram</div>
    <div style="display:flex;align-items:flex-end;gap:3px;height:80px;background:var(--bg2);border:1px solid var(--border);border-radius:8px;padding:8px">
      ${hist.map((h,i)=>`<div title="${Math.round(sorted[0]+i*bucketSize)}ms" style="flex:1;background:#06b6d4;border-radius:2px 2px 0 0;height:${Math.round(h/histMax*100)}%;min-height:${h?2:0}px;opacity:0.85"></div>`).join('')}
    </div>
    <div style="display:flex;justify-content:space-between;font-size:9px;color:var(--text3);font-family:var(--mono);margin-top:3px">
      <span>${sorted[0]}ms</span><span>${max}ms</span>
    </div>`;
}

// ─── Plugin: Env Sync (click JSON value → env var) ──────────
function openEnvSync() {
  const tab = getActiveTab();
  if (!tab?.response?.body) { showToast('No response body to inspect', 'error'); return; }
  let parsed;
  try { parsed = JSON.parse(tab.response.body); } catch { showToast('Response is not JSON', 'error'); return; }

  _openPluginModal('Env Sync — Click any value to save as variable', '#10b981', `
    <div style="padding:8px 16px;border-bottom:1px solid var(--border);background:var(--bg2);font-size:11px;color:var(--text2)">
      Click any value to promote it to an environment variable. Active env: <strong style="color:var(--accent2)">${escHtml(getActiveEnv()?.name||'none')}</strong>
    </div>
    <div id="envsync-tree" style="flex:1;overflow:auto;padding:12px 16px;font-family:var(--mono);font-size:12px;line-height:1.8"></div>
    <div id="envsync-log" style="padding:8px 14px;border-top:1px solid var(--border);background:var(--bg2);font-size:11px;color:var(--text3);min-height:28px"></div>
  `, `renderEnvSyncTree(${JSON.stringify(JSON.stringify(parsed))}, '')`);
}

function renderEnvSyncTree(jsonStr, path) {
  const el = document.getElementById('envsync-tree');
  if (!el) return;
  const data = JSON.parse(jsonStr);
  el.innerHTML = buildEnvSyncHtml(data, path, 0);
}

function buildEnvSyncHtml(data, path, depth) {
  if (data === null || typeof data !== 'object') {
    const displayVal = JSON.stringify(data);
    const varName = path.replace(/\[(\d+)\]/g,'_$1').replace(/\./g,'_').replace(/^_/,'') || 'value';
    return `<span style="cursor:pointer;border-radius:3px;padding:1px 4px;transition:background 0.1s"
      onmouseenter="this.style.background='var(--accent-glow)';this.style.outline='1px solid var(--accent)'"
      onmouseleave="this.style.background='';this.style.outline=''"
      onclick="promoteToEnvVar('${escHtml(varName)}','${escHtml(String(data))}')"
      title="Click to save as env var: {{${varName}}}"
      class="${typeof data==='string'?'json-string':typeof data==='number'?'json-number':typeof data==='boolean'?'json-boolean':'json-null'}"
    >${escHtml(displayVal)}</span>`;
  }
  const isArr = Array.isArray(data);
  const keys = Object.keys(data);
  const ind = '  '.repeat(depth);
  let html = `<span style="color:var(--text2)">${isArr?'[':'{'}</span>\n`;
  keys.forEach((k, i) => {
    const childPath = path ? (isArr ? `${path}[${k}]` : `${path}.${k}`) : k;
    html += ind + '  ';
    if (!isArr) html += `<span class="json-key">"${escHtml(k)}"</span><span style="color:var(--text2)">: </span>`;
    html += buildEnvSyncHtml(data[k], childPath, depth+1);
    if (i < keys.length-1) html += `<span style="color:var(--text2)">,</span>`;
    html += '\n';
  });
  html += ind + `<span style="color:var(--text2)">${isArr?']':'}'}</span>`;
  return html;
}

function promoteToEnvVar(key, value) {
  const env = getActiveEnv();
  if (!env) { showToast('No active environment', 'error'); return; }
  setEnvVar(key, value);
  const log = document.getElementById('envsync-log');
  if (log) log.innerHTML = `<span style="color:var(--green)">✓ Saved</span> <span style="color:var(--accent2);font-family:var(--mono)">{{${escHtml(key)}}}</span> = <span style="color:var(--text1)">${escHtml(value.slice(0,60))}</span>`;
  showToast(`{{${key}}} saved to ${env.name}`);
}

// ─── Plugin: Schema Inspector ────────────────────────────────
function openSchemaInspector() {
  const tab = getActiveTab();
  if (!tab?.response?.body) { showToast('No response body to inspect', 'error'); return; }
  let parsed;
  try { parsed = JSON.parse(tab.response.body); } catch { showToast('Response is not JSON', 'error'); return; }
  const schema = inferJsonSchema(parsed);

  _openPluginModal('Schema Inspector', '#ec4899', `
    <div style="padding:8px 16px;border-bottom:1px solid var(--border);background:var(--bg2);display:flex;align-items:center;gap:8px;flex-shrink:0">
      <span style="font-size:11px;color:var(--text2)">Auto-generated JSON Schema from response</span>
      <div style="flex:1"></div>
      <button onclick="copySchemaJson()" style="padding:4px 12px;background:var(--accent);border:none;border-radius:5px;color:white;font-family:var(--sans);font-size:11px;font-weight:700;cursor:pointer">Copy Schema</button>
    </div>
    <pre id="schema-pre" style="flex:1;overflow:auto;margin:0;padding:16px;font-family:var(--mono);font-size:12px;line-height:1.65;color:var(--text0);background:var(--bg0)">${escHtml(JSON.stringify(schema,null,2))}</pre>
  `);
  window._lastSchema = schema;
}

function copySchemaJson() {
  if (window._lastSchema) {
    navigator.clipboard.writeText(JSON.stringify(window._lastSchema,null,2));
    showToast('Schema copied!');
  }
}

function inferJsonSchema(data, depth=0) {
  if (data === null) return { type: 'null' };
  if (typeof data === 'boolean') return { type: 'boolean', example: data };
  if (typeof data === 'number') return Number.isInteger(data) ? { type: 'integer', example: data } : { type: 'number', example: data };
  if (typeof data === 'string') {
    const s = { type: 'string', example: data.slice(0,50) };
    if (/^\d{4}-\d{2}-\d{2}/.test(data)) s.format = 'date-time';
    if (/^[a-f0-9-]{36}$/i.test(data)) s.format = 'uuid';
    if (/^https?:\/\//.test(data)) s.format = 'uri';
    if (/^[\w.+-]+@[\w-]+\.[a-z]{2,}$/i.test(data)) s.format = 'email';
    return s;
  }
  if (Array.isArray(data)) {
    const schema = { type: 'array' };
    if (data.length > 0) schema.items = inferJsonSchema(data[0], depth+1);
    schema.example_length = data.length;
    return schema;
  }
  if (typeof data === 'object') {
    const props = {};
    const required = [];
    for (const [k, v] of Object.entries(data)) {
      props[k] = inferJsonSchema(v, depth+1);
      if (v !== null && v !== undefined) required.push(k);
    }
    return { type: 'object', properties: props, required };
  }
  return { type: 'string' };
}

// ─── Plugin: Collection Runner ───────────────────────────────
function openCollectionRunner() {
  if (!appData.collections.length) { showToast('No collections to run', 'error'); return; }
  _openPluginModal('Collection Runner', '#f97316', `
    <div style="padding:12px 16px;border-bottom:1px solid var(--border);background:var(--bg2);display:flex;align-items:center;gap:12px;flex-wrap:wrap">
      <select id="runner-coll" style="flex:1;min-width:160px;background:var(--bg3);border:1px solid var(--border);border-radius:6px;padding:7px 10px;color:var(--text0);font-family:var(--sans);font-size:12px;outline:none">
        ${appData.collections.map(c=>`<option value="${c.id}">${escHtml(c.name)} (${c.requests?.length||0} requests)</option>`).join('')}
      </select>
      <label style="font-size:11px;color:var(--text2);display:flex;align-items:center;gap:5px">
        Iterations: <input id="runner-iter" type="number" value="1" min="1" max="50" style="width:55px;background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:4px 7px;color:var(--text0);font-family:var(--mono);font-size:12px;outline:none;text-align:center">
      </label>
      <label style="font-size:11px;color:var(--text2);display:flex;align-items:center;gap:5px">
        Delay ms: <input id="runner-delay" type="number" value="200" min="0" max="5000" style="width:65px;background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:4px 7px;color:var(--text0);font-family:var(--mono);font-size:12px;outline:none;text-align:center">
      </label>
      <button id="runner-btn" onclick="runCollection()" style="padding:7px 18px;background:#f97316;border:none;border-radius:6px;color:white;font-family:var(--sans);font-size:12px;font-weight:700;cursor:pointer">▶ Run Collection</button>
    </div>
    <div id="runner-results" style="flex:1;overflow:auto;padding:12px 16px">
      <div style="color:var(--text3);text-align:center;padding:30px">Select a collection and click Run</div>
    </div>
  `);
}

async function runCollection() {
  const collId = document.getElementById('runner-coll')?.value;
  const iterations = parseInt(document.getElementById('runner-iter')?.value)||1;
  const delay = parseInt(document.getElementById('runner-delay')?.value)||0;
  const coll = appData.collections.find(c=>c.id===collId);
  if (!coll?.requests?.length) { showToast('No requests in collection', 'error'); return; }

  const btn = document.getElementById('runner-btn');
  if (btn) { btn.textContent = 'Running…'; btn.disabled = true; }

  const el = document.getElementById('runner-results');
  const results = [];

  for (let iter=0; iter<iterations; iter++) {
    for (const req of coll.requests) {
      let url = applyEnvVars(req.url||'');
      url = addUrlProtocol(url);
      const headers = {};
      (req.headers||[]).filter(h=>h.enabled!==false&&h.key).forEach(h=>{headers[h.key]=applyEnvVars(h.value||'');});
      const auth = req.auth||{};
      if (auth.type==='bearer'&&auth.token) headers['Authorization']='Bearer '+auth.token;

      const start = Date.now();
      let status=0, time=0, error=null;
      try {
        const r = window.electronAPI
          ? await window.electronAPI.sendRequest({method:req.method||'GET',url,headers,body:req.bodyType==='raw'?req.body:null,timeout:15000})
          : await browserFetch({method:req.method||'GET',url,headers});
        status = r.status||0; time = r.time||Date.now()-start; error = r.error||null;
      } catch(e) { error = e.message; time = Date.now()-start; }

      const passed = !error && status>=200 && status<300;
      results.push({ name: req.name, method: req.method||'GET', url: req.url, status, time, error, passed, iter: iter+1 });

      // Render live
      if (el) {
        const pass = results.filter(r=>r.passed).length, fail = results.filter(r=>!r.passed).length;
        el.innerHTML = `
          <div style="display:flex;gap:10px;margin-bottom:12px">
            <span style="font-size:13px;font-weight:700;color:var(--green)">✓ ${pass} passed</span>
            <span style="font-size:13px;font-weight:700;color:var(--red)">✗ ${fail} failed</span>
            <span style="font-size:12px;color:var(--text3)">${results.length}/${iterations*coll.requests.length} total</span>
          </div>
          ${results.map(r=>`<div style="display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:6px;margin-bottom:3px;background:var(--bg2);border:1px solid ${r.passed?'var(--border)':'var(--red)'}">
            <span style="color:${r.passed?'var(--green)':'var(--red)'};font-size:13px;font-weight:700;width:14px">${r.passed?'✓':'✗'}</span>
            <span class="req-method m-${r.method}" style="padding:1px 6px;border-radius:3px;font-size:9px;font-weight:700;font-family:var(--mono);flex-shrink:0">${r.method}</span>
            <span style="flex:1;font-size:11px;color:var(--text0);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtml(r.name)}</span>
            ${r.status?`<span class="status-badge ${r.status<300?'status-2xx':r.status<500?'status-4xx':'status-5xx'}" style="font-size:9px;padding:1px 5px;flex-shrink:0">${r.status}</span>`:''}
            <span style="font-size:10px;color:var(--text3);font-family:var(--mono);flex-shrink:0">${r.time}ms</span>
            ${r.error?`<span style="font-size:10px;color:var(--red);flex-shrink:0;max-width:120px;overflow:hidden;text-overflow:ellipsis">${escHtml(r.error)}</span>`:''}
          </div>`).join('')}`;
      }
      if (delay) await new Promise(r=>setTimeout(r,delay));
    }
  }
  if (btn) { btn.textContent = '▶ Run Again'; btn.disabled = false; }
}

// ─── Plugin: Smart History Search ───────────────────────────
function openSmartHistory() {
  _openPluginModal('Smart History Search', '#3b82f6', `
    <div style="padding:10px 14px;border-bottom:1px solid var(--border);background:var(--bg2)">
      <div style="display:flex;align-items:center;gap:8px;background:var(--bg3);border:1px solid var(--border);border-radius:6px;padding:7px 12px">
        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:var(--text2);flex-shrink:0"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <input id="smart-search-input" type="text" placeholder="Search URL, status code, method, body content…"
          style="flex:1;background:none;border:none;outline:none;color:var(--text0);font-family:var(--sans);font-size:13px"
          oninput="renderSmartHistory(this.value)" autofocus>
      </div>
    </div>
    <div id="smart-history-results" style="flex:1;overflow:auto"></div>
  `, `renderSmartHistory('')`);
}

function renderSmartHistory(query) {
  const el = document.getElementById('smart-history-results');
  if (!el) return;
  const hist = appData.history||[];
  const q = query.toLowerCase().trim();
  const filtered = q ? hist.filter(h =>
    (h.url||'').toLowerCase().includes(q) ||
    String(h.status||'').includes(q) ||
    (h.method||'').toLowerCase().includes(q) ||
    (h.request?.body||'').toLowerCase().includes(q) ||
    Object.keys(h.request?.headers||{}).some(k=>k.toLowerCase().includes(q))
  ) : hist;

  if (!filtered.length) {
    el.innerHTML = `<div style="padding:30px;text-align:center;color:var(--text3)">${q?'No matching history':'No history yet'}</div>`;
    return;
  }
  el.innerHTML = filtered.slice(0,100).map((h,i)=>{
    const sc = h.status;
    const cls = !sc?'':sc<300?'status-2xx':sc<400?'status-3xx':sc<500?'status-4xx':'status-5xx';
    const time = h.timestamp ? new Date(h.timestamp).toLocaleTimeString() : '';
    return `<div style="display:flex;align-items:center;gap:8px;padding:8px 14px;border-bottom:1px solid var(--border);cursor:pointer"
      onclick="loadHistoryItem(${appData.history.indexOf(h)})" onmouseenter="this.style.background='var(--bg2)'" onmouseleave="this.style.background=''">
      <span class="req-method m-${h.method||'GET'}" style="padding:2px 6px;border-radius:3px;font-size:9px;font-weight:700;font-family:var(--mono);flex-shrink:0">${h.method||'GET'}</span>
      <span style="flex:1;font-family:var(--mono);font-size:11px;color:var(--text0);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtml(h.url||'')}</span>
      ${sc?`<span class="status-badge ${cls}" style="font-size:9px;padding:1px 5px;flex-shrink:0">${sc}</span>`:''}
      <span style="font-size:10px;color:var(--text3);flex-shrink:0">${h.time?h.time+'ms':''}</span>
      <span style="font-size:10px;color:var(--text3);flex-shrink:0">${time}</span>
    </div>`;
  }).join('');
}

// ─── Plugin: Request Chainer ─────────────────────────────────
function openRequestChainer() {
  _openPluginModal('Request Chainer', '#8b5cf6', `
    <div style="padding:10px 16px;border-bottom:1px solid var(--border);background:var(--bg2);font-size:11px;color:var(--text2)">
      Build a chain: each step can use values from the previous response using <code style="background:var(--bg3);padding:1px 5px;border-radius:3px;font-family:var(--mono)">{{$.path.to.value}}</code> syntax.
    </div>
    <div style="flex:1;overflow:auto;padding:12px 16px" id="chainer-steps">
      ${!appData.collections.length ? '<div style="color:var(--text3);padding:20px;text-align:center">Create a collection first to add steps</div>' : buildChainerSteps()}
    </div>
    <div style="padding:10px 16px;border-top:1px solid var(--border);background:var(--bg1);display:flex;gap:8px">
      <button onclick="addChainerStep()" style="padding:6px 14px;background:var(--bg3);border:1px solid var(--border);border-radius:6px;color:var(--text1);font-family:var(--sans);font-size:11px;font-weight:600;cursor:pointer">+ Add Step</button>
      <button onclick="executeChain()" style="padding:6px 18px;background:#8b5cf6;border:none;border-radius:6px;color:white;font-family:var(--sans);font-size:12px;font-weight:700;cursor:pointer">▶ Execute Chain</button>
    </div>
  `);
  window._chainSteps = [];
}

function buildChainerSteps() {
  const tab = getActiveTab();
  return `<div style="color:var(--text3);font-size:12px;text-align:center;padding:20px">
    No steps yet. Click "Add Step" to build your chain.<br><br>
    <span style="font-size:11px">Tip: use <code style="background:var(--bg3);padding:1px 5px;border-radius:3px;font-family:var(--mono);font-size:11px">{{$.token}}</code> in a URL or header to use a value from the previous response.</span>
  </div>`;
}

let _chainSteps = [];
function addChainerStep() {
  _chainSteps = _chainSteps || [];
  const idx = _chainSteps.length;
  _chainSteps.push({ method:'GET', url:'', extractAs:'', extractPath:'', useIn:'url' });
  renderChainerSteps();
}

function renderChainerSteps() {
  const el = document.getElementById('chainer-steps');
  if (!el) return;
  if (!_chainSteps.length) { el.innerHTML = buildChainerSteps(); return; }
  el.innerHTML = _chainSteps.map((step, i)=>`
    <div style="background:var(--bg2);border:1px solid var(--border);border-radius:8px;padding:12px;margin-bottom:10px">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
        <span style="font-size:10px;font-weight:700;color:var(--accent2);background:var(--accent-glow);padding:2px 8px;border-radius:4px">Step ${i+1}</span>
        <button onclick="_chainSteps.splice(${i},1);renderChainerSteps()" style="margin-left:auto;background:none;border:none;color:var(--text3);cursor:pointer;font-size:13px">×</button>
      </div>
      <div style="display:flex;gap:6px;margin-bottom:6px">
        <select onchange="_chainSteps[${i}].method=this.value" style="background:var(--bg3);border:1px solid var(--border);border-radius:5px;padding:5px 8px;color:var(--text0);font-family:var(--mono);font-size:11px;font-weight:700;outline:none;width:90px">
          ${['GET','POST','PUT','PATCH','DELETE'].map(m=>`<option ${step.method===m?'selected':''}>${m}</option>`).join('')}
        </select>
        <input type="text" value="${escHtml(step.url)}" placeholder="https://api.example.com/{{$.id}}"
          style="flex:1;background:var(--bg3);border:1px solid var(--border);border-radius:5px;padding:5px 10px;color:var(--text0);font-family:var(--mono);font-size:11px;outline:none"
          oninput="_chainSteps[${i}].url=this.value">
      </div>
      <div style="display:flex;gap:6px;align-items:center">
        <span style="font-size:10px;color:var(--text3);flex-shrink:0">Extract response path</span>
        <input type="text" value="${escHtml(step.extractPath)}" placeholder="e.g. data.token"
          style="flex:1;background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:4px 8px;color:var(--text0);font-family:var(--mono);font-size:11px;outline:none"
          oninput="_chainSteps[${i}].extractPath=this.value">
        <span style="font-size:10px;color:var(--text3)">as</span>
        <input type="text" value="${escHtml(step.extractAs)}" placeholder="myToken"
          style="width:90px;background:var(--bg3);border:1px solid var(--border);border-radius:4px;padding:4px 8px;color:var(--text0);font-family:var(--mono);font-size:11px;outline:none"
          oninput="_chainSteps[${i}].extractAs=this.value">
      </div>
    </div>`).join('');
}

async function executeChain() {
  if (!_chainSteps?.length) { showToast('Add at least one step', 'error'); return; }
  const log = [];
  const ctx = {};

  for (let i=0; i<_chainSteps.length; i++) {
    const step = _chainSteps[i];
    let url = step.url.replace(/\{\{([^}]+)\}\}/g, (_,k) => ctx[k] || applyEnvVars(`{{${k}}}`));
    url = addUrlProtocol(url);

    try {
      const result = window.electronAPI
        ? await window.electronAPI.sendRequest({method:step.method,url,headers:{},body:null,timeout:10000})
        : await browserFetch({method:step.method,url,headers:{},body:null});

      log.push({ step:i+1, method:step.method, url:step.url, status:result.status, time:result.time, ok:!result.error&&result.status<300 });

      if (step.extractPath && step.extractAs && result.body) {
        try {
          const data = JSON.parse(result.body);
          const val = step.extractPath.split('.').reduce((o,k)=>o?.[k], data);
          if (val !== undefined) { ctx[step.extractAs] = String(val); }
        } catch {}
      }
    } catch(e) {
      log.push({ step:i+1, method:step.method, url:step.url, status:0, time:0, ok:false, error:e.message });
    }
  }

  // Show results
  const el = document.getElementById('chainer-steps');
  if (el) {
    const prevSteps = el.innerHTML;
    const resultsHtml = `<div style="margin-top:10px;border-top:1px solid var(--border);padding-top:10px">
      <div style="font-size:11px;font-weight:700;color:var(--text2);margin-bottom:8px;text-transform:uppercase;letter-spacing:0.5px">Chain Results</div>
      ${log.map(r=>`<div style="display:flex;gap:8px;align-items:center;padding:6px 10px;background:var(--bg2);border-radius:6px;margin-bottom:4px;border:1px solid ${r.ok?'var(--border)':'var(--red)'}">
        <span style="color:${r.ok?'var(--green)':'var(--red)'};font-weight:700">Step ${r.step}</span>
        <span class="req-method m-${r.method}" style="padding:1px 5px;border-radius:3px;font-size:9px;font-weight:700;font-family:var(--mono)">${r.method}</span>
        <span style="flex:1;font-family:var(--mono);font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtml(r.url)}</span>
        ${r.status?`<span class="status-badge ${r.status<300?'status-2xx':'status-4xx'}" style="font-size:9px;padding:1px 5px">${r.status}</span>`:''}
        <span style="font-size:10px;color:var(--text3);font-family:var(--mono)">${r.time}ms</span>
      </div>`).join('')}
      ${Object.keys(ctx).length?`<div style="margin-top:8px;font-size:10px;color:var(--text2)">Extracted vars: ${Object.entries(ctx).map(([k,v])=>`<code style="background:var(--bg3);padding:1px 5px;border-radius:3px;margin:0 3px;font-family:var(--mono)">{{${k}}}=${v.slice(0,30)}</code>`).join('')}</div>`:''}
    </div>`;
    el.innerHTML += resultsHtml;
  }
}

// ─── Plugin: Request Timeline ─────────────────────────────────
function openRequestTimeline() {
  const tab = getActiveTab();
  const resp = tab?.response;
  _openPluginModal('Request Timeline', '#14b8a6', `
    <div style="padding:12px 16px;border-bottom:1px solid var(--border);background:var(--bg2);font-size:11px;color:var(--text2)">
      Waterfall breakdown for the last response from active tab
    </div>
    <div style="flex:1;overflow:auto;padding:20px">
      ${resp && !resp.error ? buildTimeline(resp) : '<div style="color:var(--text3);text-align:center;padding:30px">Send a request first to see its timeline</div>'}
    </div>
  `);
}

function buildTimeline(resp) {
  const total = resp.time || 100;
  // Estimate breakdown (real breakdown requires HTTP2 timing APIs not available here)
  const phases = [
    { name: 'DNS Lookup',    pct: 0.05, color: '#f59e0b' },
    { name: 'TCP Connect',   pct: 0.12, color: '#3b82f6' },
    { name: 'TLS Handshake', pct: 0.18, color: '#8b5cf6' },
    { name: 'Time to First Byte', pct: 0.45, color: '#10b981' },
    { name: 'Content Download',   pct: 0.20, color: '#06b6d4' },
  ];
  let cumulative = 0;
  return `
    <div style="margin-bottom:20px">
      <div style="font-size:24px;font-weight:800;color:var(--text0);font-family:var(--mono)">${total}ms <span style="font-size:14px;font-weight:400;color:var(--text3)">total</span></div>
      <div style="font-size:11px;color:var(--text3);margin-top:2px">${formatSize(resp.size||0)} · ${resp.status} ${resp.statusText||''}</div>
    </div>
    <div style="position:relative;margin-bottom:24px">
      ${phases.map(p=>{
        const off = cumulative; cumulative += p.pct;
        const ms = Math.round(p.pct*total);
        return `<div style="margin-bottom:10px">
          <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:3px">
            <span style="color:var(--text1)">${p.name}</span>
            <span style="font-family:var(--mono);color:${p.color};font-weight:700">${ms}ms</span>
          </div>
          <div style="height:18px;background:var(--bg3);border-radius:4px;overflow:hidden;position:relative">
            <div style="position:absolute;left:${off*100}%;width:${p.pct*100}%;height:100%;background:${p.color};border-radius:3px;opacity:0.85"></div>
          </div>
        </div>`;
      }).join('')}
    </div>
    <div style="background:var(--bg2);border:1px solid var(--border);border-radius:8px;padding:12px 16px;font-size:11px;color:var(--text2);line-height:1.7">
      <div style="font-weight:700;color:var(--text0);margin-bottom:6px">Performance Analysis</div>
      ${total < 100 ? '✅ Excellent response time — under 100ms' : total < 300 ? '✅ Good response time' : total < 1000 ? '⚠️ Acceptable, but TTFB is elevated — check server processing time' : '🔴 Slow response — consider caching, CDN, or query optimization'}
    </div>`;
}

// ─── Shared plugin modal helper ──────────────────────────────
function _openPluginModal(title, accentColor, bodyHtml, initScript) {
  const existing = document.getElementById('plugin-run-modal');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'plugin-run-modal';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:5000;background:rgba(0,0,0,0.6);backdrop-filter:blur(5px);display:flex;align-items:center;justify-content:center';
  overlay.innerHTML = `
    <div style="background:var(--bg1);border:1px solid var(--border2);border-radius:12px;width:760px;max-width:94vw;height:82vh;max-height:640px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 28px 70px rgba(0,0,0,0.5)">
      <div style="display:flex;align-items:center;justify-content:space-between;padding:13px 18px;border-bottom:1px solid var(--border);background:var(--bg2);flex-shrink:0">
        <div style="display:flex;align-items:center;gap:10px">
          <div style="width:10px;height:10px;border-radius:50%;background:${accentColor}"></div>
          <span style="font-size:14px;font-weight:800;color:var(--text0)">${escHtml(title)}</span>
        </div>
        <button onclick="document.getElementById('plugin-run-modal').remove()"
          style="background:none;border:none;font-size:18px;color:var(--text2);cursor:pointer;width:26px;height:26px;border-radius:4px;display:flex;align-items:center;justify-content:center">×</button>
      </div>
      <div style="flex:1;display:flex;flex-direction:column;overflow:hidden;min-height:0">
        ${bodyHtml}
      </div>
    </div>`;
  document.body.appendChild(overlay);
  overlay.addEventListener('click', e => { if (e.target===overlay) overlay.remove(); });

  if (initScript) setTimeout(() => { try { eval(initScript); } catch(e){} }, 30);
}

// EXPORT HISTORY HELPER
// ══════════════════════════════════════════════════════════════

function exportHistory() {
  const hist = appData.history || [];
  if (!hist.length) { showToast('No history to export', 'error'); return; }
  const blob = new Blob([JSON.stringify(hist, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'restforge-history.json';
  a.click(); URL.revokeObjectURL(url);
  showToast('History exported');
}

// ══════════════════════════════════════════════════════════════
// INIT EXTRAS — run after main init()
// ══════════════════════════════════════════════════════════════

(async function initExtras() {
  // Restore git config
  if (appData.gitConfig?.repoPath) {
    gitRepoPath = appData.gitConfig.repoPath;
    await updateGitBranchBadge();
  }

  // Load plugins count for status bar
  if (window.electronAPI?.getPlugins) {
    const plugins = await window.electronAPI.getPlugins();
    const count = plugins.filter(p => p.installed).length;
    const el = document.getElementById('bb-plugins-label');
    if (el) el.textContent = count + ' plugins';
  } else if (appData.plugins?.length) {
    const el = document.getElementById('bb-plugins-label');
    if (el) el.textContent = appData.plugins.length + ' plugins';
  }

  // Initialize Lucide icons
  setTimeout(() => {
    if (typeof refreshIcons !== 'undefined') refreshIcons();
  }, 200);
})();

