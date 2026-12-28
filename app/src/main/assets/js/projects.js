(function () {
  const { svg, getProjectIconMeta } = window.WAIcons;
  const { escapeHtml, formatDate, openModal, confirmDialog, showPopupMenu, toast } = window.WAUI;
  const { call, haptic } = window.WAStorage;

  let keyword = '';
  let sortMode = 'recent';
  let viewMode = 'list'; // 'list' | 'grid'

  function openProjectMenu(project, anchorEl, rerender) {
    showPopupMenu(anchorEl, [
      { label: 'Open Workspace', onClick: () => window.WANav.navigate('workspace', { projectName: project.name }) },
      { label: 'Live Preview', onClick: () => window.WANav.navigate('preview', { projectName: project.name, entryPath: 'index.html' }) },
      { label: 'Build Signed APK', onClick: () => window.WANav.navigate('apkbuilder', { projectName: project.name }) },
      { label: 'Open Terminal', onClick: () => window.WANav.navigate('terminal', { projectName: project.name }) },
      { label: 'Export ZIP', onClick: () => window.WATools.openExportZipModal(project.name) },
      {
        label: 'Duplicate',
        onClick: async () => {
          const res = await call('duplicateProject', { name: project.name });
          if (!res.ok) { toast(res.error || 'Duplicate failed.'); return; }
          await window.WAApp.refreshState();
          toast('Project duplicated.');
          rerender();
        }
      },
      {
        label: 'Rename',
        onClick: () => {
          openModal({
            title: 'Rename Project',
            bodyHtml: `<div class="hw-field" style="margin-bottom:0;"><label for="plRenameIn">New Project Name</label><input id="plRenameIn" class="hw-input" type="text" value="${escapeHtml(project.name)}"></div>`,
            footerHtml: `<button type="button" class="hw-dlg-btn" data-action="cancel">CANCEL</button><button type="button" class="hw-dlg-btn" data-action="ok">RENAME</button>`,
            onMount(el, h) {
              el.querySelector('[data-action="cancel"]')?.addEventListener('click', () => h.close());
              el.querySelector('[data-action="ok"]')?.addEventListener('click', async () => {
                const next = (el.querySelector('#plRenameIn')?.value || '').trim();
                const res = await call('renameProject', { oldName: project.name, newName: next });
                if (!res.ok) { toast(res.error || 'Rename failed.'); return; }
                h.close();
                await window.WAApp.refreshState();
                rerender();
              });
            }
          });
        }
      },
      {
        label: 'Delete',
        danger: true,
        onClick: () => {
          confirmDialog({
            title: 'Delete Project',
            message: `Permanently delete "${project.name}" and all its files?`,
            confirmText: 'DELETE',
            danger: true,
            onConfirm: async () => {
              const res = await call('deleteProject', { name: project.name });
              if (!res.ok) { toast(res.error || 'Delete failed.'); return; }
              await window.WAApp.refreshState();
              rerender();
            }
          });
        }
      }
    ]);
  }

  function renderProjectList(container) {
    const all = (window.WAApp.getState().projects || []).slice();
    let filtered = keyword
      ? all.filter((p) => p.name.toLowerCase().includes(keyword.toLowerCase()))
      : all;

    if (sortMode === 'name') filtered.sort((a, b) => a.name.localeCompare(b.name));
    else if (sortMode === 'template') filtered.sort((a, b) => (a.template || '').localeCompare(b.template || ''));
    else filtered.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

    container.innerHTML = `
      <header class="page-header">
        <div class="page-header-left">
          <div class="page-icon-badge">${svg('projects', 21)}</div>
          <div>
            <h1 class="page-title">Projects</h1>
            <p class="page-subtitle">${all.length} saved in WA Builder Project</p>
          </div>
        </div>
        <div style="display:flex;gap:6px;align-items:center;">
          <button class="icon-btn" id="plViewToggle" type="button" aria-label="Toggle View">${svg(viewMode === 'list' ? 'grid' : 'list', 19)}</button>
          <button class="btn btn-primary btn-sm" id="plNewBtn" type="button" data-testid="projects_new_button">${svg('plus', 16)}<span>New</span></button>
        </div>
      </header>

      <div class="search-box">
        <span class="search-box-icon">${svg('search', 18)}</span>
        <input id="plSearchInput" class="search-input" type="search" placeholder="Search projects..." value="${escapeHtml(keyword)}">
        ${keyword ? `<button type="button" class="icon-btn" id="plClearSearch" style="width:32px;height:32px;min-width:32px;min-height:32px;">${svg('x', 16)}</button>` : ''}
      </div>

      <div class="chip-group" style="margin-bottom:12px;">
        <button type="button" class="chip ${sortMode === 'recent' ? 'active' : ''}" data-sort="recent">Recent</button>
        <button type="button" class="chip ${sortMode === 'name' ? 'active' : ''}" data-sort="name">A–Z</button>
        <button type="button" class="chip ${sortMode === 'template' ? 'active' : ''}" data-sort="template">Kit</button>
        <button type="button" class="chip" id="plTplChip">${svg('sparkles', 13)}<span>Templates</span></button>
        <button type="button" class="chip" id="plImportChip">${svg('upload', 13)}<span>Import</span></button>
      </div>

      ${filtered.length === 0 ? `
        <div class="empty-state">
          <img class="empty-art" src="img/empty_workspace.jpg" alt="">
          <h3 class="empty-title">${keyword ? 'No matching projects' : 'No projects yet'}</h3>
          <p class="empty-desc">${keyword ? 'Try a different keyword.' : 'Start with a blank site, choose from 12 offline templates, or import a ZIP.'}</p>
          <div style="display:flex;gap:8px;justify-content:center;">
            <button type="button" class="btn btn-primary btn-sm" id="plEmptyCreate">${svg('plus', 16)}<span>New Project</span></button>
            <button type="button" class="btn btn-secondary btn-sm" id="plEmptyTpl">${svg('sparkles', 15)}<span>Templates</span></button>
          </div>
        </div>
      ` : `
        <div class="${viewMode === 'grid' ? 'proj-card-grid' : 'proj-card-list'}">
          ${filtered.map((p) => {
            const meta = getProjectIconMeta(p.icon);
            return `
              <div class="proj-card" data-proj-row="${escapeHtml(p.name)}">
                <div class="proj-card-top">
                  <span class="hw-proj-icon" style="background:${meta.bg};">${svg(p.icon || 'globe', 22)}</span>
                  <div class="proj-card-info">
                    <div class="proj-card-name">${escapeHtml(p.name)}</div>
                    <div class="proj-card-meta">
                      <span class="badge primary">${escapeHtml((p.template || 'base').toUpperCase())}</span>
                      ${viewMode === 'list' ? `<span>${formatDate(p.updatedAt)}</span>` : ''}
                    </div>
                  </div>
                  <button type="button" class="icon-btn" data-proj-more="${escapeHtml(p.name)}" aria-label="More options" style="width:36px;height:36px;min-width:36px;min-height:36px;">${svg('more', 18)}</button>
                </div>
                <div class="proj-card-actions">
                  <button type="button" class="btn btn-secondary btn-sm" data-p-open="${escapeHtml(p.name)}">${svg('code', 14)}<span>Files</span></button>
                  <button type="button" class="btn btn-secondary btn-sm" data-p-pv="${escapeHtml(p.name)}">${svg('play', 13)}<span>Run</span></button>
                  <button type="button" class="btn btn-secondary btn-sm" data-p-apk="${escapeHtml(p.name)}" style="color:var(--primary);">${svg('android', 14)}<span>APK</span></button>
                  ${viewMode === 'list' ? `<button type="button" class="btn btn-secondary btn-sm" data-p-zip="${escapeHtml(p.name)}">${svg('download', 14)}<span>ZIP</span></button>` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `}
    `;

    container.querySelector('#plViewToggle')?.addEventListener('click', () => {
      haptic('light');
      viewMode = viewMode === 'list' ? 'grid' : 'list';
      renderProjectList(container);
    });
    container.querySelector('#plNewBtn')?.addEventListener('click', () => window.WAApp.openCreateProjectDialog('base'));
    container.querySelector('#plEmptyCreate')?.addEventListener('click', () => window.WAApp.openCreateProjectDialog('base'));
    container.querySelector('#plEmptyTpl')?.addEventListener('click', () => window.WANav.navigate('templates'));
    container.querySelector('#plTplChip')?.addEventListener('click', () => window.WANav.navigate('templates'));
    container.querySelector('#plImportChip')?.addEventListener('click', () => window.WAApp.openImportTypeDialog());

    const sInput = container.querySelector('#plSearchInput');
    sInput?.addEventListener('input', (e) => {
      keyword = e.target.value || '';
      renderProjectList(container);
      const next = container.querySelector('#plSearchInput');
      if (next) { next.focus(); next.setSelectionRange(keyword.length, keyword.length); }
    });
    container.querySelector('#plClearSearch')?.addEventListener('click', () => { keyword = ''; renderProjectList(container); });
    container.querySelectorAll('[data-sort]').forEach((chip) => {
      chip.addEventListener('click', () => { haptic('light'); sortMode = chip.getAttribute('data-sort'); renderProjectList(container); });
    });

    container.querySelectorAll('[data-proj-row]').forEach((row) => {
      row.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        window.WANav.navigate('workspace', { projectName: row.getAttribute('data-proj-row') });
      });
    });
    container.querySelectorAll('[data-proj-more]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const p = all.find((x) => x.name === btn.getAttribute('data-proj-more'));
        if (p) openProjectMenu(p, btn, () => renderProjectList(container));
      });
    });
    container.querySelectorAll('[data-p-open]').forEach((b) => b.addEventListener('click', () => window.WANav.navigate('workspace', { projectName: b.getAttribute('data-p-open') })));
    container.querySelectorAll('[data-p-pv]').forEach((b) => b.addEventListener('click', () => window.WANav.navigate('preview', { projectName: b.getAttribute('data-p-pv'), entryPath: 'index.html' })));
    container.querySelectorAll('[data-p-apk]').forEach((b) => b.addEventListener('click', () => window.WANav.navigate('apkbuilder', { projectName: b.getAttribute('data-p-apk') })));
    container.querySelectorAll('[data-p-zip]').forEach((b) => b.addEventListener('click', () => window.WATools.openExportZipModal(b.getAttribute('data-p-zip'))));
  }

  window.WANav.register('projects', renderProjectList);
  window.WAProjects = {
    openImportSheet: () => window.WAApp.openImportTypeDialog()
  };
})();
