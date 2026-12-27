# WA Builder Studio

**Created & Developed by NIHAD AHMED**  
Website: [https://nihad.gt.tc](https://nihad.gt.tc)

**WA Builder Studio** is an offline-first, mobile-friendly Android Web Development IDE built with Kotlin, Android Storage Access Framework (SAF), CodeMirror 6, and a localhost static preview server.

---

## Key Features

- **Project Management (Part 1)**: Create website projects from starter templates (Blank, HTML Starter, Bootstrap/Material/Vue/Three.js structures), import folders or ZIP archives safely, rename, duplicate, delete, search, and sort.
- **Persistent SAF Storage**: All projects live as real files in your selected **`WA Builder Project`** directory (Internal Storage or SD Card via Android SAF), not inside temporary app cache.
- **CodeMirror 6 Code Editor (Part 2)**: Multi-tab editing with unsaved dot indicators, syntax highlighting (HTML, CSS, SCSS, JavaScript, TypeScript, JSON, XML, SVG, PHP, SQL, Markdown, YAML, TXT), line numbers, active line highlighting, code folding, bracket matching, find & replace, auto-indent, auto-close brackets/quotes/HTML tags, JSON formatting/validation, autosave, and live-updating light/dark editor themes.
- **Android Mobile Coding Toolbar**: Smooth scrolling shortcut bar above the keyboard (`< > / = " ' ( ) { } [ ] ; : . , ! & # $ _`, `Tab`, arrow navigation, Undo, Redo, Indent, Outdent, Search, Save) preserving editor focus with Gboard and other Android keyboards.
- **Advanced File Manager**: Expandable/collapsible folder tree, search, sort by Name/Type/Modified, multi-select, copy/move/paste, create file/folder, rename, duplicate, and delete with traversal and overwrite protections.
- **Live Website Preview Engine (Part 3)**: Real HTTP static server bound strictly to **`127.0.0.1`** (never exposed publicly), paired with an isolated secondary Android `WebView` with **zero native bridge exposure**. Supports responsive device presets (Mobile, Small, Large, Tablet, Desktop, Custom), portrait/landscape toggle, zoom controls, back/forward history, reload, fullscreen preview, and configurable auto-refresh on save.
- **Web Development Console**: Live stream of `console.log`, `console.info`, `console.warn`, `console.error`, JS errors, and HTTP 404/resource errors with level filters, timestamps, clear button, and tap-to-jump directly to the source file and line in the editor.
- **HTML/CSS/JS/JSON Tools & Global Search**: Undoable HTML/CSS/JS formatters, JSON pretty-print & minify, basic HTML/CSS/JS validators, interactive Color Picker & CSS Gradient Builder, Snippet & Boilerplate Library, and real project-wide filename/text search.
- **ZIP Export, Share & Backup/Restore**: Export clean website ZIPs (excluding internal `project.json` metadata by default) via Android SAF or Share Sheet (`FileProvider`). Safe ZIP import blocks path traversal, absolute paths, and oversized archives, and supports cancellation. Backups are stored persistently inside `WA Builder Project/_Backups/` with SHA-256 verification prefixes and safe restore into new unique folders.
- **Publishing & Deployment Center**: Runs real static readiness checks (`index.html`, broken relative links, root-absolute `/...` paths, PHP file warnings) and includes beginner guides for **GitHub Pages**, **Netlify**, and **Vercel** (no hardcoded tokens, no paid APIs).
- **Command Palette, Onboarding & Help Center**: Quick `Ctrl+K` / header command palette, dismissible first-run onboarding tour (reopenable anytime), and accurate in-app documentation.
- **Developer Profile — NIHAD AHMED**: Accessible from Settings and About, featuring the custom dark purple card, rotating rings, procedural offline wind-turbulence flag canvas, bouncing name, stats, continuous skills marquee, Bengali intro card, and allowlisted `https://nihad.gt.tc` link.

---

## Storage & Privacy

- **100% Offline Core**: No login, no cloud account, no analytics, no telemetry, and no mandatory API keys.
- **Permissions**: Only `VIBRATE` (optional haptics) and `INTERNET` (used solely to bind the local `127.0.0.1` preview server; cleartext traffic is blocked for all external domains via `network_security_config.xml`).
- **Data Safety**: Projects live inside the folder you choose via Android SAF (`WA Builder Project/`). On Android, files saved inside your user-selected external folder typically survive app uninstall, whereas app settings/preferences are cleared.

---

## Honest Limitations

- **Offline PHP Execution**: Not bundled in the APK to keep size small and comply with Android executable hardening. You can still create, edit, format, and syntax-highlight `.php` files offline and deploy them to a PHP host.
- **Terminal**: No unrestricted Linux shell is bundled; useful project actions are accessible via the IDE Tools panel and Command Palette.
- **Developer Profile Offline Assets**: External CDN icons (Font Awesome) and the remote flag image URL are replaced offline with inline SVG icons and a procedural offscreen Bangladesh-style flag canvas so the wind-wave simulation runs reliably without internet.
- **Public Hosting**: Live Preview runs locally at `127.0.0.1` only. Public publishing uses your own free GitHub Pages, Netlify, or Vercel account via exported ZIPs.

---

## Build & Install Instructions

### Build with GitHub Actions (Recommended)
1. Push this repository to GitHub (the workflow file is at `.github/workflows/android-debug.yml`).
2. GitHub Actions automatically builds the debug APK on every push (or manually via **Actions → Build Android Debug APK → Run workflow**).
3. Download the artifact **`WA-Builder-Studio-debug.apk`** from the completed workflow run.
4. Unzip if needed and install `app-debug.apk` on your Android device (enable *Install unknown apps* when prompted).

### Build Locally in Android Studio / CLI
```bash
chmod +x gradlew
./gradlew assembleDebug
```
Output APK: `app/build/outputs/apk/debug/app-debug.apk`  
*(Requires JDK 21 and Android SDK. No Node.js or npm is needed because CodeMirror 6 is pre-bundled locally at `app/src/main/assets/vendor/codemirror.bundle.js`.)*

---

## Credits & Open-Source Acknowledgements

- **Created & Developed by NIHAD AHMED** — [https://nihad.gt.tc](https://nihad.gt.tc)
- **CodeMirror 6** & **Lezer** (MIT License) — Offline-bundled code editor engine.
