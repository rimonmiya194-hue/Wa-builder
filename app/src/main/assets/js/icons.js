(function () {
  const ICON_PATHS = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4.5v-6h3v6H18a1 1 0 0 0 1-1V9.5"/>',
    homeFilled: '<path fill="currentColor" stroke="none" d="M12 3 3 10.5V20a1 1 0 0 0 1 1h5.5v-6h5v6H20a1 1 0 0 0 1-1v-9.5L12 3z"/>',
    ideasky: '<circle cx="12" cy="12" r="9"/><path d="M7.5 14.5c1.5-2.5 3.5-4.5 9-6-1 3.5-3 6-6.5 7"/><circle cx="15.5" cy="8.5" r="1.1" fill="currentColor" stroke="none"/>',
    projects: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.74 0-1.25.4-1.51 1z"/>',
    git: '<circle cx="6" cy="6" r="2.2"/><circle cx="18" cy="6" r="2.2"/><circle cx="6" cy="18" r="2.2"/><path d="M6 8.2v7.6M18 8.2c0 4.5-6 3.5-12 7.6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    upload: '<path d="M12 16V4m0 0-4 4m4-4 4 4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
    download: '<path d="M12 4v12m0 0-4-4m4 4 4-4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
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
    arrowUp: '<path d="M12 19V5m-6 6 6-6 6 6"/>',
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
    android: '<rect x="6" y="10" width="12" height="9" rx="2"/><path d="M7 10a5 5 0 0 1 10 0M9 5 7.5 3M15 5l1.5-2"/>',
    trash: '<path d="M4 7h16M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3m3 0-1 13a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 7"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/>',
    archive: '<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4"/>',
    externalLink: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    keyboard: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M7 15h10"/>',
    database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3"/>'
  };

  const PROJECT_ICONS = [
    { id: 'globe', label: 'Web', bg: '#007BFF' },
    { id: 'php', label: 'PHP', bg: '#5C6BC0' },
    { id: 'code', label: 'Code', bg: '#1565C0' },
    { id: 'layers', label: 'UI', bg: '#7E57C2' },
    { id: 'palette', label: 'Design', bg: '#EC407A' },
    { id: 'bolt', label: 'App', bg: '#26A69A' },
    { id: 'cube', label: '3D', bg: '#42A5F5' },
    { id: 'database', label: 'DB', bg: '#00897B' },
    { id: 'android', label: 'APK', bg: '#43A047' },
    { id: 'folder', label: 'Folder', bg: '#78909C' }
  ];

  function svg(name, size = 22, strokeWidth = 1.9) {
    const inner = ICON_PATHS[name] || ICON_PATHS.file;
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
  }

  // Exact HopWeb blue rounded-square logo with white bottom-right circle dot
  function hopwebLogo(size = 86) {
    return `
      <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="6" y="6" width="88" height="88" rx="22" fill="#007BFF"/>
        <circle cx="71" cy="71" r="10.5" fill="#FFFFFF"/>
      </svg>`;
  }

  function ideaSkyLogo(size = 34) {
    return `
      <svg width="${size}" height="${size}" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <circle cx="20" cy="20" r="17" stroke="currentColor" stroke-width="2.4"/>
        <path d="M12 24c3-5 8-9 17-10-2 6-6 11-12 13" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
        <circle cx="26" cy="14" r="2.2" fill="currentColor"/>
      </svg>`;
  }

  function fileTypeMeta(fileName, isDir = false) {
    if (isDir) return { label: 'DIR', color: '#F59E0B', bg: 'transparent', icon: 'folder', badge: '' };
    const name = String(fileName || '').toLowerCase();
    const ext = name.includes('.') ? name.split('.').pop() : '';
    if (ext === 'html' || ext === 'htm') return { color: '#E34F26', bg: 'rgba(227,79,38,0.14)', badge: 'HTML' };
    if (ext === 'css') return { color: '#2196F3', bg: 'rgba(33,150,243,0.14)', badge: 'CSS' };
    if (ext === 'scss' || ext === 'sass') return { color: '#EC407A', bg: 'rgba(236,64,122,0.14)', badge: 'SCSS' };
    if (['js', 'mjs', 'cjs', 'jsx'].includes(ext)) return { color: '#F9A825', bg: 'rgba(249,168,37,0.18)', badge: 'JS' };
    if (ext === 'ts' || ext === 'tsx') return { color: '#0288D1', bg: 'rgba(2,136,209,0.14)', badge: 'TS' };
    if (ext === 'php') return { color: '#5C6BC0', bg: 'rgba(92,107,192,0.16)', badge: 'PHP' };
    if (ext === 'json') return { color: '#00897B', bg: 'rgba(0,137,123,0.14)', badge: '{}' };
    if (ext === 'xml') return { color: '#EF6C00', bg: 'rgba(239,108,0,0.14)', badge: 'XML' };
    if (ext === 'svg') return { color: '#8E24AA', bg: 'rgba(142,36,170,0.14)', badge: 'SVG' };
    if (ext === 'sql') return { color: '#0097A7', bg: 'rgba(0,151,167,0.14)', badge: 'SQL' };
    if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'ico'].includes(ext)) return { color: '#2E7D32', bg: 'rgba(46,125,50,0.14)', badge: 'IMG' };
    return { color: '#607D8B', bg: 'rgba(96,125,139,0.14)', badge: (ext || 'TXT').slice(0, 3).toUpperCase() };
  }

  function fileTypeIcon(fileName, isDir = false, size = 28) {
    const meta = fileTypeMeta(fileName, isDir);
    if (isDir) {
      return `<span class="hw-ft-icon" style="color:${meta.color};">${svg('folder', size, 1.5)}</span>`;
    }
    return `<span class="hw-ft-icon" style="color:${meta.color};background:${meta.bg};font-size:${meta.badge.length > 3 ? 9 : 10}px;">${meta.badge}</span>`;
  }

  function getProjectIconMeta(iconId) {
    return PROJECT_ICONS.find((p) => p.id === iconId) || PROJECT_ICONS[0];
  }

  window.WAIcons = {
    svg,
    hopwebLogo,
    brandLogo: hopwebLogo,
    ideaSkyLogo,
    PROJECT_ICONS,
    getProjectIconMeta,
    fileTypeMeta,
    fileTypeIcon
  };
})();
