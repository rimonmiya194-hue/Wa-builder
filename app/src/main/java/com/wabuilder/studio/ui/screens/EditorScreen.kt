package com.wabuilder.studio.ui.screens

import android.annotation.SuppressLint
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.automirrored.rounded.Redo
import androidx.compose.material.icons.automirrored.rounded.Undo
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.FolderOpen
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Save
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import com.wabuilder.studio.ui.AppSettingsState
import com.wabuilder.studio.ui.EditorTab
import com.wabuilder.studio.ui.FileEntry
import com.wabuilder.studio.ui.components.ColorPickerDialog
import com.wabuilder.studio.ui.components.ConfirmActionDialog
import com.wabuilder.studio.ui.components.InsertElementDialog
import com.wabuilder.studio.ui.components.PickProjectFileDialog
import com.wabuilder.studio.ui.components.RadioSelectDialog
import com.wabuilder.studio.ui.components.StyleSnippetsDialog
import com.wabuilder.studio.ui.components.TextInputDialog
import com.wabuilder.studio.ui.components.WebDocsDialog
import com.wabuilder.studio.ui.components.fileIconInfo
import com.wabuilder.studio.ui.theme.HopWebColors
import kotlinx.coroutines.flow.SharedFlow
import org.json.JSONObject

/**
 * Faithful reproduction of original HopWeb editor.xml (video 03:58–05:13).
 * Embeds CodeMirror 6 strictly as the code editor canvas (matching HopWeb's own editor.html).
 */
