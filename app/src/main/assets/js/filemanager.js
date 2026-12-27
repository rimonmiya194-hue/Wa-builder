(function () {
  let activeProject = '';
  let currentFolder = '';
  let allFiles = [];
  let searchOpen = false;
  let searchText = '';
  let dismissAmber = false;
  let dismissBlue = false;
  let clipboard = null; // { mode: 'copy'|'move', path: '...' }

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
    const res = await window.WAStorage.call('getProjectDetails', { name: projectName });
    if (!res.ok) {
      window.WAUI.toast(res.error || 'Could not open project.');
      return false;
    }
    allFiles = Array.isArray(res.files) ? res.files : [];
    return true;
  }

  async function openServerModal(projectName) {
    const preferredPort = window.WAApp.getState().settings.previewPreferredPort || 45267;
    const srv = await window.WAStorage.call('startServer', { projectName, port: preferredPort });
    const url = srv.ok ? srv.url : `http://127.0.0.1:${preferredPort}/`;

    window.WAUI.openModal({
      title: 'Local Web Server',
      bodyHtml: `
        <div style="font-size:13px;color:var(--text-sub);margin-bottom:6px;">Server Address</div>
        <div style="background:var(--ash);padding:12px 14px;border-radius:10px;font-family:ui-monospace,monospace;font-size:14px;word-break:break-all;margin-bottom:14px;">
          ${window.WAUI.escapeHtml(url)}
        </div>
        <button type="button" id="hwInitDbBtn" class="hw-setting-card" style="padding:12px 14px;margin-bottom:10px;">
          <span class="hw-setting-icon">${window.WAIcons.svg('database', 20)}</span>
          <span class="hw-setting-body">
            <span class="hw-setting-title" style="font-size:14px;">Initialize Database</span>
            <span class="hw-setting-desc">MariaDB / MySQL setup notice</span>
          </span>
        </button>
        <p style="font-size:12px;color:var(--text-sub);line-height:1.45;">
          Static HTML, CSS, JavaScript, JSON, and media files are served live over 127.0.0.1. Proprietary native PHP/MariaDB binaries are not bundled in this build.
        </p>
      `,
      footerHtml: `
        <button type="button" class="hw-dlg-btn" data-action="copy">COPY ADDRESS</button>
        <button type="button" class="hw-dlg-btn" data-action="visit">VISIT</button>
      `,
      onMount(el, h) {
        el.querySelector('#hwInitDbBtn')?.addEventListener('click', () => {
          window.WAUI.toast('MariaDB native binary is not bundled in this build. Use an external MySQL/MariaDB server for database queries.');
        });
        el.querySelector('[data-action="copy"]')?.addEventListener('click', async () => {
          try { await navigator.clipboard.writeText(url); } catch (_e) {}
          window.WAUI.toast('Server address copied.');
        });
        el.querySelector('[data-action="visit"]')?.addEventListener('click', () => {
          h.close();
          window.WANav.navigate('preview', { projectName, entryPath: 'index.html' });
        });
      }
    });
  }

  function openPublishModal(projectName) {
    window.WAUI.openModal({
      title: window.WAI18n.t('how_to_publish'),
      bodyHtml: `
        <div class="hw-menu-list">
          <button type="button" class="hw-menu-item" data-pub="zip">
            ${window.WAIcons.svg('archive', 22)}
            <span>Pack to Compressed File</span>
          </button>
          <button type="button" class="hw-menu-item" data-pub="apk">
            ${window.WAIcons.svg('android', 22)}
            <span>Convert to Android Application</span>
          </button>
          <button type="button" class="hw-menu-item" data-pub="ideasky">
            ${window.WAIcons.svg('upload', 22)}
            <span>Upload to ideaSky</span>
          </button>
        </div>
      `,
      footerHtml: `<button type="button" class="hw-dlg-btn" data-action="close">CLOSE</button>`,
      onMount(el, h) {
        el.querySelector('[data-action="close"]')?.addEventListener('click', () => h.close());
        el.querySelector('[data-pub="zip"]')?.addEventListener('click', () => {
          h.close();
          window.WAUI.actionSheet({
            title: 'Pack to Compressed File',
            items: [
              {
                label: 'Save ZIP to Device Storage',
                icon: 'download',
                onClick: () => window.WAStorage.call('exportProjectZip', { projectName, includeMetadata: false })
              },
              {
                label: 'Share ZIP Archive',
                icon: 'externalLink',
                onClick: async () => {
                  const prog = window.WAUI.progressDialog('Packing Website', 'Compressing files...');
                  const off = window.WAStorage.on('exportProgress', (p) => prog.update(p.percent || 10, p.message || 'Packing...'));
                  const res = await window.WAStorage.call('shareProjectZip', { projectName });
                  off();
                  prog.close();
                  if (!res.ok) window.WAUI.toast(res.error || 'Export failed.');
                }
              }
            ]
          });
        });
        el.querySelector('[data-pub="apk"]')?.addEventListener('click', () => {
          h.close();
          window.WANav.navigate('appconvert', { projectName });
        });
        el.querySelector('[data-pub="ideasky"]')?.addEventListener('click', () => {
          h.close();
          window.WAUI.toast('ideaSky remote upload requires the official server. Use Pack to Compressed File to share your site.');
        });
      }
    });
  }

  function openCreateEntryModal(projectName, rerender) {
    window.WAUI.openModal({
      title: 'Create',
      bodyHtml: `
        <div class="hw-field">
          <label for="hwEntryType">Type</label>
          <select id="hwEntryType" class="hw-select">
            <option value="file">File</option>
            <option value="folder">Folder</option>
          </select>
        </div>
        <div class="hw-field" style="margin-bottom:4px;">
          <label for="hwEntryName">Name (e.g. style.css, app.js, index.php)</label>
          <input id="hwEntryName" class="hw-input" type="text" placeholder="newfile.html" autofocus>
        </div>
      `,
      footerHtml: `
        <button type="button" class="hw-dlg-btn" data-action="cancel">CANCEL</button>
        <button type="button" class="hw-dlg-btn" data-action="ok">OK</button>
      `,
      onMount(el, h) {
        el.querySelector('[data-action="cancel"]')?.addEventListener('click', () => h.close());
        el.querySelector('[data-action="ok"]')?.addEventListener('click', async () => {
          const type = el.querySelector('#hwEntryType')?.value || 'file';
          const name = (el.querySelector('#hwEntryName')?.value || '').trim();
          if (!name) {
            window.WAUI.toast('Please enter a name.');
            return;
          }
          const res = type === 'folder'
            ? await window.WAStorage.call('createFolder', { projectName, parentPath: currentFolder, folderName: name })
            : await window.WAStorage.call('createFile', { projectName, parentPath: currentFolder, fileName: name, content: defaultStarterFor(name) });
          if (!res.ok) {
            window.WAUI.toast(res.error || 'Creation failed.');
            return;
          }
          h.close();
          await loadProject(projectName);
          rerender();
        });
      }
    });
  }

  function defaultStarterFor(fileName) {
    const ext = fileName.split('.').pop().toLowerCase();
    if (ext === 'html' || ext === 'htm') return '<!doctype html>\n<html>\n  <head>\n    <meta charset="UTF-8">\n    <meta name="viewport" content="width=device-width, initial-scale=1">\n    <title>Document</title>\n  </head>\n  <body>\n    \n  </body>\n</html>\n';
    if (ext === 'css') return '/* Styles */\nbody {\n  margin: 0;\n}\n';
    if (ext === 'js') return '// JavaScript\n';
    if (ext === 'php') return '<?php\n  echo "Hello World!";\n?>\n';
    if (ext === 'json') return '{\n  \n}\n';
    if (ext === 'xml') return '<?xml version="1.0" encoding="utf-8"?>\n<root>\n</root>\n';
    return '';
  }

  function openImportMenu(projectName) {
    window.WAUI.actionSheet({
      title: 'Import',
      items: [
        {
          label: 'Import Media File',
          icon: 'palette',
          onClick: () => window.WAStorage.call('pickMediaFile', { projectName, parentPath: currentFolder })
        },
        {
          label: 'Import Other Type File',
          icon: 'file',
          onClick: () => window.WAStorage.call('importSingleFile', { projectName, parentPath: currentFolder })
        }
      ]
    });
  }

  function openFileMenu(entry, anchorEl, rerender) {
    const items = [];
    if (!entry.isDirectory) {
      items.push({
        label: 'Open with Other Apps',
        onClick: async () => {
          const res = await window.WAStorage.call('openFileExternal', { projectName: activeProject, path: entry.path });
          if (!res.ok) window.WAUI.toast(res.error || 'Could not open externally.');
        }
      });
    }
    items.push(
      {
        label: 'Rename',
        onClick: () => {
          window.WAUI.openModal({
            title: 'Rename',
            bodyHtml: `
              <div class="hw-field">
                <label for="hwRenameFile">New Name</label>
                <input id="hwRenameFile" class="hw-input" type="text" value="${window.WAUI.escapeHtml(entry.name)}">
              </div>
            `,
            footerHtml: `
              <button type="button" class="hw-dlg-btn" data-action="cancel">CANCEL</button>
              <button type="button" class="hw-dlg-btn" data-action="ok">OK</button>
            `,
            onMount(el, h) {
              el.querySelector('[data-action="cancel"]')?.addEventListener('click', () => h.close());
              el.querySelector('[data-action="ok"]')?.addEventListener('click', async () => {
                const newName = (el.querySelector('#hwRenameFile')?.value || '').trim();
                const res = await window.WAStorage.call('renameItem', { projectName: activeProject, path: entry.path, newName });
                if (!res.ok) {
                  window.WAUI.toast(res.error || 'Rename failed.');
                  return;
                }
                h.close();
                await loadProject(activeProject);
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
            message: 'Do you want to delete?',
            confirmText: 'DELETE',
            danger: true,
            onConfirm: async () => {
              const res = await window.WAStorage.call('deleteItems', { projectName: activeProject, paths: [entry.path] });
              if (!res.ok) {
                window.WAUI.toast(res.error || 'Delete failed.');
                return;
              }
              await loadProject(activeProject);
              rerender();
            }
          });
        }
      },
      {
        label: 'Copy Path',
        onClick: async () => {
          try { await navigator.clipboard.writeText(entry.path); } catch (_e) {}
          window.WAUI.toast(`Copied: ${entry.path}`);
        }
      },
      {
        label: 'Move',
        onClick: () => {
          clipboard = { mode: 'move', path: entry.path };
          window.WAUI.toast('Navigate to destination folder and tap Paste.');
          rerender();
        }
      },
      {
        label: 'Copy',
        onClick: () => {
          clipboard = { mode: 'copy', path: entry.path };
          window.WAUI.toast('Navigate to destination folder and tap Paste.');
          rerender();
        }
      }
    );
    window.WAUI.showPopupMenu(anchorEl, items);
  }

  function renderWorkspace(container, params = {}) {
    const projectName = params.projectName || activeProject;
    if (!projectName) {
      window.WANav.navigate('home', {}, { replace: true });
      return;
    }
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

      container.innerHTML = `
        <div class="hw-panel">
          <div class="hw-panel-header">
            <h1 class="hw-panel-title">${window.WAUI.escapeHtml(projectName)}</h1>
            <button type="button" class="hw-icon-btn" id="hwPanelClose" aria-label="Close">
              ${window.WAIcons.svg('x', 24, 2.2)}
            </button>
          </div>

          <div class="hw-panel-btns">
            <button type="button" class="hw-action-block green" id="hwServerBtn" data-testid="server_ready_button">
              ${window.WAIcons.svg('checkCircle', 24, 2.1)}
              <span>${window.WAI18n.t('php_ready')}</span>
            </button>
            <button type="button" class="hw-action-block orange" id="hwPublishBtn" data-testid="publish_website_button">
              ${window.WAIcons.svg('upload', 24, 2.1)}
              <span>${window.WAI18n.t('publish_btn')}</span>
            </button>
          </div>

          ${!dismissAmber ? `
            <div class="hw-notice-banner amber">
              <span class="hw-notice-text">You can click "Publish Your Website" above to pack a ZIP or configure Android app export settings.</span>
              <button type="button" class="hw-notice-close" id="hwCloseAmber" aria-label="Dismiss">${window.WAIcons.svg('x', 16)}</button>
            </div>
          ` : ''}

          ${!dismissBlue ? `
            <div class="hw-notice-banner blue">
              <span class="hw-notice-text">Local HTTP preview serves static HTML/CSS/JS on 127.0.0.1. Native PHP and MariaDB server binaries are not bundled.</span>
              <button type="button" class="hw-notice-close" id="hwCloseBlue" aria-label="Dismiss">${window.WAIcons.svg('x', 16)}</button>
            </div>
          ` : ''}

          <div class="hw-website-bar">
            <span class="hw-website-title">${window.WAI18n.t('website')}</span>
            <div class="hw-website-tools">
              <button type="button" class="hw-icon-btn" id="hwWsSearch" aria-label="Search files">${window.WAIcons.svg('search', 20)}</button>
              <button type="button" class="hw-icon-btn" id="hwWsGit" aria-label="Git">${window.WAIcons.svg('git', 20)}</button>
              <button type="button" class="hw-icon-btn" id="hwWsPlus" aria-label="Create">${window.WAIcons.svg('plus', 22)}</button>
              <button type="button" class="hw-blue-pill small" id="hwWsImport" data-testid="import_file_button">
                ${window.WAIcons.svg('download', 15, 2.2)}
                <span>${window.WAI18n.t('import_btn')}</span>
              </button>
            </div>
          </div>

          ${searchOpen ? `
            <div class="hw-inline-search">
              ${window.WAIcons.svg('search', 18)}
              <input id="hwWsSearchInput" type="text" placeholder="Search files..." value="${window.WAUI.escapeHtml(searchText)}">
              <button type="button" class="hw-icon-btn" id="hwWsSearchClear" aria-label="Clear">${window.WAIcons.svg('x', 18)}</button>
            </div>
          ` : ''}

          ${segments.length > 0 && !searchText ? `
            <div class="hw-breadcrumbs">
              <button type="button" class="hw-crumb" data-crumb="">/</button>
              ${segments.map((seg, i) => {
                const full = segments.slice(0, i + 1).join('/');
                const isLast = i === segments.length - 1;
                return `<span>/</span><button type="button" class="hw-crumb ${isLast ? 'current' : ''}" data-crumb="${window.WAUI.escapeHtml(full)}">${window.WAUI.escapeHtml(seg)}</button>`;
              }).join('')}
            </div>
          ` : ''}

          <div class="hw-explorer-box">
            ${visible.length === 0 ? `
              <div style="flex:1;display:flex;align-items:center;justify-content:center;color:var(--text-sub);font-size:14px;">
                No files here.
              </div>
            ` : visible.map((f) => `
              <div class="hw-file-row" data-entry-path="${window.WAUI.escapeHtml(f.path)}" data-is-dir="${f.isDirectory ? '1' : '0'}">
                ${window.WAIcons.fileTypeIcon(f.name, f.isDirectory, 28)}
                <div class="hw-file-info">
                  <div class="hw-file-name">${window.WAUI.escapeHtml(f.name)}</div>
                  <div class="hw-file-meta">${window.WAUI.formatDate(f.lastModified)}</div>
                </div>
                <button type="button" class="hw-icon-btn" data-entry-menu="${window.WAUI.escapeHtml(f.path)}" aria-label="Options">
                  ${window.WAIcons.svg('more', 19)}
                </button>
              </div>
            `).join('')}
          </div>

          ${clipboard ? `
            <div class="hw-paste-bar">
              <span>${clipboard.mode === 'move' ? 'Move' : 'Copy'}: ${window.WAUI.escapeHtml(clipboard.path.split('/').pop())}</span>
              <div style="display:flex;gap:4px;">
                <button type="button" class="hw-dlg-btn" id="hwPasteCancel">CANCEL</button>
                <button type="button" class="hw-dlg-btn" id="hwPasteConfirm">PASTE</button>
              </div>
            </div>
          ` : ''}
        </div>
      `;

      container.querySelector('#hwPanelClose')?.addEventListener('click', () => window.WANav.navigate('home'));
      container.querySelector('#hwServerBtn')?.addEventListener('click', () => openServerModal(projectName));
      container.querySelector('#hwPublishBtn')?.addEventListener('click', () => openPublishModal(projectName));
      container.querySelector('#hwCloseAmber')?.addEventListener('click', () => { dismissAmber = true; paint(); });
      container.querySelector('#hwCloseBlue')?.addEventListener('click', () => { dismissBlue = true; paint(); });
      container.querySelector('#hwWsSearch')?.addEventListener('click', () => {
        searchOpen = !searchOpen;
        if (!searchOpen) searchText = '';
        paint();
      });
      container.querySelector('#hwWsSearchInput')?.addEventListener('input', (e) => {
        searchText = e.target.value || '';
        const box = container.querySelector('.hw-explorer-box');
        if (box) paint();
        const inp = container.querySelector('#hwWsSearchInput');
        if (inp) {
          inp.focus();
          inp.setSelectionRange(searchText.length, searchText.length);
        }
      });
      container.querySelector('#hwWsSearchClear')?.addEventListener('click', () => {
        searchText = '';
        searchOpen = false;
        paint();
      });
      container.querySelector('#hwWsGit')?.addEventListener('click', () => {
        const hasGit = allFiles.some((f) => f.name === '.git' && f.isDirectory);
        if (hasGit) {
          window.WAUI.toast('Git repository is already initialized (.git found).');
          return;
        }
        window.WAUI.confirmDialog({
          title: 'Git',
          message: 'This project is not a Git repository yet. Do you want to initialize it?',
          confirmText: 'INITIALIZE',
          onConfirm: async () => {
            const res = await window.WAStorage.call('initGitRepo', { projectName });
            window.WAUI.toast(res.ok ? 'Git repository initialized.' : (res.error || 'Failed to initialize Git.'));
            await loadProject(projectName);
            paint();
          }
        });
      });
      container.querySelector('#hwWsPlus')?.addEventListener('click', () => openCreateEntryModal(projectName, paint));
      container.querySelector('#hwWsImport')?.addEventListener('click', () => openImportMenu(projectName));

      container.querySelectorAll('[data-crumb]').forEach((btn) => {
        btn.addEventListener('click', () => {
          currentFolder = btn.getAttribute('data-crumb') || '';
          paint();
        });
      });

      container.querySelectorAll('[data-entry-path]').forEach((row) => {
        row.addEventListener('click', (e) => {
          if (e.target.closest('[data-entry-menu]')) return;
          const p = row.getAttribute('data-entry-path');
          const isDir = row.getAttribute('data-is-dir') === '1';
          if (isDir) {
            currentFolder = p;
            paint();
          } else {
            window.WANav.navigate('editor', { projectName, filePath: p });
          }
        });
      });

      container.querySelectorAll('[data-entry-menu]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const p = btn.getAttribute('data-entry-menu');
          const entry = allFiles.find((x) => x.path === p);
          if (entry) openFileMenu(entry, btn, paint);
        });
      });

      container.querySelector('#hwPasteCancel')?.addEventListener('click', () => {
        clipboard = null;
        paint();
      });
      container.querySelector('#hwPasteConfirm')?.addEventListener('click', async () => {
        if (!clipboard) return;
        const res = await window.WAStorage.call('pasteItems', {
          projectName,
          sourcePaths: [clipboard.path],
          destFolder: currentFolder,
          isMove: clipboard.mode === 'move',
          overwrite: false
        });
        clipboard = null;
        if (!res.ok) window.WAUI.toast(res.error || 'Operation failed.');
        await loadProject(projectName);
        paint();
      });
    };

    const offImport = window.WAStorage.on('fileImportComplete', async (res) => {
      if (res.ok) {
        window.WAUI.toast(`Imported ${res.name}`);
        await loadProject(projectName);
        paint();
      } else if (!res.cancelled && res.error) {
        window.WAUI.toast(res.error);
      }
    });

    const offExport = window.WAStorage.on('exportComplete', (res) => {
      if (res.ok) window.WAUI.toast('ZIP exported successfully.');
      else if (!res.cancelled && res.error) window.WAUI.toast(res.error);
    });

    paint();
    loadProject(projectName).then((ok) => {
      if (ok && window.WANav.getCurrentRoute() === 'workspace') paint();
    });

    return () => {
      offImport();
      offExport();
    };
  }

  window.WANav.register('workspace', renderWorkspace);
})();
