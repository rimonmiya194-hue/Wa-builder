(function () {
  const state = {
    settings: { theme: 'light', language: 'en', effectiveDark: false, previewPreferredPort: 45267, phpServerEnabled: true, phpServerAutoRestart: true, phpServerMaxMemory: 256 },
    storage: { configured: false, hasAccess: false, displayPath: '' },
    projects: [],
    templates: []
  };

  let activeImportDialog = null;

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
      title: 'Storage Directory',
      bodyHtml: `<p style="color:var(--text-sub);line-height:1.5;">Please select a writable storage directory so HopWeb can create and manage your website projects safely on Android.</p>`,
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
      title: 'Website Icon',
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

  function openMoreTemplatesModal(onSelect) {
    const extras = state.templates.filter((t) => !['base', 'php'].includes(t.id));
    window.WAUI.openModal({
      title: 'More Online Templates',
      bodyHtml: `
        <p style="font-size:12.5px;color:var(--text-sub);margin-bottom:10px;">
          Offline starter structures prepared for these frameworks (add CDN or local bundles later).
        </p>
        <div class="hw-menu-list">
          ${extras.map((tpl) => `
            <button type="button" class="hw-menu-item" data-tpl="${window.WAUI.escapeHtml(tpl.id)}">
              <span class="hw-proj-icon layers" style="width:36px;height:36px;">${window.WAIcons.svg('layers', 18)}</span>
              <span style="flex:1;min-width:0;">
                <span style="display:block;font-weight:700;">${window.WAUI.escapeHtml(tpl.label)}</span>
                <span style="display:block;font-size:12px;color:var(--text-sub);">${window.WAUI.escapeHtml(tpl.description)}</span>
              </span>
            </button>
          `).join('')}
        </div>
      `,
      footerHtml: `<button type="button" class="hw-dlg-btn" data-action="close">CLOSE</button>`,
      onMount(el, h) {
        el.querySelector('[data-action="close"]')?.addEventListener('click', () => h.close());
        el.querySelectorAll('[data-tpl]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const id = btn.getAttribute('data-tpl');
            h.close();
            if (typeof onSelect === 'function') onSelect(id);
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
            <button type="button" class="hw-menu-item" data-import="dir">
              ${window.WAIcons.svg('folder', 20)}
              <span>Import by Website Root Directory</span>
            </button>
            <button type="button" class="hw-menu-item" data-import="zip">
              ${window.WAIcons.svg('archive', 20)}
              <span>Import by ZIP File of Website</span>
            </button>
          </div>
        `,
        footerHtml: `<button type="button" class="hw-dlg-btn" data-action="cancel">CANCEL</button>`,
        onMount(el, h) {
          el.querySelector('[data-action="cancel"]')?.addEventListener('click', () => h.close());
          el.querySelector('[data-import="dir"]')?.addEventListener('click', () => {
            h.close();
            activeImportDialog = window.WAUI.progressDialog('Importing Folder', 'Selecting folder...');
            window.WAStorage.call('pickDirectoryImport');
          });
          el.querySelector('[data-import="zip"]')?.addEventListener('click', () => {
            h.close();
            activeImportDialog = window.WAUI.progressDialog('Importing ZIP', 'Opening archive...', () => {
              window.WAStorage.call('cancelImport');
            });
            window.WAStorage.call('pickZipImport');
          });
        }
      });
    });
  }

  function openCreateProjectDialog(presetTemplate = 'base') {
    ensureStorageReady(() => {
      let selectedIcon = presetTemplate === 'php' ? 'php' : 'globe';
      let selectedTemplate = presetTemplate || 'base';

      const renderTemplatesStrip = (el) => {
        const strip = el.querySelector('#tplStrip');
        if (!strip) return;
        const primary = [
          { id: 'base', label: 'Base Template', icon: 'code' },
          { id: 'php', label: 'PHP Template', icon: 'server' }
        ];
        if (!['base', 'php'].includes(selectedTemplate)) {
          const found = state.templates.find((t) => t.id === selectedTemplate);
          if (found) primary.push({ id: found.id, label: found.label, icon: 'layers' });
        }
        strip.innerHTML = `
          ${primary.map((t) => `
            <button type="button" class="hw-tpl-card ${selectedTemplate === t.id ? 'selected' : ''}" data-tpl-id="${t.id}">
              ${selectedTemplate === t.id ? `<span class="hw-tpl-check">${window.WAIcons.svg('check', 12, 3)}</span>` : ''}
              ${window.WAIcons.svg(t.icon, 24)}
              <span>${window.WAUI.escapeHtml(t.label)}</span>
            </button>
          `).join('')}
          <button type="button" class="hw-tpl-card" data-tpl-more="1" aria-label="More Templates">
            ${window.WAIcons.svg('plus', 24)}
            <span>More</span>
          </button>
        `;
        strip.querySelectorAll('[data-tpl-id]').forEach((btn) => {
          btn.addEventListener('click', () => {
            selectedTemplate = btn.getAttribute('data-tpl-id');
            if (selectedTemplate === 'php') selectedIcon = 'php';
            else if (selectedTemplate === 'base') selectedIcon = 'globe';
            const icEl = el.querySelector('#hwPickIconBtn');
            if (icEl) {
              const meta = window.WAIcons.getProjectIconMeta(selectedIcon);
              icEl.style.background = meta.bg;
              icEl.innerHTML = window.WAIcons.svg(selectedIcon, 24);
            }
            renderTemplatesStrip(el);
          });
        });
        strip.querySelector('[data-tpl-more]')?.addEventListener('click', () => {
          openMoreTemplatesModal((picked) => {
            selectedTemplate = picked;
            renderTemplatesStrip(el);
          });
        });
      };

      window.WAUI.openModal({
        title: 'Create Project',
        bodyHtml: `
          <div style="display:flex;align-items:center;gap:14px;margin-bottom:14px;">
            <button type="button" id="hwPickIconBtn" class="hw-proj-icon" style="width:54px;height:54px;border-radius:12px;" aria-label="Website Icon">
              ${window.WAIcons.svg(selectedIcon, 24)}
            </button>
            <div style="flex:1;min-width:0;">
              <div style="font-size:13px;font-weight:600;">Website Icon</div>
              <div style="font-size:12px;color:var(--text-sub);">Tap icon to change</div>
            </div>
          </div>
          <div class="hw-field">
            <label for="hwProjName">Project Name</label>
            <input id="hwProjName" class="hw-input" type="text" value="My Website" maxlength="64" autocomplete="off">
          </div>
          <div class="hw-field" style="margin-bottom:4px;">
            <label>Template</label>
            <div id="tplStrip" class="hw-tpl-strip"></div>
          </div>
        `,
        footerHtml: `
          <button type="button" class="hw-dlg-btn" data-action="import" style="margin-right:auto;">IMPORT PROJECT</button>
          <button type="button" class="hw-dlg-btn" data-action="ok">OK</button>
        `,
        onMount(el, h) {
          const icBtn = el.querySelector('#hwPickIconBtn');
          if (icBtn) {
            const meta = window.WAIcons.getProjectIconMeta(selectedIcon);
            icBtn.style.background = meta.bg;
            icBtn.addEventListener('click', () => {
              openIconPicker(selectedIcon, (next) => {
                selectedIcon = next;
                const m = window.WAIcons.getProjectIconMeta(next);
                icBtn.style.background = m.bg;
                icBtn.innerHTML = window.WAIcons.svg(next, 24);
              });
            });
          }
          renderTemplatesStrip(el);

          el.querySelector('[data-action="import"]')?.addEventListener('click', () => {
            h.close();
            openImportTypeDialog();
          });

          el.querySelector('[data-action="ok"]')?.addEventListener('click', async () => {
            const nameInput = el.querySelector('#hwProjName');
            const name = (nameInput?.value || '').trim();
            if (!name) {
              window.WAUI.toast('Please enter a project name.');
              return;
            }
            const res = await window.WAStorage.call('createProject', {
              name,
              icon: selectedIcon,
              template: selectedTemplate,
              description: ''
            });
            if (!res.ok) {
              window.WAUI.toast(res.error || 'Could not create project.');
              return;
            }
            h.close();
            await refreshState();
            window.WANav.navigate('workspace', { projectName: res.project.name });
          });
        }
      });
    });
  }

  function openGitHubTokenModal(onToken) {
    window.WAUI.openModal({
      title: 'Link to GitHub',
      bodyHtml: `
        <div class="hw-field">
          <label for="hwGhPat">GitHub Personal Access Token</label>
          <input id="hwGhPat" class="hw-input" type="password" placeholder="ghp_..." autocomplete="off">
        </div>
        <p style="font-size:12px;color:var(--text-sub);line-height:1.45;">
          Used as a Bearer token when cloning private GitHub repositories over HTTPS.
        </p>
      `,
      footerHtml: `
        <button type="button" class="hw-dlg-btn" data-action="help" style="margin-right:auto;">HELP</button>
        <button type="button" class="hw-dlg-btn" data-action="ok">OK</button>
      `,
      onMount(el, h) {
        el.querySelector('[data-action="help"]')?.addEventListener('click', () => {
          window.WAStorage.call('openExternalUrl', { url: 'https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens' });
        });
        el.querySelector('[data-action="ok"]')?.addEventListener('click', () => {
          const val = (el.querySelector('#hwGhPat')?.value || '').trim();
          h.close();
          if (typeof onToken === 'function') onToken(val);
        });
      }
    });
  }

  function openCloneGitDialog() {
    ensureStorageReady(() => {
      let savedToken = '';
      window.WAUI.openModal({
        title: 'Clone Git Repository',
        bodyHtml: `
          <button type="button" id="hwLinkGhBtn" class="hw-setting-card" style="margin-bottom:14px;padding:12px 14px;">
            <span class="hw-setting-icon">${window.WAIcons.svg('git', 20)}</span>
            <span class="hw-setting-body">
              <span class="hw-setting-title" style="font-size:14px;">Link to GitHub</span>
              <span class="hw-setting-desc" id="hwGhStatus">Optional: attach Personal Access Token</span>
            </span>
          </button>
          <div class="hw-field">
            <label for="hwGitUser">Username (Optional)</label>
            <input id="hwGitUser" class="hw-input" type="text" placeholder="Optional">
          </div>
          <div class="hw-field">
            <label for="hwGitPass">Password (Optional)</label>
            <input id="hwGitPass" class="hw-input" type="password" placeholder="Optional">
          </div>
          <div class="hw-field">
            <label for="hwGitUri">Remote URI</label>
            <input id="hwGitUri" class="hw-input" type="url" placeholder="https://github.com/owner/repo">
          </div>
          <div class="hw-field">
            <label for="hwGitBranch">Branch: Default is main branch. (Optional)</label>
            <input id="hwGitBranch" class="hw-input" type="text" placeholder="main">
          </div>
          <div class="hw-field" style="margin-bottom:4px;">
            <label for="hwGitDir">Local Project Directory Name</label>
            <input id="hwGitDir" class="hw-input" type="text" placeholder="my-repo">
          </div>
        `,
        footerHtml: `
          <button type="button" class="hw-dlg-btn" data-action="cancel">CANCEL</button>
          <button type="button" class="hw-dlg-btn" data-action="clone">CLONE</button>
        `,
        onMount(el, h) {
          el.querySelector('#hwLinkGhBtn')?.addEventListener('click', () => {
            openGitHubTokenModal((token) => {
              savedToken = token;
              const st = el.querySelector('#hwGhStatus');
              if (st) st.textContent = token ? 'Personal Access Token attached' : 'Optional: attach Personal Access Token';
              const passInput = el.querySelector('#hwGitPass');
              if (passInput && token) passInput.value = token;
            });
          });
          el.querySelector('[data-action="clone"]')?.addEventListener('click', async () => {
            const remoteUri = (el.querySelector('#hwGitUri')?.value || '').trim();
            const localDirName = (el.querySelector('#hwGitDir')?.value || '').trim();
            const branch = (el.querySelector('#hwGitBranch')?.value || '').trim();
            const username = (el.querySelector('#hwGitUser')?.value || '').trim();
            const password = (el.querySelector('#hwGitPass')?.value || '').trim() || savedToken;
            if (!remoteUri || !localDirName) {
              window.WAUI.toast('You must fill all the blanks.');
              return;
            }
            h.close();
            const prog = window.WAUI.progressDialog('Cloning Repository', 'Connecting to GitHub...');
            const off = window.WAStorage.on('cloneProgress', (p) => prog.update(p.percent || 10, p.message || 'Cloning...'));
            const res = await window.WAStorage.call('cloneGitRepo', { remoteUri, branch, localDirName, username, password });
            off();
            prog.close();
            if (!res.ok) {
              window.WAUI.toast(res.error || 'Clone failed.');
              return;
            }
            window.WAUI.toast(`Cloned ${res.projectName}`);
            await refreshState();
            window.WANav.navigate('workspace', { projectName: res.projectName });
          });
          el.querySelector('[data-action="cancel"]')?.addEventListener('click', () => h.close());
        }
      });
    });
  }

  function renderHome(container) {
    const hasProjects = state.projects.length > 0;
    const gridClass = state.projects.length === 1 ? 'hw-project-grid single-row' : 'hw-project-grid';

    container.innerHTML = `
      <div class="hw-home">
        <div class="hw-home-topbar">
          <button type="button" class="hw-icon-btn" id="hwAboutBtn" aria-label="About" data-testid="about_button">
            ${window.WAIcons.svg('info', 24, 1.9)}
          </button>
          <button type="button" class="hw-icon-btn" id="hwSettingsBtn" aria-label="Settings" data-testid="settings_button">
            ${window.WAIcons.svg('settings', 24, 1.9)}
          </button>
        </div>

        <div class="hw-home-hero">
          ${window.WAIcons.hopwebLogo(84)}
          <h1 class="hw-home-title">HopWeb</h1>
        </div>

        <div class="hw-home-actions">
          <button type="button" class="hw-outline-pill" id="hwCreateBtn" data-testid="create_project_button">
            ${window.WAIcons.svg('plus', 20, 2.2)}
            <span data-i18n="create_project">${window.WAI18n.t('create_project')}</span>
          </button>
          <button type="button" class="hw-outline-circle" id="hwGitCloneBtn" aria-label="Clone Git Repository" data-testid="git_clone_button">
            ${window.WAIcons.svg('git', 22, 2)}
          </button>
        </div>

        ${hasProjects ? `
          <div class="hw-home-projects-head">
            <button type="button" class="hw-icon-btn" id="hwAllProjectsBtn" aria-label="Project List" data-testid="project_list_button">
              ${window.WAIcons.svg('arrowRight', 24, 2)}
            </button>
          </div>
          <div class="hw-project-grid-scroll">
            <div class="${gridClass}">
              ${state.projects.map((p) => {
                const meta = window.WAIcons.getProjectIconMeta(p.icon);
                return `
                  <button type="button" class="hw-project-card" data-open-proj="${window.WAUI.escapeHtml(p.name)}">
                    <span class="hw-proj-icon" style="background:${meta.bg};">${window.WAIcons.svg(p.icon || 'globe', 24)}</span>
                    <span class="hw-proj-info">
                      <span class="hw-proj-name" style="display:block;">${window.WAUI.escapeHtml(p.name)}</span>
                      <span class="hw-proj-date" style="display:block;">${window.WAUI.formatDate(p.updatedAt)}</span>
                    </span>
                  </button>
                `;
              }).join('')}
            </div>
          </div>
        ` : `
          <div class="hw-home-empty">${window.WAI18n.t('no_projects')}</div>
        `}
      </div>
    `;

    container.querySelector('#hwAboutBtn')?.addEventListener('click', () => window.WANav.navigate('about'));
    container.querySelector('#hwSettingsBtn')?.addEventListener('click', () => window.WANav.navigate('settings'));
    container.querySelector('#hwCreateBtn')?.addEventListener('click', () => openCreateProjectDialog('base'));
    container.querySelector('#hwGitCloneBtn')?.addEventListener('click', () => openCloneGitDialog());
    container.querySelector('#hwAllProjectsBtn')?.addEventListener('click', () => window.WANav.navigate('projects'));
    container.querySelectorAll('[data-open-proj]').forEach((card) => {
      card.addEventListener('click', () => {
        window.WANav.navigate('workspace', { projectName: card.getAttribute('data-open-proj') });
      });
    });
  }

  function renderIdeaSky(container) {
    const showcase = [
      { id: 'base', title: 'Base Template', desc: 'Minimal HTML5 starter page with UTF-8 meta and mobile viewport ready offline.', tag: 'Offline' },
      { id: 'php', title: 'PHP Template', desc: 'Simple PHP project skeleton ready for editing and external PHP server deployment.', tag: 'Offline' },
      { id: 'bootstrap', title: 'Bootstrap', desc: 'Clean starter structure for Bootstrap 5 layouts and responsive components.', tag: 'Structure' },
      { id: 'material', title: 'MDUI', desc: 'Material Design inspired starter layout and token CSS architecture.', tag: 'Structure' },
      { id: 'vue', title: 'Vue3', desc: 'Organized Vue 3 project directory structure prepared for runtime scripts.', tag: 'Structure' },
      { id: 'threejs', title: 'Three.js', desc: 'Full-screen WebGL canvas starter structure prepared for 3D scenes.', tag: 'Structure' }
    ];

    container.innerHTML = `
      <div class="hw-ideasky">
        <div class="hw-ideasky-brand">
          ${window.WAIcons.ideaSkyLogo(34)}
          <span>ideaSky</span>
        </div>

        <h2 class="hw-ideasky-title">${window.WAI18n.t('recommendations')}</h2>

        <div class="hw-ideasky-scroll">
          ${showcase.map((item) => `
            <div class="hw-ideasky-card" data-create-tpl="${item.id}">
              <div class="hw-ideasky-card-title">${window.WAUI.escapeHtml(item.title)}</div>
              <div class="hw-ideasky-card-desc">${window.WAUI.escapeHtml(item.desc)}</div>
              <div class="hw-ideasky-card-meta">
                <span>${item.tag}</span>
                <span>Create &rarr;</span>
              </div>
            </div>
          `).join('')}
        </div>

        <div class="hw-ideasky-actions">
          <button type="button" class="hw-blue-pill" id="hwIdeaMoreBtn">
            ${window.WAI18n.t('view_more')}
          </button>
          <button type="button" class="hw-blue-pill-icon" id="hwIdeaUploadBtn" aria-label="Upload to ideaSky">
            ${window.WAIcons.svg('upload', 20, 2.2)}
          </button>
        </div>

        <div class="hw-notice-banner blue" style="margin-top:22px;">
          <span class="hw-notice-text">
            Remote ideaSky community service is not connected in this offline clone. Tap any starter above to create a real local project immediately.
          </span>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-create-tpl]').forEach((card) => {
      card.addEventListener('click', () => openCreateProjectDialog(card.getAttribute('data-create-tpl')));
    });
    container.querySelector('#hwIdeaMoreBtn')?.addEventListener('click', () => {
      openMoreTemplatesModal((tpl) => openCreateProjectDialog(tpl));
    });
    container.querySelector('#hwIdeaUploadBtn')?.addEventListener('click', () => {
      window.WAUI.toast('ideaSky remote upload requires the official server. Use Publish → Pack to Compressed File to share a ZIP.');
    });
  }

  window.WAApp = {
    getState: () => state,
    refreshState,
    applyTheme,
    openCreateProjectDialog,
    openCloneGitDialog,
    openImportTypeDialog,
    ensureStorageReady
  };

  window.WANav.register('home', renderHome);
  window.WANav.register('ideasky', renderIdeaSky);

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
    if (activeImportDialog) {
      activeImportDialog.close();
      activeImportDialog = null;
    }
  });

  window.WAStorage.on('importComplete', async (res) => {
    if (activeImportDialog) {
      activeImportDialog.close();
      activeImportDialog = null;
    }
    if (res.ok) {
      window.WAUI.toast(`Imported ${res.projectName}`);
      await refreshState();
      window.WANav.navigate('workspace', { projectName: res.projectName });
    } else if (res.error) {
      window.WAUI.toast(res.error);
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
    if (splashLogo) splashLogo.innerHTML = window.WAIcons.hopwebLogo(92);

    document.querySelectorAll('.hw-nav-item').forEach((btn) => {
      btn.addEventListener('click', () => {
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
        setTimeout(() => splash.remove(), 300);
      }
    }, 520);
  });
})();
