(function () {
  const { svg, fileTypeMeta, fileTypeIcon } = window.WAIcons;
  const { escapeHtml, toast, openModal, confirmDialog, actionSheet } = window.WAUI;
  const { call, haptic } = window.WAStorage;

  const SHORTCUT_KEYS = [
    '<', '>', '/', '=', '"', "'", '(', ')', '{', '}', '[', ']', ';', ':', '.', ',', '!', '&', '#', '$', '_'
  ];

  const sessions = new Map(); // projectName -> { tabs: [], activePath: '' }
  let activeProject = '';
  let cmHandle = null;
  let rootContainer = null;
  let autosaveTimer = null;
  let lastCursor = { line: 1, col: 1 };
  let lastDiag = { count: 0, message: '' };
  let saveState = 'saved'; // 'saved' | 'dirty' | 'saving'
  let suppressChange = false;

  function getSession(projectName) {
    if (!sessions.has(projectName)) {
      sessions.set(projectName, { tabs: [], activePath: '' });
    }
    return sessions.get(projectName);
  }

  function currentTab() {
    const sess = getSession(activeProject);
    return sess.tabs.find((t) => t.path === sess.activePath) || null;
  }

  function resolveEditorOptions(language) {
    const s = window.WAApp.state.settings;
    const isDark =
      s.editorTheme === 'dark'
        ? true
        : s.editorTheme === 'light'
          ? false
          : Boolean(s.effectiveDark);
    return {
      language: language || 'text',
      dark: isDark,
      fontSize: Number(s.editorFontSize) || 14,
      fontFamily: s.editorFontFamily || 'system',
      lineHeight: Number(s.editorLineHeight) || 1.55,
      lineNumbers: s.editorLineNumbers !== false,
      wordWrap: s.editorWordWrap !== false,
      autoCloseBrackets: s.editorAutoCloseBrackets !== false,
      autoCloseTags: s.editorAutoCloseTags !== false,
      autoIndent: s.editorAutoIndent !== false,
      syntaxHighlighting: s.editorSyntaxHighlighting !== false,
      tabSize: Number(s.editorTabSize) === 4 ? 4 : 2
    };
  }

  function updateHeaderIndicators() {
    if (!rootContainer) return;
    const tab = currentTab();
    const fileTitle = rootContainer.querySelector('#edFileTitle');
    const pathText = rootContainer.querySelector('#edPathText');
    const langBadge = rootContainer.querySelector('#edLangBadge');
    const savePill = rootContainer.querySelector('#edSavePill');
    const encText = rootContainer.querySelector('#edEncodingText');

    if (fileTitle) fileTitle.textContent = tab ? tab.name : 'No file open';
    if (pathText) pathText.textContent = tab ? `${activeProject}/${tab.path}` : activeProject;
    if (langBadge) langBadge.textContent = tab ? tab.language.toUpperCase() : 'TXT';
    if (encText) encText.textContent = tab?.encoding || window.WAApp.state.settings.editorEncoding || 'UTF-8';

    if (savePill) {
      savePill.className = `editor-save-pill ${saveState}`;
      savePill.textContent =
        saveState === 'saving' ? 'Saving...' : saveState === 'dirty' ? 'Unsaved' : 'Saved';
    }

    const tabBar = rootContainer.querySelector('#edTabBar');
    if (tabBar) {
      const sess = getSession(activeProject);
      tabBar.innerHTML = sess.tabs.map((t) => {
        const isActive = t.path === sess.activePath;
        return `
          <div class="editor-tab ${isActive ? 'active' : ''}" data-tab-path="${escapeHtml(t.path)}" role="tab" aria-selected="${isActive}">
            ${t.dirty ? '<span class="editor-tab-dot" aria-label="Unsaved"></span>' : ''}
            <span class="editor-tab-name">${escapeHtml(t.name)}</span>
            <button type="button" class="editor-tab-close" data-close-path="${escapeHtml(t.path)}" aria-label="Close ${escapeHtml(t.name)}">
              ${svg('x', 14)}
            </button>
          </div>`;
      }).join('');

      tabBar.querySelectorAll('.editor-tab').forEach((el) => {
        el.addEventListener('click', (e) => {
          if (e.target.closest('.editor-tab-close')) return;
          haptic('light');
          switchTab(el.getAttribute('data-tab-path'));
        });
      });
      tabBar.querySelectorAll('.editor-tab-close').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          haptic('light');
          closeTab(btn.getAttribute('data-close-path'));
        });
      });
      const activeEl = tabBar.querySelector('.editor-tab.active');
      activeEl?.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    }
  }

  function updateStatusBar() {
    if (!rootContainer) return;
    const cursorEl = rootContainer.querySelector('#edCursorPos');
    const diagBtn = rootContainer.querySelector('#edDiagBtn');
    if (cursorEl) cursorEl.textContent = `Ln ${lastCursor.line}, Col ${lastCursor.col}`;
    if (diagBtn) {
      if (lastDiag.count > 0) {
        diagBtn.className = 'editor-diag-btn has-errors';
        diagBtn.innerHTML = `${svg('warning', 13)}<span>${lastDiag.count}</span>`;
      } else {
        diagBtn.className = 'editor-diag-btn';
        diagBtn.innerHTML = `${svg('check', 13)}<span>OK</span>`;
      }
    }
  }

  function scheduleAutosave() {
    if (!window.WAApp.state.settings.editorAutosave) return;
    if (autosaveTimer) clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(() => {
      const tab = currentTab();
      if (tab && tab.dirty) saveTab(tab, true);
    }, 1200);
  }

  async function saveTab(tab, silent = false) {
    if (!tab) return true;
    if (tab.path === getSession(activeProject).activePath && cmHandle) {
      tab.content = cmHandle.getValue();
    }
    if (!tab.dirty && silent) return true;

    saveState = 'saving';
    updateHeaderIndicators();

    const encoding = tab.encoding || window.WAApp.state.settings.editorEncoding || 'UTF-8';
    const res = await call('saveFile', {
      projectName: activeProject,
      path: tab.path,
      content: tab.content,
      encoding
    });
    if (!res.ok) {
      saveState = tab.dirty ? 'dirty' : 'saved';
      updateHeaderIndicators();
      toast(res.error || `Failed to save ${tab.name}`, 'error', 3200);
      return false;
    }

    tab.savedContent = tab.content;
    tab.dirty = false;
    saveState = 'saved';
    updateHeaderIndicators();
    window.WAPreview?.onProjectSaved?.(activeProject);
    if (!silent) {
      haptic('success');
      toast(`Saved ${tab.name}`, 'success', 1500);
    }
    return true;
  }

  async function saveAllTabs() {
    const sess = getSession(activeProject);
    let saved = 0;
    for (const tab of sess.tabs) {
      if (tab.dirty) {
        const ok = await saveTab(tab, true);
        if (ok) saved++;
      }
    }
    if (saved > 0) {
      haptic('success');
      toast(`Saved ${saved} file${saved === 1 ? '' : 's'}`, 'success');
    } else {
      toast('All open files are saved.', 'info', 1500);
    }
  }

  function destroyCodeMirror() {
    if (autosaveTimer) {
      clearTimeout(autosaveTimer);
      autosaveTimer = null;
    }
    if (cmHandle) {
      cmHandle.destroy();
      cmHandle = null;
    }
  }

  function jumpToLine(lineNum) {
    const ln = Number(lineNum);
    if (!ln || ln < 1 || !cmHandle?.view?.state?.doc) return;
    try {
      const doc = cmHandle.view.state.doc;
      const clamped = Math.max(1, Math.min(doc.lines, Math.floor(ln)));
      const lineObj = doc.line(clamped);
      cmHandle.view.dispatch({
        selection: { anchor: lineObj.from },
        scrollIntoView: true
      });
      cmHandle.view.focus();
    } catch (_) {
      // Ignore invalid line jumps gracefully
    }
  }

  function mountCodeMirrorForActive(jumpLine) {
    if (!rootContainer) return;
    const host = rootContainer.querySelector('#edCmHost');
    const truncBanner = rootContainer.querySelector('#edTruncBanner');
    if (!host) return;

    const tab = currentTab();
    if (!tab) {
      destroyCodeMirror();
      if (truncBanner) truncBanner.style.display = 'none';
      host.innerHTML = `
        <div class="editor-empty-state">
          <div style="color:var(--primary);opacity:0.75">${svg('code', 40)}</div>
          <div style="font-size:15px;font-weight:700;color:var(--text);">No file open</div>
          <div style="font-size:13px;max-width:260px;">Pick a file from your project to start coding with CodeMirror 6.</div>
          <button type="button" class="btn btn-primary btn-sm" id="edEmptyOpenFiles">${svg('folderOpen', 16)}<span>Browse Project Files</span></button>
        </div>`;
      host.querySelector('#edEmptyOpenFiles')?.addEventListener('click', () => openQuickFileSwitcher());
      saveState = 'saved';
      updateHeaderIndicators();
      return;
    }

    if (truncBanner) {
      truncBanner.style.display = tab.truncated ? 'flex' : 'none';
    }

    saveState = tab.dirty ? 'dirty' : 'saved';
    lastCursor = { line: 1, col: 1 };
    lastDiag = { count: 0, message: '' };

    if (!window.WACM || typeof window.WACM.createEditor !== 'function') {
      host.innerHTML = `<div class="editor-empty-state"><span>Editor engine bundle failed to load.</span></div>`;
      return;
    }

    const opts = resolveEditorOptions(tab.language);

    if (cmHandle) {
      suppressChange = true;
      cmHandle.applyOptions(opts);
      cmHandle.setValue(tab.content);
      suppressChange = false;
    } else {
      host.innerHTML = '';
      cmHandle = window.WACM.createEditor(host, tab.content, opts, {
        onChange: (text) => {
          if (suppressChange) return;
          const active = currentTab();
          if (!active) return;
          active.content = text;
          const isDirty = text !== active.savedContent;
          if (active.dirty !== isDirty) {
            active.dirty = isDirty;
          }
          saveState = isDirty ? 'dirty' : 'saved';
          updateHeaderIndicators();
          if (isDirty) scheduleAutosave();
        },
        onCursor: (pos) => {
          lastCursor = pos;
          updateStatusBar();
        },
        onDiagnostics: (diag) => {
          lastDiag = diag;
          updateStatusBar();
        }
      });
    }

    updateHeaderIndicators();
    updateStatusBar();
    if (jumpLine) {
      setTimeout(() => jumpToLine(jumpLine), 40);
    }
  }

  async function openOrActivateFile(relPath, jumpLine) {
    if (!relPath) {
      mountCodeMirrorForActive();
      return;
    }
    const sess = getSession(activeProject);
    const existing = sess.tabs.find((t) => t.path === relPath);
    if (existing) {
      switchTab(relPath, jumpLine);
      return;
    }

    const encoding = window.WAApp.state.settings.editorEncoding || 'UTF-8';
    const res = await call('readFile', { projectName: activeProject, path: relPath, encoding });
    if (!res.ok) {
      toast(res.error || 'Could not open file.', 'error', 3200);
      mountCodeMirrorForActive();
      return;
    }
    if (res.binary) {
      toast(`${res.name} is a binary file.`, 'info', 2500);
      mountCodeMirrorForActive();
      return;
    }

    const detected = window.WACM?.detectLanguage ? window.WACM.detectLanguage(res.name) : 'text';
    const newTab = {
      path: relPath,
      name: res.name,
      language: detected,
      encoding: res.encoding || encoding,
      content: res.content || '',
      savedContent: res.content || '',
      dirty: false,
      truncated: Boolean(res.truncated)
    };
    sess.tabs.push(newTab);
    sess.activePath = relPath;
    mountCodeMirrorForActive(jumpLine);
  }

  function switchTab(relPath, jumpLine) {
    const sess = getSession(activeProject);
    if (sess.activePath === relPath) {
      if (jumpLine) jumpToLine(jumpLine);
      return;
    }
    const prev = currentTab();
    if (prev && cmHandle) {
      prev.content = cmHandle.getValue();
    }
    sess.activePath = relPath;
    mountCodeMirrorForActive(jumpLine);
  }

  function closeTab(relPath) {
    const sess = getSession(activeProject);
    const idx = sess.tabs.findIndex((t) => t.path === relPath);
    if (idx === -1) return;
    const tab = sess.tabs[idx];

    const actuallyClose = () => {
      sess.tabs.splice(idx, 1);
      if (sess.activePath === relPath) {
        const next = sess.tabs[Math.min(idx, sess.tabs.length - 1)];
        sess.activePath = next ? next.path : '';
      }
      mountCodeMirrorForActive();
    };

    if (tab.dirty) {
      openModal({
        title: 'Unsaved Changes',
        variant: 'center',
        bodyHtml: `<p style="color:var(--text-secondary);font-size:14px;line-height:1.55;">"${escapeHtml(tab.name)}" has unsaved changes. Save before closing this tab?</p>`,
        footerHtml: `
          <button type="button" class="btn btn-ghost" data-action="keep">Cancel</button>
          <button type="button" class="btn btn-danger" data-action="discard">Discard</button>
          <button type="button" class="btn btn-primary" data-action="saveclose">Save</button>
        `,
        onMount(el, h) {
          el.querySelector('[data-action="keep"]')?.addEventListener('click', () => h.close());
          el.querySelector('[data-action="discard"]')?.addEventListener('click', () => {
            haptic('heavy');
            h.close();
            actuallyClose();
          });
          el.querySelector('[data-action="saveclose"]')?.addEventListener('click', async () => {
            const ok = await saveTab(tab, true);
            h.close();
            if (ok) {
              haptic('success');
              actuallyClose();
            }
          });
        }
      });
      return;
    }
    actuallyClose();
  }

  async function openQuickFileSwitcher() {
    const res = await call('getProjectDetails', { name: activeProject });
    if (!res.ok) {
      toast(res.error || 'Could not load file list.', 'error');
      return;
    }
    const editableFiles = (res.files || []).filter((f) => {
      if (f.isDirectory) return false;
      const ext = (f.name.split('.').pop() || '').toLowerCase();
      return !['png', 'jpg', 'jpeg', 'gif', 'webp', 'ico', 'bmp', 'zip', 'pdf'].includes(ext);
    });

    openModal({
      title: `Files — ${activeProject}`,
      variant: 'sheet',
      bodyHtml: `
        <div class="action-list" style="max-height:55vh;overflow-y:auto;">
          ${editableFiles.length === 0
            ? `<div style="padding:16px;text-align:center;color:var(--text-muted);font-size:13px;">No text files found.</div>`
            : editableFiles.map((f) => `
              <button type="button" class="action-item" data-open-path="${escapeHtml(f.path)}">
                ${fileTypeIcon(f.name, false, 16)}
                <div style="flex:1;min-width:0;text-align:left;">
                  <div style="font-size:13.5px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(f.name)}</div>
                  <div style="font-size:11px;color:var(--text-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(f.path)}</div>
                </div>
              </button>`).join('')}
        </div>
      `,
      footerHtml: `<button type="button" class="btn btn-secondary" style="flex:1" data-action="manager">${svg('folderOpen', 16)}<span>Full File Manager</span></button>`,
      onMount(el, h) {
        el.querySelectorAll('[data-open-path]').forEach((btn) => {
          btn.addEventListener('click', () => {
            haptic('light');
            const p = btn.getAttribute('data-open-path');
            h.close();
            openOrActivateFile(p);
          });
        });
        el.querySelector('[data-action="manager"]')?.addEventListener('click', () => {
          h.close();
          window.WANav.navigate('workspace', { name: activeProject });
        });
      }
    });
  }

  function formatCurrentDocument() {
    const tab = currentTab();
    if (!tab || !cmHandle) {
      toast('Open a file to format.', 'info', 1600);
      return;
    }
    const dt = window.WADevTools;
    const raw = cmHandle.getValue();
    if (tab.language === 'json') {
      const res = cmHandle.formatJson();
      if (res?.ok) toast('JSON formatted cleanly.', 'success', 1500);
      else toast(res?.error || 'Invalid JSON syntax.', 'error', 3200);
      return;
    }
    let formatted = null;
    if (tab.language === 'html' || tab.language === 'xml' || tab.language === 'svg') {
      formatted = dt?.formatHtml?.(raw);
    } else if (tab.language === 'css' || tab.language === 'scss') {
      formatted = dt?.formatCss?.(raw);
    } else if (tab.language === 'javascript' || tab.language === 'typescript') {
      formatted = dt?.formatJs?.(raw);
    } else {
      toast(`Formatting is supported for HTML, CSS, JS, JSON, XML, and SVG.`, 'info', 2200);
      return;
    }
    if (typeof formatted === 'string' && formatted !== raw) {
      replaceEditorContentUndoable(formatted);
      haptic('success');
      toast(`${tab.language.toUpperCase()} formatted.`, 'success', 1500);
    } else {
      toast('Already cleanly formatted.', 'info', 1400);
    }
  }

  function minifyCurrentJson() {
    const tab = currentTab();
    if (!tab || tab.language !== 'json' || !cmHandle) return;
    try {
      const parsed = JSON.parse(cmHandle.getValue());
      replaceEditorContentUndoable(JSON.stringify(parsed));
      haptic('success');
      toast('JSON minified.', 'success', 1500);
    } catch (e) {
      toast(e?.message || 'Invalid JSON syntax.', 'error', 3200);
    }
  }

  function replaceEditorContentUndoable(nextText) {
    if (!cmHandle) return;
    if (cmHandle.view) {
      cmHandle.view.dispatch({
        changes: { from: 0, to: cmHandle.view.state.doc.length, insert: nextText }
      });
    } else {
      cmHandle.setValue(nextText);
    }
  }

  function validateCurrentDocument() {
    const tab = currentTab();
    if (!tab || !cmHandle) {
      toast('Open a file to validate.', 'info', 1600);
      return;
    }
    const raw = cmHandle.getValue();
    const dt = window.WADevTools;
    let issues = [];
    if (tab.language === 'json') {
      try {
        JSON.parse(raw);
      } catch (e) {
        issues = [{ line: 1, message: e?.message || 'Invalid JSON syntax.' }];
      }
    } else if (tab.language === 'html' || tab.language === 'xml') {
      issues = dt?.validateHtml?.(raw) || [];
    } else if (tab.language === 'css' || tab.language === 'scss') {
      issues = dt?.validateCss?.(raw) || [];
    } else if (tab.language === 'javascript' || tab.language === 'typescript') {
      issues = dt?.validateJs?.(raw) || [];
    } else {
      toast('Syntax checks support HTML, CSS, JS, and JSON.', 'info', 2000);
      return;
    }

    openModal({
      title: issues.length ? `${issues.length} Validation Issue${issues.length === 1 ? '' : 's'}` : 'Validation Passed',
      variant: 'center',
      bodyHtml: issues.length
        ? `<div style="display:flex;flex-direction:column;gap:8px;max-height:50vh;overflow-y:auto;">
            ${issues.map((it) => `
              <button type="button" class="search-hit" data-vln="${Number(it.line) || 1}" style="text-align:left;">
                <div class="search-hit-head">
                  <span>${escapeHtml(tab.name)}</span>
                  <span class="badge warning">Ln ${Number(it.line) || 1}</span>
                </div>
                <div class="search-hit-code">${escapeHtml(it.message || String(it))}</div>
              </button>`).join('')}
          </div>`
        : `<p style="font-size:13.5px;color:var(--text-secondary);line-height:1.55;">No structural issues detected in <strong>${escapeHtml(tab.name)}</strong>.</p>`,
      footerHtml: `<button type="button" class="btn btn-primary" data-close="1">Close</button>`,
      onMount(el, h) {
        el.querySelector('[data-close]')?.addEventListener('click', () => h.close());
        el.querySelectorAll('[data-vln]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const ln = Number(btn.getAttribute('data-vln')) || 1;
            h.close();
            jumpToLine(ln);
          });
        });
      }
    });
  }

  function insertTextFromTool(snippet) {
    if (!snippet) return;
    if (!cmHandle) {
      toast('Open a file to insert code.', 'info', 1600);
      return;
    }
    cmHandle.insertText(snippet);
    haptic('success');
    toast('Inserted into editor.', 'success', 1300);
  }

  function openToolsSheet() {
    const tab = currentTab();
    const items = [
      { label: 'Format Document', icon: 'code', onClick: () => formatCurrentDocument() },
      { label: 'Validate Syntax', icon: 'checkSquare', onClick: () => validateCurrentDocument() }
    ];
    if (tab && tab.language === 'json') {
      items.push({ label: 'Minify JSON', icon: 'braces', onClick: () => minifyCurrentJson() });
    }
    items.push(
      { label: 'Color & Gradient Helper', icon: 'palette', onClick: () => window.WADevTools?.openColorGradientTool?.(insertTextFromTool) },
      { label: 'Snippets Library', icon: 'braces', onClick: () => window.WADevTools?.openSnippetsLibrary?.(insertTextFromTool) },
      { label: 'Global Project Search', icon: 'search', onClick: () => window.WADevTools?.openGlobalSearchModal?.(activeProject) },
      { label: 'Open Preview Console', icon: 'terminal', onClick: () => openPreviewScreen(true) },
      { label: 'Export Project ZIP', icon: 'download', onClick: () => window.WATools?.openExportZipModal?.(activeProject) },
      { label: 'Command Palette', icon: 'command', onClick: () => window.WAPalette?.openCommandPalette?.() }
    );
    actionSheet({ title: 'Developer Tools', items });
  }

  async function openPreviewScreen(openConsole = false) {
    const tab = currentTab();
    if (tab && tab.dirty) {
      await saveTab(tab, true);
    }
    const entryFile = tab && tab.language === 'html' ? tab.path : 'index.html';
    window.WANav.navigate('preview', {
      projectName: activeProject,
      entryFile,
      openConsole: Boolean(openConsole)
    });
  }

  function openMoreMenu() {
    const tab = currentTab();
    const s = window.WAApp.state.settings;
    const items = [
      { label: 'Save Current File', icon: 'save', onClick: () => saveTab(tab, false) },
      { label: 'Save All Open Files', icon: 'checkSquare', onClick: () => saveAllTabs() },
      { label: 'Find & Replace', icon: 'search', onClick: () => cmHandle?.openSearch() },
      { label: 'Global Search', icon: 'search', onClick: () => window.WADevTools?.openGlobalSearchModal?.(activeProject) },
      { label: 'Format Document', icon: 'code', onClick: () => formatCurrentDocument() },
      { label: 'Validate Syntax', icon: 'checkSquare', onClick: () => validateCurrentDocument() }
    ];
    if (tab && tab.language === 'json') {
      items.push({ label: 'Minify JSON', icon: 'braces', onClick: () => minifyCurrentJson() });
    }
    items.push(
      { label: 'Color & Gradient Helper', icon: 'palette', onClick: () => window.WADevTools?.openColorGradientTool?.(insertTextFromTool) },
      { label: 'Snippets Library', icon: 'braces', onClick: () => window.WADevTools?.openSnippetsLibrary?.(insertTextFromTool) },
      { label: 'Command Palette', icon: 'command', onClick: () => window.WAPalette?.openCommandPalette?.() },
      { label: 'Select All', icon: 'checkSquare', onClick: () => cmHandle?.selectAll() },
      { label: 'Copy Selection', icon: 'copy', onClick: () => cmHandle?.copySelection() },
      { label: 'Cut Selection', icon: 'scissors', onClick: () => cmHandle?.cutSelection() },
      { label: 'Paste Clipboard', icon: 'clipboard', onClick: () => cmHandle?.pasteClipboard() },
      {
        label: s.editorWordWrap !== false ? 'Word Wrap: On (Turn Off)' : 'Word Wrap: Off (Turn On)',
        icon: 'wrap',
        onClick: async () => {
          await window.WAApp.updateSettings({ editorWordWrap: s.editorWordWrap === false });
          applyLiveSettings();
        }
      },
      {
        label: s.editorLineNumbers !== false ? 'Line Numbers: On (Hide)' : 'Line Numbers: Off (Show)',
        icon: 'list',
        onClick: async () => {
          await window.WAApp.updateSettings({ editorLineNumbers: s.editorLineNumbers === false });
          applyLiveSettings();
        }
      },
      {
        label: 'Editor Settings',
        icon: 'sliders',
        onClick: () => window.WANav.navigate('settings')
      }
    );
    actionSheet({ title: tab ? tab.name : 'Editor Options', items });
  }

  function showDiagnosticsDialog() {
    openModal({
      title: lastDiag.count > 0 ? `${lastDiag.count} Issue(s) Found` : 'No Syntax Issues',
      variant: 'center',
      bodyHtml: lastDiag.count > 0
        ? `<p style="font-size:13.5px;color:var(--text-secondary);line-height:1.55;">${escapeHtml(lastDiag.message || 'Check highlighted lines inside the editor.')}</p>`
        : `<p style="font-size:13.5px;color:var(--text-secondary);line-height:1.55;">Offline syntax &amp; bracket checks passed for this file. (Full language server diagnostics are not bundled offline.)</p>`,
      footerHtml: `<button type="button" class="btn btn-primary" data-close="1">Close</button>`,
      onMount: (el, h) => el.querySelector('[data-close]')?.addEventListener('click', () => h.close())
    });
  }

  function handleToolbarCommand(cmd, value) {
    if (!cmHandle) return;
    haptic('light');
    switch (cmd) {
      case 'char':
        if (window.WAApp.state.settings.editorAutoCloseBrackets !== false) {
          if (value === '(') return cmHandle.insertPair('(', ')');
          if (value === '{') return cmHandle.insertPair('{', '}');
          if (value === '[') return cmHandle.insertPair('[', ']');
          if (value === '"') return cmHandle.insertPair('"', '"');
          if (value === "'") return cmHandle.insertPair("'", "'");
        }
        cmHandle.insertText(value);
        break;
      case 'tab':
        cmHandle.insertText(window.WAApp.state.settings.editorTabSize === 4 ? '    ' : '  ');
        break;
      case 'left': cmHandle.moveLeft(); break;
      case 'right': cmHandle.moveRight(); break;
      case 'up': cmHandle.moveUp(); break;
      case 'down': cmHandle.moveDown(); break;
      case 'undo': cmHandle.undo(); break;
      case 'redo': cmHandle.redo(); break;
      case 'indent': cmHandle.indent(); break;
      case 'outdent': cmHandle.outdent(); break;
      case 'search': cmHandle.openSearch(); break;
      case 'save': saveTab(currentTab(), false); break;
    }
  }

  function bindCodingToolbar(container) {
    const bar = container.querySelector('#edCodingToolbar');
    if (!bar) return;
    bar.querySelectorAll('.tb-key').forEach((btn) => {
      // pointerdown + preventDefault keeps Gboard / CodeMirror focused!
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        const cmd = btn.getAttribute('data-cmd');
        const val = btn.getAttribute('data-val') || '';
        handleToolbarCommand(cmd, val);
      });
    });
  }

  function applyLiveSettings() {
    if (!cmHandle) return;
    const tab = currentTab();
    cmHandle.applyOptions(resolveEditorOptions(tab?.language || 'text'));
    updateHeaderIndicators();
  }

  function notifyItemRenamed(projectName, oldPath, newPath) {
    const sess = sessions.get(projectName);
    if (!sess) return;
    const tab = sess.tabs.find((t) => t.path === oldPath);
    if (tab) {
      tab.path = newPath;
      tab.name = newPath.split('/').pop();
      tab.language = window.WACM?.detectLanguage ? window.WACM.detectLanguage(tab.name) : tab.language;
    }
    if (sess.activePath === oldPath) sess.activePath = newPath;
  }

  function notifyItemsDeleted(projectName, paths) {
    const sess = sessions.get(projectName);
    if (!sess) return;
    sess.tabs = sess.tabs.filter((t) => !paths.some((p) => t.path === p || t.path.startsWith(p + '/')));
    if (!sess.tabs.some((t) => t.path === sess.activePath)) {
      sess.activePath = sess.tabs[0]?.path || '';
    }
  }

  async function renderEditorScreen(container, params) {
    rootContainer = container;
    activeProject = params?.projectName || '';
    const openPath = params?.path || '';

    const keyButtonsHtml = SHORTCUT_KEYS.map((ch) =>
      `<button type="button" class="tb-key" data-cmd="char" data-val="${escapeHtml(ch)}" aria-label="Insert ${escapeHtml(ch)}">${escapeHtml(ch)}</button>`
    ).join('');

    container.innerHTML = `
      <div class="editor-shell">
        <header class="editor-topbar">
          <button type="button" class="icon-btn ghost" id="edBackBtn" aria-label="Back">${svg('chevronLeft', 21)}</button>
          <div class="editor-topbar-title">
            <div class="editor-topbar-file">
              <span id="edFileTitle">Loading...</span>
              <span id="edSavePill" class="editor-save-pill saved">Saved</span>
            </div>
            <div class="editor-topbar-sub">${escapeHtml(activeProject)}</div>
          </div>
          <button type="button" class="icon-btn ghost" id="edSaveBtn" aria-label="Save file">${svg('save', 19)}</button>
          <button type="button" class="icon-btn ghost" id="edMoreBtn" aria-label="Editor options">${svg('more', 19)}</button>
        </header>

        <div id="edTabBar" class="editor-tabbar" role="tablist" aria-label="Open files"></div>

        <div class="editor-path-bar">
          <span id="edPathText" class="editor-path-text">${escapeHtml(activeProject)}</span>
          <span id="edLangBadge" class="editor-lang-badge">TXT</span>
        </div>

        <div id="edTruncBanner" class="editor-trunc-banner" style="display:none;">
          ${svg('warning', 14)}
          <span>Large file truncated at 2 MB for mobile performance.</span>
        </div>

        <div id="edCmHost" class="editor-cm-host"></div>

        <div class="editor-status-bar">
          <div class="editor-status-group">
            <span id="edCursorPos">Ln 1, Col 1</span>
            <span id="edEncodingText">UTF-8</span>
          </div>
          <button type="button" id="edDiagBtn" class="editor-diag-btn" aria-label="Check syntax status">
            ${svg('check', 13)}<span>OK</span>
          </button>
        </div>

        <div id="edCodingToolbar" class="editor-coding-toolbar" role="toolbar" aria-label="Coding shortcuts">
          <button type="button" class="tb-key action save-accent" data-cmd="save" aria-label="Save">${svg('save', 15)}</button>
          <button type="button" class="tb-key action" data-cmd="undo" aria-label="Undo">${svg('undo', 15)}</button>
          <button type="button" class="tb-key action" data-cmd="redo" aria-label="Redo">${svg('redo', 15)}</button>
          <button type="button" class="tb-key action" data-cmd="tab" aria-label="Tab">Tab</button>
          <span class="tb-sep"></span>
          ${keyButtonsHtml}
          <span class="tb-sep"></span>
          <button type="button" class="tb-key action" data-cmd="left" aria-label="Cursor left">${svg('arrowLeft', 15)}</button>
          <button type="button" class="tb-key action" data-cmd="right" aria-label="Cursor right">${svg('arrowRight', 15)}</button>
          <button type="button" class="tb-key action" data-cmd="up" aria-label="Cursor up">${svg('arrowUp', 15)}</button>
          <button type="button" class="tb-key action" data-cmd="down" aria-label="Cursor down">${svg('arrowDown', 15)}</button>
          <button type="button" class="tb-key action" data-cmd="indent" aria-label="Indent">${svg('indent', 15)}</button>
          <button type="button" class="tb-key action" data-cmd="outdent" aria-label="Outdent">${svg('outdent', 15)}</button>
          <button type="button" class="tb-key action" data-cmd="search" aria-label="Search">${svg('search', 15)}</button>
        </div>

        <div class="editor-bottom-actions">
          <button type="button" class="editor-bottom-btn" id="edBtnFiles" aria-label="Project files">
            ${svg('folder', 18)}<span>Files</span>
          </button>
          <button type="button" class="editor-bottom-btn" id="edBtnSearch" aria-label="Find and replace">
            ${svg('search', 18)}<span>Search</span>
          </button>
          <button type="button" class="editor-bottom-btn" id="edBtnPreview" aria-label="Open live preview">
            ${svg('eye', 18)}<span>Preview</span>
          </button>
          <button type="button" class="editor-bottom-btn" id="edBtnTools" aria-label="Open developer tools">
            ${svg('layers', 18)}<span>Tools</span>
          </button>
        </div>
      </div>
    `;

    bindCodingToolbar(container);

    container.querySelector('#edBackBtn')?.addEventListener('click', async () => {
      const tab = currentTab();
      if (tab && tab.dirty && window.WAApp.state.settings.editorAutosave) {
        await saveTab(tab, true);
      }
      window.WANav.back();
    });
    container.querySelector('#edSaveBtn')?.addEventListener('click', () => saveTab(currentTab(), false));
    container.querySelector('#edMoreBtn')?.addEventListener('click', () => { haptic('light'); openMoreMenu(); });
    container.querySelector('#edDiagBtn')?.addEventListener('click', () => { haptic('light'); showDiagnosticsDialog(); });
    container.querySelector('#edBtnFiles')?.addEventListener('click', () => { haptic('light'); openQuickFileSwitcher(); });
    container.querySelector('#edBtnSearch')?.addEventListener('click', () => { haptic('light'); cmHandle?.openSearch(); });
    container.querySelector('#edBtnPreview')?.addEventListener('click', () => { haptic('light'); openPreviewScreen(false); });
    container.querySelector('#edBtnTools')?.addEventListener('click', () => { haptic('light'); openToolsSheet(); });

    await openOrActivateFile(openPath, params?.jumpLine);

    return function cleanup() {
      const tab = currentTab();
      if (tab && cmHandle) {
        tab.content = cmHandle.getValue();
        if (tab.dirty && window.WAApp.state.settings.editorAutosave) {
          saveTab(tab, true);
        }
      }
      destroyCodeMirror();
      rootContainer = null;
    };
  }

  window.WAEditor = {
    renderEditorScreen,
    applyLiveSettings,
    notifyItemRenamed,
    notifyItemsDeleted,
    formatCurrentDocument,
    saveAllTabs,
    getActiveProject: () => activeProject
  };
})();
