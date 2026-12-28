(function () {
  const { svg, fileTypeIcon } = window.WAIcons;
  const { escapeHtml, toast, openModal, showPopupMenu } = window.WAUI;
  const { call, haptic } = window.WAStorage;

  const DEFAULT_SYMBOLS = "< > { } [ ] ( ) ; , . : ' & = + # \" ! ? % * - _ / | $ @ ~ \\";
  const sessions = new Map();
  let activeProject = '';
  let cmHandle = null;
  let rootContainer = null;
  let cursor = { line: 1, col: 1 };
  let funcMode = false;
  let findBarOpen = false;
  let drawerOpen = false;
  let projectFiles = [];
  let suppressChange = false;
  let autosaveTimer = null;

  function getSession(name) {
    if (!sessions.has(name)) sessions.set(name, { tabs: [], activePath: '' });
    return sessions.get(name);
  }

  function currentTab() {
    const sess = getSession(activeProject);
    return sess.tabs.find((t) => t.path === sess.activePath) || null;
  }

  function getSettings() {
    return window.WAApp.getState().settings || {};
  }

  function isDarkMode() {
    const s = getSettings();
    return s.theme === 'dark' || (s.theme === 'system' && Boolean(s.effectiveDark));
  }

  function isWordWrap() {
    return getSettings().editorWordWrap !== false;
  }

  function isLineNumbers() {
    return getSettings().editorLineNumbers !== false;
  }

  const FONT_OPTIONS = [
    { id: 'system', label: 'System Mono', css: 'monospace' },
    { id: 'jetbrains', label: 'JetBrains Mono', css: "'JetBrainsMono', monospace" },
    { id: 'firacode', label: 'Fira Code', css: "'FiraCode', monospace" },
    { id: 'sourcecode', label: 'Source Code Pro', css: "'SourceCodePro', monospace" }
  ];

  function getFontFamily() {
    const raw = getSettings().editorFontFamily || 'system';
    return FONT_OPTIONS.some((f) => f.id === raw) ? raw : 'system';
  }

  function getFontLabel(id) {
    return (FONT_OPTIONS.find((f) => f.id === id) || FONT_OPTIONS[0]).label;
  }

  function getTabSize() {
    return Number(getSettings().editorTabSize) === 4 ? 4 : 2;
  }

  function getLineHeight() {
    const lh = Number(getSettings().editorLineHeight);
    return lh >= 1.2 && lh <= 2.4 ? lh : 1.5;
  }

  function isAutoSave() {
    return getSettings().editorAutosave !== false;
  }

  function buildCmOptions(language) {
    return {
      language: language || 'text',
      dark: isDarkMode(),
      fontSize: Number(getSettings().editorFontSize) || 14,
      fontFamily: getFontFamily(),
      lineHeight: getLineHeight(),
      lineNumbers: isLineNumbers(),
      wordWrap: isWordWrap(),
      autoCloseBrackets: true,
      autoCloseTags: true,
      autoIndent: true,
      syntaxHighlighting: true,
      tabSize: getTabSize()
    };
  }

  function getSymbolTokens() {
    const raw = (getSettings().symbolsBarPreset || DEFAULT_SYMBOLS).trim();
    return raw ? raw.split(/\s+/).filter(Boolean) : DEFAULT_SYMBOLS.split(/\s+/);
  }

  function updateStatusBar() {
    if (!rootContainer) return;
    const bar = rootContainer.querySelector('#edStatusBar');
    if (!bar) return;
    const tab = currentTab();
    if (!tab) {
      bar.innerHTML = `<div class="ed-status-left"><span>No file open</span></div><div class="ed-status-right"><span>UTF-8</span></div>`;
      return;
    }
    const text = tab.content || '';
    const lineCount = text ? text.split('\n').length : 1;
    const charCount = text.length;
    const langLabel = String(tab.language || 'text').replace('javascript', 'js');
    const saveText = tab.dirty
      ? (isAutoSave() ? 'Saving…' : 'Unsaved')
      : (isAutoSave() ? 'Auto-Save' : 'Saved');
    const saveColor = tab.dirty ? 'var(--warning)' : 'var(--success)';
    bar.innerHTML = `
      <div class="ed-status-left">
        <span class="ed-lang-pill">${escapeHtml(langLabel)}</span>
        <span>Ln ${cursor.line}, Col ${cursor.col}</span>
        <span>${lineCount}L · ${charCount}C</span>
      </div>
      <div class="ed-status-right">
        <span>UTF-8</span>
        <span style="color:${saveColor};font-weight:700;">${saveText}</span>
      </div>
    `;
  }

  function updateTopAndTabs() {
    if (!rootContainer) return;
    const posEl = rootContainer.querySelector('#edPosLabel');
    if (posEl) posEl.textContent = `${cursor.line}:${cursor.col}`;
    const strip = rootContainer.querySelector('#edTabStrip');
    if (strip) {
      const sess = getSession(activeProject);
      strip.innerHTML = sess.tabs.map((t) => `
        <div class="hw-tab-chip ${t.path === sess.activePath ? 'active' : ''}" role="tab" aria-selected="${t.path === sess.activePath}" data-tab="${escapeHtml(t.path)}">
          ${t.dirty ? `<span class="ed-dirty-dot" title="Unsaved changes"></span>` : ''}
          <span class="hw-tab-name">${escapeHtml(t.name)}</span>
          <button type="button" class="hw-tab-close" data-close-tab="${escapeHtml(t.path)}" aria-label="Close ${escapeHtml(t.name)}">${svg('x', 13, 2.2)}</button>
        </div>
      `).join('');
      strip.querySelectorAll('[data-tab]').forEach((chip) => {
        chip.addEventListener('click', (e) => {
          if (e.target.closest('[data-close-tab]')) return;
          const p = chip.getAttribute('data-tab');
          if (p && p !== sess.activePath) switchTab(p);
        });
      });
      strip.querySelectorAll('[data-close-tab]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const p = btn.getAttribute('data-close-tab');
          if (p) closeTab(p);
        });
      });
    }
    updateStatusBar();
  }

  function scheduleAutosave(tab) {
    if (!isAutoSave() || !tab) return;
    if (autosaveTimer) clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(() => {
      autosaveTimer = null;
      if (tab && tab.dirty && activeProject) {
        saveTab(tab, true);
      }
    }, 1300);
  }

  function applyCM() {
    if (!rootContainer) return;
    const host = rootContainer.querySelector('#edCmHost');
    const tab = currentTab();
    if (!host) return;
    if (!tab) {
      if (cmHandle) { cmHandle.destroy(); cmHandle = null; }
      host.innerHTML = `<div style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;color:var(--text-sub);font-size:13.5px;gap:10px;padding:24px;text-align:center;">
        <div style="opacity:0.5;">${svg('code', 38)}</div>
        <div>Open a file from the left drawer to start coding.</div>
      </div>`;
      updateTopAndTabs();
      return;
    }

    document.body.setAttribute('data-ed-font', getFontFamily());
    const opts = buildCmOptions(tab.language);

    if (cmHandle) {
      suppressChange = true;
      cmHandle.applyOptions(opts);
      cmHandle.setValue(tab.content || '');
      suppressChange = false;
    } else if (window.WACM && typeof window.WACM.createEditor === 'function') {
      host.innerHTML = '';
      cmHandle = window.WACM.createEditor(host, tab.content || '', opts, {
        onChange: (text) => {
          if (suppressChange) return;
          const active = currentTab();
          if (!active) return;
          active.content = text;
          active.dirty = text !== active.savedContent;
          updateTopAndTabs();
          if (active.dirty) scheduleAutosave(active);
        },
        onCursor: (pos) => {
          if (pos) {
            cursor = { line: Number(pos.line) || 1, col: Number(pos.col) || 1 };
            const posEl = rootContainer?.querySelector('#edPosLabel');
            if (posEl) posEl.textContent = `${cursor.line}:${cursor.col}`;
            updateStatusBar();
          }
        }
      });
    } else {
      host.innerHTML = `<div style="padding:16px;color:var(--danger);">CodeMirror bundle not found.</div>`;
    }
    updateTopAndTabs();
  }

  async function saveTab(tab, silent = false) {
    if (!tab) return true;
    const sess = getSession(activeProject);
    if (tab.path === sess.activePath && cmHandle) {
      tab.content = cmHandle.getValue();
    }
    const res = await call('saveFile', {
      projectName: activeProject,
      path: tab.path,
      content: tab.content,
      encoding: 'UTF-8'
    });
    if (!res.ok) {
      if (!silent) toast(res.error || 'Save failed.');
      return false;
    }
    tab.savedContent = tab.content;
    tab.dirty = false;
    updateTopAndTabs();
    if (!silent) toast('Saved.');
    return true;
  }

  async function saveAllDirty() {
    if (autosaveTimer) { clearTimeout(autosaveTimer); autosaveTimer = null; }
    const sess = getSession(activeProject);
    for (const t of sess.tabs) {
      if (t.dirty) await saveTab(t, true);
    }
  }

  function switchTab(filePath, jumpLine) {
    const sess = getSession(activeProject);
    const cur = currentTab();
    if (cur && cmHandle) cur.content = cmHandle.getValue();
    sess.activePath = filePath;
    applyCM();
    if (jumpLine) setTimeout(() => goToLine(jumpLine), 40);
  }

  async function openFile(filePath, jumpLine) {
    const sess = getSession(activeProject);
    const existing = sess.tabs.find((t) => t.path === filePath);
    if (existing) {
      switchTab(filePath, jumpLine);
      return;
    }
    const res = await call('readFile', { projectName: activeProject, path: filePath, encoding: 'UTF-8' });
    if (!res.ok) {
      toast(res.error || 'Could not open file.');
      return;
    }
    if (res.binary) {
      toast(`${res.name} is a binary file.`);
      return;
    }
    const lang = window.WACM?.detectLanguage ? window.WACM.detectLanguage(res.name) : 'text';
    const cur = currentTab();
    if (cur && cmHandle) cur.content = cmHandle.getValue();
    sess.tabs.push({
      path: filePath,
      name: res.name,
      language: lang,
      content: res.content || '',
      savedContent: res.content || '',
      dirty: false
    });
    sess.activePath = filePath;
    applyCM();
    if (jumpLine) setTimeout(() => goToLine(jumpLine), 50);
  }

  function closeTab(path) {
    const sess = getSession(activeProject);
    const idx = sess.tabs.findIndex((t) => t.path === path);
    if (idx === -1) return;
    sess.tabs.splice(idx, 1);
    if (sess.activePath === path) {
      sess.activePath = sess.tabs.length > 0 ? sess.tabs[Math.max(0, idx - 1)].path : '';
    }
    applyCM();
  }

  function goToLine(lineNum) {
    if (!cmHandle || !cmHandle.view) return;
    const doc = cmHandle.view.state.doc;
    const target = Math.max(1, Math.min(doc.lines, Number(lineNum) || 1));
    const line = doc.line(target);
    cmHandle.view.dispatch({
      selection: { anchor: line.from },
      scrollIntoView: true
    });
    cmHandle.focus();
  }

  function extractOutline(code, language) {
    const lines = String(code || '').split('\n');
    const items = [];
    const lang = String(language || '').toLowerCase();

    lines.forEach((raw, idx) => {
      const line = idx + 1;
      const trimmed = raw.trim();
      if (!trimmed) return;

      if (lang === 'html' || lang === 'xml') {
        const idMatch = trimmed.match(/<(section|header|main|nav|footer|article|form|div|h[1-6])\b[^>]*\bid=["']([^"']+)["']/i);
        if (idMatch) {
          items.push({ kind: 'ID', label: `<${idMatch[1]}#${idMatch[2]}>`, line });
          return;
        }
        const hMatch = trimmed.match(/<(h[1-4])\b[^>]*>([^<]{1,42})/i);
        if (hMatch) {
          items.push({ kind: hMatch[1].toUpperCase(), label: hMatch[2].trim(), line });
          return;
        }
        const secMatch = trimmed.match(/^<(header|nav|main|section|footer|form|script|style)\b/i);
        if (secMatch) {
          items.push({ kind: 'TAG', label: `<${secMatch[1]}>`, line });
        }
      } else if (lang === 'css' || lang === 'scss') {
        if (/^@media\b/i.test(trimmed)) {
          items.push({ kind: 'MEDIA', label: trimmed.replace(/\{.*$/, '').trim(), line });
        } else if (/^@keyframes\b/i.test(trimmed)) {
          items.push({ kind: 'ANIM', label: trimmed.replace(/\{.*$/, '').trim(), line });
        } else if (trimmed.endsWith('{') && !trimmed.startsWith('/*') && !trimmed.startsWith('@')) {
          const sel = trimmed.slice(0, -1).trim();
          if (sel && sel.length <= 54) items.push({ kind: 'CSS', label: sel, line });
        }
      } else if (lang === 'php') {
        const m = trimmed.match(/^(?:(?:public|private|protected|static|abstract)\s+)*(function|class|interface|trait)\s+([A-Za-z_]\w*)/);
        if (m) items.push({ kind: m[1].toUpperCase(), label: m[2], line });
      } else if (lang === 'json') {
        const m = trimmed.match(/^"([^"]{1,36})"\s*:\s*(\{|\[)/);
        if (m) items.push({ kind: m[2] === '{' ? 'OBJ' : 'ARR', label: m[1], line });
      } else {
        const fn = trimmed.match(/^(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/);
        const cls = trimmed.match(/^(?:export\s+)?class\s+([A-Za-z_$][\w$]*)/);
        const arrow = trimmed.match(/^(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>/);
        const meth = trimmed.match(/^([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{$/);
        if (fn) items.push({ kind: 'FN', label: `${fn[1]}()`, line });
        else if (cls) items.push({ kind: 'CLS', label: cls[1], line });
        else if (arrow) items.push({ kind: 'FN', label: `${arrow[1]}()`, line });
        else if (meth && !/^(if|for|while|switch|catch)$/.test(meth[1])) items.push({ kind: 'MTD', label: `${meth[1]}()`, line });
      }
    });

    return items.slice(0, 120);
  }

  function openOutlineDialog() {
    const tab = currentTab();
    if (!tab || !cmHandle) {
      toast('Open a file first.');
      return;
    }
    const items = extractOutline(cmHandle.getValue(), tab.language);
    openModal({
      title: `Outline — ${tab.name}`,
      variant: 'sheet',
      bodyHtml: items.length === 0
        ? `<div class="empty-state" style="padding:22px 10px;"><p class="empty-desc">No symbols or sections detected in this file.</p></div>`
        : `<div class="hw-menu-list" style="max-height:55vh;overflow-y:auto;">${items.map((it) => `
            <button type="button" class="hw-menu-item" data-jump-outline="${it.line}">
              <span class="ed-lang-pill" style="min-width:44px;text-align:center;">${escapeHtml(it.kind)}</span>
              <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:var(--font-mono);font-size:12.5px;">${escapeHtml(it.label)}</span>
              <span style="font-size:11px;color:var(--text-muted);font-family:var(--font-mono);">:${it.line}</span>
            </button>
          `).join('')}</div>`,
      footerHtml: `<button type="button" class="hw-dlg-btn" data-action="close">CLOSE</button>`,
      onMount(el, h) {
        el.querySelector('[data-action="close"]')?.addEventListener('click', () => h.close());
        el.querySelectorAll('[data-jump-outline]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const ln = Number(btn.getAttribute('data-jump-outline')) || 1;
            h.close();
            goToLine(ln);
          });
        });
      }
    });
  }

  function simpleFormat() {
    const tab = currentTab();
    if (!tab || !cmHandle) return;
    if (tab.language === 'json' && typeof cmHandle.formatJson === 'function') {
      cmHandle.formatJson();
      toast('JSON formatted.');
      return;
    }
    const raw = cmHandle.getValue();
    let out = raw;
    if (window.WADevTools) {
      if (tab.language === 'html') out = window.WADevTools.formatHtml(raw);
      else if (tab.language === 'css') out = window.WADevTools.formatCss(raw);
      else out = window.WADevTools.formatJs(raw);
    }
    cmHandle.setValue(out);
    toast('Formatted.');
  }

  function validateCurrentTab() {
    const tab = currentTab();
    if (!tab || !cmHandle) return;
    const raw = cmHandle.getValue();
    let issues = [];
    if (tab.language === 'json') {
      try { JSON.parse(raw); } catch (e) { issues = [e.message || 'Invalid JSON']; }
    } else if (window.WADevTools) {
      if (tab.language === 'html') issues = window.WADevTools.validateHtml(raw);
      else if (tab.language === 'css') issues = window.WADevTools.validateCss(raw);
      else if (tab.language === 'javascript' || tab.language === 'js') issues = window.WADevTools.validateJs(raw);
    }
    openModal({
      title: `Validate ${tab.name}`,
      bodyHtml: issues.length === 0
        ? `<div class="audit-item"><span class="audit-dot ok">${svg('check', 14)}</span><span>No syntax issues detected in <strong>${escapeHtml(tab.name)}</strong>.</span></div>`
        : issues.map((msg) => `<div class="audit-item"><span class="audit-dot err">${svg('warning', 14)}</span><span>${escapeHtml(msg)}</span></div>`).join(''),
      footerHtml: `<button type="button" class="hw-dlg-btn" data-action="ok">OK</button>`,
      onMount(el, h) { el.querySelector('[data-action="ok"]')?.addEventListener('click', () => h.close()); }
    });
  }

  function findNext(needle) {
    if (!needle || !cmHandle || !cmHandle.view) return;
    const view = cmHandle.view;
    const text = view.state.doc.toString();
    const from = view.state.selection.main.to;
    let idx = text.indexOf(needle, from);
    if (idx === -1) idx = text.indexOf(needle, 0);
    if (idx === -1) {
      toast('Text not found.');
      return;
    }
    view.dispatch({
      selection: { anchor: idx, head: idx + needle.length },
      scrollIntoView: true
    });
    view.focus();
  }

  function replaceAll(needle, replacement) {
    if (!needle || !cmHandle) return;
    const cur = cmHandle.getValue();
    const parts = cur.split(needle);
    if (parts.length <= 1) {
      toast('No matches found.');
      return;
    }
    cmHandle.setValue(parts.join(replacement));
    toast(`Replaced ${parts.length - 1} occurrence(s).`);
  }

  function insertText(str) {
    if (!cmHandle) return;
    cmHandle.insertText(str);
    cmHandle.focus();
  }

  function wrapSelectionInTag(tag) {
    if (!cmHandle || !cmHandle.view) return;
    const view = cmHandle.view;
    const sel = view.state.selection.main;
    const selected = view.state.doc.sliceString(sel.from, sel.to);
    const attrs = tag === 'a' ? ' href="#"' : (tag === 'button' ? ' type="button"' : '');
    const wrapped = selected
      ? `<${tag}${attrs}>${selected}</${tag}>`
      : `<${tag}${attrs}></${tag}>`;
    view.dispatch({
      changes: { from: sel.from, to: sel.to, insert: wrapped },
      selection: { anchor: sel.from + tag.length + attrs.length + 2 }
    });
    view.focus();
  }

  function openWrapTagDialog() {
    const tags = ['div', 'section', 'button', 'p', 'span', 'a', 'article', 'h1', 'h2', 'header', 'main'];
    openModal({
      title: 'Wrap Selection in Tag',
      bodyHtml: `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;">
        ${tags.map((t) => `<button type="button" class="btn btn-secondary btn-sm" data-wrap-tag="${t}" style="font-family:var(--font-mono);">&lt;${t}&gt;</button>`).join('')}
      </div>`,
      footerHtml: `<button type="button" class="hw-dlg-btn" data-action="close">CLOSE</button>`,
      onMount(el, h) {
        el.querySelector('[data-action="close"]')?.addEventListener('click', () => h.close());
        el.querySelectorAll('[data-wrap-tag]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const tag = btn.getAttribute('data-wrap-tag');
            h.close();
            if (tag) wrapSelectionInTag(tag);
          });
        });
      }
    });
  }

  function openInsertDialog() {
    const snippets = [
      { label: 'HTML5 Boilerplate', code: '<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>Page</title>\n</head>\n<body>\n  \n</body>\n</html>' },
      { label: '<div> Container', code: '<div class="">\n  \n</div>' },
      { label: '<section> Block', code: '<section class="">\n  <h2>Heading</h2>\n  <p>Content</p>\n</section>' },
      { label: '<script> Tag', code: '<script src="script.js"></script>' },
      { label: '<link> Stylesheet', code: '<link rel="stylesheet" href="style.css">' },
      { label: '<button> Element', code: '<button type="button" onclick="">Click</button>' },
      { label: '<a> Link', code: '<a href="https://">Link</a>' },
      { label: '<img> Image', code: '<img src="" alt="">' },
      { label: 'PHP Echo Block', code: '<?php\n  echo "";\n?>' },
      { label: 'JS Event Listener', code: "document.addEventListener('DOMContentLoaded', () => {\n  \n});" },
      { label: 'CSS Flexbox Center', code: 'display: flex;\nalign-items: center;\njustify-content: center;' },
      { label: 'CSS Glass Card', code: 'background: rgba(255,255,255,0.08);\nbackdrop-filter: blur(12px);\nborder: 1px solid rgba(255,255,255,0.16);\nborder-radius: 16px;' }
    ];
    openModal({
      title: 'Insert Snippet',
      bodyHtml: `<div class="hw-menu-list">${snippets.map((s, i) => `<button type="button" class="hw-menu-item" data-snip="${i}"><span>${escapeHtml(s.label)}</span></button>`).join('')}</div>`,
      footerHtml: `<button type="button" class="hw-dlg-btn" data-action="close">CLOSE</button>`,
      onMount(el, h) {
        el.querySelector('[data-action="close"]')?.addEventListener('click', () => h.close());
        el.querySelectorAll('[data-snip]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const s = snippets[Number(btn.getAttribute('data-snip'))];
            h.close();
            if (s) insertText(s.code);
          });
        });
      }
    });
  }

  function openColorDialog() {
    openModal({
      title: 'Color Picker',
      bodyHtml: `
        <div style="display:flex;align-items:center;gap:14px;margin-bottom:14px;">
          <input id="edColPick" type="color" value="#00D1FF" style="width:64px;height:48px;border:none;background:none;cursor:pointer;">
          <div style="flex:1;">
            <input id="edColHex" class="hw-input" type="text" value="#00D1FF" style="font-family:var(--font-mono);">
          </div>
        </div>
      `,
      footerHtml: `
        <button type="button" class="hw-dlg-btn" data-action="cancel">CANCEL</button>
        <button type="button" class="hw-dlg-btn" data-action="insert">INSERT</button>
      `,
      onMount(el, h) {
        const pick = el.querySelector('#edColPick');
        const hex = el.querySelector('#edColHex');
        pick?.addEventListener('input', () => { if (hex) hex.value = pick.value.toUpperCase(); });
        hex?.addEventListener('input', () => { if (/^#[0-9a-fA-F]{6}$/.test(hex.value) && pick) pick.value = hex.value; });
        el.querySelector('[data-action="cancel"]')?.addEventListener('click', () => h.close());
        el.querySelector('[data-action="insert"]')?.addEventListener('click', () => {
          const val = (hex?.value || '#00D1FF').trim();
          h.close();
          insertText(val);
        });
      }
    });
  }

  function openStyleDialog() {
    const props = [
      'color: #FFFFFF;', 'background-color: #0D162A;', 'font-size: 16px;',
      'font-weight: 700;', 'margin: 0;', 'padding: 16px;',
      'border-radius: 12px;', 'border: 1px solid rgba(255,255,255,0.14);',
      'display: grid; gap: 12px;', 'width: 100%;', 'text-align: center;'
    ];
    openModal({
      title: 'Insert CSS Property',
      bodyHtml: `<div class="hw-menu-list">${props.map((p, i) => `<button type="button" class="hw-menu-item" data-css="${i}"><code>${escapeHtml(p)}</code></button>`).join('')}</div>`,
      footerHtml: `<button type="button" class="hw-dlg-btn" data-action="close">CLOSE</button>`,
      onMount(el, h) {
        el.querySelector('[data-action="close"]')?.addEventListener('click', () => h.close());
        el.querySelectorAll('[data-css]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const p = props[Number(btn.getAttribute('data-css'))];
            h.close();
            if (p) insertText(p);
          });
        });
      }
    });
  }

  async function openChooseFileDialog() {
    const res = await call('getProjectDetails', { name: activeProject });
    const files = (res.ok && Array.isArray(res.files) ? res.files : []).filter((f) => !f.isDirectory);
    openModal({
      title: 'Insert File Path',
      bodyHtml: `<div class="hw-menu-list">${files.map((f) => `
        <button type="button" class="hw-menu-item" data-pick-path="${escapeHtml(f.path)}">
          ${fileTypeIcon(f.name, false, 20)}
          <span>${escapeHtml(f.path)}</span>
        </button>`).join('') || '<p style="color:var(--text-sub);">No files in project.</p>'}</div>`,
      footerHtml: `<button type="button" class="hw-dlg-btn" data-action="close">CLOSE</button>`,
      onMount(el, h) {
        el.querySelector('[data-action="close"]')?.addEventListener('click', () => h.close());
        el.querySelectorAll('[data-pick-path]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const p = btn.getAttribute('data-pick-path');
            h.close();
            if (p) insertText(p);
          });
        });
      }
    });
  }

  function renderBottomBar() {
    if (!rootContainer) return;
    const bar = rootContainer.querySelector('#edBottomBar');
    if (!bar) return;
    if (funcMode) {
      bar.innerHTML = `
        <button type="button" class="hw-func-btn" id="edFuncToggle">Func</button>
        <div class="hw-func-items">
          <button type="button" class="hw-func-tool" id="edToolInsert">Insert</button>
          <button type="button" class="hw-func-tool" id="edToolWrap">Wrap</button>
          <button type="button" class="hw-func-tool" id="edToolColor">Color</button>
          <button type="button" class="hw-func-tool" id="edToolStyle">Style</button>
          <button type="button" class="hw-func-tool" id="edToolFile">File</button>
        </div>
        <button type="button" class="hw-run-btn" id="edRunBtn" aria-label="Preview">${svg('play', 20)}</button>
      `;
      bar.querySelector('#edToolInsert')?.addEventListener('click', openInsertDialog);
      bar.querySelector('#edToolWrap')?.addEventListener('click', openWrapTagDialog);
      bar.querySelector('#edToolColor')?.addEventListener('click', openColorDialog);
      bar.querySelector('#edToolStyle')?.addEventListener('click', openStyleDialog);
      bar.querySelector('#edToolFile')?.addEventListener('click', openChooseFileDialog);
    } else {
      const syms = getSymbolTokens();
      bar.innerHTML = `
        <button type="button" class="hw-func-btn" id="edFuncToggle">Func</button>
        <div class="hw-symbols-scroll">
          ${syms.map((s) => `<button type="button" class="hw-sym-btn" data-sym="${escapeHtml(s)}">${escapeHtml(s)}</button>`).join('')}
        </div>
        <button type="button" class="hw-run-btn" id="edRunBtn" aria-label="Preview">${svg('play', 20)}</button>
      `;
      bar.querySelectorAll('[data-sym]').forEach((btn) => {
        btn.addEventListener('click', () => {
          haptic('light');
          insertText(btn.getAttribute('data-sym') || '');
        });
      });
    }

    bar.querySelector('#edFuncToggle')?.addEventListener('click', () => {
      funcMode = !funcMode;
      renderBottomBar();
    });
    bar.querySelector('#edRunBtn')?.addEventListener('click', async () => {
      await saveAllDirty();
      const tab = currentTab();
      const entry = tab && /\.(html|htm)$/i.test(tab.name) ? tab.path : 'index.html';
      window.WANav.navigate('preview', { projectName: activeProject, entryPath: entry });
    });
  }

  function renderDrawer() {
    if (!rootContainer) return;
    const old = rootContainer.querySelector('#edDrawerWrap');
    if (old) old.remove();
    if (!drawerOpen) return;

    const wrap = document.createElement('div');
    wrap.id = 'edDrawerWrap';
    wrap.className = 'hw-drawer-backdrop';
    wrap.innerHTML = `
      <div class="hw-drawer-panel">
        <div class="hw-drawer-head">
          <span>${escapeHtml(activeProject)}</span>
          <button type="button" class="hw-icon-btn" id="edDrawerClose" aria-label="Close">${svg('x', 20)}</button>
        </div>
        <div class="hw-drawer-list">
          ${projectFiles.filter((f) => !f.isDirectory).map((f) => `
            <button type="button" class="hw-menu-item" data-open-drawer="${escapeHtml(f.path)}">
              ${fileTypeIcon(f.name, false, 20)}
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(f.path)}</span>
            </button>
          `).join('') || '<div style="padding:14px;color:var(--text-sub);font-size:13px;">No files.</div>'}
        </div>
      </div>
    `;
    rootContainer.querySelector('.hw-editor-screen')?.appendChild(wrap);
    wrap.addEventListener('click', (e) => { if (e.target === wrap) { drawerOpen = false; renderDrawer(); } });
    wrap.querySelector('#edDrawerClose')?.addEventListener('click', () => { drawerOpen = false; renderDrawer(); });
    wrap.querySelectorAll('[data-open-drawer]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = btn.getAttribute('data-open-drawer');
        drawerOpen = false;
        renderDrawer();
        if (p) openFile(p);
      });
    });
  }

  function renderFindBar() {
    if (!rootContainer) return;
    const slot = rootContainer.querySelector('#edFindSlot');
    if (!slot) return;
    if (!findBarOpen) { slot.innerHTML = ''; return; }
    slot.innerHTML = `
      <div class="hw-find-bar">
        <div class="hw-find-row">
          <input id="edFindInput" type="text" placeholder="Find Text">
          <button type="button" class="hw-find-btn" id="edFindNext">NEXT</button>
          <button type="button" class="hw-icon-btn" id="edFindClose" style="width:40px;height:40px;min-width:40px;min-height:40px;" aria-label="Close">${svg('x', 18)}</button>
        </div>
        <div class="hw-find-row">
          <input id="edReplaceInput" type="text" placeholder="Replace Text">
          <button type="button" class="hw-find-btn" id="edReplaceAll">REP ALL</button>
        </div>
      </div>
    `;
    slot.querySelector('#edFindNext')?.addEventListener('click', () => {
      findNext(slot.querySelector('#edFindInput')?.value || '');
    });
    slot.querySelector('#edReplaceAll')?.addEventListener('click', () => {
      replaceAll(slot.querySelector('#edFindInput')?.value || '', slot.querySelector('#edReplaceInput')?.value || '');
    });
    slot.querySelector('#edFindClose')?.addEventListener('click', () => {
      findBarOpen = false;
      renderFindBar();
    });
  }

  async function toggleSetting(key, nextVal, label) {
    const patch = {};
    patch[key] = nextVal;
    const res = await call('updateSettings', patch);
    if (res.ok && res.settings) {
      window.WAApp.getState().settings = res.settings;
    } else {
      window.WAApp.getState().settings[key] = nextVal;
    }
    if (key === 'editorFontFamily') {
      document.body.setAttribute('data-ed-font', getFontFamily());
    }
    if (cmHandle && (key === 'editorWordWrap' || key === 'editorLineNumbers' || key === 'editorTabSize' || key === 'editorLineHeight' || key === 'editorFontFamily' || key === 'editorFontSize')) {
      const tab = currentTab();
      cmHandle.applyOptions(buildCmOptions(tab?.language || 'text'));
    }
    updateStatusBar();
    const displayVal = typeof nextVal === 'boolean' ? (nextVal ? 'On' : 'Off') : String(nextVal);
    toast(`${label}: ${displayVal}`);
  }

  function openFontFamilyDialog() {
    const current = getFontFamily();
    openModal({
      title: 'Editor Font Family',
      bodyHtml: `
        <div class="hw-menu-list">
          ${FONT_OPTIONS.map((f) => `
            <button type="button" class="hw-menu-item" data-pick-ed-font="${f.id}" style="justify-content:space-between;${f.id === current ? 'border-color:var(--primary);background:var(--primary-soft);' : ''}">
              <span style="display:flex;flex-direction:column;align-items:flex-start;gap:2px;">
                <span style="font-weight:700;">${escapeHtml(f.label)}</span>
                <span style="font-family:${f.css};font-size:12px;color:var(--text-sub);">const app = () => 'WA Studio';</span>
              </span>
              ${f.id === current ? `<span style="color:var(--primary);">${svg('check', 18, 2.5)}</span>` : ''}
            </button>
          `).join('')}
        </div>
      `,
      footerHtml: `<button type="button" class="hw-dlg-btn" data-action="close">CLOSE</button>`,
      onMount(el, h) {
        el.querySelector('[data-action="close"]')?.addEventListener('click', () => h.close());
        el.querySelectorAll('[data-pick-ed-font]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const val = btn.getAttribute('data-pick-ed-font') || 'system';
            h.close();
            await toggleSetting('editorFontFamily', val, 'Font');
          });
        });
      }
    });
  }

  function openOverflowMenu(anchorEl) {
    showPopupMenu(anchorEl, [
      { label: 'Format Code', onClick: simpleFormat },
      { label: 'Validate Syntax', onClick: validateCurrentTab },
      { label: 'Code Outline', onClick: openOutlineDialog },
      {
        label: 'Jump To Line',
        onClick: () => {
          openModal({
            title: 'Jump To Line',
            bodyHtml: `<div class="hw-field" style="margin-bottom:0;"><label for="edJumpLine">Line Number</label><input id="edJumpLine" class="hw-input" type="number" min="1" value="${cursor.line}"></div>`,
            footerHtml: `<button type="button" class="hw-dlg-btn" data-action="cancel">CANCEL</button><button type="button" class="hw-dlg-btn" data-action="ok">OK</button>`,
            onMount(el, h) {
              el.querySelector('[data-action="cancel"]')?.addEventListener('click', () => h.close());
              el.querySelector('[data-action="ok"]')?.addEventListener('click', () => {
                const ln = parseInt(el.querySelector('#edJumpLine')?.value || '1', 10);
                h.close();
                goToLine(ln);
              });
            }
          });
        }
      },
      { label: 'Find & Replace', onClick: () => { findBarOpen = true; renderFindBar(); } },
      { label: `Editor Font: ${getFontLabel(getFontFamily())}`, onClick: openFontFamilyDialog },
      { label: `Word Wrap: ${isWordWrap() ? 'On' : 'Off'}`, onClick: () => toggleSetting('editorWordWrap', !isWordWrap(), 'Word Wrap') },
      { label: `Line Numbers: ${isLineNumbers() ? 'On' : 'Off'}`, onClick: () => toggleSetting('editorLineNumbers', !isLineNumbers(), 'Line Numbers') },
      { label: `Auto-Save: ${isAutoSave() ? 'On' : 'Off'}`, onClick: () => toggleSetting('editorAutosave', !isAutoSave(), 'Auto-Save') },
      { label: 'Asset Library', onClick: async () => { await saveAllDirty(); window.WANav.navigate('assetlib'); } },
      { label: 'Open Terminal', onClick: async () => { await saveAllDirty(); window.WANav.navigate('terminal', { projectName: activeProject }); } },
      {
        label: 'Offline Docs',
        onClick: () => {
          if (window.WADevToolsPro?.openDocsModal) window.WADevToolsPro.openDocsModal();
          else toast('Docs loading...');
        }
      },
      { label: 'Close Tab', onClick: () => { const t = currentTab(); if (t) closeTab(t.path); } },
      {
        label: 'Close Others',
        onClick: () => {
          const sess = getSession(activeProject);
          const cur = currentTab();
          sess.tabs = cur ? [cur] : [];
          updateTopAndTabs();
        }
      },
      {
        label: 'Close All',
        onClick: () => {
          const sess = getSession(activeProject);
          sess.tabs = [];
          sess.activePath = '';
          applyCM();
        }
      }
    ]);
  }

  function renderEditor(container, params = {}) {
    rootContainer = container;
    activeProject = params.projectName || activeProject;
    if (!activeProject) {
      window.WANav.navigate('home', {}, { replace: true });
      return;
    }
    funcMode = false;
    findBarOpen = false;
    drawerOpen = false;
    document.body.setAttribute('data-ed-font', getFontFamily());

    container.innerHTML = `
      <div class="hw-editor-screen">
        <div class="hw-editor-topbar">
          <div class="hw-editor-brand">
            <button type="button" class="hw-icon-btn" id="edBackBtn" aria-label="Back" style="width:40px;height:40px;min-width:40px;min-height:40px;">${svg('chevronLeft', 21)}</button>
            <div style="min-width:0;">
              <div class="hw-editor-title">${escapeHtml(activeProject)}</div>
              <div class="hw-editor-pos" id="edPosLabel">1:1</div>
            </div>
          </div>
          <div class="hw-editor-actions">
            <button type="button" class="hw-icon-btn" id="edOutlineBtn" aria-label="Code Outline" style="width:38px;height:38px;min-width:38px;min-height:38px;">${svg('outline', 18)}</button>
            <button type="button" class="hw-icon-btn" id="edUndoBtn" aria-label="Undo" style="width:38px;height:38px;min-width:38px;min-height:38px;">${svg('undo', 18)}</button>
            <button type="button" class="hw-icon-btn" id="edRedoBtn" aria-label="Redo" style="width:38px;height:38px;min-width:38px;min-height:38px;">${svg('redo', 18)}</button>
            <button type="button" class="hw-icon-btn" id="edSaveBtn" aria-label="Save" style="width:38px;height:38px;min-width:38px;min-height:38px;color:var(--primary);">${svg('save', 18)}</button>
            <button type="button" class="hw-icon-btn" id="edMoreBtn" aria-label="More" style="width:38px;height:38px;min-width:38px;min-height:38px;">${svg('more', 18)}</button>
          </div>
        </div>
        <div class="hw-tab-strip" id="edTabStrip"></div>
        <div class="hw-editor-body">
          <button type="button" class="hw-drawer-handle" id="edDrawerHandle" aria-label="Files Drawer">${svg('menu', 15)}</button>
          <div class="hw-cm-host" id="edCmHost"></div>
        </div>
        <div id="edFindSlot"></div>
        <div class="ed-status-bar" id="edStatusBar"></div>
        <div class="hw-editor-bottom" id="edBottomBar"></div>
      </div>
    `;

    container.querySelector('#edBackBtn')?.addEventListener('click', () => window.WANav.back());
    container.querySelector('#edOutlineBtn')?.addEventListener('click', openOutlineDialog);
    container.querySelector('#edUndoBtn')?.addEventListener('click', () => cmHandle && cmHandle.undo());
    container.querySelector('#edRedoBtn')?.addEventListener('click', () => cmHandle && cmHandle.redo());
    container.querySelector('#edSaveBtn')?.addEventListener('click', () => {
      const t = currentTab();
      if (t) saveTab(t, false);
    });
    container.querySelector('#edMoreBtn')?.addEventListener('click', (e) => openOverflowMenu(e.currentTarget));
    container.querySelector('#edDrawerHandle')?.addEventListener('click', async () => {
      const res = await call('getProjectDetails', { name: activeProject });
      projectFiles = res.ok && Array.isArray(res.files) ? res.files : [];
      drawerOpen = true;
      renderDrawer();
    });

    renderBottomBar();
    call('getProjectDetails', { name: activeProject }).then((res) => {
      if (res.ok && Array.isArray(res.files)) projectFiles = res.files;
    });

    const targetPath = params.filePath || params.path;
    const targetLine = params.line || params.jumpLine;
    if (targetPath) {
      openFile(targetPath, targetLine);
    } else {
      applyCM();
    }

    return () => {
      if (autosaveTimer) { clearTimeout(autosaveTimer); autosaveTimer = null; }
      if (cmHandle) {
        const t = currentTab();
        if (t) t.content = cmHandle.getValue();
        cmHandle.destroy();
        cmHandle = null;
      }
      rootContainer = null;
    };
  }

  window.WANav.register('editor', renderEditor);
})();
