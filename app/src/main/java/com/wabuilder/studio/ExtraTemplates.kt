package com.wabuilder.studio

import android.net.Uri

/**
 * Rich, 100% offline-ready starter templates for WA Builder Studio.
 * Zero CDN dependencies — every layout runs immediately on 127.0.0.1 and inside built APKs.
 */
object ExtraTemplates {

  fun writeTemplate(
    templateId: String,
    storage: StorageManager,
    treeUri: Uri,
    projectDocId: String,
    safeTitle: String
  ): Boolean {
    return when (templateId) {
      "portfolio" -> writePortfolio(storage, treeUri, projectDocId, safeTitle)
      "dashboard" -> writeDashboard(storage, treeUri, projectDocId, safeTitle)
      "ecommerce" -> writeEcommerce(storage, treeUri, projectDocId, safeTitle)
      "calculator" -> writeCalculator(storage, treeUri, projectDocId, safeTitle)
      "todo" -> writeTodoApp(storage, treeUri, projectDocId, safeTitle)
      "game" -> writeArcadeGame(storage, treeUri, projectDocId, safeTitle)
      "linkbio" -> writeLinkBio(storage, treeUri, projectDocId, safeTitle)
      else -> false
    }
  }

  private fun writeFiles(
    storage: StorageManager,
    treeUri: Uri,
    projectDocId: String,
    html: String,
    css: String,
    js: String
  ): Boolean {
    val h = storage.writeTextFile(treeUri, projectDocId, "index.html", html, "text/html") != null
    val c = storage.writeTextFile(treeUri, projectDocId, "style.css", css, "text/css") != null
    val j = storage.writeTextFile(treeUri, projectDocId, "script.js", js, "application/javascript") != null
    return h && c && j
  }

