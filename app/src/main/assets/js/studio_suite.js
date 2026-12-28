(function () {
  const { svg } = window.WAIcons;
  const { escapeHtml, toast, openModal } = window.WAUI;
  const { call, haptic } = window.WAStorage;

  const BUNDLED_IMAGES = [
    { file: 'img/pack/bg_aurora.jpg', name: 'Aurora Cyan', tag: 'Hero', desc: 'Dark obsidian aurora wave for hero headers.' },
    { file: 'img/pack/bg_cybergrid.jpg', name: 'Cyber Grid 3D', tag: 'SaaS', desc: 'Perspective wireframe grid fading to space.' },
    { file: 'img/pack/bg_sunset.jpg', name: 'Glass Silk', tag: 'Landing', desc: 'Vibrant violet/coral 3D glass ribbon waves.' },
    { file: 'img/pack/bg_mesh.jpg', name: 'Nebula Mesh', tag: 'Backdrop', desc: 'Smooth blurred dark mode aurora mesh.' },
    { file: 'img/pack/bg_emerald.jpg', name: 'Emerald Glass', tag: 'Fintech', desc: 'Frosted emerald spheres on dark studio backdrop.' },
    { file: 'img/pack/bg_minimal.jpg', name: 'Minimal Ceramic', tag: 'Light', desc: 'Clean matte wave sculpture for light themes.' },
    { file: 'img/pack/desk_studio.jpg', name: 'Studio Desk', tag: 'Workspace', desc: 'Dark developer workstation hero photograph.' },
    { file: 'img/hero_banner.jpg', name: 'IDE Banner', tag: 'Banner', desc: 'WA Builder Studio flagship dark visual.' },
    { file: 'img/apk_banner.jpg', name: 'APK Compiler', tag: 'Banner', desc: 'Mobile app compiler banner artwork.' },
    { file: 'img/templates_banner.jpg', name: 'Kits Collage', tag: 'Banner', desc: 'Template showcase visual banner.' }
  ];

  const BUNDLED_FONTS = [
    { id: 'jetbrains', label: 'JetBrains Mono', family: 'JetBrainsMono', file: 'fonts/jetbrains_mono.ttf', kind: 'Coding', sample: 'const build = (app) => app.sign("v1+v2");' },
    { id: 'firacode', label: 'Fira Code', family: 'FiraCode', file: 'fonts/fira_code.ttf', kind: 'Coding', sample: 'if (score >= 100 && ready !== false) { }' },
    { id: 'sourcecode', label: 'Source Code Pro', family: 'SourceCodePro', file: 'fonts/source_code_pro.ttf', kind: 'Coding', sample: 'SELECT id, name FROM projects ORDER BY updated;' },
    { id: 'inter', label: 'Inter', family: 'InterUI', file: 'fonts/inter.ttf', kind: 'UI Sans', sample: 'Modern interface typography crafted for screens.' },
    { id: 'spacegrotesk', label: 'Space Grotesk', family: 'SpaceGrotesk', file: 'fonts/space_grotesk.ttf', kind: 'Display', sample: 'Ship Fast. Build Beautifully.' },
    { id: 'plusjakarta', label: 'Plus Jakarta Sans', family: 'PlusJakarta', file: 'fonts/plus_jakarta_sans.ttf', kind: 'Heading', sample: 'Premium SaaS & Mobile Product Design' },
    { id: 'playfair', label: 'Playfair Display', family: 'PlayfairDisplay', file: 'fonts/playfair_display.ttf', kind: 'Editorial', sample: 'Timeless Editorial Elegance' },
    { id: 'hindsiliguri', label: 'Hind Siliguri', family: 'HindSiliguri', file: 'fonts/hind_siliguri.ttf', kind: 'বাংলা', sample: 'বাংলা ও ইংরেজি প্রফেশনাল ওয়েব টাইপোগ্রাফি' }
  ];

  function copy(text, okMsg = 'Copied!') {
    if (!text) { toast('Nothing to copy.'); return; }
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(() => toast(okMsg)).catch(() => toast('Clipboard unavailable.'));
    } else {
      toast('Clipboard unavailable.');
    }
  }

  function activeProjectName() {
    return window.WAPreview?.getActiveProject?.() || window.WAApp.getState().projects?.[0]?.name || '';
  }

  /* =========================================================
     1. OFFLINE ASSET LIBRARY (Route: 'assetlib')
     ========================================================= */
  function renderAssetLibrary(container) {
    let tab = 'images';
    const proj = activeProjectName();

    const paint = () => {
      container.innerHTML = `
        <header class="top-bar">
          <button type="button" class="icon-btn" id="alBackBtn" aria-label="Back">${svg('chevronLeft', 22)}</button>
          <div class="top-bar-title" style="flex:1;">Offline Asset Library</div>
          <span class="badge primary">${BUNDLED_IMAGES.length + BUNDLED_FONTS.length}</span>
        </header>

        <div class="info-box" style="margin-bottom:12px;">
          <span class="info-box-icon">${svg('image', 18)}</span>
          <span>100% bundled offline artwork &amp; Google Fonts. Tap <strong>Insert</strong> to copy straight into <strong>${escapeHtml(proj || 'your active project')}</strong>.</span>
        </div>

        <div class="chip-group" style="margin-bottom:14px;">
          <button type="button" class="chip ${tab === 'images' ? 'active' : ''}" data-al-tab="images">Images (${BUNDLED_IMAGES.length})</button>
          <button type="button" class="chip ${tab === 'fonts' ? 'active' : ''}" data-al-tab="fonts">Fonts (${BUNDLED_FONTS.length})</button>
        </div>

        ${tab === 'images' ? `
          <div class="asset-grid">
            ${BUNDLED_IMAGES.map((img, i) => `
              <div class="asset-card">
                <div class="asset-thumb" data-al-view="${i}">
                  <img src="${img.file}" alt="${escapeHtml(img.name)}" loading="lazy">
                  <span class="tpl-g-tag">${escapeHtml(img.tag)}</span>
                </div>
                <div class="asset-body">
                  <div class="asset-name">${escapeHtml(img.name)}</div>
                  <div class="asset-desc">${escapeHtml(img.desc)}</div>
                  <div class="asset-actions">
                    <button type="button" class="btn btn-primary btn-sm" style="flex:1;min-height:32px;font-size:11px;" data-al-ins-img="${i}">Insert</button>
                    <button type="button" class="btn btn-secondary btn-sm" style="min-height:32px;padding:0 9px;" data-al-tag-img="${i}" aria-label="Copy HTML tag">${svg('code', 13)}</button>
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        ` : `
          <div class="settings-card-list">
            ${BUNDLED_FONTS.map((f, i) => `
              <div class="font-pack-card">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
                  <div>
                    <strong style="font-size:14px;">${escapeHtml(f.label)}</strong>
                    <span class="ed-lang-pill" style="margin-left:6px;">${escapeHtml(f.kind)}</span>
                  </div>
                  <button type="button" class="btn btn-primary btn-sm" style="min-height:32px;font-size:11px;" data-al-ins-font="${i}">Copy .TTF</button>
                </div>
                <div class="font-sample-line" style="font-family:'${f.family}', sans-serif;">${escapeHtml(f.sample)}</div>
                <button type="button" class="btn btn-secondary btn-sm" style="margin-top:8px;min-height:30px;font-size:11px;" data-al-css-font="${i}">${svg('copy', 12)}<span>Copy @font-face CSS</span></button>
              </div>
            `).join('')}
          </div>
        `}
      `;

      container.querySelector('#alBackBtn')?.addEventListener('click', () => window.WANav.back());
      container.querySelectorAll('[data-al-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.getAttribute('data-al-tab'); paint(); }));

      container.querySelectorAll('[data-al-view]').forEach((el) => {
        el.addEventListener('click', () => {
          const item = BUNDLED_IMAGES[Number(el.getAttribute('data-al-view'))];
          if (!item) return;
          openModal({
            title: item.name,
            bodyHtml: `<div class="img-preview-box"><img src="${item.file}" alt="${escapeHtml(item.name)}"></div><p style="font-size:12.5px;color:var(--text-sub);margin-top:10px;">${escapeHtml(item.desc)}</p>`,
            footerHtml: `<button type="button" class="hw-dlg-btn" data-action="close">CLOSE</button>`,
            onMount(m, h) { m.querySelector('[data-action="close"]')?.addEventListener('click', () => h.close()); }
          });
        });
      });

      container.querySelectorAll('[data-al-ins-img]').forEach((b) => {
        b.addEventListener('click', async () => {
          if (!proj) { toast('Create a project first.'); return; }
          const item = BUNDLED_IMAGES[Number(b.getAttribute('data-al-ins-img'))];
          const res = await call('copyBundledAssetToProject', { projectName: proj, assetPath: item.file, targetFolder: 'assets' });
          if (res.ok) { haptic('success'); toast(`Saved ${res.path} in "${proj}"`); }
          else toast(res.error || 'Could not copy asset.');
        });
      });

      container.querySelectorAll('[data-al-tag-img]').forEach((b) => {
        b.addEventListener('click', () => {
          const item = BUNDLED_IMAGES[Number(b.getAttribute('data-al-tag-img'))];
          const fname = item.file.split('/').pop();
          copy(`<img src="assets/${fname}" alt="${item.name}" loading="lazy">`, 'Copied <img> tag!');
        });
      });

      container.querySelectorAll('[data-al-ins-font]').forEach((b) => {
        b.addEventListener('click', async () => {
          if (!proj) { toast('Create a project first.'); return; }
          const f = BUNDLED_FONTS[Number(b.getAttribute('data-al-ins-font'))];
          const res = await call('copyBundledAssetToProject', { projectName: proj, assetPath: f.file, targetFolder: 'fonts' });
          if (res.ok) { haptic('success'); toast(`Saved ${res.path} in "${proj}"`); }
          else toast(res.error || 'Could not copy font.');
        });
      });

      container.querySelectorAll('[data-al-css-font]').forEach((b) => {
        b.addEventListener('click', () => {
          const f = BUNDLED_FONTS[Number(b.getAttribute('data-al-css-font'))];
          const fname = f.file.split('/').pop();
          copy(`@font-face {\n  font-family: '${f.label}';\n  src: url('fonts/${fname}') format('truetype');\n  font-display: swap;\n}\nbody { font-family: '${f.label}', sans-serif; }`, 'Copied @font-face CSS!');
        });
      });
    };

    paint();
  }

  /* =========================================================
     2. GRADIENT STUDIO PRO
     ========================================================= */
  function openGradientLab() {
    const presets = [
      { name: 'Obsidian', c1: '#00D1FF', c2: '#2563EB', c3: '#6366F1', a: 135 },
      { name: 'Aurora', c1: '#10B981', c2: '#06B6D4', c3: '#3B82F6', a: 120 },
      { name: 'Sunset', c1: '#F43F5E', c2: '#FB923C', c3: '#FACC15', a: 135 },
      { name: 'Cyber', c1: '#EC4899', c2: '#8B5CF6', c3: '#06B6D4', a: 145 },
      { name: 'Royal', c1: '#312E81', c2: '#4F46E5', c3: '#0EA5E9', a: 135 },
      { name: 'Emerald', c1: '#064E3B', c2: '#059669', c3: '#34D399', a: 135 }
    ];
    openModal({
      title: 'CSS Gradient Studio',
      variant: 'sheet',
      bodyHtml: `
        <div id="grStage" class="lab-stage" style="height:126px;"></div>
        <div class="chip-group" style="margin:10px 0;">
          ${presets.map((p, i) => `<button type="button" class="chip" data-gr-pre="${i}" style="min-height:28px;font-size:11px;">${p.name}</button>`).join('')}
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:10px;">
          <label style="font-size:11px;">Stop 1<input id="grC1" type="color" class="color-native-input" style="width:100%;height:38px;" value="#00D1FF"></label>
          <label style="font-size:11px;">Stop 2<input id="grC2" type="color" class="color-native-input" style="width:100%;height:38px;" value="#2563EB"></label>
          <label style="font-size:11px;">Stop 3<input id="grC3" type="color" class="color-native-input" style="width:100%;height:38px;" value="#6366F1"></label>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">
          <select id="grType" class="text-input" style="font-size:12px;">
            <option value="linear">Linear</option>
            <option value="radial">Radial</option>
            <option value="conic">Conic</option>
          </select>
          <label style="font-size:11px;">Angle <span id="grAngVal">135°</span><input id="grAng" class="pro-range" type="range" min="0" max="360" value="135"></label>
        </div>
        <pre id="grOut" class="code-preview" style="font-size:11px;margin-bottom:10px;"></pre>
        <button type="button" class="btn btn-primary btn-sm" id="grCopy" style="width:100%;">${svg('copy', 15)}<span>Copy Gradient CSS</span></button>
      `,
      onMount(el) {
        const stage = el.querySelector('#grStage');
        const out = el.querySelector('#grOut');
        const upd = () => {
          const t = el.querySelector('#grType').value;
          const a = el.querySelector('#grAng').value;
          const c1 = el.querySelector('#grC1').value;
          const c2 = el.querySelector('#grC2').value;
          const c3 = el.querySelector('#grC3').value;
          el.querySelector('#grAngVal').textContent = `${a}°`;
          let css = '';
          if (t === 'linear') css = `linear-gradient(${a}deg, ${c1}, ${c2}, ${c3})`;
          else if (t === 'radial') css = `radial-gradient(circle at center, ${c1}, ${c2}, ${c3})`;
          else css = `conic-gradient(from ${a}deg, ${c1}, ${c2}, ${c3}, ${c1})`;
          stage.style.background = css;
          out.textContent = `background: ${css};`;
        };
        el.querySelectorAll('[data-gr-pre]').forEach((b) => {
          b.addEventListener('click', () => {
            const p = presets[Number(b.getAttribute('data-gr-pre'))];
            el.querySelector('#grC1').value = p.c1;
            el.querySelector('#grC2').value = p.c2;
            el.querySelector('#grC3').value = p.c3;
            el.querySelector('#grAng').value = p.a;
            upd();
          });
        });
        ['#grC1', '#grC2', '#grC3', '#grType', '#grAng'].forEach((id) => el.querySelector(id)?.addEventListener('input', upd));
        el.querySelector('#grCopy')?.addEventListener('click', () => copy(out.textContent, 'Gradient CSS copied!'));
        upd();
      }
    });
  }

  /* =========================================================
     3. CSS GRID BUILDER
     ========================================================= */
  function openGridLab() {
    openModal({
      title: 'CSS Grid Layout Builder',
      variant: 'sheet',
      bodyHtml: `
        <div id="gdStage" class="lab-stage" style="display:grid;min-height:132px;padding:12px;"></div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin:10px 0;font-size:11px;">
          <label>Cols <span id="gdCVal">3</span><input id="gdCols" class="pro-range" type="range" min="1" max="5" value="3"></label>
          <label>Rows <span id="gdRVal">2</span><input id="gdRows" class="pro-range" type="range" min="1" max="4" value="2"></label>
          <label>Gap <span id="gdGVal">10px</span><input id="gdGap" class="pro-range" type="range" min="0" max="24" value="10"></label>
        </div>
        <pre id="gdOut" class="code-preview" style="font-size:11px;margin-bottom:10px;"></pre>
        <button type="button" class="btn btn-primary btn-sm" id="gdCopy" style="width:100%;">${svg('copy', 15)}<span>Copy Grid CSS</span></button>
      `,
      onMount(el) {
        const stage = el.querySelector('#gdStage');
        const out = el.querySelector('#gdOut');
        const upd = () => {
          const cols = Number(el.querySelector('#gdCols').value);
          const rows = Number(el.querySelector('#gdRows').value);
          const gap = Number(el.querySelector('#gdGap').value);
          el.querySelector('#gdCVal').textContent = cols;
          el.querySelector('#gdRVal').textContent = rows;
          el.querySelector('#gdGVal').textContent = `${gap}px`;
          stage.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
          stage.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
          stage.style.gap = `${gap}px`;
          stage.innerHTML = Array.from({ length: cols * rows }, (_, i) => `<div class="grid-demo-cell">${i + 1}</div>`).join('');
          out.textContent = `.grid {\n  display: grid;\n  grid-template-columns: repeat(${cols}, 1fr);\n  grid-template-rows: repeat(${rows}, auto);\n  gap: ${gap}px;\n}`;
        };
        ['#gdCols', '#gdRows', '#gdGap'].forEach((id) => el.querySelector(id)?.addEventListener('input', upd));
        el.querySelector('#gdCopy')?.addEventListener('click', () => copy(out.textContent, 'Grid CSS copied!'));
        upd();
      }
    });
  }

  /* =========================================================
     4. CSS ANIMATION & KEYFRAMES STUDIO
     ========================================================= */
  const ANIMS = {
    float: `@keyframes waFloat {\n  0%, 100% { transform: translateY(0); }\n  50% { transform: translateY(-12px); }\n}`,
    pulse: `@keyframes waPulse {\n  0%, 100% { transform: scale(1); opacity: 1; }\n  50% { transform: scale(1.1); opacity: 0.78; }\n}`,
    bounce: `@keyframes waBounce {\n  0%, 100% { transform: translateY(0); }\n  40% { transform: translateY(-18px); }\n  70% { transform: translateY(-6px); }\n}`,
    spin: `@keyframes waSpin {\n  from { transform: rotate(0deg); }\n  to { transform: rotate(360deg); }\n}`,
    shake: `@keyframes waShake {\n  0%, 100% { transform: translateX(0); }\n  25% { transform: translateX(-8px); }\n  75% { transform: translateX(8px); }\n}`,
    glow: `@keyframes waGlow {\n  0%, 100% { box-shadow: 0 0 8px rgba(0,209,255,0.4); }\n  50% { box-shadow: 0 0 28px rgba(0,209,255,0.95); }\n}`
  };

  function openAnimationLab() {
    openModal({
      title: 'CSS Animation Studio',
      variant: 'sheet',
      bodyHtml: `
        <div class="shadow-stage"><div id="anBox" class="shadow-box anim-float">Animate</div></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">
          <select id="anName" class="text-input" style="font-size:12px;">
            <option value="float">Float</option>
            <option value="pulse">Pulse</option>
            <option value="bounce">Bounce</option>
            <option value="spin">Spin</option>
            <option value="shake">Shake</option>
            <option value="glow">Glow</option>
          </select>
          <select id="anEase" class="text-input" style="font-size:12px;">
            <option value="ease-in-out">ease-in-out</option>
            <option value="linear">linear</option>
            <option value="cubic-bezier(0.34,1.56,0.64,1)">spring</option>
            <option value="ease-out">ease-out</option>
          </select>
        </div>
        <label style="font-size:11px;display:block;margin-bottom:10px;">Duration <span id="anDurVal">1.6s</span><input id="anDur" class="pro-range" type="range" min="4" max="40" value="16"></label>
        <pre id="anOut" class="code-preview" style="font-size:10.5px;margin-bottom:10px;"></pre>
        <button type="button" class="btn btn-primary btn-sm" id="anCopy" style="width:100%;">${svg('copy', 15)}<span>Copy @keyframes CSS</span></button>
      `,
      onMount(el) {
        const box = el.querySelector('#anBox');
        const out = el.querySelector('#anOut');
        const upd = () => {
          const name = el.querySelector('#anName').value;
          const ease = el.querySelector('#anEase').value;
          const dur = (Number(el.querySelector('#anDur').value) / 10).toFixed(1);
          el.querySelector('#anDurVal').textContent = `${dur}s`;
          const kName = `wa${name.charAt(0).toUpperCase()}${name.slice(1)}`;
          box.className = `shadow-box anim-${name}`;
          box.style.animationDuration = `${dur}s`;
          box.style.animationTimingFunction = ease;
          out.textContent = `${ANIMS[name]}\n\n.animated {\n  animation: ${kName} ${dur}s ${ease} infinite;\n}`;
        };
        ['#anName', '#anEase', '#anDur'].forEach((id) => el.querySelector(id)?.addEventListener('input', upd));
        el.querySelector('#anCopy')?.addEventListener('click', () => copy(out.textContent, 'Animation CSS copied!'));
        upd();
      }
    });
  }

  /* =========================================================
     5. TYPOGRAPHY & FONT PAIRING LAB
     ========================================================= */
  function openTypographyLab() {
    openModal({
      title: 'Typography & Font Lab',
      variant: 'sheet',
      bodyHtml: `
        <div class="field">
          <label class="field-label">Bundled Offline Font</label>
          <select id="tyFont" class="text-input">
            ${BUNDLED_FONTS.map((f, i) => `<option value="${i}">${escapeHtml(f.label)} (${escapeHtml(f.kind)})</option>`).join('')}
          </select>
        </div>
        <div id="tyPreview" class="pro-tool-card" style="padding:16px;text-align:center;min-height:92px;display:flex;align-items:center;justify-content:center;word-break:break-word;">
          WA Builder Studio — Build Without Limits
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;font-size:11px;">
          <label>Size <span id="tySzVal">20px</span><input id="tySz" class="pro-range" type="range" min="12" max="36" value="20"></label>
          <label>Line Height <span id="tyLhVal">1.4</span><input id="tyLh" class="pro-range" type="range" min="10" max="22" value="14"></label>
        </div>
        <input id="tyText" class="text-input" value="WA Builder Studio — Build Without Limits" style="margin-bottom:10px;font-size:13px;">
        <button type="button" class="btn btn-primary btn-sm" id="tyCopy" style="width:100%;">${svg('copy', 15)}<span>Copy CSS Rule</span></button>
      `,
      onMount(el) {
        const pv = el.querySelector('#tyPreview');
        const upd = () => {
          const f = BUNDLED_FONTS[Number(el.querySelector('#tyFont').value)] || BUNDLED_FONTS[0];
          const sz = Number(el.querySelector('#tySz').value);
          const lh = (Number(el.querySelector('#tyLh').value) / 10).toFixed(1);
          el.querySelector('#tySzVal').textContent = `${sz}px`;
          el.querySelector('#tyLhVal').textContent = lh;
          pv.style.fontFamily = `'${f.family}', sans-serif`;
          pv.style.fontSize = `${sz}px`;
          pv.style.lineHeight = lh;
          pv.textContent = el.querySelector('#tyText').value || f.sample;
        };
        el.querySelector('#tyFont')?.addEventListener('change', () => {
          const f = BUNDLED_FONTS[Number(el.querySelector('#tyFont').value)];
          if (f && f.id === 'hindsiliguri') el.querySelector('#tyText').value = f.sample;
          upd();
        });
        ['#tySz', '#tyLh', '#tyText'].forEach((id) => el.querySelector(id)?.addEventListener('input', upd));
        el.querySelector('#tyCopy')?.addEventListener('click', () => {
          const f = BUNDLED_FONTS[Number(el.querySelector('#tyFont').value)] || BUNDLED_FONTS[0];
          const sz = el.querySelector('#tySz').value;
          const lh = (Number(el.querySelector('#tyLh').value) / 10).toFixed(1);
          copy(`font-family: '${f.label}', sans-serif;\nfont-size: ${sz}px;\nline-height: ${lh};`);
        });
        upd();
      }
    });
  }

  /* =========================================================
     6. WCAG CONTRAST & HARMONIC PALETTE GENERATOR
     ========================================================= */
  function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    const n = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function relLum(hex) {
    const [r, g, b] = hexToRgb(hex).map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  function shiftHue(hex, deg) {
    const [r0, g0, b0] = hexToRgb(hex).map((v) => v / 255);
    const max = Math.max(r0, g0, b0), min = Math.min(r0, g0, b0), d = max - min;
    let h = 0, s = 0, l = (max + min) / 2;
    if (d !== 0) {
      s = d / (1 - Math.abs(2 * l - 1));
      h = max === r0 ? ((g0 - b0) / d + (g0 < b0 ? 6 : 0)) : max === g0 ? ((b0 - r0) / d + 2) : ((r0 - g0) / d + 4);
      h *= 60;
    }
    h = (h + deg + 360) % 360;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs((h / 60) % 2 - 1));
    const m = l - c / 2;
    const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    const toH = (v) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
    return `#${toH(r)}${toH(g)}${toH(b)}`.toUpperCase();
  }

  function openContrastLab() {
    openModal({
      title: 'WCAG Contrast & Palette',
      variant: 'sheet',
      bodyHtml: `
        <div id="wcPreview" style="border-radius:16px;padding:18px;text-align:center;font-weight:800;font-size:18px;margin-bottom:10px;border:1px solid var(--border);">
          Readable UI Sample Aa
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
          <label style="font-size:11px;">Text Color<input id="wcFg" type="color" class="color-native-input" style="width:100%;height:38px;" value="#F8FAFC"></label>
          <label style="font-size:11px;">Background<input id="wcBg" type="color" class="color-native-input" style="width:100%;height:38px;" value="#050A14"></label>
        </div>
        <div id="wcScore" class="pro-tool-card" style="padding:12px;text-align:center;margin-bottom:10px;"></div>
        <div style="font-size:11.5px;font-weight:700;color:var(--text-muted);margin-bottom:6px;">Harmonic Palette (from Text)</div>
        <div id="wcPal" style="display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin-bottom:10px;"></div>
        <button type="button" class="btn btn-primary btn-sm" id="wcCopy" style="width:100%;">${svg('copy', 15)}<span>Copy :root Palette CSS</span></button>
      `,
      onMount(el) {
        let palCss = '';
        const upd = () => {
          const fg = el.querySelector('#wcFg').value.toUpperCase();
          const bg = el.querySelector('#wcBg').value.toUpperCase();
          const pv = el.querySelector('#wcPreview');
          pv.style.color = fg;
          pv.style.background = bg;
          const l1 = relLum(fg), l2 = relLum(bg);
          const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
          const aa = ratio >= 4.5, aaa = ratio >= 7.0, aaL = ratio >= 3.0;
          el.querySelector('#wcScore').innerHTML = `
            <div style="font-size:24px;font-weight:900;font-variant-numeric:tabular-nums;">${ratio.toFixed(2)} : 1</div>
            <div style="display:flex;gap:6px;justify-content:center;margin-top:6px;">
              <span class="badge ${aaL ? 'success' : 'danger'}">AA Large ${aaL ? 'PASS' : 'FAIL'}</span>
              <span class="badge ${aa ? 'success' : 'danger'}">AA ${aa ? 'PASS' : 'FAIL'}</span>
              <span class="badge ${aaa ? 'success' : 'danger'}">AAA ${aaa ? 'PASS' : 'FAIL'}</span>
            </div>
          `;
          const base = fg === '#F8FAFC' || fg === '#FFFFFF' ? '#00D1FF' : fg;
          const swatches = [base, shiftHue(base, 30), shiftHue(base, 180), shiftHue(base, 120), shiftHue(base, 240)];
          el.querySelector('#wcPal').innerHTML = swatches.map((s) => `<div style="height:44px;border-radius:10px;background:${s};display:flex;align-items:flex-end;justify-content:center;font-size:9px;font-weight:800;padding-bottom:3px;color:#021324;">${s}</div>`).join('');
          palCss = `:root {\n  --fg: ${fg};\n  --bg: ${bg};\n  --brand-1: ${swatches[0]};\n  --brand-2: ${swatches[1]};\n  --accent: ${swatches[2]};\n}`;
        };
        el.querySelector('#wcFg')?.addEventListener('input', upd);
        el.querySelector('#wcBg')?.addEventListener('input', upd);
        el.querySelector('#wcCopy')?.addEventListener('click', () => copy(palCss, 'Palette CSS copied!'));
        upd();
      }
    });
  }

  /* =========================================================
     7. SVG WAVE & DIVIDER STUDIO
     ========================================================= */
  function openSvgStudio() {
    openModal({
      title: 'SVG Wave Divider Studio',
      variant: 'sheet',
      bodyHtml: `
        <div id="svStage" class="lab-stage" style="padding:0;overflow:hidden;background:#070d1b;height:120px;display:flex;align-items:flex-end;"></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:10px 0;">
          <label style="font-size:11px;">Wave Color<input id="svCol" type="color" class="color-native-input" style="width:100%;height:38px;" value="#00D1FF"></label>
          <label style="font-size:11px;">Height <span id="svHVal">65</span><input id="svH" class="pro-range" type="range" min="20" max="110" value="65"></label>
        </div>
        <div style="display:flex;gap:8px;margin-bottom:10px;">
          <button type="button" class="btn btn-secondary btn-sm" id="svFlipBtn" style="flex:1;">Flip Vertical</button>
          <button type="button" class="btn btn-secondary btn-sm" id="svCopyBtn" style="flex:1;">${svg('copy', 14)}<span>Copy SVG</span></button>
          <button type="button" class="btn btn-primary btn-sm" id="svSaveBtn" style="flex:1;">Save .SVG</button>
        </div>
      `,
      onMount(el) {
        let flipped = false;
        let lastSvg = '';
        const upd = () => {
          const col = el.querySelector('#svCol').value;
          const h = Number(el.querySelector('#svH').value);
          el.querySelector('#svHVal').textContent = h;
          const y1 = 120 - h;
          const y2 = Math.max(10, y1 + 30);
          lastSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 120" preserveAspectRatio="none"${flipped ? ' style="transform:scaleY(-1)"' : ''}>
  <path fill="${col}" fill-opacity="0.35" d="M0,${y2} C360,${y1 - 15} 720,${y2 + 35} 1440,${y1} L1440,120 L0,120 Z"/>
  <path fill="${col}" d="M0,${y1 + 20} C480,${y2 + 35} 960,${y1 - 10} 1440,${y2 + 12} L1440,120 L0,120 Z"/>
</svg>`;
          el.querySelector('#svStage').innerHTML = lastSvg.replace('<svg ', '<svg style="width:100%;height:100%;display:block;" ');
        };
        el.querySelector('#svFlipBtn')?.addEventListener('click', () => { flipped = !flipped; upd(); });
        el.querySelector('#svCol')?.addEventListener('input', upd);
        el.querySelector('#svH')?.addEventListener('input', upd);
        el.querySelector('#svCopyBtn')?.addEventListener('click', () => copy(lastSvg, 'SVG copied!'));
        el.querySelector('#svSaveBtn')?.addEventListener('click', async () => {
          const proj = activeProjectName();
          if (!proj) { toast('Create a project first.'); return; }
          const r = await call('createFile', { projectName: proj, parentPath: '', fileName: 'wave-divider.svg', content: lastSvg, overwrite: true });
          toast(r.ok ? `Saved wave-divider.svg in "${proj}"` : (r.error || 'Save failed.'));
        });
        upd();
      }
    });
  }

  /* =========================================================
     8. MARKDOWN LIVE EDITOR & HTML EXPORTER
     ========================================================= */
  function parseMd(src) {
    let html = escapeHtml(src || '');
    html = html.replace(/```([\s\S]*?)```/g, '<pre class="md-pre"><code>$1</code></pre>');
    html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');
    html = html.replace(/^## (.+)$/gm, '<h2>$1</h2>');
    html = html.replace(/^# (.+)$/gm, '<h1>$1</h1>');
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
    html = html.replace(/^&gt; (.+)$/gm, '<blockquote>$1</blockquote>');
    html = html.replace(/^- (.+)$/gm, '<li>$1</li>');
    html = html.replace(/(<li>.*<\/li>\n?)+/g, '<ul>$&</ul>');
    html = html.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    html = html.replace(/\n{2,}/g, '</p><p>');
    return `<div class="md-body"><p>${html}</p></div>`;
  }

  function openMarkdownLab() {
    let mode = 'write';
    let mdText = `# WA Builder Studio\n\nBuild **professional** websites & signed APKs on Android.\n\n## Features\n- CodeMirror 6 Editor\n- Live Responsive Preview\n- Offline **v1+v2** APK Signing\n\n> Created by NIHAD AHMED\n\n\`\`\`js\nconsole.log('Hello Studio!');\n\`\`\``;
    openModal({
      title: 'Markdown Live Studio',
      variant: 'sheet',
      bodyHtml: `
        <div class="chip-group" style="margin-bottom:10px;">
          <button type="button" class="chip active" data-md-m="write">Write</button>
          <button type="button" class="chip" data-md-m="preview">Preview</button>
          <button type="button" class="chip" data-md-m="html">HTML</button>
        </div>
        <div id="mdHost"></div>
        <button type="button" class="btn btn-primary btn-sm" id="mdCopyHtml" style="width:100%;margin-top:10px;">${svg('copy', 15)}<span>Copy Exported HTML</span></button>
      `,
      onMount(el) {
        const host = el.querySelector('#mdHost');
        const paint = () => {
          el.querySelectorAll('[data-md-m]').forEach((b) => b.classList.toggle('active', b.getAttribute('data-md-m') === mode));
          if (mode === 'write') {
            host.innerHTML = `<textarea id="mdTa" class="hw-textarea" style="min-height:190px;font-family:var(--font-mono);font-size:12px;">${escapeHtml(mdText)}</textarea>`;
            host.querySelector('#mdTa')?.addEventListener('input', (e) => { mdText = e.target.value; });
          } else if (mode === 'preview') {
            host.innerHTML = `<div class="pro-tool-card" style="max-height:240px;overflow:auto;">${parseMd(mdText)}</div>`;
          } else {
            host.innerHTML = `<pre class="code-preview" style="max-height:220px;overflow:auto;font-size:11px;">${escapeHtml(parseMd(mdText))}</pre>`;
          }
        };
        el.querySelectorAll('[data-md-m]').forEach((b) => b.addEventListener('click', () => { mode = b.getAttribute('data-md-m'); paint(); }));
        el.querySelector('#mdCopyHtml')?.addEventListener('click', () => copy(parseMd(mdText), 'HTML exported to clipboard!'));
        paint();
      }
    });
  }

  /* =========================================================
     9. JWT DECODER & INSPECTOR
     ========================================================= */
  function b64UrlDecode(str) {
    const pad = str.replace(/-/g, '+').replace(/_/g, '/');
    const fixed = pad + '='.repeat((4 - (pad.length % 4)) % 4);
    const bin = atob(fixed);
    return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  }

  function openJwtModal() {
    openModal({
      title: 'JWT Decoder (Offline)',
      variant: 'sheet',
      bodyHtml: `
        <textarea id="jwtIn" class="hw-textarea" style="min-height:76px;font-family:var(--font-mono);font-size:11.5px;" placeholder="Paste JWT token (header.payload.signature)...">eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6Ik5JSEFEIEFITUVEIiwiYXBwIjoiV0EgQnVpbGRlciBTdHVkaW8iLCJpYXQiOjE3MDAwMDAwMDB9.demo_sig</textarea>
        <div id="jwtOut" style="margin-top:10px;"></div>
      `,
      onMount(el) {
        const inp = el.querySelector('#jwtIn');
        const out = el.querySelector('#jwtOut');
        const decode = () => {
          const parts = inp.value.trim().split('.');
          if (parts.length < 2) {
            out.innerHTML = `<div style="color:var(--danger);font-size:12px;">Enter a valid JWT with at least 2 dot-separated segments.</div>`;
            return;
          }
          try {
            const hdr = JSON.parse(b64UrlDecode(parts[0]));
            const pay = JSON.parse(b64UrlDecode(parts[1]));
            let expNote = '';
            if (pay.exp) {
              const dt = new Date(Number(pay.exp) * 1000);
              const expired = dt.getTime() < Date.now();
              expNote = `<div class="badge ${expired ? 'danger' : 'success'}" style="margin-bottom:8px;">${expired ? 'Expired' : 'Active'} · ${dt.toISOString().slice(0, 19).replace('T', ' ')} UTC</div>`;
            }
            out.innerHTML = `${expNote}
              <div style="font-size:11px;font-weight:700;color:var(--primary);margin-bottom:3px;">HEADER</div>
              <pre class="code-preview" style="font-size:11px;margin-bottom:8px;">${escapeHtml(JSON.stringify(hdr, null, 2))}</pre>
              <div style="font-size:11px;font-weight:700;color:var(--success);margin-bottom:3px;">PAYLOAD</div>
              <pre class="code-preview" style="font-size:11px;">${escapeHtml(JSON.stringify(pay, null, 2))}</pre>`;
          } catch (_e) {
            out.innerHTML = `<div style="color:var(--danger);font-size:12px;">Could not decode Base64URL JSON.</div>`;
          }
        };
        inp?.addEventListener('input', decode);
        decode();
      }
    });
  }

  /* =========================================================
     10. HASH & UUID / SECURE TOKEN GENERATOR (Web Crypto)
     ========================================================= */
  function openCryptoModal() {
    openModal({
      title: 'Hash, UUID & Token Lab',
      variant: 'sheet',
      bodyHtml: `
        <textarea id="crIn" class="hw-textarea" style="min-height:68px;" placeholder="Text to hash...">WA Builder Studio</textarea>
        <div id="crHashes" style="margin:10px 0;"></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
          <button type="button" class="btn btn-primary btn-sm" id="crUuidBtn">New UUID v4</button>
          <button type="button" class="btn btn-secondary btn-sm" id="crTokBtn">32-Char Secret</button>
        </div>
        <div id="crGen" class="code-preview" style="font-size:11.5px;min-height:36px;word-break:break-all;"></div>
      `,
      onMount(el) {
        const hashBox = el.querySelector('#crHashes');
        const genBox = el.querySelector('#crGen');
        const computeHashes = async () => {
          const text = el.querySelector('#crIn').value;
          if (!crypto?.subtle) {
            hashBox.innerHTML = `<div style="font-size:12px;color:var(--warning);">Web Crypto API unavailable in this context.</div>`;
            return;
          }
          const data = new TextEncoder().encode(text);
          const algos = ['SHA-1', 'SHA-256', 'SHA-512'];
          const rows = [];
          for (const alg of algos) {
            const buf = await crypto.subtle.digest(alg, data);
            const hex = Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
            rows.push(`<div class="doc-card" style="padding:8px 10px;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <span class="ed-lang-pill">${alg}</span>
                <button type="button" class="hw-dlg-btn" style="min-height:24px;font-size:10px;" data-cp-h="${hex}">COPY</button>
              </div>
              <div style="font-family:var(--font-mono);font-size:10.5px;word-break:break-all;margin-top:4px;color:var(--text-sub);">${hex}</div>
            </div>`);
          }
          hashBox.innerHTML = rows.join('');
          hashBox.querySelectorAll('[data-cp-h]').forEach((b) => b.addEventListener('click', () => copy(b.getAttribute('data-cp-h'))));
        };
        const makeUuid = () => {
          const u = crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
            const r = crypto.getRandomValues(new Uint8Array(1))[0] & 15;
            return (c === 'x' ? r : (r & 3) | 8).toString(16);
          });
          genBox.textContent = u;
          copy(u, 'UUID copied!');
        };
        const makeToken = () => {
          const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
          const bytes = crypto.getRandomValues(new Uint8Array(32));
          const tok = Array.from(bytes, (b) => chars[b % chars.length]).join('');
          genBox.textContent = tok;
          copy(tok, 'Secret token copied!');
        };
        el.querySelector('#crIn')?.addEventListener('input', computeHashes);
        el.querySelector('#crUuidBtn')?.addEventListener('click', makeUuid);
        el.querySelector('#crTokBtn')?.addEventListener('click', makeToken);
        computeHashes();
      }
    });
  }

  /* =========================================================
     11. CODE DIFF COMPARATOR
     ========================================================= */
  function openDiffModal() {
    openModal({
      title: 'Code Diff Comparator',
      variant: 'sheet',
      bodyHtml: `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
          <textarea id="dfA" class="hw-textarea" style="min-height:90px;font-size:11px;font-family:var(--font-mono);">const port = 3000;
const theme = 'light';
console.log('start');</textarea>
          <textarea id="dfB" class="hw-textarea" style="min-height:90px;font-size:11px;font-family:var(--font-mono);">const port = 45267;
const theme = 'dark';
const apk = true;
console.log('start');</textarea>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="dfRunBtn" style="width:100%;margin-bottom:10px;">Compare Lines</button>
        <div id="dfOut" class="code-preview" style="max-height:190px;overflow:auto;font-size:11px;padding:8px;"></div>
      `,
      onMount(el) {
        const out = el.querySelector('#dfOut');
        const run = () => {
          const a = el.querySelector('#dfA').value.split('\n');
          const b = el.querySelector('#dfB').value.split('\n');
          const m = a.length, n = b.length;
          const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
          for (let i = m - 1; i >= 0; i--) {
            for (let j = n - 1; j >= 0; j--) {
              dp[i][j] = a[i] === b[j] ? 1 + dp[i + 1][j + 1] : Math.max(dp[i + 1][j], dp[i][j + 1]);
            }
          }
          let i = 0, j = 0, added = 0, removed = 0;
          const lines = [];
          while (i < m && j < n) {
            if (a[i] === b[j]) { lines.push(`<div class="diff-eq">  ${escapeHtml(a[i])}</div>`); i++; j++; }
            else if (dp[i + 1][j] >= dp[i][j + 1]) { lines.push(`<div class="diff-rm">- ${escapeHtml(a[i])}</div>`); removed++; i++; }
            else { lines.push(`<div class="diff-add">+ ${escapeHtml(b[j])}</div>`); added++; j++; }
          }
          while (i < m) { lines.push(`<div class="diff-rm">- ${escapeHtml(a[i++])}</div>`); removed++; }
          while (j < n) { lines.push(`<div class="diff-add">+ ${escapeHtml(b[j++])}</div>`); added++; }
          out.innerHTML = `<div style="margin-bottom:6px;font-weight:700;"><span style="color:#34d399;">+${added} added</span> · <span style="color:#fb7185;">-${removed} removed</span></div>${lines.join('')}`;
        };
        el.querySelector('#dfRunBtn')?.addEventListener('click', run);
        run();
      }
    });
  }

  /* =========================================================
     12. CSS UNIT CONVERTER
     ========================================================= */
  function openUnitsModal() {
    openModal({
      title: 'CSS Unit Converter',
      variant: 'sheet',
      bodyHtml: `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">
          <div class="field"><label class="field-label">Pixels (px)</label><input id="uPx" class="text-input" type="number" value="16"></div>
          <div class="field"><label class="field-label">Root Size (px)</label><input id="uRoot" class="text-input" type="number" value="16"></div>
          <div class="field"><label class="field-label">Viewport W</label><input id="uVw" class="text-input" type="number" value="390"></div>
          <div class="field"><label class="field-label">Viewport H</label><input id="uVh" class="text-input" type="number" value="844"></div>
        </div>
        <div id="uGrid" class="pro-metrics" style="grid-template-columns:repeat(2,1fr);margin-bottom:0;"></div>
      `,
      onMount(el) {
        const upd = () => {
          const px = parseFloat(el.querySelector('#uPx').value) || 0;
          const root = Math.max(1, parseFloat(el.querySelector('#uRoot').value) || 16);
          const vw = Math.max(1, parseFloat(el.querySelector('#uVw').value) || 390);
          const vh = Math.max(1, parseFloat(el.querySelector('#uVh').value) || 844);
          const vals = [
            ['REM', `${(px / root).toFixed(3)}rem`],
            ['EM', `${(px / root).toFixed(3)}em`],
            ['VW', `${((px / vw) * 100).toFixed(2)}vw`],
            ['VH', `${((px / vh) * 100).toFixed(2)}vh`],
            ['PT', `${(px * 0.75).toFixed(2)}pt`],
            ['PCT', `${((px / root) * 100).toFixed(1)}%`]
          ];
          el.querySelector('#uGrid').innerHTML = vals.map(([lbl, v]) => `
            <button type="button" class="pro-metric" data-copy-u="${v}" style="cursor:pointer;">
              <div class="pro-metric-val cyan" style="font-size:15px;">${v}</div>
              <div class="pro-metric-lbl">${lbl}</div>
            </button>
          `).join('');
          el.querySelectorAll('[data-copy-u]').forEach((b) => b.addEventListener('click', () => copy(b.getAttribute('data-copy-u'))));
        };
        ['#uPx', '#uRoot', '#uVw', '#uVh'].forEach((id) => el.querySelector(id)?.addEventListener('input', upd));
        upd();
      }
    });
  }

  /* =========================================================
     13. INTERACTIVE DEVELOPER QUIZ & LEARNING HUB
     ========================================================= */
  const QUIZ = [
    { cat: 'HTML5', q: 'Which element best wraps primary navigation links?', opts: ['<div id="nav">', '<nav>', '<aside>', '<header-links>'], a: 1, exp: '<nav> provides semantic landmark navigation for accessibility & SEO.' },
    { cat: 'CSS3', q: 'Which property creates smooth spacing between flex or grid items?', opts: ['space-between', 'margin-inner', 'gap', 'padding-grid'], a: 2, exp: 'gap applies consistent row and column gutters inside both Flexbox and Grid.' },
    { cat: 'JS', q: 'Which method converts a JSON string into a JavaScript object?', opts: ['JSON.stringify()', 'JSON.parse()', 'JSON.decode()', 'Object.fromJSON()'], a: 1, exp: 'JSON.parse() parses valid JSON text into a native JS value.' },
    { cat: 'Security', q: 'Why should you avoid innerHTML with untrusted user input?', opts: ['Slows CSS', 'Causes XSS vulnerabilities', 'Breaks Flexbox', 'Deletes LocalStorage'], a: 1, exp: 'Unescaped HTML allows attackers to inject executable scripts (XSS).' },
    { cat: 'Android', q: 'Which signature scheme does Android 7.0+ verify for fast APK integrity checks?', opts: ['v0 ZIP', 'APK Signature Scheme v2', 'MD5-only', 'Base64 tag'], a: 1, exp: 'WA Builder Studio signs APKs with both v1 JAR and v2 RSA-2048 schemes.' },
    { cat: 'CSS3', q: 'What unit scales relative to the root <html> font size?', opts: ['em', 'px', 'rem', 'vh'], a: 2, exp: 'rem (root em) always references the root element font-size.' }
  ];

  function openQuizModal() {
    let idx = 0, score = 0, answered = false;
    openModal({
      title: 'Web Dev Quiz Challenge',
      variant: 'sheet',
      bodyHtml: `<div id="qzHost"></div>`,
      onMount(el) {
        const host = el.querySelector('#qzHost');
        const paint = () => {
          if (idx >= QUIZ.length) {
            host.innerHTML = `<div style="text-align:center;padding:18px 8px;">
              <div style="font-size:38px;font-weight:900;color:var(--primary);">${score} / ${QUIZ.length}</div>
              <div style="font-size:14px;font-weight:700;margin:6px 0 14px;">${score >= 5 ? 'Pro Developer Level!' : 'Keep practicing — you got this!'}</div>
              <button type="button" class="btn btn-primary btn-sm" id="qzRestart">Play Again</button>
            </div>`;
            host.querySelector('#qzRestart')?.addEventListener('click', () => { idx = 0; score = 0; answered = false; paint(); });
            return;
          }
          const item = QUIZ[idx];
          host.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
              <span class="ed-lang-pill">${item.cat}</span>
              <span style="font-size:11.5px;color:var(--text-muted);font-weight:700;">Q${idx + 1}/${QUIZ.length} · Score ${score}</span>
            </div>
            <div style="font-size:14.5px;font-weight:700;margin-bottom:12px;line-height:1.4;">${escapeHtml(item.q)}</div>
            <div style="display:grid;gap:7px;">
              ${item.opts.map((o, i) => `<button type="button" class="btn btn-secondary btn-sm" data-qz-opt="${i}" style="justify-content:flex-start;text-align:left;min-height:42px;">${escapeHtml(o)}</button>`).join('')}
            </div>
            <div id="qzExp" style="margin-top:10px;font-size:12px;color:var(--text-sub);"></div>
          `;
          host.querySelectorAll('[data-qz-opt]').forEach((b) => {
            b.addEventListener('click', () => {
              if (answered) return;
              answered = true;
              const pick = Number(b.getAttribute('data-qz-opt'));
              if (pick === item.a) { score++; b.style.borderColor = 'var(--success)'; b.style.color = 'var(--success)'; haptic('success'); }
              else { b.style.borderColor = 'var(--danger)'; b.style.color = 'var(--danger)'; }
              host.querySelector(`#qzExp`).innerHTML = `${escapeHtml(item.exp)}<div style="margin-top:10px;"><button type="button" class="btn btn-primary btn-sm" id="qzNext" style="width:100%;">${idx + 1 === QUIZ.length ? 'See Score' : 'Next Question'}</button></div>`;
              host.querySelector('#qzNext')?.addEventListener('click', () => { idx++; answered = false; paint(); });
            });
          });
        };
        paint();
      }
    });
  }

  window.WAStudioSuite = {
    BUNDLED_IMAGES,
    BUNDLED_FONTS,
    openGradientLab,
    openGridLab,
    openAnimationLab,
    openTypographyLab,
    openContrastLab,
    openSvgStudio,
    openMarkdownLab,
    openJwtModal,
    openCryptoModal,
    openDiffModal,
    openUnitsModal,
    openQuizModal
  };

  window.WANav.register('assetlib', renderAssetLibrary);
})();
