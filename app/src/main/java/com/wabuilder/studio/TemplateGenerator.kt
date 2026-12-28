package com.wabuilder.studio

import android.net.Uri
import org.json.JSONObject

object TemplateGenerator {

  data class TemplateSpec(
    val id: String,
    val label: String,
    val shortDescription: String,
    val offlineReady: Boolean,
    val requiresDepsNote: String? = null
  )

  val templates = listOf(
    TemplateSpec(
      id = "base",
      label = "Landing Page",
      shortDescription = "Clean HTML5 website template with index.html, CSS, and JavaScript.",
      offlineReady = true
    ),
    TemplateSpec(
      id = "portfolio",
      label = "Portfolio Pro",
      shortDescription = "Modern developer portfolio with dark/light theme toggle, work grid, skills, and contact form.",
      offlineReady = true
    ),
    TemplateSpec(
      id = "dashboard",
      label = "Analytics Dashboard",
      shortDescription = "SaaS KPI dashboard with interactive Canvas trend chart, date ranges, and activity table.",
      offlineReady = true
    ),
    TemplateSpec(
      id = "ecommerce",
      label = "Store & Cart",
      shortDescription = "Mobile storefront with category filters, product grid, and live slide-out shopping cart.",
      offlineReady = true
    ),
    TemplateSpec(
      id = "calculator",
      label = "Calculator App",
      shortDescription = "Sleek dark calculator web app ready to package directly as a signed Android APK.",
      offlineReady = true
    ),
    TemplateSpec(
      id = "todo",
      label = "Task Manager",
      shortDescription = "Offline-first todo & task app backed by LocalStorage with status filters.",
      offlineReady = true
    ),
    TemplateSpec(
      id = "game",
      label = "Snake Pro Game",
      shortDescription = "60fps HTML5 Canvas arcade game with touch D-pad controls and persistent high score.",
      offlineReady = true
    ),
    TemplateSpec(
      id = "linkbio",
      label = "Link-in-Bio",
      shortDescription = "Glassmorphic creator bio & social hub page with native share support.",
      offlineReady = true
    ),
    TemplateSpec(
      id = "php",
      label = "PHP Starter",
      shortDescription = "PHP website starter with index.php, CSS, and JS (requires external host for PHP runtime).",
      offlineReady = true
    ),
    TemplateSpec(
      id = "bootstrap",
      label = "Bootstrap Grid",
      shortDescription = "Structured layout prepared for Bootstrap 5 styling and components.",
      offlineReady = false,
      requiresDepsNote = "Framework bundle (Bootstrap CSS/JS) is not bundled offline. Add local files to assets/ or connect a CDN later."
    ),
    TemplateSpec(
      id = "material",
      label = "MDUI Cards",
      shortDescription = "Material Design UI token architecture and card layout structure.",
      offlineReady = false,
      requiresDepsNote = "Full MDUI library package must be added locally or via CDN later. Base CSS tokens are included offline."
    ),
    TemplateSpec(
      id = "vue",
      label = "Vue3 App",
      shortDescription = "Organized Vue 3 application structure with component entry files.",
      offlineReady = false,
      requiresDepsNote = "Vue 3 runtime/tooling dependencies are not pre-installed offline. Install via npm/CDN before running Vue syntax."
    ),
    TemplateSpec(
      id = "threejs",
      label = "Three.js 3D",
      shortDescription = "3D canvas starter structure prepared for Three.js scenes.",
      offlineReady = false,
      requiresDepsNote = "Three.js module package is not bundled offline. Install Three.js locally or reference a CDN when online."
    )
  )

  fun findSpec(templateId: String): TemplateSpec {
    return templates.firstOrNull { it.id == templateId } ?: templates.first()
  }

