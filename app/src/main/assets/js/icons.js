(function () {
  const ICON_PATHS = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4.5v-6h3v6H18a1 1 0 0 0 1-1V9.5"/>',
    homeFilled: '<path fill="currentColor" stroke="none" d="M12 3 3 10.5V20a1 1 0 0 0 1 1h5.5v-6h5v6H20a1 1 0 0 0 1-1v-9.5L12 3z"/>',
    projects: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/>',
    projectsFilled: '<path fill="currentColor" stroke="none" d="M3 6.5A2.5 2.5 0 0 1 5.5 4H9l2 2.2h7.5A2.5 2.5 0 0 1 21 8.7v8.8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5v-11z"/>',
    tools: '<rect x="3" y="3" width="7" height="7" rx="1.8"/><rect x="14" y="3" width="7" height="7" rx="1.8"/><rect x="3" y="14" width="7" height="7" rx="1.8"/><rect x="14" y="14" width="7" height="7" rx="1.8"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.74 0-1.25.4-1.51 1z"/>',
    git: '<circle cx="6" cy="6" r="2.2"/><circle cx="18" cy="6" r="2.2"/><circle cx="6" cy="18" r="2.2"/><path d="M6 8.2v7.6M18 8.2c0 4.5-6 3.5-12 7.6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    upload: '<path d="M12 16V4m0 0-4 4m4-4 4 4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
    download: '<path d="M12 4v12m0 0-4-4m4 4 4-4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
    cloudUpload: '<path d="M7 18a4.5 4.5 0 0 1-.8-8.9A5.5 5.5 0 0 1 16.9 7 4 4 0 0 1 17 18"/><path d="M12 12v8m0-8-3 3m3-3 3 3"/>',
    folder: '<path fill="currentColor" stroke="none" d="M3 6.5A2.5 2.5 0 0 1 5.5 4H9l2 2.2h7.5A2.5 2.5 0 0 1 21 8.7v8.8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5v-11z"/>',
    file: '<path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7z"/><path d="M14 2v5h5"/>',
    code: '<path d="m8 9-4 3 4 3M16 9l4 3-4 3M13.5 6l-3 12"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a13.5 13.5 0 0 1 0 18M12 3a13.5 13.5 0 0 0 0 18"/>',
    layers: '<path d="m12 3 9 4.5-9 4.5-9-4.5L12 3z"/><path d="m3 12 9 4.5 9-4.5M3 16.5 12 21l9-4.5"/>',
    palette: '<circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r="1.1"/><circle cx="12.5" cy="7.5" r="1.1"/><circle cx="15.5" cy="10.5" r="1.1"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/>',
    cube: '<path d="m12 2 8.5 4.9v10.2L12 22l-8.5-4.9V6.9L12 2z"/><path d="m12 22V12m8.5-5.1L12 12 3.5 6.9"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>',
    more: '<circle cx="12" cy="5.5" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="18.5" r="1.5" fill="currentColor" stroke="none"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12.3 2.4 2.4 4.8-5.1"/>',
    arrowRight: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
    arrowLeft: '<path d="M19 12H5m6 6-6-6 6-6"/>',
    chevronLeft: '<path d="m15 18-6-6 6-6"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>',
    redo: '<path d="M21 7v6h-6"/><path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7"/>',
    save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
    play: '<polygon points="6 4 20 12 6 20 6 4" fill="currentColor" stroke="none"/>',
    broom: '<path d="M19 3 9 13m-5 8c2.5-1 4-2.5 5-5l3-3 3 3-3 3c-2.5 1-4 2.5-8 2z"/>',
    wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
    server: '<rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><path d="M7 6.5h.01M7 17.5h.01"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/>',
    language: '<circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8M12 3a13 13 0 0 0 0 18M12 3a13 13 0 0 1 0 18"/>',
    storage: '<rect x="3" y="4" width="18" height="6" rx="2"/><rect x="3" y="14" width="18" height="6" rx="2"/>',
    warning: '<path d="M12 3 2.5 19.5h19L12 3z"/><path d="M12 9v5M12 17h.01"/>',
    update: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
    lightbulb: '<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.7.6 1 1.4 1 2.3h6c0-.9.3-1.7 1-2.3A7 7 0 0 0 12 2z"/>',
    copyright: '<circle cx="12" cy="12" r="9"/><path d="M14.5 9.5a3.5 3.5 0 1 0 0 5"/>',
    android: '<rect x="6" y="10" width="12" height="9" rx="2"/><path d="M7 10a5 5 0 0 1 10 0M9 5 7.5 3M15 5l1.5-2M9.5 14h.01M14.5 14h.01"/>',
    trash: '<path d="M4 7h16M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3m3 0-1 13a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 7"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/>',
    archive: '<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4"/>',
    externalLink: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
    keyboard: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M7 15h10"/>',
    database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
    verified: '<path fill="currentColor" stroke="none" d="M12 2 14.9 4.2l3.6-.3 1.1 3.4 3.1 1.8-.9 3.5.9 3.5-3.1 1.8-1.1 3.4-3.6-.3L12 22l-2.9-2.2-3.6.3-1.1-3.4-3.1-1.8.9-3.5-.9-3.5 3.1-1.8 1.1-3.4 3.6.3L12 2zm-1.1 13.6 5.2-5.2-1.4-1.4-3.8 3.8-1.7-1.7-1.4 1.4 3.1 3.1z"/>',
    history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    smartphone: '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 5-6 8-6s6.5 2 8 6"/>',
    package: '<path d="m12 2 8 4.5v11L12 22l-8-4.5v-11L12 2z"/><path d="m12 22V12M20 6.5 12 11 4 6.5M8 4.3l8 4.5"/>',
    command: '<path d="M18 3a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3H6a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3V6a3 3 0 0 0-3-3 3 3 0 0 0-3 3 3 3 0 0 0 3 3h12a3 3 0 0 0 3-3 3 3 0 0 0-3-3z"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
    terminal: '<rect x="2" y="4" width="20" height="16" rx="2.5"/><path d="m6 9 3.5 3L6 15M12 15h6"/>',
    qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 20h2"/>',
    sparkles: '<path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 3v4M17 5h4"/>',
    rotate: '<path d="M16 4h4v4"/><path d="M20 4 14 10"/><rect x="4" y="10" width="10" height="10" rx="2"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    chart: '<path d="M3 3v18h18"/><path d="m7 15 4-4 4 3 5-6"/>',
    cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.6 11.4a2 2 0 0 0 2 1.6h8.2a2 2 0 0 0 1.9-1.4L22 7H6"/>',
    calc: '<rect x="4" y="2" width="16" height="20" rx="2.5"/><path d="M8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 18h4M16 18h.01"/>',
    gamepad: '<rect x="2" y="7" width="20" height="10" rx="5"/><path d="M7 10v4M5 12h4M15.5 11h.01M18 13h.01"/>',
    checkSquare: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m8 12 3 3 5-6"/>',
    layout: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M3 9h18M9 21V9"/>',
    shadow: '<rect x="4" y="4" width="13" height="13" rx="3"/><path d="M10 20h7a3 3 0 0 0 3-3v-7"/>',
    braces: '<path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5a2 2 0 0 0 2 2h1"/><path d="M16 3h1a2 2 0 0 1 2 2v5a2 2 0 0 0 2 2 2 2 0 0 0-2 2v5a2 2 0 0 1-2 2h-1"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    outline: '<path d="M4 6h10M8 12h12M8 18h12M4 12h.01M4 18h.01"/>',
    regex: '<path d="M17 3v10M12.67 5.5l8.66 5M12.67 10.5l8.66-5"/><circle cx="6" cy="17" r="3"/>',
    tag: '<path d="m12 2 9 9-9 9-9-9V2h9z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>'
  };

  const PROJECT_ICONS = [
    { id: 'globe', label: 'Web', bg: 'linear-gradient(135deg,#0284c7,#2563eb)' },
    { id: 'php', label: 'PHP', bg: 'linear-gradient(135deg,#6366f1,#4338ca)' },
    { id: 'code', label: 'Code', bg: 'linear-gradient(135deg,#0ea5e9,#0369a1)' },
    { id: 'layers', label: 'UI', bg: 'linear-gradient(135deg,#8b5cf6,#6d28d9)' },
    { id: 'palette', label: 'Design', bg: 'linear-gradient(135deg,#ec4899,#be185d)' },
    { id: 'bolt', label: 'App', bg: 'linear-gradient(135deg,#14b8a6,#0f766e)' },
    { id: 'cube', label: '3D', bg: 'linear-gradient(135deg,#38bdf8,#1d4ed8)' },
    { id: 'database', label: 'DB', bg: 'linear-gradient(135deg,#10b981,#047857)' },
    { id: 'android', label: 'APK', bg: 'linear-gradient(135deg,#22c55e,#15803d)' },
    { id: 'folder', label: 'Folder', bg: 'linear-gradient(135deg,#64748b,#475569)' }
  ];

  function svg(name, size = 22, strokeWidth = 1.9) {
    const inner = ICON_PATHS[name] || ICON_PATHS.file;
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
  }

  // WA Builder Studio custom geometric emblem matching the adaptive launcher icon
  function studioLogo(size = 76) {
    return `
      <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="waBgGrad" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#0D2147"/>
            <stop offset="100%" stop-color="#061021"/>
          </linearGradient>
          <linearGradient id="waCyanGrad" x1="18" y1="22" x2="82" y2="78" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#38BDF8"/>
            <stop offset="50%" stop-color="#00C2FF"/>
            <stop offset="100%" stop-color="#2563EB"/>
          </linearGradient>
        </defs>
        <rect x="4" y="4" width="92" height="92" rx="24" fill="url(#waBgGrad)" stroke="rgba(56,189,248,0.45)" stroke-width="2.5"/>
        <path d="M36 33 19 50l17 17" stroke="url(#waCyanGrad)" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M64 33 81 50 64 67" stroke="#F8FAFC" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M50 31 58 50 50 69 42 50Z" fill="url(#waCyanGrad)"/>
      </svg>`;
  }

  function fileTypeMeta(fileName, isDir = false) {
    if (isDir) return { label: 'DIR', color: '#F59E0B', bg: 'rgba(245,158,11,0.14)', icon: 'folder', badge: '' };
    const name = String(fileName || '').toLowerCase();
    const ext = name.includes('.') ? name.split('.').pop() : '';
    if (ext === 'html' || ext === 'htm') return { color: '#F97316', bg: 'rgba(249,115,22,0.15)', badge: 'HTM' };
    if (ext === 'css') return { color: '#38BDF8', bg: 'rgba(56,189,248,0.16)', badge: 'CSS' };
    if (ext === 'scss' || ext === 'sass') return { color: '#EC4899', bg: 'rgba(236,72,153,0.15)', badge: 'SCS' };
    if (['js', 'mjs', 'cjs', 'jsx'].includes(ext)) return { color: '#FACC15', bg: 'rgba(250,204,21,0.16)', badge: 'JS' };
    if (ext === 'ts' || ext === 'tsx') return { color: '#0EA5E9', bg: 'rgba(14,165,233,0.16)', badge: 'TS' };
    if (ext === 'php') return { color: '#818CF8', bg: 'rgba(129,140,248,0.16)', badge: 'PHP' };
    if (ext === 'json') return { color: '#2DD4BF', bg: 'rgba(45,212,191,0.15)', badge: '{}' };
    if (ext === 'xml') return { color: '#FB923C', bg: 'rgba(251,146,60,0.15)', badge: 'XML' };
    if (ext === 'svg') return { color: '#C084FC', bg: 'rgba(192,132,252,0.15)', badge: 'SVG' };
    if (ext === 'sql') return { color: '#22D3EE', bg: 'rgba(34,211,238,0.15)', badge: 'SQL' };
    if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'ico'].includes(ext)) return { color: '#34D399', bg: 'rgba(52,211,153,0.15)', badge: 'IMG' };
    return { color: '#94A3B8', bg: 'rgba(148,163,184,0.14)', badge: (ext || 'TXT').slice(0, 3).toUpperCase() };
  }

  function fileTypeIcon(fileName, isDir = false, size = 24) {
    const meta = fileTypeMeta(fileName, isDir);
    if (isDir) {
      return `<span class="hw-ft-icon" style="color:${meta.color};background:${meta.bg};">${svg('folder', size - 2, 1.5)}</span>`;
    }
    return `<span class="hw-ft-icon" style="color:${meta.color};background:${meta.bg};font-size:${meta.badge.length > 3 ? 9 : 10}px;">${meta.badge}</span>`;
  }

  function getProjectIconMeta(iconId) {
    return PROJECT_ICONS.find((p) => p.id === iconId) || PROJECT_ICONS[0];
  }

  window.WAIcons = {
    svg,
    studioLogo,
    brandLogo: studioLogo,
    hopwebLogo: studioLogo,
    PROJECT_ICONS,
    getProjectIconMeta,
    fileTypeMeta,
    fileTypeIcon
  };
})();
