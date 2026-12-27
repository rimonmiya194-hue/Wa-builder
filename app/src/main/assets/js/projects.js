(function () {
  let keyword = '';

  function openSearchDialog(onApply) {
    window.WAUI.openModal({
      title: 'Search',
      bodyHtml: `
        <div class="hw-field" style="margin-bottom:4px;">
          <label for="hwProjSearchInput">Input Keyword of Project Name</label>
          <input id="hwProjSearchInput" class="hw-input" type="text" value="${window.WAUI.escapeHtml(keyword)}" autofocus>
        </div>
      `,
      footerHtml: `
        <button type="button" class="hw-dlg-btn" data-action="clear">CLEAR</button>
        <button type="button" class="hw-dlg-btn" data-action="ok">OK</button>
      `,
      onMount(el, h) {
        const input = el.querySelector('#hwProjSearchInput');
        el.querySelector('[data-action="clear"]')?.addEventListener('click', () => {
          keyword = '';
          h.close();
          onApply();
        });
        el.querySelector('[data-action="ok"]')?.addEventListener('click', () => {
          keyword = (input?.value || '').trim();
          h.close();
          onApply();
        });
      }
    });
  }

  function openProjectMenu(project, anchorEl, rerender) {
    window.WAUI.showPopupMenu(anchorEl, [
      {
        label: 'Open',
        onClick: () => window.WANav.navigate('workspace', { projectName: project.name })
      },
      {
        label: 'Rename',
        onClick: () => {
          window.WAUI.openModal({
            title: 'Rename',
            bodyHtml: `
              <div class="hw-field">
                <label for="hwRenameProj">Project Name</label>
                <input id="hwRenameProj" class="hw-input" type="text" value="${window.WAUI.escapeHtml(project.name)}">
              </div>
            `,
            footerHtml: `
              <button type="button" class="hw-dlg-btn" data-action="cancel">CANCEL</button>
              <button type="button" class="hw-dlg-btn" data-action="ok">OK</button>
            `,
            onMount(el, h) {
              el.querySelector('[data-action="cancel"]')?.addEventListener('click', () => h.close());
              el.querySelector('[data-action="ok"]')?.addEventListener('click', async () => {
                const next = (el.querySelector('#hwRenameProj')?.value || '').trim();
                const res = await window.WAStorage.call('renameProject', { oldName: project.name, newName: next });
                if (!res.ok) {
                  window.WAUI.toast(res.error || 'Rename failed.');
                  return;
                }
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
          window.WAUI.confirmDialog({
            title: 'Delete',
            message: `Do you want to delete "${project.name}"?`,
            confirmText: 'DELETE',
            danger: true,
            onConfirm: async () => {
              const res = await window.WAStorage.call('deleteProject', { name: project.name });
              if (!res.ok) {
                window.WAUI.toast(res.error || 'Delete failed.');
                return;
              }
              await window.WAApp.refreshState();
              rerender();
            }
          });
        }
      }
    ]);
  }

  function renderProjectList(container) {
    const all = window.WAApp.getState().projects || [];
    const filtered = keyword
      ? all.filter((p) => p.name.toLowerCase().includes(keyword.toLowerCase()))
      : all;

    container.innerHTML = `
      <div class="hw-page">
        <div class="hw-back-row">
          <button type="button" class="hw-icon-btn" id="hwPlBack" aria-label="Back">
            ${window.WAIcons.svg('arrowLeft', 24)}
          </button>
        </div>

        <div class="hw-big-header">
          <span class="hw-big-header-icon">${window.WAIcons.svg('list', 32, 2.2)}</span>
          <h1 class="hw-big-header-title">${window.WAI18n.t('project_list')}</h1>
        </div>

        <button type="button" class="hw-search-pill" id="hwPlSearchBtn" data-testid="project_search_pill">
          ${window.WAIcons.svg('search', 19)}
          <span>${keyword ? window.WAUI.escapeHtml(keyword) : window.WAI18n.t('search')}</span>
        </button>

        ${filtered.length === 0 ? `
          <div class="hw-home-empty">${keyword ? 'No matching projects.' : window.WAI18n.t('no_projects')}</div>
        ` : `
          <div class="hw-project-list">
            ${filtered.map((p) => {
              const meta = window.WAIcons.getProjectIconMeta(p.icon);
              return `
                <div class="hw-project-row" data-proj-row="${window.WAUI.escapeHtml(p.name)}">
                  <span class="hw-proj-icon" style="background:${meta.bg};">${window.WAIcons.svg(p.icon || 'globe', 24)}</span>
                  <div class="hw-proj-info">
                    <div class="hw-proj-name">${window.WAUI.escapeHtml(p.name)}</div>
                    <div class="hw-proj-date">${window.WAUI.formatDate(p.updatedAt)}</div>
                  </div>
                  <button type="button" class="hw-icon-btn" data-proj-more="${window.WAUI.escapeHtml(p.name)}" aria-label="More options">
                    ${window.WAIcons.svg('more', 20)}
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </div>
    `;

    container.querySelector('#hwPlBack')?.addEventListener('click', () => window.WANav.back());
    container.querySelector('#hwPlSearchBtn')?.addEventListener('click', () => {
      openSearchDialog(() => renderProjectList(container));
    });
    container.querySelectorAll('[data-proj-row]').forEach((row) => {
      row.addEventListener('click', (e) => {
        if (e.target.closest('[data-proj-more]')) return;
        window.WANav.navigate('workspace', { projectName: row.getAttribute('data-proj-row') });
      });
    });
    container.querySelectorAll('[data-proj-more]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const name = btn.getAttribute('data-proj-more');
        const p = all.find((x) => x.name === name);
        if (p) openProjectMenu(p, btn, () => renderProjectList(container));
      });
    });
  }

  window.WANav.register('projects', renderProjectList);
})();