  fun populateProject(
    storage: StorageManager,
    treeUri: Uri,
    projectDocId: String,
    projectName: String,
    templateId: String,
    iconId: String,
    description: String,
    createdAt: Long
  ): Boolean {
    val spec = findSpec(templateId)
    val safeTitle = escapeHtml(projectName)
    val assetsDocId = storage.ensureDirectory(treeUri, projectDocId, "assets") ?: return false

    // Add a tiny placeholder readme inside assets so folder stays informative
    storage.writeTextFile(
      treeUri,
      assetsDocId,
      ".keep",
      "Place images, icons, fonts, and media files inside this folder.\n",
      "text/plain"
    )

    val ok = when (spec.id) {
      "portfolio", "dashboard", "ecommerce", "calculator", "todo", "game", "linkbio" ->
        ExtraTemplates.writeTemplate(spec.id, storage, treeUri, projectDocId, safeTitle)
      "base" -> writeBaseTemplate(storage, treeUri, projectDocId, safeTitle)
      "php" -> writePhpTemplate(storage, treeUri, projectDocId, safeTitle)
      "blank" -> writeBlankTemplate(storage, treeUri, projectDocId, safeTitle)
      "html_starter" -> writeHtmlStarterTemplate(storage, treeUri, projectDocId, safeTitle, description)
      "bootstrap" -> writeBootstrapStructure(storage, treeUri, projectDocId, safeTitle)
      "material" -> writeMaterialStructure(storage, treeUri, projectDocId, safeTitle)
      "vue" -> writeVueStructure(storage, treeUri, projectDocId, safeTitle)
      "threejs" -> writeThreeJsStructure(storage, treeUri, projectDocId, safeTitle)
      else -> writeBaseTemplate(storage, treeUri, projectDocId, safeTitle)
    }

    if (!ok) return false

    val entryFile = if (spec.id == "php") "index.php" else "index.html"
    val metadata = JSONObject().apply {
      put("schemaVersion", 1)
      put("name", projectName)
      put("description", description.ifBlank { spec.shortDescription })
      put("icon", iconId)
      put("template", spec.id)
      put("templateLabel", spec.label)
      put("offlineReady", spec.offlineReady)
      put("entryFile", entryFile)
      put("createdAt", createdAt)
      put("updatedAt", createdAt)
      put("createdWith", "WA Builder Studio 1.0.0")
    }
    return storage.writeTextFile(
      treeUri,
      projectDocId,
      "project.json",
      metadata.toString(2),
      "application/json"
    ) != null
  }

  private fun writeBaseTemplate(
    storage: StorageManager,
    treeUri: Uri,
    dirId: String,
    safeTitle: String
  ): Boolean {
    val html = """
<!doctype html>
<html>
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" id="viewport" content="width=device-width, initial-scale=1">
    <title>$safeTitle</title>
  </head>
  <body>
    <div>
      Hello World!
    </div>
  </body>
</html>
""".trimIndent() + "\n"
    return storage.writeTextFile(treeUri, dirId, "index.html", html, "text/html") != null
  }

  private fun writePhpTemplate(
    storage: StorageManager,
    treeUri: Uri,
    dirId: String,
    safeTitle: String
  ): Boolean {
    val php = """
<!doctype html>
<html>
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" id="viewport" content="width=device-width, initial-scale=1">
    <title>$safeTitle</title>
  </head>
  <body>
    <?php
      echo "<div>Hello World from PHP!</div>";
    ?>
  </body>
</html>
""".trimIndent() + "\n"
    val indexHtml = """
<!doctype html>
<html>
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" id="viewport" content="width=device-width, initial-scale=1">
    <title>$safeTitle</title>
  </head>
  <body>
    <h3>$safeTitle</h3>
    <p>Edit <code>index.php</code> directly in the editor. Note: server-side PHP execution requires an external PHP runtime (not bundled in this build).</p>
  </body>
</html>
""".trimIndent() + "\n"
    return storage.writeTextFile(treeUri, dirId, "index.php", php, "text/plain") != null &&
      storage.writeTextFile(treeUri, dirId, "index.html", indexHtml, "text/html") != null
  }

