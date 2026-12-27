(function () {
  const { svg } = window.WAIcons;
  const { call, haptic } = window.WAStorage;
  const { toast } = window.WAUI;

  const NAME_LETTERS = ['ɴ', ' ', 'ɪ', ' ', 'ʜ', ' ', 'ꫝ', ' ', 'ᴅ', ' ', '֟፝'];
  const SKILLS = [
    'Full Stack', 'Web Development', 'Android App', 'PHP & MySQL', 'JavaScript',
    'UI/UX Design', 'HTML5 & CSS3', 'REST APIs', 'CodeMirror', 'Offline IDE'
  ];

  // Offline-guaranteed procedural Bangladesh-style flag canvas texture
  // so the realistic slice-by-slice wind turbulence physics always runs smoothly offline.
  function createOfflineFlagSource() {
    const off = document.createElement('canvas');
    off.width = 240;
    off.height = 160;
    const octx = off.getContext('2d');
    const grad = octx.createLinearGradient(0, 0, off.width, off.height);
    grad.addColorStop(0, '#007354');
    grad.addColorStop(0.5, '#006a4e');
    grad.addColorStop(1, '#00553e');
    octx.fillStyle = grad;
    octx.fillRect(0, 0, off.width, off.height);

    // Subtle fabric weave lines
    octx.strokeStyle = 'rgba(255,255,255,0.035)';
    octx.lineWidth = 1;
    for (let y = 0; y < off.height; y += 4) {
      octx.beginPath();
      octx.moveTo(0, y);
      octx.lineTo(off.width, y);
      octx.stroke();
    }

    // Crimson sun slightly left of center
    const cx = off.width * 0.45;
    const cy = off.height * 0.5;
    const r = Math.min(off.width, off.height) * 0.31;
    const sunGrad = octx.createRadialGradient(cx - 6, cy - 6, 4, cx, cy, r);
    sunGrad.addColorStop(0, '#ff4d61');
    sunGrad.addColorStop(0.65, '#f42a41');
    sunGrad.addColorStop(1, '#c81e32');
    octx.fillStyle = sunGrad;
    octx.beginPath();
    octx.arc(cx, cy, r, 0, Math.PI * 2);
    octx.fill();
    return off;
  }

  function renderDeveloperScreen(container) {
    const nameHtml = NAME_LETTERS.map((ch) =>
      ch === ' ' ? `<span style="width:4px;display:inline-block;"></span>` : `<span class="bounce-ch">${ch}</span>`
    ).join('');

    const skillsHtml = [...SKILLS, ...SKILLS]
      .map((s) => `<span class="dev-skill-tag">${s}</span>`)
      .join('');

    container.innerHTML = `
      <div class="dev-profile-root">
        <div class="dev-topbar">
          <button type="button" class="dev-back-btn" id="devBackBtn" aria-label="Back">${svg('chevronLeft', 21)}</button>
          <span class="dev-topbar-label">Developer Profile</span>
          <div style="width:48px"></div>
        </div>

        <div class="dev-card">
          <div class="dev-avatar-container">
            <div class="dev-ring dev-ring1"></div>
            <div class="dev-ring dev-ring2"></div>
            <div class="dev-canvas-wrapper">
              <canvas id="flagCanvas" width="120" height="120" aria-label="Animated flag emblem"></canvas>
            </div>
          </div>

          <div class="dev-name-container">
            <h1 class="dev-name">${nameHtml}</h1>
            <span class="dev-verified-badge" aria-label="Verified developer">${svg('verified', 21)}</span>
          </div>

          <div class="dev-role">App Owner &amp; Full Stack Developer</div>
          <div class="dev-owner-line">Created &amp; Developed by NIHAD AHMED</div>

          <div class="dev-stats">
            <div class="dev-stat-box">
              <div class="dev-stat-num">7+</div>
              <div class="dev-stat-label">Years Exp</div>
            </div>
            <div class="dev-stat-box">
              <div class="dev-stat-num">180+</div>
              <div class="dev-stat-label">Project built</div>
            </div>
            <div class="dev-stat-box">
              <div class="dev-stat-num">170+</div>
              <div class="dev-stat-label">Happy customer</div>
              <div class="dev-stat-sub">ꫝlhamdulillah</div>
            </div>
          </div>

          <div class="dev-skills-marquee" aria-label="Core skills">
            <div class="dev-skills-track">${skillsHtml}</div>
          </div>

          <div class="dev-about-card">
            হ্যালো! আমি <strong>NIHAD AHMED</strong>। <strong>WA Builder Studio</strong>-এর
            <strong>Owner</strong> এবং <strong>Lead Developer</strong>। আধুনিক ওয়েব ও মোবাইল ডেভেলপমেন্ট টুল তৈরি করা আমার ভালোবাসা—যাতে যেকোনো ডেভেলপার সহজেই নিজের ফোনেই অফলাইনে প্রফেশনাল ওয়েবসাইট ডিজাইন ও কোড করতে পারেন।
          </div>

          <button type="button" class="dev-website-btn" id="devWebsiteBtn">
            ${svg('globe', 19)}
            <span>Website — nihad.gt.tc</span>
            ${svg('externalLink', 15)}
          </button>

          <p class="dev-offline-note">
            Icons and animated flag canvas render locally offline inside WA Builder Studio. Tapping Website opens nihad.gt.tc in your device browser.
          </p>
        </div>
      </div>
    `;

    container.querySelector('#devBackBtn')?.addEventListener('click', () => window.WANav.back());
    container.querySelector('#devWebsiteBtn')?.addEventListener('click', async () => {
      haptic('light');
      if (window.WAStorage.hasNativeBridge()) {
        const res = await call('openExternalUrl', { url: 'https://nihad.gt.tc' });
        if (!res.ok) toast(res.error || 'Could not open website.', 'error');
      } else {
        window.open('https://nihad.gt.tc', '_blank', 'noopener,noreferrer');
      }
    });

    const canvas = container.querySelector('#flagCanvas');
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const flagSource = createOfflineFlagSource();
    const width = canvas.width;
    const height = canvas.height;
    const reduced = document.documentElement.classList.contains('reduce-motion');

    let rafId = null;
    let disposed = false;

    // Wind turbulence simulation state
    let wavePhase = 0;
    let currentWindSpeed = 0.08;
    let targetWindSpeed = 0.08;
    let currentAmplitude = 5;
    let targetAmplitude = 5;
    let windTimer = 0;

    function drawFrame() {
      if (disposed || !canvas.isConnected) return;

      windTimer++;
      if (windTimer > 95) {
        windTimer = 0;
        targetWindSpeed = 0.045 + Math.random() * 0.095;
        targetAmplitude = 3.2 + Math.random() * 5.8;
      }
      currentWindSpeed += (targetWindSpeed - currentWindSpeed) * 0.025;
      currentAmplitude += (targetAmplitude - currentAmplitude) * 0.025;
      wavePhase += reduced ? 0 : currentWindSpeed;

      ctx.clearRect(0, 0, width, height);
      const srcW = flagSource.width;
      const srcH = flagSource.height;
      const sliceWidth = 2;

      for (let x = 0; x < width; x += sliceWidth) {
        const nx = x / width;
        const primaryWave = Math.sin(nx * 5.5 - wavePhase) * currentAmplitude;
        const secondaryWave = Math.sin(nx * 10.5 - wavePhase * 1.45) * (currentAmplitude * 0.32);
        const microRipple = Math.sin(nx * 19.0 - wavePhase * 2.1) * (currentAmplitude * 0.12);

        const damping = 0.35 + nx * 0.65;
        const dy = (primaryWave + secondaryWave + microRipple) * damping;

        const sx = (x / width) * srcW;
        const sw = Math.max(1, (sliceWidth / width) * srcW);

        ctx.drawImage(flagSource, sx, 0, sw, srcH, x, dy - 2, sliceWidth + 0.6, height + 4);

        // Lighting overlay based on wave slope
        const slope = Math.cos(nx * 5.5 - wavePhase);
        if (slope > 0) {
          ctx.fillStyle = `rgba(255,255,255,${(slope * 0.11).toFixed(3)})`;
        } else {
          ctx.fillStyle = `rgba(0,0,0,${(-slope * 0.17).toFixed(3)})`;
        }
        ctx.fillRect(x, 0, sliceWidth + 0.5, height);
      }

      if (!reduced) {
        rafId = requestAnimationFrame(drawFrame);
      }
    }

    drawFrame();

    return function cleanup() {
      disposed = true;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };
  }

  window.WADeveloper = {
    renderDeveloperScreen
  };
})();
