(function () {
  const { svg } = window.WAIcons;
  const { escapeHtml, formatBytes, formatDate, toast, confirmDialog } = window.WAUI;
  const { call, on, haptic } = window.WAStorage;

  const SWITCHES = [
    { key: 'fullscreen', label: 'Fullscreen Mode', desc: 'Hide system status & navigation bars' },
    { key: 'hideTitleBar', label: 'Hide Title Bar', desc: 'Use edge-to-edge web viewport' },
    { key: 'showLoading', label: 'Show Loading Progress', desc: 'Top progress bar while pages load' },
    { key: 'allowLongPress', label: 'Allow Long Press', desc: 'Enable text selection & context menu' },
    { key: 'allowZoom', label: 'Allow Pinch Zoom', desc: 'Enable WebView zoom controls' },
    { key: 'pcMode', label: 'Desktop / PC Mode', desc: 'Use desktop viewport & user agent' },
    { key: 'allowAutoplay', label: 'Allow Media Autoplay', desc: 'Play audio/video without tap gesture' },
    { key: 'allowCamera', label: 'Allow Camera Access', desc: 'Forward camera requests inside WebView' },
    { key: 'allowMicrophone', label: 'Allow Microphone Access', desc: 'Forward mic requests inside WebView' }
  ];

  let lastBuildResult = null;

  function slugifyPkg(name) {
    const slug = String(name || 'myapp').toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 24);
    return slug && /^[a-z]/.test(slug) ? slug : `app${slug || '1'}`;
  }

  function validatePackageId(pkg) {
    return /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(String(pkg || '').trim().toLowerCase());
  }

  function renderApkHistoryRows(apks) {
    if (!apks || apks.length === 0) {
      return `<div style="font-size:12.5px;color:var(--text-muted);padding:10px 0;text-align:center;">No compiled APKs saved yet. Build one above!</div>`;
    }
    return apks.map((a) => `
      <div class="apk-history-row" data-apk-row="${escapeHtml(a.fileName)}">
        <span class="hw-proj-icon" style="width:40px;height:40px;border-radius:12px;background:linear-gradient(135deg,#10b981,#047857);flex-shrink:0;">${svg('android', 20)}</span>
        <div style="flex:1;min-width:0;">
          <div style="font-size:13px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(a.fileName)}</div>
          <div style="font-size:11px;color:var(--text-muted);margin-top:2px;">
            ${formatBytes(a.sizeBytes)} · ${formatDate(a.createdAt)} ${a.signedV2 ? '· <span style="color:var(--success);font-weight:700;">v1+v2</span>' : ''}
          </div>
        </div>
        <div class="apk-history-actions">
          <button type="button" class="icon-btn" style="width:38px;height:38px;min-width:38px;min-height:38px;color:var(--success);" data-hist-install="${escapeHtml(a.fileName)}" aria-label="Install">${svg('android', 17)}</button>
          <button type="button" class="icon-btn" style="width:38px;height:38px;min-width:38px;min-height:38px;color:var(--primary);" data-hist-save="${escapeHtml(a.fileName)}" aria-label="Save">${svg('download', 17)}</button>
          <button type="button" class="icon-btn" style="width:38px;height:38px;min-width:38px;min-height:38px;" data-hist-share="${escapeHtml(a.fileName)}" aria-label="Share">${svg('share', 16)}</button>
          <button type="button" class="icon-btn" style="width:38px;height:38px;min-width:38px;min-height:38px;color:var(--danger);" data-hist-del="${escapeHtml(a.fileName)}" aria-label="Delete">${svg('trash', 16)}</button>
        </div>
      </div>
    `).join('');
  }

  function bindApkHistoryActions(root, onDeleted) {
    root.querySelectorAll('[data-hist-install]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const f = btn.getAttribute('data-hist-install');
        const r = await call('installBuiltApk', { apkFileName: f });
        if (!r.ok) toast(r.error || 'Could not launch installer.');
      });
    });
    root.querySelectorAll('[data-hist-save]').forEach((btn) => {
      btn.addEventListener('click', () => call('saveBuiltApk', { apkFileName: btn.getAttribute('data-hist-save') }));
    });
    root.querySelectorAll('[data-hist-share]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const f = btn.getAttribute('data-hist-share');
        const r = await call('shareBuiltApk', { apkFileName: f });
        if (!r.ok) toast(r.error || 'Could not share APK.');
      });
    });
    root.querySelectorAll('[data-hist-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const f = btn.getAttribute('data-hist-del');
        confirmDialog({
          title: 'Delete Built APK?',
          message: `Remove "${f}" from WA Builder Studio's built APKs folder?`,
          confirmText: 'Delete',
          danger: true,
          onConfirm: async () => {
            const r = await call('deleteBuiltApk', { apkFileName: f });
            if (!r.ok) { toast(r.error || 'Could not delete APK.'); return; }
            toast('APK deleted.');
            if (window.WAApp?.refreshState) await window.WAApp.refreshState();
            if (typeof onDeleted === 'function') onDeleted();
          }
        });
      });
    });
  }

  async function renderApkBuilder(container, params = {}) {
    const allProjects = window.WAApp.getState().projects || [];
    let projectName = params.projectName || allProjects[0]?.name || '';
    let isBuilding = false;
    let buildLogs = [];
    let buildPct = 0;
    let hasCustomIcon = false;
    let iconDataUrl = '';
    let htmlFiles = ['index.html'];
    let builtApks = [];

    const loadBuiltList = async () => {
      const r = await call('listBuiltApks');
      builtApks = r.ok && Array.isArray(r.apks) ? r.apks : [];
    };

    const loadCustomIconPreview = async (pName) => {
      iconDataUrl = '';
      if (!pName || !hasCustomIcon) return;
      for (const candidate of ['app-icon.png', 'icon.png']) {
        const res = await call('readFileDataUrl', { projectName: pName, path: candidate });
        if (res.ok && res.dataUrl) {
          iconDataUrl = res.dataUrl;
          return;
        }
      }
    };

    const loadProjectCfg = async (pName) => {
      const defaults = {
        appName: pName || 'My Web App',
        packageName: `com.wabuilder.${slugifyPkg(pName)}`,
        versionName: '1.0.0',
        versionCode: 1,
        homepage: 'index.html',
        titleBarColor: '#0A162C',
        orientation: 'auto',
        fullscreen: false,
        hideTitleBar: false,
        allowLongPress: true,
        showLoading: true,
        allowZoom: false,
        pcMode: false,
        allowAutoplay: false,
        allowCamera: false,
        allowMicrophone: false
      };
      if (!pName) return defaults;
      const [cfgRes, detRes] = await Promise.all([
        call('readAppConfig', { projectName: pName }),
        call('getProjectDetails', { name: pName })
      ]);
      if (detRes.ok && Array.isArray(detRes.files)) {
        const foundHtml = detRes.files.filter((f) => !f.isDirectory && /\.(html|htm)$/i.test(f.name)).map((f) => f.path);
        htmlFiles = foundHtml.length ? foundHtml : ['index.html'];
        hasCustomIcon = detRes.files.some((f) => !f.isDirectory && (f.path.toLowerCase() === 'app-icon.png' || f.path.toLowerCase() === 'icon.png'));
      }
      await loadCustomIconPreview(pName);
      if (cfgRes.ok && cfgRes.config) {
        const c = cfgRes.config;
        return Object.assign({}, defaults, {
          appName: c.appName || defaults.appName,
          packageName: c.packageName || defaults.packageName,
          versionName: c.versionName || defaults.versionName,
          versionCode: Number(c.versionCode) || 1,
          homepage: c.homepage || htmlFiles[0] || 'index.html',
          titleBarColor: /^#[0-9a-fA-F]{6}$/.test(c.titleBarColor || '') ? c.titleBarColor : defaults.titleBarColor,
          orientation: c.orientation || c.screenRotation || 'auto',
          fullscreen: !!(c.fullscreen ?? c.fullscreenMode),
          hideTitleBar: !!c.hideTitleBar,
          allowLongPress: (c.allowLongPress !== undefined) ? !!c.allowLongPress : true,
          showLoading: (c.showLoading ?? c.showLoadingUi) !== false,
          allowZoom: !!c.allowZoom,
          pcMode: !!c.pcMode,
          allowAutoplay: !!(c.allowAutoplay ?? c.allowMediaAutoplay),
          allowCamera: !!c.allowCamera,
          allowMicrophone: !!c.allowMicrophone
        });
      }
      defaults.homepage = htmlFiles[0] || 'index.html';
      return defaults;
    };

    let cfg = await loadProjectCfg(projectName);
    await loadBuiltList();

    const readFormState = () => {
      const next = {
        appName: (container.querySelector('#apkAppName')?.value || '').trim() || projectName,
        packageName: (container.querySelector('#apkPkgName')?.value || '').trim().toLowerCase(),
        versionName: (container.querySelector('#apkVerName')?.value || '').trim() || '1.0.0',
        versionCode: Math.max(1, parseInt(container.querySelector('#apkVerCode')?.value || '1', 10) || 1),
        homepage: (container.querySelector('#apkHomepage')?.value || 'index.html').trim() || 'index.html',
        titleBarColor: (container.querySelector('#apkBarHex')?.value || '#0A162C').trim(),
        orientation: container.querySelector('#apkOrientation')?.value || 'auto'
      };
      SWITCHES.forEach((sw) => {
        next[sw.key] = !!container.querySelector(`[data-apk-sw="${sw.key}"]`)?.checked;
      });
      return next;
    };

    const paint = () => {
      const res = lastBuildResult && (!projectName || lastBuildResult.projectName === projectName) ? lastBuildResult : null;

      container.innerHTML = `
        <header class="top-bar">
          <button class="icon-btn" id="apkBackBtn" type="button" aria-label="Back">${svg('chevronLeft', 22)}</button>
          <div class="top-bar-title" style="flex:1;">APK Builder</div>
          <button class="icon-btn" id="apkMgrBtn" type="button" aria-label="Built APKs">${svg('package', 19)}</button>
          <button class="icon-btn" id="apkSaveCfgBtn" type="button" aria-label="Save Config" title="Save app-config.json">${svg('save', 19)}</button>
        </header>

        <section class="pro-hero" style="min-height:142px;padding:16px;">
          <img class="pro-hero-img" src="img/apk_banner.jpg" alt="">
          <div class="pro-hero-scrim"></div>
          <div class="pro-hero-content" style="max-width:88%;">
            <div class="pro-hero-badge">${svg('shield', 11)}<span>v1 + v2 RSA-2048 Signed</span></div>
            <div class="pro-hero-title" style="font-size:19px;">Native Android APK Compiler</div>
            <div class="pro-hero-sub" style="font-size:11.5px;">Real on-device WebView packaging, custom launcher icon, zipalign, and install-ready signing.</div>
          </div>
        </section>

        ${allProjects.length === 0 ? `
          <div class="empty-state">
            <img class="empty-art" src="img/empty_workspace.jpg" alt="">
            <h3 class="empty-title">No Projects Yet</h3>
            <p class="empty-desc">Create a web project first, then return here to compile it into a signed Android APK.</p>
            <button type="button" class="btn btn-primary" id="apkCreateProjBtn">${svg('plus', 18)}<span>Create Project</span></button>
          </div>
        ` : `
          <div class="apk-card">
            <div class="apk-card-title">${svg('projects', 15)}<span>Source Project &amp; Launcher Icon</span></div>
            <div class="field">
              <label class="field-label" for="apkProjectSel">Web Project</label>
              <select id="apkProjectSel" class="text-input">
                ${allProjects.map((p) => `<option value="${escapeHtml(p.name)}" ${p.name === projectName ? 'selected' : ''}>${escapeHtml(p.name)}</option>`).join('')}
              </select>
            </div>
            <div class="apk-icon-row">
              <div class="apk-icon-preview" id="apkIconBox">
                ${iconDataUrl ? `<img src="${iconDataUrl}" alt="Custom app icon">` : svg('android', 26)}
              </div>
              <div style="flex:1;min-width:0;">
                <div style="font-weight:700;font-size:13.5px;">Launcher Icon</div>
                <div style="font-size:11.5px;color:var(--text-sub);">${hasCustomIcon ? 'Custom icon loaded (app-icon.png / icon.png)' : 'Using default WA Builder wrapper icon'}</div>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" id="apkPickIconBtn">${svg('image', 15)}<span>Pick</span></button>
            </div>
          </div>

          <div class="apk-card">
            <div class="apk-card-title">${svg('package', 15)}<span>App Identity</span></div>
            <div class="field">
              <label class="field-label" for="apkAppName">Application Name</label>
              <input id="apkAppName" class="text-input" type="text" maxlength="40" value="${escapeHtml(cfg.appName)}" placeholder="My Web App">
            </div>
            <div class="field">
              <label class="field-label" for="apkPkgName">Package ID (e.g. com.company.app)</label>
              <input id="apkPkgName" class="text-input" type="text" value="${escapeHtml(cfg.packageName)}" placeholder="com.wabuilder.myapp" style="font-family:var(--font-mono);font-size:13px;">
              <div id="apkPkgHint" style="font-size:11px;margin-top:4px;color:var(--text-muted);">Lowercase letters, numbers, and dots required.</div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              <div class="field" style="margin-bottom:0;">
                <label class="field-label" for="apkVerName">Version Name</label>
                <input id="apkVerName" class="text-input" type="text" value="${escapeHtml(cfg.versionName)}" placeholder="1.0.0">
              </div>
              <div class="field" style="margin-bottom:0;">
                <label class="field-label" for="apkVerCode">Version Code</label>
                <input id="apkVerCode" class="text-input" type="number" min="1" value="${Number(cfg.versionCode) || 1}">
              </div>
            </div>
          </div>

          <div class="apk-card">
            <div class="apk-card-title">${svg('smartphone', 15)}<span>Launch &amp; Appearance</span></div>
            <div class="field">
              <label class="field-label" for="apkHomepage">Entry Page (HTML or HTTPS URL)</label>
              <input id="apkHomepage" class="text-input" list="apkHtmlList" type="text" value="${escapeHtml(cfg.homepage)}">
              <datalist id="apkHtmlList">${htmlFiles.map((f) => `<option value="${escapeHtml(f)}">`).join('')}</datalist>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              <div class="field" style="margin-bottom:0;">
                <label class="field-label" for="apkBarHex">Title Bar Color</label>
                <div style="display:flex;gap:6px;align-items:center;">
                  <input id="apkBarPicker" type="color" class="color-native-input" value="${/^#[0-9a-fA-F]{6}$/.test(cfg.titleBarColor) ? cfg.titleBarColor : '#0A162C'}">
                  <input id="apkBarHex" class="text-input" type="text" maxlength="7" value="${escapeHtml(cfg.titleBarColor)}" style="font-family:var(--font-mono);font-size:12.5px;">
                </div>
              </div>
              <div class="field" style="margin-bottom:0;">
                <label class="field-label" for="apkOrientation">Orientation</label>
                <select id="apkOrientation" class="text-input">
                  <option value="auto" ${cfg.orientation === 'auto' || cfg.orientation === 'sensor' ? 'selected' : ''}>Auto / Sensor</option>
                  <option value="portrait" ${cfg.orientation === 'portrait' ? 'selected' : ''}>Portrait</option>
                  <option value="landscape" ${cfg.orientation === 'landscape' ? 'selected' : ''}>Landscape</option>
                </select>
              </div>
            </div>
          </div>

          <div class="apk-card">
            <div class="apk-card-title">${svg('wrench', 15)}<span>WebView &amp; Permissions</span></div>
            ${SWITCHES.map((sw) => `
              <div class="apk-switch-row">
                <div style="min-width:0;flex:1;">
                  <div style="font-weight:600;">${sw.label}</div>
                  <div style="font-size:11px;color:var(--text-muted);">${sw.desc}</div>
                </div>
                <label class="hw-switch">
                  <input type="checkbox" data-apk-sw="${sw.key}" ${cfg[sw.key] ? 'checked' : ''}>
                  <span class="hw-switch-track"></span>
                </label>
              </div>
            `).join('')}
          </div>

          <button type="button" class="btn btn-primary" id="apkBuildBtn" data-testid="build_apk_button" style="width:100%;min-height:52px;font-size:15px;" ${isBuilding ? 'disabled' : ''}>
            ${isBuilding ? `<div class="hw-spinner" style="border-top-color:#031528;"></div><span>Building &amp; Signing APK...</span>` : `${svg('android', 20)}<span>Build Signed APK</span>`}
          </button>

          ${isBuilding || buildLogs.length > 0 ? `
            <div class="apk-card" style="margin-top:12px;">
              <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700;">
                <span>Build Progress</span>
                <span id="apkPctLabel">${buildPct}%</span>
              </div>
              <div class="hw-progress-track"><div class="hw-progress-fill" id="apkProgBar" style="width:${buildPct}%;"></div></div>
              <div class="apk-build-log" id="apkLogBox">${buildLogs.map((l) => `<div>${escapeHtml(l)}</div>`).join('')}</div>
            </div>
          ` : ''}

          ${res ? `
            <div class="apk-card" style="margin-top:12px;border-color:${res.ok ? 'rgba(16,185,129,0.45)' : 'rgba(244,63,94,0.45)'};">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <div class="apk-card-title" style="margin:0;color:${res.ok ? 'var(--success)' : 'var(--danger)'};">
                  ${svg(res.ok ? 'verified' : 'warning', 17)}
                  <span>${res.ok ? 'APK Verified &amp; Signed' : 'Build Failed'}</span>
                </div>
                ${res.ok ? `<span class="badge success">v1 + v2</span>` : ''}
              </div>
              ${res.ok ? `
                <div class="apk-verify-grid">
                  <div class="apk-verify-item"><div class="apk-verify-label">File</div><div class="apk-verify-val">${escapeHtml(res.apkFileName)}</div></div>
                  <div class="apk-verify-item"><div class="apk-verify-label">Size</div><div class="apk-verify-val">${formatBytes(res.sizeBytes)}</div></div>
                  <div class="apk-verify-item"><div class="apk-verify-label">Package ID</div><div class="apk-verify-val">${escapeHtml(res.packageName)}</div></div>
                  <div class="apk-verify-item"><div class="apk-verify-label">Files Bundled</div><div class="apk-verify-val">${res.filesBundled} assets</div></div>
                </div>
                <div style="font-size:10.5px;color:var(--text-muted);font-family:var(--font-mono);word-break:break-all;margin-bottom:12px;">
                  SHA-256 Cert: ${escapeHtml(res.certSha256 || '')}
                </div>
                <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;">
                  <button type="button" class="btn btn-success btn-sm" id="apkInstallBtn" data-testid="install_apk_button">${svg('android', 15)}<span>Install</span></button>
                  <button type="button" class="btn btn-primary btn-sm" id="apkSaveFileBtn" data-testid="save_apk_button">${svg('download', 15)}<span>Save .APK</span></button>
                  <button type="button" class="btn btn-secondary btn-sm" id="apkShareBtn" data-testid="share_apk_button">${svg('share', 15)}<span>Share</span></button>
                </div>
              ` : `
                <p style="font-size:12.5px;color:var(--danger);margin-top:8px;">${escapeHtml(res.error || 'Unknown error.')}</p>
              `}
            </div>
          ` : ''}

          <div class="apk-card" style="margin-top:12px;">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
              <div class="apk-card-title" style="margin:0;">${svg('history', 15)}<span>Built APKs (${builtApks.length})</span></div>
              <button type="button" class="section-action" id="apkOpenAllMgr" style="font-size:11.5px;">Manage ${svg('chevronRight', 13)}</button>
            </div>
            <div id="apkHistoryInline">${renderApkHistoryRows(builtApks.slice(0, 5))}</div>
          </div>

          <div class="hw-notice-banner amber" style="margin-top:12px;">
            <span class="hw-notice-text">
              APKs are signed with a persistent local self-signed 2048-bit RSA certificate (v1 + v2). Android may ask you to allow <strong>Install unknown apps</strong> on first install. Server-side PHP/MySQL scripts require an external host.
            </span>
          </div>
        `}
      `;

      container.querySelector('#apkBackBtn')?.addEventListener('click', () => window.WANav.back());
      container.querySelector('#apkMgrBtn')?.addEventListener('click', () => window.WANav.navigate('apkmanager'));
      container.querySelector('#apkOpenAllMgr')?.addEventListener('click', () => window.WANav.navigate('apkmanager'));
      container.querySelector('#apkCreateProjBtn')?.addEventListener('click', () => window.WAApp.openCreateProjectDialog('base'));

      if (allProjects.length === 0) return;

      bindApkHistoryActions(container, async () => {
        await loadBuiltList();
        paint();
      });

      container.querySelector('#apkProjectSel')?.addEventListener('change', async (e) => {
        projectName = e.target.value;
        cfg = await loadProjectCfg(projectName);
        buildLogs = [];
        buildPct = 0;
        paint();
      });

      const picker = container.querySelector('#apkBarPicker');
      const hex = container.querySelector('#apkBarHex');
      picker?.addEventListener('input', () => { if (hex) hex.value = picker.value.toUpperCase(); });
      hex?.addEventListener('input', () => {
        if (/^#[0-9a-fA-F]{6}$/.test(hex.value) && picker) picker.value = hex.value;
      });

      const pkgInput = container.querySelector('#apkPkgName');
      const pkgHint = container.querySelector('#apkPkgHint');
      const checkPkg = () => {
        const val = pkgInput?.value || '';
        const valid = validatePackageId(val);
        if (pkgHint) {
          pkgHint.textContent = valid ? 'Valid Android Package ID.' : 'Use lowercase letters, numbers, and dots (e.g. com.example.app).';
          pkgHint.style.color = valid ? 'var(--success)' : 'var(--danger)';
        }
      };
      pkgInput?.addEventListener('input', checkPkg);
      checkPkg();

      container.querySelector('#apkPickIconBtn')?.addEventListener('click', () => {
        cfg = readFormState();
        call('pickApkIcon', { projectName });
      });

      container.querySelector('#apkSaveCfgBtn')?.addEventListener('click', async () => {
        cfg = readFormState();
        const saveRes = await call('saveAppConfig', { projectName, config: cfg });
        toast(saveRes.ok ? 'Saved app-config.json.' : (saveRes.error || 'Save failed.'));
      });

      container.querySelector('#apkBuildBtn')?.addEventListener('click', async () => {
        cfg = readFormState();
        if (!validatePackageId(cfg.packageName)) {
          toast('Please enter a valid Android Package ID (e.g. com.example.app).');
          return;
        }
        haptic('medium');
        await call('saveAppConfig', { projectName, config: cfg });

        isBuilding = true;
        buildPct = 4;
        buildLogs = ['> Starting real on-device APK compilation...'];
        paint();

        const result = await call('buildProjectApk', Object.assign({ projectName }, cfg));
        isBuilding = false;
        lastBuildResult = Object.assign({}, result, { projectName });
        if (result.ok) {
          buildPct = 100;
          buildLogs.push(`> SUCCESS: ${result.apkFileName} (${formatBytes(result.sizeBytes)})`);
          haptic('success');
          toast('Signed APK ready to install!');
          await Promise.all([loadBuiltList(), window.WAApp?.refreshState?.()]);
        } else {
          buildLogs.push(`> ERROR: ${result.error || 'Build failed'}`);
          haptic('heavy');
          toast(result.error || 'APK build failed.');
        }
        paint();
      });

      container.querySelector('#apkInstallBtn')?.addEventListener('click', async () => {
        if (!res?.apkFileName) return;
        const r = await call('installBuiltApk', { apkFileName: res.apkFileName });
        if (!r.ok) toast(r.error || 'Could not launch installer.');
      });
      container.querySelector('#apkSaveFileBtn')?.addEventListener('click', () => {
        if (!res?.apkFileName) return;
        call('saveBuiltApk', { apkFileName: res.apkFileName });
      });
      container.querySelector('#apkShareBtn')?.addEventListener('click', async () => {
        if (!res?.apkFileName) return;
        const r = await call('shareBuiltApk', { apkFileName: res.apkFileName });
        if (!r.ok) toast(r.error || 'Could not share APK.');
      });
    };

    const offProg = on('apkBuildProgress', (ev) => {
      buildPct = Math.max(0, Math.min(100, Number(ev.percent) || 0));
      if (ev.message) buildLogs.push(`> ${ev.message}`);
      const bar = container.querySelector('#apkProgBar');
      const pct = container.querySelector('#apkPctLabel');
      const logBox = container.querySelector('#apkLogBox');
      if (bar) bar.style.width = `${buildPct}%`;
      if (pct) pct.textContent = `${buildPct}%`;
      if (logBox) {
        logBox.innerHTML = buildLogs.map((l) => `<div>${escapeHtml(l)}</div>`).join('');
        logBox.scrollTop = logBox.scrollHeight;
      }
    });

    const offIcon = on('apkIconPicked', async (ev) => {
      if (ev.ok) {
        hasCustomIcon = true;
        await loadCustomIconPreview(projectName);
        toast('Custom icon saved as app-icon.png.');
        paint();
      } else if (!ev.cancelled && ev.error) {
        toast(ev.error);
      }
    });

    const offSave = on('apkSaveComplete', (ev) => {
      if (ev.ok) toast(`Saved ${ev.apkFileName} to device!`);
      else if (!ev.cancelled && ev.error) toast(ev.error);
    });

    paint();

    return () => {
      offProg();
      offIcon();
      offSave();
    };
  }

  async function renderApkManager(container) {
    const loadAndPaint = async () => {
      const r = await call('listBuiltApks');
      const apks = r.ok && Array.isArray(r.apks) ? r.apks : [];
      const totalBytes = apks.reduce((acc, a) => acc + (Number(a.sizeBytes) || 0), 0);

      container.innerHTML = `
        <header class="top-bar">
          <button class="icon-btn" id="amBackBtn" type="button" aria-label="Back">${svg('chevronLeft', 22)}</button>
          <div class="top-bar-title" style="flex:1;">Built APKs Manager</div>
          <button class="icon-btn" id="amNewBtn" type="button" aria-label="Build New">${svg('plus', 20)}</button>
        </header>

        <div class="pro-metrics" style="grid-template-columns:repeat(3,1fr);">
          <div class="pro-metric">
            <div class="pro-metric-val green">${apks.length}</div>
            <div class="pro-metric-lbl">Signed APKs</div>
          </div>
          <div class="pro-metric">
            <div class="pro-metric-val cyan">${formatBytes(totalBytes)}</div>
            <div class="pro-metric-lbl">Total Size</div>
          </div>
          <div class="pro-metric">
            <div class="pro-metric-val">v1+v2</div>
            <div class="pro-metric-lbl">Scheme</div>
          </div>
        </div>

        ${apks.length === 0 ? `
          <div class="empty-state">
            <img class="empty-art" src="img/apk_banner.jpg" alt="">
            <h3 class="empty-title">No Built APKs Yet</h3>
            <p class="empty-desc">Compile any web project into a real signed Android APK right on your device.</p>
            <button type="button" class="btn btn-primary btn-sm" id="amBuildFirst">${svg('android', 16)}<span>Open APK Builder</span></button>
          </div>
        ` : `
          <div class="apk-card">
            <div class="apk-card-title">${svg('package', 15)}<span>Compiled Packages</span></div>
            ${renderApkHistoryRows(apks)}
          </div>
        `}
      `;

      container.querySelector('#amBackBtn')?.addEventListener('click', () => window.WANav.back());
      container.querySelector('#amNewBtn')?.addEventListener('click', () => window.WANav.navigate('apkbuilder'));
      container.querySelector('#amBuildFirst')?.addEventListener('click', () => window.WANav.navigate('apkbuilder'));
      bindApkHistoryActions(container, loadAndPaint);
    };

    const offSave = on('apkSaveComplete', (ev) => {
      if (ev.ok) toast(`Saved ${ev.apkFileName} to device!`);
      else if (!ev.cancelled && ev.error) toast(ev.error);
    });

    await loadAndPaint();
    return () => offSave();
  }

  window.WANav.register('apkbuilder', renderApkBuilder);
  window.WANav.register('appconvert', renderApkBuilder);
  window.WANav.register('apkmanager', renderApkManager);
})();
