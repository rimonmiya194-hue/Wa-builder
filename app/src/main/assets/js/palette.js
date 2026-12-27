(function () {
  const { svg } = window.WAIcons;
  const { escapeHtml, openModal, toast } = window.WAUI;
  const { haptic } = window.WAStorage;

  function buildActions() {
    const activeProj = window.WAEditor?.getActiveProject?.() || window.WAPreview?.getActiveProject?.() || window.WAApp.state.projects?.[0]?.name || '';
    const isDark = Boolean(window.WAApp.state.settings.effectiveDark);
    return [
      { id: 'new_proj', label: 'Create New Project', sub: 'Template', icon: 'plus', run: () => window.WAProjects.openCreateProjectModal() },
      { id: 'open_prev', label: 'Open Live Preview', sub: activeProj || 'Preview', icon: 'eye', run: () => activeProj ? window.WANav.navigate('preview', { projectName: activeProj, entryFile: 'index.html' }) : toast('Create a project first.', 'info') },
      { id: 'refresh_prev', label: 'Refresh Live Preview', sub: 'Server', icon: 'refresh', run: () => window.WAStorage.call('previewReload').then(() => toast('Preview refreshed', 'info', 1300)) },
      { id: 'open_console', label: 'Open Preview Console', sub: 'Debug', icon: 'terminal', run: () => activeProj ? window.WANav.navigate('preview', { projectName: activeProj, openConsole: true }) : toast('Create a project first.', 'info') },
      { id: 'search_proj', label: 'Search in Project', sub: 'Global', icon: 'search', run: () => window.WADevTools.openGlobalSearchModal(activeProj) },
      { id: 'fmt_doc', label: 'Format Current Document', sub: 'Editor', icon: 'code', run: () => window.WAEditor?.formatCurrentDocument?.() },
      { id: 'save_all', label: 'Save All Open Files', sub: 'Editor', icon: 'save', run: () => window.WAEditor?.saveAllTabs?.() },
      { id: 'color_tool', label: 'Color Picker & Gradient Helper', sub: 'CSS', icon: 'palette', run: () => window.WADevTools.openColorGradientTool(null) },
      { id: 'snippets', label: 'Snippet & Boilerplate Library', sub: 'Code', icon: 'braces', run: () => window.WADevTools.openSnippetsLibrary(null) },
      { id: 'import_zip', label: 'Import ZIP Archive', sub: 'SAF', icon: 'upload', run: () => window.WAProjects.openImportSheet() },
      { id: 'export_zip', label: 'Export Project as ZIP', sub: activeProj || 'ZIP', icon: 'download', run: () => window.WATools.openExportZipModal(activeProj) },
      { id: 'backups', label: 'Backup & Restore', sub: '_Backups', icon: 'history', run: () => window.WANav.navigate('backups') },
      { id: 'publish', label: 'Publishing & Static Audit', sub: 'Deploy', icon: 'cloudUpload', run: () => window.WANav.navigate('publishing', { projectName: activeProj }) },
      { id: 'tools', label: 'Open IDE Tools', sub: 'Screen', icon: 'layers', run: () => window.WANav.navigate('tools') },
      { id: 'theme', label: `Switch Theme to ${isDark ? 'Light' : 'Dark'}`, sub: 'Theme', icon: isDark ? 'sun' : 'moon', run: () => window.WAApp.updateSettings({ theme: isDark ? 'light' : 'dark' }).then(() => { window.WAEditor?.applyLiveSettings?.(); window.WANav.rerender(); }) },
      { id: 'help', label: 'Help Center & Docs', sub: 'Guide', icon: 'book', run: () => window.WANav.navigate('help') },
      { id: 'dev', label: 'Developer Profile — NIHAD AHMED', sub: 'Owner', icon: 'user', run: () => window.WANav.navigate('developer') },
      { id: 'settings', label: 'Open Settings', sub: 'Prefs', icon: 'settings', run: () => window.WANav.navigate('settings') }
    ];
  }

  function openCommandPalette() {
    const actions = buildActions();
    openModal({
      title: 'Command Palette',
      variant: 'sheet',
      bodyHtml: `
        <div class="search-box" style="margin-bottom:10px;">
          <span class="search-box-icon">${svg('command', 17)}</span>
          <input id="cpInput" class="search-input" type="search" placeholder="Type a command or tool..." autocomplete="off" />
        </div>
        <div id="cpList" style="max-height:52vh;overflow-y:auto;"></div>
      `,
      onMount(el, h) {
        const input = el.querySelector('#cpInput');
        const listEl = el.querySelector('#cpList');
        const render = (q) => {
          const term = (q || '').trim().toLowerCase();
          const filtered = term ? actions.filter((a) => a.label.toLowerCase().includes(term) || a.sub.toLowerCase().includes(term)) : actions;
          if (!filtered.length) {
            listEl.innerHTML = `<div style="padding:18px;text-align:center;color:var(--text-muted);font-size:13px;">No matching commands.</div>`;
            return;
          }
          listEl.innerHTML = filtered.map((a) => `
            <button type="button" class="cmd-item" data-cid="${a.id}">
              ${svg(a.icon, 18)}
              <span>${escapeHtml(a.label)}</span>
              <span class="cmd-item-sub">${escapeHtml(a.sub)}</span>
            </button>`).join('');
          listEl.querySelectorAll('.cmd-item').forEach((btn) => {
            btn.addEventListener('click', () => {
              haptic('light');
              const found = actions.find((x) => x.id === btn.getAttribute('data-cid'));
              h.close();
              if (found) found.run();
            });
          });
        };
        render('');
        input?.addEventListener('input', () => render(input.value));
        setTimeout(() => input?.focus(), 100);
      }
    });
  }

  function openOnboardingModal(force = false) {
    if (!force && window.WAApp.state.settings.onboardingCompleted) return;
    openModal({
      title: 'Welcome to WA Builder Studio',
      variant: 'sheet',
      bodyHtml: `
        <p style="font-size:13.5px;color:var(--text-secondary);line-height:1.5;margin-bottom:10px;">
          Build real offline websites on Android with <strong>CodeMirror 6</strong>, persistent <strong>SAF storage</strong>, and a built-in <strong>localhost live preview</strong>.
        </p>
        <div class="onboard-step"><span class="onboard-num">1</span><div><strong>Create or Import a Project</strong><div style="font-size:12px;color:var(--text-muted);">Start from a template or import a ZIP archive safely into <em>WA Builder Project</em>.</div></div></div>
        <div class="onboard-step"><span class="onboard-num">2</span><div><strong>Manage Files &amp; Folders</strong><div style="font-size:12px;color:var(--text-muted);">Create, rename, copy, move, and organize real files inside your project folder.</div></div></div>
        <div class="onboard-step"><span class="onboard-num">3</span><div><strong>Code Comfortably on Mobile</strong><div style="font-size:12px;color:var(--text-muted);">Use multi-tabs, syntax-aware autocomplete, formatters, snippets, and the coding toolbar.</div></div></div>
        <div class="onboard-step"><span class="onboard-num">4</span><div><strong>Preview, Debug &amp; Export</strong><div style="font-size:12px;color:var(--text-muted);">Test responsive viewports on 127.0.0.1, inspect console errors, back up, and export ZIPs for free hosting.</div></div></div>
      `,
      footerHtml: `<button type="button" class="btn btn-primary" style="flex:1" data-done="1">Start Building</button>`,
      onMount(el, h) {
        el.querySelector('[data-done]')?.addEventListener('click', () => {
          window.WAApp.updateSettings({ onboardingCompleted: true });
          h.close();
        });
      }
    });
  }

  function renderHelpScreen(container) {
    const topics = [
      { q: 'How do I create a website project?', a: 'Tap Create Project on Home or Projects, enter a valid folder name, pick an icon and starter template (HTML Starter, Blank, etc.), and tap Create. Real files are saved inside WA Builder Project/<name>/.' },
      { q: 'Editing HTML, CSS, JavaScript, JSON & PHP', a: 'Tap any text file inside a project to open CodeMirror 6 with line numbers, bracket matching, code folding, syntax highlighting, find & replace, and multi-tab editing. Use the toolbar above your keyboard for symbols, indentation, undo/redo, and save.' },
      { q: 'How do Live Preview & Console work?', a: 'Open Preview from the editor or Tools. The app starts a secure HTTP server bound strictly to 127.0.0.1 (your phone only). Relative CSS, JS, JSON, image, and font paths load naturally inside an isolated WebView with zero bridge access. Console logs, warnings, JS errors, and HTTP 404s appear in the collapsible Console drawer—tap any file:line pill to jump straight to that line.' },
      { q: 'Does PHP execution work offline?', a: 'No. An offline PHP runtime binary is not bundled inside this Android APK. You can still create, edit, format, and syntax-highlight .php files offline, and publish them to a PHP-capable web host.' },
      { q: 'Importing & Exporting ZIP Archives', a: 'Import extracts ZIP archives safely via Android SAF while blocking path traversal and oversized archives (with Cancel support). Export creates a clean standard ZIP archive (excluding internal project.json) that you can save anywhere or share via Android Share Sheet.' },
      { q: 'Backup & Restore', a: 'From Tools → Backup & Restore you can back up one or all projects into persistent ZIP archives inside WA Builder Project/_Backups/, each verified with a SHA-256 checksum prefix. Restoring creates a new unique folder and never deletes your existing projects.' },
      { q: 'Publishing a Website Online', a: 'Tools → Publishing runs real static checks (index.html, broken relative links, root-absolute paths, PHP files) and gives beginner guides for GitHub Pages, Netlify, and Vercel. This app never requires paid APIs or stores hosting tokens.' },
      { q: 'Storage Permissions & Data Safety', a: 'Projects live in the folder you explicitly chose via Android Storage Access Framework (WA Builder Project), NOT inside temporary cache. On Android, files saved inside your user-selected external folder typically remain even if you uninstall the app, whereas app settings/preferences are cleared. If Android revokes access, simply re-select the folder in Settings.' }
    ];

    container.innerHTML = `
      <header class="top-bar">
        <button class="icon-btn" id="helpBackBtn" type="button" aria-label="Back">${svg('chevronLeft', 21)}</button>
        <div class="top-bar-title" style="flex:1">Help Center</div>
        <button class="btn btn-secondary btn-sm" id="helpTourBtn">Quick Tour</button>
      </header>
      <div class="info-box" style="margin-bottom:14px;">
        <span class="info-box-icon">${svg('info', 18)}</span>
        <span>WA Builder Studio works offline for editing, file management, local static preview, backups, and ZIP export. Only opening external hosting sites or NIHAD AHMED's website uses the internet.</span>
      </div>
      ${topics.map((t, i) => `
        <details class="help-item" ${i === 0 ? 'open' : ''}>
          <summary>${escapeHtml(t.q)} ${svg('chevronDown', 16)}</summary>
          <div class="help-item-body">${escapeHtml(t.a)}</div>
        </details>`).join('')}
      <p style="text-align:center;font-size:12px;color:var(--text-subtle);margin-top:16px;">
        Created &amp; Developed by NIHAD AHMED
      </p>
    `;

    container.querySelector('#helpBackBtn')?.addEventListener('click', () => window.WANav.back());
    container.querySelector('#helpTourBtn')?.addEventListener('click', () => openOnboardingModal(true));
  }

  // Hardware keyboard shortcut Ctrl+K / Cmd+K for Command Palette
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openCommandPalette();
    }
  });

  window.WAPalette = {
    openCommandPalette,
    openOnboardingModal,
    renderHelpScreen
  };
})();
