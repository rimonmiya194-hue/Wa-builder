(function () {
  const { svg } = window.WAIcons;
  const { escapeHtml, toast, openModal, radioDialog } = window.WAUI;
  const { call } = window.WAStorage;

  const DEFAULT_SYMBOLS = "< > { } [ ] ( ) ; , . : ' & = + # \" ! ? % * - _ / | $ @ ~ \\";

  function openSymbolsDialog(rerender) {
    const s = window.WAApp.getState().settings;
    openModal({
      title: 'Configuration of Symbols Bar',
      bodyHtml: `
        <p style="font-size:12.5px;color:var(--text-sub);margin-bottom:10px;">Use whitespace to split characters.</p>
        <textarea id="hwSymTextarea" class="hw-textarea">${escapeHtml(s.symbolsBarPreset || DEFAULT_SYMBOLS)}</textarea>
      `,
      footerHtml: `
        <button type="button" class="hw-dlg-btn" data-action="default" style="margin-right:auto;">USE DEFAULT SETTINGS</button>
        <button type="button" class="hw-dlg-btn" data-action="apply">APPLY</button>
      `,
      onMount(el, h) {
        const ta = el.querySelector('#hwSymTextarea');
        el.querySelector('[data-action="default"]')?.addEventListener('click', () => {
          if (ta) ta.value = DEFAULT_SYMBOLS;
        });
        el.querySelector('[data-action="apply"]')?.addEventListener('click', async () => {
          const val = (ta?.value || '').trim() || DEFAULT_SYMBOLS;
          const res = await call('updateSettings', { symbolsBarPreset: val });
          if (res.ok && res.settings) window.WAApp.getState().settings = res.settings;
          toast('Done.');
          h.close();
          rerender();
        });
      }
    });
  }

  function openDebugConsoleDialog(rerender) {
    const current = window.WAApp.getState().settings.debugConsoleMode || 'eruda';
    radioDialog({
      title: 'Switch Debug Console',
      options: [
        { value: 'eruda', label: 'Eruda' },
        { value: 'vconsole', label: 'vConsole' },
        { value: 'none', label: 'None' }
      ],
      selectedValue: current,
      onSelect: async (val) => {
        const res = await call('updateSettings', { debugConsoleMode: val });
        if (res.ok && res.settings) window.WAApp.getState().settings = res.settings;
        toast('Done.');
        rerender();
      }
    });
  }

  function openPhpConfigDialog(rerender) {
    const s = window.WAApp.getState().settings;
    openModal({
      title: 'Configuration of PHP Server',
      bodyHtml: `
        <div class="hw-convert-row">
          <span style="font-size:14px;">Enable PHP Web Server</span>
          <label class="hw-switch">
            <input id="hwPhpEn" type="checkbox" ${s.phpServerEnabled !== false ? 'checked' : ''}>
            <span class="hw-switch-track"></span>
          </label>
        </div>
        <div class="hw-convert-row" style="margin-bottom:10px;">
          <span style="font-size:14px;">Restart PHP Server Automatically When No Response</span>
          <label class="hw-switch">
            <input id="hwPhpAuto" type="checkbox" ${s.phpServerAutoRestart !== false ? 'checked' : ''}>
            <span class="hw-switch-track"></span>
          </label>
        </div>
        <div class="hw-field">
          <label for="hwPhpPort">Port of PHP Server</label>
          <input id="hwPhpPort" class="hw-input" type="number" min="1024" max="65535" value="${Number(s.previewPreferredPort) || 45267}">
        </div>
        <div class="hw-field" style="margin-bottom:4px;">
          <label for="hwPhpMem">Max Memory of PHP Server (MB)</label>
          <input id="hwPhpMem" class="hw-input" type="number" min="64" max="1024" value="${Number(s.phpServerMaxMemory) || 256}">
        </div>
        <p style="font-size:11.5px;color:var(--text-sub);margin-top:8px;">Port is used by the built-in 127.0.0.1 preview server.</p>
      `,
      footerHtml: `
        <button type="button" class="hw-dlg-btn" data-action="cancel">CANCEL</button>
        <button type="button" class="hw-dlg-btn" data-action="apply">APPLY</button>
      `,
      onMount(el, h) {
        el.querySelector('[data-action="cancel"]')?.addEventListener('click', () => h.close());
        el.querySelector('[data-action="apply"]')?.addEventListener('click', async () => {
          const port = Math.min(65535, Math.max(1024, parseInt(el.querySelector('#hwPhpPort')?.value || '45267', 10) || 45267));
          const mem = Math.min(1024, Math.max(64, parseInt(el.querySelector('#hwPhpMem')?.value || '256', 10) || 256));
          const res = await call('updateSettings', {
            phpServerEnabled: !!el.querySelector('#hwPhpEn')?.checked,
            phpServerAutoRestart: !!el.querySelector('#hwPhpAuto')?.checked,
            previewPreferredPort: port,
            phpServerMaxMemory: mem
          });
          if (res.ok && res.settings) window.WAApp.getState().settings = res.settings;
          toast('Done.');
          h.close();
          rerender();
        });
      }
    });
  }

  function renderSettings(container) {
    const st = window.WAApp.getState();
    const s = st.settings;
    const storagePath = st.storage?.displayPath || 'Not selected yet';
    const themeLabel = s.theme === 'dark' ? 'Use Dark Mode' : s.theme === 'system' ? 'Follow System Settings' : 'Use Light Mode';
    const langLabels = { system: 'Follow System Settings', zh: '简体中文', en: 'English', es: 'Española' };

    container.innerHTML = `
      <div class="hw-page">
        <div class="hw-back-row">
          <button type="button" class="hw-icon-btn" id="hwStBack" aria-label="Back">${svg('arrowLeft', 24)}</button>
        </div>

        <div class="hw-big-header">
          <span class="hw-big-header-icon">${svg('settings', 32, 2.1)}</span>
          <h1 class="hw-big-header-title">${window.WAI18n.t('settings_panel')}</h1>
        </div>

        <div class="hw-settings-list">
          <button type="button" class="hw-setting-card" id="hwStSymbols">
            <span class="hw-setting-icon">${svg('keyboard', 22)}</span>
            <span class="hw-setting-body">
              <span class="hw-setting-title" style="display:block;">Configuration of Symbols Bar</span>
              <span class="hw-setting-desc" style="display:block;">Use whitespace to split characters.</span>
            </span>
          </button>

          <button type="button" class="hw-setting-card" id="hwStConsole">
            <span class="hw-setting-icon">${svg('wrench', 22)}</span>
            <span class="hw-setting-body">
              <span class="hw-setting-title" style="display:block;">Switch Debug Console</span>
              <span class="hw-setting-desc" style="display:block;">${escapeHtml(s.debugConsoleMode || 'eruda')}</span>
            </span>
          </button>

          <button type="button" class="hw-setting-card" id="hwStCache">
            <span class="hw-setting-icon">${svg('broom', 22)}</span>
            <span class="hw-setting-body">
              <span class="hw-setting-title" style="display:block;">Clear Cache of WebView</span>
            </span>
          </button>

          <button type="button" class="hw-setting-card" id="hwStPhp">
            <span class="hw-setting-icon">${svg('server', 22)}</span>
            <span class="hw-setting-body">
              <span class="hw-setting-title" style="display:block;">Configuration of PHP Server</span>
              <span class="hw-setting-desc" style="display:block;">When you open project, HopWeb will start PHP Web Server automatically. (Port ${Number(s.previewPreferredPort) || 45267})</span>
            </span>
          </button>

          <button type="button" class="hw-setting-card" id="hwStDark">
            <span class="hw-setting-icon">${svg('moon', 22)}</span>
            <span class="hw-setting-body">
              <span class="hw-setting-title" style="display:block;">Dark Mode Settings</span>
              <span class="hw-setting-desc" style="display:block;">${themeLabel}</span>
            </span>
          </button>

          <button type="button" class="hw-setting-card" id="hwStLang">
            <span class="hw-setting-icon">${svg('language', 22)}</span>
            <span class="hw-setting-body">
              <span class="hw-setting-title" style="display:block;">Display Language</span>
              <span class="hw-setting-desc" style="display:block;">${langLabels[s.language] || 'English'}</span>
            </span>
          </button>

          <button type="button" class="hw-setting-card" id="hwStStorage">
            <span class="hw-setting-icon">${svg('storage', 22)}</span>
            <span class="hw-setting-body">
              <span class="hw-setting-title" style="display:block;">Storage Directory</span>
              <span class="hw-setting-desc" style="display:block;">${escapeHtml(storagePath)}</span>
            </span>
          </button>
        </div>
      </div>
    `;

    container.querySelector('#hwStBack')?.addEventListener('click', () => window.WANav.back());
    container.querySelector('#hwStSymbols')?.addEventListener('click', () => openSymbolsDialog(() => renderSettings(container)));
    container.querySelector('#hwStConsole')?.addEventListener('click', () => openDebugConsoleDialog(() => renderSettings(container)));
    container.querySelector('#hwStCache')?.addEventListener('click', async () => {
      const m = openModal({
        title: 'Clear Cache of WebView',
        closable: false,
        bodyHtml: `<div style="display:flex;align-items:center;gap:12px;"><div class="hw-spinner"></div><span>Clearing cache...</span></div>`
      });
      await call('clearCache');
      setTimeout(() => { m?.close(); toast('Done.'); }, 260);
    });
    container.querySelector('#hwStPhp')?.addEventListener('click', () => openPhpConfigDialog(() => renderSettings(container)));
    container.querySelector('#hwStDark')?.addEventListener('click', () => {
      radioDialog({
        title: 'Dark Mode Settings',
        options: [
          { value: 'dark', label: 'Use Dark Mode' },
          { value: 'light', label: 'Use Light Mode' },
          { value: 'system', label: 'Follow System Settings' }
        ],
        selectedValue: s.theme || 'light',
        onSelect: async (val) => {
          const res = await call('updateSettings', { theme: val });
          if (res.ok && res.settings) {
            window.WAApp.getState().settings = res.settings;
            window.WAApp.applyTheme(res.settings);
          }
          renderSettings(container);
        }
      });
    });
    container.querySelector('#hwStLang')?.addEventListener('click', () => {
      radioDialog({
        title: 'Display Language',
        options: [
          { value: 'system', label: 'Follow System Settings' },
          { value: 'zh', label: '简体中文' },
          { value: 'en', label: 'English' },
          { value: 'es', label: 'Española' }
        ],
        selectedValue: s.language || 'en',
        onSelect: async (val) => {
          const res = await call('updateSettings', { language: val });
          if (res.ok && res.settings) {
            window.WAApp.getState().settings = res.settings;
            window.WAI18n.setLanguage(val);
          }
          renderSettings(container);
        }
      });
    });
    container.querySelector('#hwStStorage')?.addEventListener('click', () => {
      call('pickStorageDirectory');
    });
  }

  function renderAbout(container) {
    container.innerHTML = `
      <div class="hw-about">
        <div class="hw-about-top">
          <button type="button" class="hw-icon-btn" id="hwAbBack" aria-label="Back">${svg('arrowLeft', 24)}</button>
        </div>

        <div class="hw-about-brand">Venter</div>
        <div class="hw-about-version">
          <span class="hw-about-appname">HopWeb</span>
          <span class="hw-about-ver">2.7.6</span>
        </div>

        <div class="hw-about-list">
          <button type="button" class="hw-setting-card" id="hwAbWeb">
            <span class="hw-setting-icon">${svg('globe', 22)}</span>
            <span class="hw-setting-body"><span class="hw-setting-title">Support Website</span></span>
          </button>
          <button type="button" class="hw-setting-card" id="hwAbUpdate">
            <span class="hw-setting-icon">${svg('update', 22)}</span>
            <span class="hw-setting-body"><span class="hw-setting-title">Check Update</span></span>
          </button>
          <button type="button" class="hw-setting-card" id="hwAbLog">
            <span class="hw-setting-icon">${svg('lightbulb', 22)}</span>
            <span class="hw-setting-body"><span class="hw-setting-title">Update Log</span></span>
          </button>
          <button type="button" class="hw-setting-card" id="hwAbCopy">
            <span class="hw-setting-icon">${svg('copyright', 22)}</span>
            <span class="hw-setting-body"><span class="hw-setting-title">Copyright Information</span></span>
          </button>
        </div>

        <div class="hw-about-footer">
          <button type="button" class="hw-link-btn" id="hwAbTerms">USER-AGREEMENT</button>
          <button type="button" class="hw-link-btn" id="hwAbPrivacy">PRIVACY-POLICY</button>
        </div>
      </div>
    `;

    container.querySelector('#hwAbBack')?.addEventListener('click', () => window.WANav.back());
    container.querySelector('#hwAbWeb')?.addEventListener('click', () => {
      call('openExternalUrl', { url: 'https://github.com' });
    });
    container.querySelector('#hwAbUpdate')?.addEventListener('click', () => {
      toast('You are up to date (2.7.6).');
    });
    container.querySelector('#hwAbLog')?.addEventListener('click', () => {
      openModal({
        title: 'Update Log',
        bodyHtml: `
          <div style="font-size:13.5px;line-height:1.6;color:var(--text-sub);">
            <p><strong>2.7.6</strong></p>
            <p>• Complete HopWeb UI layout and workflow replication.</p>
            <p>• CodeMirror 6 editor with Symbols Bar, Func tools, Find &amp; Replace, and left file drawer.</p>
            <p>• Local 127.0.0.1 preview server with PC Mode toggle and console inspector.</p>
            <p>• Real HTTPS GitHub repository archive clone and SAF file management.</p>
          </div>
        `,
        footerHtml: `<button type="button" class="hw-dlg-btn" data-action="ok">OK</button>`,
        onMount(el, h) { el.querySelector('[data-action="ok"]')?.addEventListener('click', () => h.close()); }
      });
    });
    container.querySelector('#hwAbCopy')?.addEventListener('click', () => {
      openModal({
        title: 'Copyright Information',
        bodyHtml: `<p style="font-size:13.5px;color:var(--text-sub);line-height:1.55;">Built with CodeMirror 6 and Android Storage Access Framework (SAF). Original proprietary third-party native binaries, analytics SDKs, and remote server credentials are intentionally excluded.</p>`,
        footerHtml: `<button type="button" class="hw-dlg-btn" data-action="ok">OK</button>`,
        onMount(el, h) { el.querySelector('[data-action="ok"]')?.addEventListener('click', () => h.close()); }
      });
    });
    container.querySelector('#hwAbTerms')?.addEventListener('click', () => {
      openModal({
        title: 'User Agreement',
        bodyHtml: `<p style="font-size:13.5px;color:var(--text-sub);line-height:1.55;">All website projects stay on your device inside the folder you select via Android SAF. You retain full ownership of your files.</p>`,
        footerHtml: `<button type="button" class="hw-dlg-btn" data-action="ok">OK</button>`,
        onMount(el, h) { el.querySelector('[data-action="ok"]')?.addEventListener('click', () => h.close()); }
      });
    });
    container.querySelector('#hwAbPrivacy')?.addEventListener('click', () => {
      openModal({
        title: 'Privacy Policy',
        bodyHtml: `<p style="font-size:13.5px;color:var(--text-sub);line-height:1.55;">This app contains no analytics trackers, advertising SDKs, or telemetry uploads. Network access is only used when you explicitly clone a GitHub repository over HTTPS.</p>`,
        footerHtml: `<button type="button" class="hw-dlg-btn" data-action="ok">OK</button>`,
        onMount(el, h) { el.querySelector('[data-action="ok"]')?.addEventListener('click', () => h.close()); }
      });
    });
  }

  window.WANav.register('settings', renderSettings);
  window.WANav.register('about', renderAbout);
})();