  private fun writeBlankTemplate(
    storage: StorageManager,
    treeUri: Uri,
    dirId: String,
    safeTitle: String
  ): Boolean {
    val html = """
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>$safeTitle</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <main class="container">
    <h1>$safeTitle</h1>
    <p>Start editing index.html, style.css, and script.js to build your website.</p>
  </main>
  <script src="script.js"></script>
</body>
</html>
""".trimIndent() + "\n"

    val css = """
:root {
  color-scheme: light dark;
  --bg: #f8fafc;
  --fg: #0f172a;
  --muted: #64748b;
  --accent: #1d4ed8;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  background: var(--bg);
  color: var(--fg);
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 24px;
}

.container {
  max-width: 560px;
  text-align: center;
}

h1 {
  font-size: 2rem;
  letter-spacing: -0.02em;
  margin-bottom: 12px;
}

p {
  color: var(--muted);
  line-height: 1.6;
}
""".trimIndent() + "\n"

    val js = """
document.addEventListener('DOMContentLoaded', () => {
  console.log('$safeTitle initialized');
});
""".trimIndent() + "\n"

    return storage.writeTextFile(treeUri, dirId, "index.html", html, "text/html") != null &&
      storage.writeTextFile(treeUri, dirId, "style.css", css, "text/css") != null &&
      storage.writeTextFile(treeUri, dirId, "script.js", js, "application/javascript") != null
  }

  private fun writeHtmlStarterTemplate(
    storage: StorageManager,
    treeUri: Uri,
    dirId: String,
    safeTitle: String,
    description: String
  ): Boolean {
    val safeDesc = escapeHtml(
      description.ifBlank { "A responsive, offline-ready starter built in WA Builder Studio." }
    )
    val html = """
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>$safeTitle</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <header class="topbar">
    <div class="brand">$safeTitle</div>
    <button id="themeToggle" class="btn-ghost" type="button" aria-label="Toggle theme">Theme</button>
  </header>

  <main class="page">
    <section class="hero">
      <span class="badge">HTML Starter</span>
      <h1>Build crisp mobile-first web experiences.</h1>
      <p>$safeDesc</p>
      <div class="actions">
        <button id="countBtn" class="btn-primary" type="button">Clicks: 0</button>
        <a class="btn-outline" href="#features">Explore</a>
      </div>
    </section>

    <section id="features" class="grid">
      <article class="card">
        <h2>Semantic HTML5</h2>
        <p>Clean structure optimized for accessibility, search, and responsive layouts.</p>
      </article>
      <article class="card">
        <h2>Modern CSS Variables</h2>
        <p>Consistent spacing, crisp contrast, and automatic light/dark palette switching.</p>
      </article>
      <article class="card">
        <h2>Vanilla JavaScript</h2>
        <p>Zero external dependencies required so your page opens fast offline.</p>
      </article>
    </section>
  </main>

  <footer class="footer">
    Created with WA Builder Studio
  </footer>
  <script src="script.js"></script>
</body>
</html>
""".trimIndent() + "\n"

    val css = """
:root {
  --bg: #f8fafc;
  --surface: #ffffff;
  --text: #0f172a;
  --muted: #475569;
  --border: #e2e8f0;
  --primary: #1d4ed8;
  --primary-fg: #ffffff;
  --shadow: 0 8px 24px rgba(15, 23, 42, 0.06);
}

[data-theme="dark"] {
  --bg: #0b1120;
  --surface: #131c31;
  --text: #f1f5f9;
  --muted: #94a3b8;
  --border: #23304a;
  --primary: #3b82f6;
  --primary-fg: #0b1120;
  --shadow: 0 12px 30px rgba(0, 0, 0, 0.35);
}

* { box-sizing: border-box; margin: 0; padding: 0; }

body {
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  background: var(--bg);
  color: var(--text);
  line-height: 1.6;
  min-height: 100vh;
  transition: background 0.25s ease, color 0.25s ease;
}

.topbar {
  max-width: 980px;
  margin: 0 auto;
  padding: 20px 20px 8px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.brand { font-weight: 700; font-size: 1.05rem; letter-spacing: -0.01em; }

.page { max-width: 980px; margin: 0 auto; padding: 36px 20px 48px; }

.hero {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 24px;
  padding: 36px 28px;
  box-shadow: var(--shadow);
}

.badge {
  display: inline-block;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--primary);
  background: rgba(29, 78, 216, 0.1);
  padding: 6px 12px;
  border-radius: 999px;
  margin-bottom: 16px;
}

h1 { font-size: clamp(1.75rem, 4vw, 2.5rem); line-height: 1.2; letter-spacing: -0.03em; margin-bottom: 14px; }
.hero p { color: var(--muted); max-width: 580px; margin-bottom: 24px; }

.actions { display: flex; flex-wrap: wrap; gap: 12px; }

button, .btn-outline {
  font: inherit;
  font-weight: 600;
  border-radius: 12px;
  padding: 11px 18px;
  cursor: pointer;
  text-decoration: none;
  transition: transform 0.15s ease, opacity 0.15s ease;
}

button:active, .btn-outline:active { transform: scale(0.97); }
.btn-primary { background: var(--primary); color: var(--primary-fg); border: none; }
.btn-outline { border: 1px solid var(--border); color: var(--text); background: transparent; }
.btn-ghost { border: 1px solid var(--border); background: var(--surface); color: var(--text); padding: 8px 14px; }

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
  margin-top: 24px;
}

.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 20px;
  padding: 22px;
}

.card h2 { font-size: 1.05rem; margin-bottom: 8px; }
.card p { color: var(--muted); font-size: 0.94rem; }

.footer {
  text-align: center;
  color: var(--muted);
  font-size: 0.85rem;
  padding: 24px 20px 40px;
}
""".trimIndent() + "\n"

    val js = """
(() => {
  let count = 0;
  const countBtn = document.getElementById('countBtn');
  const themeToggle = document.getElementById('themeToggle');

  countBtn?.addEventListener('click', () => {
    count += 1;
    countBtn.textContent = 'Clicks: ' + count;
  });

  themeToggle?.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
  });
})();
""".trimIndent() + "\n"

    return storage.writeTextFile(treeUri, dirId, "index.html", html, "text/html") != null &&
      storage.writeTextFile(treeUri, dirId, "style.css", css, "text/css") != null &&
      storage.writeTextFile(treeUri, dirId, "script.js", js, "application/javascript") != null
  }

