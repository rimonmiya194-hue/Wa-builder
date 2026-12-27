(function () {
  const { svg, getProjectIconMeta, fileTypeIcon, fileTypeMeta } = window.WAIcons;
  const { escapeHtml, formatDate, formatBytes, toast, openModal, confirmDialog, actionSheet } = window.WAUI;
  const { call, haptic } = window.WAStorage;

  const state = {
    projectName: '',
    project: null,
    files: [],
    expanded: new Set(),
    searchQuery: '',
    sortBy: 'name', // 'name' | 'type' | 'modified'
    multiSelect: false,
    selected: new Set(),
    clipboard: null // { projectName, paths: [], isMove: boolean }
  };

  const expandedByProject = new Map();

  function getExpandedSet(projectName) {
    if (!expandedByProject.has(projectName)) {
      expandedByProject.set(projectName, new Set());
    }
    return expandedByProject.get(projectName);
  }

  function parentOf(relPath) {
    const idx = relPath.lastIndexOf('/');
    return idx === -1 ? '' : relPath.slice(0, idx);
  }

  function buildTree(entries) {
    const byParent = new Map();
    const ensure = (k) => {
      if (!byParent.has(k)) byParent.set(k, []);
      return byParent.get(k);
    };
    ensure('');
    for (const f of entries) {
      const p = parentOf(f.path);
      ensure(p).push(f);
    }

    const comparator = (a, b) => {
      if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
      if (state.sortBy === 'modified') {
        return (b.lastModified || 0) - (a.lastModified || 0);
      }
      if (state.sortBy === 'type') {
        const ea = fileTypeMeta(a.name, a.isDirectory).label;
        const eb = fileTypeMeta(b.name, b.isDirectory).label;
        const c = ea.localeCompare(eb);
        if (c !== 0) return c;
      }
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    };

    byParent.forEach((arr) => arr.sort(comparator));
    return byParent;
  }

  function flattenVisible(entries, expandedSet, searchQuery) {
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      return entries
        .filter((f) => f.name.toLowerCase().includes(q) || f.path.toLowerCase().includes(q))
        .sort((a, b) => {
          if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
          return a.path.localeCompare(b.path, undefined, { sensitivity: 'base' });
        })
        .map((f) => ({ item: f, depth: 0, showPath: true }));
    }

    const tree = buildTree(entries);
    const out = [];
    const walk = (parentPath, depth) => {
      const children = tree.get(parentPath) || [];
      for (const child of children) {
        out.push({ item: child, depth, showPath: false });
        if (child.isDirectory && expandedSet.has(child.path)) {
          walk(child.path, depth + 1);
        }
      }
    };
    walk('', 0);
    return out;
  }

  function getActiveTargetFolder() {
    if (state.selected.size === 1) {
      const only = Array.from(state.selected)[0];
      const match = state.files.find((f) => f.path === only);
      if (match?.isDirectory) return match.path;
      return parentOf(only);
    }
    return '';
  }

  function defaultContentForExt(fileName) {
    const ext = fileName.toLowerCase().split('.').pop();
    if (ext === 'html' || ext === 'htm') {
      return `<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n  <title>${fileName.replace(/\.[^.]+$/, '')}</title>\n</head>\n<body>\n  \n</body>\n</html>\n`;
    }
    if (ext === 'css' || ext === 'scss') return `/* Stylesheet */\n\n`;
    if (ext === 'js' || ext === 'ts') return `// Script\n\n`;
    if (ext === 'json') return `{\n  \n}\n`;
    if (ext === 'php') return `<?php\n\n`;
    if (ext === 'md') return `# ${fileName.replace(/\.[^.]+$/, '')}\n\n`;
    return '';
  }

  async function reloadFiles(container) {
    const res = await call('getProjectDetails', { name: state.projectName });
    if (!res.ok) {
      toast(res.error || 'Could not load project files.', 'error');
      return false;
    }
    state.project = res.project;
    state.files = res.files || [];
    // Prune deleted paths from selection
    const validPaths = new Set(state.files.map((f) => f.path));
    for (const sel of Array.from(state.selected)) {
      if (!validPaths.has(sel)) state.selected.delete(sel);
    }
    renderContent(container);
    return true;
  }

  function openCreateFileModal(container, defaultParent = '') {
    let targetParent = defaultParent;
    openModal({
      title: 'Create New File',
      variant: 'center',
      bodyHtml: `
        <div class="field">
          <label class="field-label" for="fmNewFileName">File Name</label>
          <input id="fmNewFileName" class="text-input" type="text" placeholder="e.g. about.html" maxlength="100" autocomplete="off" />
          <div id="fmNewFileErr" class="field-error" style="display:none"></div>
          <div class="fm-ext-chips">
            ${['.html', '.css', '.js', '.json', '.php', '.md', '.txt', '.svg'].map((ext) =>
              `<button type="button" class="fm-ext-chip" data-ext="${ext}">${ext}</button>`
            ).join('')}
          </div>
          <div class="field-hint" style="margin-top:8px">Folder: <strong>/${escapeHtml(targetParent || 'project root')}</strong></div>
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-action="cancel">Cancel</button>
        <button type="button" class="btn btn-primary" data-action="create">Create</button>
      `,
      onMount(el, h) {
        const input = el.querySelector('#fmNewFileName');
        const errEl = el.querySelector('#fmNewFileErr');
        setTimeout(() => input?.focus(), 100);

        el.querySelectorAll('.fm-ext-chip').forEach((chip) => {
          chip.addEventListener('click', () => {
            haptic('light');
            const ext = chip.getAttribute('data-ext');
            const cur = input.value.trim();
            if (!cur) {
              input.value = `new-file${ext}`;
            } else {
              const stem = cur.replace(/\.[^./]+$/, '');
              input.value = `${stem}${ext}`;
            }
            input.focus();
          });
        });

        const attemptCreate = async (overwrite = false) => {
          const name = input.value.trim();
          errEl.style.display = 'none';
          input.classList.remove('error');
          if (!name) {
            errEl.textContent = 'Enter a file name.';
            errEl.style.display = 'block';
            input.classList.add('error');
            return;
          }
          const res = await call('createFile', {
            projectName: state.projectName,
            parentPath: targetParent,
            fileName: name,
            content: defaultContentForExt(name),
            overwrite
          });
          if (!res.ok) {
            if (res.exists && !overwrite) {
              h.close();
              confirmDialog({
                title: 'Overwrite File?',
                message: `"${name}" already exists in this folder. Replace it with a new file?`,
                confirmText: 'Overwrite',
                danger: true,
                onConfirm: async () => {
                  const ow = await call('createFile', {
                    projectName: state.projectName,
                    parentPath: targetParent,
                    fileName: name,
                    content: defaultContentForExt(name),
                    overwrite: true
                  });
                  if (!ow.ok) {
                    toast(ow.error || 'Could not overwrite file.', 'error');
                    return;
                  }
                  toast(`Created "${name}"`, 'success');
                  if (targetParent) state.expanded.add(targetParent);
                  await reloadFiles(container);
                }
              });
              return;
            }
            errEl.textContent = res.error || 'Could not create file.';
            errEl.style.display = 'block';
            input.classList.add('error');
            haptic('heavy');
            return;
          }
          haptic('success');
          h.close();
          if (targetParent) state.expanded.add(targetParent);
          toast(`Created "${res.name}"`, 'success');
          await reloadFiles(container);
          window.WANav.navigate('editor', { projectName: state.projectName, path: res.path });
        };

        el.querySelector('[data-action="cancel"]')?.addEventListener('click', () => h.close());
        el.querySelector('[data-action="create"]')?.addEventListener('click', () => attemptCreate(false));
      }
    });
  }

  function openCreateFolderModal(container, defaultParent = '') {
    openModal({
      title: 'Create New Folder',
      variant: 'center',
      bodyHtml: `
        <div class="field" style="margin-bottom:0">
          <label class="field-label" for="fmNewFolderName">Folder Name</label>
          <input id="fmNewFolderName" class="text-input" type="text" placeholder="e.g. components" maxlength="80" autocomplete="off" />
          <div id="fmNewFolderErr" class="field-error" style="display:none"></div>
          <div class="field-hint">Location: <strong>/${escapeHtml(defaultParent || 'project root')}</strong></div>
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-action="cancel">Cancel</button>
        <button type="button" class="btn btn-primary" data-action="create">Create Folder</button>
      `,
      onMount(el, h) {
        const input = el.querySelector('#fmNewFolderName');
        const errEl = el.querySelector('#fmNewFolderErr');
        setTimeout(() => input?.focus(), 100);
        el.querySelector('[data-action="cancel"]')?.addEventListener('click', () => h.close());
        el.querySelector('[data-action="create"]')?.addEventListener('click', async () => {
          const name = input.value.trim();
          errEl.style.display = 'none';
          const res = await call('createFolder', {
            projectName: state.projectName,
            parentPath: defaultParent,
            folderName: name
          });
          if (!res.ok) {
            errEl.textContent = res.error || 'Could not create folder.';
            errEl.style.display = 'block';
            input.classList.add('error');
            haptic('heavy');
            return;
          }
          haptic('success');
          h.close();
          if (defaultParent) state.expanded.add(defaultParent);
          toast(`Folder "${res.name}" created`, 'success');
          await reloadFiles(container);
        });
      }
    });
  }

  function openRenameItemModal(container, item) {
    openModal({
      title: `Rename ${item.isDirectory ? 'Folder' : 'File'}`,
      variant: 'center',
      bodyHtml: `
        <div class="field" style="margin-bottom:0">
          <label class="field-label" for="fmRenameInput">New Name</label>
          <input id="fmRenameInput" class="text-input" type="text" value="${escapeHtml(item.name)}" maxlength="100" autocomplete="off" />
          <div id="fmRenameErr" class="field-error" style="display:none"></div>
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-action="cancel">Cancel</button>
        <button type="button" class="btn btn-primary" data-action="save">Rename</button>
      `,
      onMount(el, h) {
        const input = el.querySelector('#fmRenameInput');
        const errEl = el.querySelector('#fmRenameErr');
        setTimeout(() => {
          input?.focus();
          const dot = item.isDirectory ? -1 : item.name.lastIndexOf('.');
          if (dot > 0) input?.setSelectionRange(0, dot);
          else input?.select();
        }, 100);
        el.querySelector('[data-action="cancel"]')?.addEventListener('click', () => h.close());
        el.querySelector('[data-action="save"]')?.addEventListener('click', async () => {
          const newName = input.value.trim();
          errEl.style.display = 'none';
          const res = await call('renameItem', {
            projectName: state.projectName,
            path: item.path,
            newName
          });
          if (!res.ok) {
            errEl.textContent = res.error || 'Could not rename.';
            errEl.style.display = 'block';
            haptic('heavy');
            return;
          }
          haptic('success');
          h.close();
          toast(`Renamed to "${res.name}"`, 'success');
          window.WAEditor?.notifyItemRenamed?.(state.projectName, item.path, res.newPath);
          await reloadFiles(container);
        });
      }
    });
  }

  function confirmDeleteItems(container, paths) {
    if (!paths.length) return;
    const msg = paths.length === 1
      ? `Delete "${paths[0]}" from project storage? This cannot be undone.`
      : `Delete ${paths.length} selected items from project storage? This cannot be undone.`;
    confirmDialog({
      title: paths.length === 1 ? 'Delete Item?' : `Delete ${paths.length} Items?`,
      message: msg,
      confirmText: 'Delete',
      danger: true,
      onConfirm: async () => {
        const res = await call('deleteItems', { projectName: state.projectName, paths });
        if (!res.ok) {
          toast(res.error || 'Delete failed.', 'error');
          return;
        }
        state.selected.clear();
        state.multiSelect = false;
        window.WAEditor?.notifyItemsDeleted?.(state.projectName, paths);
        toast(`Deleted ${res.deletedCount} item${res.deletedCount === 1 ? '' : 's'}`, 'success');
        await reloadFiles(container);
      }
    });
  }

  function openItemActions(container, item) {
    const items = [];
    if (!item.isDirectory) {
      items.push({
        label: 'Open in Editor',
        icon: 'code',
        onClick: () => window.WANav.navigate('editor', { projectName: state.projectName, path: item.path })
      });
    } else {
      items.push({
        label: 'New File Inside',
        icon: 'filePlus',
        onClick: () => openCreateFileModal(container, item.path)
      });
      items.push({
        label: 'New Folder Inside',
        icon: 'folderPlus',
        onClick: () => openCreateFolderModal(container, item.path)
      });
      if (state.clipboard && state.clipboard.projectName === state.projectName) {
        items.push({
          label: `Paste ${state.clipboard.paths.length} Item(s) Here`,
          icon: 'clipboard',
          onClick: () => executePaste(container, item.path)
        });
      }
    }
    items.push(
      { label: 'Rename', icon: 'edit', onClick: () => openRenameItemModal(container, item) },
      {
        label: 'Duplicate',
        icon: 'copy',
        onClick: async () => {
          const res = await call('duplicateItem', { projectName: state.projectName, path: item.path });
          if (!res.ok) { toast(res.error || 'Duplicate failed.', 'error'); return; }
          toast(`Created "${res.name}"`, 'success');
          await reloadFiles(container);
        }
      },
      {
        label: 'Copy',
        icon: 'clipboard',
        onClick: () => {
          state.clipboard = { projectName: state.projectName, paths: [item.path], isMove: false };
          toast(`Copied "${item.name}". Choose destination folder and tap Paste.`, 'info', 2400);
          renderContent(container);
        }
      },
      {
        label: 'Move (Cut)',
        icon: 'scissors',
        onClick: () => {
          state.clipboard = { projectName: state.projectName, paths: [item.path], isMove: true };
          toast(`Ready to move "${item.name}". Choose destination folder and tap Paste.`, 'info', 2400);
          renderContent(container);
        }
      },
      {
        label: 'Delete',
        icon: 'trash',
        danger: true,
        onClick: () => confirmDeleteItems(container, [item.path])
      }
    );

    actionSheet({ title: item.name, items });
  }

  async function executePaste(container, destFolder = '') {
    const clip = state.clipboard;
    if (!clip || clip.projectName !== state.projectName || !clip.paths.length) return;
    const res = await call('pasteItems', {
      projectName: state.projectName,
      sourcePaths: clip.paths,
      destFolder,
      isMove: clip.isMove,
      overwrite: false
    });
    if (!res.ok) {
      toast(res.error || 'Paste failed.', 'error', 3400);
      return;
    }
    if (res.conflicts && res.conflicts.length > 0) {
      toast(`Skipped ${res.conflicts.length} existing item(s) to avoid overwrite.`, 'info', 3400);
    } else {
      toast(`${clip.isMove ? 'Moved' : 'Copied'} ${res.processed} item(s).`, 'success');
    }
    if (clip.isMove) state.clipboard = null;
    if (destFolder) state.expanded.add(destFolder);
    await reloadFiles(container);
  }

  function renderBinaryInfoModal(item) {
    openModal({
      title: item.name,
      variant: 'center',
      bodyHtml: `
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;">
          ${fileTypeIcon(item.name, false, 20)}
          <div>
            <div style="font-size:14px;font-weight:700;">${escapeHtml(item.name)}</div>
            <div style="font-size:12px;color:var(--text-muted);">${escapeHtml(fileTypeMeta(item.name).label)} • ${formatBytes(item.size)}</div>
          </div>
        </div>
        <p style="font-size:13px;color:var(--text-secondary);line-height:1.5;">
          This file format is binary and cannot be edited as source code. You can still rename, move, duplicate, or delete it here.
        </p>
      `,
      footerHtml: `<button type="button" class="btn btn-primary" data-close="1">Close</button>`,
      onMount: (el, h) => el.querySelector('[data-close]')?.addEventListener('click', () => h.close())
    });
  }

  function openProjectHeaderMenu(container) {
    const pName = state.projectName;
    actionSheet({
      title: pName,
      items: [
        { label: 'New File', icon: 'filePlus', onClick: () => openCreateFileModal(container, '') },
        { label: 'New Folder', icon: 'folderPlus', onClick: () => openCreateFolderModal(container, '') },
        { label: 'Open Code Editor', icon: 'code', onClick: () => openFirstEditableFile() },
        { label: 'Multi-Select Items', icon: 'checkSquare', onClick: () => { state.multiSelect = !state.multiSelect; state.selected.clear(); renderContent(container); } },
        { label: 'Refresh Directory', icon: 'refresh', onClick: () => reloadFiles(container) },
        { label: 'Editor Settings', icon: 'sliders', onClick: () => window.WANav.navigate('settings') }
      ]
    });
  }

  function openFirstEditableFile() {
    const index = state.files.find((f) => !f.isDirectory && f.name.toLowerCase() === 'index.html');
    const firstFile = index || state.files.find((f) => !f.isDirectory && !['png', 'jpg', 'jpeg', 'gif', 'webp', 'ico'].includes((f.name.split('.').pop() || '').toLowerCase()));
    if (firstFile) {
      window.WANav.navigate('editor', { projectName: state.projectName, path: firstFile.path });
    } else {
      window.WANav.navigate('editor', { projectName: state.projectName, path: '' });
    }
  }

  function renderRowsHtml() {
    const visible = flattenVisible(state.files, state.expanded, state.searchQuery);
    if (visible.length === 0) {
      return `
        <div style="padding:32px 18px;text-align:center;color:var(--text-muted);font-size:13px;">
          ${state.searchQuery ? `No files match "${escapeHtml(state.searchQuery)}".` : 'This project folder is empty. Tap New File or New Folder to start.'}
        </div>`;
    }

    return visible.map(({ item, depth, showPath }) => {
      const isSel = state.selected.has(item.path);
      const isExp = state.expanded.has(item.path);
      const meta = fileTypeMeta(item.name, item.isDirectory);
      const indentPx = 10 + Math.min(depth, 5) * 18;
      const metaLine = item.isDirectory
        ? (showPath ? `${item.path} • Folder` : 'Folder')
        : `${showPath ? item.path + ' • ' : ''}${meta.label} • ${formatBytes(item.size)} • ${formatDate(item.lastModified)}`;

      return `
        <div class="fm-row ${isSel ? 'selected' : ''}" data-path="${escapeHtml(item.path)}" data-dir="${item.isDirectory}" style="padding-left:${indentPx}px" role="button" tabindex="0" aria-label="${escapeHtml(item.name)}">
          ${state.multiSelect
            ? `<span class="fm-check">${svg(isSel ? 'checkSquare' : 'square', 20)}</span>`
            : item.isDirectory
              ? `<span class="fm-chevron ${isExp ? 'expanded' : ''}">${svg('chevronRight', 16)}</span>`
              : `<span style="width:14px;flex-shrink:0;"></span>`}
          ${fileTypeIcon(item.name, item.isDirectory, 18)}
          <div class="fm-row-main">
            <span class="fm-row-name">${escapeHtml(item.name)}</span>
            <span class="fm-row-meta">${escapeHtml(metaLine)}</span>
          </div>
          ${!state.multiSelect
            ? `<button type="button" class="icon-btn ghost fm-more-btn" data-path="${escapeHtml(item.path)}" aria-label="Options for ${escapeHtml(item.name)}">${svg('more', 18)}</button>`
            : ''}
        </div>`;
    }).join('');
  }

  function bindRowEvents(container) {
    container.querySelectorAll('.fm-row').forEach((row) => {
      const relPath = row.getAttribute('data-path');
      const item = state.files.find((f) => f.path === relPath);
      if (!item) return;

      row.addEventListener('click', (e) => {
        if (e.target.closest('.fm-more-btn')) return;
        haptic('light');
        if (state.multiSelect) {
          if (state.selected.has(item.path)) state.selected.delete(item.path);
          else state.selected.add(item.path);
          renderContent(container);
          return;
        }
        if (item.isDirectory) {
          if (state.expanded.has(item.path)) state.expanded.delete(item.path);
          else state.expanded.add(item.path);
          const listHost = container.querySelector('#fmListCard');
          if (listHost) {
            listHost.innerHTML = renderRowsHtml();
            bindRowEvents(container);
          }
        } else {
          const ext = (item.name.split('.').pop() || '').toLowerCase();
          if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'ico', 'bmp', 'zip', 'pdf', 'mp3', 'mp4', 'woff', 'woff2', 'ttf'].includes(ext)) {
            renderBinaryInfoModal(item);
          } else {
            window.WANav.navigate('editor', { projectName: state.projectName, path: item.path });
          }
        }
      });

      row.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        haptic('medium');
        openItemActions(container, item);
      });
    });

    container.querySelectorAll('.fm-more-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        haptic('light');
        const relPath = btn.getAttribute('data-path');
        const item = state.files.find((f) => f.path === relPath);
        if (item) openItemActions(container, item);
      });
    });
  }

  function renderContent(container) {
    const p = state.project;
    if (!p) return;
    const iconMeta = getProjectIconMeta(p.icon);
    const totalBytes = state.files.reduce((acc, f) => acc + (f.isDirectory ? 0 : (f.size || 0)), 0);
    const clip = state.clipboard && state.clipboard.projectName === state.projectName ? state.clipboard : null;

    container.innerHTML = `
      <header class="top-bar">
        <button class="icon-btn" id="fmBackBtn" type="button" aria-label="Back">${svg('chevronLeft', 21)}</button>
        <div class="top-bar-title" style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(p.name)}</div>
        <button class="icon-btn" id="fmEditorBtn" type="button" aria-label="Open editor">${svg('code', 20)}</button>
        <button class="icon-btn" id="fmMoreBtn" type="button" aria-label="More options">${svg('more', 19)}</button>
      </header>

      <section class="workspace-hero" style="padding:14px 16px;margin-bottom:12px;">
        <div class="workspace-hero-top">
          <div class="project-icon ${iconMeta.tint}" style="width:44px;height:44px;border-radius:13px;">${svg(iconMeta.id, 22)}</div>
          <div style="flex:1;min-width:0;">
            <h1 style="font-size:17px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(p.name)}</h1>
            <p style="font-size:11.5px;color:var(--text-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${state.files.length} items • ${formatBytes(totalBytes)} • ${escapeHtml(p.templateLabel || 'Website')}</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="fmOpenIdeBtn">${svg('code', 15)}<span>Code</span></button>
        </div>
      </section>

      <div class="fm-action-bar">
        <button type="button" class="btn btn-secondary btn-sm" id="fmNewFileBtn">${svg('filePlus', 16)}<span>New File</span></button>
        <button type="button" class="btn btn-secondary btn-sm" id="fmNewFolderBtn">${svg('folderPlus', 16)}<span>New Folder</span></button>
        <button type="button" class="btn ${state.multiSelect ? 'btn-primary' : 'btn-secondary'} btn-sm" id="fmSelectModeBtn">${svg('checkSquare', 16)}<span>${state.multiSelect ? 'Done' : 'Select'}</span></button>
        <button type="button" class="btn btn-secondary btn-sm" id="fmRefreshBtn">${svg('refresh', 15)}<span>Refresh</span></button>
      </div>

      ${clip ? `
        <div class="fm-clipboard-banner">
          <span style="display:flex;color:var(--primary)">${svg(clip.isMove ? 'scissors' : 'clipboard', 18)}</span>
          <div class="fm-clipboard-info">${clip.isMove ? 'Move' : 'Copy'} ${clip.paths.length} item(s)</div>
          <button type="button" class="btn btn-primary btn-sm" id="fmPasteRootBtn">Paste Root</button>
          <button type="button" class="icon-btn ghost" id="fmCancelClipBtn" aria-label="Cancel clipboard">${svg('x', 17)}</button>
        </div>` : ''}

      ${state.multiSelect ? `
        <div class="fm-select-bar">
          <span style="font-size:12.5px;font-weight:700;">${state.selected.size} selected</span>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-sm" id="fmSelAllBtn">All</button>
            <button type="button" class="btn btn-secondary btn-sm" id="fmSelCopyBtn" ${state.selected.size === 0 ? 'disabled' : ''}>Copy</button>
            <button type="button" class="btn btn-secondary btn-sm" id="fmSelMoveBtn" ${state.selected.size === 0 ? 'disabled' : ''}>Move</button>
            <button type="button" class="btn btn-danger btn-sm" id="fmSelDelBtn" ${state.selected.size === 0 ? 'disabled' : ''}>Delete</button>
          </div>
        </div>` : ''}

      <div class="toolbar" style="margin-bottom:10px;">
        <div class="search-box">
          <span class="search-box-icon">${svg('search', 17)}</span>
          <input id="fmSearchInput" class="search-input" type="search" placeholder="Search files and folders..." value="${escapeHtml(state.searchQuery)}" />
          ${state.searchQuery ? `<button class="icon-btn ghost" id="fmClearSearch" type="button" aria-label="Clear">${svg('x', 16)}</button>` : ''}
        </div>
        <div class="chip-group">
          <button type="button" class="chip ${state.sortBy === 'name' ? 'active' : ''}" data-fm-sort="name">Name</button>
          <button type="button" class="chip ${state.sortBy === 'type' ? 'active' : ''}" data-fm-sort="type">Type</button>
          <button type="button" class="chip ${state.sortBy === 'modified' ? 'active' : ''}" data-fm-sort="modified">Modified</button>
        </div>
      </div>

      <div class="fm-tree-card" id="fmListCard">
        ${renderRowsHtml()}
      </div>
    `;

    container.querySelector('#fmBackBtn')?.addEventListener('click', () => window.WANav.back());
    container.querySelector('#fmEditorBtn')?.addEventListener('click', () => { haptic('light'); openFirstEditableFile(); });
    container.querySelector('#fmOpenIdeBtn')?.addEventListener('click', () => { haptic('light'); openFirstEditableFile(); });
    container.querySelector('#fmMoreBtn')?.addEventListener('click', () => { haptic('light'); openProjectHeaderMenu(container); });

    container.querySelector('#fmNewFileBtn')?.addEventListener('click', () => { haptic('light'); openCreateFileModal(container, getActiveTargetFolder()); });
    container.querySelector('#fmNewFolderBtn')?.addEventListener('click', () => { haptic('light'); openCreateFolderModal(container, getActiveTargetFolder()); });
    container.querySelector('#fmSelectModeBtn')?.addEventListener('click', () => {
      haptic('light');
      state.multiSelect = !state.multiSelect;
      if (!state.multiSelect) state.selected.clear();
      renderContent(container);
    });
    container.querySelector('#fmRefreshBtn')?.addEventListener('click', async () => {
      haptic('light');
      await reloadFiles(container);
      toast('Files refreshed', 'info', 1400);
    });

    container.querySelector('#fmPasteRootBtn')?.addEventListener('click', () => executePaste(container, ''));
    container.querySelector('#fmCancelClipBtn')?.addEventListener('click', () => {
      state.clipboard = null;
      renderContent(container);
    });

    container.querySelector('#fmSelAllBtn')?.addEventListener('click', () => {
      if (state.selected.size === state.files.length) state.selected.clear();
      else state.files.forEach((f) => state.selected.add(f.path));
      renderContent(container);
    });
    container.querySelector('#fmSelCopyBtn')?.addEventListener('click', () => {
      state.clipboard = { projectName: state.projectName, paths: Array.from(state.selected), isMove: false };
      state.multiSelect = false;
      state.selected.clear();
      toast('Items copied. Open a folder menu or tap Paste Root.', 'info', 2600);
      renderContent(container);
    });
    container.querySelector('#fmSelMoveBtn')?.addEventListener('click', () => {
      state.clipboard = { projectName: state.projectName, paths: Array.from(state.selected), isMove: true };
      state.multiSelect = false;
      state.selected.clear();
      toast('Items ready to move. Choose destination and tap Paste.', 'info', 2600);
      renderContent(container);
    });
    container.querySelector('#fmSelDelBtn')?.addEventListener('click', () => {
      confirmDeleteItems(container, Array.from(state.selected));
    });

    container.querySelector('#fmSearchInput')?.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      const listHost = container.querySelector('#fmListCard');
      if (listHost) {
        listHost.innerHTML = renderRowsHtml();
        bindRowEvents(container);
      }
    });
    container.querySelector('#fmClearSearch')?.addEventListener('click', () => {
      state.searchQuery = '';
      renderContent(container);
    });

    container.querySelectorAll('[data-fm-sort]').forEach((chip) => {
      chip.addEventListener('click', () => {
        haptic('light');
        state.sortBy = chip.getAttribute('data-fm-sort');
        renderContent(container);
      });
    });

    bindRowEvents(container);
  }

  async function renderFileManagerScreen(container, params) {
    const projectName = params?.name || '';
    if (state.projectName !== projectName) {
      state.projectName = projectName;
      state.searchQuery = '';
      state.multiSelect = false;
      state.selected.clear();
      state.expanded = getExpandedSet(projectName);
    }

    container.innerHTML = `
      <header class="top-bar">
        <button class="icon-btn" id="fmLoadBackBtn" type="button" aria-label="Back">${svg('chevronLeft', 21)}</button>
        <div class="top-bar-title" style="flex:1">${escapeHtml(projectName)}</div>
        <div style="width:48px"></div>
      </header>
      <div class="loading-center"><div class="spinner lg"></div><span>Loading project files...</span></div>
    `;
    container.querySelector('#fmLoadBackBtn')?.addEventListener('click', () => window.WANav.back());

    const res = await call('getProjectDetails', { name: projectName });
    if (!res.ok) {
      container.innerHTML = `
        <header class="top-bar">
          <button class="icon-btn" id="fmErrBackBtn" type="button" aria-label="Back">${svg('chevronLeft', 21)}</button>
          <div class="top-bar-title">Project</div>
          <div style="width:48px"></div>
        </header>
        <div class="empty-state">
          <h3 class="empty-title">Could not open project</h3>
          <p class="empty-desc">${escapeHtml(res.error || 'Directory was not found on storage.')}</p>
          <button type="button" class="btn btn-primary" id="fmGoProjects">Back to Projects</button>
        </div>`;
      container.querySelector('#fmErrBackBtn')?.addEventListener('click', () => window.WANav.back());
      container.querySelector('#fmGoProjects')?.addEventListener('click', () => window.WANav.navigate('projects'));
      return;
    }

    state.project = res.project;
    state.files = res.files || [];
    renderContent(container);
  }

  window.WAFileManager = {
    renderFileManagerScreen
  };
})();
