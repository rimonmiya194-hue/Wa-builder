(function () {
  const ICON_PATHS = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4.5v-6h3v6H18a1 1 0 0 0 1-1V9.5"/>',
    projects: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.74 0-1.25.4-1.51 1z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    upload: '<path d="M12 16V4m0 0-4 4m4-4 4 4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
    download: '<path d="M12 4v12m0 0-4-4m4 4 4-4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/>',
    folderOpen: '<path d="M3 17V7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v1"/><path d="M3 19l2.4-7.2A1.5 1.5 0 0 1 6.8 10.7H21l-2.2 6.8A2 2 0 0 1 16.9 19H3z"/>',
    file: '<path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7z"/><path d="M14 2v5h5"/>',
    code: '<path d="m8 9-4 3 4 3M16 9l4 3-4 3M13.5 6l-3 12"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a13.5 13.5 0 0 1 0 18M12 3a13.5 13.5 0 0 0 0 18"/>',
    layers: '<path d="m12 3 9 4.5-9 4.5-9-4.5L12 3z"/><path d="m3 12 9 4.5 9-4.5M3 16.5 12 21l9-4.5"/>',
    palette: '<circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r="1.1"/><circle cx="12.5" cy="7.5" r="1.1"/><circle cx="15.5" cy="10.5" r="1.1"/><path d="M12 21a2.5 2.5 0 0 1-1.8-4.2c.6-.7 1.4-1 2.3-1H16a4 4 0 0 0 4-4"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/>',
    cube: '<path d="m12 2 8.5 4.9v10.2L12 22l-8.5-4.9V6.9L12 2z"/><path d="m12 22V12m8.5-5.1L12 12 3.5 6.9"/>',
    rocket: '<path d="M4.5 16.5c-1.5 1.3-2 4-2 4s2.7-.5 4-2"/><path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.9 12.9 0 0 1 21 3a12.9 12.9 0 0 1-5.05 10 22 22 0 0 1-3.95 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>',
    compass: '<circle cx="12" cy="12" r="9"/><polygon points="16.2 7.8 14.1 14.1 7.8 16.2 9.9 9.9 16.2 7.8"/>',
    sparkles: '<path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="m19 16 .9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9L19 16z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    sort: '<path d="M3 6h11M3 12h7M3 18h4M17 6v12m0 0-3-3m3 3 3-3"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>',
    more: '<circle cx="12" cy="5.5" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="18.5" r="1.4" fill="currentColor" stroke="none"/>',
    chevronRight: '<path d="m9 6 6 6-6 6"/>',
    chevronLeft: '<path d="m15 18-6-6 6-6"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    trash: '<path d="M4 7h16M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3m3 0-1 13a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 7"/><path d="M10 11v6M14 11v6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
    shield: '<path d="M12 3 4 6v5.5c0 5 3.4 8.5 8 9.5 4.6-1 8-4.5 8-9.5V6l-8-3z"/><path d="m9 12 2 2 4-4"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/>',
    language: '<circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8M12 3a13 13 0 0 0 0 18M12 3a13 13 0 0 1 0 18"/>',
    vibrate: '<rect x="7" y="4" width="10" height="16" rx="2"/><path d="M4 9v6M20 9v6"/>',
    motion: '<path d="M4 12a8 8 0 0 1 8-8"/><path d="M4 12a8 8 0 0 0 8 8 8 8 0 0 0 8-8"/><circle cx="12" cy="12" r="3"/>',
    storage: '<rect x="3" y="4" width="18" height="6" rx="2"/><rect x="3" y="14" width="18" height="6" rx="2"/><circle cx="7" cy="7" r="1" fill="currentColor" stroke="none"/><circle cx="7" cy="17" r="1" fill="currentColor" stroke="none"/>',
    sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    archive: '<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.8"/><rect x="14" y="3" width="7" height="7" rx="1.8"/><rect x="3" y="14" width="7" height="7" rx="1.8"/><rect x="14" y="14" width="7" height="7" rx="1.8"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
    warning: '<path d="M12 3 2.5 19.5h19L12 3z"/><path d="M12 9v5M12 17h.01"/>',
    broom: '<path d="M19 3 9 13m-5 8c2.5-1 4-2.5 5-5l3-3 3 3-3 3c-2.5 1-4 2.5-8 2z"/>',
    terminal: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="m7 9 3 3-3 3M13 15h4"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0 1 16 0"/>',
    arrowRight: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
    arrowLeft: '<path d="M19 12H5m6 6-6-6 6-6"/>',
    arrowUp: '<path d="M12 19V5m-6 6 6-6 6 6"/>',
    arrowDown: '<path d="M12 5v14m-6-6 6 6 6-6"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
    undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>',
    redo: '<path d="M21 7v6h-6"/><path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7"/>',
    indent: '<path d="M11 6h10M11 12h10M11 18h10M3 8l4 4-4 4"/>',
    outdent: '<path d="M11 6h10M11 12h10M11 18h10M7 8l-4 4 4 4"/>',
    folderPlus: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/><path d="M12 11v6M9 14h6"/>',
    filePlus: '<path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7z"/><path d="M14 2v5h5M12 11v6M9 14h6"/>',
    scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.12 15.88M14.47 14.48 20 20M8.12 8.12 12 12"/>',
    clipboard: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>',
    checkSquare: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="m8.5 12.2 2.5 2.5 4.8-5.1"/>',
    square: '<rect x="3" y="3" width="18" height="18" rx="4"/>',
    verified: '<path fill="currentColor" stroke="none" d="M12 2.2 14.8 4l3.3-.2 1.4 3 2.9 1.6-.6 3.3 1.4 3-2.5 2.2-.5 3.3-3.3.5-2.1 2.6-3-1.3-3 1.3-2.1-2.6-3.3-.5-.5-3.3-2.5-2.2 1.4-3-.6-3.3 2.9-1.6 1.4-3 3.3.2L12 2.2zm-1.1 13.7 5.7-5.7-1.4-1.4-4.3 4.3-2.1-2.1-1.4 1.4 3.5 3.5z"/>',
    wrap: '<path d="M3 6h18M3 12h15a3 3 0 0 1 0 6h-4m2-2-2 2 2 2M3 18h7"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    play: '<polygon points="6 4 20 12 6 20 6 4"/>',
    braces: '<path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5a2 2 0 0 0 2 2h1M16 3h1a2 2 0 0 1 2 2v5a2 2 0 0 0 2 2 2 2 0 0 0-2 2v5a2 2 0 0 1-2 2h-1"/>',
    type: '<path d="M4 7V5h16v2M9 19h6M12 5v14"/>',
    fileText: '<path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7z"/><path d="M14 2v5h5M8 13h8M8 17h5"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
    database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3"/>',
    externalLink: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
    server: '<rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><path d="M7 6.5h.01M7 17.5h.01M11 6.5h6M11 17.5h6"/>',
    maximize: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
    rotateCw: '<path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><path d="M21 3v5h-5"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    command: '<path d="M18 3a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3H6a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3V6a3 3 0 0 0-3-3 3 3 0 0 0-3 3 3 3 0 0 0 3 3h12a3 3 0 0 0 3-3 3 3 0 0 0-3-3z"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98"/>',
    history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l4 2"/>',
    cloudUpload: '<path d="M12 13v8M8 17l4-4 4 4"/><path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3"/>'
  };

  const PROJECT_ICONS = [
    { id: 'globe', label: 'Web', tint: 'tint-blue' },
    { id: 'code', label: 'Code', tint: 'tint-indigo' },
    { id: 'layers', label: 'UI', tint: 'tint-violet' },
    { id: 'palette', label: 'Design', tint: 'tint-amber' },
    { id: 'bolt', label: 'App', tint: 'tint-emerald' },
    { id: 'cube', label: '3D', tint: 'tint-teal' },
    { id: 'rocket', label: 'Launch', tint: 'tint-blue' },
    { id: 'compass', label: 'Explore', tint: 'tint-indigo' },
    { id: 'sparkles', label: 'Studio', tint: 'tint-violet' },
    { id: 'folder', label: 'Folder', tint: 'tint-slate' }
  ];

  function svg(name, size = 20, strokeWidth = 1.85) {
    const inner = ICON_PATHS[name] || ICON_PATHS.file;
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
  }

  function fileTypeMeta(fileName, isDir = false) {
    if (isDir) return { label: 'DIR', color: '#d97706', bg: 'rgba(217,119,6,0.14)', icon: 'folder', badge: '' };
    const name = String(fileName || '').toLowerCase();
    const ext = name.includes('.') ? name.split('.').pop() : '';
    if (ext === 'html' || ext === 'htm') return { label: 'HTML', color: '#e34f26', bg: 'rgba(227,79,38,0.13)', icon: 'code', badge: 'H' };
    if (ext === 'css') return { label: 'CSS', color: '#2563eb', bg: 'rgba(37,99,235,0.13)', icon: 'hash', badge: 'C' };
    if (ext === 'scss' || ext === 'sass') return { label: 'SCSS', color: '#db2777', bg: 'rgba(219,39,119,0.13)', icon: 'hash', badge: 'S' };
    if (ext === 'js' || ext === 'mjs' || ext === 'cjs' || ext === 'jsx') return { label: 'JS', color: '#b45309', bg: 'rgba(234,179,8,0.18)', icon: 'braces', badge: 'JS' };
    if (ext === 'ts' || ext === 'tsx') return { label: 'TS', color: '#0284c7', bg: 'rgba(2,132,199,0.14)', icon: 'braces', badge: 'TS' };
    if (ext === 'json') return { label: 'JSON', color: '#0d9488', bg: 'rgba(13,148,136,0.14)', icon: 'braces', badge: '{}' };
    if (ext === 'php') return { label: 'PHP', color: '#6366f1', bg: 'rgba(99,102,241,0.14)', icon: 'code', badge: 'P' };
    if (ext === 'xml') return { label: 'XML', color: '#ea580c', bg: 'rgba(234,88,12,0.13)', icon: 'code', badge: 'X' };
    if (ext === 'svg') return { label: 'SVG', color: '#9333ea', bg: 'rgba(147,51,234,0.13)', icon: 'image', badge: 'SV' };
    if (ext === 'sql') return { label: 'SQL', color: '#0891b2', bg: 'rgba(8,145,178,0.14)', icon: 'database', badge: 'DB' };
    if (ext === 'md' || ext === 'markdown') return { label: 'MD', color: '#475569', bg: 'rgba(100,116,139,0.14)', icon: 'fileText', badge: 'MD' };
    if (ext === 'yml' || ext === 'yaml') return { label: 'YAML', color: '#c026d3', bg: 'rgba(192,38,211,0.13)', icon: 'fileText', badge: 'Y' };
    if (ext === 'txt' || ext === 'log' || ext === 'csv') return { label: ext.toUpperCase() || 'TXT', color: '#64748b', bg: 'rgba(100,116,139,0.13)', icon: 'fileText', badge: 'T' };
    if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'ico', 'bmp'].includes(ext)) return { label: ext.toUpperCase(), color: '#059669', bg: 'rgba(5,150,105,0.13)', icon: 'image', badge: 'IM' };
    return { label: ext ? ext.toUpperCase().slice(0, 4) : 'FILE', color: '#64748b', bg: 'rgba(100,116,139,0.12)', icon: 'file', badge: '' };
  }

  function fileTypeIcon(fileName, isDir = false, size = 18) {
    const meta = fileTypeMeta(fileName, isDir);
    if (isDir) {
      return `<span class="ft-icon ft-dir" style="color:${meta.color};background:${meta.bg};" aria-hidden="true">${svg('folder', size, 1.95)}</span>`;
    }
    if (meta.badge) {
      return `<span class="ft-icon ft-badge" style="color:${meta.color};background:${meta.bg};" aria-hidden="true">${meta.badge}</span>`;
    }
    return `<span class="ft-icon" style="color:${meta.color};background:${meta.bg};" aria-hidden="true">${svg(meta.icon, size, 1.9)}</span>`;
  }

  function brandLogo(size = 64) {
    return `
      <svg width="${size}" height="${size}" viewBox="0 0 96 96" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="waLogoBg" x1="0" y1="0" x2="96" y2="96" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#1E5AE8"/>
            <stop offset="100%" stop-color="#1248C4"/>
          </linearGradient>
          <linearGradient id="waLogoAccent" x1="22" y1="24" x2="74" y2="72" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#7DD3FC"/>
            <stop offset="100%" stop-color="#38BDF8"/>
          </linearGradient>
        </defs>
        <rect x="4" y="4" width="88" height="88" rx="24" fill="url(#waLogoBg)"/>
        <path d="M29 36.5 48 25.5 67 36.5v23L48 70.5 29 59.5v-23z" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.28)" stroke-width="1.5"/>
        <path d="M39 38 25 48l14 10" stroke="#FFFFFF" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M57 38 71 48 57 58" stroke="#FFFFFF" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M51.5 34.5 44.5 61.5" stroke="url(#waLogoAccent)" stroke-width="5" stroke-linecap="round"/>
      </svg>`;
  }

  function emptyProjectsIllustration() {
    return `
      <svg viewBox="0 0 180 132" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="26" y="20" width="128" height="88" rx="16" fill="var(--bg-subtle)" stroke="var(--border-strong)" stroke-width="1.5"/>
        <rect x="26" y="20" width="128" height="22" rx="16" fill="var(--surface)" stroke="var(--border-strong)" stroke-width="1.5"/>
        <circle cx="42" cy="31" r="3" fill="#EF4444" opacity="0.7"/>
        <circle cx="52" cy="31" r="3" fill="#F59E0B" opacity="0.7"/>
        <circle cx="62" cy="31" r="3" fill="#10B981" opacity="0.7"/>
        <rect x="42" y="56" width="54" height="8" rx="4" fill="var(--primary)" opacity="0.22"/>
        <rect x="42" y="72" width="84" height="6" rx="3" fill="var(--border-strong)"/>
        <rect x="42" y="84" width="66" height="6" rx="3" fill="var(--border-strong)" opacity="0.7"/>
        <circle cx="136" cy="94" r="21" fill="var(--surface)" stroke="var(--border)" stroke-width="1.5"/>
        <circle cx="136" cy="94" r="15" fill="var(--primary)"/>
        <path d="M136 88v12M130 94h12" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round"/>
      </svg>`;
  }

  function getProjectIconMeta(iconId) {
    return PROJECT_ICONS.find((item) => item.id === iconId) || PROJECT_ICONS[0];
  }

  window.WAIcons = {
    svg,
    brandLogo,
    emptyProjectsIllustration,
    PROJECT_ICONS,
    getProjectIconMeta,
    fileTypeMeta,
    fileTypeIcon
  };
})();