  private fun writeBootstrapStructure(
    storage: StorageManager,
    treeUri: Uri,
    dirId: String,
    safeTitle: String
  ): Boolean {
    val cssDir = storage.ensureDirectory(treeUri, dirId, "css") ?: return false
    val jsDir = storage.ensureDirectory(treeUri, dirId, "js") ?: return false

    val html = """
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>$safeTitle</title>
  <!-- Add local Bootstrap CSS under css/bootstrap.min.css or CDN link when online -->
  <link rel="stylesheet" href="css/custom.css">
</head>
<body>
  <main class="container py-5">
    <div class="starter-panel">
      <p class="eyebrow">Bootstrap Starter Structure</p>
      <h1>$safeTitle</h1>
      <p class="lead">
        This project contains a Bootstrap-ready folder layout. Install Bootstrap CSS/JS locally
        in <code>css/</code> and <code>js/</code> (or link a CDN) to enable full Bootstrap components.
      </p>
    </div>
  </main>
  <script src="js/app.js"></script>
</body>
</html>
""".trimIndent() + "\n"

    val css = """
/* Custom styles layered over Bootstrap once added */
body {
  font-family: system-ui, -apple-system, sans-serif;
  background: #f8fafc;
  color: #0f172a;
  margin: 0;
  padding: 24px;
}
.starter-panel {
  max-width: 680px;
  margin: 40px auto;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 20px;
  padding: 32px;
}
.eyebrow { color: #6d28d9; font-weight: 600; font-size: 0.85rem; margin-bottom: 8px; }
.lead { color: #475569; line-height: 1.6; }
""".trimIndent() + "\n"

    val readme = """
# $safeTitle (Bootstrap Starter)

Folder structure prepared for Bootstrap 5.

## Next Step (Dependency Required)
Bootstrap CSS/JS is NOT bundled inside the app offline.
To activate full Bootstrap styles:
1. Download `bootstrap.min.css` into `css/`.
2. Download `bootstrap.bundle.min.js` into `js/`.
3. Reference both files in `index.html`.
""".trimIndent() + "\n"

    return storage.writeTextFile(treeUri, dirId, "index.html", html, "text/html") != null &&
      storage.writeTextFile(treeUri, cssDir, "custom.css", css, "text/css") != null &&
      storage.writeTextFile(treeUri, jsDir, "app.js", "console.log('Bootstrap starter ready');\n", "application/javascript") != null &&
      storage.writeTextFile(treeUri, dirId, "README.md", readme, "text/plain") != null
  }

