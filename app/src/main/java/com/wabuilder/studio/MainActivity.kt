package com.wabuilder.studio

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.ViewGroup
import android.webkit.ConsoleMessage
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import android.provider.OpenableColumns
import android.provider.Settings
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.File
import java.io.FileOutputStream

class MainActivity : ComponentActivity(), WebAppBridge.HostCallbacks {

  private lateinit var settingsManager: SettingsManager
  private lateinit var storageManager: StorageManager
  private lateinit var projectManager: ProjectManager
  private lateinit var fileOpsManager: FileOpsManager
  private lateinit var importManager: ImportManager
  private lateinit var localServer: LocalPreviewServer
  private lateinit var exportBackupManager: ExportBackupManager
  private lateinit var searchManager: SearchManager
  private lateinit var apkBuilder: ApkBuilder
  private lateinit var notificationHelper: NotificationManagerHelper
  private lateinit var previewOverlay: PreviewOverlayController
  private lateinit var rootContainer: FrameLayout
  private lateinit var webView: WebView

  private var pendingExportProject: String = ""
  private var pendingExportIncludeMeta: Boolean = false
  private var pendingImportProject: String = ""
  private var pendingImportParentPath: String = ""
  private var pendingApkSaveName: String = ""
  private var pendingApkIconProject: String = ""
  private var pendingDeepLinkRoute: String = ""
  private var pageReady = false
  private var lastInsetTop = 0
  private var lastInsetBottom = 0

  private val storagePickerLauncher =
    registerForActivityResult(ActivityResultContracts.OpenDocumentTree()) { uri: Uri? ->
      if (uri == null) {
        emitEvent("storageSelected", JSONObject().put("ok", false).put("cancelled", true))
        return@registerForActivityResult
      }
      lifecycleScope.launch(Dispatchers.IO) {
        val result = storageManager.saveSelectedTreeUri(uri)
        emitEvent("storageSelected", result)
      }
    }

