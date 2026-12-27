(function () {
  const { svg } = window.WAIcons;
  const { escapeHtml, toast, openModal, radioDialog } = window.WAUI;
  const { call, on, haptic } = window.WAStorage;

  const PRESETS = [
    { id: 'mobile', label: 'Mobile', w: 390, h: 844 },
    { id: 'small', label: 'Small', w: 360, h: 640 },
    { id: 'large', label: 'Large', w: 430, h: 932 },
    { id: 'tablet', label: 'Tablet', w: 768, h: 1024 },
    { id: 'desktop', label: 'Desktop', w: 1280, h: 720 },
    { id: 'custom', label: 'Custom', w: 412, h: 800 }
  ];

  const state = {
    projectName: '',
    entryFile: 'index.html',
    serverUrl: '',
    serverRunning: false,
    presetId: 'mobile',
    customW: 412,
    customH: 800,
    landscape: false,
    zoom: 100,
    fullscreen: false,
    consoleOpen: false,
    consoleFilter: 'all', // all | log | warn | error
    logs: [],
    canBack: false,
    canForward: false,
    loading: false
  };

  let rootContainer = null;
  let resizeObserver = null;
  let unsubModal = null;
  let boundEvents = false;
  let lastRefreshTimer = null;

  function formatTime(ts) {
    const d = new Date(ts || Date.now());
    const p = (n) => String(n).padStart(2, '0');
    return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  }

  function bindGlobalPreviewEvents() {
    if (boundEvents) return;
    boundEvents = true;

    on('previewConsole', (ev) => {
      state.logs.push({
        level: ev.level || 'log',
        message: ev.message || '',
        source: ev.source || '',
        line: Number(ev.line) || 0,
        timestamp: ev.timestamp || Date.now()
      });
      if (state.logs.length > 250) state.logs.shift();
      renderConsoleLogs();
    });

    on('previewState', (ev) => {
      state.loading = Boolean(ev.loading);
      state.canBack = Boolean(ev.canBack);
      state.canForward = Boolean(ev.canForward);
      if (rootContainer) {
        const backBtn = rootContainer.querySelector('#pvBackHistBtn');
        const fwdBtn = rootContainer.querySelector('#pvFwdHistBtn');
        const relBtn = rootContainer.querySelector('#pvReloadBtn');
        if (backBtn) backBtn.disabled = !state.canBack;
        if (fwdBtn) fwdBtn.disabled = !state.canForward;
        if (relBtn && state.loading) {
          relBtn.classList.remove('spin-once');
          void relBtn.offsetWidth;
          relBtn.classList.add('spin-once');
        }
      }
    });
  }

  function getTargetDimensions() {
    const preset = PRESETS.find((p) => p.id === state.presetId) || PRESETS[0];
    let w = state.presetId === 'custom' ? state.customW : preset.w;
    let h = state.presetId === 'custom' ? state.customH : preset.h;
    if (state.landscape && w < h) {
      const tmp = w; w = h; h = tmp;
    } else if (!state.landscape && w > h && state.presetId !== 'desktop') {
      const tmp = w; w = h; h = tmp;
    }
    return { w, h };
  }

  function syncNativePreviewBounds() {
    if (!rootContainer) {
      call('previewHide');
      return;
    }
    if (window.WAUI.hasOpenModal()) {
      call('previewHide');
      return;
    }
    const stage = rootContainer.querySelector('#pvStage');
    const frame = rootContainer.querySelector('#pvDeviceFrame');
    const box = rootContainer.querySelector('#pvViewportBox');
    if (!stage || !frame || !box || !state.serverRunning) {
      call('previewHide');
      return;
    }

    const dim = getTargetDimensions();
    if (state.fullscreen) {
      frame.style.width = '100%';
      frame.style.height = '100%';
    } else {
      const stageRect = stage.getBoundingClientRect();
      const maxW = Math.max(120, stageRect.width - 20);
      const maxH = Math.max(120, stageRect.height - 20);
      const scale = Math.min(maxW / dim.w, maxH / dim.h, 1);
      frame.style.width = `${Math.round(dim.w * scale)}px`;
      frame.style.height = `${Math.round(dim.h * scale)}px`;
    }

    const dimBadge = rootContainer.querySelector('#pvDimBadge');
    if (dimBadge) dimBadge.textContent = `${dim.w}×${dim.h} • ${state.zoom}%`;

    requestAnimationFrame(() => {
      if (!rootContainer || window.WAUI.hasOpenModal() || !state.serverRunning) {
        call('previewHide');
        return;
      }
      const r = box.getBoundingClientRect();
      call('previewBounds', {
        left: r.left,
        top: r.top,
        width: r.width,
        height: r.height,
        visible: r.width > 30 && r.height > 30,
        zoom: state.zoom
      });
    });
  }

  function renderConsoleLogs() {
    if (!rootContainer) return;
    const errCount = state.logs.filter((l) => l.level === 'error').length;
    const warnCount = state.logs.filter((l) => l.level === 'warn').length;
    const badge = rootContainer.querySelector('#pvConsoleBadge');
    if (badge) {
      badge.className = `badge ${errCount > 0 ? 'danger' : warnCount > 0 ? 'warning' : 'success'}`;
      badge.textContent = errCount > 0 ? `${errCount} Err` : warnCount > 0 ? `${warnCount} Warn` : `${state.logs.length}`;
    }

    const listEl = rootContainer.querySelector('#pvConsoleLogs');
    if (!listEl) return;
    const filtered = state.consoleFilter === 'all'
      ? state.logs
      : state.logs.filter((l) => l.level === state.consoleFilter);

    if (filtered.length === 0) {
      listEl.innerHTML = `<div style="padding:14px;text-align:center;color:var(--text-subtle);">No ${state.consoleFilter === 'all' ? '' : state.consoleFilter + ' '}console messages yet.</div>`;
      return;
    }

    listEl.innerHTML = filtered.slice(-120).map((entry) => {
      const canJump = Boolean(entry.source && !entry.source.startsWith('http'));
      return `
        <div class="con-row ${escapeHtml(entry.level)}">
          <span class="con-time">${formatTime(entry.timestamp)}</span>
          <span style="flex:1;min-width:0;">${escapeHtml(entry.message)}</span>
          ${canJump ? `<button type="button" class="con-src-btn" data-src="${escapeHtml(entry.source)}" data-line="${entry.line || 1}">${escapeHtml(entry.source.split('/').pop())}${entry.line > 0 ? ':' + entry.line : ''}</button>` : ''}
        </div>`;
    }).join('');

    listEl.scrollTop = listEl.scrollHeight;
    listEl.querySelectorAll('.con-src-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        haptic('light');
        const src = btn.getAttribute('data-src');
        const line = Number(btn.getAttribute('data-line')) || 1;
        window.WANav.navigate('editor', { projectName: state.projectName, path: src, jumpLine: line });
      });
    });
  }

  async function ensureServerAndLoad(entryFile = state.entryFile) {
    if (!state.projectName) return;
    state.entryFile = entryFile || 'index.html';
    const res = await call('startServer', {
      projectName: state.projectName,
      port: window.WAApp.state.settings.previewPreferredPort || 0
    });
    if (!res.ok) {
      state.serverRunning = false;
      state.serverUrl = '';
      toast(res.error || 'Could not start local preview server.', 'error', 3600);
      renderShell();
      return;
    }
    state.serverRunning = true;
    state.serverUrl = res.url || '';
    const targetUrl = `${state.serverUrl}${encodeURI(state.entryFile.replace(/^\/+/, ''))}?_t=${Date.now()}`;
    renderShell();
    await call('previewLoad', { url: targetUrl });
    syncNativePreviewBounds();
  }

  function openCustomViewportDialog() {
    openModal({
      title: 'Custom Viewport Size',
      variant: 'center',
      bodyHtml: `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="pvCustomW">Width (px)</label>
            <input id="pvCustomW" class="text-input" type="number" min="240" max="2560" value="${state.customW}" />
          </div>
          <div class="field" style="margin-bottom:0">
            <label class="field-label" for="pvCustomH">Height (px)</label>
            <input id="pvCustomH" class="text-input" type="number" min="240" max="2560" value="${state.customH}" />
          </div>
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-action="cancel">Cancel</button>
        <button type="button" class="btn btn-primary" data-action="apply">Apply</button>
      `,
      onMount(el, h) {
        el.querySelector('[data-action="cancel"]')?.addEventListener('click', () => h.close());
        el.querySelector('[data-action="apply"]')?.addEventListener('click', () => {
          state.customW = Math.max(240, Math.min(2560, Number(el.querySelector('#pvCustomW').value) || 412));
          state.customH = Math.max(240, Math.min(2560, Number(el.querySelector('#pvCustomH').value) || 800));
          state.presetId = 'custom';
          h.close();
          renderShell();
        });
      }
    });
  }

  function openServerSheet() {
    const s = window.WAApp.state.settings;
    openModal({
      title: 'Local Development Server',
      variant: 'sheet',
      bodyHtml: `
        <div class="info-box" style="margin-bottom:12px;">
          <span class="info-box-icon">${svg('server', 18)}</span>
          <span>Bound strictly to <strong>127.0.0.1 (loopback only)</strong>. Your files are isolated to <em>${escapeHtml(state.projectName)}</em> and never exposed publicly.</span>
        </div>
        <div class="setting-card static" style="margin-bottom:10px;">
          <div class="setting-body">
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="setting-title">${state.serverRunning ? 'Server Running' : 'Server Stopped'}</span>
              <span class="badge ${state.serverRunning ? 'success' : 'warning'}">${state.serverRunning ? 'Online' : 'Offline'}</span>
            </div>
            <div class="setting-desc" style="font-family:var(--font-mono);margin-top:4px;">${escapeHtml(state.serverUrl || 'Not started')}</div>
          </div>
        </div>
        <div class="info-box" style="margin-bottom:14px;">
          <span class="info-box-icon">${svg('warning', 18)}</span>
          <span><strong>PHP Runtime:</strong> Offline PHP execution is not bundled on Android. PHP files can be edited, saved, and syntax-highlighted, while static HTML/CSS/JS/assets are served live.</span>
        </div>
        <div class="action-list">
          <button type="button" class="action-item" id="srvToggleBtn">${svg(state.serverRunning ? 'x' : 'play', 18)}<span>${state.serverRunning ? 'Stop Local Server' : 'Start Local Server'}</span></button>
          <button type="button" class="action-item" id="srvPortBtn">${svg('sliders', 18)}<span>Preferred Port: ${s.previewPreferredPort || 'Auto'}</span></button>
          ${state.serverRunning ? `
            <button type="button" class="action-item" id="srvCopyBtn">${svg('copy', 18)}<span>Copy Local URL</span></button>
            <button type="button" class="action-item" id="srvOpenBrowserBtn">${svg('externalLink', 18)}<span>Open in Device Browser</span></button>` : ''}
        </div>
      `,
      onMount(el, h) {
        el.querySelector('#srvToggleBtn')?.addEventListener('click', async () => {
          h.close();
          if (state.serverRunning) {
            await call('stopServer');
            state.serverRunning = false;
            state.serverUrl = '';
            renderShell();
            toast('Local server stopped.', 'info', 1800);
          } else {
            await ensureServerAndLoad();
          }
        });
        el.querySelector('#srvPortBtn')?.addEventListener('click', () => {
          h.close();
          radioDialog({
            title: 'Preferred Local Port',
            options: [
              { value: '0', label: 'Auto (Recommended)', desc: 'Picks first open port (8080, 8088, ...)' },
              { value: '8080', label: '8080', desc: 'Standard HTTP dev port' },
              { value: '8088', label: '8088', desc: 'Alternate dev port' },
              { value: '3000', label: '3000', desc: 'Frontend convention' },
              { value: '5500', label: '5500', desc: 'Live Server convention' }
            ],
            selectedValue: String(s.previewPreferredPort || 0),
            onSelect: async (val) => {
              await window.WAApp.updateSettings({ previewPreferredPort: Number(val) });
              if (state.serverRunning) {
                await call('stopServer');
                await ensureServerAndLoad();
              }
            }
          });
        });
        el.querySelector('#srvCopyBtn')?.addEventListener('click', async () => {
          try { await navigator.clipboard.writeText(state.serverUrl); toast('Copied localhost URL', 'success', 1500); }
          catch (_e) { toast(state.serverUrl, 'info', 2500); }
        });
        el.querySelector('#srvOpenBrowserBtn')?.addEventListener('click', async () => {
          h.close();
          const res = await call('openLocalUrl', { url: state.serverUrl });
          if (!res.ok) toast(res.error || 'Could not open browser.', 'error');
        });
      }
    });
  }

  function renderShell() {
    if (!rootContainer) return;
    rootContainer.innerHTML = `
      <div class="pv-shell">
        <header class="pv-topbar">
          <button type="button" class="icon-btn ghost" id="pvExitBtn" aria-label="Back">${svg('chevronLeft', 21)}</button>
          <button type="button" class="pv-url-bar" id="pvServerBtn" aria-label="Server info">
            <span class="pv-status-dot ${state.serverRunning ? 'on' : ''}"></span>
            <span style="overflow:hidden;text-overflow:ellipsis;">${escapeHtml(state.serverRunning ? `${state.serverUrl}${state.entryFile}` : `${state.projectName} — Server off`)}</span>
          </button>
          <button type="button" class="icon-btn ghost" id="pvReloadBtn" aria-label="Reload preview">${svg('refresh', 18)}</button>
          <button type="button" class="icon-btn ghost" id="pvFullscreenBtn" aria-label="Toggle fullscreen">${svg(state.fullscreen ? 'x' : 'maximize', 18)}</button>
        </header>

        ${!state.fullscreen ? `
          <div class="pv-controls">
            <button type="button" class="icon-btn ghost" id="pvBackHistBtn" ${state.canBack ? '' : 'disabled'} aria-label="Navigate back">${svg('arrowLeft', 16)}</button>
            <button type="button" class="icon-btn ghost" id="pvFwdHistBtn" ${state.canForward ? '' : 'disabled'} aria-label="Navigate forward">${svg('arrowRight', 16)}</button>
            <span class="tb-sep"></span>
            ${PRESETS.map((p) =>
              `<button type="button" class="chip ${state.presetId === p.id ? 'active' : ''}" data-preset="${p.id}">${escapeHtml(p.label)}</button>`
            ).join('')}
            <button type="button" class="chip ${state.landscape ? 'active' : ''}" id="pvRotateBtn">${svg('rotateCw', 14)}<span>${state.landscape ? 'Land' : 'Port'}</span></button>
            <button type="button" class="chip" id="pvZoomBtn">${state.zoom}%</button>
            <button type="button" class="chip" id="pvEditBtn">${svg('code', 14)}<span>Code</span></button>
          </div>` : ''}

        <div class="pv-stage ${state.fullscreen ? 'fullscreen' : ''}" id="pvStage">
          <div class="pv-device-frame" id="pvDeviceFrame">
            <div class="pv-viewport-box" id="pvViewportBox">
              ${!state.serverRunning ? `
                <div class="pv-placeholder">
                  ${svg('globe', 36)}
                  <strong style="color:var(--text);">Local Preview Ready</strong>
                  <span>Tap Start Server to load your real project files on 127.0.0.1.</span>
                  <button type="button" class="btn btn-primary btn-sm" id="pvStartNowBtn">${svg('play', 15)}<span>Start Server</span></button>
                </div>` : ''}
            </div>
          </div>
          <span class="pv-dim-badge" id="pvDimBadge"></span>
        </div>

        <div class="pv-console ${state.consoleOpen ? '' : 'collapsed'}" id="pvConsole">
          <div class="pv-console-bar">
            <button type="button" class="chip" id="pvToggleConsoleBtn">
              ${svg('terminal', 14)}
              <span>Console</span>
              <span class="badge success" id="pvConsoleBadge">0</span>
            </button>
            <div style="display:flex;align-items:center;gap:4px;">
              ${state.consoleOpen ? `
                <button type="button" class="chip ${state.consoleFilter === 'all' ? 'active' : ''}" data-con-filter="all">All</button>
                <button type="button" class="chip ${state.consoleFilter === 'log' ? 'active' : ''}" data-con-filter="log">Log</button>
                <button type="button" class="chip ${state.consoleFilter === 'warn' ? 'active' : ''}" data-con-filter="warn">Warn</button>
                <button type="button" class="chip ${state.consoleFilter === 'error' ? 'active' : ''}" data-con-filter="error">Err</button>
                <button type="button" class="icon-btn ghost" id="pvClearConsoleBtn" aria-label="Clear console">${svg('trash', 15)}</button>` : `
                <button type="button" class="chip" id="pvAutoRefBtn">${window.WAApp.state.settings.previewAutoRefresh !== false ? 'Auto' : 'Manual'}</button>`}
            </div>
          </div>
          <div class="pv-console-logs" id="pvConsoleLogs"></div>
        </div>
      </div>
    `;

    rootContainer.querySelector('#pvExitBtn')?.addEventListener('click', () => {
      if (state.fullscreen) { state.fullscreen = false; renderShell(); }
      else window.WANav.back();
    });
    rootContainer.querySelector('#pvServerBtn')?.addEventListener('click', () => { haptic('light'); openServerSheet(); });
    rootContainer.querySelector('#pvStartNowBtn')?.addEventListener('click', () => { haptic('light'); ensureServerAndLoad(); });
    rootContainer.querySelector('#pvReloadBtn')?.addEventListener('click', () => {
      haptic('light');
      if (!state.serverRunning) ensureServerAndLoad();
      else call('previewReload');
    });
    rootContainer.querySelector('#pvFullscreenBtn')?.addEventListener('click', () => {
      haptic('light');
      state.fullscreen = !state.fullscreen;
      renderShell();
    });
    rootContainer.querySelector('#pvBackHistBtn')?.addEventListener('click', () => call('previewBack'));
    rootContainer.querySelector('#pvFwdHistBtn')?.addEventListener('click', () => call('previewForward'));
    rootContainer.querySelector('#pvRotateBtn')?.addEventListener('click', () => {
      haptic('light');
      state.landscape = !state.landscape;
      renderShell();
    });
    rootContainer.querySelector('#pvZoomBtn')?.addEventListener('click', () => {
      haptic('light');
      radioDialog({
        title: 'Preview Zoom',
        options: ['50', '75', '100', '125', '150'].map((z) => ({ value: z, label: `${z}%` })),
        selectedValue: String(state.zoom),
        onSelect: (val) => { state.zoom = Number(val); syncNativePreviewBounds(); renderShell(); }
      });
    });
    rootContainer.querySelector('#pvEditBtn')?.addEventListener('click', () => {
      haptic('light');
      window.WANav.navigate('editor', { projectName: state.projectName, path: state.entryFile });
    });
    rootContainer.querySelectorAll('[data-preset]').forEach((chip) => {
      chip.addEventListener('click', () => {
        haptic('light');
        const id = chip.getAttribute('data-preset');
        if (id === 'custom') openCustomViewportDialog();
        else { state.presetId = id; renderShell(); }
      });
    });
    rootContainer.querySelector('#pvToggleConsoleBtn')?.addEventListener('click', () => {
      haptic('light');
      state.consoleOpen = !state.consoleOpen;
      renderShell();
    });
    rootContainer.querySelectorAll('[data-con-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.consoleFilter = btn.getAttribute('data-con-filter');
        renderShell();
      });
    });
    rootContainer.querySelector('#pvClearConsoleBtn')?.addEventListener('click', () => {
      state.logs = [];
      renderConsoleLogs();
    });
    rootContainer.querySelector('#pvAutoRefBtn')?.addEventListener('click', async () => {
      const next = window.WAApp.state.settings.previewAutoRefresh === false;
      await window.WAApp.updateSettings({ previewAutoRefresh: next });
      toast(next ? 'Auto-refresh on save enabled' : 'Manual preview refresh mode', 'info', 1600);
      renderShell();
    });

    renderConsoleLogs();
    syncNativePreviewBounds();
  }

  function onProjectSaved(projectName) {
    if (!state.serverRunning || state.projectName !== projectName) return;
    if (window.WAApp.state.settings.previewAutoRefresh === false) return;
    if (lastRefreshTimer) clearTimeout(lastRefreshTimer);
    lastRefreshTimer = setTimeout(() => {
      if (state.serverRunning && state.projectName === projectName) {
        call('previewReload');
      }
    }, 260);
  }

  function renderPreviewScreen(container, params) {
    bindGlobalPreviewEvents();
    rootContainer = container;
    if (params?.projectName) state.projectName = params.projectName;
    if (params?.entryFile) state.entryFile = params.entryFile;
    if (params?.openConsole) state.consoleOpen = true;

    renderShell();
    ensureServerAndLoad(state.entryFile);

    if (resizeObserver) resizeObserver.disconnect();
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => syncNativePreviewBounds());
      resizeObserver.observe(container);
    }
    unsubModal = window.WAUI.onModalVisibilityChange(() => syncNativePreviewBounds());
    window.addEventListener('resize', syncNativePreviewBounds);

    return function cleanup() {
      rootContainer = null;
      if (resizeObserver) { resizeObserver.disconnect(); resizeObserver = null; }
      if (typeof unsubModal === 'function') { unsubModal(); unsubModal = null; }
      window.removeEventListener('resize', syncNativePreviewBounds);
      call('previewHide');
    };
  }

  window.WAPreview = {
    renderPreviewScreen,
    onProjectSaved,
    openServerSheet,
    getActiveProject: () => state.projectName,
    getServerUrl: () => state.serverUrl,
    isRunning: () => state.serverRunning
  };
})();