  private fun writeMaterialStructure(
    storage: StorageManager,
    treeUri: Uri,
    dirId: String,
    safeTitle: String
  ): Boolean {
    val cssDir = storage.ensureDirectory(treeUri, dirId, "css") ?: return false
    val jsDir = storage.ensureDirectory(treeUri, dirId, "js") ?: return false

    val html = """
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>$safeTitle</title>
  <link rel="stylesheet" href="css/tokens.css">
  <link rel="stylesheet" href="css/components.css">
</head>
<body>
  <main class="m3-surface">
    <span class="m3-chip">Material Design Starter</span>
    <h1>$safeTitle</h1>
    <p>Token-based Material layout ready for local MDUI or Material Web components.</p>
  </main>
  <script src="js/app.js"></script>
</body>
</html>
""".trimIndent() + "\n"

    val tokens = """
:root {
  --md-sys-color-primary: #1d4ed8;
  --md-sys-color-surface: #ffffff;
  --md-sys-color-background: #f4f6fb;
  --md-sys-color-on-surface: #0f172a;
  --md-sys-color-outline: #dbe3ef;
}
""".trimIndent() + "\n"

    val components = """
body {
  font-family: system-ui, -apple-system, sans-serif;
  background: var(--md-sys-color-background);
  color: var(--md-sys-color-on-surface);
  margin: 0;
  padding: 24px;
}
.m3-surface {
  max-width: 640px;
  margin: 40px auto;
  background: var(--md-sys-color-surface);
  border: 1px solid var(--md-sys-color-outline);
  border-radius: 24px;
  padding: 32px;
}
.m3-chip {
  display: inline-block;
  padding: 6px 14px;
  border-radius: 999px;
  background: rgba(29, 78, 216, 0.1);
  color: var(--md-sys-color-primary);
  font-size: 0.8rem;
  font-weight: 600;
}
""".trimIndent() + "\n"

    val readme = """
# $safeTitle (Material Design Starter)

Base Material color tokens and card structure are ready offline.

## Dependency Note
External Material Web / MDUI packages are not bundled offline.
Add your preferred Material CSS/JS bundle into `assets/` or link via CDN later.
""".trimIndent() + "\n"

    return storage.writeTextFile(treeUri, dirId, "index.html", html, "text/html") != null &&
      storage.writeTextFile(treeUri, cssDir, "tokens.css", tokens, "text/css") != null &&
      storage.writeTextFile(treeUri, cssDir, "components.css", components, "text/css") != null &&
      storage.writeTextFile(treeUri, jsDir, "app.js", "console.log('Material starter ready');\n", "application/javascript") != null &&
      storage.writeTextFile(treeUri, dirId, "README.md", readme, "text/plain") != null
  }

