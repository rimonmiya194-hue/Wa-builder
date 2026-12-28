(function () {
  const { svg } = window.WAIcons;
  const { escapeHtml, toast, openModal } = window.WAUI;
  const { call, haptic } = window.WAStorage;

  const CATALOG = [
    { id: 'portfolio', category: 'website', label: 'Portfolio Pro', tag: 'Offline', icon: 'user', bg: 'linear-gradient(135deg,#0ea5e9,#1d4ed8)', desc: 'Developer portfolio with dark/light toggle, project grid & contact form.' },
    { id: 'dashboard', category: 'app', label: 'Analytics Dashboard', tag: 'Offline', icon: 'chart', bg: 'linear-gradient(135deg,#6366f1,#4338ca)', desc: 'KPI telemetry panel with live Canvas area chart & date range filter.' },
    { id: 'ecommerce', category: 'website', label: 'Store & Cart', tag: 'Offline', icon: 'cart', bg: 'linear-gradient(135deg,#ec4899,#9333ea)', desc: 'Mobile storefront with category filters & slide-out shopping cart.' },
    { id: 'calculator', category: 'app', label: 'Calculator App', tag: 'APK Ready', icon: 'calc', bg: 'linear-gradient(135deg,#06b6d4,#0f766e)', desc: 'Sleek dark calculator built to compile directly into an Android APK.' },
    { id: 'todo', category: 'app', label: 'Task Manager', tag: 'APK Ready', icon: 'checkSquare', bg: 'linear-gradient(135deg,#10b981,#047857)', desc: 'Offline task manager persisted via LocalStorage with status filters.' },
    { id: 'game', category: 'game', label: 'Snake Pro Game', tag: '60fps', icon: 'gamepad', bg: 'linear-gradient(135deg,#f97316,#dc2626)', desc: 'Classic Canvas arcade game with touch D-pad & high-score memory.' },
    { id: 'linkbio', category: 'website', label: 'Link-in-Bio', tag: 'Offline', icon: 'link', bg: 'linear-gradient(135deg,#8b5cf6,#ec4899)', desc: 'Glassmorphic creator hub with avatar, social links & share sheet.' },
    { id: 'base', category: 'starter', label: 'Landing Page', tag: 'Starter', icon: 'globe', bg: 'linear-gradient(135deg,#0284c7,#2563eb)', desc: 'Clean HTML5 + CSS3 + JS starter website ready for live preview.' },
    { id: 'php', category: 'starter', label: 'PHP Starter', tag: 'Server', icon: 'server', bg: 'linear-gradient(135deg,#4f46e5,#3730a3)', desc: 'Structured PHP entry point with CSS & JS (deploy to PHP host).' },
    { id: 'bootstrap', category: 'starter', label: 'Bootstrap Grid', tag: 'Layout', icon: 'layout', bg: 'linear-gradient(135deg,#7c3aed,#5b21b6)', desc: 'Bootstrap 5 project skeleton prepared for local or CDN assets.' },
    { id: 'material', category: 'starter', label: 'MDUI Cards', tag: 'Tokens', icon: 'palette', bg: 'linear-gradient(135deg,#0891b2,#155e75)', desc: 'Material Design UI tokens and card architecture starter.' },
    { id: 'threejs', category: 'game', label: 'Three.js 3D', tag: '3D', icon: 'cube', bg: 'linear-gradient(135deg,#2563eb,#06b6d4)', desc: '3D Canvas starter structure for WebGL / Three.js experiments.' }
  ];

  const CATEGORIES = [
    { id: 'all', label: 'All (12)' },
    { id: 'website', label: 'Websites' },
    { id: 'app', label: 'Web Apps' },
    { id: 'game', label: 'Games & 3D' },
    { id: 'starter', label: 'Starters' }
  ];

  let activeCat = 'all';

  function quickCreateFromTemplate(tpl) {
    window.WAApp.ensureStorageReady(() => {
      const defaultName = tpl.label.replace(/[^a-zA-Z0-9 ]/g, '').trim();
      openModal({
        title: `Create from ${tpl.label}`,
        bodyHtml: `
          <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;">
            <span class="hw-proj-icon" style="background:${tpl.bg};width:50px;height:50px;">${svg(tpl.icon, 24)}</span>
            <div style="min-width:0;flex:1;">
              <div style="font-weight:800;font-size:14.5px;">${escapeHtml(tpl.label)}</div>
              <div style="font-size:12px;color:var(--text-sub);">${escapeHtml(tpl.desc)}</div>
            </div>
          </div>
          <div class="hw-field" style="margin-bottom:4px;">
            <label for="tplProjName">Project Name</label>
            <input id="tplProjName" class="hw-input" type="text" value="${escapeHtml(defaultName)}" maxlength="64" autocomplete="off">
          </div>
        `,
        footerHtml: `
          <button type="button" class="hw-dlg-btn" data-action="cancel">CANCEL</button>
          <button type="button" class="hw-dlg-btn" data-action="create">CREATE PROJECT</button>
        `,
        onMount(el, h) {
          el.querySelector('[data-action="cancel"]')?.addEventListener('click', () => h.close());
          el.querySelector('[data-action="create"]')?.addEventListener('click', async () => {
            const name = (el.querySelector('#tplProjName')?.value || '').trim();
            if (!name) { toast('Please enter a project name.'); return; }
            const res = await call('createProject', {
              name, icon: tpl.icon === 'calc' || tpl.icon === 'chart' ? 'bolt' : (tpl.icon === 'gamepad' ? 'cube' : 'globe'),
              template: tpl.id, description: tpl.desc
            });
            if (!res.ok) { toast(res.error || 'Could not create project.'); return; }
            haptic('success');
            h.close();
            await window.WAApp.refreshState();
            window.WANav.navigate('workspace', { projectName: res.project.name });
          });
        }
      });
    });
  }

  function renderTemplates(container) {
    const filtered = activeCat === 'all' ? CATALOG : CATALOG.filter((t) => t.category === activeCat);
    container.innerHTML = `
      <header class="top-bar">
        <button type="button" class="icon-btn" id="tplBackBtn" aria-label="Back">${svg('chevronLeft', 22)}</button>
        <div class="top-bar-title" style="flex:1;">Template Gallery</div>
        <span class="badge primary">${CATALOG.length} Kits</span>
      </header>

      <div class="tpl-banner" style="cursor:default;margin-bottom:12px;">
        <img src="img/templates_banner.jpg" alt="">
        <div class="tpl-banner-scrim"></div>
        <div class="tpl-banner-body">
          <div class="tpl-banner-title">Production-Ready Starters</div>
          <div class="tpl-banner-desc">Create complete multi-file websites, apps &amp; games 100% offline — then build signed APKs.</div>
        </div>
      </div>

      <div class="chip-group" style="margin-bottom:14px;">
        ${CATEGORIES.map((c) => `
          <button type="button" class="chip ${activeCat === c.id ? 'active' : ''}" data-tpl-cat="${c.id}">${c.label}</button>
        `).join('')}
      </div>

      <div class="tpl-gallery-grid">
        ${filtered.map((t) => `
          <button type="button" class="tpl-g-card" data-use-tpl="${t.id}">
            <div class="tpl-g-preview" style="background:${t.bg};">
              <span class="tpl-g-tag">${escapeHtml(t.tag)}</span>
              ${svg(t.icon, 32, 1.8)}
            </div>
            <div class="tpl-g-body">
              <div class="tpl-g-title">${escapeHtml(t.label)}</div>
              <div class="tpl-g-desc">${escapeHtml(t.desc)}</div>
              <div class="tpl-g-foot">
                <span style="font-size:11px;font-weight:800;color:var(--primary);">Use Kit</span>
                <span style="color:var(--primary);display:inline-flex;">${svg('arrowRight', 14)}</span>
              </div>
            </div>
          </button>
        `).join('')}
      </div>
    `;

    container.querySelector('#tplBackBtn')?.addEventListener('click', () => window.WANav.back());
    container.querySelectorAll('[data-tpl-cat]').forEach((chip) => {
      chip.addEventListener('click', () => {
        haptic('light');
        activeCat = chip.getAttribute('data-tpl-cat');
        renderTemplates(container);
      });
    });
    container.querySelectorAll('[data-use-tpl]').forEach((card) => {
      card.addEventListener('click', () => {
        haptic('light');
        const tpl = CATALOG.find((x) => x.id === card.getAttribute('data-use-tpl'));
        if (tpl) quickCreateFromTemplate(tpl);
      });
    });
  }

  window.WATemplates = { CATALOG, quickCreateFromTemplate };
  window.WANav.register('templates', renderTemplates);
})();
