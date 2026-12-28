(function () {
  const { svg, studioLogo } = window.WAIcons;
  const { escapeHtml, toast, showPopupMenu, openModal } = window.WAUI;
  const { call, on } = window.WAStorage;

  const PRESETS = [
    { id: 'full', label: 'Full', width: 0, landWidth: 0 },
    { id: 'm390', label: '390px', width: 390, landWidth: 844 },
    { id: 'm412', label: '412px', width: 412, landWidth: 915 },
    { id: 't768', label: '768px', width: 768, landWidth: 1024 },
    { id: 'd1280', label: '1280px', width: 1280, landWidth: 1280 }
  ];

  let rootContainer = null;
  let unsubModal = null;
  let resizeObs = null;
  let serverUrl = '';
  let pcMode = false;
  let landscape = false;
  let viewportId = 'full';
  let consoleOpen = false;
  let logFilter = 'all';
  let logs = [];
  let activeProject = '';
  let bound = false;

  function ensureListeners() {
    if (bound) return;
    bound = true;
    on('previewConsole', (ev) => {
      logs.push({
        level: String(ev.level || 'log').toLowerCase(),
        message: ev.message || '',
        source: ev.source || '',
        line: Number(ev.line) || 0
      });
      if (logs.length > 250) logs.shift();
      paintLogs();
      updateGearBadge();
    });
  }

  function countErrors() {
    return logs.filter((l) => l.level === 'error').length;
  }

  function updateGearBadge() {
    const btn = rootContainer?.querySelector('#pvGearBtn');
    if (!btn) return;
    const errCount = countErrors();
    let badge = btn.querySelector('.pv-err-badge');
    if (errCount > 0) {
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'pv-err-badge';
        badge.style.cssText = 'position:absolute;top:-4px;right:-4px;min-width:18px;height:18px;border-radius:999px;background:#f43f5e;color:#fff;font-size:10px;font-weight:800;display:inline-flex;align-items:center;justify-content:center;padding:0 4px;';
        btn.appendChild(badge);
      }
      badge.textContent = errCount > 99 ? '99+' : String(errCount);
    } else if (badge) {
      badge.remove();
    }
  }

  function filteredLogs() {
    if (logFilter === 'all') return logs;
    if (logFilter === 'warn') return logs.filter((l) => l.level === 'warn' || l.level === 'warning');
    return logs.filter((l) => l.level === logFilter);
  }

  function paintLogs() {
    if (!rootContainer || !consoleOpen) return;
    const box = rootContainer.querySelector('#pvConsoleLogs');
    if (!box) return;
    const list = filteredLogs();
    if (list.length === 0) {
      box.innerHTML = `<div style="color:var(--text-sub);padding:10px 0;">No ${logFilter === 'all' ? '' : logFilter + ' '}console messages.</div>`;
      return;
    }
    box.innerHTML = list.map((l) => `
      <div class="hw-log-row ${escapeHtml(l.level)}">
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
          ${serverUrl ? `<button type="button" class="btn btn-secondary" id="srvQrBtn">${svg('qr', 16)}</button>` : ''}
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
        el.querySelector('#srvQrBtn')?.addEventListener('click', () => {
          h.close();
          if (serverUrl && window.WADevToolsPro?.openQrModal) {
            window.WADevToolsPro.openQrModal(serverUrl);
          }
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
    logFilter = 'all';
    pcMode = false;
    landscape = false;
    viewportId = 'full';
    logs = [];

    const slotStyle = () => {
      const p = PRESETS.find((x) => x.id === viewportId) || PRESETS[0];
      const w = landscape ? p.landWidth : p.width;
      if (!w) return 'width:100%;height:100%;';
      const maxH = landscape && p.id !== 'full' ? `max-height:${Math.min(p.width, 430)}px;` : '';
      return `width:${w}px;max-width:100%;${maxH}`;
    };

    const paint = () => {
      const activePreset = PRESETS.find((x) => x.id === viewportId) || PRESETS[0];
      const activeDim = activePreset.width ? `${landscape ? activePreset.landWidth : activePreset.width}px` : 'Full';

      container.innerHTML = `
        <div class="hw-preview-screen">
          <div class="hw-preview-topbar">
            <button type="button" class="hw-icon-btn" id="pvBackNav" aria-label="Back" style="width:38px;height:38px;min-width:38px;min-height:38px;">${svg('chevronLeft', 21)}</button>
            ${studioLogo(24)}
            <div class="hw-preview-title" style="display:flex;align-items:center;gap:6px;">
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(activeProject || 'Live Preview')}</span>
              <span class="ed-lang-pill" style="font-size:9.5px;">${activeDim}</span>
            </div>
            <button type="button" class="hw-icon-btn" id="pvQrBtn" aria-label="QR Code" style="width:38px;height:38px;min-width:38px;min-height:38px;">${svg('qr', 18)}</button>
            <button type="button" class="hw-icon-btn" id="pvReloadBtn" aria-label="Reload" style="width:38px;height:38px;min-width:38px;min-height:38px;">${svg('refresh', 18)}</button>
            <button type="button" class="hw-icon-btn" id="pvMoreBtn" aria-label="Menu" style="width:38px;height:38px;min-width:38px;min-height:38px;">${svg('more', 19)}</button>
          </div>
          <div class="pv-toolbar" style="overflow-x:auto;flex-wrap:nowrap;">
            ${PRESETS.map((p) => `
              <button type="button" class="chip ${viewportId === p.id ? 'active' : ''}" data-vp="${p.id}" style="min-height:30px;padding:0 9px;font-size:11px;white-space:nowrap;">${p.label}</button>
            `).join('')}
            <button type="button" class="chip ${landscape ? 'active' : ''}" id="pvRotateChip" style="min-height:30px;padding:0 9px;font-size:11px;white-space:nowrap;">${svg('rotate', 12)}<span>${landscape ? 'Land' : 'Port'}</span></button>
            <button type="button" class="chip ${pcMode ? 'active' : ''}" id="pvPcChip" style="min-height:30px;padding:0 9px;font-size:11px;white-space:nowrap;">PC</button>
            <button type="button" class="chip" id="pvExtChip" style="min-height:30px;padding:0 9px;font-size:11px;white-space:nowrap;margin-left:auto;">${svg('externalLink', 12)}<span>Browser</span></button>
          </div>
          <div class="pv-frame-wrap">
            <div class="hw-preview-slot" id="pvSlot" style="${slotStyle()}"></div>
          </div>
          ${consoleOpen ? `
            <div class="hw-console-drawer">
              <div class="hw-console-head" style="gap:6px;flex-wrap:wrap;">
                <span style="font-weight:800;">Console (${logs.length})</span>
                <div style="display:flex;gap:4px;margin-right:auto;margin-left:6px;">
                  ${['all', 'log', 'warn', 'error'].map((lvl) => `
                    <button type="button" class="chip ${logFilter === lvl ? 'active' : ''}" data-log-filter="${lvl}" style="min-height:24px;padding:0 7px;font-size:10px;text-transform:uppercase;">${lvl}</button>
                  `).join('')}
                </div>
                <div style="display:flex;gap:4px;align-items:center;">
                  <button type="button" class="hw-dlg-btn" id="pvCopyLogs" style="min-height:28px;padding:0 7px;font-size:10.5px;">COPY</button>
                  <button type="button" class="hw-dlg-btn" id="pvClearLogs" style="min-height:28px;padding:0 7px;font-size:10.5px;">CLEAR</button>
                  <button type="button" class="hw-icon-btn" id="pvCloseConsole" style="width:30px;height:30px;min-width:30px;min-height:30px;" aria-label="Close">${svg('x', 16)}</button>
                </div>
              </div>
              <div class="hw-console-logs" id="pvConsoleLogs"></div>
            </div>
          ` : `
            <button type="button" class="hw-preview-gear" id="pvGearBtn" aria-label="Debug Console" data-testid="preview_console_gear" style="position:fixed;">
              ${svg('code', 20)}
            </button>
          `}
        </div>
      `;

      updateGearBadge();

      container.querySelector('#pvBackNav')?.addEventListener('click', () => { call('previewHide'); window.WANav.back(); });
      container.querySelector('#pvReloadBtn')?.addEventListener('click', () => call('previewReload'));
      container.querySelector('#pvQrBtn')?.addEventListener('click', () => {
        if (!serverUrl) { toast('Server not started yet.'); return; }
        call('previewHide');
        if (window.WADevToolsPro?.openQrModal) {
          window.WADevToolsPro.openQrModal(serverUrl);
        } else {
          toast(serverUrl);
        }
      });
      container.querySelectorAll('[data-vp]').forEach((btn) => {
        btn.addEventListener('click', () => {
          viewportId = btn.getAttribute('data-vp');
          paint();
          setTimeout(syncBounds, 180);
        });
      });
      container.querySelector('#pvRotateChip')?.addEventListener('click', () => {
        landscape = !landscape;
        if (viewportId === 'full') viewportId = 'm390';
        paint();
        setTimeout(syncBounds, 180);
      });
      container.querySelector('#pvPcChip')?.addEventListener('click', () => {
        pcMode = !pcMode;
        call('previewSetDesktopMode', { enabled: pcMode });
        toast(pcMode ? 'Desktop / PC Mode enabled.' : 'Mobile Mode enabled.');
        paint();
        setTimeout(syncBounds, 80);
      });
      container.querySelector('#pvExtChip')?.addEventListener('click', () => {
        if (serverUrl) call('openLocalUrl', { url: serverUrl });
      });
      container.querySelector('#pvMoreBtn')?.addEventListener('click', (e) => {
        showPopupMenu(e.currentTarget, [
          { label: 'Back', onClick: () => call('previewBack') },
          { label: 'Forward', onClick: () => call('previewForward') },
          { label: 'Reload', onClick: () => call('previewReload') },
          { label: 'Copy Local URL', onClick: async () => {
            if (!serverUrl) return;
            try { await navigator.clipboard.writeText(serverUrl); toast('URL copied.'); } catch (_e) { toast(serverUrl); }
          }},
          { label: 'Show QR Code', onClick: () => {
            if (serverUrl && window.WADevToolsPro?.openQrModal) {
              call('previewHide');
              window.WADevToolsPro.openQrModal(serverUrl);
            }
          }},
          { label: 'Build Signed APK', onClick: () => { call('previewHide'); window.WANav.navigate('apkbuilder', { projectName: activeProject }); } },
          { label: 'Close Preview', onClick: () => { call('previewHide'); window.WANav.back(); } }
        ]);
      });

      container.querySelector('#pvGearBtn')?.addEventListener('click', () => {
        consoleOpen = true;
        paint();
        paintLogs();
        setTimeout(syncBounds, 40);
      });
      container.querySelector('#pvCloseConsole')?.addEventListener('click', () => {
        consoleOpen = false;
        paint();
        setTimeout(syncBounds, 40);
      });
      container.querySelectorAll('[data-log-filter]').forEach((btn) => {
        btn.addEventListener('click', () => {
          logFilter = btn.getAttribute('data-log-filter');
          paint();
          paintLogs();
        });
      });
      container.querySelector('#pvCopyLogs')?.addEventListener('click', async () => {
        const text = filteredLogs().map((l) => `[${l.level.toUpperCase()}] ${l.message}${l.source ? ` (${l.source}:${l.line})` : ''}`).join('\n');
        if (!text) { toast('No logs to copy.'); return; }
        try { await navigator.clipboard.writeText(text); toast('Logs copied!'); }
        catch (_e) { toast('Clipboard unavailable.'); }
      });
      container.querySelector('#pvClearLogs')?.addEventListener('click', () => { logs = []; paintLogs(); updateGearBadge(); });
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
    getServerUrl: () => serverUrl,
    openServerSheet
  };
  window.WANav.register('preview', renderPreview);
})();
