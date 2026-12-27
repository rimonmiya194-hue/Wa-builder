(function () {
  const DEFAULTS = {
    appName: 'My Website',
    packageName: 'com.example.mywebsite',
    versionName: '1.0.0',
    versionCode: 1,
    titleBarColor: '#FFFFFF',
    screenRotation: 'sensor',
    homepage: 'index.html',
    carryPhpEnv: false,
    phpServerPort: 45267,
    splashImage: '',
    fullscreenMode: false,
    hideTitleBar: false,
    allowLongPress: true,
    showLoadingUi: true,
    allowZoom: false,
    pcMode: false,
    allowMediaAutoplay: false,
    allowSwipeRefresh: false,
    allowCamera: false,
    allowMicrophone: false
  };

  const SWITCHES = [
    { key: 'fullscreenMode', label: 'Fullscreen Mode' },
    { key: 'hideTitleBar', label: 'Hide Title Bar' },
    { key: 'allowLongPress', label: 'Allow Long Press' },
    { key: 'showLoadingUi', label: 'Show Loading UI' },
    { key: 'allowZoom', label: 'Allow Zoom' },
    { key: 'pcMode', label: 'PC Mode' },
    { key: 'allowMediaAutoplay', label: 'Allow Media Autoplay' },
    { key: 'allowSwipeRefresh', label: 'Allow Swiping to Refresh' },
    { key: 'allowCamera', label: 'Allow Using Camera' },
    { key: 'allowMicrophone', label: 'Allow Using Microphone' }
  ];

  async function renderAppConvert(container, params = {}) {
    const projectName = params.projectName || '';
    if (!projectName) {
      window.WANav.back();
      return;
    }
    const slug = projectName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'myapp';
    let cfg = Object.assign({}, DEFAULTS, {
      appName: projectName,
      packageName: `com.hopweb.${slug}`
    });

    const loaded = await window.WAStorage.call('readAppConfig', { projectName });
    if (loaded.ok && loaded.config && Object.keys(loaded.config).length > 0) {
      cfg = Object.assign(cfg, loaded.config);
    }

    container.innerHTML = `
      <div class="hw-convert-page">
        <div class="hw-back-row">
          <button type="button" class="hw-icon-btn" id="hwCvBack" aria-label="Back">
            ${window.WAIcons.svg('arrowLeft', 24)}
          </button>
        </div>
        <div class="hw-big-header">
          <span class="hw-big-header-icon">${window.WAIcons.svg('android', 30, 2)}</span>
          <h1 class="hw-big-header-title" style="font-size:24px;">Convert to Android Application</h1>
        </div>

        <div class="hw-notice-banner amber">
          <span class="hw-notice-text">Saves a complete <code>app-config.json</code> inside your project. Direct on-device APK compilation requires external Android build tools (proprietary compiler binaries are not bundled).</span>
        </div>

        <div class="hw-convert-section">
          <div class="hw-convert-row">
            <div>
              <div class="hw-convert-label" style="margin:0;">Application Icon</div>
              <div style="font-size:12px;color:var(--text-sub);">Place <code>icon.png</code> in project root</div>
            </div>
            <span class="hw-proj-icon" style="width:46px;height:46px;background:var(--primary);">
              ${window.WAIcons.svg('android', 22)}
            </span>
          </div>
        </div>

        <div class="hw-convert-section">
          <div class="hw-field">
            <label for="cvAppName">Application Name</label>
            <input id="cvAppName" class="hw-input" type="text" value="${window.WAUI.escapeHtml(cfg.appName)}">
          </div>
          <div class="hw-field">
            <label for="cvPkgName">Package Name</label>
            <input id="cvPkgName" class="hw-input" type="text" value="${window.WAUI.escapeHtml(cfg.packageName)}">
          </div>
          <div class="hw-field">
            <label for="cvVerName">Version Name</label>
            <input id="cvVerName" class="hw-input" type="text" value="${window.WAUI.escapeHtml(cfg.versionName)}">
          </div>
          <div class="hw-field" style="margin-bottom:0;">
            <label for="cvVerCode">Version Code</label>
            <input id="cvVerCode" class="hw-input" type="number" min="1" value="${Number(cfg.versionCode) || 1}">
          </div>
        </div>

        <div class="hw-convert-section">
          <div class="hw-field">
            <label for="cvBarColor">Title Bar Background Color (6-digit HEX)</label>
            <div style="display:flex;align-items:center;gap:10px;">
              <input id="cvBarColor" class="hw-input" type="text" value="${window.WAUI.escapeHtml(cfg.titleBarColor)}" maxlength="7" style="flex:1;">
              <input id="cvBarPicker" type="color" value="${/^#[0-9a-fA-F]{6}$/.test(cfg.titleBarColor) ? cfg.titleBarColor : '#FFFFFF'}" style="width:44px;height:38px;border:none;background:none;cursor:pointer;">
            </div>
          </div>
          <div class="hw-field">
            <label for="cvRotation">Screen Rotation Method</label>
            <select id="cvRotation" class="hw-select">
              <option value="sensor" ${cfg.screenRotation === 'sensor' ? 'selected' : ''}>Follow System / Sensor</option>
              <option value="portrait" ${cfg.screenRotation === 'portrait' ? 'selected' : ''}>Portrait</option>
              <option value="landscape" ${cfg.screenRotation === 'landscape' ? 'selected' : ''}>Landscape</option>
            </select>
          </div>
          <div class="hw-field" style="margin-bottom:0;">
            <label for="cvHomepage">Homepage</label>
            <input id="cvHomepage" class="hw-input" type="text" value="${window.WAUI.escapeHtml(cfg.homepage)}">
          </div>
        </div>

        <div class="hw-convert-section">
          <div class="hw-convert-label">PHP Environment Options</div>
          <div class="hw-convert-row">
            <span>Carry PHP Environment</span>
            <label class="hw-switch">
              <input id="cvCarryPhp" type="checkbox" ${cfg.carryPhpEnv ? 'checked' : ''}>
              <span class="hw-switch-track"></span>
            </label>
          </div>
          <div class="hw-field" style="margin-bottom:0;margin-top:6px;">
            <label for="cvPhpPort">PHP Server Port</label>
            <input id="cvPhpPort" class="hw-input" type="number" min="1024" max="65535" value="${Number(cfg.phpServerPort) || 45267}">
          </div>
        </div>

        <div class="hw-convert-section">
          <div class="hw-field" style="margin-bottom:0;">
            <label for="cvSplash">Image of Splash Page (optional relative path)</label>
            <input id="cvSplash" class="hw-input" type="text" placeholder="assets/splash.png" value="${window.WAUI.escapeHtml(cfg.splashImage || '')}">
          </div>
        </div>

        <div class="hw-convert-section">
          <div class="hw-convert-label">More Options</div>
          ${SWITCHES.map((sw) => `
            <div class="hw-convert-row">
              <span>${sw.label}</span>
              <label class="hw-switch">
                <input data-sw="${sw.key}" type="checkbox" ${cfg[sw.key] ? 'checked' : ''}>
                <span class="hw-switch-track"></span>
              </label>
            </div>
          `).join('')}
        </div>

        <button type="button" class="hw-convert-fab" id="hwCvSaveBtn" aria-label="Save App Configuration" data-testid="save_app_config_button">
          ${window.WAIcons.svg('check', 26, 2.5)}
        </button>
      </div>
    `;

    container.querySelector('#hwCvBack')?.addEventListener('click', () => window.WANav.back());
    const hexInput = container.querySelector('#cvBarColor');
    const colorPicker = container.querySelector('#cvBarPicker');
    colorPicker?.addEventListener('input', () => {
      if (hexInput) hexInput.value = colorPicker.value.toUpperCase();
    });
    hexInput?.addEventListener('input', () => {
      if (/^#[0-9a-fA-F]{6}$/.test(hexInput.value) && colorPicker) colorPicker.value = hexInput.value;
    });

    container.querySelector('#hwCvSaveBtn')?.addEventListener('click', async () => {
      const next = {
        appName: (container.querySelector('#cvAppName')?.value || '').trim() || projectName,
        packageName: (container.querySelector('#cvPkgName')?.value || '').trim() || `com.hopweb.${slug}`,
        versionName: (container.querySelector('#cvVerName')?.value || '').trim() || '1.0.0',
        versionCode: Math.max(1, parseInt(container.querySelector('#cvVerCode')?.value || '1', 10) || 1),
        titleBarColor: (hexInput?.value || '#FFFFFF').trim(),
        screenRotation: container.querySelector('#cvRotation')?.value || 'sensor',
        homepage: (container.querySelector('#cvHomepage')?.value || 'index.html').trim(),
        carryPhpEnv: !!container.querySelector('#cvCarryPhp')?.checked,
        phpServerPort: Math.min(65535, Math.max(1024, parseInt(container.querySelector('#cvPhpPort')?.value || '45267', 10) || 45267)),
        splashImage: (container.querySelector('#cvSplash')?.value || '').trim()
      };
      SWITCHES.forEach((sw) => {
        next[sw.key] = !!container.querySelector(`[data-sw="${sw.key}"]`)?.checked;
      });
      const res = await window.WAStorage.call('saveAppConfig', { projectName, config: next });
      if (!res.ok) {
        window.WAUI.toast(res.error || 'Could not save app-config.json.');
        return;
      }
      window.WAUI.openModal({
        title: 'Configuration Saved',
        bodyHtml: `<p style="color:var(--text-sub);line-height:1.5;">Saved <code>app-config.json</code> inside <strong>${window.WAUI.escapeHtml(projectName)}</strong>. You can export the project ZIP now to build an APK using external Android tools.</p>`,
        footerHtml: `
          <button type="button" class="hw-dlg-btn" data-action="close">OK</button>
          <button type="button" class="hw-dlg-btn" data-action="zip">EXPORT ZIP</button>
        `,
        onMount(el, h) {
          el.querySelector('[data-action="close"]')?.addEventListener('click', () => h.close());
          el.querySelector('[data-action="zip"]')?.addEventListener('click', () => {
            h.close();
            window.WAStorage.call('exportProjectZip', { projectName, includeMetadata: true });
          });
        }
      });
    });
  }

  window.WANav.register('appconvert', renderAppConvert);
})();