@OptIn(ExperimentalFoundationApi::class)
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun EditorScreen(
  projectName: String,
  tabs: List<EditorTab>,
  activeTabPath: String,
  projectFiles: List<FileEntry>,
  settings: AppSettingsState,
  isDarkTheme: Boolean,
  cursorLine: Int,
  cursorCol: Int,
  editorCommands: SharedFlow<String>,
  onBack: () -> Unit,
  onSelectTab: (String) -> Unit,
  onOpenFile: (String) -> Unit,
  onTextChanged: (path: String, text: String) -> Unit,
  onCursorChanged: (line: Int, col: Int) -> Unit,
  onSaveTab: (String) -> Unit,
  onCloseTab: (String) -> Unit,
  onCloseOthers: () -> Unit,
  onCloseAll: () -> Unit,
  onPreview: (entryPath: String) -> Unit,
  onUpdateFontFamily: (String) -> Unit,
  onToggleWordWrap: () -> Unit,
  onToggleLineNumbers: () -> Unit,
  onToast: (String) -> Unit
) {
  BackHandler(onBack = onBack)

  val activeTab = remember(tabs, activeTabPath) { tabs.firstOrNull { it.path == activeTabPath } }
  var webViewRef by remember { mutableStateOf<WebView?>(null) }
  var editorReady by remember { mutableStateOf(false) }
  var lastLoadedPath by remember { mutableStateOf("") }

  var menuOpen by remember { mutableStateOf(false) }
  var funcBarOpen by remember { mutableStateOf(true) }
  var findBarOpen by remember { mutableStateOf(false) }
  var findText by remember { mutableStateOf("") }
  var replaceText by remember { mutableStateOf("") }
  var drawerOpen by remember { mutableStateOf(false) }

  var showJumpDlg by remember { mutableStateOf(false) }
  var showInsertDlg by remember { mutableStateOf(false) }
  var showColorDlg by remember { mutableStateOf(false) }
  var showStyleDlg by remember { mutableStateOf(false) }
  var showFilePickDlg by remember { mutableStateOf(false) }
  var showEverywherePreviewDlg by remember { mutableStateOf(false) }
  var showDocsDlg by remember { mutableStateOf(false) }
  var showFontDlg by remember { mutableStateOf(false) }
  var confirmCloseTab by remember { mutableStateOf<EditorTab?>(null) }

  val symbols = remember(settings.symbolsBarPreset) {
    settings.symbolsBarPreset.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }
      .ifEmpty { AppSettingsState.DEFAULT_SYMBOLS.split(" ") }
  }

  fun execJs(js: String) {
    webViewRef?.evaluateJavascript(js, null)
  }

  fun buildOptsJson(language: String): String = JSONObject().apply {
    put("language", language)
    put("dark", isDarkTheme)
    put("fontSize", settings.editorFontSize)
    put("fontFamily", settings.editorFontFamily)
    put("lineHeight", settings.editorLineHeight.toDouble())
    put("lineNumbers", settings.editorLineNumbers)
    put("wordWrap", settings.editorWordWrap)
    put("tabSize", settings.editorTabSize)
    put("autoCloseBrackets", true)
    put("autoCloseTags", true)
    put("autoIndent", true)
    put("syntaxHighlighting", true)
  }.toString()

  LaunchedEffect(editorCommands) {
    editorCommands.collect { js -> execJs(js) }
  }

  // Load content into CodeMirror when switching active tab
  LaunchedEffect(editorReady, activeTab?.path) {
    val tab = activeTab ?: return@LaunchedEffect
    if (!editorReady) return@LaunchedEffect
    if (lastLoadedPath != tab.path) {
      lastLoadedPath = tab.path
      val quotedText = JSONObject.quote(tab.content)
      val quotedOpts = JSONObject.quote(buildOptsJson(tab.language))
      execJs("window.EditorHost && window.EditorHost.load($quotedText, $quotedOpts);")
    }
  }

  // Sync live theme/font/wrap/lineNumbers changes into CodeMirror
  LaunchedEffect(
    editorReady, isDarkTheme, settings.editorFontSize, settings.editorFontFamily,
    settings.editorLineHeight, settings.editorTabSize, settings.editorWordWrap, settings.editorLineNumbers
  ) {
    if (!editorReady) return@LaunchedEffect
    val lang = activeTab?.language ?: "html"
    val quotedOpts = JSONObject.quote(buildOptsJson(lang))
    execJs("window.EditorHost && window.EditorHost.setOptions($quotedOpts);")
  }

  Box(
    modifier = Modifier
      .fillMaxSize()
      .background(MaterialTheme.colorScheme.background)
      .imePadding()
  ) {
    Column(modifier = Modifier.fillMaxSize()) {
      // Exact HopWeb Editor Top Bar (video 03:58)
      Row(
        modifier = Modifier
          .fillMaxWidth()
          .height(56.dp)
          .padding(horizontal = 4.dp),
        verticalAlignment = Alignment.CenterVertically
      ) {
        IconButton(onClick = onBack) {
          Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back")
        }
        Column(modifier = Modifier.weight(1f)) {
          Text(
            text = projectName,
            fontSize = 17.sp,
            fontWeight = FontWeight.Medium,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
          )
          Text(
            text = "$cursorLine:$cursorCol",
            fontSize = 11.5.sp,
            fontFamily = FontFamily.Monospace,
            color = MaterialTheme.colorScheme.onSurfaceVariant
          )
        }
        IconButton(onClick = { drawerOpen = true }) {
          Icon(Icons.Rounded.FolderOpen, contentDescription = "Files")
        }
        IconButton(onClick = { execJs("window.EditorHost && window.EditorHost.undo();") }) {
          Icon(Icons.AutoMirrored.Rounded.Undo, contentDescription = "Undo")
        }
        IconButton(onClick = { execJs("window.EditorHost && window.EditorHost.redo();") }) {
          Icon(Icons.AutoMirrored.Rounded.Redo, contentDescription = "Redo")
        }
        IconButton(
          onClick = { activeTab?.let { onSaveTab(it.path) } },
          modifier = Modifier.testTag("editor_save_button")
        ) {
          Icon(
            Icons.Rounded.Save,
            contentDescription = "Save",
            tint = if (activeTab?.dirty == true) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface
          )
        }
        Box {
          IconButton(onClick = { menuOpen = true }, modifier = Modifier.testTag("editor_more_button")) {
            Icon(Icons.Rounded.MoreVert, contentDescription = "More")
          }
          // Exact HopWeb editor_menu.xml items (video 04:28)
          DropdownMenu(expanded = menuOpen, onDismissRequest = { menuOpen = false }) {
            DropdownMenuItem(text = { Text("Format") }, onClick = { menuOpen = false; execJs("window.EditorHost && window.EditorHost.format();") })
            DropdownMenuItem(text = { Text("Jump To Line") }, onClick = { menuOpen = false; showJumpDlg = true })
            DropdownMenuItem(text = { Text("Find & Replace") }, onClick = { menuOpen = false; findBarOpen = true })
            DropdownMenuItem(text = { Text("Document") }, onClick = { menuOpen = false; showDocsDlg = true })
            HorizontalDivider()
            DropdownMenuItem(
              text = { Text("Font Family") },
              onClick = { menuOpen = false; showFontDlg = true }
            )
            DropdownMenuItem(
              text = { Text("Word Wrap: ${if (settings.editorWordWrap) "On" else "Off"}") },
              onClick = { menuOpen = false; onToggleWordWrap() }
            )
            DropdownMenuItem(
              text = { Text("Line Numbers: ${if (settings.editorLineNumbers) "On" else "Off"}") },
              onClick = { menuOpen = false; onToggleLineNumbers() }
            )
            HorizontalDivider()
            DropdownMenuItem(
              text = { Text("Close") },
              onClick = {
                menuOpen = false
                activeTab?.let { tab ->
                  if (tab.dirty) confirmCloseTab = tab else onCloseTab(tab.path)
                }
              }
            )
            DropdownMenuItem(text = { Text("Close Others") }, onClick = { menuOpen = false; onCloseOthers() })
            DropdownMenuItem(text = { Text("Close All") }, onClick = { menuOpen = false; onCloseAll() })
          }
        }
      }

      // Open file tab strip (matching HopWeb dark pill active tab "index.html*")
      if (tabs.isNotEmpty()) {
        LazyRow(
          contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
          horizontalArrangement = Arrangement.spacedBy(6.dp),
          modifier = Modifier.fillMaxWidth()
        ) {
          items(tabs, key = { it.path }) { tab ->
            val selected = tab.path == activeTabPath
            Surface(
              modifier = Modifier
                .clip(RoundedCornerShape(8.dp))
                .clickable { onSelectTab(tab.path) },
              color = if (selected) {
                if (isDarkTheme) Color(0xFF3A3D42) else Color(0xFF4B5563)
              } else {
                MaterialTheme.colorScheme.surfaceVariant
              },
              shape = RoundedCornerShape(8.dp)
            ) {
              Row(
                modifier = Modifier.padding(start = 10.dp, end = 4.dp, top = 5.dp, bottom = 5.dp),
                verticalAlignment = Alignment.CenterVertically
              ) {
                Text(
                  text = tab.name + if (tab.dirty) "*" else "",
                  fontSize = 12.sp,
                  fontWeight = FontWeight.Medium,
                  color = if (selected) Color.White else MaterialTheme.colorScheme.onSurface
                )
                Spacer(Modifier.width(4.dp))
                Icon(
                  imageVector = Icons.Rounded.Close,
                  contentDescription = "Close ${tab.name}",
                  tint = if (selected) Color.White.copy(alpha = 0.85f) else MaterialTheme.colorScheme.onSurfaceVariant,
                  modifier = Modifier
                    .size(16.dp)
                    .clickable {
                      if (tab.dirty) confirmCloseTab = tab else onCloseTab(tab.path)
                    }
                )
              }
            }
          }
        }
      }

      HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant, thickness = 0.7.dp)

      // CodeMirror 6 Editor Canvas
      Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
        if (activeTab == null) {
          Column(
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally
          ) {
            Text("No File Opened", color = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.height(8.dp))
            TextButton(onClick = { drawerOpen = true }) { Text("Open a Project File") }
          }
        } else {
          AndroidView(
            modifier = Modifier.fillMaxSize(),
            factory = { ctx ->
              WebView(ctx).apply {
                val wvSettings = getSettings()
                wvSettings.javaScriptEnabled = true
                wvSettings.domStorageEnabled = true
                wvSettings.allowFileAccess = true
                webViewClient = WebViewClient()
                addJavascriptInterface(object {
                  @JavascriptInterface
                  fun onReady() {
                    post { editorReady = true }
                  }

                  @JavascriptInterface
                  fun onChange(text: String) {
                    post {
                      val currentPath = lastLoadedPath
                      if (currentPath.isNotEmpty()) onTextChanged(currentPath, text)
                    }
                  }

                  @JavascriptInterface
                  fun onCursor(line: Int, col: Int) {
                    post { onCursorChanged(line, col) }
                  }

                  @JavascriptInterface
                  fun onFindStatus(msg: String) {
                    post { onToast(msg) }
                  }
                }, "AndroidEditor")
                loadUrl("file:///android_asset/editor_embed.html")
                webViewRef = this
              }
            },
            onRelease = { wv ->
              wv.destroy()
              if (webViewRef === wv) webViewRef = null
            }
          )
        }
      }

      // Collapsible Inline Find & Replace Bar (exact HopWeb video 04:58)
      AnimatedVisibility(visible = findBarOpen) {
        Column(
          modifier = Modifier
            .fillMaxWidth()
            .background(MaterialTheme.colorScheme.surface)
        ) {
          HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
          Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically
          ) {
            OutlinedTextField(
              value = findText,
              onValueChange = { findText = it },
              placeholder = { Text("Find Text", fontSize = 13.sp) },
              singleLine = true,
              modifier = Modifier.weight(1f)
            )
            TextButton(onClick = {
              val q = JSONObject.quote(findText)
              execJs("window.EditorHost && window.EditorHost.findNext($q);")
            }) { Text("NEXT", fontWeight = FontWeight.Bold) }
            IconButton(onClick = { findBarOpen = false }) {
              Icon(Icons.Rounded.Close, contentDescription = "Close Find")
            }
          }
          Row(
            modifier = Modifier.fillMaxWidth().padding(start = 8.dp, end = 8.dp, bottom = 6.dp),
            verticalAlignment = Alignment.CenterVertically
          ) {
            OutlinedTextField(
              value = replaceText,
              onValueChange = { replaceText = it },
              placeholder = { Text("Replace Text", fontSize = 13.sp) },
              singleLine = true,
              modifier = Modifier.weight(1f)
            )
            TextButton(onClick = {
              val q = JSONObject.quote(findText)
              val r = JSONObject.quote(replaceText)
              execJs("window.EditorHost && window.EditorHost.replaceAll($q, $r);")
            }) { Text("REP ALL", fontWeight = FontWeight.Bold) }
          }
        }
      }

      HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant, thickness = 0.7.dp)

      // Exact HopWeb Bottom Dual Toolbar (Row 1: arrows + Insert / Color / Style / File)
      AnimatedVisibility(visible = funcBarOpen) {
        LazyRow(
          modifier = Modifier
            .fillMaxWidth()
            .background(MaterialTheme.colorScheme.surface)
            .padding(horizontal = 6.dp, vertical = 2.dp),
          horizontalArrangement = Arrangement.spacedBy(2.dp),
          verticalAlignment = Alignment.CenterVertically
        ) {
          item {
            IconButton(
              onClick = { execJs("window.EditorHost && window.EditorHost.moveCursor(-1);") },
              modifier = Modifier.size(38.dp)
            ) {
              Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Cursor Left", modifier = Modifier.size(18.dp))
            }
          }
          item {
            IconButton(
              onClick = { execJs("window.EditorHost && window.EditorHost.moveCursor(1);") },
              modifier = Modifier.size(38.dp)
            ) {
              Icon(Icons.AutoMirrored.Rounded.ArrowForward, contentDescription = "Cursor Right", modifier = Modifier.size(18.dp))
            }
          }
          item { TextButton(onClick = { showInsertDlg = true }) { Text("Insert", fontSize = 13.sp) } }
          item { TextButton(onClick = { showColorDlg = true }) { Text("Color", fontSize = 13.sp) } }
          item { TextButton(onClick = { showStyleDlg = true }) { Text("Style", fontSize = 13.sp) } }
          item { TextButton(onClick = { showFilePickDlg = true }) { Text("File", fontSize = 13.sp) } }
        }
      }

      // Row 2: Func toggle | Scrollable Symbols strip | Green Play Button (long press = Everywhere Preview)
      Row(
        modifier = Modifier
          .fillMaxWidth()
          .height(44.dp)
          .background(MaterialTheme.colorScheme.surface)
          .padding(horizontal = 6.dp),
        verticalAlignment = Alignment.CenterVertically
      ) {
        TextButton(
          onClick = { funcBarOpen = !funcBarOpen },
          contentPadding = PaddingValues(horizontal = 8.dp)
        ) {
          Text(
            "Func",
            color = MaterialTheme.colorScheme.primary,
            fontWeight = FontWeight.Bold,
            fontSize = 13.sp
          )
        }

        LazyRow(
          modifier = Modifier.weight(1f),
          horizontalArrangement = Arrangement.spacedBy(2.dp),
          verticalAlignment = Alignment.CenterVertically
        ) {
          items(symbols) { sym ->
            Box(
              modifier = Modifier
                .clip(RoundedCornerShape(6.dp))
                .clickable {
                  val q = JSONObject.quote(sym)
                  execJs("window.EditorHost && window.EditorHost.insert($q);")
                }
                .padding(horizontal = 10.dp, vertical = 8.dp),
              contentAlignment = Alignment.Center
            ) {
              Text(
                text = sym,
                fontFamily = FontFamily.Monospace,
                fontSize = 15.sp,
                color = MaterialTheme.colorScheme.onSurface
              )
            }
          }
        }

        Box(
          modifier = Modifier
            .size(40.dp)
            .clip(RoundedCornerShape(8.dp))
            .combinedClickable(
              onClick = {
                val tab = activeTab
                val entry = if (tab != null && (tab.name.endsWith(".html", true) || tab.name.endsWith(".htm", true))) {
                  tab.path
                } else "index.html"
                onPreview(entry)
              },
              onLongClick = { showEverywherePreviewDlg = true }
            )
            .testTag("editor_play_button"),
          contentAlignment = Alignment.Center
        ) {
          Icon(
            imageVector = Icons.Rounded.PlayArrow,
            contentDescription = "Preview",
            tint = HopWebColors.EditorPlayGreen,
            modifier = Modifier.size(30.dp)
          )
        }
      }
    }

    // Slide-over Project Files Drawer
    if (drawerOpen) {
      Box(
        modifier = Modifier
          .fillMaxSize()
          .background(Color.Black.copy(alpha = 0.4f))
          .clickable { drawerOpen = false }
      ) {
        Surface(
          modifier = Modifier
            .fillMaxHeight()
            .width(276.dp)
            .clickable(enabled = false) {},
          color = MaterialTheme.colorScheme.surface,
          shadowElevation = 8.dp
        ) {
          Column(modifier = Modifier.fillMaxSize()) {
            Row(
              modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 12.dp),
              verticalAlignment = Alignment.CenterVertically
            ) {
              Text(projectName, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
              IconButton(onClick = { drawerOpen = false }) {
                Icon(Icons.Rounded.Close, contentDescription = "Close")
              }
            }
            HorizontalDivider()
            LazyColumn(modifier = Modifier.fillMaxSize()) {
              items(projectFiles.filter { !it.isDirectory && !it.path.startsWith(".git") }, key = { it.path }) { f ->
                val (ic, tint) = fileIconInfo(f.name, false)
                Row(
                  modifier = Modifier
                    .fillMaxWidth()
                    .clickable {
                      drawerOpen = false
                      onOpenFile(f.path)
                    }
                    .padding(horizontal = 14.dp, vertical = 11.dp),
                  verticalAlignment = Alignment.CenterVertically
                ) {
                  Icon(ic, null, tint = tint, modifier = Modifier.size(20.dp))
                  Spacer(Modifier.width(10.dp))
                  Text(f.path, fontSize = 13.5.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
              }
            }
          }
        }
      }
    }
  }

  // Editor Dialogs
  if (showJumpDlg) {
    TextInputDialog(
      title = "Jump To Line",
      label = "Line Number",
      initialValue = cursorLine.toString(),
      numeric = true,
      onDismiss = { showJumpDlg = false },
      onConfirm = { v ->
        showJumpDlg = false
        val ln = v.toIntOrNull() ?: 1
        execJs("window.EditorHost && window.EditorHost.goToLine($ln);")
      }
    )
  }

  if (showInsertDlg) {
    InsertElementDialog(
      onDismiss = { showInsertDlg = false },
      onInsert = { code -> execJs("window.EditorHost && window.EditorHost.insert(${JSONObject.quote(code)});") }
    )
  }

  if (showColorDlg) {
    ColorPickerDialog(
      onDismiss = { showColorDlg = false },
      onInsert = { hex -> execJs("window.EditorHost && window.EditorHost.insert(${JSONObject.quote(hex)});") }
    )
  }

  if (showStyleDlg) {
    StyleSnippetsDialog(
      onDismiss = { showStyleDlg = false },
      onInsert = { css -> execJs("window.EditorHost && window.EditorHost.insert(${JSONObject.quote(css)});") }
    )
  }

  if (showFilePickDlg) {
    PickProjectFileDialog(
      title = "File",
      files = projectFiles,
      onDismiss = { showFilePickDlg = false },
      onPick = { f -> execJs("window.EditorHost && window.EditorHost.insert(${JSONObject.quote(f.path)});") }
    )
  }

  if (showEverywherePreviewDlg) {
    PickProjectFileDialog(
      title = "Choose File to Preview",
      files = projectFiles.filter { it.name.endsWith(".html", true) || it.name.endsWith(".htm", true) },
      onDismiss = { showEverywherePreviewDlg = false },
      onPick = { f -> onPreview(f.path) }
    )
  }

  if (showDocsDlg) {
    WebDocsDialog(onDismiss = { showDocsDlg = false })
  }

  if (showFontDlg) {
    RadioSelectDialog(
      title = "Editor Font Family",
      options = listOf(
        "sourcecode" to "Source Code Pro (HopWeb Default)",
        "jetbrains" to "JetBrains Mono",
        "firacode" to "Fira Code",
        "system" to "System Monospace"
      ),
      selectedValue = settings.editorFontFamily,
      onDismiss = { showFontDlg = false },
      onSelect = onUpdateFontFamily
    )
  }

  confirmCloseTab?.let { tab ->
    ConfirmActionDialog(
      title = "File Not Saved",
      message = "Do you want to close \"${tab.name}\" anyway?",
      confirmText = "CLOSE",
      danger = true,
      onDismiss = { confirmCloseTab = null },
      onConfirm = { onCloseTab(tab.path) }
    )
  }
}
