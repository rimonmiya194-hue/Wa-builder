(function () {
  const { svg, studioLogo } = window.WAIcons;
  const { escapeHtml, toast, showPopupMenu, openModal } = window.WAUI;
  const { call, on } = window.WAStorage;

  let rootContainer = null;
  let unsubModal = null;
  let resizeObs = null;
  let serverUrl = '';
  let pcMode = false;
  let viewportMode = 'full'; // 'full' | 'mobile' | 'tablet'
  let consoleOpen = false;
  let logs = [];
  let activeProject = '';
  let bound = false;

  function ensureListeners() {
    if (bound) return;
    bound = true;
    on('previewConsole', (ev) => {
      logs.push({
        level: ev.level || 'log',
        message: ev.message || '',
        source: ev.source || '',
        line: Number(ev.line) || 0
      });
      if (logs.length > 200) logs.shift();
      paintLogs();
    });
  }

  function paintLogs() {
    if (!rootContainer || !consoleOpen) return;
    const box = rootContainer.querySelector('#pvConsoleLogs');
    if (!box) return;
    if (logs.length === 0) {
      box.innerHTML = `<div style="color:var(--text-sub);padding:8px 0;">No console messages yet.</div>`;
      return;
    }
    box.innerHTML = logs.map((l) => `
      <div class="hw-log-row ${l.level}">
        <span style="word-break:break-word;flex:1;">${escapeHtml(l.message)}</span>
        ${l.source ? `<button type="button" data-jump-src="${escapeHtml(l.source)}" data-jump-ln="${l.line}" style="color:var(--primary);font-size:11px;white-space:nowrap;">${escapeHtml(l.source)}:${l.line}</button>` : ''}
      </div>
    `).join('');
    box.querySelectorAll('[data-jump-src]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const filePath = btn.getAttribute('data-jump-src');
        const line = Number(btn.getAttribute('data-jump-ln')) || 1;
        call('previewHide');
        window.WANav.navigate('editor', { projectName: activeProject, filePath, line });
      });
    });
  }

  function syncBounds() {
    if (!rootContainer || !serverUrl || window.WAUI.hasOpenModal()) {
      call('previewHide');
      return;
    }
    const slot = rootContainer.querySelector('#pvSlot');
    if (!slot) { call('previewHide'); return; }
    const r = slot.getBoundingClientRect();
    if (r.width < 24 || r.height < 24) { call('previewHide'); return; }
    call('previewBounds', {
      left: r.left, top: r.top, width: r.width, height: r.height, visible: true, zoom: 100
    });
  }

  function openServerSheet() {
    const pName = activeProject || window.WAApp.getState().projects?.[0]?.name || '';
    const preferredPort = window.WAApp.getState().settings.previewPreferredPort || 45267;
    openModal({
      title: 'Local HTTP Server',
      variant: 'sheet',
      bodyHtml: `
        <p style="font-size:13px;color:var(--text-sub);margin-bottom:10px;">
          Serves static HTML, CSS, JavaScript, JSON, and media files over <code>127.0.0.1:${preferredPort}</code>.
        </p>
        <div class="code-preview" style="margin-bottom:12px;">${serverUrl ? escapeHtml(serverUrl) : `http://127.0.0.1:${preferredPort}/ (idle)`}</div>
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn btn-primary" style="flex:1;" id="srvStartBtn">Start &amp; Preview</button>
          <button type="button" class="btn btn-danger" id="srvStopBtn">Stop</button>
        </div>
      `,
      onMount(el, h) {
        el.querySelector('#srvStartBtn')?.addEventListener('click', async () => {
          if (!pName) { toast('Create a project first.'); return; }
          const res = await call('startServer', { projectName: pName, port: preferredPort });
          h.close();
          if (res.ok) { serverUrl = res.url; window.WANav.navigate('preview', { projectName: pName, entryPath: 'index.html' }); }
          else toast(res.error || 'Could not start server.');
        });
        el.querySelector('#srvStopBtn')?.addEventListener('click', async () => {
          await call('stopServer');
          serverUrl = '';
          h.close();
          toast('Local server stopped.');
        });
      }
    });
  }

  async function renderPreview(container, params = {}) {
    ensureListeners();
    rootContainer = container;
    activeProject = params.projectName || '';
    const entryPath = params.entryPath || params.entryFile || 'index.html';
    consoleOpen = false;
    pcMode = false;
    viewportMode = 'full';
    logs = [];

    const slotWidthStyle = () => {
      if (viewportMode === 'mobile') return 'width:390px;max-width:100%;';
      if (viewportMode === 'tablet') return 'width:768px;max-width:100%;';
      return 'width:100%;';
    };

    const paint = () => {
      container.innerHTML = `
        <div class="hw-preview-screen">
          <div class="hw-preview-topbar">
            <button type="button" class="hw-icon-btn" id="pvBackNav" aria-label="Back" style="width:38px;height:38px;min-width:38px;min-height:38px;">${svg('chevronLeft', 21)}</button>
            ${studioLogo(24)}
            <div class="hw-preview-title">${escapeHtml(activeProject || 'Live Preview')}</div>
            <button type="button" class="hw-icon-btn" id="pvReloadBtn" aria-label="Reload" style="width:38px;height:38px;min-width:38px;min-height:38px;">${svg('refresh', 18)}</button>
            <button type="button" class="hw-icon-btn" id="pvMoreBtn" aria-label="Menu" style="width:38px;height:38px;min-width:38px;min-height:38px;">${svg('more', 19)}</button>
          </div>
          <div class="pv-toolbar">
            <button type="button" class="chip ${viewportMode === 'full' ? 'active' : ''}" data-vp="full" style="min-height:30px;padding:0 10px;font-size:11px;">Full</button>
            <button type="button" class="chip ${viewportMode === 'mobile' ? 'active' : ''}" data-vp="mobile" style="min-height:30px;padding:0 10px;font-size:11px;">390px</button>
            <button type="button" class="chip ${viewportMode === 'tablet' ? 'active' : ''}" data-vp="tablet" style="min-height:30px;padding:0 10px;font-size:11px;">768px</button>
            <button type="button" class="chip ${pcMode ? 'active' : ''}" id="pvPcChip" style="min-height:30px;padding:0 10px;font-size:11px;">PC Mode</button>
            <button type="button" class="chip" id="pvExtChip" style="min-height:30px;padding:0 10px;font-size:11px;margin-left:auto;">${svg('externalLink', 12)}<span>Browser</span></button>
          </div>
          <div class="pv-frame-wrap">
            <div class="hw-preview-slot" id="pvSlot" style="${slotWidthStyle()}"></div>
          </div>
          ${consoleOpen ? `
            <div class="hw-console-drawer">
              <div class="hw-console-head">
                <span>Console (${escapeHtml(window.WAApp.getState().settings.debugConsoleMode || 'eruda')})</span>
                <div style="display:flex;gap:6px;">
                  <button type="button" class="hw-dlg-btn" id="pvClearLogs" style="min-height:30px;padding:0 8px;">CLEAR</button>
                  <button type="button" class="hw-icon-btn" id="pvCloseConsole" style="width:30px;height:30px;min-width:30px;min-height:30px;" aria-label="Close">${svg('x', 16)}</button>
                </div>
              </div>
              <div class="hw-console-logs" id="pvConsoleLogs"></div>
            </div>
          ` : `
            <button type="button" class="hw-preview-gear" id="pvGearBtn" aria-label="Debug Console" data-testid="preview_console_gear">
              ${svg('code', 20)}
            </button>
          `}
        </div>
      `;

      container.querySelector('#pvBackNav')?.addEventListener('click', () => { call('previewHide'); window.WANav.back(); });
      container.querySelector('#pvReloadBtn')?.addEventListener('click', () => call('previewReload'));
      container.querySelectorAll('[data-vp]').forEach((btn) => {
        btn.addEventListener('click', () => {
          viewportMode = btn.getAttribute('data-vp');
          paint();
          setTimeout(syncBounds, 240);
        });
      });
      container.querySelector('#pvPcChip')?.addEventListener('click', () => {
        pcMode = !pcMode;
        call('previewSetDesktopMode', { enabled: pcMode });
        toast(pcMode ? 'Desktop / PC Mode enabled.' : 'Mobile Mode enabled.');
        paint();
        setTimeout(syncBounds, 60);
      });
      container.querySelector('#pvExtChip')?.addEventListener('click', () => {
        if (serverUrl) call('openLocalUrl', { url: serverUrl });
      });
      container.querySelector('#pvMoreBtn')?.addEventListener('click', (e) => {
        showPopupMenu(e.currentTarget, [
          { label: 'Back', onClick: () => call('previewBack') },
          { label: 'Forward', onClick: () => call('previewForward') },
          { label: 'Reload', onClick: () => call('previewReload') },
          { label: 'Build Signed APK', onClick: () => { call('previewHide'); window.WANav.navigate('apkbuilder', { projectName: activeProject }); } },
          { label: 'Close Preview', onClick: () => { call('previewHide'); window.WANav.back(); } }
        ]);
      });

      container.querySelector('#pvGearBtn')?.addEventListener('click', () => {
        consoleOpen = true;
        paint();
        paintLogs();
        setTimeout(syncBounds, 30);
      });
      container.querySelector('#pvCloseConsole')?.addEventListener('click', () => {
        consoleOpen = false;
        paint();
        setTimeout(syncBounds, 30);
      });
      container.querySelector('#pvClearLogs')?.addEventListener('click', () => { logs = []; paintLogs(); });
    };

    paint();
    unsubModal = window.WAUI.onModalVisibilityChange(() => syncBounds());
    resizeObs = new ResizeObserver(() => syncBounds());
    resizeObs.observe(container);

    const preferredPort = window.WAApp.getState().settings.previewPreferredPort || 45267;
    const srv = await call('startServer', { projectName: activeProject, port: preferredPort });
    if (!srv.ok) {
      toast(srv.error || 'Could not start preview server.');
      return () => cleanup();
    }
    const base = srv.url.replace(/\/+$/, '');
    serverUrl = `${base}/${entryPath.replace(/^\/+/, '')}`;
    call('previewLoad', { url: serverUrl });
    setTimeout(syncBounds, 80);

    return () => cleanup();
  }

  function cleanup() {
    call('previewHide');
    if (unsubModal) { unsubModal(); unsubModal = null; }
    if (resizeObs) { resizeObs.disconnect(); resizeObs = null; }
    rootContainer = null;
  }

  window.WAPreview = {
    getActiveProject: () => activeProject,
    openServerSheet
  };
  window.WANav.register('preview', renderPreview);
})();