  private val zipImportLauncher =
    registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? ->
      if (uri == null) {
        emitEvent("importCancelled", JSONObject().put("type", "zip"))
        return@registerForActivityResult
      }
      lifecycleScope.launch(Dispatchers.IO) {
        emitEvent(
          "importProgress",
          JSONObject().put("type", "zip").put("percent", 2).put("message", "Preparing ZIP import...")
        )
        val result = importManager.importFromZip(uri) { percent, msg ->
          emitEvent(
            "importProgress",
            JSONObject().put("type", "zip").put("percent", percent).put("message", msg)
          )
        }
        emitEvent("importComplete", result.put("type", "zip"))
      }
    }

  private val directoryImportLauncher =
    registerForActivityResult(ActivityResultContracts.OpenDocumentTree()) { uri: Uri? ->
      if (uri == null) {
        emitEvent("importCancelled", JSONObject().put("type", "directory"))
        return@registerForActivityResult
      }
      lifecycleScope.launch(Dispatchers.IO) {
        emitEvent(
          "importProgress",
          JSONObject().put("type", "directory").put("percent", 2).put("message", "Preparing folder import...")
        )
        val result = importManager.importFromDirectory(uri) { percent, msg ->
          emitEvent(
            "importProgress",
            JSONObject().put("type", "directory").put("percent", percent).put("message", msg)
          )
        }
        emitEvent("importComplete", result.put("type", "directory"))
      }
    }

  private val zipExportLauncher =
    registerForActivityResult(ActivityResultContracts.CreateDocument("application/zip")) { uri: Uri? ->
      if (uri == null || pendingExportProject.isBlank()) {
        emitEvent("exportComplete", JSONObject().put("ok", false).put("cancelled", true))
        return@registerForActivityResult
      }
      val proj = pendingExportProject
      val incMeta = pendingExportIncludeMeta
      lifecycleScope.launch(Dispatchers.IO) {
        val result = exportBackupManager.exportProjectToUri(proj, uri, incMeta, null) { pct, msg ->
          emitEvent("exportProgress", JSONObject().put("type", "zip").put("percent", pct).put("message", msg))
        }
        emitEvent("exportComplete", result)
      }
    }

  private val mediaImportLauncher =
    registerForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri: Uri? ->
      if (uri == null || pendingImportProject.isBlank()) {
        emitEvent("fileImportComplete", JSONObject().put("ok", false).put("cancelled", true))
        return@registerForActivityResult
      }
      importUriIntoCurrentProject(uri, pendingImportProject, pendingImportParentPath)
    }

  private val singleFileImportLauncher =
    registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? ->
      if (uri == null || pendingImportProject.isBlank()) {
        emitEvent("fileImportComplete", JSONObject().put("ok", false).put("cancelled", true))
        return@registerForActivityResult
      }
      importUriIntoCurrentProject(uri, pendingImportProject, pendingImportParentPath)
    }

  private val apkSaveLauncher =
    registerForActivityResult(ActivityResultContracts.CreateDocument("application/vnd.android.package-archive")) { uri: Uri? ->
      val name = pendingApkSaveName
      if (uri == null || name.isBlank()) {
        emitEvent("apkSaveComplete", JSONObject().put("ok", false).put("cancelled", true))
        return@registerForActivityResult
      }
      lifecycleScope.launch(Dispatchers.IO) {
        val result = apkBuilder.exportBuiltApkToUri(name, uri)
        emitEvent("apkSaveComplete", result)
      }
    }

  private val apkIconImportLauncher =
    registerForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri: Uri? ->
      val proj = pendingApkIconProject
      if (uri == null || proj.isBlank()) {
        emitEvent("apkIconPicked", JSONObject().put("ok", false).put("cancelled", true))
        return@registerForActivityResult
      }
      lifecycleScope.launch(Dispatchers.IO) {
        val res = runCatching {
          val bytes = contentResolver.openInputStream(uri)?.use { it.readBytes() }
            ?: return@runCatching JSONObject().put("ok", false).put("error", "Could not read selected icon image.")
          val saved = fileOpsManager.importStreamIntoProject(
            projectName = proj,
            parentRelPath = "",
            fileName = "app-icon.png",
            mimeType = "image/png",
            input = ByteArrayInputStream(bytes)
          )
          saved.put("iconPath", "app-icon.png")
        }.getOrElse {
          JSONObject().put("ok", false).put("error", it.message ?: "Icon import failed.")
        }
        emitEvent("apkIconPicked", res)
      }
    }

  private val notificationPermissionLauncher =
    registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted: Boolean ->
      val status = notificationHelper.getStatusJson().put("justRequested", true).put("granted", granted)
      emitEvent("notificationPermissionResult", status)
    }

  @SuppressLint("SetJavaScriptEnabled")
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)

    settingsManager = SettingsManager(this)
    storageManager = StorageManager(this, settingsManager)
    projectManager = ProjectManager(storageManager)
    fileOpsManager = FileOpsManager(storageManager)
    importManager = ImportManager(this, storageManager, projectManager)
    localServer = LocalPreviewServer(storageManager)
    exportBackupManager = ExportBackupManager(this, storageManager, projectManager)
    searchManager = SearchManager(storageManager)
    apkBuilder = ApkBuilder(this, storageManager)
    notificationHelper = NotificationManagerHelper(this, settingsManager)
    pendingDeepLinkRoute = intent?.getStringExtra(NotificationManagerHelper.EXTRA_ROUTE).orEmpty()

    applySystemBars(settingsManager.resolveEffectiveDark())

    rootContainer = FrameLayout(this).apply {
      layoutParams = ViewGroup.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.MATCH_PARENT
      )
      setBackgroundColor(if (settingsManager.resolveEffectiveDark()) Color.parseColor("#0A162C") else Color.parseColor("#F4F7FB"))
    }

    webView = WebView(this).apply {
      layoutParams = FrameLayout.LayoutParams(
        FrameLayout.LayoutParams.MATCH_PARENT,
        FrameLayout.LayoutParams.MATCH_PARENT
      )
      isVerticalScrollBarEnabled = false
      isHorizontalScrollBarEnabled = false
      overScrollMode = WebView.OVER_SCROLL_NEVER
      setBackgroundColor(Color.TRANSPARENT)

      settings.apply {
        javaScriptEnabled = true
        domStorageEnabled = true
        databaseEnabled = false
        allowFileAccess = false
        allowContentAccess = false
        @Suppress("DEPRECATION")
        allowFileAccessFromFileURLs = false
        @Suppress("DEPRECATION")
        allowUniversalAccessFromFileURLs = false
        mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        cacheMode = WebSettings.LOAD_DEFAULT
        setSupportZoom(false)
        builtInZoomControls = false
        displayZoomControls = false
        textZoom = 100
        mediaPlaybackRequiresUserGesture = true
      }

      addJavascriptInterface(
        WebAppBridge(
          this@MainActivity,
          lifecycleScope,
          settingsManager,
          storageManager,
          projectManager,
          fileOpsManager,
          localServer,
          exportBackupManager,
          searchManager,
          importManager,
          apkBuilder,
          notificationHelper,
          this@MainActivity
        ),
        "WABridge"
      )

      webChromeClient = object : WebChromeClient() {
        override fun onConsoleMessage(consoleMessage: ConsoleMessage?): Boolean = true
      }

      webViewClient = object : WebViewClient() {
        override fun shouldInterceptRequest(
          view: WebView?,
          request: WebResourceRequest?
        ): WebResourceResponse? {
          val url = request?.url ?: return null
          if (url.host != APP_HOST) {
            return WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden", emptyMap(), ByteArrayInputStream(ByteArray(0)))
          }
          val assetPath = (url.path ?: "/").removePrefix("/").ifEmpty { "index.html" }
          if (assetPath.contains("..") || assetPath.contains("\\")) {
            return WebResourceResponse("text/plain", "UTF-8", 400, "Bad Request", emptyMap(), ByteArrayInputStream(ByteArray(0)))
          }
          return runCatching {
            val mime = StorageManager.guessMimeType(assetPath)
            val stream = assets.open(assetPath)
            WebResourceResponse(mime, "UTF-8", stream)
          }.getOrElse {
            WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", emptyMap(), ByteArrayInputStream(ByteArray(0)))
          }
        }

        override fun shouldOverrideUrlLoading(
          view: WebView?,
          request: WebResourceRequest?
        ): Boolean {
          return request?.url?.host != APP_HOST
        }

        override fun onPageFinished(view: WebView?, url: String?) {
          super.onPageFinished(view, url)
          pageReady = true
          pushInsetsToWebView()
          if (pendingDeepLinkRoute.isNotBlank()) {
            val route = pendingDeepLinkRoute
            pendingDeepLinkRoute = ""
            emitEvent("deepLinkRoute", JSONObject().put("route", route))
          }
        }
      }
    }

    rootContainer.addView(webView)
    previewOverlay = PreviewOverlayController(this, rootContainer, ::emitEvent)
    setContentView(rootContainer)

    ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { view, insets ->
      val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
      val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
      val density = resources.displayMetrics.density
      lastInsetTop = (bars.top / density).toInt()
      lastInsetBottom = if (ime.bottom > 0) 0 else (bars.bottom / density).toInt()
      // Lift WebView bottom padding only for the soft keyboard so bottom bars sit cleanly above IME
      view.setPadding(bars.left, 0, bars.right, ime.bottom)
      if (pageReady) pushInsetsToWebView()
      insets
    }

    onBackPressedDispatcher.addCallback(
      this,
      object : OnBackPressedCallback(true) {
        override fun handleOnBackPressed() {
          if (!pageReady) {
            finish()
            return
          }
          webView.evaluateJavascript("window.__handleBackPress ? window.__handleBackPress() : false") { result ->
            if (result != "true") {
              finish()
            }
          }
        }
      }
    )

    webView.loadUrl("https://$APP_HOST/index.html")
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    val route = intent.getStringExtra(NotificationManagerHelper.EXTRA_ROUTE).orEmpty()
    if (route.isNotBlank()) {
      if (pageReady) {
        emitEvent("deepLinkRoute", JSONObject().put("route", route))
      } else {
        pendingDeepLinkRoute = route
      }
    }
  }

  override fun onConfigurationChanged(newConfig: Configuration) {
    super.onConfigurationChanged(newConfig)
    val dark = settingsManager.resolveEffectiveDark()
    applySystemBars(dark)
    emitEvent("systemThemeChanged", JSONObject().put("effectiveDark", dark))
  }

  override fun onDestroy() {
    if (::previewOverlay.isInitialized) previewOverlay.destroy()
    if (::localServer.isInitialized) localServer.stop()
    if (::webView.isInitialized) {
      webView.removeJavascriptInterface("WABridge")
      rootContainer.removeView(webView)
      webView.stopLoading()
      webView.destroy()
    }
    super.onDestroy()
  }

  private fun pushInsetsToWebView() {
    val js = "window.__setSafeInsets && window.__setSafeInsets($lastInsetTop, $lastInsetBottom);"
    webView.post { webView.evaluateJavascript(js, null) }
  }

  private fun applySystemBars(isDark: Boolean) {
    enableEdgeToEdge(
      statusBarStyle = if (isDark) {
        SystemBarStyle.dark(Color.TRANSPARENT)
      } else {
        SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT)
      },
      navigationBarStyle = if (isDark) {
        SystemBarStyle.dark(Color.TRANSPARENT)
      } else {
        SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT)
      }
    )
    val controller = WindowCompat.getInsetsController(window, window.decorView)
    controller.isAppearanceLightStatusBars = !isDark
    controller.isAppearanceLightNavigationBars = !isDark
    if (::rootContainer.isInitialized) {
      rootContainer.setBackgroundColor(
        if (isDark) Color.parseColor("#0A162C") else Color.parseColor("#F4F7FB")
      )
    }
  }

  override fun requestStoragePicker() {
    runOnUiThread {
      runCatching { storagePickerLauncher.launch(null) }
        .onFailure {
          emitEvent(
            "storageSelected",
            JSONObject().put("ok", false).put("error", "No folder picker is available on this device.")
          )
        }
    }
  }

  override fun requestZipImport() {
    runOnUiThread {
      runCatching {
        zipImportLauncher.launch(arrayOf("application/zip", "application/x-zip-compressed", "application/octet-stream"))
      }.onFailure {
        emitEvent(
          "importComplete",
          JSONObject().put("ok", false).put("type", "zip").put("error", "No file picker available on this device.")
        )
      }
    }
  }

  override fun requestDirectoryImport() {
    runOnUiThread {
      runCatching { directoryImportLauncher.launch(null) }
        .onFailure {
          emitEvent(
            "importComplete",
            JSONObject().put("ok", false).put("type", "directory").put("error", "No folder picker available on this device.")
          )
        }
    }
  }

  override fun requestZipExport(projectName: String, includeMetadata: Boolean) {
    pendingExportProject = projectName
    pendingExportIncludeMeta = includeMetadata
    val safeName = StorageManager.sanitizeFolderName(projectName, "website").replace(" ", "_") + ".zip"
    runOnUiThread {
      runCatching { zipExportLauncher.launch(safeName) }
        .onFailure {
          emitEvent("exportComplete", JSONObject().put("ok", false).put("error", "No file save picker available on this device."))
        }
    }
  }

  override fun requestMediaImport(projectName: String, parentRelPath: String) {
    pendingImportProject = projectName
    pendingImportParentPath = parentRelPath
    runOnUiThread {
      runCatching {
        mediaImportLauncher.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageAndVideo))
      }.onFailure {
        emitEvent("fileImportComplete", JSONObject().put("ok", false).put("error", "Media picker is unavailable on this device."))
      }
    }
  }

  override fun requestSingleFileImport(projectName: String, parentRelPath: String) {
    pendingImportProject = projectName
    pendingImportParentPath = parentRelPath
    runOnUiThread {
      runCatching {
        singleFileImportLauncher.launch(arrayOf("*/*"))
      }.onFailure {
        emitEvent("fileImportComplete", JSONObject().put("ok", false).put("error", "File picker is unavailable on this device."))
      }
    }
  }

  private fun importUriIntoCurrentProject(uri: Uri, projectName: String, parentRelPath: String) {
    lifecycleScope.launch(Dispatchers.IO) {
      val displayName = runCatching {
        contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
          if (c.moveToFirst()) c.getString(0) else null
        }
      }.getOrNull() ?: "imported_file"
      val mime = contentResolver.getType(uri) ?: StorageManager.guessMimeType(displayName)
      val result = runCatching {
        contentResolver.openInputStream(uri)?.use { input ->
          fileOpsManager.importStreamIntoProject(projectName, parentRelPath, displayName, mime, input)
        } ?: JSONObject().put("ok", false).put("error", "Could not open selected file.")
      }.getOrElse {
        JSONObject().put("ok", false).put("error", it.message ?: "Import failed.")
      }
      emitEvent("fileImportComplete", result)
    }
  }

  override fun openFileExternal(projectName: String, relativePath: String): Boolean {
    val pair = fileOpsManager.readProjectFileBytes(projectName, relativePath) ?: return false
    val (fileName, bytes) = pair
    return runCatching {
      val dir = File(cacheDir, "open_external").apply { mkdirs() }
      val tempFile = File(dir, StorageManager.sanitizeFolderName(fileName, "file"))
      FileOutputStream(tempFile).use { it.write(bytes) }
      val contentUri = FileProvider.getUriForFile(this, "${packageName}.fileprovider", tempFile)
      val mime = StorageManager.guessMimeType(fileName)
      runOnUiThread {
        val intent = Intent(Intent.ACTION_VIEW).apply {
          setDataAndType(contentUri, mime)
          addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        startActivity(Intent.createChooser(intent, "Open with"))
      }
      true
    }.getOrDefault(false)
  }

  override fun requestApkIconImport(projectName: String) {
    pendingApkIconProject = projectName
    runOnUiThread {
      runCatching {
        apkIconImportLauncher.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
      }.onFailure {
        emitEvent("apkIconPicked", JSONObject().put("ok", false).put("error", "Image picker is unavailable on this device."))
      }
    }
  }

  override fun requestApkSave(apkFileName: String) {
    pendingApkSaveName = apkFileName
    val safeName = if (apkFileName.endsWith(".apk", ignoreCase = true)) apkFileName else "${apkFileName.ifBlank { "app" }}.apk"
    runOnUiThread {
      runCatching { apkSaveLauncher.launch(safeName) }
        .onFailure {
          emitEvent("apkSaveComplete", JSONObject().put("ok", false).put("error", "No save picker available on this device."))
        }
    }
  }

  override fun installBuiltApk(apkFileName: String): JSONObject {
    val file = apkBuilder.getBuiltApkFile(apkFileName)
      ?: return JSONObject().put("ok", false).put("error", "Built APK not found. Please build the APK first.")
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !packageManager.canRequestPackageInstalls()) {
      runOnUiThread {
        runCatching {
          val settingsIntent = Intent(
            Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
            Uri.parse("package:$packageName")
          ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          startActivity(settingsIntent)
        }
      }
      return JSONObject()
        .put("ok", false)
        .put("permissionRequired", true)
        .put("error", "Please allow 'Install unknown apps' for WA Builder Studio, then tap Install APK again.")
    }
    return runCatching {
      val contentUri = FileProvider.getUriForFile(this, "${packageName}.fileprovider", file)
      runOnUiThread {
        val intent = Intent(Intent.ACTION_VIEW).apply {
          setDataAndType(contentUri, "application/vnd.android.package-archive")
          addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        startActivity(intent)
      }
      JSONObject().put("ok", true).put("apkFileName", file.name)
    }.getOrElse { err ->
      JSONObject().put("ok", false).put("error", err.message ?: "Could not launch Android package installer.")
    }
  }

  override fun shareBuiltApk(apkFileName: String): JSONObject {
    val file = apkBuilder.getBuiltApkFile(apkFileName)
      ?: return JSONObject().put("ok", false).put("error", "Built APK not found. Please build the APK first.")
    return runCatching {
      val contentUri = FileProvider.getUriForFile(this, "${packageName}.fileprovider", file)
      runOnUiThread {
        val intent = Intent(Intent.ACTION_SEND).apply {
          type = "application/vnd.android.package-archive"
          putExtra(Intent.EXTRA_STREAM, contentUri)
          putExtra(Intent.EXTRA_SUBJECT, file.name)
          addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        startActivity(Intent.createChooser(intent, "Share APK"))
      }
      JSONObject().put("ok", true).put("apkFileName", file.name)
    }.getOrElse { err ->
      JSONObject().put("ok", false).put("error", err.message ?: "Could not share APK file.")
    }
  }

  override fun requestNotificationPermission() {
    runOnUiThread {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        if (notificationHelper.isPermissionGranted()) {
          emitEvent("notificationPermissionResult", notificationHelper.getStatusJson().put("granted", true))
        } else {
          runCatching { notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS) }
            .onFailure {
              emitEvent("notificationPermissionResult", notificationHelper.getStatusJson().put("ok", false))
            }
        }
      } else {
        emitEvent("notificationPermissionResult", notificationHelper.getStatusJson().put("granted", notificationHelper.isPermissionGranted()))
      }
    }
  }

  override fun openExternalUrl(url: String): Boolean {
    val uri = runCatching { Uri.parse(url.trim()) }.getOrNull() ?: return false
    val allowed = uri.scheme.equals("https", ignoreCase = true) &&
      uri.host?.lowercase() in setOf("nihad.gt.tc", "www.nihad.gt.tc", "github.com", "docs.github.com")
    if (!allowed) return false
    return runCatching {
      runOnUiThread {
        val intent = Intent(Intent.ACTION_VIEW, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        startActivity(intent)
      }
      true
    }.getOrDefault(false)
  }

  override fun openLocalUrl(url: String): Boolean {
    val uri = runCatching { Uri.parse(url.trim()) }.getOrNull() ?: return false
    val allowed = uri.scheme.equals("http", ignoreCase = true) &&
      uri.host?.lowercase() in setOf("127.0.0.1", "localhost")
    if (!allowed) return false
    return runCatching {
      runOnUiThread {
        val intent = Intent(Intent.ACTION_VIEW, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        startActivity(intent)
      }
      true
    }.getOrDefault(false)
  }

  override fun previewLoad(url: String) {
    if (::previewOverlay.isInitialized) previewOverlay.loadUrl(url)
  }

  override fun previewBounds(leftDp: Double, topDp: Double, widthDp: Double, heightDp: Double, visible: Boolean, zoomPercent: Int) {
    if (::previewOverlay.isInitialized) previewOverlay.updateBounds(leftDp, topDp, widthDp, heightDp, visible, zoomPercent)
  }

  override fun previewReload() {
    if (::previewOverlay.isInitialized) previewOverlay.reload()
  }

  override fun previewBack() {
    if (::previewOverlay.isInitialized) previewOverlay.goBack()
  }

  override fun previewForward() {
    if (::previewOverlay.isInitialized) previewOverlay.goForward()
  }

  override fun previewHide() {
    if (::previewOverlay.isInitialized) previewOverlay.hide()
  }

  override fun previewSetDesktopMode(enabled: Boolean) {
    if (::previewOverlay.isInitialized) previewOverlay.setDesktopMode(enabled)
  }

  override fun clearWebViewCache(onComplete: () -> Unit) {
    runOnUiThread {
      runCatching { webView.clearCache(true) }
      onComplete()
    }
  }

  override fun onThemeChanged(effectiveDark: Boolean) {
    runOnUiThread { applySystemBars(effectiveDark) }
  }

  override fun emitCallback(requestId: String, payload: JSONObject) {
    val safeId = JSONObject.quote(requestId)
    val safeJson = payload.toString()
    runOnUiThread {
      if (::webView.isInitialized) {
        webView.evaluateJavascript("window.__onNativeCallback && window.__onNativeCallback($safeId, $safeJson);", null)
      }
    }
  }

  override fun emitEvent(eventName: String, payload: JSONObject) {
    val safeName = JSONObject.quote(eventName)
    val safeJson = payload.toString()
    runOnUiThread {
      if (::webView.isInitialized) {
        webView.evaluateJavascript("window.__onNativeEvent && window.__onNativeEvent($safeName, $safeJson);", null)
      }
    }
  }

  companion object {
    const val APP_HOST = "appassets.wabuilder.local"
  }
}
