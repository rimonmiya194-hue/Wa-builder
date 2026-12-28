package com.wabuilder.studio.ui.screens

import android.annotation.SuppressLint
import android.webkit.ConsoleMessage
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Android
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Code
import androidx.compose.material.icons.rounded.DesktopWindows
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material.icons.rounded.OpenInBrowser
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Smartphone
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import com.wabuilder.studio.ui.ConsoleLogItem
import com.wabuilder.studio.ui.theme.HopWebColors

/**
 * Faithful reproduction of original HopWeb preview.xml using a real Android WebView
 * connected to LocalPreviewServer (127.0.0.1:<port>) with live JS console capture.
 */
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun PreviewScreen(
  projectName: String,
  entryPath: String,
  serverBaseUrl: String,
  consoleLogs: List<ConsoleLogItem>,
  onBack: () -> Unit,
  onLog: (level: String, message: String, source: String, line: Int) -> Unit,
  onClearLogs: () -> Unit,
  onCopyUrl: (String) -> Unit,
  onOpenBrowser: (String) -> Unit,
  onConvertApk: () -> Unit
) {
  BackHandler(onBack = onBack)

  val targetUrl = remember(serverBaseUrl, entryPath) {
    val base = serverBaseUrl.trimEnd('/')
    if (base.isBlank()) "" else "$base/${entryPath.trimStart('/')}"
  }

  var webViewRef by remember { mutableStateOf<WebView?>(null) }
  var progress by remember { mutableIntStateOf(0) }
  var pcMode by remember { mutableStateOf(false) }
  var menuOpen by remember { mutableStateOf(false) }
  var consoleOpen by remember { mutableStateOf(false) }
  var viewportWidth by remember { mutableIntStateOf(0) } // 0 = full

  Box(
    modifier = Modifier
      .fillMaxSize()
      .background(MaterialTheme.colorScheme.background)
  ) {
    Column(modifier = Modifier.fillMaxSize()) {
      // HopWeb Preview Toolbar
      Row(
        modifier = Modifier
          .fillMaxWidth()
          .height(54.dp)
          .padding(horizontal = 4.dp),
        verticalAlignment = Alignment.CenterVertically
      ) {
        IconButton(onClick = onBack) {
          Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back")
        }
        Column(modifier = Modifier.weight(1f)) {
          Text(projectName, fontSize = 16.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
          Text(entryPath, fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        IconButton(onClick = { webViewRef?.reload() }) {
          Icon(Icons.Rounded.Refresh, contentDescription = "Refresh")
        }
        IconButton(onClick = {
          pcMode = !pcMode
          webViewRef?.apply {
            settings.userAgentString = if (pcMode) {
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
            } else null
            settings.useWideViewPort = pcMode
            settings.loadWithOverviewMode = pcMode
            reload()
          }
        }) {
          Icon(
            imageVector = if (pcMode) Icons.Rounded.DesktopWindows else Icons.Rounded.Smartphone,
            contentDescription = if (pcMode) "Use Phone Mode" else "Use PC Mode",
            tint = if (pcMode) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface
          )
        }
        Box {
          IconButton(onClick = { menuOpen = true }) {
            Icon(Icons.Rounded.MoreVert, contentDescription = "More")
          }
          DropdownMenu(expanded = menuOpen, onDismissRequest = { menuOpen = false }) {
            DropdownMenuItem(text = { Text("Back") }, onClick = { menuOpen = false; if (webViewRef?.canGoBack() == true) webViewRef?.goBack() })
            DropdownMenuItem(text = { Text("Forward") }, onClick = { menuOpen = false; if (webViewRef?.canGoForward() == true) webViewRef?.goForward() })
            DropdownMenuItem(
              text = { Text("Open with Browser") },
              leadingIcon = { Icon(Icons.Rounded.OpenInBrowser, null) },
              onClick = { menuOpen = false; if (targetUrl.isNotBlank()) onOpenBrowser(targetUrl) }
            )
            DropdownMenuItem(
              text = { Text("Copy Address") },
              onClick = { menuOpen = false; if (targetUrl.isNotBlank()) onCopyUrl(targetUrl) }
            )
            DropdownMenuItem(
              text = { Text("Debug Console (${consoleLogs.size})") },
              leadingIcon = { Icon(Icons.Rounded.Code, null) },
              onClick = { menuOpen = false; consoleOpen = !consoleOpen }
            )
            DropdownMenuItem(
              text = { Text("Convert to Android App") },
              leadingIcon = { Icon(Icons.Rounded.Android, null, tint = HopWebColors.ServerGreen) },
              onClick = { menuOpen = false; onConvertApk() }
            )
          }
        }
      }

      if (progress in 1..99) {
        LinearProgressIndicator(
          progress = { progress / 100f },
          modifier = Modifier.fillMaxWidth().height(2.5.dp)
        )
      }

      // Clean responsive viewport chip strip
      Row(
        modifier = Modifier
          .fillMaxWidth()
          .padding(horizontal = 10.dp, vertical = 2.dp),
        horizontalArrangement = Arrangement.spacedBy(6.dp)
      ) {
        listOf(0 to "Full", 390 to "390px", 768 to "768px").forEach { (w, label) ->
          FilterChip(
            selected = viewportWidth == w,
            onClick = { viewportWidth = w },
            label = { Text(label, fontSize = 11.5.sp) }
          )
        }
      }

      HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant, thickness = 0.7.dp)

      // Real Android WebView Preview
      Box(
        modifier = Modifier
          .weight(1f)
          .fillMaxWidth()
          .background(Color(0xFFEAECEF)),
        contentAlignment = Alignment.TopCenter
      ) {
        if (targetUrl.isBlank()) {
          Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            Text("Local server not running.", color = MaterialTheme.colorScheme.onSurfaceVariant)
          }
        } else {
          val wvModifier = if (viewportWidth > 0) {
            Modifier.width(viewportWidth.dp).fillMaxSize()
          } else {
            Modifier.fillMaxSize()
          }
          AndroidView(
            modifier = wvModifier,
            factory = { ctx ->
              WebView(ctx).apply {
                settings.javaScriptEnabled = true
                settings.domStorageEnabled = true
                settings.databaseEnabled = true
                settings.cacheMode = WebSettings.LOAD_NO_CACHE
                settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                webViewClient = WebViewClient()
                webChromeClient = object : WebChromeClient() {
                  override fun onProgressChanged(view: WebView?, newProgress: Int) {
                    progress = newProgress
                  }

                  override fun onConsoleMessage(msg: ConsoleMessage?): Boolean {
                    if (msg != null) {
                      onLog(msg.messageLevel().name, msg.message() ?: "", msg.sourceId() ?: "", msg.lineNumber())
                    }
                    return true
                  }
                }
                loadUrl(targetUrl)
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

      // Live JS Console drawer
      AnimatedVisibility(visible = consoleOpen) {
        Surface(
          modifier = Modifier.fillMaxWidth().height(210.dp),
          color = Color(0xFF1A1C1E),
          tonalElevation = 6.dp
        ) {
          Column(modifier = Modifier.fillMaxSize()) {
            Row(
              modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 4.dp),
              verticalAlignment = Alignment.CenterVertically
            ) {
              Text(
                "Console (${consoleLogs.size})",
                color = Color.White,
                fontWeight = FontWeight.SemiBold,
                fontSize = 13.sp,
                modifier = Modifier.weight(1f)
              )
              TextButton(onClick = onClearLogs) { Text("CLEAR", color = Color(0xFF93C5FD), fontSize = 11.5.sp) }
              IconButton(onClick = { consoleOpen = false }, modifier = Modifier.size(34.dp)) {
                Icon(Icons.Rounded.Close, contentDescription = "Close", tint = Color.White, modifier = Modifier.size(18.dp))
              }
            }
            HorizontalDivider(color = Color(0xFF33363A))
            if (consoleLogs.isEmpty()) {
              Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Text("No console output yet.", color = Color(0xFF9CA3AF), fontSize = 12.sp)
              }
            } else {
              LazyColumn(
                contentPadding = PaddingValues(10.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp)
              ) {
                items(consoleLogs) { log ->
                  val color = when (log.level.lowercase()) {
                    "error" -> Color(0xFFFCA5A5)
                    "warning", "warn" -> Color(0xFFFCD34D)
                    else -> Color(0xFFE5E7EB)
                  }
                  Text(
                    text = "[${log.level.uppercase()}] ${log.message}" + if (log.line > 0) " (:${log.line})" else "",
                    color = color,
                    fontFamily = FontFamily.Monospace,
                    fontSize = 11.5.sp
                  )
                }
              }
            }
          }
        }
      }
    }

    if (!consoleOpen) {
      FloatingActionButton(
        onClick = { consoleOpen = true },
        containerColor = MaterialTheme.colorScheme.primary,
        contentColor = Color.White,
        modifier = Modifier
          .align(Alignment.BottomEnd)
          .padding(18.dp)
      ) {
        Icon(Icons.Rounded.Code, contentDescription = "Debug Console")
      }
    }
  }
}
