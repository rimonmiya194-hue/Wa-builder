(function () {
  const { svg, fileTypeIcon } = window.WAIcons;
  const { escapeHtml, formatDate, formatBytes, openModal, confirmDialog, actionSheet, showPopupMenu, toast } = window.WAUI;
  const { call, on, haptic } = window.WAStorage;

  let activeProject = '';
  let currentFolder = '';
  let allFiles = [];
  let searchOpen = false;
  let searchText = '';
  let clipboard = null;
  let serverUrl = '';

  const IMAGE_EXT = /\.(png|jpe?g|webp|gif|svg|ico)$/i;

  function parentOf(p) {
    const idx = p.lastIndexOf('/');
    return idx === -1 ? '' : p.slice(0, idx);
  }

  function directChildren(files, folder) {
    return files
      .filter((f) => parentOf(f.path) === folder)
      .sort((a, b) => (a.isDirectory === b.isDirectory ? a.name.localeCompare(b.name) : a.isDirectory ? -1 : 1));
  }

  async function loadProject(projectName) {
    const res = await call('getProjectDetails', { name: projectName });
    if (!res.ok) { toast(res.error || 'Could not open project.'); return false; }
    allFiles = Array.isArray(res.files) ? res.files : [];
    return true;
  }

  async function openImagePreview(projectName, file) {
    const res = await call('readFileDataUrl', { projectName, path: file.path });
    if (!res.ok) { toast(res.error || 'Could not load image.'); return; }
    openModal({
      title: file.name,
      bodyHtml: `
        <div class="img-preview-box">
          <img src="${res.dataUrl}" alt="${escapeHtml(file.name)}">
        </div>
        <div style="display:flex;justify-content:space-between;margin-top:10px;font-size:12px;color:var(--text-sub);">
          <span>${escapeHtml(res.mime || 'image')}</span>
          <span>${formatBytes(res.sizeBytes)}</span>
        </div>
      `,
      footerHtml: `<button type="button" class="hw-dlg-btn" data-action="close">CLOSE</button>`,
      onMount(el, h) { el.querySelector('[data-action="close"]')?.addEventListener('click', () => h.close()); }
    });
  }

  function defaultStarterFor(fileName) {
    const ext = fileName.split('.').pop().toLowerCase();
    if (ext === 'html' || ext === 'htm') return '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n  <title>Page</title>\n</head>\n<body>\n  \n</body>\n</html>\n';
    if (ext === 'css') return '/* Styles */\nbody {\n  margin: 0;\n}\n';
    if (ext === 'js') return '// JavaScript\n';
    if (ext === 'php') return '<?php\n  echo "Hello World!";\n?>\n';
    if (ext === 'json') return '{\n  \n}\n';
    if (ext === 'xml') return '<?xml version="1.0" encoding="utf-8"?>\n<root>\n</root>\n';
    return '';
  }

  async function toggleServer(projectName, paint) {
    if (serverUrl) {
      await call('stopServer');
      serverUrl = '';
      toast('Local server stopped.');
      paint();
      return;
    }
    const preferredPort = window.WAApp.getState().settings.previewPreferredPort || 45267;
    const srv = await call('startServer', { projectName, port: preferredPort });
    if (srv.ok) { serverUrl = srv.url; toast(`Local server live: ${srv.url}`); paint(); }
    else toast(srv.error || 'Could not start local server.');
  }

  function openCreateEntryModal(projectName, rerender) {
    openModal({
      title: 'Create File or Folder',
      bodyHtml: `
        <div class="hw-field">
          <label for="hwEntryType">Type</label>
          <select id="hwEntryType" class="hw-select">
            <option value="file">File</option>
            <option value="folder">Folder</option>
          </select>
        </div>
        <div class="hw-field" style="margin-bottom:4px;">
          <label for="hwEntryName">Name (e.g. about.html, style.css, app.js)</label>
          <input id="hwEntryName" class="hw-input" type="text" placeholder="newfile.html" autofocus>
        </div>
      `,
      footerHtml: `
        <button type="button" class="hw-dlg-btn" data-action="cancel">CANCEL</button>
        <button type="button" class="hw-dlg-btn" data-action="ok">CREATE</button>
      `,
      onMount(el, h) {
        el.querySelector('[data-action="cancel"]')?.addEventListener('click', () => h.close());
        el.querySelector('[data-action="ok"]')?.addEventListener('click', async () => {
          const type = el.querySelector('#hwEntryType')?.value || 'file';
          const name = (el.querySelector('#hwEntryName')?.value || '').trim();
          if (!name) { toast('Please enter a name.'); return; }
          const res = type === 'folder'
            ? await call('createFolder', { projectName, parentPath: currentFolder, folderName: name })
            : await call('createFile', { projectName, parentPath: currentFolder, fileName: name, content: defaultStarterFor(name) });
          if (!res.ok) { toast(res.error || 'Creation failed.'); return; }
          h.close();
          await loadProject(projectName);
          rerender();
        });
      }
    });
  }

  function openFileMenu(entry, anchorEl, rerender) {
    const items = [];
    if (!entry.isDirectory) {
      if (IMAGE_EXT.test(entry.name)) {
        items.push({ label: 'Preview Image', onClick: () => openImagePreview(activeProject, entry) });
      }
      items.push({
        label: 'Edit in CodeMirror',
        onClick: () => window.WANav.navigate('editor', { projectName: activeProject, filePath: entry.path })
      });
      items.push({
        label: 'Open with Other Apps',
        onClick: async () => {
          const res = await call('openFileExternal', { projectName: activeProject, path: entry.path });
          if (!res.ok) toast(res.error || 'No compatible app found.');
        }
      });
    }
    items.push(
      {
        label: 'Duplicate',
        onClick: async () => {
          const res = await call('duplicateItem', { projectName: activeProject, path: entry.path });
          if (!res.ok) { toast(res.error || 'Duplicate failed.'); return; }
          await loadProject(activeProject);
          rerender();
        }
      },
      {
        label: 'Rename',
        onClick: () => {
          openModal({
            title: 'Rename',
            bodyHtml: `<div class="hw-field" style="margin-bottom:0;"><label for="hwRenameFile">New Name</label><input id="hwRenameFile" class="hw-input" type="text" value="${escapeHtml(entry.name)}"></div>`,
            footerHtml: `<button type="button" class="hw-dlg-btn" data-action="cancel">CANCEL</button><button type="button" class="hw-dlg-btn" data-action="ok">RENAME</button>`,
            onMount(el, h) {
              el.querySelector('[data-action="cancel"]')?.addEventListener('click', () => h.close());
              el.querySelector('[data-action="ok"]')?.addEventListener('click', async () => {
                const newName = (el.querySelector('#hwRenameFile')?.value || '').trim();
                const res = await call('renameItem', { projectName: activeProject, path: entry.path, newName });
                if (!res.ok) { toast(res.error || 'Rename failed.'); return; }
                h.close();
                await loadProject(activeProject);
                rerender();
              });
            }
          });
        }
      },
      { label: 'Move', onClick: () => { clipboard = { mode: 'move', path: entry.path }; toast('Open target folder and tap PASTE.'); rerender(); } },
      { label: 'Copy', onClick: () => { clipboard = { mode: 'copy', path: entry.path }; toast('Open target folder and tap PASTE.'); rerender(); } },
      { label: 'Copy Path', onClick: async () => { try { await navigator.clipboard.writeText(entry.path); } catch (_e) {} toast(`Copied: ${entry.path}`); } },
      {
        label: 'Delete',
        danger: true,
        onClick: () => {
          confirmDialog({
            title: 'Delete Item',
            message: `Permanently delete "${entry.name}"?`,
            confirmText: 'DELETE',
            danger: true,
            onConfirm: async () => {
              const res = await call('deleteItems', { projectName: activeProject, paths: [entry.path] });
              if (!res.ok) { toast(res.error || 'Delete failed.'); return; }
              await loadProject(activeProject);
              rerender();
            }
          });
        }
      }
    );
    showPopupMenu(anchorEl, items);
  }

  function renderWorkspace(container, params = {}) {
    const projectName = params.projectName || activeProject;
    if (!projectName) { window.WANav.navigate('home', {}, { replace: true }); return; }
    if (projectName !== activeProject) {
      activeProject = projectName;
      currentFolder = '';
      searchOpen = false;
      searchText = '';
    }

    const paint = () => {
      const visible = searchText
        ? allFiles.filter((f) => f.name.toLowerCase().includes(searchText.toLowerCase()))
        : directChildren(allFiles, currentFolder);
      const segments = currentFolder ? currentFolder.split('/') : [];
      const totalSize = allFiles.reduce((s, f) => s + (f.isDirectory ? 0 : (Number(f.size) || 0)), 0);

      container.innerHTML = `
        <header class="top-bar">
          <button type="button" class="icon-btn" id="wsBackBtn" aria-label="Back">${svg('chevronLeft', 22)}</button>
          <div style="flex:1;min-width:0;">
            <div class="top-bar-title">${escapeHtml(projectName)}</div>
            <div style="font-size:11px;color:var(--text-muted);">${allFiles.filter((x) => !x.isDirectory).length} files &bull; ${formatBytes(totalSize)}</div>
          </div>
          <button type="button" class="icon-btn" id="wsTermBtn" aria-label="Terminal">${svg('terminal', 19)}</button>
          <button type="button" class="icon-btn" id="wsSearchGlobalBtn" aria-label="Global Search">${svg('search', 19)}</button>
        </header>

        <div class="ws-action-grid">
          <button type="button" class="ws-action-btn preview" id="wsRunPreviewBtn" data-testid="server_ready_button">
            ${svg('play', 20)}
            <span>Live Preview</span>
          </button>
          <button type="button" class="ws-action-btn apk" id="wsBuildApkBtn" data-testid="workspace_build_apk_button">
            ${svg('android', 22)}
            <span>Build APK</span>
          </button>
          <button type="button" class="ws-action-btn zip" id="wsExportZipBtn" data-testid="publish_website_button">
            ${svg('archive', 20)}
            <span>Export ZIP</span>
          </button>
        </div>

        <div class="ws-server-bar">
          <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
            <span class="status-dot ${serverUrl ? 'ok' : 'warn'}"></span>
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:var(--font-mono);font-size:11.5px;">
              ${serverUrl ? escapeHtml(serverUrl) : '127.0.0.1 preview server idle'}
            </span>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="wsServerStartBtn" style="min-height:30px;padding:0 10px;font-size:11.5px;">
            ${serverUrl ? 'Stop' : 'Start'}
          </button>
        </div>

        <div class="hw-website-bar">
          <span class="hw-website-title">Explorer (${visible.length})</span>
          <div class="hw-website-tools">
            <button type="button" class="icon-btn" id="hwWsSearch" aria-label="Filter files" style="width:36px;height:36px;min-width:36px;min-height:36px;">${svg('search', 17)}</button>
            <button type="button" class="icon-btn" id="hwWsGit" aria-label="Git init" style="width:36px;height:36px;min-width:36px;min-height:36px;">${svg('git', 17)}</button>
            <button type="button" class="icon-btn" id="hwWsImport" aria-label="Import file" style="width:36px;height:36px;min-width:36px;min-height:36px;" data-testid="import_file_button">${svg('upload', 17)}</button>
            <button type="button" class="btn btn-primary btn-sm" id="hwWsPlus" style="margin-left:4px;min-height:34px;padding:0 10px;">${svg('plus', 15)}<span>New</span></button>
          </div>
        </div>

        ${searchOpen ? `
          <div class="hw-inline-search">
            ${svg('search', 16)}
            <input id="hwWsSearchInput" type="text" placeholder="Filter project files..." value="${escapeHtml(searchText)}">
            <button type="button" class="icon-btn" id="hwWsSearchClear" style="width:32px;height:32px;min-width:32px;min-height:32px;">${svg('x', 16)}</button>
          </div>
        ` : ''}

        ${segments.length > 0 && !searchText ? `
          <div class="hw-breadcrumbs">
            <button type="button" class="hw-crumb" data-crumb="">/</button>
            ${segments.map((seg, i) => {
              const full = segments.slice(0, i + 1).join('/');
              return `<span>/</span><button type="button" class="hw-crumb ${i === segments.length - 1 ? 'current' : ''}" data-crumb="${escapeHtml(full)}">${escapeHtml(seg)}</button>`;
            }).join('')}
          </div>
        ` : ''}

        <div class="hw-explorer-box">
          ${visible.length === 0 ? `
            <div style="padding:40px 16px;text-align:center;color:var(--text-sub);font-size:13.5px;">Folder is empty. Tap <strong>+ New</strong> to create a file.</div>
          ` : visible.map((f) => `
            <div class="hw-file-row" data-entry-path="${escapeHtml(f.path)}" data-is-dir="${f.isDirectory ? '1' : '0'}" data-entry-name="${escapeHtml(f.name)}">
              ${fileTypeIcon(f.name, f.isDirectory, 24)}
              <div class="hw-file-info">
                <div class="hw-file-name">${escapeHtml(f.name)}</div>
                <div class="hw-file-meta">${f.isDirectory ? 'Folder' : `${formatBytes(f.size)} &bull; ${formatDate(f.lastModified)}`}</div>
              </div>
              <button type="button" class="icon-btn" data-entry-menu="${escapeHtml(f.path)}" aria-label="Options">${svg('more', 18)}</button>
            </div>
          `).join('')}
        </div>

        ${clipboard ? `
          <div class="hw-paste-bar">
            <span>${clipboard.mode === 'move' ? 'Move' : 'Copy'}: ${escapeHtml(clipboard.path.split('/').pop())}</span>
            <div style="display:flex;gap:4px;">
              <button type="button" class="hw-dlg-btn" id="hwPasteCancel">CANCEL</button>
              <button type="button" class="hw-dlg-btn" id="hwPasteConfirm">PASTE</button>
            </div>
          </div>
        ` : ''}
      `;

      container.querySelector('#wsBackBtn')?.addEventListener('click', () => window.WANav.back());
      container.querySelector('#wsTermBtn')?.addEventListener('click', () => window.WANav.navigate('terminal', { projectName }));
      container.querySelector('#wsSearchGlobalBtn')?.addEventListener('click', () => window.WADevTools.openGlobalSearchModal(projectName));
      container.querySelector('#wsRunPreviewBtn')?.addEventListener('click', () => window.WANav.navigate('preview', { projectName, entryPath: 'index.html' }));
      container.querySelector('#wsBuildApkBtn')?.addEventListener('click', () => window.WANav.navigate('apkbuilder', { projectName }));
      container.querySelector('#wsExportZipBtn')?.addEventListener('click', () => window.WATools.openExportZipModal(projectName));
      container.querySelector('#wsServerStartBtn')?.addEventListener('click', () => toggleServer(projectName, paint));

      container.querySelector('#hwWsSearch')?.addEventListener('click', () => { searchOpen = !searchOpen; if (!searchOpen) searchText = ''; paint(); });
      container.querySelector('#hwWsSearchInput')?.addEventListener('input', (e) => {
        searchText = e.target.value || '';
        paint();
        const inp = container.querySelector('#hwWsSearchInput');
        if (inp) { inp.focus(); inp.setSelectionRange(searchText.length, searchText.length); }
      });
      container.querySelector('#hwWsSearchClear')?.addEventListener('click', () => { searchText = ''; searchOpen = false; paint(); });

      container.querySelector('#hwWsGit')?.addEventListener('click', () => {
        if (allFiles.some((f) => f.name === '.git' && f.isDirectory)) { toast('Git repository already initialized (.git found).'); return; }
        confirmDialog({
          title: 'Initialize Git',
          message: 'Initialize a local .git repository structure in this project?',
          confirmText: 'INITIALIZE',
          onConfirm: async () => {
            const res = await call('initGitRepo', { projectName });
            toast(res.ok ? 'Git repository initialized.' : (res.error || 'Failed.'));
            await loadProject(projectName);
            paint();
          }
        });
      });
      container.querySelector('#hwWsImport')?.addEventListener('click', () => {
        actionSheet({
          title: 'Import into Folder',
          items: [
            { label: 'Import Media (Photo / Video)', icon: 'image', onClick: () => call('pickMediaFile', { projectName, parentPath: currentFolder }) },
            { label: 'Import Any File', icon: 'file', onClick: () => call('importSingleFile', { projectName, parentPath: currentFolder }) }
          ]
        });
      });
      container.querySelector('#hwWsPlus')?.addEventListener('click', () => openCreateEntryModal(projectName, paint));

      container.querySelectorAll('[data-crumb]').forEach((btn) => {
        btn.addEventListener('click', () => { currentFolder = btn.getAttribute('data-crumb') || ''; paint(); });
      });
      container.querySelectorAll('[data-entry-path]').forEach((row) => {
        row.addEventListener('click', (e) => {
          if (e.target.closest('[data-entry-menu]')) return;
          haptic('light');
          const p = row.getAttribute('data-entry-path');
          const name = row.getAttribute('data-entry-name') || '';
          if (row.getAttribute('data-is-dir') === '1') { currentFolder = p; paint(); }
          else if (IMAGE_EXT.test(name) && !/\.svg$/i.test(name)) {
            const entry = allFiles.find((x) => x.path === p);
            if (entry) openImagePreview(projectName, entry);
          } else {
            window.WANav.navigate('editor', { projectName, filePath: p });
          }
        });
      });
      container.querySelectorAll('[data-entry-menu]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const entry = allFiles.find((x) => x.path === btn.getAttribute('data-entry-menu'));
          if (entry) openFileMenu(entry, btn, paint);
        });
      });

      container.querySelector('#hwPasteCancel')?.addEventListener('click', () => { clipboard = null; paint(); });
      container.querySelector('#hwPasteConfirm')?.addEventListener('click', async () => {
        if (!clipboard) return;
        const res = await call('pasteItems', { projectName, sourcePaths: [clipboard.path], destFolder: currentFolder, isMove: clipboard.mode === 'move', overwrite: false });
        clipboard = null;
        if (!res.ok) toast(res.error || 'Operation failed.');
        await loadProject(projectName);
        paint();
      });
    };

    const offImport = on('fileImportComplete', async (res) => {
      if (res.ok) { toast(`Imported ${res.name}`); await loadProject(projectName); paint(); }
      else if (!res.cancelled && res.error) toast(res.error);
    });

    paint();
    loadProject(projectName).then((ok) => { if (ok && window.WANav.getCurrentRoute() === 'workspace') paint(); });

    return () => { offImport(); };
  }

  window.WANav.register('workspace', renderWorkspace);
})();
