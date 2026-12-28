(function () {
  const { svg } = window.WAIcons;
  const { escapeHtml, formatBytes, toast, openModal } = window.WAUI;
  const { call, haptic } = window.WAStorage;

  /* =========================================================
     REAL OFFLINE QR CODE ENCODER (ISO/IEC 18004, Byte Mode, EC-M, V1-V6)
     ========================================================= */
  const QR_GF_EXP = new Uint8Array(512);
  const QR_GF_LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      QR_GF_EXP[i] = x;
      QR_GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) QR_GF_EXP[i] = QR_GF_EXP[i - 255];
  })();

  function gfMul(a, b) {
    return a === 0 || b === 0 ? 0 : QR_GF_EXP[QR_GF_LOG[a] + QR_GF_LOG[b]];
  }

  function rsGenerator(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = QR_GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsRemainder(data, ecCount) {
    const gen = rsGenerator(ecCount);
    const res = new Uint8Array(ecCount);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ res[0];
      res.copyWithin(0, 1);
      res[ecCount - 1] = 0;
      for (let j = 0; j < ecCount; j++) {
        res[j] ^= gfMul(gen[j + 1], factor);
      }
    }
    return res;
  }

  // EC Level M specs for Versions 1..6: [dataCodewords, ecPerBlock, numBlocks, alignCoords]
  const QR_SPECS_M = {
    1: { data: 16, ec: 10, blocks: 1, align: [] },
    2: { data: 28, ec: 16, blocks: 1, align: [6, 18] },
    3: { data: 44, ec: 26, blocks: 1, align: [6, 22] },
    4: { data: 64, ec: 18, blocks: 2, align: [6, 26] },
    5: { data: 86, ec: 24, blocks: 2, align: [6, 30] },
    6: { data: 108, ec: 16, blocks: 4, align: [6, 34] }
  };

  function encodeQRMatrix(text) {
    const bytes = new TextEncoder().encode(String(text || ''));
    let ver = 0;
    for (let v = 1; v <= 6; v++) {
      if (bytes.length + 2 <= QR_SPECS_M[v].data) { ver = v; break; }
    }
    if (!ver) return null; // > 106 UTF-8 bytes
    const spec = QR_SPECS_M[ver];
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    };
    pushBits(0b0100, 4); // byte mode
    pushBits(bytes.length, 8);
    for (const b of bytes) pushBits(b, 8);
    const totalDataBits = spec.data * 8;
    pushBits(0, Math.min(4, totalDataBits - bits.length));
    while (bits.length % 8 !== 0) bits.push(0);
    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let cw = 0;
      for (let j = 0; j < 8; j++) cw = (cw << 1) | bits[i + j];
      codewords.push(cw);
    }
    const pads = [0xec, 0x11];
    for (let p = 0; codewords.length < spec.data; p++) codewords.push(pads[p % 2]);

    const blockLen = Math.floor(spec.data / spec.blocks);
    const dataBlocks = [];
    const ecBlocks = [];
    for (let b = 0; b < spec.blocks; b++) {
      const slice = Uint8Array.from(codewords.slice(b * blockLen, (b + 1) * blockLen));
      dataBlocks.push(slice);
      ecBlocks.push(rsRemainder(slice, spec.ec));
    }
    const interleaved = [];
    for (let i = 0; i < blockLen; i++) {
      for (let b = 0; b < spec.blocks; b++) interleaved.push(dataBlocks[b][i]);
    }
    for (let i = 0; i < spec.ec; i++) {
      for (let b = 0; b < spec.blocks; b++) interleaved.push(ecBlocks[b][i]);
    }

    const size = 17 + 4 * ver;
    const grid = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    const setFunc = (r, c, v) => {
      if (r < 0 || r >= size || c < 0 || c >= size) return;
      grid[r][c] = v ? 1 : 0;
      isFunc[r][c] = 1;
    };

    const drawFinder = (r0, c0) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr, c = c0 + dc;
          if (r < 0 || r >= size || c < 0 || c >= size) continue;
          const onEdge = dr === 0 || dr === 6 || dc === 0 || dc === 6;
          const inBox = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
          setFunc(r, c, inBox && (onEdge || inCenter));
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Alignment patterns
    const coords = spec.align;
    for (const ar of coords) {
      for (const ac of coords) {
        if ((ar === 6 && ac === 6) || (ar === 6 && ac === size - 7) || (ar === size - 7 && ac === 6)) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            setFunc(ar + dr, ac + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      if (!isFunc[6][i]) setFunc(6, i, i % 2 === 0);
      if (!isFunc[i][6]) setFunc(i, 6, i % 2 === 0);
    }

    // Dark module & reserve format info
    setFunc(4 * ver + 9, 8, 1);
    for (let i = 0; i < 9; i++) {
      if (!isFunc[8][i]) setFunc(8, i, 0);
      if (!isFunc[i][8]) setFunc(i, 8, 0);
    }
    for (let i = 0; i < 8; i++) {
      if (!isFunc[8][size - 1 - i]) setFunc(8, size - 1 - i, 0);
      if (!isFunc[size - 1 - i][8]) setFunc(size - 1 - i, 8, 0);
    }

    // Place data bits (zigzag right to left)
    let bitIdx = 0;
    const totalBits = interleaved.length * 8;
    let upward = true;
    for (let col = size - 1; col >= 1; col -= 2) {
      if (col === 6) col--;
      for (let i = 0; i < size; i++) {
        const r = upward ? size - 1 - i : i;
        for (let dx = 0; dx < 2; dx++) {
          const c = col - dx;
          if (!isFunc[r][c]) {
            const bit = bitIdx < totalBits ? (interleaved[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1 : 0;
            grid[r][c] = bit;
            bitIdx++;
          }
        }
      }
      upward = !upward;
    }

    // Apply Mask 0 ((r + c) % 2 === 0) — crisp, reliable, fast; then write Format Bits for EC=M (00) + mask 0 (000)
    const mask = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!isFunc[r][c] && ((r + c) % 2 === 0)) {
          grid[r][c] ^= 1;
        }
      }
    }

    // BCH(15,5) format string for EC=M (00), mask=0..7
    const fmtData = (0b00 << 3) | mask;
    let rem = fmtData << 10;
    for (let i = 4; i >= 0; i--) {
      if ((rem >>> (i + 10)) & 1) rem ^= 0x537 << i;
    }
    const fmtBits = ((fmtData << 10) | rem) ^ 0x5412;
    const bitAt = (i) => (fmtBits >>> i) & 1;

    // Top-left copy
    for (let i = 0; i <= 5; i++) grid[8][i] = bitAt(14 - i);
    grid[8][7] = bitAt(8);
    grid[8][8] = bitAt(7);
    grid[7][8] = bitAt(6);
    for (let i = 0; i <= 5; i++) grid[5 - i][8] = bitAt(5 - i);
    // Split copy (bottom-left vertical, top-right horizontal)
    for (let i = 0; i <= 6; i++) grid[size - 1 - i][8] = bitAt(14 - i);
    for (let i = 0; i <= 7; i++) grid[8][size - 8 + i] = bitAt(7 - i);

    return { size, grid, version: ver };
  }

  function drawQRToCanvas(canvas, text) {
    const qr = encodeQRMatrix(text);
    const ctx = canvas.getContext('2d');
    if (!qr) {
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Text too long (max 106 chars)', canvas.width / 2, canvas.height / 2);
      return false;
    }
    const quiet = 4;
    const modules = qr.size + quiet * 2;
    const cell = Math.max(3, Math.floor(236 / modules));
    const dim = modules * cell;
    canvas.width = dim;
    canvas.height = dim;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, dim, dim);
    ctx.fillStyle = '#050A14';
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (qr.grid[r][c] === 1) {
          ctx.fillRect((c + quiet) * cell, (r + quiet) * cell, cell, cell);
        }
      }
    }
    return true;
  }

  function copyText(txt, msg = 'Copied to clipboard!') {
    if (!txt) { toast('Nothing to copy.'); return; }
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(txt).then(() => toast(msg)).catch(() => toast('Clipboard unavailable.'));
    } else {
      toast('Clipboard unavailable.');
    }
  }

  /* =========================================================
     1. PROJECT TERMINAL (route: 'terminal')
     ========================================================= */
  const termHistory = [];
  let termLog = [];

  function renderTerminal(container, params = {}) {
    const allProjects = window.WAApp.getState().projects || [];
    let currentProj = params.projectName || allProjects[0]?.name || '';
    if (termLog.length === 0) {
      termLog = [
        { cls: 'ok', text: 'WA Builder Studio Terminal v1.0 (Offline SAF Shell)' },
        { cls: 'dim', text: 'Type "help" to see available commands on your project files.' }
      ];
    }

    const paint = () => {
      container.innerHTML = `
        <div class="term-shell">
          <div class="term-header">
            <button type="button" class="icon-btn" id="termBackBtn" aria-label="Back" style="width:36px;height:36px;min-width:36px;min-height:36px;color:#e2e8f0;">${svg('chevronLeft', 20)}</button>
            <div class="term-dots"><i></i><i></i><i></i></div>
            <div style="flex:1;min-width:0;font-family:var(--font-mono);font-size:12px;color:#e2e8f0;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
              ~/${escapeHtml(currentProj || 'workspace')}
            </div>
            <button type="button" class="icon-btn" id="termClearBtn" aria-label="Clear" style="width:36px;height:36px;min-width:36px;min-height:36px;color:#94a3b8;">${svg('broom', 17)}</button>
          </div>
          <div class="term-output" id="termOut">
            ${termLog.map((l) => `<div class="term-line ${l.cls || ''}" style="white-space:pre-wrap;word-break:break-word;">${escapeHtml(l.text)}</div>`).join('')}
          </div>
          <div class="term-quick-bar">
            ${['help', 'ls', 'projects', 'info', 'audit', 'serve', 'build', 'clear'].map((cmd) =>
              `<button type="button" class="term-chip" data-tcmd="${cmd}">${cmd}</button>`
            ).join('')}
          </div>
          <form class="term-input-row" id="termForm">
            <span class="term-prompt">$</span>
            <input id="termInput" class="term-input" type="text" placeholder="Enter command (e.g. ls, cat index.html)..." autocomplete="off" autocapitalize="off" spellcheck="false">
            <button type="submit" class="btn btn-primary btn-sm" style="min-height:34px;padding:0 12px;">Run</button>
          </form>
        </div>
      `;
      const out = container.querySelector('#termOut');
      if (out) out.scrollTop = out.scrollHeight;

      container.querySelector('#termBackBtn')?.addEventListener('click', () => window.WANav.back());
      container.querySelector('#termClearBtn')?.addEventListener('click', () => { termLog = []; paint(); });
      container.querySelectorAll('[data-tcmd]').forEach((btn) => {
        btn.addEventListener('click', () => runCommand(btn.getAttribute('data-tcmd')));
      });
      container.querySelector('#termForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const inp = container.querySelector('#termInput');
        const val = (inp?.value || '').trim();
        if (inp) inp.value = '';
        if (val) runCommand(val);
      });
    };

    const pushLine = (text, cls = '') => {
      termLog.push({ text, cls });
      if (termLog.length > 220) termLog.shift();
    };

    const runCommand = async (raw) => {
      haptic('light');
      termHistory.push(raw);
      pushLine(`$ ${raw}`, 'cmd');
      const parts = raw.match(/(?:[^\s"]+|"[^"]*")+/g) || [];
      const cmd = (parts[0] || '').toLowerCase();
      const args = parts.slice(1).map((a) => a.replace(/^"|"$/g, ''));

      if (cmd === 'clear' || cmd === 'cls') {
        termLog = [];
        paint();
        return;
      }
      if (cmd === 'help') {
        pushLine([
          'Available Commands:',
          '  help              Show this command list',
          '  projects          List all workspace projects',
          '  use <project>     Switch active project',
          '  pwd               Show active project path',
          '  ls                List files & sizes in project',
          '  cat <file>        Print file content',
          '  touch <file>      Create empty file',
          '  mkdir <folder>    Create folder',
          '  rm <path>         Delete file or folder',
          '  grep <query>      Search text across project',
          '  info              Show project stats',
          '  audit             Run static deploy audit',
          '  serve             Start localhost preview',
          '  build             Open APK Builder',
          '  clear             Clear terminal output'
        ].join('\n'));
      } else if (cmd === 'projects') {
        const res = await call('listProjects');
        const list = res.ok && Array.isArray(res.projects) ? res.projects : [];
        pushLine(list.length ? list.map((p) => `${p.name === currentProj ? '*' : ' '} ${p.name}  (${p.template || 'base'})`).join('\n') : 'No projects found.', list.length ? 'ok' : 'dim');
      } else if (cmd === 'use') {
        const target = args.join(' ');
        if (!target) pushLine('Usage: use <projectName>', 'err');
        else {
          const res = await call('getProjectDetails', { name: target });
          if (res.ok) { currentProj = target; pushLine(`Switched to WA Builder Project/${currentProj}`, 'ok'); }
          else pushLine(res.error || `Project "${target}" not found.`, 'err');
        }
      } else if (cmd === 'pwd') {
        pushLine(currentProj ? `/WA Builder Project/${currentProj}` : '/WA Builder Project');
      } else if (cmd === 'serve') {
        if (!currentProj) pushLine('No active project.', 'err');
        else { window.WANav.navigate('preview', { projectName: currentProj, entryPath: 'index.html' }); return; }
      } else if (cmd === 'build') {
        window.WANav.navigate('apkbuilder', { projectName: currentProj });
        return;
      } else if (!currentProj) {
        pushLine('No active project. Run "projects" then "use <name>".', 'err');
      } else if (cmd === 'ls' || cmd === 'dir') {
        const res = await call('getProjectDetails', { name: currentProj });
        if (!res.ok) pushLine(res.error || 'Failed to list files.', 'err');
        else {
          const files = res.files || [];
          if (!files.length) pushLine('(empty project)', 'dim');
          else pushLine(files.map((f) => f.isDirectory ? `DIR   ${f.path}/` : `FILE  ${f.path}  (${formatBytes(f.sizeBytes || 0)})`).join('\n'));
        }
      } else if (cmd === 'cat') {
        if (!args[0]) pushLine('Usage: cat <relative-path>', 'err');
        else {
          const res = await call('readFile', { projectName: currentProj, path: args[0], encoding: 'UTF-8' });
          if (!res.ok) pushLine(res.error || 'Could not read file.', 'err');
          else if (res.binary) pushLine(`${args[0]} is a binary file.`, 'dim');
          else pushLine((res.content || '').slice(0, 6000) || '(empty file)');
        }
      } else if (cmd === 'touch') {
        if (!args[0]) pushLine('Usage: touch <filename>', 'err');
        else {
          const p = args[0].replace(/^\/+/, '');
          const slash = p.lastIndexOf('/');
          const parentPath = slash >= 0 ? p.slice(0, slash) : '';
          const fileName = slash >= 0 ? p.slice(slash + 1) : p;
          const res = await call('createFile', { projectName: currentProj, parentPath, fileName, content: '', overwrite: false });
          pushLine(res.ok ? `Created ${p}` : (res.error || 'Create failed.'), res.ok ? 'ok' : 'err');
        }
      } else if (cmd === 'mkdir') {
        if (!args[0]) pushLine('Usage: mkdir <folder>', 'err');
        else {
          const p = args[0].replace(/^\/+|\/+$/g, '');
          const slash = p.lastIndexOf('/');
          const parentPath = slash >= 0 ? p.slice(0, slash) : '';
          const folderName = slash >= 0 ? p.slice(slash + 1) : p;
          const res = await call('createFolder', { projectName: currentProj, parentPath, folderName });
          pushLine(res.ok ? `Created folder ${p}/` : (res.error || 'mkdir failed.'), res.ok ? 'ok' : 'err');
        }
      } else if (cmd === 'rm') {
        if (!args[0]) pushLine('Usage: rm <relative-path>', 'err');
        else {
          const res = await call('deleteItems', { projectName: currentProj, paths: [args[0]] });
          pushLine(res.ok ? `Deleted ${args[0]}` : (res.error || 'Delete failed.'), res.ok ? 'ok' : 'err');
        }
      } else if (cmd === 'grep') {
        const q = args.join(' ');
        if (!q) pushLine('Usage: grep <search-text>', 'err');
        else {
          const res = await call('searchProject', { projectName: currentProj, query: q });
          if (!res.ok) pushLine(res.error || 'Search failed.', 'err');
          else {
            const matches = res.results || res.matches || [];
            if (!matches.length) pushLine(`No matches for "${q}".`, 'dim');
            else pushLine(matches.slice(0, 30).map((m) => `${m.path}:${m.line || 1}  ${String(m.preview || m.snippet || '').trim()}`).join('\n'), 'ok');
          }
        }
      } else if (cmd === 'info') {
        const res = await call('getProjectDetails', { name: currentProj });
        if (!res.ok) pushLine(res.error || 'Error.', 'err');
        else {
          const files = (res.files || []).filter((f) => !f.isDirectory);
          const total = files.reduce((a, f) => a + (Number(f.sizeBytes) || 0), 0);
          pushLine(`Project: ${currentProj}\nFiles: ${files.length}\nSize: ${formatBytes(total)}\nTemplate: ${res.project?.template || 'base'}`, 'ok');
        }
      } else if (cmd === 'audit') {
        const res = await call('auditStaticSite', { projectName: currentProj, outputFolder: '' });
        if (!res.ok) pushLine(res.error || 'Audit failed.', 'err');
        else {
          pushLine([
            `index.html: ${res.hasIndexHtml ? 'FOUND' : 'MISSING'}`,
            `Files: ${res.fileCount} (${formatBytes(res.totalBytes)})`,
            `Missing refs: ${(res.missingRefs || []).length}`,
            `Root-absolute refs: ${(res.absoluteRefs || []).length}`,
            `PHP files: ${res.phpFileCount || 0}`
          ].join('\n'), res.hasIndexHtml ? 'ok' : 'err');
        }
      } else {
        pushLine(`Unknown command "${cmd}". Type "help" for available commands.`, 'err');
      }
      paint();
    };

    paint();
  }

  /* =========================================================
     2. REGEX TESTER MODAL
     ========================================================= */
  function openRegexModal() {
    openModal({
      title: 'Regex Tester',
      variant: 'sheet',
      bodyHtml: `
        <div style="display:flex;gap:8px;margin-bottom:8px;">
          <input id="rxPat" class="text-input" style="flex:1;font-family:var(--font-mono);font-size:13px;" value="\\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}\\b" placeholder="Pattern">
          <input id="rxFlags" class="text-input" style="width:68px;font-family:var(--font-mono);font-size:13px;" value="gi" placeholder="Flags">
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
          <button type="button" class="chip" data-rx-pre="email" style="min-height:28px;font-size:11px;">Email</button>
          <button type="button" class="chip" data-rx-pre="url" style="min-height:28px;font-size:11px;">URL</button>
          <button type="button" class="chip" data-rx-pre="hex" style="min-height:28px;font-size:11px;">Hex Color</button>
          <button type="button" class="chip" data-rx-pre="num" style="min-height:28px;font-size:11px;">Numbers</button>
        </div>
        <textarea id="rxText" class="hw-textarea" style="min-height:90px;margin-bottom:10px;">Contact: hello@wabuilder.dev or support@example.com
Theme: #00D1FF, #2563EB | Version 2.4 | https://nihad.gt.tc</textarea>
        <div class="pro-tool-card" style="padding:12px;margin-bottom:6px;">
          <div style="font-size:11px;font-weight:700;color:var(--text-muted);margin-bottom:6px;" id="rxMeta">Matches</div>
          <div id="rxOut" style="font-family:var(--font-mono);font-size:12px;line-height:1.65;white-space:pre-wrap;word-break:break-word;"></div>
        </div>
      `,
      onMount(el) {
        const pat = el.querySelector('#rxPat');
        const flg = el.querySelector('#rxFlags');
        const txt = el.querySelector('#rxText');
        const out = el.querySelector('#rxOut');
        const meta = el.querySelector('#rxMeta');

        const evalRx = () => {
          const p = pat.value;
          const f = flg.value.replace(/[^gimsuy]/g, '');
          const s = txt.value;
          if (!p) { out.textContent = s; meta.textContent = '0 matches'; return; }
          try {
            const re = new RegExp(p, f.includes('g') ? f : f + 'g');
            let html = '';
            let last = 0;
            let count = 0;
            let m;
            while ((m = re.exec(s)) !== null && count < 100) {
              html += escapeHtml(s.slice(last, m.index));
              html += `<mark class="regex-hl">${escapeHtml(m[0])}</mark>`;
              last = m.index + m[0].length;
              count++;
              if (m[0].length === 0) re.lastIndex++;
            }
            html += escapeHtml(s.slice(last));
            out.innerHTML = html;
            meta.textContent = `${count} match${count === 1 ? '' : 'es'} found`;
            meta.style.color = count > 0 ? 'var(--success)' : 'var(--text-muted)';
          } catch (e) {
            out.textContent = e.message;
            meta.textContent = 'Invalid pattern';
            meta.style.color = 'var(--danger)';
          }
        };

        const presets = {
          email: '\\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}\\b',
          url: 'https?://[^\\s]+',
          hex: '#(?:[0-9a-fA-F]{3}){1,2}\\b',
          num: '\\b\\d+(?:\\.\\d+)?\\b'
        };
        el.querySelectorAll('[data-rx-pre]').forEach((btn) => {
          btn.addEventListener('click', () => {
            pat.value = presets[btn.getAttribute('data-rx-pre')];
            evalRx();
          });
        });
        [pat, flg, txt].forEach((node) => node.addEventListener('input', evalRx));
        evalRx();
      }
    });
  }

  /* =========================================================
     3. JSON FORMATTER / VALIDATOR / MINIFIER
     ========================================================= */
  function openJsonModal() {
    openModal({
      title: 'JSON Formatter & Validator',
      variant: 'sheet',
      bodyHtml: `
        <textarea id="jsnIn" class="hw-textarea" style="min-height:140px;font-family:var(--font-mono);font-size:12px;" placeholder='{"name":"WA Builder","version":1}'>{"app":"WA Builder Studio","author":"NIHAD AHMED","offline":true,"features":["IDE","Preview","APK Builder"]}</textarea>
        <div id="jsnStatus" style="font-size:12px;margin:8px 0;color:var(--text-muted);">Paste JSON to format, minify, or validate.</div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;">
          <button type="button" class="btn btn-primary btn-sm" id="jsnFmt">Beautify</button>
          <button type="button" class="btn btn-secondary btn-sm" id="jsnMin">Minify</button>
          <button type="button" class="btn btn-secondary btn-sm" id="jsnCopy">${svg('copy', 14)}<span>Copy</span></button>
        </div>
      `,
      onMount(el) {
        const ta = el.querySelector('#jsnIn');
        const st = el.querySelector('#jsnStatus');
        const run = (indent) => {
          try {
            const before = ta.value.length;
            const parsed = JSON.parse(ta.value);
            ta.value = JSON.stringify(parsed, null, indent);
            const after = ta.value.length;
            st.textContent = `Valid JSON • ${before} → ${after} chars`;
            st.style.color = 'var(--success)';
          } catch (e) {
            st.textContent = `Invalid JSON: ${e.message}`;
            st.style.color = 'var(--danger)';
          }
        };
        el.querySelector('#jsnFmt')?.addEventListener('click', () => run(2));
        el.querySelector('#jsnMin')?.addEventListener('click', () => run(0));
        el.querySelector('#jsnCopy')?.addEventListener('click', () => copyText(ta.value, 'JSON copied!'));
      }
    });
  }

  /* =========================================================
     4. BASE64 & URL ENCODER/DECODER
     ========================================================= */
  function openEncoderModal() {
    openModal({
      title: 'Base64 & URL Encoder',
      variant: 'sheet',
      bodyHtml: `
        <textarea id="encIn" class="hw-textarea" style="min-height:90px;margin-bottom:10px;" placeholder="Enter text...">WA Builder Studio by NIHAD AHMED</textarea>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">
          <button type="button" class="btn btn-primary btn-sm" id="encB64">Base64 Encode</button>
          <button type="button" class="btn btn-secondary btn-sm" id="decB64">Base64 Decode</button>
          <button type="button" class="btn btn-secondary btn-sm" id="encUrl">URL Encode</button>
          <button type="button" class="btn btn-secondary btn-sm" id="decUrl">URL Decode</button>
        </div>
        <textarea id="encOut" class="hw-textarea" style="min-height:80px;" readonly placeholder="Output..."></textarea>
        <button type="button" class="btn btn-secondary btn-sm" id="encCopy" style="width:100%;margin-top:8px;">${svg('copy', 14)}<span>Copy Output</span></button>
      `,
      onMount(el) {
        const inp = el.querySelector('#encIn');
        const out = el.querySelector('#encOut');
        el.querySelector('#encB64')?.addEventListener('click', () => {
          try {
            const bytes = new TextEncoder().encode(inp.value);
            let bin = '';
            bytes.forEach((b) => { bin += String.fromCharCode(b); });
            out.value = btoa(bin);
          } catch (e) { toast(e.message); }
        });
        el.querySelector('#decB64')?.addEventListener('click', () => {
          try {
            const bin = atob(inp.value.trim());
            const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
            out.value = new TextDecoder().decode(bytes);
          } catch (_e) { toast('Invalid Base64 string.'); }
        });
        el.querySelector('#encUrl')?.addEventListener('click', () => { out.value = encodeURIComponent(inp.value); });
        el.querySelector('#decUrl')?.addEventListener('click', () => {
          try { out.value = decodeURIComponent(inp.value); } catch (_e) { toast('Invalid URL encoding.'); }
        });
        el.querySelector('#encCopy')?.addEventListener('click', () => copyText(out.value));
      }
    });
  }

  /* =========================================================
     5. CSS BOX SHADOW & GLASSMORPHISM LAB
     ========================================================= */
  function openShadowModal() {
    openModal({
      title: 'Box Shadow & Glass Lab',
      variant: 'sheet',
      bodyHtml: `
        <div class="shadow-stage"><div class="shadow-box" id="shBox">Preview</div></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;font-size:11.5px;margin-bottom:10px;">
          <label>X Offset <span id="shXVal">0px</span><input id="shX" class="pro-range" type="range" min="-40" max="40" value="0"></label>
          <label>Y Offset <span id="shYVal">14px</span><input id="shY" class="pro-range" type="range" min="-40" max="40" value="14"></label>
          <label>Blur <span id="shBVal">32px</span><input id="shB" class="pro-range" type="range" min="0" max="80" value="32"></label>
          <label>Spread <span id="shSVal">0px</span><input id="shS" class="pro-range" type="range" min="-20" max="30" value="0"></label>
          <label>Opacity <span id="shOVal">0.45</span><input id="shO" class="pro-range" type="range" min="5" max="95" value="45"></label>
          <label>Glass Blur <span id="shGVal">12px</span><input id="shG" class="pro-range" type="range" min="0" max="24" value="12"></label>
        </div>
        <pre id="shCss" class="code-preview" style="font-size:11.5px;margin-bottom:10px;"></pre>
        <button type="button" class="btn btn-primary btn-sm" id="shCopy" style="width:100%;">${svg('copy', 15)}<span>Copy CSS</span></button>
      `,
      onMount(el) {
        const box = el.querySelector('#shBox');
        const cssOut = el.querySelector('#shCss');
        const upd = () => {
          const x = el.querySelector('#shX').value;
          const y = el.querySelector('#shY').value;
          const b = el.querySelector('#shB').value;
          const s = el.querySelector('#shS').value;
          const o = (Number(el.querySelector('#shO').value) / 100).toFixed(2);
          const g = el.querySelector('#shG').value;
          el.querySelector('#shXVal').textContent = `${x}px`;
          el.querySelector('#shYVal').textContent = `${y}px`;
          el.querySelector('#shBVal').textContent = `${b}px`;
          el.querySelector('#shSVal').textContent = `${s}px`;
          el.querySelector('#shOVal').textContent = o;
          el.querySelector('#shGVal').textContent = `${g}px`;
          const shadow = `${x}px ${y}px ${b}px ${s}px rgba(0, 209, 255, ${o})`;
          box.style.boxShadow = shadow;
          box.style.backdropFilter = `blur(${g}px)`;
          box.style.background = `rgba(19, 40, 77, ${(0.35 + (Number(g) / 60)).toFixed(2)})`;
          cssOut.textContent = `box-shadow: ${shadow};\nbackground: rgba(19, 40, 77, 0.55);\nbackdrop-filter: blur(${g}px);\nborder: 1px solid rgba(255, 255, 255, 0.16);`;
        };
        el.querySelectorAll('input[type="range"]').forEach((r) => r.addEventListener('input', upd));
        el.querySelector('#shCopy')?.addEventListener('click', () => copyText(cssOut.textContent, 'CSS copied!'));
        upd();
      }
    });
  }

  /* =========================================================
     6. CSS FLEXBOX PLAYGROUND
     ========================================================= */
  function openFlexboxModal() {
    openModal({
      title: 'CSS Flexbox Playground',
      variant: 'sheet',
      bodyHtml: `
        <div class="flex-stage" id="fxStage">
          <div class="flex-box">1</div>
          <div class="flex-box">2</div>
          <div class="flex-box">3</div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">
          <select id="fxDir" class="text-input" style="font-size:12px;">
            <option value="row">row</option>
            <option value="row-reverse">row-reverse</option>
            <option value="column">column</option>
          </select>
          <select id="fxJust" class="text-input" style="font-size:12px;">
            <option value="flex-start">flex-start</option>
            <option value="center" selected>center</option>
            <option value="flex-end">flex-end</option>
            <option value="space-between">space-between</option>
            <option value="space-around">space-around</option>
          </select>
          <select id="fxAlign" class="text-input" style="font-size:12px;">
            <option value="stretch">stretch</option>
            <option value="center" selected>center</option>
            <option value="flex-start">flex-start</option>
            <option value="flex-end">flex-end</option>
          </select>
          <input id="fxGap" class="text-input" type="number" min="0" max="40" value="10" style="font-size:12px;" placeholder="Gap px">
        </div>
        <pre id="fxCss" class="code-preview" style="font-size:11.5px;margin-bottom:10px;"></pre>
        <button type="button" class="btn btn-primary btn-sm" id="fxCopy" style="width:100%;">${svg('copy', 15)}<span>Copy Flex CSS</span></button>
      `,
      onMount(el) {
        const stage = el.querySelector('#fxStage');
        const out = el.querySelector('#fxCss');
        const upd = () => {
          const dir = el.querySelector('#fxDir').value;
          const just = el.querySelector('#fxJust').value;
          const align = el.querySelector('#fxAlign').value;
          const gap = Math.max(0, Number(el.querySelector('#fxGap').value) || 0);
          stage.style.flexDirection = dir;
          stage.style.justifyContent = just;
          stage.style.alignItems = align;
          stage.style.gap = `${gap}px`;
          out.textContent = `display: flex;\nflex-direction: ${dir};\njustify-content: ${just};\nalign-items: ${align};\ngap: ${gap}px;`;
        };
        ['#fxDir', '#fxJust', '#fxAlign', '#fxGap'].forEach((id) => el.querySelector(id)?.addEventListener('input', upd));
        el.querySelector('#fxCopy')?.addEventListener('click', () => copyText(out.textContent, 'Flexbox CSS copied!'));
        upd();
      }
    });
  }

  /* =========================================================
     7. REAL OFFLINE QR CODE GENERATOR MODAL
     ========================================================= */
  function openQrModal(initialText = '') {
    const startVal = initialText || window.WAPreview?.getServerUrl?.() || 'https://nihad.gt.tc';
    openModal({
      title: 'Offline QR Code Generator',
      variant: 'sheet',
      bodyHtml: `
        <div class="qr-wrap"><canvas id="qrCanvas" width="220" height="220"></canvas></div>
        <div class="field">
          <label class="field-label" for="qrInput">Text or URL (up to 106 chars, EC-M)</label>
          <input id="qrInput" class="text-input" type="text" maxlength="106" value="${escapeHtml(startVal)}" style="font-family:var(--font-mono);font-size:12.5px;">
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button type="button" class="btn btn-primary btn-sm" id="qrGenBtn">Generate</button>
          <button type="button" class="btn btn-secondary btn-sm" id="qrCopyBtn">${svg('copy', 14)}<span>Copy Text</span></button>
        </div>
        <p style="font-size:11px;color:var(--text-muted);margin-top:8px;text-align:center;">
          Encoded 100% offline using ISO/IEC 18004 byte-mode QR with Reed-Solomon error correction.
        </p>
      `,
      onMount(el) {
        const canvas = el.querySelector('#qrCanvas');
        const inp = el.querySelector('#qrInput');
        const render = () => drawQRToCanvas(canvas, inp.value.trim() || 'WA Builder Studio');
        el.querySelector('#qrGenBtn')?.addEventListener('click', render);
        inp?.addEventListener('input', render);
        el.querySelector('#qrCopyBtn')?.addEventListener('click', () => copyText(inp.value));
        render();
      }
    });
  }

  /* =========================================================
     8. SEO / META & OPENGRAPH GENERATOR
     ========================================================= */
  function openSeoModal() {
    openModal({
      title: 'SEO Meta & OpenGraph Generator',
      variant: 'sheet',
      bodyHtml: `
        <div class="field"><label class="field-label">Page Title</label><input id="seoTitle" class="text-input" value="My Website — WA Builder"></div>
        <div class="field"><label class="field-label">Description</label><input id="seoDesc" class="text-input" value="Built fast on Android with WA Builder Studio."></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <div class="field"><label class="field-label">Theme Color</label><input id="seoColor" class="text-input" value="#0A162C"></div>
          <div class="field"><label class="field-label">Author</label><input id="seoAuthor" class="text-input" value="NIHAD AHMED"></div>
        </div>
        <pre id="seoOut" class="code-preview" style="font-size:11px;margin-bottom:10px;max-height:170px;overflow:auto;"></pre>
        <button type="button" class="btn btn-primary btn-sm" id="seoCopy" style="width:100%;">${svg('copy', 15)}<span>Copy &lt;head&gt; Tags</span></button>
      `,
      onMount(el) {
        const out = el.querySelector('#seoOut');
        const upd = () => {
          const t = escapeHtml(el.querySelector('#seoTitle').value);
          const d = escapeHtml(el.querySelector('#seoDesc').value);
          const c = escapeHtml(el.querySelector('#seoColor').value);
          const a = escapeHtml(el.querySelector('#seoAuthor').value);
          out.textContent = `<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${t}</title>
<meta name="description" content="${d}">
<meta name="author" content="${a}">
<meta name="theme-color" content="${c}">
<meta property="og:title" content="${t}">
<meta property="og:description" content="${d}">
<meta property="og:type" content="website">
<meta name="twitter:card" content="summary_large_image">`;
        };
        ['#seoTitle', '#seoDesc', '#seoColor', '#seoAuthor'].forEach((id) => el.querySelector(id)?.addEventListener('input', upd));
        el.querySelector('#seoCopy')?.addEventListener('click', () => copyText(out.textContent, 'Meta tags copied!'));
        upd();
      }
    });
  }

  /* =========================================================
     9. OFFLINE WEB DOCS & CHEATSHEET
     ========================================================= */
  const DOCS = [
    { cat: 'HTML5', title: 'Semantic Page Skeleton', code: '<header>, <nav>, <main>\n  <section><article>...</article></section>\n</main>\n<footer>...</footer>' },
    { cat: 'HTML5', title: 'Responsive Viewport Meta', code: '<meta name="viewport" content="width=device-width, initial-scale=1">' },
    { cat: 'CSS3', title: 'Responsive Auto Grid', code: 'display: grid;\ngrid-template-columns: repeat(auto-fit, minmax(220px, 1fr));\ngap: 16px;' },
    { cat: 'CSS3', title: 'Flexbox Center', code: 'display: flex;\nalign-items: center;\njustify-content: center;' },
    { cat: 'CSS3', title: 'Glassmorphism Card', code: 'background: rgba(255,255,255,0.08);\nbackdrop-filter: blur(12px);\nborder: 1px solid rgba(255,255,255,0.16);' },
    { cat: 'JS ES6+', title: 'Fetch JSON Async/Await', code: 'const res = await fetch(url);\nconst data = await res.json();' },
    { cat: 'JS ES6+', title: 'DOM Click Listener', code: "document.querySelector('#btn')\n  .addEventListener('click', (e) => { ... });" },
    { cat: 'JS ES6+', title: 'LocalStorage Save/Load', code: "localStorage.setItem('k', JSON.stringify(obj));\nconst obj = JSON.parse(localStorage.getItem('k') || '{}');" },
    { cat: 'PHP', title: 'JSON API Response', code: "<?php\nheader('Content-Type: application/json');\necho json_encode(['ok' => true]);" },
    { cat: 'SQL', title: 'Select & Join', code: 'SELECT u.name, COUNT(p.id) AS total\nFROM users u\nLEFT JOIN posts p ON p.user_id = u.id\nGROUP BY u.id;' }
  ];

  function openDocsModal() {
    openModal({
      title: 'Offline Web Docs & Cheatsheet',
      variant: 'sheet',
      bodyHtml: `
        <input id="docSearch" class="text-input" placeholder="Search HTML, CSS, JS, PHP, SQL..." style="margin-bottom:10px;">
        <div id="docList" style="max-height:55vh;overflow-y:auto;"></div>
      `,
      onMount(el) {
        const listEl = el.querySelector('#docList');
        const render = (q = '') => {
          const needle = q.toLowerCase().trim();
          const items = DOCS.filter((d) => !needle || d.cat.toLowerCase().includes(needle) || d.title.toLowerCase().includes(needle) || d.code.toLowerCase().includes(needle));
          listEl.innerHTML = items.map((d, i) => `
            <div class="doc-card">
              <div class="doc-card-head">
                <strong style="font-size:13px;">${escapeHtml(d.title)}</strong>
                <span class="ed-lang-pill">${escapeHtml(d.cat)}</span>
              </div>
              <pre>${escapeHtml(d.code)}</pre>
              <button type="button" class="btn btn-secondary btn-sm" style="margin-top:6px;min-height:30px;" data-copy-doc="${i}">${svg('copy', 13)}<span>Copy</span></button>
            </div>
          `).join('') || '<div style="text-align:center;color:var(--text-muted);padding:18px;">No matching docs.</div>';
          listEl.querySelectorAll('[data-copy-doc]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const item = items[Number(btn.getAttribute('data-copy-doc'))];
              if (item) copyText(item.code, 'Snippet copied!');
            });
          });
        };
        el.querySelector('#docSearch')?.addEventListener('input', (e) => render(e.target.value));
        render('');
      }
    });
  }

  window.WADevToolsPro = {
    openRegexModal,
    openJsonModal,
    openEncoderModal,
    openShadowModal,
    openFlexboxModal,
    openQrModal,
    openSeoModal,
    openDocsModal
  };

  window.WANav.register('terminal', renderTerminal);
})();
