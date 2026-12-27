(function () {
  const { svg } = window.WAIcons;
  const { escapeHtml, toast, openModal } = window.WAUI;
  const { call, haptic } = window.WAStorage;

  // === Real Formatters (HTML, CSS, JS, JSON) ===
  function formatHtml(src) {
    const voidTags = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
    const tokens = String(src || '').replace(/>\s+</g, '>\n<').split('\n');
    let indent = 0;
    const out = [];
    for (let raw of tokens) {
      const line = raw.trim();
      if (!line) continue;
      if (/^<\//.test(line)) indent = Math.max(0, indent - 1);
      out.push('  '.repeat(indent) + line);
      const openMatch = line.match(/^<([a-zA-Z0-9-]+)(?:\s[^>]*)?>$/);
      if (openMatch) {
        const tag = openMatch[1].toLowerCase();
        const isSelf = voidTags.has(tag) || /\/>$/.test(line) || line.includes(`</${tag}>`);
        if (!isSelf) indent++;
      }
    }
    return out.join('\n') + '\n';
  }

  function formatCss(src) {
    const s = String(src || '').replace(/\s+/g, ' ').trim();
    let indent = 0;
    let out = '';
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch === '{') {
        out = out.trimEnd() + ' {\n' + '  '.repeat(++indent);
      } else if (ch === '}') {
        indent = Math.max(0, indent - 1);
        out = out.trimEnd() + '\n' + '  '.repeat(indent) + '}\n' + (indent === 0 ? '\n' : '  '.repeat(indent));
      } else if (ch === ';') {
        out += ';\n' + '  '.repeat(indent);
      } else {
        out += ch;
      }
    }
    return out.replace(/\n{3,}/g, '\n\n').trim() + '\n';
  }

  function formatJs(src) {
    const lines = String(src || '').split('\n');
    let indent = 0;
    const out = [];
    for (const raw of lines) {
      const line = raw.trim();
      if (!line) { out.push(''); continue; }
      if (/^[}\])]/.test(line)) indent = Math.max(0, indent - 1);
      out.push('  '.repeat(indent) + line);
      const opens = (line.match(/[{([]/g) || []).length;
      const closes = (line.match(/[})\]]/g) || []).length;
      if (opens > closes) indent += (opens - closes);
      else if (closes > opens && !/^[}\])]/.test(line)) indent = Math.max(0, indent - (closes - opens));
    }
    return out.join('\n');
  }

  function validateHtml(src) {
    const voidTags = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
    const stack = [];
    const issues = [];
    const clean = String(src || '').replace(/<!--[\s\S]*?-->/g, '').replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
    const re = /<\/?([a-zA-Z][a-zA-Z0-9-]*)(?:\s[^>]*)?\/?>/g;
    let m;
    while ((m = re.exec(clean))) {
      const full = m[0];
      const tag = m[1].toLowerCase();
      if (full.endsWith('/>') || voidTags.has(tag)) continue;
      if (full.startsWith('</')) {
        if (stack.length === 0) issues.push(`Extra closing tag </${tag}>`);
        else if (stack[stack.length - 1] !== tag) issues.push(`Expected </${stack[stack.length - 1]}>, found </${tag}>`);
        else stack.pop();
      } else {
        stack.push(tag);
      }
    }
    stack.forEach((t) => issues.push(`Missing closing tag </${t}>`));
    return issues;
  }

  function validateCss(src) {
    let depth = 0;
    const issues = [];
    for (let i = 0; i < src.length; i++) {
      if (src[i] === '{') depth++;
      else if (src[i] === '}') {
        depth--;
        if (depth < 0) { issues.push('Unexpected closing brace "}"'); depth = 0; }
      }
    }
    if (depth > 0) issues.push(`${depth} unclosed "{" block(s)`);
    return issues;
  }

  function validateJs(src) {
    try {
      // Syntax check without executing user code
      new Function(String(src || ''));
      return [];
    } catch (e) {
      return [e.message || 'JavaScript syntax error'];
    }
  }

  const SNIPPETS = [
    { group: 'HTML', title: 'HTML5 Boilerplate', code: '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n  <title>My Website</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <h1>Hello World</h1>\n  <script src="script.js"></script>\n</body>\n</html>\n' },
    { group: 'HTML', title: 'Responsive Header & Nav', code: '<header class="site-header">\n  <a href="#" class="brand">Brand</a>\n  <nav>\n    <a href="#home">Home</a>\n    <a href="#about">About</a>\n    <a href="#contact">Contact</a>\n  </nav>\n</header>\n' },
    { group: 'HTML', title: 'Contact Form', code: '<form class="contact-form">\n  <label>Name <input type="text" required placeholder="Your name"></label>\n  <label>Email <input type="email" required placeholder="you@example.com"></label>\n  <label>Message <textarea rows="4" required></textarea></label>\n  <button type="submit">Send</button>\n</form>\n' },
    { group: 'CSS', title: 'Modern Reset', code: '*, *::before, *::after {\n  box-sizing: border-box;\n  margin: 0;\n  padding: 0;\n}\nbody {\n  font-family: system-ui, sans-serif;\n  line-height: 1.5;\n}\n' },
    { group: 'CSS', title: 'Responsive Grid', code: '.grid {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));\n  gap: 1rem;\n}\n' },
    { group: 'CSS', title: 'Flex Center', code: '.center {\n  display: flex;\n  align-items: center;\n  justify-content: center;\n}\n' },
    { group: 'CSS', title: 'Mobile Media Query', code: '@media (max-width: 768px) {\n  .container {\n    padding: 1rem;\n  }\n}\n' },
    { group: 'JS', title: 'DOMContentLoaded', code: "document.addEventListener('DOMContentLoaded', () => {\n  console.log('App ready');\n});\n" },
    { group: 'JS', title: 'Fetch JSON Helper', code: "async function loadJson(url) {\n  const res = await fetch(url);\n  if (!res.ok) throw new Error('HTTP ' + res.status);\n  return await res.json();\n}\n" },
    { group: 'JS', title: 'Click Event Handler', code: "document.querySelector('#myBtn')?.addEventListener('click', () => {\n  alert('Clicked!');\n});\n" },
    { group: 'PHP', title: 'PHP Starter Template', code: "<?php\n$title = 'Hello PHP';\n?>\n<h1><?php echo htmlspecialchars($title); ?></h1>\n" }
  ];

  function openColorGradientTool(onInsert) {
    let c1 = '#1d4ed8';
    let c2 = '#0ea5e9';
    let angle = 135;
    openModal({
      title: 'Color Picker & Gradient Helper',
      variant: 'sheet',
      bodyHtml: `
        <div class="color-preview-swatch" id="cgSwatch" style="background:linear-gradient(135deg, ${c1}, ${c2});"></div>
        <div class="color-input-row">
          <input type="color" id="cgColor1" class="color-native-input" value="${c1}" aria-label="Primary color" />
          <input type="text" id="cgHex1" class="text-input" value="${c1}" style="font-family:var(--font-mono);" />
          <button type="button" class="btn btn-secondary btn-sm" id="cgInsertC1">Insert Color</button>
        </div>
        <div class="color-input-row">
          <input type="color" id="cgColor2" class="color-native-input" value="${c2}" aria-label="Secondary color" />
          <input type="text" id="cgHex2" class="text-input" value="${c2}" style="font-family:var(--font-mono);" />
          <input type="number" id="cgAngle" class="text-input" value="${angle}" min="0" max="360" style="width:74px;" aria-label="Gradient angle" />
        </div>
        <pre id="cgCssOut" class="code-preview" style="margin-bottom:12px;">background: linear-gradient(135deg, #1d4ed8, #0ea5e9);</pre>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-action="copy">Copy Gradient</button>
        <button type="button" class="btn btn-primary" data-action="insert">${onInsert ? 'Insert Gradient' : 'Close'}</button>
      `,
      onMount(el, h) {
        const swatch = el.querySelector('#cgSwatch');
        const col1 = el.querySelector('#cgColor1');
        const hex1 = el.querySelector('#cgHex1');
        const col2 = el.querySelector('#cgColor2');
        const hex2 = el.querySelector('#cgHex2');
        const ang = el.querySelector('#cgAngle');
        const out = el.querySelector('#cgCssOut');

        const update = () => {
          c1 = col1.value; c2 = col2.value; angle = Number(ang.value) || 0;
          hex1.value = c1; hex2.value = c2;
          const grad = `linear-gradient(${angle}deg, ${c1}, ${c2})`;
          swatch.style.background = grad;
          out.textContent = `background: ${grad};`;
        };
        col1?.addEventListener('input', update);
        col2?.addEventListener('input', update);
        ang?.addEventListener('input', update);
        hex1?.addEventListener('change', () => { if (/^#[0-9a-f]{6}$/i.test(hex1.value)) { col1.value = hex1.value; update(); } });
        hex2?.addEventListener('change', () => { if (/^#[0-9a-f]{6}$/i.test(hex2.value)) { col2.value = hex2.value; update(); } });

        el.querySelector('#cgInsertC1')?.addEventListener('click', () => {
          if (onInsert) { onInsert(c1); h.close(); }
          else { navigator.clipboard?.writeText(c1).catch(() => {}); toast(`Copied ${c1}`, 'success', 1400); }
        });
        el.querySelector('[data-action="copy"]')?.addEventListener('click', async () => {
          try { await navigator.clipboard.writeText(out.textContent); toast('Gradient CSS copied!', 'success', 1500); }
          catch (_e) { toast(out.textContent, 'info', 2200); }
        });
        el.querySelector('[data-action="insert"]')?.addEventListener('click', () => {
          if (onInsert) onInsert(out.textContent);
          h.close();
        });
      }
    });
  }

  function openSnippetsLibrary(onInsert) {
    let filter = 'All';
    const groups = ['All', 'HTML', 'CSS', 'JS', 'PHP'];
    openModal({
      title: 'Snippet & Boilerplate Library',
      variant: 'sheet',
      bodyHtml: `
        <div class="chip-group" style="margin-bottom:12px;overflow-x:auto;">
          ${groups.map((g) => `<button type="button" class="chip ${g === filter ? 'active' : ''}" data-sg="${g}">${g}</button>`).join('')}
        </div>
        <div id="snipList" style="max-height:52vh;overflow-y:auto;"></div>
      `,
      onMount(el, h) {
        const renderList = () => {
          const list = filter === 'All' ? SNIPPETS : SNIPPETS.filter((s) => s.group === filter);
          const host = el.querySelector('#snipList');
          host.innerHTML = list.map((sn, i) => `
            <div class="snippet-card">
              <div class="snippet-card-body">
                <div class="snippet-title"><span class="badge primary" style="margin-right:6px;">${sn.group}</span>${escapeHtml(sn.title)}</div>
                <div class="snippet-code">${escapeHtml(sn.code.split('\n')[0])}</div>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" data-sidx="${i}">${onInsert ? 'Insert' : 'Copy'}</button>
            </div>`).join('');
          host.querySelectorAll('[data-sidx]').forEach((btn) => {
            btn.addEventListener('click', async () => {
              const sn = list[Number(btn.getAttribute('data-sidx'))];
              if (!sn) return;
              haptic('light');
              if (onInsert) { onInsert(sn.code); h.close(); toast(`Inserted ${sn.title}`, 'success', 1400); }
              else {
                try { await navigator.clipboard.writeText(sn.code); toast(`Copied ${sn.title}`, 'success', 1400); }
                catch (_e) { toast('Clipboard unavailable', 'error'); }
              }
            });
          });
        };
        renderList();
        el.querySelectorAll('[data-sg]').forEach((chip) => {
          chip.addEventListener('click', () => {
            filter = chip.getAttribute('data-sg');
            el.querySelectorAll('[data-sg]').forEach((c) => c.classList.toggle('active', c === chip));
            renderList();
          });
        });
      }
    });
  }

  function openGlobalSearchModal(projectName) {
    if (!projectName) {
      const first = window.WAApp.state.projects?.[0]?.name || '';
      if (!first) { toast('Create or open a project first.', 'info'); return; }
      projectName = first;
    }
    openModal({
      title: `Search in ${projectName}`,
      variant: 'sheet',
      bodyHtml: `
        <div class="search-box" style="margin-bottom:10px;">
          <span class="search-box-icon">${svg('search', 17)}</span>
          <input id="gsQuery" class="search-input" type="search" placeholder="Search text or file names..." autocomplete="off" />
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;">
          <button type="button" class="chip active" id="gsContents">Contents</button>
          <button type="button" class="chip active" id="gsNames">File Names</button>
          <button type="button" class="chip" id="gsCase">Case</button>
          <button type="button" class="chip" id="gsWord">Whole Word</button>
        </div>
        <input id="gsFolder" class="text-input" type="text" placeholder="Optional folder filter (e.g. css)" style="margin-bottom:10px;font-size:13px;" />
        <button type="button" class="btn btn-primary btn-sm" id="gsRunBtn" style="width:100%;margin-bottom:12px;">Search Project</button>
        <div id="gsResults" style="max-height:40vh;overflow-y:auto;"></div>
      `,
      onMount(el, h) {
        let optContents = true, optNames = true, optCase = false, optWord = false;
        const bindToggle = (id, get, set) => {
          el.querySelector(id)?.addEventListener('click', (e) => {
            set(!get());
            e.currentTarget.classList.toggle('active', get());
          });
        };
        bindToggle('#gsContents', () => optContents, (v) => { optContents = v; });
        bindToggle('#gsNames', () => optNames, (v) => { optNames = v; });
        bindToggle('#gsCase', () => optCase, (v) => { optCase = v; });
        bindToggle('#gsWord', () => optWord, (v) => { optWord = v; });

        const run = async () => {
          const query = el.querySelector('#gsQuery').value.trim();
          const folderFilter = el.querySelector('#gsFolder').value.trim();
          const host = el.querySelector('#gsResults');
          if (!query) { host.innerHTML = ''; return; }
          host.innerHTML = `<div class="loading-center" style="padding:16px 0;"><div class="spinner"></div><span>Searching...</span></div>`;
          const res = await call('searchProject', {
            projectName,
            query,
            searchNames: optNames,
            searchContents: optContents,
            caseSensitive: optCase,
            wholeWord: optWord,
            folderFilter
          });
          if (!res.ok) {
            host.innerHTML = `<p style="color:var(--danger);font-size:13px;">${escapeHtml(res.error || 'Search failed.')}</p>`;
            return;
          }
          const items = res.results || [];
          if (!items.length) {
            host.innerHTML = `<p style="color:var(--text-muted);text-align:center;padding:12px;font-size:13px;">No matches found for "${escapeHtml(query)}".</p>`;
            return;
          }
          host.innerHTML = `<div style="font-size:11.5px;color:var(--text-muted);margin-bottom:8px;">${res.totalMatches} match(es)${res.capped ? ' (capped)' : ''}</div>` +
            items.map((it) => `
              <button type="button" class="search-hit" data-p="${escapeHtml(it.path)}" data-ln="${it.line || 1}">
                <div class="search-hit-head">
                  <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(it.path)}</span>
                  <span class="badge">${it.type === 'file' ? 'FILE' : 'Ln ' + it.line}</span>
                </div>
                <div class="search-hit-code">${escapeHtml(it.preview)}</div>
              </button>`).join('');
          host.querySelectorAll('.search-hit').forEach((btn) => {
            btn.addEventListener('click', () => {
              haptic('light');
              const p = btn.getAttribute('data-p');
              const ln = Number(btn.getAttribute('data-ln')) || 1;
              h.close();
              window.WANav.navigate('editor', { projectName, path: p, jumpLine: ln });
            });
          });
        };

        el.querySelector('#gsRunBtn')?.addEventListener('click', run);
        el.querySelector('#gsQuery')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); });
        setTimeout(() => el.querySelector('#gsQuery')?.focus(), 120);
      }
    });
  }

  window.WADevTools = {
    formatHtml,
    formatCss,
    formatJs,
    validateHtml,
    validateCss,
    validateJs,
    openColorGradientTool,
    openSnippetsLibrary,
    openGlobalSearchModal
  };
})();