  private fun writeVueStructure(
    storage: StorageManager,
    treeUri: Uri,
    dirId: String,
    safeTitle: String
  ): Boolean {
    val srcDir = storage.ensureDirectory(treeUri, dirId, "src") ?: return false

    val html = """
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>$safeTitle</title>
  <link rel="stylesheet" href="src/style.css">
</head>
<body>
  <div id="app">
    <h1>$safeTitle</h1>
    <p>Vue 3 project structure initialized. Add the Vue 3 runtime before using reactive SFC/runtime APIs.</p>
  </div>
  <script type="module" src="src/main.js"></script>
</body>
</html>
""".trimIndent() + "\n"

    val pkg = JSONObject().apply {
      put("name", safeTitle.lowercase().replace(Regex("[^a-z0-9]+"), "-").trim('-').ifBlank { "vue-app" })
      put("version", "0.1.0")
      put("private", true)
      put("dependencies", JSONObject().put("vue", "^3.5.0"))
    }.toString(2) + "\n"

    val mainJs = """
// Entry point prepared for Vue 3 (requires vue runtime package or local ESM bundle)
console.log('$safeTitle Vue structure ready');
""".trimIndent() + "\n"

    val css = "body { font-family: system-ui, sans-serif; padding: 32px; background: #f8fafc; color: #0f172a; }\n"

    val readme = """
# $safeTitle (Vue Starter)

## Dependency Note
Vue 3 runtime dependencies are NOT pre-installed offline.
To run full Vue 3 components, install dependencies via Node.js (`npm install`) or add a local `vue.esm-browser.prod.js` file inside `assets/`.
""".trimIndent() + "\n"

    return storage.writeTextFile(treeUri, dirId, "index.html", html, "text/html") != null &&
      storage.writeTextFile(treeUri, dirId, "package.json", pkg, "application/json") != null &&
      storage.writeTextFile(treeUri, srcDir, "main.js", mainJs, "application/javascript") != null &&
      storage.writeTextFile(treeUri, srcDir, "style.css", css, "text/css") != null &&
      storage.writeTextFile(treeUri, dirId, "README.md", readme, "text/plain") != null
  }

  private fun writeThreeJsStructure(
    storage: StorageManager,
    treeUri: Uri,
    dirId: String,
    safeTitle: String
  ): Boolean {
    val srcDir = storage.ensureDirectory(treeUri, dirId, "src") ?: return false

    val html = """
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>$safeTitle</title>
  <link rel="stylesheet" href="src/style.css">
</head>
<body>
  <div class="overlay">
    <h1>$safeTitle</h1>
    <p>Three.js starter structure ready. Add the Three.js library locally or via CDN to render WebGL scenes.</p>
  </div>
  <canvas id="scene"></canvas>
  <script type="module" src="src/scene.js"></script>
</body>
</html>
""".trimIndent() + "\n"

    val pkg = JSONObject().apply {
      put("name", safeTitle.lowercase().replace(Regex("[^a-z0-9]+"), "-").trim('-').ifBlank { "three-scene" })
      put("version", "0.1.0")
      put("private", true)
      put("dependencies", JSONObject().put("three", "^0.170.0"))
    }.toString(2) + "\n"

    val sceneJs = """
// Entry file prepared for Three.js WebGL scene setup
// Once Three.js is installed, import * as THREE from 'three';
const canvas = document.getElementById('scene');
if (canvas) {
  console.log('Three.js canvas element ready:', canvas.id);
}
""".trimIndent() + "\n"

    val css = "html, body { margin: 0; height: 100%; font-family: system-ui, sans-serif; background: #0b1120; color: #f8fafc; }\n.overlay { position: fixed; top: 24px; left: 24px; max-width: 420px; }\n#scene { display: block; width: 100%; height: 100%; }\n"

    val readme = """
# $safeTitle (Three.js Starter)

## Dependency Note
The Three.js module is NOT bundled offline.
Add `three.module.min.js` to `assets/` or run `npm install` in a desktop environment to enable 3D rendering.
""".trimIndent() + "\n"

    return storage.writeTextFile(treeUri, dirId, "index.html", html, "text/html") != null &&
      storage.writeTextFile(treeUri, dirId, "package.json", pkg, "application/json") != null &&
      storage.writeTextFile(treeUri, srcDir, "scene.js", sceneJs, "application/javascript") != null &&
      storage.writeTextFile(treeUri, srcDir, "style.css", css, "text/css") != null &&
      storage.writeTextFile(treeUri, dirId, "README.md", readme, "text/plain") != null
  }

  private fun escapeHtml(input: String): String {
    return input
      .replace("&", "&amp;")
      .replace("<", "&lt;")
      .replace(">", "&gt;")
      .replace("\"", "&quot;")
      .replace("'", "&#39;")
  }
}
