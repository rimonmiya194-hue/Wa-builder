(function () {
  const { svg, studioLogo } = window.WAIcons;
  const { escapeHtml, toast, openModal, radioDialog } = window.WAUI;
  const { call, on } = window.WAStorage;

  const DEFAULT_SYMBOLS = "< > { } [ ] ( ) ; , . : ' & = + # \" ! ? % * - _ / | $ @ ~ \\";

  function openSymbolsDialog(rerender) {
    const s = window.WAApp.getState().settings;
    openModal({
      title: 'Symbols Bar',
      bodyHtml: `
        <p style="font-size:12.5px;color:var(--text-sub);margin-bottom:10px;">Separate symbols with spaces.</p>
        <textarea id="hwSymTextarea" class="hw-textarea">${escapeHtml(s.symbolsBarPreset || DEFAULT_SYMBOLS)}</textarea>
      `,
      footerHtml: `
        <button type="button" class="hw-dlg-btn" data-action="default" style="margin-right:auto;">RESET</button>
        <button type="button" class="hw-dlg-btn" data-action="apply">SAVE</button>
      `,
      onMount(el, h) {
        const ta = el.querySelector('#hwSymTextarea');
        el.querySelector('[data-action="default"]')?.addEventListener('click', () => { if (ta) ta.value = DEFAULT_SYMBOLS; });
        el.querySelector('[data-action="apply"]')?.addEventListener('click', async () => {
          const val = (ta?.value || '').trim() || DEFAULT_SYMBOLS;
          const res = await call('updateSettings', { symbolsBarPreset: val });
          if (res.ok && res.settings) window.WAApp.getState().settings = res.settings;
          toast('Symbols bar updated.');
          h.close();
          rerender();
        });
      }
    });
  }

  function openServerConfigDialog(rerender) {
    const s = window.WAApp.getState().settings;
    openModal({
      title: 'Local Preview Server',
      bodyHtml: `
        <div class="hw-field">
          <label for="hwPhpPort">Preferred Localhost Port (1024–65535)</label>
          <input id="hwPhpPort" class="hw-input" type="number" min="1024" max="65535" value="${Number(s.previewPreferredPort) || 45267}">
        </div>
        <p style="font-size:12px;color:var(--text-sub);line-height:1.5;">
          Used by the built-in <code>127.0.0.1</code> static preview server. Proprietary native PHP/MariaDB binaries are not bundled in this build.
        </p>
      `,
      footerHtml: `
        <button type="button" class="hw-dlg-btn" data-action="cancel">CANCEL</button>
        <button type="button" class="hw-dlg-btn" data-action="apply">SAVE</button>
      `,
      onMount(el, h) {
        el.querySelector('[data-action="cancel"]')?.addEventListener('click', () => h.close());
        el.querySelector('[data-action="apply"]')?.addEventListener('click', async () => {
          const port = Math.min(65535, Math.max(1024, parseInt(el.querySelector('#hwPhpPort')?.value || '45267', 10) || 45267));
          const res = await call('updateSettings', { previewPreferredPort: port });
          if (res.ok && res.settings) window.WAApp.getState().settings = res.settings;
          toast(`Preview port set to ${port}.`);
          h.close();
          rerender();
        });
      }
    });
  }

  async function renderNotifications(container) {
    const status = await call('getNotificationStatus');
    const st = status.ok ? status : {
      permissionGranted: false,
      requiresRuntimePermission: true,
      soundEnabled: true,
      vibrateEnabled: true,
      buildAlertsEnabled: true,
      pushEnabled: false,
      fcmConfigured: false,
      fcmStatusMessage: 'Firebase google-services.json not configured.'
    };

    const paint = (cur) => {
      container.innerHTML = `
        <header class="top-bar">
          <button class="icon-btn" id="ntBackBtn" type="button" aria-label="Back">${svg('chevronLeft', 22)}</button>
          <div class="top-bar-title" style="flex:1;">Notifications &amp; Push</div>
        </header>

        <div class="apk-card">
          <div class="apk-card-title">${svg('bell', 15)}<span>Android Permission Status</span></div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
            <div>
              <div style="font-weight:700;font-size:14px;">${cur.permissionGranted ? 'Notifications Allowed' : 'Permission Not Granted'}</div>
              <div style="font-size:12px;color:var(--text-sub);">Channels: <code>wa_builds</code>, <code>wa_push</code></div>
            </div>
            ${cur.permissionGranted
              ? `<span class="badge success">Active</span>`
              : `<button type="button" class="btn btn-primary btn-sm" id="ntReqPermBtn">Allow</button>`}
          </div>
        </div>

        <div class="apk-card">
          <div class="apk-card-title">${svg('settings', 15)}<span>Alert Preferences</span></div>
          <div class="apk-switch-row">
            <div><div style="font-weight:600;">APK Build Alerts</div><div style="font-size:11px;color:var(--text-muted);">Real local notification when APK finishes signing</div></div>
            <label class="hw-switch"><input id="ntBuildSw" type="checkbox" ${cur.buildAlertsEnabled ? 'checked' : ''}><span class="hw-switch-track"></span></label>
          </div>
          <div class="apk-switch-row">
            <div><div style="font-weight:600;">Sound</div><div style="font-size:11px;color:var(--text-muted);">Play notification tone for alerts</div></div>
            <label class="hw-switch"><input id="ntSoundSw" type="checkbox" ${cur.soundEnabled ? 'checked' : ''}><span class="hw-switch-track"></span></label>
          </div>
          <div class="apk-switch-row">
            <div><div style="font-weight:600;">Vibration</div><div style="font-size:11px;color:var(--text-muted);">Vibrate on build completion notifications</div></div>
            <label class="hw-switch"><input id="ntVibeSw" type="checkbox" ${cur.vibrateEnabled ? 'checked' : ''}><span class="hw-switch-track"></span></label>
          </div>
        </div>

        <div class="apk-card" style="border-color:${cur.fcmConfigured ? 'rgba(16,185,129,0.4)' : 'rgba(245,158,11,0.4)'};">
          <div class="apk-card-title" style="color:${cur.fcmConfigured ? 'var(--success)' : 'var(--warning)'};">${svg('cloudUpload', 15)}<span>Remote Push (FCM)</span></div>
          <div style="font-size:13px;font-weight:700;margin-bottom:4px;">${cur.fcmConfigured ? 'Firebase Configured' : 'Firebase Config Required'}</div>
          <p style="font-size:12px;color:var(--text-sub);line-height:1.5;">${escapeHtml(cur.fcmStatusMessage || '')}</p>
        </div>
      `;

      container.querySelector('#ntBackBtn')?.addEventListener('click', () => window.WANav.back());
      container.querySelector('#ntReqPermBtn')?.addEventListener('click', () => call('requestNotificationPermission'));

      const savePrefs = async () => {
        const res = await call('updateNotificationPrefs', {
          buildAlertsEnabled: !!container.querySelector('#ntBuildSw')?.checked,
          soundEnabled: !!container.querySelector('#ntSoundSw')?.checked,
          vibrateEnabled: !!container.querySelector('#ntVibeSw')?.checked
        });
        if (res.ok) toast('Notification settings saved.');
      };
      container.querySelector('#ntBuildSw')?.addEventListener('change', savePrefs);
      container.querySelector('#ntSoundSw')?.addEventListener('change', savePrefs);
      container.querySelector('#ntVibeSw')?.addEventListener('change', savePrefs);
    };

    const offPerm = on('notificationPermissionResult', (ev) => {
      paint(ev);
      if (ev.granted) toast('Notifications enabled!');
      else if (ev.justRequested) toast('Notification permission denied.');
    });

    paint(st);
    return () => offPerm();
  }

  function renderSettings(container) {
    const st = window.WAApp.getState();
    const s = st.settings;
    const storagePath = st.storage?.displayPath || 'Not selected yet';
    const themeLabel = s.theme === 'dark' ? 'Dark Mode' : s.theme === 'system' ? 'Follow System' : 'Light Mode';
    const langLabels = { system: 'System Default', en: 'English', bn: 'বাংলা (Bangla)', es: 'Español', zh: '简体中文' };
    const fontLabels = { system: 'System Mono', jetbrains: 'JetBrains Mono', firacode: 'Fira Code', sourcecode: 'Source Code Pro' };
    const curFont = fontLabels[s.editorFontFamily] ? s.editorFontFamily : 'system';
    const curTabSize = Number(s.editorTabSize) === 4 ? 4 : 2;
    const curLineHeight = Number(s.editorLineHeight) >= 1.2 && Number(s.editorLineHeight) <= 2.4 ? Number(s.editorLineHeight) : 1.5;

    container.innerHTML = `
      <header class="page-header">
        <div class="page-header-left">
          <div class="page-icon-badge">${svg('settings', 21)}</div>
          <div>
            <h1 class="page-title">Settings</h1>
            <p class="page-subtitle">WA Builder Studio &bull; NIHAD AHMED</p>
          </div>
        </div>
      </header>

      <div class="settings-group">
        <div class="settings-group-label">Appearance &amp; Language</div>
        <div class="settings-card-list">
          <button type="button" class="setting-card" id="stThemeBtn">
            <span class="setting-icon">${svg('moon', 19)}</span>
            <span class="setting-body"><span class="setting-title">Theme</span><span class="setting-desc">${themeLabel}</span></span>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>
          <button type="button" class="setting-card" id="stLangBtn">
            <span class="setting-icon">${svg('language', 19)}</span>
            <span class="setting-body"><span class="setting-title">Language</span><span class="setting-desc">${langLabels[s.language] || 'English'}</span></span>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>
        </div>
      </div>

      <div class="settings-group">
        <div class="settings-group-label">IDE &amp; Preview</div>
        <div class="settings-card-list">
          <button type="button" class="setting-card" id="stFontFamilyBtn" data-testid="settings_font_family_button">
            <span class="setting-icon">${svg('code', 19)}</span>
            <span class="setting-body"><span class="setting-title">Editor Font Family</span><span class="setting-desc">${fontLabels[curFont]}</span></span>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>
          <button type="button" class="setting-card" id="stFontSizeBtn">
            <span class="setting-icon">${svg('edit', 19)}</span>
            <span class="setting-body"><span class="setting-title">Editor Font Size</span><span class="setting-desc">${Number(s.editorFontSize) || 14}px</span></span>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>
          <button type="button" class="setting-card" id="stTabSizeBtn">
            <span class="setting-icon">${svg('outline', 19)}</span>
            <span class="setting-body"><span class="setting-title">Tab Size</span><span class="setting-desc">${curTabSize} spaces</span></span>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>
          <button type="button" class="setting-card" id="stLineHeightBtn">
            <span class="setting-icon">${svg('list', 19)}</span>
            <span class="setting-body"><span class="setting-title">Editor Line Height</span><span class="setting-desc">${curLineHeight}</span></span>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>
          <div class="setting-card" style="cursor:default;">
            <span class="setting-icon">${svg('layout', 19)}</span>
            <span class="setting-body"><span class="setting-title">Word Wrap</span><span class="setting-desc">Wrap long lines inside the code editor</span></span>
            <label class="hw-switch"><input id="stWrapSw" type="checkbox" ${s.editorWordWrap !== false ? 'checked' : ''}><span class="hw-switch-track"></span></label>
          </div>
          <div class="setting-card" style="cursor:default;">
            <span class="setting-icon">${svg('list', 19)}</span>
            <span class="setting-body"><span class="setting-title">Line Numbers</span><span class="setting-desc">Show line gutter beside your code</span></span>
            <label class="hw-switch"><input id="stLineNumSw" type="checkbox" ${s.editorLineNumbers !== false ? 'checked' : ''}><span class="hw-switch-track"></span></label>
          </div>
          <div class="setting-card" style="cursor:default;">
            <span class="setting-icon">${svg('save', 19)}</span>
            <span class="setting-body"><span class="setting-title">Auto-Save</span><span class="setting-desc">Automatically save edits after typing</span></span>
            <label class="hw-switch"><input id="stAutosaveSw" type="checkbox" ${s.editorAutosave !== false ? 'checked' : ''}><span class="hw-switch-track"></span></label>
          </div>
          <button type="button" class="setting-card" id="stSymbolsBtn">
            <span class="setting-icon">${svg('keyboard', 19)}</span>
            <span class="setting-body"><span class="setting-title">Symbols Bar</span><span class="setting-desc">Customize quick-insert toolbar keys</span></span>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>
          <button type="button" class="setting-card" id="stConsoleBtn">
            <span class="setting-icon">${svg('wrench', 19)}</span>
            <span class="setting-body"><span class="setting-title">Debug Console</span><span class="setting-desc">${escapeHtml(s.debugConsoleMode || 'eruda')}</span></span>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>
          <button type="button" class="setting-card" id="stServerBtn">
            <span class="setting-icon">${svg('server', 19)}</span>
            <span class="setting-body"><span class="setting-title">Local Server Port</span><span class="setting-desc">127.0.0.1:${Number(s.previewPreferredPort) || 45267}</span></span>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>
          <button type="button" class="setting-card" id="stApkMgrBtn">
            <span class="setting-icon">${svg('package', 19)}</span>
            <span class="setting-body"><span class="setting-title">Built APKs Manager</span><span class="setting-desc">${st.builtApkCount || 0} compiled &amp; signed APK(s)</span></span>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>
          <div class="setting-card" style="cursor:default;">
            <span class="setting-icon">${svg('bolt', 19)}</span>
            <span class="setting-body"><span class="setting-title">Haptics</span><span class="setting-desc">Subtle tactile feedback on actions</span></span>
            <label class="hw-switch"><input id="stHapticsSw" type="checkbox" ${s.hapticsEnabled !== false ? 'checked' : ''}><span class="hw-switch-track"></span></label>
          </div>
          <div class="setting-card" style="cursor:default;">
            <span class="setting-icon">${svg('sparkles', 19)}</span>
            <span class="setting-body"><span class="setting-title">UI Animations</span><span class="setting-desc">Smooth transitions &amp; studio motion</span></span>
            <label class="hw-switch"><input id="stAnimSw" type="checkbox" ${s.animationsEnabled !== false ? 'checked' : ''}><span class="hw-switch-track"></span></label>
          </div>
          <button type="button" class="setting-card" id="stAssetLibBtn" data-testid="settings_asset_library_button">
            <span class="setting-icon">${svg('image', 19)}</span>
            <span class="setting-body"><span class="setting-title">Offline Asset Library</span><span class="setting-desc">10 HD images &amp; 8 bundled fonts</span></span>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>
          <button type="button" class="setting-card" id="stTypoLabBtn">
            <span class="setting-icon">${svg('palette', 19)}</span>
            <span class="setting-body"><span class="setting-title">Typography &amp; Font Lab</span><span class="setting-desc">Preview Bangla &amp; Google Fonts offline</span></span>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>
          <button type="button" class="setting-card" id="stTemplatesBtn">
            <span class="setting-icon">${svg('layers', 19)}</span>
            <span class="setting-body"><span class="setting-title">Template Gallery</span><span class="setting-desc">Browse 12 offline starter kits</span></span>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>
          <button type="button" class="setting-card" id="stCacheBtn">
            <span class="setting-icon">${svg('broom', 19)}</span>
            <span class="setting-body"><span class="setting-title">Clear WebView Cache</span><span class="setting-desc">Free temporary cached preview files</span></span>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>
        </div>
      </div>

      <div class="settings-group">
        <div class="settings-group-label">Storage &amp; Notifications</div>
        <div class="settings-card-list">
          <button type="button" class="setting-card" id="stStorageBtn">
            <span class="setting-icon">${svg('storage', 19)}</span>
            <span class="setting-body"><span class="setting-title">Project Storage Folder</span><span class="setting-desc">${escapeHtml(storagePath)}</span></span>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>
          <button type="button" class="setting-card" id="stNotifBtn" data-testid="settings_notifications_button">
            <span class="setting-icon">${svg('bell', 19)}</span>
            <span class="setting-body"><span class="setting-title">Notifications &amp; Push (FCM)</span><span class="setting-desc">Permissions, channels, sound &amp; vibration</span></span>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>
        </div>
      </div>

      <div class="settings-group">
        <div class="settings-group-label">Creator &amp; App</div>
        <div class="settings-card-list">
          <button type="button" class="setting-card" id="stDevBtn">
            <span class="setting-icon">${svg('user', 19)}</span>
            <span class="setting-body"><span class="setting-title">Developer Profile</span><span class="setting-desc">NIHAD AHMED &bull; App Owner &amp; Lead Developer</span></span>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>
          <button type="button" class="setting-card" id="stAboutBtn">
            <span class="setting-icon">${svg('info', 19)}</span>
            <span class="setting-body"><span class="setting-title">About WA Builder Studio</span><span class="setting-desc">Version 1.0.0 &bull; Brand: WA Builder</span></span>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>
        </div>
      </div>
    `;

    container.querySelector('#stThemeBtn')?.addEventListener('click', () => {
      radioDialog({
        title: 'Appearance Theme',
        options: [
          { value: 'dark', label: 'Dark Mode (Recommended)' },
          { value: 'light', label: 'Light Mode' },
          { value: 'system', label: 'Follow System Settings' }
        ],
        selectedValue: s.theme || 'dark',
        onSelect: async (val) => {
          const res = await call('updateSettings', { theme: val });
          if (res.ok && res.settings) { window.WAApp.getState().settings = res.settings; window.WAApp.applyTheme(res.settings); }
          renderSettings(container);
        }
      });
    });

    container.querySelector('#stLangBtn')?.addEventListener('click', () => {
      radioDialog({
        title: 'Display Language',
        options: [
          { value: 'en', label: 'English' },
          { value: 'bn', label: 'বাংলা (Bangla)' },
          { value: 'es', label: 'Español' },
          { value: 'zh', label: '简体中文' },
          { value: 'system', label: 'Follow System Settings' }
        ],
        selectedValue: s.language || 'en',
        onSelect: async (val) => {
          const res = await call('updateSettings', { language: val });
          if (res.ok && res.settings) { window.WAApp.getState().settings = res.settings; window.WAI18n.setLanguage(val); }
          renderSettings(container);
        }
      });
    });

    container.querySelector('#stFontFamilyBtn')?.addEventListener('click', () => {
      radioDialog({
        title: 'Editor Font Family',
        options: [
          { value: 'system', label: 'System Mono' },
          { value: 'jetbrains', label: 'JetBrains Mono (Bundled)' },
          { value: 'firacode', label: 'Fira Code (Bundled)' },
          { value: 'sourcecode', label: 'Source Code Pro (Bundled)' }
        ],
        selectedValue: curFont,
        onSelect: async (val) => {
          const res = await call('updateSettings', { editorFontFamily: val });
          if (res.ok && res.settings) window.WAApp.getState().settings = res.settings;
          else window.WAApp.getState().settings.editorFontFamily = val;
          document.body.setAttribute('data-ed-font', val);
          toast(`Font: ${fontLabels[val] || val}`);
          renderSettings(container);
        }
      });
    });

    container.querySelector('#stFontSizeBtn')?.addEventListener('click', () => {
      radioDialog({
        title: 'Editor Font Size',
        options: [12, 13, 14, 15, 16, 18, 20].map((n) => ({ value: String(n), label: `${n}px` })),
        selectedValue: String(Number(s.editorFontSize) || 14),
        onSelect: async (val) => {
          const res = await call('updateSettings', { editorFontSize: Number(val) });
          if (res.ok && res.settings) window.WAApp.getState().settings = res.settings;
          renderSettings(container);
        }
      });
    });

    container.querySelector('#stTabSizeBtn')?.addEventListener('click', () => {
      radioDialog({
        title: 'Tab Size',
        options: [
          { value: '2', label: '2 spaces' },
          { value: '4', label: '4 spaces' }
        ],
        selectedValue: String(curTabSize),
        onSelect: async (val) => {
          const n = Number(val) === 4 ? 4 : 2;
          const res = await call('updateSettings', { editorTabSize: n });
          if (res.ok && res.settings) window.WAApp.getState().settings = res.settings;
          else window.WAApp.getState().settings.editorTabSize = n;
          toast(`Tab size: ${n} spaces`);
          renderSettings(container);
        }
      });
    });

    container.querySelector('#stLineHeightBtn')?.addEventListener('click', () => {
      radioDialog({
        title: 'Editor Line Height',
        options: ['1.4', '1.55', '1.7', '1.9'].map((v) => ({ value: v, label: v })),
        selectedValue: String(curLineHeight),
        onSelect: async (val) => {
          const n = Number(val) || 1.5;
          const res = await call('updateSettings', { editorLineHeight: n });
          if (res.ok && res.settings) window.WAApp.getState().settings = res.settings;
          else window.WAApp.getState().settings.editorLineHeight = n;
          toast(`Line height: ${n}`);
          renderSettings(container);
        }
      });
    });

    const saveToggle = async (key, checked, label) => {
      const patch = {};
      patch[key] = checked;
      const res = await call('updateSettings', patch);
      if (res.ok && res.settings) window.WAApp.getState().settings = res.settings;
      else window.WAApp.getState().settings[key] = checked;
      if (key === 'animationsEnabled' && window.WAApp.applyEditorPrefs) {
        window.WAApp.applyEditorPrefs(window.WAApp.getState().settings);
      }
      toast(`${label}: ${checked ? 'On' : 'Off'}`);
    };
    container.querySelector('#stWrapSw')?.addEventListener('change', (e) => saveToggle('editorWordWrap', !!e.target.checked, 'Word Wrap'));
    container.querySelector('#stLineNumSw')?.addEventListener('change', (e) => saveToggle('editorLineNumbers', !!e.target.checked, 'Line Numbers'));
    container.querySelector('#stAutosaveSw')?.addEventListener('change', (e) => saveToggle('editorAutosave', !!e.target.checked, 'Auto-Save'));
    container.querySelector('#stHapticsSw')?.addEventListener('change', (e) => saveToggle('hapticsEnabled', !!e.target.checked, 'Haptics'));
    container.querySelector('#stAnimSw')?.addEventListener('change', (e) => saveToggle('animationsEnabled', !!e.target.checked, 'UI Animations'));
    container.querySelector('#stSymbolsBtn')?.addEventListener('click', () => openSymbolsDialog(() => renderSettings(container)));
    container.querySelector('#stConsoleBtn')?.addEventListener('click', () => {
      radioDialog({
        title: 'Debug Console',
        options: [
          { value: 'eruda', label: 'Eruda' },
          { value: 'vconsole', label: 'vConsole' },
          { value: 'none', label: 'None' }
        ],
        selectedValue: s.debugConsoleMode || 'eruda',
        onSelect: async (val) => {
          const res = await call('updateSettings', { debugConsoleMode: val });
          if (res.ok && res.settings) window.WAApp.getState().settings = res.settings;
          renderSettings(container);
        }
      });
    });
    container.querySelector('#stServerBtn')?.addEventListener('click', () => openServerConfigDialog(() => renderSettings(container)));
    container.querySelector('#stApkMgrBtn')?.addEventListener('click', () => window.WANav.navigate('apkmanager'));
    container.querySelector('#stAssetLibBtn')?.addEventListener('click', () => window.WANav.navigate('assetlib'));
    container.querySelector('#stTypoLabBtn')?.addEventListener('click', () => {
      if (window.WAStudioSuite?.openTypographyLab) window.WAStudioSuite.openTypographyLab();
      else window.WANav.navigate('tools');
    });
    container.querySelector('#stTemplatesBtn')?.addEventListener('click', () => window.WANav.navigate('templates'));
    container.querySelector('#stCacheBtn')?.addEventListener('click', async () => {
      await call('clearCache');
      toast('WebView cache cleared.');
    });
    container.querySelector('#stStorageBtn')?.addEventListener('click', () => call('pickStorageDirectory'));
    container.querySelector('#stNotifBtn')?.addEventListener('click', () => window.WANav.navigate('notifications'));
    container.querySelector('#stDevBtn')?.addEventListener('click', () => window.WANav.navigate('developer'));
    container.querySelector('#stAboutBtn')?.addEventListener('click', () => window.WANav.navigate('about'));
  }

  function renderAbout(container) {
    container.innerHTML = `
      <header class="top-bar">
        <button class="icon-btn" id="abBackBtn" type="button" aria-label="Back">${svg('chevronLeft', 22)}</button>
        <div class="top-bar-title" style="flex:1;">About</div>
      </header>

      <div class="dev-card" style="margin-bottom:14px;">
        <div style="margin-bottom:12px;">${studioLogo(74)}</div>
        <h1 style="font-size:23px;font-weight:800;letter-spacing:-0.02em;">WA Builder Studio</h1>
        <div style="font-size:12.5px;color:var(--primary);font-weight:700;margin-top:4px;">Version 1.0.0 &bull; Brand: WA Builder</div>
        <div style="font-size:13px;color:var(--text-sub);margin-top:8px;">Created &amp; Developed by <strong>NIHAD AHMED</strong></div>
        <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">Storage Folder: <code>WA Builder Project</code></div>
      </div>

      <div class="settings-card-list">
        <button type="button" class="setting-card" id="abDevBtn">
          <span class="setting-icon">${svg('user', 19)}</span>
          <span class="setting-body"><span class="setting-title">Developer Profile</span><span class="setting-desc">NIHAD AHMED</span></span>
          <span class="setting-trailing">${svg('chevronRight', 18)}</span>
        </button>
        <button type="button" class="setting-card" id="abWebBtn">
          <span class="setting-icon">${svg('globe', 19)}</span>
          <span class="setting-body"><span class="setting-title">Official Website</span><span class="setting-desc">nihad.gt.tc</span></span>
          <span class="setting-trailing">${svg('externalLink', 16)}</span>
        </button>
        <button type="button" class="setting-card" id="abPrivacyBtn">
          <span class="setting-icon">${svg('shield', 19)}</span>
          <span class="setting-body"><span class="setting-title">Privacy &amp; Architecture</span><span class="setting-desc">Offline-first SAF storage, zero trackers</span></span>
          <span class="setting-trailing">${svg('chevronRight', 18)}</span>
        </button>
      </div>
    `;

    container.querySelector('#abBackBtn')?.addEventListener('click', () => window.WANav.back());
    container.querySelector('#abDevBtn')?.addEventListener('click', () => window.WANav.navigate('developer'));
    container.querySelector('#abWebBtn')?.addEventListener('click', () => call('openExternalUrl', { url: 'https://nihad.gt.tc' }));
    container.querySelector('#abPrivacyBtn')?.addEventListener('click', () => {
      openModal({
        title: 'Privacy & Architecture',
        bodyHtml: `
          <div style="font-size:13px;color:var(--text-sub);line-height:1.6;">
            <p><strong>Local Storage:</strong> All website projects remain on your device inside the folder you select via Android SAF (<code>WA Builder Project</code>).</p>
            <p style="margin-top:8px;"><strong>Real APK Building:</strong> Projects are packaged directly on-device into an Android WebView wrapper APK and cryptographically signed (v1 + v2) with a persistent local RSA certificate.</p>
            <p style="margin-top:8px;"><strong>Zero Trackers:</strong> No advertising SDKs or hidden telemetry are included.</p>
          </div>
        `,
        footerHtml: `<button type="button" class="hw-dlg-btn" data-action="ok">OK</button>`,
        onMount(el, h) { el.querySelector('[data-action="ok"]')?.addEventListener('click', () => h.close()); }
      });
    });
  }

  window.WANav.register('settings', renderSettings);
  window.WANav.register('notifications', renderNotifications);
  window.WANav.register('about', renderAbout);
})();
