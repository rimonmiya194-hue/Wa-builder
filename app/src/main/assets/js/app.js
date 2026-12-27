(function () {
  const state = {
    settings: {
      theme: 'dark',
      language: 'en',
      effectiveDark: true,
      previewPreferredPort: 45267,
      phpServerEnabled: true,
      phpServerAutoRestart: true,
      phpServerMaxMemory: 256,
      editorFontSize: 14,
      notifSound: true,
      notifVibrate: true,
      notifBuildAlerts: true,
      notifPushEnabled: false
    },
    storage: { configured: false, hasAccess: false, displayPath: '', rootFolderName: 'WA Builder Project' },
    projects: [],
    templates: []
  };

  let activeImportDialog = null;
  let activeExportDialog = null;

  function applyTheme(s) {
    const isDark = s.theme === 'dark' || (s.theme === 'system' && (s.effectiveDark || window.matchMedia?.('(prefers-color-scheme: dark)').matches));
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  }

  async function refreshState() {
    const [setRes, stRes, tplRes, projRes] = await Promise.all([
      window.WAStorage.call('getSettings'),
      window.WAStorage.call('getStorageStatus'),
      window.WAStorage.call('getTemplates'),
      window.WAStorage.call('listProjects')
    ]);
    if (setRes.ok && setRes.settings) {
      state.settings = setRes.settings;
      applyTheme(state.settings);
      window.WAI18n.setLanguage(state.settings.language || 'en');
    }
    if (stRes.ok && stRes.storage) state.storage = stRes.storage;
    if (tplRes.ok && Array.isArray(tplRes.templates)) state.templates = tplRes.templates;
    if (projRes.ok && Array.isArray(projRes.projects)) {
      state.projects = projRes.projects.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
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
        { id: 'base', label: 'HTML5', icon: 'code' },
        { id: 'php', label: 'PHP', icon: 'server' },
        { id: 'bootstrap', label: 'Bootstrap', icon: 'layers' },
        { id: 'material', label: 'MDUI', icon: 'palette' },
        { id: 'vue', label: 'Vue 3', icon: 'bolt' },
        { id: 'threejs', label: 'Three.js', icon: 'cube' }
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
            <input id="hwProjName" class="hw-input" type="text" value="My Website" maxlength="64" autocomplete="off">
          </div>
          <div class="hw-field" style="margin-bottom:4px;">
            <label>Starter Template</label>
            <div id="tplStrip" class="hw-tpl-strip">
              ${choices.map((t) => `
                <button type="button" class="hw-tpl-card ${selectedTemplate === t.id ? 'selected' : ''}" data-tpl-id="${t.id}">
                  ${selectedTemplate === t.id ? `<span class="hw-tpl-check">${window.WAIcons.svg('check', 11, 3)}</span>` : ''}
                  ${window.WAIcons.svg(t.icon, 21)}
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
          el.querySelector('[data-action="import"]')?.addEventListener('click', () => {
            h.close();
            openImportTypeDialog();
          });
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
            <label for="hwGitPass">Personal Access Token (optional, private repos)</label>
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
      <header class="page-header">
        <div class="page-header-left">
          <div>
            <h1 class="page-title">WA Builder Studio</h1>
            <p class="page-subtitle">By NIHAD AHMED &bull; ${state.projects.length} project${state.projects.length === 1 ? '' : 's'}</p>
          </div>
        </div>
        <button class="icon-btn" id="homeAboutBtn" type="button" aria-label="About">${svg('info', 21)}</button>
      </header>

      <div class="home-hero-card">
        <div class="home-hero-row">
          ${studioLogo(54)}
          <div style="min-width:0;flex:1;">
            <div class="home-hero-title">Build Web Apps &amp; APKs</div>
            <div class="home-hero-sub">CodeMirror 6 IDE &bull; Live 127.0.0.1 Preview &bull; v1+v2 Signed APK</div>
          </div>
        </div>
        <button type="button" class="home-storage-pill" id="homeStoragePill">
          <span class="status-dot ${storageOk ? 'ok' : 'warn'}"></span>
          <span>${escapeHtml(storageOk ? state.storage.displayPath : 'Tap to choose WA Builder Project folder')}</span>
        </button>
      </div>

      <div class="section-header" style="margin-top:8px;">
        <span class="section-title">Quick Actions</span>
      </div>
      <div class="quick-grid">
        <button type="button" class="quick-card" id="qaNewProj" data-testid="create_project_button">
          <span class="quick-card-icon" style="background:var(--primary-soft);color:var(--primary);">${svg('plus', 22, 2.3)}</span>
          <div>
            <div class="quick-card-title">New Project</div>
            <div class="quick-card-desc">HTML5, PHP, Vue, 3D</div>
          </div>
        </button>
        <button type="button" class="quick-card" id="qaBuildApk" data-testid="home_build_apk_button">
          <span class="quick-card-icon" style="background:var(--success-soft);color:var(--success);">${svg('android', 22)}</span>
          <div>
            <div class="quick-card-title">Build APK</div>
            <div class="quick-card-desc">Signed installable app</div>
          </div>
        </button>
        <button type="button" class="quick-card" id="qaImport">
          <span class="quick-card-icon" style="background:var(--warning-soft);color:var(--warning);">${svg('upload', 21)}</span>
          <div>
            <div class="quick-card-title">Import</div>
            <div class="quick-card-desc">ZIP or folder</div>
          </div>
        </button>
        <button type="button" class="quick-card" id="qaGitClone" data-testid="git_clone_button">
          <span class="quick-card-icon" style="background:rgba(139,92,246,0.16);color:#a78bfa;">${svg('git', 21)}</span>
          <div>
            <div class="quick-card-title">Git Clone</div>
            <div class="quick-card-desc">Pull from GitHub</div>
          </div>
        </button>
      </div>

      <div class="section-header">
        <span class="section-title">Recent Projects</span>
        ${state.projects.length > 0 ? `<button type="button" class="section-action" id="homeAllProjBtn">View All ${svg('chevronRight', 15)}</button>` : ''}
      </div>

      ${recent.length === 0 ? `
        <div class="empty-state">
          <div class="empty-icon">${svg('code', 28)}</div>
          <h3 class="empty-title">Start Your First Project</h3>
          <p class="empty-desc">Create a responsive website, preview it live offline, and compile it into a real signed Android APK.</p>
          <button type="button" class="btn btn-primary" id="homeEmptyCreate">${svg('plus', 18)}<span>Create Project</span></button>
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
          <div style="font-size:11.5px;color:var(--text-sub);">WA Builder Studio &bull; Tap to open developer profile</div>
        </div>
        <span style="color:var(--text-muted);">${svg('chevronRight', 18)}</span>
      </button>
    `;

    container.querySelector('#homeAboutBtn')?.addEventListener('click', () => window.WANav.navigate('about'));
    container.querySelector('#homeStoragePill')?.addEventListener('click', () => window.WAStorage.call('pickStorageDirectory'));
    container.querySelector('#qaNewProj')?.addEventListener('click', () => openCreateProjectDialog('base'));
    container.querySelector('#homeEmptyCreate')?.addEventListener('click', () => openCreateProjectDialog('base'));
    container.querySelector('#qaBuildApk')?.addEventListener('click', () => window.WANav.navigate('apkbuilder', { projectName: recent[0]?.name || '' }));
    container.querySelector('#qaImport')?.addEventListener('click', () => openImportTypeDialog());
    container.querySelector('#qaGitClone')?.addEventListener('click', () => openCloneGitDialog());
    container.querySelector('#homeAllProjBtn')?.addEventListener('click', () => window.WANav.navigate('projects'));
    container.querySelector('#homeDevBtn')?.addEventListener('click', () => window.WANav.navigate('developer'));

    container.querySelectorAll('[data-open-proj]').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        window.WANav.navigate('workspace', { projectName: card.getAttribute('data-open-proj') });
      });
    });
    container.querySelectorAll('[data-qa-edit]').forEach((btn) => {
      btn.addEventListener('click', () => window.WANav.navigate('workspace', { projectName: btn.getAttribute('data-qa-edit') }));
    });
    container.querySelectorAll('[data-qa-pv]').forEach((btn) => {
      btn.addEventListener('click', () => window.WANav.navigate('preview', { projectName: btn.getAttribute('data-qa-pv'), entryPath: 'index.html' }));
    });
    container.querySelectorAll('[data-qa-apk]').forEach((btn) => {
      btn.addEventListener('click', () => window.WANav.navigate('apkbuilder', { projectName: btn.getAttribute('data-qa-apk') }));
    });
  }

  window.WAApp = {
    state,
    getState: () => state,
    refreshState,
    refreshProjects: refreshState,
    applyTheme,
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
    if (res.ok) {
      await refreshState();
      window.WAUI.toast('Storage directory configured.');
      window.WANav.rerender();
    } else if (!res.cancelled && res.error) {
      window.WAUI.toast(res.error);
    }
  });

  window.WAStorage.on('importProgress', (p) => {
    if (activeImportDialog) activeImportDialog.update(p.percent || 10, p.message || 'Importing...');
  });
  window.WAStorage.on('importCancelled', () => {
    if (activeImportDialog) { activeImportDialog.close(); activeImportDialog = null; }
  });
  window.WAStorage.on('importComplete', async (res) => {
    if (activeImportDialog) { activeImportDialog.close(); activeImportDialog = null; }
    if (res.ok) {
      window.WAUI.toast(`Imported ${res.projectName}`);
      await refreshState();
      window.WANav.navigate('workspace', { projectName: res.projectName });
    } else if (res.error) {
      window.WAUI.toast(res.error);
    }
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

  window.WAStorage.on('deepLinkRoute', (ev) => {
    if (ev && ev.route) {
      window.WANav.navigate(ev.route, {});
    }
  });

  window.WAStorage.on('systemThemeChanged', (payload) => {
    if (state.settings.theme === 'system') {
      state.settings.effectiveDark = !!payload.effectiveDark;
      applyTheme(state.settings);
    }
  });

  window.__setSafeInsets = (top, bottom) => {
    document.documentElement.style.setProperty('--safe-top', `${Math.max(0, Number(top) || 0)}px`);
    document.documentElement.style.setProperty('--safe-bottom', `${Math.max(0, Number(bottom) || 0)}px`);
  };

  document.addEventListener('DOMContentLoaded', async () => {
    const splashLogo = document.getElementById('splashLogo');
    if (splashLogo) splashLogo.innerHTML = window.WAIcons.studioLogo(92);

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
      if (splash) {
        splash.classList.add('hide');
        setTimeout(() => splash.remove(), 360);
      }
    }, 650);
  });
})();
