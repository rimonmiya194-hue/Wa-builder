(function () {
  const state = {
    settings: {
      theme: 'dark',
      language: 'en',
      effectiveDark: true,
      previewPreferredPort: 45267,
      editorFontSize: 14,
      editorFontFamily: 'system',
      editorTabSize: 2,
      editorLineHeight: 1.5,
      editorWordWrap: true,
      editorLineNumbers: true,
      editorAutosave: true,
      hapticsEnabled: true,
      animationsEnabled: true,
      notifSound: true,
      notifVibrate: true,
      notifBuildAlerts: true,
      notifPushEnabled: false
    },
    storage: { configured: false, hasAccess: false, displayPath: '', rootFolderName: 'WA Builder Project' },
    projects: [],
    templates: [],
    builtApkCount: 0
  };

  let activeImportDialog = null;
  let activeExportDialog = null;

  function applyEditorPrefs(s) {
    if (!s || !document.body) return;
    const allowed = new Set(['system', 'jetbrains', 'firacode', 'sourcecode']);
    const fam = allowed.has(s.editorFontFamily) ? s.editorFontFamily : 'system';
    document.body.setAttribute('data-ed-font', fam);
    document.body.classList.toggle('reduce-motion', s.animationsEnabled === false);
  }

  function applyTheme(s) {
    const isDark = s.theme === 'dark' || (s.theme === 'system' && (s.effectiveDark || window.matchMedia?.('(prefers-color-scheme: dark)').matches));
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    applyEditorPrefs(s);
  }

  async function refreshState() {
    const [setRes, stRes, tplRes, projRes, apkRes] = await Promise.all([
      window.WAStorage.call('getSettings'),
      window.WAStorage.call('getStorageStatus'),
      window.WAStorage.call('getTemplates'),
      window.WAStorage.call('listProjects'),
      window.WAStorage.call('listBuiltApks')
    ]);
    if (setRes.ok && setRes.settings) {
      state.settings = setRes.settings;
      applyTheme(state.settings);
      applyEditorPrefs(state.settings);
      window.WAI18n.setLanguage(state.settings.language || 'en');
    }
    if (stRes.ok && stRes.storage) state.storage = stRes.storage;
    if (tplRes.ok && Array.isArray(tplRes.templates)) state.templates = tplRes.templates;
    if (projRes.ok && Array.isArray(projRes.projects)) {
      state.projects = projRes.projects.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    }
    if (apkRes.ok && Array.isArray(apkRes.apks)) {
      state.builtApkCount = apkRes.apks.length;
    }
  }

  function ensureStorageReady(onReady) {
    if (state.storage && state.storage.configured && state.storage.hasAccess) {
      onReady();
      return;
    }
    window.WAUI.openModal({
      title: 'Select Storage Folder',
      bodyHtml: `<p style="color:var(--text-sub);line-height:1.55;">Choose a writable folder on your device. WA Builder Studio stores all your projects inside <strong>WA Builder Project</strong> using Android SAF.</p>`,
      footerHtml: `
        <button type="button" class="hw-dlg-btn" data-action="cancel">CANCEL</button>
        <button type="button" class="hw-dlg-btn" data-action="pick">SELECT FOLDER</button>
      `,
      onMount(el, h) {
        el.querySelector('[data-action="cancel"]')?.addEventListener('click', () => h.close());
        el.querySelector('[data-action="pick"]')?.addEventListener('click', () => {
          h.close();
          window.WAStorage.call('pickStorageDirectory');
        });
      }
    });
  }

  function openIconPicker(currentIcon, onPick) {
    window.WAUI.openModal({
      title: 'Project Icon',
      bodyHtml: `
        <div class="hw-icon-grid">
          ${window.WAIcons.PROJECT_ICONS.map((ic) => `
            <button type="button" class="hw-icon-choice ${ic.id === currentIcon ? 'selected' : ''}" data-icon-id="${ic.id}" style="background:${ic.bg};color:#FFFFFF;" aria-label="${ic.label}">
              ${window.WAIcons.svg(ic.id, 22, 2)}
            </button>
          `).join('')}
        </div>
      `,
      footerHtml: `<button type="button" class="hw-dlg-btn" data-action="close">CLOSE</button>`,
      onMount(el, h) {
        el.querySelector('[data-action="close"]')?.addEventListener('click', () => h.close());
        el.querySelectorAll('[data-icon-id]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const id = btn.getAttribute('data-icon-id');
            h.close();
            if (typeof onPick === 'function') onPick(id);
          });
        });
      }
    });
  }

  function openImportTypeDialog() {
    ensureStorageReady(() => {
      window.WAUI.openModal({
        title: 'Import Project',
        bodyHtml: `
          <div class="hw-menu-list">
            <button type="button" class="hw-menu-item" data-import="zip">
              ${window.WAIcons.svg('archive', 20)}
              <span>Import from ZIP Archive</span>
            </button>
            <button type="button" class="hw-menu-item" data-import="dir">
              ${window.WAIcons.svg('folder', 20)}
              <span>Import from Folder</span>
            </button>
          </div>
        `,
        footerHtml: `<button type="button" class="hw-dlg-btn" data-action="cancel">CANCEL</button>`,
        onMount(el, h) {
          el.querySelector('[data-action="cancel"]')?.addEventListener('click', () => h.close());
          el.querySelector('[data-import="zip"]')?.addEventListener('click', () => {
            h.close();
            activeImportDialog = window.WAUI.progressDialog('Importing ZIP', 'Opening archive...', () => {
              window.WAStorage.call('cancelImport');
            });
            window.WAStorage.call('pickZipImport');
          });
          el.querySelector('[data-import="dir"]')?.addEventListener('click', () => {
            h.close();
            activeImportDialog = window.WAUI.progressDialog('Importing Folder', 'Selecting folder...');
            window.WAStorage.call('pickDirectoryImport');
          });
        }
      });
    });
  }

  function openCreateProjectDialog(presetTemplate = 'base') {
    ensureStorageReady(() => {
      let selectedIcon = presetTemplate === 'php' ? 'php' : 'globe';
      let selectedTemplate = presetTemplate || 'base';
      const choices = [
        { id: 'base', label: 'Landing', icon: 'globe' },
        { id: 'portfolio', label: 'Portfolio', icon: 'user' },
        { id: 'dashboard', label: 'Dashboard', icon: 'chart' },
        { id: 'ecommerce', label: 'Store', icon: 'cart' },
        { id: 'calculator', label: 'Calculator', icon: 'calc' },
        { id: 'todo', label: 'Tasks', icon: 'checkSquare' },
        { id: 'game', label: 'Snake Game', icon: 'gamepad' },
        { id: 'linkbio', label: 'Link Bio', icon: 'link' },
        { id: 'php', label: 'PHP', icon: 'server' }
      ];

      window.WAUI.openModal({
        title: 'Create New Project',
        bodyHtml: `
          <div style="display:flex;align-items:center;gap:14px;margin-bottom:14px;">
            <button type="button" id="hwPickIconBtn" class="hw-proj-icon" style="width:52px;height:52px;background:${window.WAIcons.getProjectIconMeta(selectedIcon).bg};" aria-label="Change Icon">
              ${window.WAIcons.svg(selectedIcon, 24)}
            </button>
            <div style="flex:1;min-width:0;">
              <div style="font-size:13.5px;font-weight:700;">Project Icon</div>
              <div style="font-size:11.5px;color:var(--text-sub);">Tap icon to customize</div>
            </div>
          </div>
          <div class="hw-field">
            <label for="hwProjName">Project Name</label>
            <input id="hwProjName" class="hw-input" type="text" value="My Studio App" maxlength="64" autocomplete="off">
          </div>
          <div class="hw-field" style="margin-bottom:4px;">
            <label>Offline Starter Kit</label>
            <div id="tplStrip" class="hw-tpl-strip">
              ${choices.map((t) => `
                <button type="button" class="hw-tpl-card ${selectedTemplate === t.id ? 'selected' : ''}" data-tpl-id="${t.id}">
                  ${selectedTemplate === t.id ? `<span class="hw-tpl-check">${window.WAIcons.svg('check', 11, 3)}</span>` : ''}
                  ${window.WAIcons.svg(t.icon, 20)}
                  <span>${t.label}</span>
                </button>
              `).join('')}
            </div>
          </div>
        `,
        footerHtml: `
          <button type="button" class="hw-dlg-btn" data-action="import" style="margin-right:auto;">IMPORT</button>
          <button type="button" class="hw-dlg-btn" data-action="cancel">CANCEL</button>
          <button type="button" class="hw-dlg-btn" data-action="ok">CREATE</button>
        `,
        onMount(el, h) {
          const icBtn = el.querySelector('#hwPickIconBtn');
          icBtn?.addEventListener('click', () => {
            openIconPicker(selectedIcon, (next) => {
              selectedIcon = next;
              const m = window.WAIcons.getProjectIconMeta(next);
              icBtn.style.background = m.bg;
              icBtn.innerHTML = window.WAIcons.svg(next, 24);
            });
          });
          el.querySelectorAll('[data-tpl-id]').forEach((btn) => {
            btn.addEventListener('click', () => {
              selectedTemplate = btn.getAttribute('data-tpl-id');
              el.querySelectorAll('[data-tpl-id]').forEach((b) => {
                const isSel = b.getAttribute('data-tpl-id') === selectedTemplate;
                b.classList.toggle('selected', isSel);
                b.querySelector('.hw-tpl-check')?.remove();
                if (isSel) {
                  const chk = document.createElement('span');
                  chk.className = 'hw-tpl-check';
                  chk.innerHTML = window.WAIcons.svg('check', 11, 3);
                  b.prepend(chk);
                }
              });
            });
          });
          el.querySelector('[data-action="import"]')?.addEventListener('click', () => { h.close(); openImportTypeDialog(); });
          el.querySelector('[data-action="cancel"]')?.addEventListener('click', () => h.close());
          el.querySelector('[data-action="ok"]')?.addEventListener('click', async () => {
            const name = (el.querySelector('#hwProjName')?.value || '').trim();
            if (!name) { window.WAUI.toast('Please enter a project name.'); return; }
            const res = await window.WAStorage.call('createProject', {
              name, icon: selectedIcon, template: selectedTemplate, description: ''
            });
            if (!res.ok) { window.WAUI.toast(res.error || 'Could not create project.'); return; }
            window.WAStorage.haptic('success');
            h.close();
            await refreshState();
            window.WANav.navigate('workspace', { projectName: res.project.name });
          });
        }
      });
    });
  }

  function openCloneGitDialog() {
    ensureStorageReady(() => {
      window.WAUI.openModal({
        title: 'Clone GitHub Repository',
        bodyHtml: `
          <div class="hw-field">
            <label for="hwGitUri">Repository URL (HTTPS)</label>
            <input id="hwGitUri" class="hw-input" type="url" placeholder="https://github.com/owner/repo">
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <div class="hw-field">
              <label for="hwGitDir">Folder Name</label>
              <input id="hwGitDir" class="hw-input" type="text" placeholder="my-repo">
            </div>
            <div class="hw-field">
              <label for="hwGitBranch">Branch</label>
              <input id="hwGitBranch" class="hw-input" type="text" placeholder="main">
            </div>
          </div>
          <div class="hw-field" style="margin-bottom:4px;">
            <label for="hwGitPass">Personal Access Token (optional)</label>
            <input id="hwGitPass" class="hw-input" type="password" placeholder="ghp_...">
          </div>
        `,
        footerHtml: `
          <button type="button" class="hw-dlg-btn" data-action="cancel">CANCEL</button>
          <button type="button" class="hw-dlg-btn" data-action="clone">CLONE</button>
        `,
        onMount(el, h) {
          el.querySelector('[data-action="cancel"]')?.addEventListener('click', () => h.close());
          el.querySelector('[data-action="clone"]')?.addEventListener('click', async () => {
            const remoteUri = (el.querySelector('#hwGitUri')?.value || '').trim();
            const localDirName = (el.querySelector('#hwGitDir')?.value || '').trim();
            const branch = (el.querySelector('#hwGitBranch')?.value || '').trim();
            const password = (el.querySelector('#hwGitPass')?.value || '').trim();
            if (!remoteUri || !localDirName) { window.WAUI.toast('Please fill Repository URL and Folder Name.'); return; }
            h.close();
            const prog = window.WAUI.progressDialog('Cloning Repository', 'Connecting to GitHub...');
            const off = window.WAStorage.on('cloneProgress', (p) => prog.update(p.percent || 10, p.message || 'Cloning...'));
            const res = await window.WAStorage.call('cloneGitRepo', { remoteUri, branch, localDirName, username: '', password });
            off();
            prog.close();
            if (!res.ok) { window.WAUI.toast(res.error || 'Clone failed.'); return; }
            window.WAUI.toast(`Cloned ${res.projectName}`);
            await refreshState();
            window.WANav.navigate('workspace', { projectName: res.projectName });
          });
        }
      });
    });
  }

  function renderHome(container) {
    const { svg, studioLogo, getProjectIconMeta } = window.WAIcons;
    const { escapeHtml, formatDate } = window.WAUI;
    const storageOk = !!(state.storage?.configured && state.storage?.hasAccess);
    const recent = state.projects.slice(0, 4);

    container.innerHTML = `
      <header class="page-header" style="padding-bottom:10px;">
        <div class="page-header-left">
          ${studioLogo(38)}
          <div>
            <h1 class="page-title" style="font-size:18.5px;">WA Builder Studio</h1>
            <p class="page-subtitle">Pro Web IDE &bull; By NIHAD AHMED</p>
          </div>
        </div>
        <div style="display:flex;gap:4px;">
          <button class="icon-btn" id="homeTermBtn" type="button" aria-label="Project Terminal">${svg('terminal', 20)}</button>
          <button class="icon-btn" id="homeNotifBtn" type="button" aria-label="Notifications">${svg('bell', 20)}</button>
        </div>
      </header>

      <!-- Flagship 3D Visual Hero Banner -->
      <section class="pro-hero">
        <img class="pro-hero-img" src="img/hero_banner.jpg" alt="">
        <div class="pro-hero-scrim"></div>
        <div class="pro-hero-content">
          <div class="pro-hero-badge">${svg('sparkles', 11)}<span>Studio Pro v1.0</span></div>
          <div class="pro-hero-title">Code. Preview. Ship Signed APKs.</div>
          <div class="pro-hero-sub">Full CodeMirror 6 IDE, localhost preview, offline template kits, and real v1+v2 APK signing on Android.</div>
          <div class="pro-hero-cta">
            <button type="button" class="pro-hero-btn" id="heroNewBtn" data-testid="create_project_button">${svg('plus', 15, 2.5)}<span>New Project</span></button>
            <button type="button" class="pro-hero-btn glass" id="heroApkBtn" data-testid="home_build_apk_button">${svg('android', 15)}<span>Build APK</span></button>
          </div>
        </div>
      </section>

      <!-- Live Workspace Metrics Strip -->
      <div class="pro-metrics">
        <div class="pro-metric">
          <div class="pro-metric-val cyan">${state.projects.length}</div>
          <div class="pro-metric-lbl">Projects</div>
        </div>
        <div class="pro-metric">
          <div class="pro-metric-val green">${state.builtApkCount}</div>
          <div class="pro-metric-lbl">APKs</div>
        </div>
        <div class="pro-metric">
          <div class="pro-metric-val">12</div>
          <div class="pro-metric-lbl">Kits</div>
        </div>
        <button type="button" class="pro-metric" id="homeStorageTile" style="cursor:pointer;">
          <div class="pro-metric-val ${storageOk ? 'green' : ''}" style="font-size:13px;padding-top:3px;">${storageOk ? 'READY' : 'SETUP'}</div>
          <div class="pro-metric-lbl">Storage</div>
        </button>
      </div>

      <!-- Quick Actions Grid -->
      <div class="quick-grid" style="margin-bottom:16px;">
        <button type="button" class="quick-card" id="qaImport">
          <span class="quick-card-icon" style="background:var(--warning-soft);color:var(--warning);">${svg('upload', 20)}</span>
          <div>
            <div class="quick-card-title">Import</div>
            <div class="quick-card-desc">ZIP or folder</div>
          </div>
        </button>
        <button type="button" class="quick-card" id="qaGitClone" data-testid="git_clone_button">
          <span class="quick-card-icon" style="background:rgba(139,92,246,0.16);color:#a78bfa;">${svg('git', 20)}</span>
          <div>
            <div class="quick-card-title">Git Clone</div>
            <div class="quick-card-desc">Pull GitHub repo</div>
          </div>
        </button>
        <button type="button" class="quick-card" id="qaTerminal">
          <span class="quick-card-icon" style="background:var(--primary-soft);color:var(--primary);">${svg('terminal', 20)}</span>
          <div>
            <div class="quick-card-title">Terminal</div>
            <div class="quick-card-desc">Project console</div>
          </div>
        </button>
        <button type="button" class="quick-card" id="qaApkMgr">
          <span class="quick-card-icon" style="background:var(--success-soft);color:var(--success);">${svg('package', 20)}</span>
          <div>
            <div class="quick-card-title">Built APKs</div>
            <div class="quick-card-desc">${state.builtApkCount} signed app${state.builtApkCount === 1 ? '' : 's'}</div>
          </div>
        </button>
      </div>

      <!-- Template Gallery Banner -->
      <button type="button" class="tpl-banner" id="homeTemplatesBtn">
        <img src="img/templates_banner.jpg" alt="">
        <div class="tpl-banner-scrim"></div>
        <div class="tpl-banner-body">
          <div class="tpl-banner-title">Explore 12 Offline Templates</div>
          <div class="tpl-banner-desc">Portfolio, Analytics Dashboard, Storefront, Snake Game, Calculator &amp; more.</div>
        </div>
        <span class="tpl-banner-arrow">${svg('arrowRight', 18)}</span>
      </button>

      <!-- Studio Assets & Font Lab Quick Strip -->
      <div class="quick-grid" style="margin-bottom:14px;">
        <button type="button" class="quick-card" id="homeAssetLibBtn" data-testid="home_asset_library_button">
          <span class="quick-card-icon" style="background:rgba(16,185,129,0.16);color:var(--success);">${svg('image', 19)}</span>
          <div>
            <div class="quick-card-title">Asset Library</div>
            <div class="quick-card-desc">10 HD imgs &amp; 8 fonts</div>
          </div>
        </button>
        <button type="button" class="quick-card" id="homeTypoLabBtn" data-testid="home_typography_lab_button">
          <span class="quick-card-icon" style="background:rgba(245,158,11,0.16);color:var(--warning);">${svg('palette', 19)}</span>
          <div>
            <div class="quick-card-title">Font &amp; UI Lab</div>
            <div class="quick-card-desc">Bangla &amp; code fonts</div>
          </div>
        </button>
      </div>

      <!-- Recent Projects -->
      <div class="section-header" style="margin-top:4px;">
        <span class="section-title">Recent Projects</span>
        ${state.projects.length > 0 ? `<button type="button" class="section-action" id="homeAllProjBtn">View All ${svg('chevronRight', 15)}</button>` : ''}
      </div>

      ${recent.length === 0 ? `
        <div class="empty-state">
          <img class="empty-art" src="img/empty_workspace.jpg" alt="">
          <h3 class="empty-title">Launch Your First Build</h3>
          <p class="empty-desc">Start from a blank site or any of our 12 production-ready offline templates.</p>
          <div style="display:flex;gap:8px;justify-content:center;">
            <button type="button" class="btn btn-primary btn-sm" id="homeEmptyCreate">${svg('plus', 16)}<span>Create</span></button>
            <button type="button" class="btn btn-secondary btn-sm" id="homeEmptyTpl">${svg('sparkles', 15)}<span>Templates</span></button>
          </div>
        </div>
      ` : `
        <div class="proj-card-list">
          ${recent.map((p) => {
            const meta = getProjectIconMeta(p.icon);
            return `
              <div class="proj-card" data-open-proj="${escapeHtml(p.name)}">
                <div class="proj-card-top">
                  <span class="hw-proj-icon" style="background:${meta.bg};">${svg(p.icon || 'globe', 22)}</span>
                  <div class="proj-card-info">
                    <div class="proj-card-name">${escapeHtml(p.name)}</div>
                    <div class="proj-card-meta">
                      <span class="badge primary">${escapeHtml((p.template || 'base').toUpperCase())}</span>
                      <span>${formatDate(p.updatedAt)}</span>
                    </div>
                  </div>
                  <span style="color:var(--text-muted);">${svg('chevronRight', 18)}</span>
                </div>
                <div class="proj-card-actions">
                  <button type="button" class="btn btn-secondary btn-sm" data-qa-edit="${escapeHtml(p.name)}">${svg('code', 14)}<span>Edit</span></button>
                  <button type="button" class="btn btn-secondary btn-sm" data-qa-pv="${escapeHtml(p.name)}">${svg('play', 13)}<span>Preview</span></button>
                  <button type="button" class="btn btn-secondary btn-sm" data-qa-apk="${escapeHtml(p.name)}" style="color:var(--primary);">${svg('android', 14)}<span>APK</span></button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `}

      <button type="button" class="dev-mini-card" id="homeDevBtn">
        <span class="dev-mini-badge">NA</span>
        <div style="flex:1;min-width:0;">
          <div style="font-size:13.5px;font-weight:800;">Created &amp; Developed by NIHAD AHMED</div>
          <div style="font-size:11.5px;color:var(--text-sub);">WA Builder Studio &bull; Tap for Developer Profile</div>
        </div>
        <span style="color:var(--text-muted);">${svg('chevronRight', 18)}</span>
      </button>
    `;

    container.querySelector('#homeTermBtn')?.addEventListener('click', () => window.WANav.navigate('terminal', { projectName: recent[0]?.name || '' }));
    container.querySelector('#homeNotifBtn')?.addEventListener('click', () => window.WANav.navigate('notifications'));
    container.querySelector('#heroNewBtn')?.addEventListener('click', () => openCreateProjectDialog('base'));
    container.querySelector('#heroApkBtn')?.addEventListener('click', () => window.WANav.navigate('apkbuilder', { projectName: recent[0]?.name || '' }));
    container.querySelector('#homeStorageTile')?.addEventListener('click', () => window.WAStorage.call('pickStorageDirectory'));
    container.querySelector('#qaImport')?.addEventListener('click', () => openImportTypeDialog());
    container.querySelector('#qaGitClone')?.addEventListener('click', () => openCloneGitDialog());
    container.querySelector('#qaTerminal')?.addEventListener('click', () => window.WANav.navigate('terminal', { projectName: recent[0]?.name || '' }));
    container.querySelector('#qaApkMgr')?.addEventListener('click', () => window.WANav.navigate('apkmanager'));
    container.querySelector('#homeTemplatesBtn')?.addEventListener('click', () => window.WANav.navigate('templates'));
    container.querySelector('#homeAssetLibBtn')?.addEventListener('click', () => window.WANav.navigate('assetlib'));
    container.querySelector('#homeTypoLabBtn')?.addEventListener('click', () => {
      if (window.WAStudioSuite?.openTypographyLab) window.WAStudioSuite.openTypographyLab();
      else window.WANav.navigate('tools');
    });
    container.querySelector('#homeEmptyCreate')?.addEventListener('click', () => openCreateProjectDialog('base'));
    container.querySelector('#homeEmptyTpl')?.addEventListener('click', () => window.WANav.navigate('templates'));
    container.querySelector('#homeAllProjBtn')?.addEventListener('click', () => window.WANav.navigate('projects'));
    container.querySelector('#homeDevBtn')?.addEventListener('click', () => window.WANav.navigate('developer'));

    container.querySelectorAll('[data-open-proj]').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        window.WANav.navigate('workspace', { projectName: card.getAttribute('data-open-proj') });
      });
    });
    container.querySelectorAll('[data-qa-edit]').forEach((btn) => btn.addEventListener('click', () => window.WANav.navigate('workspace', { projectName: btn.getAttribute('data-qa-edit') })));
    container.querySelectorAll('[data-qa-pv]').forEach((btn) => btn.addEventListener('click', () => window.WANav.navigate('preview', { projectName: btn.getAttribute('data-qa-pv'), entryPath: 'index.html' })));
    container.querySelectorAll('[data-qa-apk]').forEach((btn) => btn.addEventListener('click', () => window.WANav.navigate('apkbuilder', { projectName: btn.getAttribute('data-qa-apk') })));
  }

  window.WAApp = {
    state,
    getState: () => state,
    refreshState,
    refreshProjects: refreshState,
    applyTheme,
    applyEditorPrefs,
    openCreateProjectDialog,
    openCloneGitDialog,
    openImportTypeDialog,
    ensureStorageReady,
    closeExportProgress: () => { if (activeExportDialog) { activeExportDialog.close(); activeExportDialog = null; } }
  };

  window.WANav.register('home', renderHome);
  window.WANav.register('developer', (c) => window.WADeveloper.renderDeveloperScreen(c));
  window.WANav.register('tools', (c) => window.WATools.renderToolsScreen(c));
  window.WANav.register('backups', (c) => window.WATools.renderBackupScreen(c));
  window.WANav.register('publishing', (c, p) => window.WATools.renderPublishingScreen(c, p));

  window.WAStorage.on('storageSelected', async (res) => {
    if (res.ok) { await refreshState(); window.WAUI.toast('Storage directory configured.'); window.WANav.rerender(); }
    else if (!res.cancelled && res.error) window.WAUI.toast(res.error);
  });
  window.WAStorage.on('importProgress', (p) => { if (activeImportDialog) activeImportDialog.update(p.percent || 10, p.message || 'Importing...'); });
  window.WAStorage.on('importCancelled', () => { if (activeImportDialog) { activeImportDialog.close(); activeImportDialog = null; } });
  window.WAStorage.on('importComplete', async (res) => {
    if (activeImportDialog) { activeImportDialog.close(); activeImportDialog = null; }
    if (res.ok) { window.WAUI.toast(`Imported ${res.projectName}`); await refreshState(); window.WANav.navigate('workspace', { projectName: res.projectName }); }
    else if (res.error) window.WAUI.toast(res.error);
  });
  window.WAStorage.on('exportProgress', (p) => {
    if (!activeExportDialog) activeExportDialog = window.WAUI.progressDialog('Exporting ZIP', p.message || 'Packing...');
    activeExportDialog.update(p.percent || 10, p.message || 'Packing...');
  });
  window.WAStorage.on('exportComplete', (res) => {
    if (activeExportDialog) { activeExportDialog.close(); activeExportDialog = null; }
    if (res.ok) window.WAUI.toast('ZIP exported successfully.');
    else if (!res.cancelled && res.error) window.WAUI.toast(res.error);
  });
  window.WAStorage.on('deepLinkRoute', (ev) => { if (ev && ev.route) window.WANav.navigate(ev.route, {}); });
  window.WAStorage.on('systemThemeChanged', (payload) => {
    if (state.settings.theme === 'system') { state.settings.effectiveDark = !!payload.effectiveDark; applyTheme(state.settings); }
  });

  window.__setSafeInsets = (top, bottom) => {
    document.documentElement.style.setProperty('--safe-top', `${Math.max(0, Number(top) || 0)}px`);
    document.documentElement.style.setProperty('--safe-bottom', `${Math.max(0, Number(bottom) || 0)}px`);
  };

  document.addEventListener('DOMContentLoaded', async () => {
    const splashLogo = document.getElementById('splashLogo');
    if (splashLogo) splashLogo.innerHTML = window.WAIcons.studioLogo(88);

    document.querySelectorAll('.wa-nav-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.WAStorage.haptic('light');
        const route = btn.getAttribute('data-route');
        if (route) window.WANav.navigate(route);
      });
    });

    await refreshState();
    window.WANav.navigate('home', {}, { replace: true });

    setTimeout(() => {
      const splash = document.getElementById('splashScreen');
      if (splash) { splash.classList.add('hide'); setTimeout(() => splash.remove(), 360); }
    }, 600);
  });
})();
