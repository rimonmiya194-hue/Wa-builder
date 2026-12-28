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

  let hubCat = 'all';
  let hubQuery = '';

  function renderToolsScreen(container) {
    bindToolEvents();
    const activeProj = pickProjectName('');
    const apkCount = window.WAApp.getState().builtApkCount || 0;

    const CATEGORIES = [
      { id: 'all', label: 'All' },
      { id: 'build', label: 'Build' },
      { id: 'design', label: 'Design' },
      { id: 'code', label: 'Code' },
      { id: 'data', label: 'Data' },
      { id: 'media', label: 'Media' },
      { id: 'learn', label: 'Learn' }
    ];

    const TOOLS = [
      // Build & Workspace
      { id: 'apkMgr', cat: 'build', icon: 'package', bg: 'var(--success-soft)', col: 'var(--success)', title: 'Built APKs', desc: `${apkCount} signed package${apkCount === 1 ? '' : 's'}`, run: () => window.WANav.navigate('apkmanager') },
      { id: 'term', cat: 'build', icon: 'terminal', title: 'Project Terminal', desc: 'SAF shell: ls, cat, grep, audit', run: () => window.WANav.navigate('terminal', { projectName: activeProj }) },
      { id: 'preview', cat: 'build', icon: 'eye', title: 'Live Preview', desc: 'Responsive view & console', run: () => activeProj ? window.WANav.navigate('preview', { projectName: activeProj, entryFile: 'index.html' }) : toast('Create a project first.', 'info') },
      { id: 'server', cat: 'build', icon: 'server', title: 'Local Server', desc: '127.0.0.1 HTTP server', run: () => activeProj ? window.WAPreview?.openServerSheet?.() : toast('Create a project first.', 'info') },
      { id: 'publish', cat: 'build', icon: 'cloudUpload', title: 'Publish & Deploy', desc: 'Static audit & hosting guides', run: () => window.WANav.navigate('publishing', { projectName: activeProj }) },
      { id: 'export', cat: 'build', icon: 'download', title: 'Export ZIP', desc: 'Save or share project archive', run: () => openExportZipModal(activeProj) },
      { id: 'backup', cat: 'build', icon: 'history', title: 'Backup & Restore', desc: 'Verified ZIP snapshots', run: () => window.WANav.navigate('backups') },
      { id: 'git', cat: 'build', icon: 'git', title: 'Git Clone', desc: 'Pull public or private repo', run: () => window.WAApp.openCloneGitDialog() },

      // Design Labs
      { id: 'grad', cat: 'design', icon: 'palette', bg: 'rgba(236,72,153,0.16)', col: '#f472b6', title: 'Gradient Studio', desc: 'Multi-stop linear, radial, conic', run: () => window.WAStudioSuite.openGradientLab() },
      { id: 'shadow', cat: 'design', icon: 'shadow', title: 'Box Shadow Lab', desc: 'Shadow & glassmorphism CSS', run: () => window.WADevToolsPro.openShadowModal() },
      { id: 'grid', cat: 'design', icon: 'grid', title: 'CSS Grid Builder', desc: 'Visual columns, rows & gap', run: () => window.WAStudioSuite.openGridLab() },
      { id: 'flex', cat: 'design', icon: 'layout', title: 'Flexbox Lab', desc: 'Interactive alignment builder', run: () => window.WADevToolsPro.openFlexboxModal() },
      { id: 'anim', cat: 'design', icon: 'sparkles', title: 'Animation Studio', desc: 'Live @keyframes & easing lab', run: () => window.WAStudioSuite.openAnimationLab() },
      { id: 'contrast', cat: 'design', icon: 'sun', title: 'Contrast & Palette', desc: 'WCAG AA/AAA ratio & hues', run: () => window.WAStudioSuite.openContrastLab() },
      { id: 'units', cat: 'design', icon: 'calc', title: 'Unit Converter', desc: 'px, rem, em, vw, vh, pt, %', run: () => window.WAStudioSuite.openUnitsModal() },
      { id: 'color', cat: 'design', icon: 'palette', title: 'Color Picker', desc: 'Classic hex & gradient helper', run: () => window.WADevTools.openColorGradientTool(null) },

      // Code Tools
      { id: 'search', cat: 'code', icon: 'search', title: 'Project Search', desc: 'Find text across files', run: () => window.WADevTools.openGlobalSearchModal(activeProj) },
      { id: 'regex', cat: 'code', icon: 'regex', title: 'Regex Tester', desc: 'Live match highlight & presets', run: () => window.WADevToolsPro.openRegexModal() },
      { id: 'diff', cat: 'code', icon: 'code', title: 'Code Diff', desc: 'Line-by-line LCS comparator', run: () => window.WAStudioSuite.openDiffModal() },
      { id: 'md', cat: 'code', icon: 'edit', title: 'Markdown Studio', desc: 'Live preview & HTML export', run: () => window.WAStudioSuite.openMarkdownLab() },
      { id: 'snips', cat: 'code', icon: 'code', title: 'Code Snippets', desc: 'HTML, CSS, JS & PHP blocks', run: () => window.WADevTools.openSnippetsLibrary(null) },
      { id: 'seo', cat: 'code', icon: 'tag', title: 'SEO Meta Tags', desc: 'OpenGraph & Twitter cards', run: () => window.WADevToolsPro.openSeoModal() },

      // Data & Security
      { id: 'json', cat: 'data', icon: 'braces', title: 'JSON Tool', desc: 'Beautify, minify & validate', run: () => window.WADevToolsPro.openJsonModal() },
      { id: 'enc', cat: 'data', icon: 'lock', title: 'Base64 / URL', desc: 'UTF-8 safe encode & decode', run: () => window.WADevToolsPro.openEncoderModal() },
      { id: 'jwt', cat: 'data', icon: 'shield', title: 'JWT Decoder', desc: 'Offline header & expiry inspect', run: () => window.WAStudioSuite.openJwtModal() },
      { id: 'crypto', cat: 'data', icon: 'shield', bg: 'rgba(16,185,129,0.16)', col: '#34d399', title: 'Hash & UUID Lab', desc: 'SHA-256/512, UUID v4, secrets', run: () => window.WAStudioSuite.openCryptoModal() },
      { id: 'qr', cat: 'data', icon: 'qr', title: 'QR Generator', desc: 'Scannable offline QR codes', run: () => window.WADevToolsPro.openQrModal() },

      // Media & Assets
      { id: 'assetlib', cat: 'media', icon: 'image', bg: 'rgba(139,92,246,0.16)', col: '#a78bfa', title: 'Asset Library', desc: '10 HD images & 8 offline fonts', run: () => window.WANav.navigate('assetlib') },
      { id: 'typo', cat: 'media', icon: 'book', title: 'Typography Lab', desc: 'Preview bundled & Bangla fonts', run: () => window.WAStudioSuite.openTypographyLab() },
      { id: 'svg', cat: 'media', icon: 'layers', title: 'SVG Wave Studio', desc: 'Build & save section dividers', run: () => window.WAStudioSuite.openSvgStudio() },
      { id: 'tpl', cat: 'media', icon: 'sparkles', title: 'Template Gallery', desc: '12 offline starter kits', run: () => window.WANav.navigate('templates') },

      // Learn
      { id: 'docs', cat: 'learn', icon: 'book', title: 'Offline Docs', desc: 'HTML/CSS/JS/PHP/SQL reference', run: () => window.WADevToolsPro.openDocsModal() },
      { id: 'quiz', cat: 'learn', icon: 'checkSquare', title: 'Dev Quiz Lab', desc: 'Interactive skill challenges', run: () => window.WAStudioSuite.openQuizModal() }
    ];

    const paint = () => {
      const q = hubQuery.trim().toLowerCase();
      const filtered = TOOLS.filter((t) =>
        (hubCat === 'all' || t.cat === hubCat) &&
        (!q || t.title.toLowerCase().includes(q) || t.desc.toLowerCase().includes(q) || t.cat.includes(q))
      );

      container.innerHTML = `
        <header class="page-header">
          <div class="page-header-left">
            <div class="page-icon-badge">${svg('layers', 22)}</div>
            <div>
              <h1 class="page-title">Studio Hub</h1>
              <p class="page-subtitle">${TOOLS.length} Pro Tools &bull; ${activeProj ? escapeHtml(activeProj) : '100% Offline Ready'}</p>
            </div>
          </div>
          <button class="icon-btn" id="toolsTermBtn" type="button" aria-label="Project Terminal">${svg('terminal', 19)}</button>
        </header>

        <button type="button" class="pro-hero" id="tBuildApk" data-testid="tools_build_apk_tile" style="min-height:126px;width:100%;text-align:left;padding:16px;">
          <img class="pro-hero-img" src="img/apk_banner.jpg" alt="">
          <div class="pro-hero-scrim"></div>
          <div class="pro-hero-content" style="max-width:86%;">
            <div class="pro-hero-badge">${svg('shield', 11)}<span>Native v1+v2 Compiler</span></div>
            <div class="pro-hero-title" style="font-size:18px;">Build Signed Android APK</div>
            <div class="pro-hero-sub" style="font-size:11.5px;">Package HTML/CSS/JS with RSA-2048 signing, zipalign &amp; custom icon.</div>
          </div>
        </button>

        <div class="hub-search-wrap">
          ${svg('search', 17)}
          <input id="hubSearch" class="hub-search-input" type="search" placeholder="Search 33+ tools, labs, utilities..." value="${escapeHtml(hubQuery)}">
        </div>

        <div class="chip-group" style="margin-bottom:14px;">
          ${CATEGORIES.map((c) => `<button type="button" class="chip ${hubCat === c.id ? 'active' : ''}" data-hub-cat="${c.id}">${c.label}</button>`).join('')}
        </div>

        <div class="tools-grid" id="hubGrid">
          ${filtered.map((t) => `
            <button type="button" class="tool-tile" data-hub-tool="${t.id}">
              <span class="tool-cat-badge">${t.cat}</span>
              <div class="tool-tile-icon" ${t.bg ? `style="background:${t.bg};color:${t.col};"` : ''}>${svg(t.icon, 20)}</div>
              <div class="tool-tile-title">${escapeHtml(t.title)}</div>
              <div class="tool-tile-desc">${escapeHtml(t.desc)}</div>
            </button>
          `).join('') || `<div style="grid-column:1/-1;text-align:center;color:var(--text-muted);padding:24px;">No tools match "${escapeHtml(hubQuery)}".</div>`}
        </div>

        <section class="settings-group" style="margin-top:16px;">
          <div class="settings-group-label">Import &amp; Creator</div>
          <div class="settings-card-list">
            <button type="button" class="setting-card" id="tImportZip">
              <div class="setting-icon">${svg('upload', 20)}</div>
              <div class="setting-body"><div class="setting-title">Import ZIP / Folder</div><div class="setting-desc">Safely extract a website into WA Builder Project</div></div>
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
      container.querySelector('#hubSearch')?.addEventListener('input', (e) => {
        hubQuery = e.target.value;
        const pos = e.target.selectionStart;
        paint();
        const inp = container.querySelector('#hubSearch');
        if (inp) { inp.focus(); inp.setSelectionRange(pos, pos); }
      });
      container.querySelectorAll('[data-hub-cat]').forEach((b) => {
        b.addEventListener('click', () => { haptic('light'); hubCat = b.getAttribute('data-hub-cat'); paint(); });
      });
      container.querySelectorAll('[data-hub-tool]').forEach((b) => {
        b.addEventListener('click', () => {
          haptic('light');
          const tool = TOOLS.find((x) => x.id === b.getAttribute('data-hub-tool'));
          if (tool) tool.run();
        });
      });
      container.querySelector('#tImportZip')?.addEventListener('click', () => window.WAProjects.openImportSheet());
      container.querySelector('#tDevProfile')?.addEventListener('click', () => window.WANav.navigate('developer'));
    };

    paint();
  }

  window.WATools = {
    renderToolsScreen,
    renderBackupScreen,
    renderPublishingScreen,
    openExportZipModal
  };
})();
