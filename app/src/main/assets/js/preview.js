(function () {
  const { svg } = window.WAIcons;
  const { escapeHtml, toast, showPopupMenu } = window.WAUI;
  const { call, on } = window.WAStorage;

  let rootContainer = null;
  let unsubModal = null;
  let resizeObs = null;
  let serverUrl = '';
  let pcMode = false;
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
    if (!slot) {
      call('previewHide');
      return;
    }
    const r = slot.getBoundingClientRect();
    if (r.width < 24 || r.height < 24) {
      call('previewHide');
      return;
    }
    call('previewBounds', {
      left: r.left,
      top: r.top,
      width: r.width,
      height: r.height,
      visible: true,
      zoom: 100
    });
  }

  async function renderPreview(container, params = {}) {
    ensureListeners();
    rootContainer = container;
    activeProject = params.projectName || '';
    const entryPath = params.entryPath || 'index.html';
    consoleOpen = false;
    pcMode = false;
    logs = [];

    const paint = () => {
      container.innerHTML = `
        <div class="hw-preview-screen">
          <div class="hw-preview-topbar">
            ${window.WAIcons.hopwebLogo(24)}
            <div class="hw-preview-title">${escapeHtml(activeProject || 'Preview')}</div>
            <button type="button" class="hw-icon-btn" id="pvMoreBtn" aria-label="Menu">${svg('more', 22)}</button>
          </div>
          <div class="hw-preview-slot" id="pvSlot"></div>
          ${consoleOpen ? `
            <div class="hw-console-drawer">
              <div class="hw-console-head">
                <span>Console (${escapeHtml(window.WAApp.getState().settings.debugConsoleMode || 'eruda')})</span>
                <div style="display:flex;gap:6px;">
                  <button type="button" class="hw-dlg-btn" id="pvClearLogs" style="min-height:32px;padding:0 8px;">CLEAR</button>
                  <button type="button" class="hw-icon-btn" id="pvCloseConsole" style="width:32px;height:32px;" aria-label="Close">${svg('x', 18)}</button>
                </div>
              </div>
              <div class="hw-console-logs" id="pvConsoleLogs"></div>
            </div>
          ` : `
            <button type="button" class="hw-preview-gear" id="pvGearBtn" aria-label="Debug Console" data-testid="preview_console_gear">
              ${svg('settings', 22)}
            </button>
          `}
        </div>
      `;

      container.querySelector('#pvMoreBtn')?.addEventListener('click', (e) => {
        showPopupMenu(e.currentTarget, [
          { label: 'Refresh', onClick: () => call('previewReload') },
          {
            label: pcMode ? 'Use Phone Mode' : 'Use PC Mode',
            onClick: () => {
              pcMode = !pcMode;
              call('previewSetDesktopMode', { enabled: pcMode });
              toast(pcMode ? 'PC Mode enabled.' : 'Phone Mode enabled.');
            }
          },
          {
            label: 'Open with Browser',
            onClick: () => {
              if (serverUrl) call('openLocalUrl', { url: serverUrl });
            }
          },
          {
            label: 'Close',
            onClick: () => {
              call('previewHide');
              window.WANav.back();
            }
          }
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
      container.querySelector('#pvClearLogs')?.addEventListener('click', () => {
        logs = [];
        paintLogs();
      });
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
    setTimeout(syncBounds, 60);

    return () => cleanup();
  }

  function cleanup() {
    call('previewHide');
    if (unsubModal) { unsubModal(); unsubModal = null; }
    if (resizeObs) { resizeObs.disconnect(); resizeObs = null; }
    rootContainer = null;
  }

  window.WANav.register('preview', renderPreview);
})();
