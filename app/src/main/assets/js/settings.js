(function () {
  const { svg, brandLogo } = window.WAIcons;
  const { escapeHtml, openModal, radioDialog, toast } = window.WAUI;
  const { call, haptic } = window.WAStorage;
  const t = (k) => window.WAI18n.t(k);

  const THEME_OPTIONS = [
    { value: 'light', label: 'Light', desc: 'Clean bright workspace (Default)' },
    { value: 'dark', label: 'Dark', desc: 'Low-glare studio palette' },
    { value: 'system', label: 'Follow System', desc: 'Match Android display mode' }
  ];

  const LANG_OPTIONS = [
    { value: 'en', label: 'English', desc: 'Default interface language' },
    { value: 'bn', label: 'বাংলা (Bengali)', desc: 'Localized navigation and labels' },
    { value: 'es', label: 'Español', desc: 'Interfaz en español' },
    { value: 'zh', label: '简体中文', desc: '简体中文界面' },
    { value: 'system', label: 'Follow System', desc: 'Match device locale when available' }
  ];

  const EDITOR_THEME_OPTIONS = [
    { value: 'auto', label: 'Match App Theme', desc: 'Follows Light/Dark studio appearance' },
    { value: 'light', label: 'Always Light', desc: 'Crisp high-contrast light syntax theme' },
    { value: 'dark', label: 'Always Dark (One Dark)', desc: 'Classic dark IDE syntax highlighting' }
  ];

  const FONT_FAMILY_OPTIONS = [
    { value: 'system', label: 'System Monospace', desc: 'Clean native Android mono font' },
    { value: 'jetbrains', label: 'Modern Geometric Mono', desc: 'Clear coding punctuation fallback' },
    { value: 'classic', label: 'Classic Terminal Mono', desc: 'Traditional Courier-style spacing' }
  ];

  const TAB_SIZE_OPTIONS = [
    { value: '2', label: '2 Spaces', desc: 'Compact web indentation (Default)' },
    { value: '4', label: '4 Spaces', desc: 'Wide indentation for PHP & JS' }
  ];

  const ENCODING_OPTIONS = [
    { value: 'UTF-8', label: 'UTF-8', desc: 'Universal web standard (Recommended)' },
    { value: 'ISO-8859-1', label: 'ISO-8859-1', desc: 'Latin-1 legacy text files' },
    { value: 'US-ASCII', label: 'US-ASCII', desc: 'Plain 7-bit ASCII characters' }
  ];

  const CONSOLE_OPTIONS = [
    { value: 'eruda', label: 'Built-in Console (Full)', desc: 'Capture logs, warnings, JS errors & HTTP 404s' },
    { value: 'vconsole', label: 'Compact Console', desc: 'Lightweight preview debug output' },
    { value: 'none', label: 'Disabled', desc: 'Minimal preview without automatic console' }
  ];

  const PORT_OPTIONS = [
    { value: '0', label: 'Automatic (Recommended)', desc: 'Picks a free port on 127.0.0.1 automatically' },
    { value: '8080', label: 'Port 8080', desc: 'http://127.0.0.1:8080/' },
    { value: '8088', label: 'Port 8088', desc: 'http://127.0.0.1:8088/' },
    { value: '3000', label: 'Port 3000', desc: 'http://127.0.0.1:3000/' },
    { value: '5500', label: 'Port 5500', desc: 'http://127.0.0.1:5500/' }
  ];

  function labelFor(options, val) {
    return options.find((o) => String(o.value) === String(val))?.label || String(val);
  }

  async function applyEditorPatch(patch, container) {
    await window.WAApp.updateSettings(patch);
    window.WAEditor?.applyLiveSettings?.();
    if (container) renderSettingsScreen(container);
  }

  function renderSwitchRow(id, iconName, title, desc, checked) {
    return `
      <button type="button" class="setting-card" id="${id}" role="switch" aria-checked="${checked}">
        <div class="setting-icon">${svg(iconName, 20)}</div>
        <div class="setting-body">
          <div class="setting-title">${escapeHtml(title)}</div>
          <div class="setting-desc">${escapeHtml(desc)}</div>
        </div>
        <span class="switch ${checked ? 'on' : ''}" aria-hidden="true"></span>
      </button>`;
  }

  function renderSettingsScreen(container) {
    const s = window.WAApp.state.settings;
    const st = window.WAApp.state.storage;
    const info = window.WAApp.state.appInfo;
    const templates = window.WAApp.state.templates || [];
    const defaultTplLabel = templates.find((x) => x.id === s.defaultTemplate)?.label || 'HTML Starter';

    const volumeLabel =
      st.volumeType === 'sd_card'
        ? 'SD Card'
        : st.volumeType === 'internal'
          ? 'Internal Storage'
          : st.configured
            ? 'External Storage'
            : 'Not Selected';

    container.innerHTML = `
      <header class="page-header">
        <div class="page-header-left">
          <div class="page-icon-badge">${svg('settings', 22)}</div>
          <div>
            <h1 class="page-title">${escapeHtml(t('settings_title'))}</h1>
            <p class="page-subtitle">Personalize WA Builder Studio</p>
          </div>
        </div>
      </header>

      <section class="settings-group">
        <div class="settings-group-label">Developer &amp; Owner</div>
        <button type="button" class="dev-promo-card" id="openDevProfileBtn">
          <div class="dev-promo-avatar" aria-hidden="true">NA</div>
          <div class="dev-promo-body">
            <div class="dev-promo-name">
              <span>NIHAD AHMED</span>
              <span style="color:#c084fc;display:inline-flex">${svg('verified', 16)}</span>
            </div>
            <div class="dev-promo-sub">App Owner &amp; Full Stack Developer • View Profile</div>
          </div>
          <span style="color:#d8b4fe;display:flex">${svg('chevronRight', 18)}</span>
        </button>
      </section>

      <section class="settings-group">
        <div class="settings-group-label">${escapeHtml(t('settings_general'))}</div>
        <div class="settings-card-list">
          <button type="button" class="setting-card" id="setThemeBtn">
            <div class="setting-icon">${svg(s.effectiveDark ? 'moon' : 'sun', 20)}</div>
            <div class="setting-body">
              <div class="setting-title">${escapeHtml(t('theme_label'))}</div>
              <div class="setting-desc">${escapeHtml(labelFor(THEME_OPTIONS, s.theme))}</div>
            </div>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>

          <button type="button" class="setting-card" id="setLangBtn">
            <div class="setting-icon">${svg('language', 20)}</div>
            <div class="setting-body">
              <div class="setting-title">${escapeHtml(t('lang_label'))}</div>
              <div class="setting-desc">${escapeHtml(labelFor(LANG_OPTIONS, s.language))}</div>
            </div>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>

          ${renderSwitchRow('setHapticsBtn', 'vibrate', t('haptics_label'), t('haptics_desc'), Boolean(s.hapticsEnabled))}
          ${renderSwitchRow('setAnimBtn', 'motion', t('animations_label'), t('animations_desc'), Boolean(s.animationsEnabled))}
        </div>
      </section>

      <section class="settings-group">
        <div class="settings-group-label">${escapeHtml(t('settings_storage'))}</div>
        <div class="settings-card-list">
          <div class="setting-card static">
            <div class="setting-icon">${svg('storage', 20)}</div>
            <div class="setting-body">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span class="setting-title">Project Directory</span>
                <span class="badge ${st.hasAccess ? 'success' : 'warning'}">${st.hasAccess ? 'Access Active' : 'Setup Needed'}</span>
              </div>
              <div class="setting-desc wrap" style="margin-top:4px;">${escapeHtml(st.displayPath || 'Internal Storage/WA Builder Project/')}</div>
              <div style="font-size:11.5px;color:var(--text-subtle);margin-top:3px;">Volume: ${escapeHtml(volumeLabel)}</div>
            </div>
          </div>

          <button type="button" class="setting-card" id="changeStorageBtn">
            <div class="setting-icon">${svg('folderOpen', 20)}</div>
            <div class="setting-body">
              <div class="setting-title">${st.configured ? 'Change Storage Directory' : 'Select Storage Directory'}</div>
              <div class="setting-desc">Pick Internal Storage or SD Card via Android SAF</div>
            </div>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>
        </div>
      </section>

      <section class="settings-group">
        <div class="settings-group-label">${escapeHtml(t('settings_editor'))}</div>
        <div class="settings-card-list">
          <button type="button" class="setting-card" id="setDefaultTplBtn">
            <div class="setting-icon">${svg('code', 20)}</div>
            <div class="setting-body">
              <div class="setting-title">Default Project Template</div>
              <div class="setting-desc">${escapeHtml(defaultTplLabel)}</div>
            </div>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>

          <button type="button" class="setting-card" id="setEditorThemeBtn">
            <div class="setting-icon">${svg('palette', 20)}</div>
            <div class="setting-body">
              <div class="setting-title">Editor Theme</div>
              <div class="setting-desc">${escapeHtml(labelFor(EDITOR_THEME_OPTIONS, s.editorTheme || 'auto'))}</div>
            </div>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>

          <button type="button" class="setting-card" id="setFontSizeBtn">
            <div class="setting-icon">${svg('sliders', 20)}</div>
            <div class="setting-body">
              <div class="setting-title">Editor Font Size</div>
              <div class="setting-desc">${s.editorFontSize}px</div>
            </div>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>

          <button type="button" class="setting-card" id="setFontFamilyBtn">
            <div class="setting-icon">${svg('type', 20)}</div>
            <div class="setting-body">
              <div class="setting-title">Editor Font Family</div>
              <div class="setting-desc">${escapeHtml(labelFor(FONT_FAMILY_OPTIONS, s.editorFontFamily || 'system'))}</div>
            </div>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>

          <button type="button" class="setting-card" id="setLineHeightBtn">
            <div class="setting-icon">${svg('list', 20)}</div>
            <div class="setting-body">
              <div class="setting-title">Line Height</div>
              <div class="setting-desc">${Number(s.editorLineHeight || 1.55).toFixed(2)}×</div>
            </div>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>

          <button type="button" class="setting-card" id="setTabSizeBtn">
            <div class="setting-icon">${svg('indent', 20)}</div>
            <div class="setting-body">
              <div class="setting-title">Tab Size</div>
              <div class="setting-desc">${s.editorTabSize === 4 ? '4 Spaces' : '2 Spaces'}</div>
            </div>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>

          <button type="button" class="setting-card" id="setEncodingBtn">
            <div class="setting-icon">${svg('fileText', 20)}</div>
            <div class="setting-body">
              <div class="setting-title">Default File Encoding</div>
              <div class="setting-desc">${escapeHtml(s.editorEncoding || 'UTF-8')}</div>
            </div>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>

          ${renderSwitchRow('setLineNumbersBtn', 'hash', 'Line Numbers', 'Display line numbers in the left gutter', s.editorLineNumbers !== false)}
          ${renderSwitchRow('setWordWrapBtn', 'wrap', 'Word Wrapping', 'Wrap long lines inside mobile viewport', s.editorWordWrap !== false)}
          ${renderSwitchRow('setSyntaxHlBtn', 'sparkles', 'Syntax Highlighting', 'Colorize keywords, tags, and strings', s.editorSyntaxHighlighting !== false)}
          ${renderSwitchRow('setAutoIndentBtn', 'indent', 'Auto Indentation', 'Keep indentation level on new lines', s.editorAutoIndent !== false)}
          ${renderSwitchRow('setAutoBracketsBtn', 'braces', 'Auto-Close Brackets & Quotes', 'Pair (), {}, [], "", and \'\' automatically', s.editorAutoCloseBrackets !== false)}
          ${renderSwitchRow('setAutoTagsBtn', 'code', 'Auto-Close HTML Tags', 'Insert closing tag after typing >', s.editorAutoCloseTags !== false)}
          ${renderSwitchRow('setAutosaveBtn', 'save', 'Autosave Changes', 'Save modified files automatically while editing', s.editorAutosave !== false)}

          ${renderSwitchRow('setPreviewAutoBtn', 'refresh', 'Auto-Refresh Preview', 'Reload live preview automatically after saving files', s.previewAutoRefresh !== false)}

          <button type="button" class="setting-card" id="setServerPortBtn">
            <div class="setting-icon">${svg('server', 20)}</div>
            <div class="setting-body">
              <div class="setting-title">Preferred Local Server Port</div>
              <div class="setting-desc">${escapeHtml(labelFor(PORT_OPTIONS, String(s.previewPreferredPort || 0)))}</div>
            </div>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>

          <button type="button" class="setting-card" id="setConsoleBtn">
            <div class="setting-icon">${svg('terminal', 20)}</div>
            <div class="setting-body">
              <div class="setting-title">Preview Debug Console</div>
              <div class="setting-desc">${escapeHtml(labelFor(CONSOLE_OPTIONS, s.debugConsoleMode))}</div>
            </div>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>
        </div>
      </section>

      <section class="settings-group">
        <div class="settings-group-label">${escapeHtml(t('settings_app'))}</div>
        <div class="settings-card-list">
          <button type="button" class="setting-card" id="openBackupsBtn">
            <div class="setting-icon">${svg('history', 20)}</div>
            <div class="setting-body">
              <div class="setting-title">Backup &amp; Restore</div>
              <div class="setting-desc">Verified ZIP backups in WA Builder Project/_Backups/</div>
            </div>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>

          <button type="button" class="setting-card" id="openPublishingBtn">
            <div class="setting-icon">${svg('cloudUpload', 20)}</div>
            <div class="setting-body">
              <div class="setting-title">Publishing &amp; Audit</div>
              <div class="setting-desc">Check static links &amp; export for free hosting</div>
            </div>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>

          <button type="button" class="setting-card" id="openHelpBtn">
            <div class="setting-icon">${svg('book', 20)}</div>
            <div class="setting-body">
              <div class="setting-title">Help Center &amp; Quick Tour</div>
              <div class="setting-desc">Documentation, preview tips &amp; onboarding replay</div>
            </div>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>

          <button type="button" class="setting-card" id="clearCacheBtn">
            <div class="setting-icon">${svg('broom', 20)}</div>
            <div class="setting-body">
              <div class="setting-title">Clear WebView Cache</div>
              <div class="setting-desc">Safe cleanup; never deletes your saved project files</div>
            </div>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>

          <button type="button" class="setting-card" id="openPrivacyBtn">
            <div class="setting-icon">${svg('shield', 20)}</div>
            <div class="setting-body">
              <div class="setting-title">Privacy Information</div>
              <div class="setting-desc">100% offline • No account • No cloud tracking</div>
            </div>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>

          <button type="button" class="setting-card" id="openAboutBtn">
            <div class="setting-icon">${svg('info', 20)}</div>
            <div class="setting-body">
              <div class="setting-title">${escapeHtml(t('about_title'))}</div>
              <div class="setting-desc">Version ${escapeHtml(info.version || '1.0.0')} • Created &amp; Developed by NIHAD AHMED</div>
            </div>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>
        </div>
      </section>
    `;

    container.querySelector('#openDevProfileBtn')?.addEventListener('click', () => {
      haptic('light');
      window.WANav.navigate('developer');
    });

    container.querySelector('#setThemeBtn')?.addEventListener('click', () => {
      haptic('light');
      radioDialog({
        title: 'Appearance',
        options: THEME_OPTIONS,
        selectedValue: s.theme,
        onSelect: async (val) => {
          await applyEditorPatch({ theme: val }, container);
        }
      });
    });

    container.querySelector('#setLangBtn')?.addEventListener('click', () => {
      haptic('light');
      radioDialog({
        title: 'Display Language',
        options: LANG_OPTIONS,
        selectedValue: s.language,
        onSelect: async (val) => {
          await window.WAApp.updateSettings({ language: val });
          toast('Language updated', 'success', 1600);
          renderSettingsScreen(container);
        }
      });
    });

    container.querySelector('#setHapticsBtn')?.addEventListener('click', async () => {
      const next = !s.hapticsEnabled;
      await window.WAApp.updateSettings({ hapticsEnabled: next });
      if (next) haptic('medium');
      renderSettingsScreen(container);
    });

    container.querySelector('#setAnimBtn')?.addEventListener('click', async () => {
      haptic('light');
      await window.WAApp.updateSettings({ animationsEnabled: !s.animationsEnabled });
      renderSettingsScreen(container);
    });

    container.querySelector('#changeStorageBtn')?.addEventListener('click', () => {
      haptic('light');
      call('pickStorageDirectory');
    });

    container.querySelector('#setDefaultTplBtn')?.addEventListener('click', () => {
      haptic('light');
      radioDialog({
        title: 'Default Project Template',
        options: templates.map((tpl) => ({
          value: tpl.id,
          label: tpl.label,
          desc: tpl.offlineReady ? 'Offline ready' : 'Structure only (deps needed later)'
        })),
        selectedValue: s.defaultTemplate,
        onSelect: async (val) => {
          await window.WAApp.updateSettings({ defaultTemplate: val });
          renderSettingsScreen(container);
        }
      });
    });

    container.querySelector('#setEditorThemeBtn')?.addEventListener('click', () => {
      haptic('light');
      radioDialog({
        title: 'Editor Theme',
        options: EDITOR_THEME_OPTIONS,
        selectedValue: s.editorTheme || 'auto',
        onSelect: (val) => applyEditorPatch({ editorTheme: val }, container)
      });
    });

    container.querySelector('#setFontFamilyBtn')?.addEventListener('click', () => {
      haptic('light');
      radioDialog({
        title: 'Editor Font Family',
        options: FONT_FAMILY_OPTIONS,
        selectedValue: s.editorFontFamily || 'system',
        onSelect: (val) => applyEditorPatch({ editorFontFamily: val }, container)
      });
    });

    container.querySelector('#setTabSizeBtn')?.addEventListener('click', () => {
      haptic('light');
      radioDialog({
        title: 'Tab Size',
        options: TAB_SIZE_OPTIONS,
        selectedValue: String(s.editorTabSize || 2),
        onSelect: (val) => applyEditorPatch({ editorTabSize: Number(val) }, container)
      });
    });

    container.querySelector('#setEncodingBtn')?.addEventListener('click', () => {
      haptic('light');
      radioDialog({
        title: 'Default File Encoding',
        options: ENCODING_OPTIONS,
        selectedValue: s.editorEncoding || 'UTF-8',
        onSelect: (val) => applyEditorPatch({ editorEncoding: val }, container)
      });
    });

    container.querySelector('#setFontSizeBtn')?.addEventListener('click', () => {
      haptic('light');
      let pendingSize = s.editorFontSize;
      openModal({
        title: 'Editor Font Size',
        variant: 'center',
        bodyHtml: `
          <div style="text-align:center;margin-bottom:10px;">
            <span id="fontSizeVal" style="font-size:28px;font-weight:800;color:var(--primary);">${pendingSize}px</span>
          </div>
          <input id="fontSizeRange" class="range-slider" type="range" min="11" max="24" step="1" value="${pendingSize}" />
          <pre id="fontSizePreview" class="code-preview" style="margin-top:12px;font-size:${pendingSize}px">&lt;h1&gt;Hello Studio&lt;/h1&gt;</pre>
        `,
        footerHtml: `
          <button type="button" class="btn btn-secondary" data-action="cancel">Cancel</button>
          <button type="button" class="btn btn-primary" data-action="save">Save</button>
        `,
        onMount(el, h) {
          const range = el.querySelector('#fontSizeRange');
          const valEl = el.querySelector('#fontSizeVal');
          const prevEl = el.querySelector('#fontSizePreview');
          range?.addEventListener('input', () => {
            pendingSize = Number(range.value);
            valEl.textContent = `${pendingSize}px`;
            prevEl.style.fontSize = `${pendingSize}px`;
          });
          el.querySelector('[data-action="cancel"]')?.addEventListener('click', () => h.close());
          el.querySelector('[data-action="save"]')?.addEventListener('click', async () => {
            await applyEditorPatch({ editorFontSize: pendingSize }, container);
            h.close();
            toast(`Font size set to ${pendingSize}px`, 'success', 1600);
          });
        }
      });
    });

    container.querySelector('#setLineHeightBtn')?.addEventListener('click', () => {
      haptic('light');
      let pending = Number(s.editorLineHeight || 1.55);
      openModal({
        title: 'Editor Line Height',
        variant: 'center',
        bodyHtml: `
          <div style="text-align:center;margin-bottom:10px;">
            <span id="lhVal" style="font-size:28px;font-weight:800;color:var(--primary);">${pending.toFixed(2)}×</span>
          </div>
          <input id="lhRange" class="range-slider" type="range" min="1.25" max="2.0" step="0.05" value="${pending}" />
          <pre id="lhPreview" class="code-preview" style="margin-top:12px;line-height:${pending}">const app = "WA Builder";\nconst owner = "NIHAD AHMED";</pre>
        `,
        footerHtml: `
          <button type="button" class="btn btn-secondary" data-action="cancel">Cancel</button>
          <button type="button" class="btn btn-primary" data-action="save">Save</button>
        `,
        onMount(el, h) {
          const range = el.querySelector('#lhRange');
          const valEl = el.querySelector('#lhVal');
          const prevEl = el.querySelector('#lhPreview');
          range?.addEventListener('input', () => {
            pending = Number(range.value);
            valEl.textContent = `${pending.toFixed(2)}×`;
            prevEl.style.lineHeight = String(pending);
          });
          el.querySelector('[data-action="cancel"]')?.addEventListener('click', () => h.close());
          el.querySelector('[data-action="save"]')?.addEventListener('click', async () => {
            await applyEditorPatch({ editorLineHeight: pending }, container);
            h.close();
            toast(`Line height set to ${pending.toFixed(2)}×`, 'success', 1600);
          });
        }
      });
    });

    const toggleBindings = [
      ['#setLineNumbersBtn', 'editorLineNumbers', s.editorLineNumbers !== false],
      ['#setWordWrapBtn', 'editorWordWrap', s.editorWordWrap !== false],
      ['#setSyntaxHlBtn', 'editorSyntaxHighlighting', s.editorSyntaxHighlighting !== false],
      ['#setAutoIndentBtn', 'editorAutoIndent', s.editorAutoIndent !== false],
      ['#setAutoBracketsBtn', 'editorAutoCloseBrackets', s.editorAutoCloseBrackets !== false],
      ['#setAutoTagsBtn', 'editorAutoCloseTags', s.editorAutoCloseTags !== false],
      ['#setAutosaveBtn', 'editorAutosave', s.editorAutosave !== false]
    ];
    toggleBindings.forEach(([sel, key, current]) => {
      container.querySelector(sel)?.addEventListener('click', () => {
        haptic('light');
        applyEditorPatch({ [key]: !current }, container);
      });
    });

    container.querySelector('#setPreviewAutoBtn')?.addEventListener('click', async () => {
      haptic('light');
      await window.WAApp.updateSettings({ previewAutoRefresh: s.previewAutoRefresh === false });
      renderSettingsScreen(container);
    });

    container.querySelector('#setServerPortBtn')?.addEventListener('click', () => {
      haptic('light');
      radioDialog({
        title: 'Preferred Local Server Port',
        options: PORT_OPTIONS,
        selectedValue: String(s.previewPreferredPort || 0),
        onSelect: async (val) => {
          await window.WAApp.updateSettings({ previewPreferredPort: Number(val) || 0 });
          toast('Applies next time the preview server starts.', 'info', 2000);
          renderSettingsScreen(container);
        }
      });
    });

    container.querySelector('#setConsoleBtn')?.addEventListener('click', () => {
      haptic('light');
      radioDialog({
        title: 'Preview Debug Console',
        options: CONSOLE_OPTIONS,
        selectedValue: s.debugConsoleMode,
        onSelect: async (val) => {
          await window.WAApp.updateSettings({ debugConsoleMode: val });
          renderSettingsScreen(container);
        }
      });
    });

    container.querySelector('#openBackupsBtn')?.addEventListener('click', () => {
      haptic('light');
      window.WANav.navigate('backups');
    });

    container.querySelector('#openPublishingBtn')?.addEventListener('click', () => {
      haptic('light');
      window.WANav.navigate('publishing', { projectName: window.WAApp.state.projects?.[0]?.name || '' });
    });

    container.querySelector('#openHelpBtn')?.addEventListener('click', () => {
      haptic('light');
      window.WANav.navigate('help');
    });

    container.querySelector('#clearCacheBtn')?.addEventListener('click', async () => {
      haptic('light');
      const loader = openModal({
        title: 'Clearing Cache',
        variant: 'center',
        closable: false,
        bodyHtml: `<div class="loading-center" style="padding:18px 0"><div class="spinner"></div><span>Clearing temporary WebView cache...</span></div>`
      });
      await new Promise((r) => setTimeout(r, 420));
      const res = await call('clearCache');
      loader?.close();
      toast(res.ok ? 'Cache cleared cleanly.' : 'Could not clear cache.', res.ok ? 'success' : 'error');
    });

    container.querySelector('#openPrivacyBtn')?.addEventListener('click', () => {
      haptic('light');
      openPrivacyModal();
    });

    container.querySelector('#openAboutBtn')?.addEventListener('click', () => {
      haptic('light');
      window.WANav.navigate('about');
    });
  }

  function openPrivacyModal() {
    openModal({
      title: 'Privacy Information',
      variant: 'sheet',
      bodyHtml: `
        <div class="info-box" style="margin-bottom:14px">
          <span class="info-box-icon">${svg('shield', 18)}</span>
          <span><strong>Privacy-First by Design.</strong> WA Builder Studio works completely offline without accounts, cloud servers, analytics, or external API keys.</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:12px;font-size:13.5px;color:var(--text-secondary);line-height:1.55;">
          <p><strong style="color:var(--text);">Local Storage Only:</strong> All website projects are stored as real files inside the folder you select via Android Storage Access Framework (<em>WA Builder Project</em>).</p>
          <p><strong style="color:var(--text);">Least-Privilege Access:</strong> The app only accesses the directory you explicitly approve. It never requests broad photo or media gallery permissions.</p>
          <p><strong style="color:var(--text);">Your Files Stay Yours:</strong> Uninstalling the app does not delete your external <em>WA Builder Project</em> folder.</p>
        </div>
      `
    });
  }

  function openLicensesModal() {
    openModal({
      title: 'Open-Source Licenses',
      variant: 'sheet',
      bodyHtml: `
        <div style="display:flex;flex-direction:column;gap:12px;font-size:13px;color:var(--text-secondary);line-height:1.55;">
          <div class="about-credit-card" style="flex-direction:column;align-items:flex-start;gap:4px;">
            <strong style="color:var(--text);">CodeMirror 6 &amp; Language Modules</strong>
            <span>License: MIT License • Copyright (C) by Marijn Haverbeke and contributors.</span>
            <span>Bundled offline inside this app for syntax highlighting, folding, search, and autocomplete.</span>
          </div>
          <div class="about-credit-card" style="flex-direction:column;align-items:flex-start;gap:4px;">
            <strong style="color:var(--text);">Lezer Parser Ecosystem</strong>
            <span>License: MIT License • Copyright (C) by Marijn Haverbeke and contributors.</span>
            <span>Used by CodeMirror 6 for incremental syntax parsing offline.</span>
          </div>
          <div class="about-credit-card" style="flex-direction:column;align-items:flex-start;gap:4px;">
            <strong style="color:var(--text);">AndroidX &amp; Kotlin Standard Libraries</strong>
            <span>License: Apache License 2.0 • Provided for native Android lifecycle, coroutines, and FileProvider.</span>
          </div>
        </div>
      `
    });
  }

  function renderAboutScreen(container) {
    const info = window.WAApp.state.appInfo;
    container.innerHTML = `
      <header class="top-bar">
        <button class="icon-btn" id="aboutBackBtn" type="button" aria-label="Back">${svg('chevronLeft', 21)}</button>
        <div class="top-bar-title">About</div>
        <div style="width:48px"></div>
      </header>

      <section class="about-hero">
        <div class="about-logo">${brandLogo(72)}</div>
        <h1 style="font-size:22px;font-weight:800;letter-spacing:-0.03em;">WA Builder <span style="color:var(--primary)">Studio</span></h1>
        <p style="font-size:13px;font-weight:600;color:var(--text-muted);margin-top:4px;">Version ${escapeHtml(info.version || '1.0.0')} • Offline Web IDE</p>
        <p style="font-size:13.5px;color:var(--text-secondary);max-width:320px;margin-top:12px;line-height:1.55;">
          A modern, offline-first mobile web development IDE built for speed, craft, and permanent local project ownership on Android.
        </p>
      </section>

      <section class="settings-group">
        <div class="settings-group-label">Developer &amp; Ownership</div>
        <button type="button" class="dev-promo-card" id="aboutDevProfileBtn" style="margin-bottom:10px;">
          <div class="dev-promo-avatar" aria-hidden="true">NA</div>
          <div class="dev-promo-body">
            <div class="dev-promo-name">
              <span>NIHAD AHMED</span>
              <span style="color:#c084fc;display:inline-flex">${svg('verified', 16)}</span>
            </div>
            <div class="dev-promo-sub">Created &amp; Developed by NIHAD AHMED</div>
          </div>
          <span style="color:#d8b4fe;display:flex">${svg('chevronRight', 18)}</span>
        </button>

        <button type="button" class="setting-card" id="aboutWebsiteBtn" style="margin-bottom:10px;">
          <div class="setting-icon">${svg('globe', 20)}</div>
          <div class="setting-body">
            <div class="setting-title">Developer Website</div>
            <div class="setting-desc">https://nihad.gt.tc</div>
          </div>
          <span class="setting-trailing">${svg('externalLink', 17)}</span>
        </button>

        <div class="about-credit-card">
          <div style="display:flex;align-items:center;gap:12px;">
            <div class="setting-icon">${svg('code', 20)}</div>
            <div>
              <div class="setting-title">Editor Engine</div>
              <div class="setting-desc">CodeMirror 6 &amp; Lezer (Offline Bundled)</div>
            </div>
          </div>
          <span class="badge primary">MIT</span>
        </div>

        <div class="about-credit-card">
          <div style="display:flex;align-items:center;gap:12px;">
            <div class="setting-icon">${svg('server', 20)}</div>
            <div>
              <div class="setting-title">Live Preview Server</div>
              <div class="setting-desc">Loopback HTTP (127.0.0.1) • Isolated WebView</div>
            </div>
          </div>
          <span class="badge success">Local</span>
        </div>

        <div class="about-credit-card">
          <div style="display:flex;align-items:center;gap:12px;">
            <div class="setting-icon">${svg('storage', 20)}</div>
            <div>
              <div class="setting-title">Storage Engine</div>
              <div class="setting-desc">Android Storage Access Framework (SAF)</div>
            </div>
          </div>
          <span class="badge success">Offline</span>
        </div>
      </section>

      <section class="settings-group">
        <div class="settings-group-label">Documentation &amp; Policies</div>
        <div class="settings-card-list">
          <button type="button" class="setting-card" id="aboutHelpBtn">
            <div class="setting-icon">${svg('book', 20)}</div>
            <div class="setting-body">
              <div class="setting-title">Help Center</div>
              <div class="setting-desc">Guides, preview &amp; publishing docs</div>
            </div>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>

          <button type="button" class="setting-card" id="aboutLicensesBtn">
            <div class="setting-icon">${svg('fileText', 20)}</div>
            <div class="setting-body">
              <div class="setting-title">Open-Source Licenses</div>
              <div class="setting-desc">CodeMirror 6, Lezer, AndroidX &amp; Kotlin</div>
            </div>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>

          <button type="button" class="setting-card" id="aboutPrivacyBtn">
            <div class="setting-icon">${svg('shield', 20)}</div>
            <div class="setting-body">
              <div class="setting-title">Privacy Information</div>
              <div class="setting-desc">Zero telemetry, zero cloud lock-in, zero API keys</div>
            </div>
            <span class="setting-trailing">${svg('chevronRight', 18)}</span>
          </button>
        </div>
      </section>

      <p style="text-align:center;font-size:12px;color:var(--text-subtle);margin-top:12px;">
        Created &amp; Developed by NIHAD AHMED • WA Builder Studio
      </p>
    `;

    container.querySelector('#aboutBackBtn')?.addEventListener('click', () => window.WANav.back());
    container.querySelector('#aboutDevProfileBtn')?.addEventListener('click', () => {
      haptic('light');
      window.WANav.navigate('developer');
    });
    container.querySelector('#aboutWebsiteBtn')?.addEventListener('click', async () => {
      haptic('light');
      const res = await call('openExternalUrl', { url: 'https://nihad.gt.tc' });
      if (!res.ok) toast(res.error || 'Could not open website.', 'error');
    });
    container.querySelector('#aboutHelpBtn')?.addEventListener('click', () => {
      haptic('light');
      window.WANav.navigate('help');
    });
    container.querySelector('#aboutLicensesBtn')?.addEventListener('click', () => {
      haptic('light');
      openLicensesModal();
    });
    container.querySelector('#aboutPrivacyBtn')?.addEventListener('click', () => {
      haptic('light');
      openPrivacyModal();
    });
  }

  window.WASettings = {
    renderSettingsScreen,
    renderAboutScreen,
    openPrivacyModal
  };
})();
