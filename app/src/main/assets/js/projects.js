(function () {
  const { svg, PROJECT_ICONS, getProjectIconMeta, emptyProjectsIllustration } = window.WAIcons;
  const { escapeHtml, formatDate, formatBytes, toast, openModal, confirmDialog, actionSheet } = window.WAUI;
  const { call, haptic } = window.WAStorage;
  const t = (k) => window.WAI18n.t(k);

  const state = {
    searchQuery: '',
    sortBy: 'modified' // 'modified' | 'name'
  };

  function getFilteredProjects() {
    const all = window.WAApp.state.projects || [];
    const q = state.searchQuery.trim().toLowerCase();
    const filtered = q ? all.filter((p) => p.name.toLowerCase().includes(q)) : all.slice();
    if (state.sortBy === 'name') {
      filtered.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
    } else {
      filtered.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    }
    return filtered;
  }

  function renderProjectCard(project, index = 0) {
    const iconMeta = getProjectIconMeta(project.icon);
    const delay = Math.min(index * 45, 270);
    return `
      <div class="project-card anim-stagger" style="--delay:${delay}ms" data-project="${escapeHtml(project.name)}" role="button" tabindex="0" aria-label="Open project ${escapeHtml(project.name)}">
        <div class="project-icon ${iconMeta.tint}">${svg(iconMeta.id, 22, 1.9)}</div>
        <div class="project-info">
          <div class="project-name-row">
            <span class="project-name">${escapeHtml(project.name)}</span>
          </div>
          <div class="project-meta">
            <span class="badge primary">${escapeHtml(project.templateLabel || 'Website')}</span>
            <span>${formatDate(project.updatedAt)}</span>
            ${project.itemCount ? `<span>${project.itemCount} items</span>` : ''}
          </div>
        </div>
        <button class="icon-btn ghost project-more-btn" type="button" data-project="${escapeHtml(project.name)}" aria-label="Project options for ${escapeHtml(project.name)}">
          ${svg('more', 19)}
        </button>
      </div>`;
  }

  function bindProjectCardEvents(container) {
    container.querySelectorAll('.project-card').forEach((card) => {
      const name = card.getAttribute('data-project');
      let pressTimer = null;
      let longPressed = false;

      const clearTimer = () => {
        if (pressTimer) {
          clearTimeout(pressTimer);
          pressTimer = null;
        }
      };

      card.addEventListener('pointerdown', (e) => {
        if (e.target.closest('.project-more-btn')) return;
        longPressed = false;
        pressTimer = setTimeout(() => {
          longPressed = true;
          haptic('medium');
          openProjectMenu(name);
        }, 520);
      });

      card.addEventListener('pointerup', clearTimer);
      card.addEventListener('pointercancel', clearTimer);
      card.addEventListener('pointerleave', clearTimer);
      card.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        clearTimer();
        haptic('medium');
        openProjectMenu(name);
      });

      card.addEventListener('click', (e) => {
        if (e.target.closest('.project-more-btn') || longPressed) return;
        haptic('light');
        window.WANav.navigate('workspace', { name });
      });
    });

    container.querySelectorAll('.project-more-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        haptic('light');
        openProjectMenu(btn.getAttribute('data-project'));
      });
    });
  }

  function openProjectMenu(projectName) {
    actionSheet({
      title: projectName,
      items: [
        {
          label: 'Open Project',
          icon: 'folderOpen',
          onClick: () => window.WANav.navigate('workspace', { name: projectName })
        },
        {
          label: 'Rename Project',
          icon: 'edit',
          onClick: () => openRenameModal(projectName)
        },
        {
          label: 'Duplicate Project',
          icon: 'copy',
          onClick: () => duplicateProjectFlow(projectName)
        },
        {
          label: 'Delete Project',
          icon: 'trash',
          danger: true,
          onClick: () => confirmDeleteProject(projectName)
        }
      ]
    });
  }

  function openRenameModal(oldName) {
    openModal({
      title: 'Rename Project',
      variant: 'center',
      bodyHtml: `
        <div class="field" style="margin-bottom:0">
          <label class="field-label" for="renameInput">New Project Name</label>
          <input id="renameInput" class="text-input" type="text" maxlength="64" value="${escapeHtml(oldName)}" autocomplete="off" />
          <div id="renameError" class="field-error" style="display:none"></div>
          <div class="field-hint">This renames the actual folder inside WA Builder Project.</div>
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-action="cancel">Cancel</button>
        <button type="button" class="btn btn-primary" data-action="save">Rename</button>
      `,
      onMount(el, h) {
        const input = el.querySelector('#renameInput');
        const errEl = el.querySelector('#renameError');
        const saveBtn = el.querySelector('[data-action="save"]');
        setTimeout(() => { input?.focus(); input?.select(); }, 100);

        el.querySelector('[data-action="cancel"]')?.addEventListener('click', () => h.close());
        saveBtn?.addEventListener('click', async () => {
          const newName = input.value.trim();
          saveBtn.disabled = true;
          errEl.style.display = 'none';
          input.classList.remove('error');

          const res = await call('renameProject', { oldName, newName });
          if (!res.ok) {
            input.classList.add('error');
            errEl.textContent = res.error || 'Could not rename project.';
            errEl.style.display = 'block';
            saveBtn.disabled = false;
            haptic('heavy');
            return;
          }
          haptic('success');
          h.close();
          toast(`Renamed to "${newName}"`, 'success');
          await window.WAApp.refreshProjects();
          if (window.WANav.getCurrentRoute() === 'workspace' && window.WANav.getCurrentParams().name === oldName) {
            window.WANav.navigate('workspace', { name: newName }, { replace: true });
          } else {
            window.WANav.rerender();
          }
        });
      }
    });
  }

  async function duplicateProjectFlow(sourceName) {
    toast('Duplicating project files...', 'info', 1800);
    const res = await call('duplicateProject', { name: sourceName });
    if (!res.ok) {
      toast(res.error || 'Duplicate failed.', 'error');
      return;
    }
    haptic('success');
    toast(`Created "${res.project?.name || sourceName + ' Copy'}"`, 'success');
    await window.WAApp.refreshProjects();
    window.WANav.rerender();
  }

  function confirmDeleteProject(projectName) {
    confirmDialog({
      title: 'Delete Project?',
      message: `This will permanently delete "${projectName}" and all files inside its folder in WA Builder Project. This cannot be undone.`,
      confirmText: 'Delete',
      cancelText: 'Cancel',
      danger: true,
      onConfirm: async () => {
        const res = await call('deleteProject', { name: projectName });
        if (!res.ok) {
          toast(res.error || 'Failed to delete project.', 'error');
          return;
        }
        toast(`Deleted "${projectName}"`, 'success');
        await window.WAApp.refreshProjects();
        if (window.WANav.getCurrentRoute() === 'workspace') {
          window.WANav.navigate('projects', {}, { replace: true });
        } else {
          window.WANav.rerender();
        }
      }
    });
  }

  function openImportSheet() {
    if (!window.WAApp.ensureStorageReadyOrPrompt()) return;
    openModal({
      title: 'Import Project',
      variant: 'sheet',
      bodyHtml: `
        <p style="font-size:13.5px;color:var(--text-muted);margin-bottom:14px;line-height:1.5;">
          Imported projects are safely copied into your <strong>WA Builder Project</strong> folder without overwriting existing projects.
        </p>
        <div class="action-list">
          <button type="button" class="setting-card" id="importDirBtn">
            <div class="setting-icon">${svg('folderOpen', 20)}</div>
            <div class="setting-body">
              <div class="setting-title">Website Root Directory</div>
              <div class="setting-desc wrap">Copy an existing folder with nested assets and subfolders</div>
            </div>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>
          <button type="button" class="setting-card" id="importZipBtn">
            <div class="setting-icon">${svg('archive', 20)}</div>
            <div class="setting-body">
              <div class="setting-title">ZIP Archive File</div>
              <div class="setting-desc wrap">Safely extract a zipped website with path protection</div>
            </div>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>
        </div>
      `,
      onMount(el, h) {
        el.querySelector('#importDirBtn')?.addEventListener('click', () => {
          haptic('light');
          h.close();
          call('pickDirectoryImport');
        });
        el.querySelector('#importZipBtn')?.addEventListener('click', () => {
          haptic('light');
          h.close();
          call('pickZipImport');
        });
      }
    });
  }

  function templateIconName(id) {
    const map = { blank: 'code', html_starter: 'globe', bootstrap: 'layers', material: 'palette', vue: 'bolt', threejs: 'cube' };
    return map[id] || 'code';
  }

  function openCreateProjectModal() {
    if (!window.WAApp.ensureStorageReadyOrPrompt()) return;

    const templates = window.WAApp.state.templates || [];
    let selectedTemplate = window.WAApp.state.settings.defaultTemplate || 'html_starter';
    if (!templates.some((tpl) => tpl.id === selectedTemplate)) {
      selectedTemplate = templates[0]?.id || 'html_starter';
    }
    let selectedIcon = 'globe';

    openModal({
      title: 'Create Project',
      variant: 'sheet',
      bodyHtml: `
        <div class="field">
          <label class="field-label" for="projNameInput">Project Name</label>
          <input id="projNameInput" class="text-input" type="text" maxlength="64" placeholder="e.g. Portfolio Website" autocomplete="off" />
          <div id="projNameError" class="field-error" style="display:none"></div>
          <div class="field-hint">Stored at WA Builder Project/&lt;Project Name&gt;/</div>
        </div>

        <div class="field">
          <label class="field-label">Project Icon</label>
          <div class="icon-picker-grid" id="iconPicker">
            ${PROJECT_ICONS.map(
              (item) => `
              <button type="button" class="icon-choice ${item.id === selectedIcon ? 'selected' : ''}" data-icon-id="${item.id}" aria-label="${item.label} icon">
                ${svg(item.id, 21)}
              </button>`
            ).join('')}
          </div>
        </div>

        <div class="field">
          <label class="field-label">Project Template</label>
          <div class="template-grid" id="templateGrid">
            ${templates
              .map(
                (tpl) => `
                <button type="button" class="template-card ${tpl.id === selectedTemplate ? 'selected' : ''}" data-template-id="${escapeHtml(tpl.id)}">
                  <div class="template-card-icon">${svg(templateIconName(tpl.id), 19)}</div>
                  <div class="template-card-body">
                    <div class="template-card-head">
                      <span class="template-card-name">${escapeHtml(tpl.label)}</span>
                      ${tpl.offlineReady
                        ? '<span class="badge success">Offline Ready</span>'
                        : '<span class="badge warning">Structure Only</span>'}
                    </div>
                    <div class="template-card-desc">${escapeHtml(tpl.description)}</div>
                    ${tpl.requiresDepsNote ? `<div class="template-dep-note">${escapeHtml(tpl.requiresDepsNote)}</div>` : ''}
                  </div>
                </button>`
              )
              .join('')}
          </div>
        </div>

        <div class="field" style="margin-bottom:4px">
          <label class="field-label" for="projDescInput">Description <span style="font-weight:500;color:var(--text-subtle)">(Optional)</span></label>
          <textarea id="projDescInput" class="text-area" maxlength="180" placeholder="Short note about your project..."></textarea>
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn btn-soft" data-action="import">${svg('upload', 17)}<span>Import</span></button>
        <button type="button" class="btn btn-primary" style="flex:1" data-action="create">${svg('plus', 18)}<span>Create Project</span></button>
      `,
      onMount(el, h) {
        const nameInput = el.querySelector('#projNameInput');
        const descInput = el.querySelector('#projDescInput');
        const errEl = el.querySelector('#projNameError');
        const createBtn = el.querySelector('[data-action="create"]');

        setTimeout(() => nameInput?.focus(), 140);

        el.querySelectorAll('.icon-choice').forEach((btn) => {
          btn.addEventListener('click', () => {
            haptic('light');
            selectedIcon = btn.getAttribute('data-icon-id');
            el.querySelectorAll('.icon-choice').forEach((b) => b.classList.toggle('selected', b === btn));
          });
        });

        el.querySelectorAll('.template-card').forEach((card) => {
          card.addEventListener('click', () => {
            haptic('light');
            selectedTemplate = card.getAttribute('data-template-id');
            el.querySelectorAll('.template-card').forEach((c) => c.classList.toggle('selected', c === card));
          });
        });

        el.querySelector('[data-action="import"]')?.addEventListener('click', () => {
          haptic('light');
          h.close();
          openImportSheet();
        });

        const clearError = () => {
          errEl.style.display = 'none';
          nameInput.classList.remove('error');
        };
        nameInput?.addEventListener('input', clearError);

        createBtn?.addEventListener('click', async () => {
          const name = nameInput.value.trim();
          const description = descInput.value.trim();
          clearError();

          if (!name) {
            nameInput.classList.add('error');
            errEl.textContent = 'Please enter a project name.';
            errEl.style.display = 'block';
            nameInput.focus();
            haptic('heavy');
            return;
          }

          createBtn.disabled = true;
          createBtn.innerHTML = `<div class="spinner" style="width:18px;height:18px;border-color:rgba(255,255,255,0.35);border-top-color:#fff;"></div><span>Creating...</span>`;

          const res = await call('createProject', {
            name,
            icon: selectedIcon,
            template: selectedTemplate,
            description
          });

          if (!res.ok) {
            nameInput.classList.add('error');
            errEl.textContent = res.error || 'Could not create project.';
            errEl.style.display = 'block';
            createBtn.disabled = false;
            createBtn.innerHTML = `${svg('plus', 18)}<span>Create Project</span>`;
            haptic('heavy');
            if (res.needsStorage) {
              h.close();
              window.WAApp.openStorageSetupModal();
            }
            return;
          }

          haptic('success');
          h.close();
          toast(`Created "${res.project.name}"`, 'success');
          await window.WAApp.refreshProjects();
          window.WANav.navigate('workspace', { name: res.project.name });
        });
      }
    });
  }

  function renderProjectsScreen(container) {
    const layout = window.WAApp.state.settings.listLayout || 'comfortable';
    const filtered = getFilteredProjects();
    const total = (window.WAApp.state.projects || []).length;

    container.innerHTML = `
      <header class="page-header">
        <div class="page-header-left">
          <div class="page-icon-badge">${svg('projects', 22)}</div>
          <div>
            <h1 class="page-title">${escapeHtml(t('all_projects'))}</h1>
            <p class="page-subtitle">${total} ${total === 1 ? 'project' : 'projects'} in WA Builder Project</p>
          </div>
        </div>
        <button class="icon-btn" id="btnRefreshProjects" type="button" aria-label="Refresh projects">
          ${svg('refresh', 19)}
        </button>
      </header>

      <div class="toolbar">
        <div class="search-box">
          <span class="search-box-icon">${svg('search', 18)}</span>
          <input id="projectSearchInput" class="search-input" type="search" placeholder="${escapeHtml(t('search_projects'))}" value="${escapeHtml(state.searchQuery)}" />
          ${state.searchQuery ? `<button class="icon-btn ghost" id="clearSearchBtn" type="button" style="width:40px;height:40px" aria-label="Clear search">${svg('x', 17)}</button>` : ''}
        </div>

        <div class="filter-row">
          <div class="chip-group">
            <button type="button" class="chip ${state.sortBy === 'modified' ? 'active' : ''}" data-sort="modified">
              ${svg('sort', 15)}<span>${escapeHtml(t('sort_modified'))}</span>
            </button>
            <button type="button" class="chip ${state.sortBy === 'name' ? 'active' : ''}" data-sort="name">
              <span>${escapeHtml(t('sort_name'))}</span>
            </button>
          </div>
          <div class="chip-group">
            <button type="button" class="icon-btn" id="btnLayoutToggle" style="width:42px;height:42px" aria-label="Toggle list density">
              ${svg(layout === 'compact' ? 'grid' : 'list', 18)}
            </button>
            <button type="button" class="btn btn-primary btn-sm" id="btnProjectsNew">
              ${svg('plus', 16)}<span>New</span>
            </button>
          </div>
        </div>
      </div>

      <div id="projectsListHost">
        ${filtered.length > 0
          ? `<div class="project-list ${layout === 'compact' ? 'compact' : ''}">${filtered.map((p, i) => renderProjectCard(p, i)).join('')}</div>`
          : `<div class="empty-state">
              <div class="empty-art">${emptyProjectsIllustration()}</div>
              <h3 class="empty-title">${state.searchQuery ? 'No matching projects' : escapeHtml(t('empty_title'))}</h3>
              <p class="empty-desc">${state.searchQuery ? `No projects match "${escapeHtml(state.searchQuery)}".` : escapeHtml(t('empty_desc'))}</p>
              <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;">
                ${state.searchQuery
                  ? `<button type="button" class="btn btn-secondary" id="resetSearchBtn">Clear Search</button>`
                  : `<button type="button" class="btn btn-primary" id="emptyCreateBtn">${svg('plus', 18)}<span>${escapeHtml(t('create_first'))}</span></button>
                     <button type="button" class="btn btn-secondary" id="emptyImportBtn">${svg('upload', 17)}<span>${escapeHtml(t('import_project'))}</span></button>`}
              </div>
            </div>`}
      </div>
    `;

    const updateListOnly = () => {
      const host = container.querySelector('#projectsListHost');
      if (!host) return;
      const list = getFilteredProjects();
      const dens = window.WAApp.state.settings.listLayout || 'comfortable';
      host.innerHTML = list.length > 0
        ? `<div class="project-list ${dens === 'compact' ? 'compact' : ''}">${list.map((p, i) => renderProjectCard(p, i)).join('')}</div>`
        : `<div class="empty-state">
            <h3 class="empty-title">No matching projects</h3>
            <p class="empty-desc">Try another keyword or clear your filter.</p>
          </div>`;
      bindProjectCardEvents(host);
    };

    bindProjectCardEvents(container);

    const searchInput = container.querySelector('#projectSearchInput');
    searchInput?.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      updateListOnly();
    });

    container.querySelector('#clearSearchBtn')?.addEventListener('click', () => {
      state.searchQuery = '';
      renderProjectsScreen(container);
    });
    container.querySelector('#resetSearchBtn')?.addEventListener('click', () => {
      state.searchQuery = '';
      renderProjectsScreen(container);
    });

    container.querySelectorAll('[data-sort]').forEach((chip) => {
      chip.addEventListener('click', () => {
        haptic('light');
        state.sortBy = chip.getAttribute('data-sort');
        renderProjectsScreen(container);
      });
    });

    container.querySelector('#btnLayoutToggle')?.addEventListener('click', async () => {
      haptic('light');
      const next = (window.WAApp.state.settings.listLayout === 'compact') ? 'comfortable' : 'compact';
      await window.WAApp.updateSettings({ listLayout: next });
      renderProjectsScreen(container);
    });

    container.querySelector('#btnRefreshProjects')?.addEventListener('click', async () => {
      haptic('light');
      await window.WAApp.refreshProjects();
      toast('Project list refreshed', 'info', 1600);
      renderProjectsScreen(container);
    });

    container.querySelector('#btnProjectsNew')?.addEventListener('click', () => {
      haptic('light');
      openCreateProjectModal();
    });
    container.querySelector('#emptyCreateBtn')?.addEventListener('click', () => {
      haptic('light');
      openCreateProjectModal();
    });
    container.querySelector('#emptyImportBtn')?.addEventListener('click', () => {
      haptic('light');
      openImportSheet();
    });
  }

  async function renderWorkspaceScreen(container, params) {
    const projectName = params?.name || '';
    container.innerHTML = `
      <header class="top-bar">
        <button class="icon-btn" id="wsBackBtn" type="button" aria-label="Back">${svg('chevronLeft', 21)}</button>
        <div class="top-bar-title" style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(projectName)}</div>
        <button class="icon-btn" id="wsMoreBtn" type="button" aria-label="Project options">${svg('more', 19)}</button>
      </header>
      <div class="loading-center"><div class="spinner lg"></div><span>Loading project files...</span></div>
    `;
    container.querySelector('#wsBackBtn')?.addEventListener('click', () => window.WANav.back());
    container.querySelector('#wsMoreBtn')?.addEventListener('click', () => openProjectMenu(projectName));

    const res = await call('getProjectDetails', { name: projectName });
    if (!res.ok) {
      container.innerHTML = `
        <header class="top-bar">
          <button class="icon-btn" id="wsBackBtn" type="button" aria-label="Back">${svg('chevronLeft', 21)}</button>
          <div class="top-bar-title">Project</div>
          <div style="width:48px"></div>
        </header>
        <div class="empty-state">
          <h3 class="empty-title">Could not open project</h3>
          <p class="empty-desc">${escapeHtml(res.error || 'Directory was not found on storage.')}</p>
          <button class="btn btn-primary" id="wsGoBack">Back to Projects</button>
        </div>
      `;
      container.querySelector('#wsBackBtn')?.addEventListener('click', () => window.WANav.back());
      container.querySelector('#wsGoBack')?.addEventListener('click', () => window.WANav.navigate('projects'));
      return;
    }

    const p = res.project;
    const files = res.files || [];
    const iconMeta = getProjectIconMeta(p.icon);
    const totalBytes = files.reduce((acc, f) => acc + (f.isDirectory ? 0 : (f.size || 0)), 0);

    container.innerHTML = `
      <header class="top-bar">
        <button class="icon-btn" id="wsBackBtn" type="button" aria-label="Back">${svg('chevronLeft', 21)}</button>
        <div class="top-bar-title" style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">Workspace</div>
        <button class="icon-btn" id="wsMoreBtn" type="button" aria-label="Project options">${svg('more', 19)}</button>
      </header>

      <section class="workspace-hero">
        <div class="workspace-hero-top">
          <div class="project-icon ${iconMeta.tint}" style="width:52px;height:52px;border-radius:16px;">${svg(iconMeta.id, 25)}</div>
          <div style="flex:1;min-width:0;">
            <h1 style="font-size:19px;font-weight:800;letter-spacing:-0.02em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(p.name)}</h1>
            <p style="font-size:12.5px;color:var(--text-muted);margin-top:2px;">${escapeHtml(p.folderPath)}</p>
          </div>
        </div>
        ${p.description ? `<p style="margin-top:12px;font-size:13.5px;color:var(--text-secondary);line-height:1.5;">${escapeHtml(p.description)}</p>` : ''}
        <div class="workspace-meta-grid">
          <div class="meta-tile">
            <div class="meta-tile-label">Template</div>
            <div class="meta-tile-val">${escapeHtml(p.templateLabel || 'Custom')}</div>
          </div>
          <div class="meta-tile">
            <div class="meta-tile-label">Entries</div>
            <div class="meta-tile-val">${files.length}</div>
          </div>
          <div class="meta-tile">
            <div class="meta-tile-label">Size</div>
            <div class="meta-tile-val">${formatBytes(totalBytes)}</div>
          </div>
        </div>
      </section>

      <div class="info-box" style="margin-bottom:16px">
        <span class="info-box-icon">${svg('info', 18)}</span>
        <span>These are real files saved in your device storage via Android SAF. Tap any text file to inspect or edit it.</span>
      </div>

      <div class="section-header" style="margin-top:4px">
        <span class="section-title">Project Files</span>
        <span class="badge">${formatDate(p.updatedAt)}</span>
      </div>

      <div class="file-tree">
        ${files.length === 0
          ? `<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:13px;">Empty project directory</div>`
          : files
              .map(
                (f) => `
                <button type="button" class="file-row" data-path="${escapeHtml(f.path)}" data-dir="${f.isDirectory}" style="padding-left:${14 + (f.depth || 0) * 18}px">
                  <span class="file-row-icon ${f.isDirectory ? 'folder' : ''}">${svg(f.isDirectory ? 'folder' : 'file', 18)}</span>
                  <span class="file-row-name">${escapeHtml(f.name)}</span>
                  <span class="file-row-size">${f.isDirectory ? 'Folder' : formatBytes(f.size)}</span>
                </button>`
              )
              .join('')}
      </div>
    `;

    container.querySelector('#wsBackBtn')?.addEventListener('click', () => window.WANav.back());
    container.querySelector('#wsMoreBtn')?.addEventListener('click', () => openProjectMenu(p.name));

    container.querySelectorAll('.file-row').forEach((row) => {
      if (row.getAttribute('data-dir') === 'true') return;
      row.addEventListener('click', async () => {
        haptic('light');
        const relPath = row.getAttribute('data-path');
        const resPreview = await call('readFilePreview', { projectName: p.name, path: relPath });
        if (!resPreview.ok) {
          toast(resPreview.error || 'Could not read file.', 'error');
          return;
        }
        if (resPreview.binary) {
          openModal({
            title: resPreview.name,
            variant: 'center',
            bodyHtml: `<p style="color:var(--text-secondary);font-size:13.5px;">Binary file (${formatBytes(resPreview.size)}). Preview is available for text, HTML, CSS, JS, JSON, and Markdown files.</p>`,
            footerHtml: `<button type="button" class="btn btn-primary" data-close="1">Close</button>`,
            onMount: (el, h) => el.querySelector('[data-close]')?.addEventListener('click', () => h.close())
          });
          return;
        }
        openModal({
          title: relPath,
          variant: 'sheet',
          bodyHtml: `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;font-size:12px;color:var(--text-muted);">
              <span>Read-only inspection • ${formatBytes(resPreview.size)}</span>
              ${resPreview.truncated ? '<span class="badge warning">Truncated</span>' : '<span class="badge success">UTF-8</span>'}
            </div>
            <pre class="code-preview">${escapeHtml(resPreview.content || '(Empty file)')}</pre>
          `
        });
      });
    });
  }

  window.WAProjects = {
    renderProjectCard,
    bindProjectCardEvents,
    openCreateProjectModal,
    openImportSheet,
    renderProjectsScreen,
    renderWorkspaceScreen
  };
})();
