(function () {
  const { svg } = window.WAIcons;
  const { escapeHtml, formatBytes, formatDate, toast, openModal, confirmDialog, progressDialog } = window.WAUI;
  const { call, on, haptic } = window.WAStorage;

  let activeBackupProg = null;
  let boundEvents = false;

  function bindToolEvents() {
    if (boundEvents) return;
    boundEvents = true;
    on('backupProgress', (ev) => {
      if (!activeBackupProg) activeBackupProg = progressDialog('Backup & Restore', ev.message || 'Working...');
      activeBackupProg.update(ev.percent || 10, ev.message || 'Working...');
    });
  }

  function closeBackupProg() {
    if (activeBackupProg) {
      activeBackupProg.close();
      activeBackupProg = null;
    }
  }

  function pickProjectName(preferred) {
    if (preferred) return preferred;
    const active = window.WAPreview?.getActiveProject?.();
    if (active) return active;
    return window.WAApp.state.projects?.[0]?.name || '';
  }

  function openExportZipModal(projectName) {
    const pName = pickProjectName(projectName);
    if (!pName) { toast('Create a project first.', 'info'); return; }
    openModal({
      title: `Export "${pName}"`,
      variant: 'sheet',
      bodyHtml: `
        <p style="font-size:13px;color:var(--text-secondary);line-height:1.5;margin-bottom:12px;">
          Export your website as a clean standard <strong>.zip</strong> archive ready for hosting or sharing. Internal <code>project.json</code> metadata is excluded by default.
        </p>
        <div class="action-list">
          <button type="button" class="setting-card" id="expSaveZipBtn">
            <div class="setting-icon">${svg('download', 20)}</div>
            <div class="setting-body">
              <div class="setting-title">Save ZIP to Device Storage</div>
              <div class="setting-desc">Choose destination via Android SAF</div>
            </div>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>
          <button type="button" class="setting-card" id="expShareZipBtn">
            <div class="setting-icon">${svg('share', 20)}</div>
            <div class="setting-body">
              <div class="setting-title">Share Exported ZIP</div>
              <div class="setting-desc">Send via Android Share Sheet (GitHub, Drive, Email...)</div>
            </div>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>
        </div>
      `,
      onMount(el, h) {
        el.querySelector('#expSaveZipBtn')?.addEventListener('click', () => {
          haptic('light');
          h.close();
          call('exportProjectZip', { projectName: pName, includeMetadata: false });
        });
        el.querySelector('#expShareZipBtn')?.addEventListener('click', async () => {
          haptic('light');
          h.close();
          const res = await call('shareProjectZip', { projectName: pName });
          window.WAApp?.closeExportProgress?.();
          if (!res.ok) toast(res.error || 'Could not share ZIP.', 'error', 3400);
        });
      }
    });
  }

  async function renderBackupScreen(container) {
    bindToolEvents();
    const projects = window.WAApp.state.projects || [];
    container.innerHTML = `
      <header class="top-bar">
        <button class="icon-btn" id="bkBackBtn" type="button" aria-label="Back">${svg('chevronLeft', 21)}</button>
        <div class="top-bar-title" style="flex:1">Backup &amp; Restore</div>
        <button class="icon-btn" id="bkRefreshBtn" type="button" aria-label="Refresh">${svg('refresh', 19)}</button>
      </header>
      <div class="info-box" style="margin-bottom:14px;">
        <span class="info-box-icon">${svg('shield', 18)}</span>
        <span>Backups are stored persistently as verified ZIP files inside <strong>WA Builder Project/_Backups/</strong>. Original projects are never deleted automatically.</span>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:16px;">
        <button type="button" class="btn btn-primary btn-sm" id="bkAllBtn" ${projects.length === 0 ? 'disabled' : ''}>${svg('archive', 16)}<span>Backup All</span></button>
        <button type="button" class="btn btn-secondary btn-sm" id="bkOneBtn" ${projects.length === 0 ? 'disabled' : ''}>${svg('folder', 16)}<span>Pick Project</span></button>
      </div>
      <div class="section-header" style="margin-top:0;"><span class="section-title">Backup History</span></div>
      <div id="bkHistoryHost"><div class="loading-center" style="padding:18px 0;"><div class="spinner"></div><span>Loading backups...</span></div></div>
    `;
    container.querySelector('#bkBackBtn')?.addEventListener('click', () => window.WANav.back());
    container.querySelector('#bkRefreshBtn')?.addEventListener('click', () => renderBackupScreen(container));

    container.querySelector('#bkAllBtn')?.addEventListener('click', async () => {
      haptic('light');
      const res = await call('createBackup', { projectNames: [] });
      closeBackupProg();
      if (!res.ok) { toast(res.error || 'Backup failed.', 'error', 3400); return; }
      haptic('success');
      toast(`Backup saved: ${res.backup?.fileName || 'OK'}`, 'success', 3000);
      renderBackupScreen(container);
    });

    container.querySelector('#bkOneBtn')?.addEventListener('click', () => {
      openModal({
        title: 'Choose Project to Backup',
        variant: 'sheet',
        bodyHtml: `<div class="action-list">${projects.map((p) =>
          `<button type="button" class="action-item" data-bkp="${escapeHtml(p.name)}">${svg('folder', 18)}<span>${escapeHtml(p.name)}</span></button>`
        ).join('')}</div>`,
        onMount(el, h) {
          el.querySelectorAll('[data-bkp]').forEach((btn) => {
            btn.addEventListener('click', async () => {
              const pName = btn.getAttribute('data-bkp');
              h.close();
              const res = await call('createBackup', { projectNames: [pName] });
              closeBackupProg();
              if (!res.ok) { toast(res.error || 'Backup failed.', 'error', 3400); return; }
              haptic('success');
              toast(`Backed up "${pName}"`, 'success');
              renderBackupScreen(container);
            });
          });
        }
      });
    });

    const listRes = await call('listBackups');
    const host = container.querySelector('#bkHistoryHost');
    if (!host) return;
    if (!listRes.ok) {
      host.innerHTML = `<p style="color:var(--danger);font-size:13px;">${escapeHtml(listRes.error || 'Could not load backups.')}</p>`;
      return;
    }
    const backups = listRes.backups || [];
    if (!backups.length) {
      host.innerHTML = `<div class="empty-state" style="padding:24px 12px;"><h3 class="empty-title">No backups yet</h3><p class="empty-desc">Create a verified ZIP backup to protect your projects.</p></div>`;
      return;
    }

    host.innerHTML = backups.map((b) => `
      <div class="backup-card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <strong style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(b.fileName)}</strong>
          <span class="badge success">${formatBytes(b.sizeBytes)}</span>
        </div>
        <div class="backup-meta">
          <span>${formatDate(b.createdAt)}</span>
          ${b.fileCount ? `<span>${b.fileCount} files</span>` : ''}
          ${b.checksumPrefix ? `<span>SHA-256: ${escapeHtml(b.checksumPrefix)}…</span>` : ''}
        </div>
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn btn-primary btn-sm" data-restore="${escapeHtml(b.fileName)}" style="flex:1">${svg('history', 15)}<span>Restore</span></button>
          <button type="button" class="btn btn-danger btn-sm" data-del-bk="${escapeHtml(b.fileName)}">${svg('trash', 15)}</button>
        </div>
      </div>`).join('');

    host.querySelectorAll('[data-restore]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const fileName = btn.getAttribute('data-restore');
        confirmDialog({
          title: 'Restore Backup?',
          message: `Restore "${fileName}" into new project folder(s) inside WA Builder Project? Existing projects will NOT be overwritten.`,
          confirmText: 'Restore',
          onConfirm: async () => {
            const res = await call('restoreBackup', { fileName });
            closeBackupProg();
            if (!res.ok) { toast(res.error || 'Restore failed.', 'error', 3600); return; }
            haptic('success');
            await window.WAApp.refreshProjects();
            toast(`Restored ${res.filesRestored} file(s)!`, 'success', 3200);
          }
        });
      });
    });

    host.querySelectorAll('[data-del-bk]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const fileName = btn.getAttribute('data-del-bk');
        confirmDialog({
          title: 'Delete Backup?',
          message: `Permanently remove "${fileName}" from _Backups?`,
          confirmText: 'Delete',
          danger: true,
          onConfirm: async () => {
            const res = await call('deleteBackup', { fileName });
            if (!res.ok) { toast(res.error || 'Could not delete backup.', 'error'); return; }
            toast('Backup deleted.', 'info', 1800);
            renderBackupScreen(container);
          }
        });
      });
    });
  }

  async function renderPublishingScreen(container, params) {
    const projects = window.WAApp.state.projects || [];
    let selectedProject = params?.projectName || pickProjectName('');
    let outputFolder = '';

    const runAuditAndRender = async () => {
      container.innerHTML = `
        <header class="top-bar">
          <button class="icon-btn" id="pubBackBtn" type="button" aria-label="Back">${svg('chevronLeft', 21)}</button>
          <div class="top-bar-title" style="flex:1">Publishing &amp; Deploy</div>
          <button class="icon-btn" id="pubReauditBtn" type="button" aria-label="Re-check">${svg('refresh', 18)}</button>
        </header>
        <div class="info-box" style="margin-bottom:14px;">
          <span class="info-box-icon">${svg('globe', 18)}</span>
          <span><strong>Local Preview</strong> runs only on your phone. <strong>Exported ZIP</strong> is a portable website package. <strong>Public Hosting</strong> publishes your site online using your own free hosting account (no tokens stored in this app).</span>
        </div>
        ${projects.length === 0 ? `<div class="empty-state"><h3 class="empty-title">No projects yet</h3><p class="empty-desc">Create a website project first to run deployment checks.</p></div>` : `
          <div class="field">
            <label class="field-label" for="pubProjSelect">Project</label>
            <select id="pubProjSelect" class="text-input">
              ${projects.map((p) => `<option value="${escapeHtml(p.name)}" ${p.name === selectedProject ? 'selected' : ''}>${escapeHtml(p.name)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label class="field-label" for="pubFolderInput">Output / Publish Folder <span style="color:var(--text-subtle);font-weight:500">(blank = project root)</span></label>
            <div style="display:flex;gap:8px;">
              <input id="pubFolderInput" class="text-input" type="text" value="${escapeHtml(outputFolder)}" placeholder="e.g. dist, public, build" />
              <button type="button" class="btn btn-secondary btn-sm" id="pubCheckBtn">Check</button>
            </div>
          </div>
          <div id="pubAuditHost"><div class="loading-center" style="padding:14px 0;"><div class="spinner"></div><span>Auditing static files...</span></div></div>
          <div style="display:flex;gap:10px;margin:14px 0 18px;">
            <button type="button" class="btn btn-primary" style="flex:1" id="pubExportZipBtn">${svg('download', 17)}<span>Export Deploy ZIP</span></button>
            <button type="button" class="btn btn-secondary" id="pubCopySummaryBtn">${svg('copy', 17)}<span>Copy Info</span></button>
          </div>
          <div class="section-header" style="margin-top:0;"><span class="section-title">Free Static Hosting Guides</span></div>
          <details class="help-item" open>
            <summary>GitHub Pages ${svg('chevronDown', 16)}</summary>
            <div class="help-item-body">1. Export your project ZIP and extract it.<br>2. Push the files (with <code>index.html</code> at root) to a public GitHub repository.<br>3. Go to <strong>Settings → Pages</strong>, pick your branch (<code>main</code> / root), and Save.<br>4. GitHub builds and gives you a free <code>https://username.github.io/repo/</code> URL.</div>
          </details>
          <details class="help-item">
            <summary>Netlify (Drop or Git) ${svg('chevronDown', 16)}</summary>
            <div class="help-item-body">1. Export your project ZIP.<br>2. Visit <strong>app.netlify.com/drop</strong> in your browser and drag/upload the folder.<br>3. Netlify deploys instantly with free HTTPS and no backend configuration.</div>
          </details>
          <details class="help-item">
            <summary>Vercel ${svg('chevronDown', 16)}</summary>
            <div class="help-item-body">1. Push your project files to GitHub.<br>2. Import the repository at <strong>vercel.com/new</strong>.<br>3. Select Framework Preset: <strong>Other</strong> and click Deploy for global CDN hosting.</div>
          </details>
        `}
      `;

      container.querySelector('#pubBackBtn')?.addEventListener('click', () => window.WANav.back());
      container.querySelector('#pubReauditBtn')?.addEventListener('click', runAuditAndRender);
      if (projects.length === 0) return;

      container.querySelector('#pubProjSelect')?.addEventListener('change', (e) => {
        selectedProject = e.target.value;
        runAuditAndRender();
      });
      container.querySelector('#pubCheckBtn')?.addEventListener('click', () => {
        outputFolder = container.querySelector('#pubFolderInput').value.trim();
        runAuditAndRender();
      });
      container.querySelector('#pubExportZipBtn')?.addEventListener('click', () => openExportZipModal(selectedProject));

      const audit = await call('auditStaticSite', { projectName: selectedProject, outputFolder });
      const host = container.querySelector('#pubAuditHost');
      if (!host) return;
      if (!audit.ok) {
        host.innerHTML = `<div class="audit-item"><span class="audit-dot err">${svg('x', 13)}</span><span>${escapeHtml(audit.error || 'Audit failed.')}</span></div>`;
        return;
      }

      const missing = audit.missingRefs || [];
      const absRefs = audit.absoluteRefs || [];
      host.innerHTML = `
        <div class="audit-item"><span class="audit-dot ${audit.hasIndexHtml ? 'ok' : 'err'}">${svg(audit.hasIndexHtml ? 'check' : 'x', 13)}</span><div><strong>${audit.hasIndexHtml ? 'Entry point found (index.html)' : 'Missing index.html'}</strong><div style="font-size:11.5px;color:var(--text-muted);">${audit.fileCount} files • ${formatBytes(audit.totalBytes)}</div></div></div>
        <div class="audit-item"><span class="audit-dot ${missing.length === 0 ? 'ok' : 'warn'}">${svg(missing.length === 0 ? 'check' : 'warning', 13)}</span><div><strong>${missing.length === 0 ? 'No broken relative links detected' : `${missing.length} missing local reference(s)`}</strong>${missing.length ? `<div style="font-size:11px;color:var(--text-muted);margin-top:3px;">${missing.slice(0, 5).map(escapeHtml).join('<br>')}</div>` : ''}</div></div>
        ${absRefs.length ? `<div class="audit-item"><span class="audit-dot warn">${svg('warning', 13)}</span><div><strong>${absRefs.length} root-absolute "/..." path(s)</strong><div style="font-size:11px;color:var(--text-muted);margin-top:3px;">On GitHub Pages subpaths, prefer relative paths like <code>./style.css</code>.</div></div></div>` : ''}
        ${audit.phpFileCount > 0 ? `<div class="audit-item"><span class="audit-dot warn">${svg('warning', 13)}</span><div><strong>${audit.phpFileCount} PHP file(s) detected</strong><div style="font-size:11px;color:var(--text-muted);">Static hosts (GitHub Pages/Netlify/Vercel) do not execute PHP. Use a PHP host for server-side scripts.</div></div></div>` : ''}
      `;

      container.querySelector('#pubCopySummaryBtn')?.addEventListener('click', async () => {
        const text = `Project: ${selectedProject}\nFolder: /${outputFolder || 'root'}\nFiles: ${audit.fileCount} (${formatBytes(audit.totalBytes)})\nEntry index.html: ${audit.hasIndexHtml ? 'Yes' : 'No'}\nMissing refs: ${missing.length}\nBuilt with WA Builder Studio by NIHAD AHMED`;
        try { await navigator.clipboard.writeText(text); toast('Summary copied!', 'success', 1500); }
        catch (_e) { toast('Clipboard unavailable', 'error'); }
      });
    };

    await runAuditAndRender();
  }

  function renderToolsScreen(container) {
    bindToolEvents();
    const activeProj = pickProjectName('');
    const apkCount = window.WAApp.getState().builtApkCount || 0;

    container.innerHTML = `
      <header class="page-header">
        <div class="page-header-left">
          <div class="page-icon-badge">${svg('layers', 22)}</div>
          <div>
            <h1 class="page-title">Developer Tools</h1>
            <p class="page-subtitle">${activeProj ? `Active: ${escapeHtml(activeProj)}` : 'Offline IDE Suite &amp; Build Tools'}</p>
          </div>
        </div>
        <button class="icon-btn" id="toolsTermBtn" type="button" aria-label="Project Terminal">${svg('terminal', 19)}</button>
      </header>

      <button type="button" class="pro-hero" id="tBuildApk" data-testid="tools_build_apk_tile" style="min-height:132px;width:100%;text-align:left;padding:16px;">
        <img class="pro-hero-img" src="img/apk_banner.jpg" alt="">
        <div class="pro-hero-scrim"></div>
        <div class="pro-hero-content" style="max-width:86%;">
          <div class="pro-hero-badge">${svg('shield', 11)}<span>Real On-Device Compiler</span></div>
          <div class="pro-hero-title" style="font-size:18px;">Build Signed Android APK</div>
          <div class="pro-hero-sub" style="font-size:11.5px;">Package HTML/CSS/JS projects with v1 + v2 RSA-2048 signing &amp; custom icon.</div>
        </div>
      </button>

      <div class="section-header" style="margin-top:4px;"><span class="section-title">Workspace &amp; Shipping</span></div>
      <div class="tools-grid">
        <button type="button" class="tool-tile" id="tApkMgr">
          <div class="tool-tile-icon" style="background:var(--success-soft);color:var(--success);">${svg('package', 20)}</div>
          <div class="tool-tile-title">Built APKs</div>
          <div class="tool-tile-desc">${apkCount} signed package${apkCount === 1 ? '' : 's'}</div>
        </button>
        <button type="button" class="tool-tile" id="tTerminal">
          <div class="tool-tile-icon">${svg('terminal', 20)}</div>
          <div class="tool-tile-title">Project Terminal</div>
          <div class="tool-tile-desc">SAF shell: ls, cat, grep, audit</div>
        </button>
        <button type="button" class="tool-tile" id="tTemplates">
          <div class="tool-tile-icon" style="background:rgba(139,92,246,0.16);color:#a78bfa;">${svg('sparkles', 20)}</div>
          <div class="tool-tile-title">Template Gallery</div>
          <div class="tool-tile-desc">12 offline starter kits</div>
        </button>
        <button type="button" class="tool-tile" id="tLivePreview">
          <div class="tool-tile-icon">${svg('eye', 20)}</div>
          <div class="tool-tile-title">Live Preview</div>
          <div class="tool-tile-desc">Responsive view &amp; console</div>
        </button>
        <button type="button" class="tool-tile" id="tLocalServer">
          <div class="tool-tile-icon">${svg('server', 20)}</div>
          <div class="tool-tile-title">Local Server</div>
          <div class="tool-tile-desc">127.0.0.1 HTTP server</div>
        </button>
        <button type="button" class="tool-tile" id="tGlobalSearch">
          <div class="tool-tile-icon">${svg('search', 20)}</div>
          <div class="tool-tile-title">Project Search</div>
          <div class="tool-tile-desc">Find text across files</div>
        </button>
        <button type="button" class="tool-tile" id="tPublishing">
          <div class="tool-tile-icon">${svg('cloudUpload', 20)}</div>
          <div class="tool-tile-title">Publish &amp; Deploy</div>
          <div class="tool-tile-desc">Audit &amp; hosting guides</div>
        </button>
        <button type="button" class="tool-tile" id="tExportZip">
          <div class="tool-tile-icon">${svg('download', 20)}</div>
          <div class="tool-tile-title">Export ZIP</div>
          <div class="tool-tile-desc">Save or share archive</div>
        </button>
        <button type="button" class="tool-tile" id="tBackup">
          <div class="tool-tile-icon">${svg('history', 20)}</div>
          <div class="tool-tile-title">Backup &amp; Restore</div>
          <div class="tool-tile-desc">Verified ZIP snapshots</div>
        </button>
      </div>

      <div class="section-header" style="margin-top:16px;"><span class="section-title">Offline Developer Playgrounds</span></div>
      <div class="tools-grid">
        <button type="button" class="tool-tile" id="tRegex">
          <div class="tool-tile-icon">${svg('regex', 20)}</div>
          <div class="tool-tile-title">Regex Tester</div>
          <div class="tool-tile-desc">Live match highlight &amp; presets</div>
        </button>
        <button type="button" class="tool-tile" id="tJson">
          <div class="tool-tile-icon">${svg('braces', 20)}</div>
          <div class="tool-tile-title">JSON Tool</div>
          <div class="tool-tile-desc">Beautify, minify &amp; validate</div>
        </button>
        <button type="button" class="tool-tile" id="tEncode">
          <div class="tool-tile-icon">${svg('lock', 20)}</div>
          <div class="tool-tile-title">Base64 / URL</div>
          <div class="tool-tile-desc">UTF-8 safe encode &amp; decode</div>
        </button>
        <button type="button" class="tool-tile" id="tShadow">
          <div class="tool-tile-icon">${svg('shadow', 20)}</div>
          <div class="tool-tile-title">Box Shadow Lab</div>
          <div class="tool-tile-desc">Shadow &amp; glassmorphism CSS</div>
        </button>
        <button type="button" class="tool-tile" id="tFlexbox">
          <div class="tool-tile-icon">${svg('layout', 20)}</div>
          <div class="tool-tile-title">Flexbox Lab</div>
          <div class="tool-tile-desc">Visual layout generator</div>
        </button>
        <button type="button" class="tool-tile" id="tQr">
          <div class="tool-tile-icon">${svg('qr', 20)}</div>
          <div class="tool-tile-title">QR Generator</div>
          <div class="tool-tile-desc">Scannable offline QR codes</div>
        </button>
        <button type="button" class="tool-tile" id="tSeo">
          <div class="tool-tile-icon">${svg('tag', 20)}</div>
          <div class="tool-tile-title">SEO Meta Tags</div>
          <div class="tool-tile-desc">OpenGraph &amp; Twitter cards</div>
        </button>
        <button type="button" class="tool-tile" id="tDocs">
          <div class="tool-tile-icon">${svg('book', 20)}</div>
          <div class="tool-tile-title">Offline Docs</div>
          <div class="tool-tile-desc">HTML/CSS/JS/PHP/SQL ref</div>
        </button>
        <button type="button" class="tool-tile" id="tColorTool">
          <div class="tool-tile-icon">${svg('palette', 20)}</div>
          <div class="tool-tile-title">Color &amp; Gradient</div>
          <div class="tool-tile-desc">Pick colors &amp; gradients</div>
        </button>
        <button type="button" class="tool-tile" id="tSnippets">
          <div class="tool-tile-icon">${svg('code', 20)}</div>
          <div class="tool-tile-title">Code Snippets</div>
          <div class="tool-tile-desc">Ready-to-paste boilerplates</div>
        </button>
      </div>

      <section class="settings-group">
        <div class="settings-group-label">Import &amp; Creator</div>
        <div class="settings-card-list">
          <button type="button" class="setting-card" id="tImportZip">
            <div class="setting-icon">${svg('upload', 20)}</div>
            <div class="setting-body"><div class="setting-title">Import ZIP / Folder</div><div class="setting-desc">Safely extract a website into WA Builder Project</div></div>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>
          <button type="button" class="setting-card" id="tGitClone">
            <div class="setting-icon">${svg('git', 20)}</div>
            <div class="setting-body"><div class="setting-title">Clone GitHub Repository</div><div class="setting-desc">HTTPS archive clone into your workspace</div></div>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>
          <button type="button" class="setting-card" id="tDevProfile">
            <div class="setting-icon">${svg('user', 20)}</div>
            <div class="setting-body"><div class="setting-title">Developer Profile</div><div class="setting-desc">NIHAD AHMED &mdash; Creator of WA Builder Studio</div></div>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>
        </div>
      </section>
    `;

    container.querySelector('#toolsTermBtn')?.addEventListener('click', () => window.WANav.navigate('terminal', { projectName: activeProj }));
    container.querySelector('#tBuildApk')?.addEventListener('click', () => window.WANav.navigate('apkbuilder', { projectName: activeProj }));
    container.querySelector('#tApkMgr')?.addEventListener('click', () => window.WANav.navigate('apkmanager'));
    container.querySelector('#tTerminal')?.addEventListener('click', () => window.WANav.navigate('terminal', { projectName: activeProj }));
    container.querySelector('#tTemplates')?.addEventListener('click', () => window.WANav.navigate('templates'));
    container.querySelector('#tLivePreview')?.addEventListener('click', () => {
      if (!activeProj) return toast('Create a project first.', 'info');
      window.WANav.navigate('preview', { projectName: activeProj, entryFile: 'index.html' });
    });
    container.querySelector('#tLocalServer')?.addEventListener('click', () => {
      if (!activeProj) return toast('Create a project first.', 'info');
      window.WAPreview?.openServerSheet?.();
    });
    container.querySelector('#tGlobalSearch')?.addEventListener('click', () => window.WADevTools.openGlobalSearchModal(activeProj));
    container.querySelector('#tPublishing')?.addEventListener('click', () => window.WANav.navigate('publishing', { projectName: activeProj }));
    container.querySelector('#tExportZip')?.addEventListener('click', () => openExportZipModal(activeProj));
    container.querySelector('#tBackup')?.addEventListener('click', () => window.WANav.navigate('backups'));

    container.querySelector('#tRegex')?.addEventListener('click', () => window.WADevToolsPro.openRegexModal());
    container.querySelector('#tJson')?.addEventListener('click', () => window.WADevToolsPro.openJsonModal());
    container.querySelector('#tEncode')?.addEventListener('click', () => window.WADevToolsPro.openEncoderModal());
    container.querySelector('#tShadow')?.addEventListener('click', () => window.WADevToolsPro.openShadowModal());
    container.querySelector('#tFlexbox')?.addEventListener('click', () => window.WADevToolsPro.openFlexboxModal());
    container.querySelector('#tQr')?.addEventListener('click', () => window.WADevToolsPro.openQrModal());
    container.querySelector('#tSeo')?.addEventListener('click', () => window.WADevToolsPro.openSeoModal());
    container.querySelector('#tDocs')?.addEventListener('click', () => window.WADevToolsPro.openDocsModal());
    container.querySelector('#tColorTool')?.addEventListener('click', () => window.WADevTools.openColorGradientTool(null));
    container.querySelector('#tSnippets')?.addEventListener('click', () => window.WADevTools.openSnippetsLibrary(null));

    container.querySelector('#tImportZip')?.addEventListener('click', () => window.WAProjects.openImportSheet());
    container.querySelector('#tGitClone')?.addEventListener('click', () => window.WAApp.openCloneGitDialog());
    container.querySelector('#tDevProfile')?.addEventListener('click', () => window.WANav.navigate('developer'));
  }

  window.WATools = {
    renderToolsScreen,
    renderBackupScreen,
    renderPublishingScreen,
    openExportZipModal
  };
})();
