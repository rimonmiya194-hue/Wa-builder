(function () {
  const { svg, brandLogo, emptyProjectsIllustration } = window.WAIcons;
  const { escapeHtml, toast, openModal, progressDialog } = window.WAUI;
  const { call, on, haptic } = window.WAStorage;
  const t = (k) => window.WAI18n.t(k);

  const state = {
    appInfo: { appName: 'WA Builder Studio', version: '1.0.0', developer: 'NIHAD AHMED', systemReducedMotion: false },
    settings: {
      theme: 'light',
      effectiveDark: false,
      language: 'en',
      hapticsEnabled: true,
      animationsEnabled: true,
      defaultTemplate: 'html_starter',
      listLayout: 'comfortable',
      editorFontSize: 14,
      editorFontFamily: 'system',
      editorLineHeight: 1.55,
      editorLineNumbers: true,
      editorWordWrap: true,
      editorAutoCloseBrackets: true,
      editorAutoCloseTags: true,
      editorAutoIndent: true,
      editorSyntaxHighlighting: true,
      editorTheme: 'auto',
      editorTabSize: 2,
      editorEncoding: 'UTF-8',
      editorAutosave: true,
      debugConsoleMode: 'eruda',
      storagePromptDismissed: false,
      previewAutoRefresh: true,
      previewPreferredPort: 0,
      onboardingCompleted: false
    },
    storage: {
      configured: false,
      hasAccess: false,
      rootFolderName: 'WA Builder Project',
      displayPath: 'Internal Storage/WA Builder Project/',
      volumeType: 'unconfigured'
    },
    templates: [],
    projects: []
  };

  let activeImportProgress = null;
  let activeExportProgress = null;

  function closeExportProgress() {
    if (activeExportProgress) {
      activeExportProgress.close();
      activeExportProgress = null;
    }
  }

  function applyVisualPreferences() {
    document.documentElement.setAttribute('data-theme', state.settings.effectiveDark ? 'dark' : 'light');
    const reduce = !state.settings.animationsEnabled || state.appInfo.systemReducedMotion;
    document.documentElement.classList.toggle('reduce-motion', Boolean(reduce));
    window.WAI18n.setLanguage(state.settings.language);
  }

  async function updateSettings(patch) {
    Object.assign(state.settings, patch);
    if (patch.theme === 'dark') state.settings.effectiveDark = true;
    else if (patch.theme === 'light') state.settings.effectiveDark = false;
    else if (patch.theme === 'system' && window.matchMedia) {
      state.settings.effectiveDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    applyVisualPreferences();

    const res = await call('updateSettings', patch);
    if (res.ok && res.settings) {
      state.settings = res.settings;
      applyVisualPreferences();
    }
  }

  async function refreshStorage() {
    const res = await call('getStorageStatus');
    if (res.ok && res.storage) {
      state.storage = res.storage;
    }
  }

  async function refreshProjects() {
    const res = await call('listProjects');
    if (res.ok && Array.isArray(res.projects)) {
      state.projects = res.projects;
      if (typeof res.storageReady === 'boolean') {
        state.storage.hasAccess = res.storageReady;
      }
    } else if (res.error && state.storage.configured) {
      state.projects = [];
    }
  }

  function ensureStorageReadyOrPrompt() {
    if (!window.WAStorage.hasNativeBridge()) {
      toast('Storage actions require running inside the Android app.', 'error');
      return false;
    }
    if (!state.storage.hasAccess) {
      openStorageSetupModal();
      return false;
    }
    return true;
  }

  function openStorageSetupModal(isFirstLaunch = false) {
    openModal({
      title: t('storage_setup_title'),
      variant: 'center',
      bodyHtml: `
        <div style="display:flex;flex-direction:column;align-items:center;text-align:center;margin-bottom:14px;">
          <div class="page-icon-badge" style="width:56px;height:56px;border-radius:18px;margin-bottom:12px;">
            ${svg('folderOpen', 28)}
          </div>
          <p style="font-size:13.5px;color:var(--text-secondary);line-height:1.55;">
            ${escapeHtml(t('storage_setup_desc'))}
          </p>
        </div>
        <div class="info-box">
          <span class="info-box-icon">${svg('shield', 18)}</span>
          <span>Recommended: choose Internal Storage or your SD Card root. WA Builder Studio automatically creates and remembers the <strong>WA Builder Project</strong> folder.</span>
        </div>
      `,
      footerHtml: `
        ${isFirstLaunch ? `<button type="button" class="btn btn-ghost" data-action="later">Later</button>` : `<button type="button" class="btn btn-secondary" data-action="later">Cancel</button>`}
        <button type="button" class="btn btn-primary" data-action="select">${svg('folderOpen', 18)}<span>${escapeHtml(t('select_folder'))}</span></button>
      `,
      onMount(el, h) {
        el.querySelector('[data-action="later"]')?.addEventListener('click', () => {
          updateSettings({ storagePromptDismissed: true });
          h.close();
        });
        el.querySelector('[data-action="select"]')?.addEventListener('click', () => {
          haptic('light');
          h.close();
          call('pickStorageDirectory');
        });
      }
    });
  }

  function renderHomeScreen(container) {
    const recent = state.projects
      .slice()
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
      .slice(0, 4);
    const total = state.projects.length;
    const needsStorage = !state.storage.hasAccess;

    container.innerHTML = `
      <header class="top-bar">
        <div class="top-bar-brand">
          <div class="top-bar-mark">${brandLogo(34)}</div>
          <span class="top-bar-title">WA Builder <span style="color:var(--primary)">Studio</span></span>
        </div>
        <div class="top-bar-actions">
          <button class="icon-btn ghost" id="homePaletteBtn" type="button" aria-label="Command palette">${svg('command', 19)}</button>
          <button class="icon-btn ghost" id="homeAboutBtn" type="button" aria-label="About">${svg('info', 20)}</button>
          <button class="icon-btn ghost" id="homeSettingsBtn" type="button" aria-label="Settings">${svg('settings', 20)}</button>
        </div>
      </header>

      ${needsStorage ? `
        <div class="storage-banner">
          <div class="storage-banner-icon">${svg('storage', 19)}</div>
          <div class="storage-banner-body">
            <div class="storage-banner-title">Storage Folder Required</div>
            <div class="storage-banner-text">Select your <strong>WA Builder Project</strong> folder to save real files.</div>
          </div>
          <button class="btn btn-primary btn-sm" id="bannerSelectStorage" type="button">Select</button>
        </div>` : ''}

      <section class="hero-card">
        <div class="hero-identity">
          <div class="hero-logo">${brandLogo(64)}</div>
          <h1 class="hero-title">WA Builder <span>Studio</span></h1>
          <p class="hero-desc">Build, organize, and manage real offline web projects directly on your phone.</p>
        </div>
        <div class="hero-actions">
          <button type="button" class="btn btn-primary" id="homeCreateBtn">
            ${svg('plus', 19)}
            <span>${escapeHtml(t('create_project'))}</span>
          </button>
          <button type="button" class="btn btn-secondary" id="homeImportBtn" aria-label="Import project">
            ${svg('upload', 18)}
            <span>${escapeHtml(t('import_project'))}</span>
          </button>
        </div>
        <div class="hero-stats">
          <span class="stat-pill">
            <span class="stat-dot ${state.storage.hasAccess ? 'ok' : 'warn'}"></span>
            <span>${state.storage.hasAccess ? 'Storage Ready' : 'Folder Needed'}</span>
          </span>
          <span class="stat-pill">
            ${svg('folder', 15)}
            <span>${total} ${total === 1 ? 'Project' : 'Projects'}</span>
          </span>
        </div>
      </section>

      <div class="quick-grid">
        <button type="button" class="quick-card" id="quickProjectsBtn">
          <div class="quick-card-icon">${svg('projects', 19)}</div>
          <div>
            <div class="quick-card-title">${escapeHtml(t('all_projects'))}</div>
            <div class="quick-card-sub">Search &amp; manage</div>
          </div>
        </button>
        <button type="button" class="quick-card" id="quickPreviewBtn">
          <div class="quick-card-icon">${svg('eye', 19)}</div>
          <div>
            <div class="quick-card-title">Live Preview</div>
            <div class="quick-card-sub">Localhost server</div>
          </div>
        </button>
        <button type="button" class="quick-card" id="quickToolsBtn">
          <div class="quick-card-icon">${svg('layers', 19)}</div>
          <div>
            <div class="quick-card-title">IDE Tools</div>
            <div class="quick-card-sub">Backup &amp; publish</div>
          </div>
        </button>
        <button type="button" class="quick-card" id="quickHelpBtn">
          <div class="quick-card-icon">${svg('book', 19)}</div>
          <div>
            <div class="quick-card-title">Help Center</div>
            <div class="quick-card-sub">Guides &amp; tour</div>
          </div>
        </button>
      </div>

      <div class="section-header">
        <span class="section-title">${escapeHtml(t('recent_projects'))}</span>
        ${total > 0 ? `<button type="button" class="section-link" id="homeViewAllBtn">${escapeHtml(t('view_all'))} ${svg('arrowRight', 15)}</button>` : ''}
      </div>

      ${recent.length > 0
        ? `<div class="project-list">${recent.map((p, i) => window.WAProjects.renderProjectCard(p, i)).join('')}</div>`
        : `<div class="empty-state">
            <div class="empty-art">${emptyProjectsIllustration()}</div>
            <h2 class="empty-title">${escapeHtml(t('empty_title'))}</h2>
            <p class="empty-desc">${escapeHtml(t('empty_desc'))}</p>
            <button type="button" class="btn btn-primary" id="homeEmptyCreateBtn">
              ${svg('plus', 18)}
              <span>${escapeHtml(t('create_first'))}</span>
            </button>
          </div>`}
    `;

    window.WAProjects.bindProjectCardEvents(container);

    container.querySelector('#homePaletteBtn')?.addEventListener('click', () => { haptic('light'); window.WAPalette?.openCommandPalette?.(); });
    container.querySelector('#homeAboutBtn')?.addEventListener('click', () => { haptic('light'); window.WANav.navigate('about'); });
    container.querySelector('#homeSettingsBtn')?.addEventListener('click', () => { haptic('light'); window.WANav.navigate('settings'); });
    container.querySelector('#bannerSelectStorage')?.addEventListener('click', () => { haptic('light'); openStorageSetupModal(); });
    container.querySelector('#homeCreateBtn')?.addEventListener('click', () => { haptic('light'); window.WAProjects.openCreateProjectModal(); });
    container.querySelector('#homeEmptyCreateBtn')?.addEventListener('click', () => { haptic('light'); window.WAProjects.openCreateProjectModal(); });
    container.querySelector('#homeImportBtn')?.addEventListener('click', () => { haptic('light'); window.WAProjects.openImportSheet(); });
    container.querySelector('#quickProjectsBtn')?.addEventListener('click', () => { haptic('light'); window.WANav.navigate('projects'); });
    container.querySelector('#quickPreviewBtn')?.addEventListener('click', () => {
      haptic('light');
      const target = recent[0]?.name || state.projects[0]?.name || '';
      if (!target) {
        toast('Create or import a project first to preview it.', 'info', 2200);
        return;
      }
      window.WANav.navigate('preview', { projectName: target, entryFile: 'index.html' });
    });
    container.querySelector('#quickToolsBtn')?.addEventListener('click', () => { haptic('light'); window.WANav.navigate('tools'); });
    container.querySelector('#quickHelpBtn')?.addEventListener('click', () => { haptic('light'); window.WANav.navigate('help'); });
    container.querySelector('#homeViewAllBtn')?.addEventListener('click', () => { haptic('light'); window.WANav.navigate('projects'); });
  }

  function hydrateShellIcons() {
    const splashLogo = document.getElementById('splashLogo');
    if (splashLogo) splashLogo.innerHTML = brandLogo(88);
    document.querySelectorAll('.nav-item .nav-icon').forEach((el) => {
      const name = el.getAttribute('data-icon');
      el.innerHTML = svg(name, 22, 1.9);
    });
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        haptic('light');
        window.WANav.navigate(btn.getAttribute('data-route'));
      });
    });
  }

  function bindNativeEvents() {
    on('storageSelected', async (res) => {
      if (res.cancelled) return;
      if (!res.ok) {
        toast(res.error || 'Could not configure storage directory.', 'error', 3600);
        return;
      }
      state.storage = res;
      haptic('success');
      toast('Storage folder connected!', 'success');
      await refreshProjects();
      window.WANav.rerender();
    });

    on('importProgress', (ev) => {
      if (!activeImportProgress) {
        const title = ev.type === 'zip' ? 'Importing ZIP Archive' : 'Importing Folder';
        const onCancel = ev.type === 'zip'
          ? () => {
              call('cancelImport');
              toast('Cancelling import...', 'info', 1600);
            }
          : null;
        activeImportProgress = progressDialog(title, ev.message || 'Starting...', onCancel);
      }
      activeImportProgress.update(ev.percent || 5, ev.message || 'Working...');
    });

    on('importCancelled', () => {
      if (activeImportProgress) {
        activeImportProgress.close();
        activeImportProgress = null;
      }
    });

    on('importComplete', async (res) => {
      if (activeImportProgress) {
        activeImportProgress.close();
        activeImportProgress = null;
      }
      if (!res.ok) {
        haptic('heavy');
        toast(res.error || 'Import failed.', 'error', 3800);
        if (res.needsStorage) openStorageSetupModal();
        return;
      }
      haptic('success');
      toast(`Imported "${res.projectName}" (${res.filesImported} files)`, 'success', 3400);
      await refreshProjects();
      window.WANav.navigate('workspace', { name: res.projectName });
    });

    on('exportProgress', (ev) => {
      if (!activeExportProgress) {
        const title = ev.type === 'share' ? 'Preparing ZIP to Share' : 'Exporting Project ZIP';
        activeExportProgress = progressDialog(title, ev.message || 'Working...');
      }
      activeExportProgress.update(ev.percent || 8, ev.message || 'Working...');
    });

    on('exportComplete', (res) => {
      closeExportProgress();
      if (res.cancelled) return;
      if (!res.ok) {
        haptic('heavy');
        toast(res.error || 'Export failed.', 'error', 3600);
        return;
      }
      haptic('success');
      toast(`Exported ${res.fileName || 'project ZIP'} (${res.filesExported || 0} files)`, 'success', 3200);
    });

    on('systemThemeChanged', (res) => {
      if (state.settings.theme === 'system') {
        state.settings.effectiveDark = Boolean(res.effectiveDark);
        applyVisualPreferences();
        if (window.WANav.getCurrentRoute() === 'editor') {
          window.WAEditor?.applyLiveSettings?.();
        } else {
          window.WANav.rerender();
        }
      }
    });

    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'k') {
        e.preventDefault();
        window.WAPalette?.openCommandPalette?.();
      }
    });
  }

  window.__setSafeInsets = function (topDp, bottomDp) {
    document.documentElement.style.setProperty('--inset-top', `${Math.max(0, topDp || 0)}px`);
    document.documentElement.style.setProperty('--inset-bottom', `${Math.max(0, bottomDp || 0)}px`);
  };

  async function boot() {
    hydrateShellIcons();
    bindNativeEvents();

    window.WANav.register('home', renderHomeScreen);
    window.WANav.register('projects', window.WAProjects.renderProjectsScreen);
    window.WANav.register('workspace', window.WAFileManager.renderFileManagerScreen);
    window.WANav.register('editor', window.WAEditor.renderEditorScreen);
    window.WANav.register('preview', window.WAPreview.renderPreviewScreen);
    window.WANav.register('tools', window.WATools.renderToolsScreen);
    window.WANav.register('backups', window.WATools.renderBackupScreen);
    window.WANav.register('publishing', window.WATools.renderPublishingScreen);
    window.WANav.register('help', window.WAPalette.renderHelpScreen);
    window.WANav.register('developer', window.WADeveloper.renderDeveloperScreen);
    window.WANav.register('settings', window.WASettings.renderSettingsScreen);
    window.WANav.register('about', window.WASettings.renderAboutScreen);

    const startTime = Date.now();

    if (window.WAStorage.hasNativeBridge()) {
      const [infoRes, settingsRes, storageRes, tplRes] = await Promise.all([
        call('getAppInfo'),
        call('getSettings'),
        call('getStorageStatus'),
        call('getTemplates')
      ]);
      if (infoRes.ok) state.appInfo = infoRes;
      if (settingsRes.ok && settingsRes.settings) state.settings = Object.assign({}, state.settings, settingsRes.settings);
      if (storageRes.ok && storageRes.storage) state.storage = storageRes.storage;
      if (tplRes.ok && Array.isArray(tplRes.templates)) state.templates = tplRes.templates;
      if (state.storage.hasAccess) await refreshProjects();
    }

    applyVisualPreferences();
    window.WANav.navigate('home', {}, { replace: true });

    // Short, tasteful splash entrance (~900ms minimum so logo animation feels intentional)
    const elapsed = Date.now() - startTime;
    const waitMs = Math.max(0, 920 - elapsed);
    setTimeout(() => {
      document.getElementById('splashScreen')?.classList.add('hidden');
      if (!state.settings.onboardingCompleted) {
        setTimeout(() => window.WAPalette?.openOnboardingModal?.(false), 340);
      } else if (window.WAStorage.hasNativeBridge() && !state.storage.hasAccess && !state.settings.storagePromptDismissed) {
        setTimeout(() => openStorageSetupModal(true), 320);
      }
    }, waitMs);
  }

  window.WAApp = {
    state,
    updateSettings,
    refreshStorage,
    refreshProjects,
    ensureStorageReadyOrPrompt,
    openStorageSetupModal,
    closeExportProgress
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