  private fun writePortfolio(storage: StorageManager, treeUri: Uri, dir: String, title: String): Boolean {
    val html = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>$title — Portfolio</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <header class="nav">
    <a class="brand" href="#top">$title</a>
    <nav class="links">
      <a href="#work">Work</a>
      <a href="#skills">Skills</a>
      <a href="#contact">Contact</a>
      <button id="themeBtn" type="button" aria-label="Toggle theme">Theme</button>
    </nav>
  </header>
  <main id="top">
    <section class="hero">
      <span class="pill">Available for Projects</span>
      <h1>Designing sharp, fast web &amp; mobile experiences.</h1>
      <p>Full-stack developer building responsive products, design systems, and Android WebView applications.</p>
      <div class="cta-row">
        <a href="#work" class="btn primary">View Projects</a>
        <a href="#contact" class="btn ghost">Get in Touch</a>
      </div>
    </section>
    <section id="work" class="section">
      <h2>Selected Work</h2>
      <div class="grid" id="projectGrid"></div>
    </section>
    <section id="skills" class="section">
      <h2>Core Stack</h2>
      <div class="tags" id="skillTags"></div>
    </section>
    <section id="contact" class="section contact">
      <h2>Start a Conversation</h2>
      <form id="contactForm">
        <input type="text" placeholder="Your name" required>
        <input type="email" placeholder="you@domain.com" required>
        <textarea rows="4" placeholder="Tell me about your project..." required></textarea>
        <button type="submit" class="btn primary">Send Message</button>
      </form>
      <p id="formStatus" class="status"></p>
    </section>
  </main>
  <footer>Built with WA Builder Studio</footer>
  <script src="script.js"></script>
</body>
</html>
"""
    val css = """:root {
  --bg: #070d1b; --card: #10192d; --line: rgba(148,163,184,.18);
  --text: #f1f5f9; --sub: #94a3b8; --accent: #00d1ff;
}
body.light {
  --bg: #f4f7fb; --card: #ffffff; --line: rgba(15,23,42,.1);
  --text: #0f172a; --sub: #475569; --accent: #0284c7;
}
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: system-ui, -apple-system, sans-serif; background: var(--bg); color: var(--text); line-height: 1.6; }
.nav { display: flex; align-items: center; justify-content: space-between; padding: 16px 20px; border-bottom: 1px solid var(--line); position: sticky; top: 0; backdrop-filter: blur(12px); background: color-mix(in srgb, var(--bg) 82%, transparent); }
.brand { font-weight: 800; color: var(--text); text-decoration: none; font-size: 17px; }
.links { display: flex; align-items: center; gap: 14px; font-size: 13.5px; }
.links a { color: var(--sub); text-decoration: none; font-weight: 600; }
#themeBtn { background: var(--card); color: var(--text); border: 1px solid var(--line); border-radius: 999px; padding: 6px 12px; font-size: 12px; font-weight: 700; cursor: pointer; }
main { max-width: 960px; margin: 0 auto; padding: 24px 20px; }
.hero { padding: 48px 0 36px; }
.pill { display: inline-block; padding: 5px 12px; border-radius: 999px; background: color-mix(in srgb, var(--accent) 16%, transparent); color: var(--accent); font-size: 12px; font-weight: 700; margin-bottom: 16px; }
.hero h1 { font-size: clamp(28px, 6vw, 48px); line-height: 1.12; letter-spacing: -0.03em; margin-bottom: 14px; }
.hero p { color: var(--sub); max-width: 560px; margin-bottom: 22px; }
.cta-row { display: flex; gap: 10px; flex-wrap: wrap; }
.btn { display: inline-flex; align-items: center; justify-content: center; padding: 12px 20px; border-radius: 12px; font-weight: 700; font-size: 14px; text-decoration: none; border: none; cursor: pointer; }
.btn.primary { background: var(--accent); color: #031528; }
.btn.ghost { background: var(--card); color: var(--text); border: 1px solid var(--line); }
.section { padding: 32px 0; }
.section h2 { font-size: 20px; margin-bottom: 16px; letter-spacing: -0.01em; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 14px; }
.card { background: var(--card); border: 1px solid var(--line); border-radius: 16px; padding: 18px; }
.card h3 { font-size: 16px; margin-bottom: 6px; }
.card p { font-size: 13.5px; color: var(--sub); margin-bottom: 10px; }
.tag { display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 11.5px; font-weight: 600; background: color-mix(in srgb, var(--accent) 14%, transparent); color: var(--accent); margin: 3px 4px 0 0; }
.tags { display: flex; flex-wrap: wrap; gap: 8px; }
form { display: grid; gap: 10px; max-width: 520px; }
input, textarea { width: 100%; padding: 12px 14px; border-radius: 12px; background: var(--card); border: 1px solid var(--line); color: var(--text); font: inherit; }
.status { margin-top: 8px; color: #10b981; font-weight: 600; font-size: 13px; }
footer { text-align: center; padding: 28px 16px; color: var(--sub); font-size: 12.5px; border-top: 1px solid var(--line); margin-top: 24px; }
"""
    val js = """const projects = [
  { title: 'Analytics Suite', desc: 'Responsive SaaS telemetry dashboard with crisp SVG charts.', tech: ['HTML5', 'CSS Grid', 'Canvas'] },
  { title: 'Commerce Mobile', desc: 'Fast mobile storefront featuring live cart calculations.', tech: ['JavaScript', 'LocalStorage', 'PWA'] },
  { title: 'Design System Kit', desc: 'Accessible tokens, switches, sheets, and form primitives.', tech: ['CSS Vars', 'A11y', 'SVG'] }
];
const skills = ['HTML5', 'CSS3', 'JavaScript ES2024', 'TypeScript', 'PHP', 'SQL', 'Responsive UI', 'Android WebView', 'Git', 'REST APIs'];

const grid = document.getElementById('projectGrid');
grid.innerHTML = projects.map(p => `
  <article class="card">
    <h3>${'$'}{p.title}</h3>
    <p>${'$'}{p.desc}</p>
    <div>${'$'}{p.tech.map(t => `<span class="tag">${'$'}{t}</span>`).join('')}</div>
  </article>
`).join('');

document.getElementById('skillTags').innerHTML = skills.map(s => `<span class="tag">${'$'}{s}</span>`).join('');
document.getElementById('themeBtn').addEventListener('click', () => document.body.classList.toggle('light'));
document.getElementById('contactForm').addEventListener('submit', (e) => {
  e.preventDefault();
  document.getElementById('formStatus').textContent = 'Message prepared! Connect your backend endpoint to send emails.';
  e.target.reset();
});
"""
    return writeFiles(storage, treeUri, dir, html, css, js)
  }

  private fun writeDashboard(storage: StorageManager, treeUri: Uri, dir: String, title: String): Boolean {
    val html = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>$title — Analytics</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <div class="shell">
    <header class="topbar">
      <div>
        <h1>$title</h1>
        <p class="sub">Live Workspace Overview</p>
      </div>
      <select id="rangeSel">
        <option value="7">Last 7 Days</option>
        <option value="30">Last 30 Days</option>
        <option value="90">Last 90 Days</option>
      </select>
    </header>
    <section class="kpis" id="kpiGrid"></section>
    <section class="panel">
      <div class="panel-head">
        <h2>Revenue Trend</h2>
        <span class="badge" id="rangeBadge">7D</span>
      </div>
      <canvas id="trendChart" width="640" height="220"></canvas>
    </section>
    <section class="panel">
      <div class="panel-head"><h2>Recent Activity</h2></div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Item</th><th>Status</th><th>Value</th></tr></thead>
          <tbody id="activityBody"></tbody>
        </table>
      </div>
    </section>
  </div>
  <script src="script.js"></script>
</body>
</html>
"""
    val css = """* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: system-ui, sans-serif; background: #060b17; color: #f1f5f9; padding: 16px; }
.shell { max-width: 960px; margin: 0 auto; display: grid; gap: 14px; }
.topbar { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
h1 { font-size: 20px; font-weight: 800; }
.sub { color: #94a3b8; font-size: 12.5px; }
select { background: #111b31; color: #f1f5f9; border: 1px solid rgba(148,163,184,.2); border-radius: 10px; padding: 8px 12px; font-weight: 600; }
.kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(145px, 1fr)); gap: 10px; }
.kpi { background: #0d1629; border: 1px solid rgba(148,163,184,.16); border-radius: 14px; padding: 14px; }
.kpi-label { font-size: 11.5px; color: #94a3b8; text-transform: uppercase; letter-spacing: .04em; }
.kpi-val { font-size: 22px; font-weight: 800; margin: 4px 0; font-variant-numeric: tabular-nums; }
.kpi-delta { font-size: 12px; font-weight: 700; color: #10b981; }
.panel { background: #0d1629; border: 1px solid rgba(148,163,184,.16); border-radius: 16px; padding: 16px; }
.panel-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
.panel-head h2 { font-size: 15px; }
.badge { background: rgba(0,209,255,.15); color: #00d1ff; padding: 3px 9px; border-radius: 999px; font-size: 11px; font-weight: 800; }
canvas { width: 100%; height: auto; display: block; }
.table-wrap { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-size: 13px; }
th, td { padding: 10px 8px; text-align: left; border-bottom: 1px solid rgba(148,163,184,.12); }
th { color: #94a3b8; font-size: 11px; text-transform: uppercase; }
.ok { color: #10b981; font-weight: 700; }
"""
    val js = """const DATA = {
  '7': { kpis: [['Revenue','$12,480','+14.2%'],['Users','1,842','+8.4%'],['Orders','312','+11.9%'],['Conversion','4.8%','+0.6%']], pts: [22,38,31,49,44,62,74] },
  '30': { kpis: [['Revenue','$48,920','+18.1%'],['Users','7,410','+12.3%'],['Orders','1,248','+9.7%'],['Conversion','5.1%','+0.9%']], pts: [28,34,42,39,55,58,70,66,81,76,88,94] },
  '90': { kpis: [['Revenue','$142,300','+24.6%'],['Users','21,900','+19.2%'],['Orders','3,890','+16.5%'],['Conversion','5.4%','+1.2%']], pts: [18,24,33,40,46,52,58,64,71,78,86,96] }
};
const rows = [
  ['Starter Plan Checkout','Completed','$49.00'],
  ['Pro Bundle Upgrade','Completed','$129.00'],
  ['Template License','Completed','$24.00'],
  ['Enterprise Seat','Active','$299.00']
];
document.getElementById('activityBody').innerHTML = rows.map(r => `<tr><td>${'$'}{r[0]}</td><td class="ok">${'$'}{r[1]}</td><td>${'$'}{r[2]}</td></tr>`).join('');

function render(range) {
  const d = DATA[range] || DATA['7'];
  document.getElementById('rangeBadge').textContent = range + 'D';
  document.getElementById('kpiGrid').innerHTML = d.kpis.map(([l,v,dl]) => `<div class="kpi"><div class="kpi-label">${'$'}{l}</div><div class="kpi-val">${'$'}{v}</div><div class="kpi-delta">${'$'}{dl}</div></div>`).join('');
  const c = document.getElementById('trendChart'), ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);
  const pad = 26, w = c.width - pad * 2, h = c.height - pad * 2, max = Math.max(...d.pts, 1);
  ctx.strokeStyle = 'rgba(148,163,184,0.16)';
  for (let i = 0; i <= 4; i++) {
    const y = pad + (h / 4) * i;
    ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(c.width - pad, y); ctx.stroke();
  }
  const grad = ctx.createLinearGradient(0, pad, 0, c.height - pad);
  grad.addColorStop(0, 'rgba(0,209,255,0.34)'); grad.addColorStop(1, 'rgba(0,209,255,0)');
  ctx.beginPath();
  d.pts.forEach((p, i) => {
    const x = pad + (w / (d.pts.length - 1)) * i;
    const y = pad + h - (p / max) * h;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  });
  ctx.strokeStyle = '#00d1ff'; ctx.lineWidth = 3; ctx.stroke();
  ctx.lineTo(c.width - pad, c.height - pad); ctx.lineTo(pad, c.height - pad); ctx.closePath();
  ctx.fillStyle = grad; ctx.fill();
}
document.getElementById('rangeSel').addEventListener('change', (e) => render(e.target.value));
render('7');
"""
    return writeFiles(storage, treeUri, dir, html, css, js)
  }

  private fun writeEcommerce(storage: StorageManager, treeUri: Uri, dir: String, title: String): Boolean {
    val html = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>$title — Store</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <header class="hdr">
    <strong>$title</strong>
    <button id="cartBtn" class="cart-btn" type="button">Cart (<span id="cartCount">0</span>)</button>
  </header>
  <div class="filters" id="catBar"></div>
  <main class="grid" id="prodGrid"></main>
  <aside id="cartDrawer" class="drawer hidden">
    <div class="drawer-head"><h2>Your Cart</h2><button id="closeCart" type="button">&times;</button></div>
    <div id="cartItems" class="drawer-body"></div>
    <div class="drawer-foot">
      <div class="total-row"><span>Total</span><strong id="cartTotal">$0.00</strong></div>
      <button id="checkoutBtn" class="buy-btn" type="button">Checkout</button>
    </div>
  </aside>
  <script src="script.js"></script>
</body>
</html>
"""
    val css = """* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: system-ui, sans-serif; background: #070d1b; color: #f8fafc; }
.hdr { display: flex; justify-content: space-between; align-items: center; padding: 14px 18px; background: #0d1629; border-bottom: 1px solid rgba(148,163,184,.16); position: sticky; top: 0; }
.cart-btn { background: #00d1ff; color: #031528; border: none; padding: 8px 14px; border-radius: 999px; font-weight: 800; font-size: 13px; cursor: pointer; }
.filters { display: flex; gap: 8px; padding: 12px 16px; overflow-x: auto; }
.chip { background: #111c33; color: #94a3b8; border: 1px solid rgba(148,163,184,.18); padding: 7px 14px; border-radius: 999px; font-size: 12.5px; font-weight: 700; cursor: pointer; white-space: nowrap; }
.chip.active { background: rgba(0,209,255,.16); border-color: #00d1ff; color: #00d1ff; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; padding: 0 16px 24px; }
.prod { background: #0d1629; border: 1px solid rgba(148,163,184,.16); border-radius: 16px; overflow: hidden; display: flex; flex-direction: column; }
.thumb { height: 110px; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 13px; letter-spacing: .06em; color: rgba(255,255,255,.92); }
.pbody { padding: 12px; flex: 1; display: flex; flex-direction: column; gap: 6px; }
.price { color: #00d1ff; font-weight: 800; }
.add { margin-top: auto; background: #1d4ed8; color: #fff; border: none; border-radius: 10px; padding: 9px; font-weight: 700; cursor: pointer; }
.drawer { position: fixed; inset: 0 0 0 auto; width: min(340px, 92vw); background: #0d1629; border-left: 1px solid rgba(148,163,184,.2); display: flex; flex-direction: column; z-index: 50; }
.drawer.hidden { display: none; }
.drawer-head, .drawer-foot { padding: 16px; border-bottom: 1px solid rgba(148,163,184,.15); display: flex; justify-content: space-between; align-items: center; }
.drawer-foot { border-top: 1px solid rgba(148,163,184,.15); border-bottom: none; flex-direction: column; gap: 10px; align-items: stretch; }
.drawer-head button { background: none; border: none; color: #fff; font-size: 26px; cursor: pointer; }
.drawer-body { flex: 1; overflow-y: auto; padding: 12px 16px; }
.crow { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid rgba(148,163,184,.1); font-size: 13.5px; }
.total-row { display: flex; justify-content: space-between; font-size: 16px; }
.buy-btn { background: #10b981; color: #022c22; border: none; border-radius: 12px; padding: 12px; font-weight: 800; cursor: pointer; }
"""
    val js = """const PRODUCTS = [
  { id: 1, name: 'Studio Headphones', cat: 'Audio', price: 149, bg: 'linear-gradient(135deg,#0284c7,#1d4ed8)' },
  { id: 2, name: 'Mech Keyboard', cat: 'Desk', price: 119, bg: 'linear-gradient(135deg,#6366f1,#4338ca)' },
  { id: 3, name: 'USB-C Hub Pro', cat: 'Desk', price: 69, bg: 'linear-gradient(135deg,#0f766e,#0d9488)' },
  { id: 4, name: 'Portable DAC', cat: 'Audio', price: 89, bg: 'linear-gradient(135deg,#be185d,#7e22ce)' }
];
let cat = 'All', cart = [];
const cats = ['All', 'Audio', 'Desk'];
function render() {
  document.getElementById('catBar').innerHTML = cats.map(c => `<button class="chip ${'$'}{c === cat ? 'active' : ''}" data-c="${'$'}{c}">${'$'}{c}</button>`).join('');
  document.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { cat = b.dataset.c; render(); });
  const list = cat === 'All' ? PRODUCTS : PRODUCTS.filter(p => p.cat === cat);
  document.getElementById('prodGrid').innerHTML = list.map(p => `
    <div class="prod">
      <div class="thumb" style="background:${'$'}{p.bg}">${'$'}{p.cat.toUpperCase()}</div>
      <div class="pbody"><strong>${'$'}{p.name}</strong><span class="price">${'$'}${'$'}{p.price}.00</span><button class="add" data-add="${'$'}{p.id}">Add to Cart</button></div>
    </div>`).join('');
  document.querySelectorAll('[data-add]').forEach(b => b.onclick = () => {
    const prod = PRODUCTS.find(x => x.id === Number(b.dataset.add));
    if (prod) cart.push(prod);
    updateCart();
  });
}
function updateCart() {
  document.getElementById('cartCount').textContent = cart.length;
  const total = cart.reduce((s, p) => s + p.price, 0);
  document.getElementById('cartTotal').textContent = '$' + total.toFixed(2);
  document.getElementById('cartItems').innerHTML = cart.length
    ? cart.map((p, i) => `<div class="crow"><span>${'$'}{p.name}</span><span>${'$'}${'$'}{p.price} <button data-rm="${'$'}{i}" style="color:#f43f5e;background:none;border:none;cursor:pointer;">&times;</button></span></div>`).join('')
    : '<p style="color:#94a3b8">Cart is empty.</p>';
  document.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { cart.splice(Number(b.dataset.rm), 1); updateCart(); });
}
document.getElementById('cartBtn').onclick = () => document.getElementById('cartDrawer').classList.remove('hidden');
document.getElementById('closeCart').onclick = () => document.getElementById('cartDrawer').classList.add('hidden');
document.getElementById('checkoutBtn').onclick = () => { if (cart.length) { alert('Demo order ready: ' + cart.length + ' item(s)'); cart = []; updateCart(); } };
render(); updateCart();
"""
    return writeFiles(storage, treeUri, dir, html, css, js)
  }

  private fun writeCalculator(storage: StorageManager, treeUri: Uri, dir: String, title: String): Boolean {
    val html = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>$title — Calculator</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <main class="calc">
    <div class="display">
      <div id="expr" class="expr"></div>
      <div id="out" class="out">0</div>
    </div>
    <div class="keys" id="keys"></div>
  </main>
  <script src="script.js"></script>
</body>
</html>
"""
    val css = """* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: system-ui, sans-serif; background: #050a14; color: #f8fafc; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 16px; }
.calc { width: 100%; max-width: 360px; background: #0d1629; border: 1px solid rgba(148,163,184,.18); border-radius: 26px; padding: 18px; box-shadow: 0 24px 60px rgba(0,0,0,.5); }
.display { padding: 20px 10px; text-align: right; min-height: 106px; display: flex; flex-direction: column; justify-content: flex-end; }
.expr { font-size: 14px; color: #94a3b8; min-height: 20px; }
.out { font-size: 42px; font-weight: 800; font-variant-numeric: tabular-nums; overflow: hidden; text-overflow: ellipsis; }
.keys { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
button { height: 62px; border-radius: 16px; border: none; font-size: 20px; font-weight: 700; cursor: pointer; background: #16233d; color: #f1f5f9; }
button:active { transform: scale(.95); }
button.op { background: rgba(0,209,255,.16); color: #00d1ff; }
button.eq { background: linear-gradient(135deg,#00d1ff,#2563eb); color: #031528; grid-column: span 2; }
button.fn { background: #1f2e4d; color: #fbbf24; }
"""
    val js = """const layout = ['C','DEL','%','/','7','8','9','*','4','5','6','-','1','2','3','+','0','.','='];
let buf = '0', expr = '';
const out = document.getElementById('out'), ex = document.getElementById('expr');
const keys = document.getElementById('keys');
keys.innerHTML = layout.map(k => {
  const cls = k === '=' ? 'eq' : (['+','-','*','/','%'].includes(k) ? 'op' : (['C','DEL'].includes(k) ? 'fn' : ''));
  return `<button class="${'$'}{cls}" data-k="${'$'}{k}">${'$'}{k}</button>`;
}).join('');
keys.addEventListener('click', (e) => {
  const k = e.target.dataset?.k; if (!k) return;
  if (k === 'C') { buf = '0'; expr = ''; }
  else if (k === 'DEL') { buf = buf.length > 1 ? buf.slice(0, -1) : '0'; }
  else if (k === '=') {
    try {
      const safe = buf.replace(/[^0-9+\-*/.%()]/g, '');
      const val = Function('return (' + safe + ')')();
      expr = buf + ' =';
      buf = Number.isFinite(val) ? String(Number(val.toFixed(8))) : 'Error';
    } catch { buf = 'Error'; }
  } else {
    buf = (buf === '0' || buf === 'Error') && !['.','+','-','*','/','%'].includes(k) ? k : buf + k;
  }
  out.textContent = buf; ex.textContent = expr;
});
"""
    return writeFiles(storage, treeUri, dir, html, css, js)
  }

  private fun writeTodoApp(storage: StorageManager, treeUri: Uri, dir: String, title: String): Boolean {
    val html = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>$title — Tasks</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <main class="app">
    <h1>$title</h1>
    <p class="sub" id="summary">0 tasks remaining</p>
    <form id="addForm" class="add-row">
      <input id="taskIn" type="text" placeholder="Add a new task..." required>
      <button type="submit">Add</button>
    </form>
    <div class="filters">
      <button class="chip active" data-f="all">All</button>
      <button class="chip" data-f="active">Active</button>
      <button class="chip" data-f="done">Completed</button>
    </div>
    <ul id="list"></ul>
  </main>
  <script src="script.js"></script>
</body>
</html>
"""
    val css = """* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: system-ui, sans-serif; background: #060b17; color: #f1f5f9; padding: 20px 16px; }
.app { max-width: 560px; margin: 0 auto; }
h1 { font-size: 24px; font-weight: 800; }
.sub { color: #94a3b8; font-size: 13px; margin: 4px 0 18px; }
.add-row { display: flex; gap: 8px; margin-bottom: 14px; }
input { flex: 1; background: #0e182e; border: 1px solid rgba(148,163,184,.2); border-radius: 12px; padding: 12px 14px; color: #fff; font: inherit; }
button[type="submit"] { background: #00d1ff; color: #031528; border: none; border-radius: 12px; padding: 0 18px; font-weight: 800; cursor: pointer; }
.filters { display: flex; gap: 8px; margin-bottom: 14px; }
.chip { background: #0e182e; color: #94a3b8; border: 1px solid rgba(148,163,184,.16); border-radius: 999px; padding: 6px 14px; font-size: 12px; font-weight: 700; cursor: pointer; }
.chip.active { border-color: #00d1ff; color: #00d1ff; background: rgba(0,209,255,.12); }
ul { list-style: none; display: grid; gap: 8px; }
li { display: flex; align-items: center; gap: 10px; background: #0d1629; border: 1px solid rgba(148,163,184,.15); padding: 12px 14px; border-radius: 14px; }
li.done span { text-decoration: line-through; color: #64748b; }
li span { flex: 1; }
li button { background: none; border: none; color: #f43f5e; font-size: 18px; cursor: pointer; }
"""
    val js = """const KEY = 'wa_tasks_v1';
let tasks = JSON.parse(localStorage.getItem(KEY) || '[]');
let filter = 'all';
function save() { localStorage.setItem(KEY, JSON.stringify(tasks)); }
function render() {
  const activeCount = tasks.filter(t => !t.done).length;
  document.getElementById('summary').textContent = `${'$'}{activeCount} task${'$'}{activeCount === 1 ? '' : 's'} remaining`;
  const list = tasks.filter(t => filter === 'all' || (filter === 'done' ? t.done : !t.done));
  document.getElementById('list').innerHTML = list.map(t => `
    <li class="${'$'}{t.done ? 'done' : ''}">
      <input type="checkbox" ${'$'}{t.done ? 'checked' : ''} data-toggle="${'$'}{t.id}">
      <span>${'$'}{t.text.replace(/</g,'&lt;')}</span>
      <button data-del="${'$'}{t.id}" aria-label="Delete">&times;</button>
    </li>`).join('') || '<li style="color:#64748b;justify-content:center;">No tasks here.</li>';
}
document.getElementById('addForm').onsubmit = (e) => {
  e.preventDefault();
  const inp = document.getElementById('taskIn');
  tasks.unshift({ id: Date.now(), text: inp.value.trim(), done: false });
  inp.value = ''; save(); render();
};
document.getElementById('list').onclick = (e) => {
  if (e.target.dataset.toggle) {
    const t = tasks.find(x => x.id === Number(e.target.dataset.toggle));
    if (t) t.done = !t.done; save(); render();
  }
  if (e.target.dataset.del) {
    tasks = tasks.filter(x => x.id !== Number(e.target.dataset.del)); save(); render();
  }
};
document.querySelectorAll('.chip').forEach(c => c.onclick = () => {
  filter = c.dataset.f;
  document.querySelectorAll('.chip').forEach(x => x.classList.toggle('active', x === c));
  render();
});
render();
"""
    return writeFiles(storage, treeUri, dir, html, css, js)
  }

  private fun writeArcadeGame(storage: StorageManager, treeUri: Uri, dir: String, title: String): Boolean {
    val html = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no">
  <title>$title — Snake Pro</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <main class="wrap">
    <header><strong>$title</strong><span>Score: <b id="score">0</b> &bull; Best: <b id="best">0</b></span></header>
    <canvas id="game" width="320" height="320"></canvas>
    <div class="dpad">
      <div></div><button data-d="U">&#9650;</button><div></div>
      <button data-d="L">&#9664;</button><button id="restartBtn" class="mid">GO</button><button data-d="R">&#9654;</button>
      <div></div><button data-d="D">&#9660;</button><div></div>
    </div>
  </main>
  <script src="script.js"></script>
</body>
</html>
"""
    val css = """* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: system-ui, sans-serif; background: #050a14; color: #f8fafc; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 14px; }
.wrap { width: 100%; max-width: 348px; display: flex; flex-direction: column; gap: 14px; align-items: center; }
header { width: 100%; display: flex; justify-content: space-between; font-size: 14px; }
canvas { background: #0c172b; border: 2px solid rgba(0,209,255,.35); border-radius: 16px; width: 100%; max-width: 320px; height: auto; }
.dpad { display: grid; grid-template-columns: repeat(3, 62px); gap: 8px; }
.dpad button { height: 54px; border-radius: 14px; border: 1px solid rgba(148,163,184,.2); background: #12203b; color: #00d1ff; font-size: 18px; font-weight: 800; cursor: pointer; }
.dpad button.mid { background: #00d1ff; color: #031528; font-size: 14px; }
"""
    val js = """const c = document.getElementById('game'), ctx = c.getContext('2d');
const G = 16, S = c.width / G;
let snake, dir, food, score, timer, best = Number(localStorage.getItem('wa_snake_best') || 0);
document.getElementById('best').textContent = best;
function reset() {
  snake = [{x:8,y:8},{x:7,y:8},{x:6,y:8}]; dir = {x:1,y:0}; score = 0;
  document.getElementById('score').textContent = score;
  placeFood(); clearInterval(timer); timer = setInterval(tick, 130);
}
function placeFood() { food = { x: Math.floor(Math.random()*G), y: Math.floor(Math.random()*G) }; }
function tick() {
  const head = { x: (snake[0].x + dir.x + G) % G, y: (snake[0].y + dir.y + G) % G };
  if (snake.some(s => s.x === head.x && s.y === head.y)) { clearInterval(timer); return; }
  snake.unshift(head);
  if (head.x === food.x && head.y === food.y) {
    score += 10; document.getElementById('score').textContent = score;
    if (score > best) { best = score; localStorage.setItem('wa_snake_best', best); document.getElementById('best').textContent = best; }
    placeFood();
  } else snake.pop();
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#f43f5e'; ctx.beginPath(); ctx.arc(food.x*S+S/2, food.y*S+S/2, S/2.5, 0, Math.PI*2); ctx.fill();
  snake.forEach((s, i) => { ctx.fillStyle = i === 0 ? '#00d1ff' : '#10b981'; ctx.fillRect(s.x*S+2, s.y*S+2, S-4, S-4); });
}
document.querySelectorAll('[data-d]').forEach(b => b.onclick = () => {
  const d = b.dataset.d;
  if (d==='U' && dir.y===0) dir={x:0,y:-1};
  if (d==='D' && dir.y===0) dir={x:0,y:1};
  if (d==='L' && dir.x===0) dir={x:-1,y:0};
  if (d==='R' && dir.x===0) dir={x:1,y:0};
});
document.getElementById('restartBtn').onclick = reset;
reset();
"""
    return writeFiles(storage, treeUri, dir, html, css, js)
  }

  private fun writeLinkBio(storage: StorageManager, treeUri: Uri, dir: String, title: String): Boolean {
    val html = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>$title — Links</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <main class="card">
    <div class="avatar">${title.take(2).uppercase()}</div>
    <h1>$title</h1>
    <p class="bio">Creator, Developer &amp; Builder</p>
    <div class="links" id="linkList"></div>
    <button id="shareBtn" class="share">Share Profile</button>
  </main>
  <script src="script.js"></script>
</body>
</html>
"""
    val css = """* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: system-ui, sans-serif; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 20px; background: radial-gradient(circle at top, #132c5e, #050a14 70%); color: #f8fafc; }
.card { width: 100%; max-width: 390px; background: rgba(13,22,41,.8); backdrop-filter: blur(16px); border: 1px solid rgba(56,189,248,.25); border-radius: 26px; padding: 28px 20px; text-align: center; }
.avatar { width: 78px; height: 78px; border-radius: 50%; margin: 0 auto 12px; display: flex; align-items: center; justify-content: center; font-size: 26px; font-weight: 800; background: linear-gradient(135deg,#00d1ff,#2563eb); color: #031528; }
h1 { font-size: 22px; font-weight: 800; }
.bio { font-size: 13.5px; color: #94a3b8; margin: 4px 0 20px; }
.links { display: grid; gap: 10px; margin-bottom: 16px; }
.link { display: block; padding: 14px; border-radius: 14px; background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.12); color: #f8fafc; text-decoration: none; font-weight: 700; }
.share { width: 100%; padding: 12px; border-radius: 14px; border: none; background: #00d1ff; color: #031528; font-weight: 800; cursor: pointer; }
"""
    val js = """const LINKS = [
  { label: 'Official Website', url: 'https://nihad.gt.tc' },
  { label: 'GitHub Projects', url: 'https://github.com' },
  { label: 'Portfolio Showcase', url: '#portfolio' },
  { label: 'Contact & Inquiry', url: '#contact' }
];
document.getElementById('linkList').innerHTML = LINKS.map(l => `<a class="link" href="${'$'}{l.url}" target="_blank" rel="noopener">${'$'}{l.label}</a>`).join('');
document.getElementById('shareBtn').onclick = () => {
  if (navigator.share) navigator.share({ title: document.title, url: location.href }).catch(() => {});
  else alert('Link copied! ' + location.href);
};
"""
    return writeFiles(storage, treeUri, dir, html, css, js)
  }
}
