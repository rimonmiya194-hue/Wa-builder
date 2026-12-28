package com.wabuilder.studio

import android.content.Context
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.provider.Settings
import android.webkit.JavascriptInterface
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

class WebAppBridge(
  private val context: Context,
  private val scope: CoroutineScope,
  private val settings: SettingsManager,
  private val storage: StorageManager,
  private val projects: ProjectManager,
  private val fileOps: FileOpsManager,
  private val server: LocalPreviewServer,
  private val exporter: ExportBackupManager,
  private val searcher: SearchManager,
  private val importer: ImportManager,
  private val apkBuilder: ApkBuilder,
  private val notifications: NotificationManagerHelper,
  private val callbacks: HostCallbacks
) {

  interface HostCallbacks {
    fun requestStoragePicker()
    fun requestZipImport()
    fun requestDirectoryImport()
    fun requestZipExport(projectName: String, includeMetadata: Boolean)
    fun requestMediaImport(projectName: String, parentRelPath: String)
    fun requestSingleFileImport(projectName: String, parentRelPath: String)
    fun requestApkIconImport(projectName: String)
    fun requestApkSave(apkFileName: String)
    fun installBuiltApk(apkFileName: String): JSONObject
    fun shareBuiltApk(apkFileName: String): JSONObject
    fun requestNotificationPermission()
    fun openFileExternal(projectName: String, relativePath: String): Boolean
    fun openExternalUrl(url: String): Boolean
    fun openLocalUrl(url: String): Boolean
    fun clearWebViewCache(onComplete: () -> Unit)
    fun onThemeChanged(effectiveDark: Boolean)
    fun emitCallback(requestId: String, payload: JSONObject)
    fun emitEvent(eventName: String, payload: JSONObject)
    fun previewLoad(url: String)
    fun previewBounds(leftDp: Double, topDp: Double, widthDp: Double, heightDp: Double, visible: Boolean, zoomPercent: Int)
    fun previewReload()
    fun previewBack()
    fun previewForward()
    fun previewHide()
    fun previewSetDesktopMode(enabled: Boolean)
  }

  @JavascriptInterface
  fun call(method: String, payloadJson: String, requestId: String) {
    val payload = runCatching {
      if (payloadJson.isBlank()) JSONObject() else JSONObject(payloadJson)
    }.getOrDefault(JSONObject())

    when (method) {
      "getAppInfo" -> {
        val pkgInfo = runCatching { context.packageManager.getPackageInfo(context.packageName, 0) }.getOrNull()
        val versionName = pkgInfo?.versionName ?: "1.0.0"
        val reducedMotion = runCatching {
          Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f
        }.getOrDefault(false)
        callbacks.emitCallback(
          requestId,
          JSONObject().apply {
            put("ok", true)
            put("appName", "WA Builder Studio")
            put("brandName", "WA Builder")
            put("storageFolder", StorageManager.ROOT_FOLDER_NAME)
            put("version", versionName)
            put("developer", "NIHAD AHMED")
            put("androidSdk", Build.VERSION.SDK_INT)
            put("systemReducedMotion", reducedMotion)
          }
        )
      }

      "getSettings" -> {
        callbacks.emitCallback(requestId, JSONObject().put("ok", true).put("settings", settings.toJson()))
      }

      "updateSettings" -> {
        val updated = settings.updateFromJson(payload)
        callbacks.onThemeChanged(settings.resolveEffectiveDark())
        callbacks.emitCallback(requestId, JSONObject().put("ok", true).put("settings", updated))
      }

      "getStorageStatus" -> {
        scope.launch(Dispatchers.IO) {
          callbacks.emitCallback(requestId, JSONObject().put("ok", true).put("storage", storage.getStorageStatusJson()))
        }
      }

      "pickStorageDirectory" -> {
        callbacks.requestStoragePicker()
        callbacks.emitCallback(requestId, JSONObject().put("ok", true).put("launched", true))
      }

      "pickZipImport" -> {
        callbacks.requestZipImport()
        callbacks.emitCallback(requestId, JSONObject().put("ok", true).put("launched", true))
      }

      "cancelImport" -> {
        importer.cancelCurrentImport()
        callbacks.emitCallback(requestId, JSONObject().put("ok", true))
      }

      "pickDirectoryImport" -> {
        callbacks.requestDirectoryImport()
        callbacks.emitCallback(requestId, JSONObject().put("ok", true).put("launched", true))
      }

      "cloneGitRepo" -> {
        scope.launch(Dispatchers.IO) {
          val res = importer.cloneFromGitHub(
            remoteUri = payload.optString("remoteUri", ""),
            branch = payload.optString("branch", ""),
            localDirName = payload.optString("localDirName", ""),
            username = payload.optString("username", ""),
            token = payload.optString("password", "")
          ) { pct, msg ->
            callbacks.emitEvent(
              "cloneProgress",
              JSONObject().put("percent", pct).put("message", msg)
            )
          }
          callbacks.emitCallback(requestId, res)
        }
      }

      "initGitRepo" -> {
        scope.launch(Dispatchers.IO) {
          val res = importer.initGitRepo(
            projectName = payload.optString("projectName", ""),
            remoteUrl = payload.optString("remoteUrl", ""),
            branch = payload.optString("branch", "main")
          )
          callbacks.emitCallback(requestId, res)
        }
      }

      "pickMediaFile" -> {
        callbacks.requestMediaImport(
          projectName = payload.optString("projectName", ""),
          parentRelPath = payload.optString("parentPath", "")
        )
        callbacks.emitCallback(requestId, JSONObject().put("ok", true).put("launched", true))
      }

      "importSingleFile" -> {
        callbacks.requestSingleFileImport(
          projectName = payload.optString("projectName", ""),
          parentRelPath = payload.optString("parentPath", "")
        )
        callbacks.emitCallback(requestId, JSONObject().put("ok", true).put("launched", true))
      }

      "openFileExternal" -> {
        scope.launch(Dispatchers.IO) {
          val opened = callbacks.openFileExternal(
            projectName = payload.optString("projectName", ""),
            relativePath = payload.optString("path", "")
          )
          callbacks.emitCallback(
            requestId,
            if (opened) JSONObject().put("ok", true)
            else JSONObject().put("ok", false).put("error", "No compatible app found to open this file.")
          )
        }
      }

      "readAppConfig" -> {
        scope.launch(Dispatchers.IO) {
          callbacks.emitCallback(requestId, fileOps.readAppConfig(payload.optString("projectName", "")))
        }
      }

      "saveAppConfig" -> {
        scope.launch(Dispatchers.IO) {
          val cfg = payload.optJSONObject("config") ?: JSONObject()
          callbacks.emitCallback(
            requestId,
            fileOps.saveAppConfig(payload.optString("projectName", ""), cfg)
          )
        }
      }

      "getTemplates" -> {
        callbacks.emitCallback(requestId, JSONObject().put("ok", true).put("templates", projects.listTemplatesJson()))
      }

      "listProjects" -> {
        scope.launch(Dispatchers.IO) {
          callbacks.emitCallback(requestId, projects.listProjectsJson())
        }
      }

      "validateProjectName" -> {
        scope.launch(Dispatchers.IO) {
          val name = payload.optString("name", "")
          val exclude = payload.optString("excludeName", "").ifBlank { null }
          callbacks.emitCallback(requestId, projects.validateProjectName(name, exclude))
        }
      }

      "createProject" -> {
        scope.launch(Dispatchers.IO) {
          val res = projects.createProject(
            rawName = payload.optString("name", ""),
            iconId = payload.optString("icon", "globe"),
            templateId = payload.optString("template", "blank"),
            description = payload.optString("description", "")
          )
          callbacks.emitCallback(requestId, res)
        }
      }

      "getProjectDetails" -> {
        scope.launch(Dispatchers.IO) {
          callbacks.emitCallback(requestId, projects.getProjectDetails(payload.optString("name", "")))
        }
      }

      "readFilePreview" -> {
        scope.launch(Dispatchers.IO) {
          callbacks.emitCallback(
            requestId,
            projects.readProjectFilePreview(
              projectName = payload.optString("projectName", ""),
              relativePath = payload.optString("path", "")
            )
          )
        }
      }

      "renameProject" -> {
        scope.launch(Dispatchers.IO) {
          callbacks.emitCallback(
            requestId,
            projects.renameProject(
              oldName = payload.optString("oldName", ""),
              rawNewName = payload.optString("newName", "")
            )
          )
        }
      }

      "duplicateProject" -> {
        scope.launch(Dispatchers.IO) {
          callbacks.emitCallback(
            requestId,
            projects.duplicateProject(
              sourceName = payload.optString("name", ""),
              requestedName = payload.optString("newName", "").ifBlank { null }
            )
          )
        }
      }

      "deleteProject" -> {
        scope.launch(Dispatchers.IO) {
          callbacks.emitCallback(requestId, projects.deleteProject(payload.optString("name", "")))
        }
      }

      "clearCache" -> {
        callbacks.clearWebViewCache {
          callbacks.emitCallback(requestId, JSONObject().put("ok", true))
        }
      }

      // === File Operations ===
      "readFile" -> {
        scope.launch(Dispatchers.IO) {
          callbacks.emitCallback(
            requestId,
            fileOps.readFile(
              projectName = payload.optString("projectName", ""),
              relativePath = payload.optString("path", ""),
              encoding = payload.optString("encoding", settings.editorEncoding)
            )
          )
        }
      }

      "saveFile" -> {
        scope.launch(Dispatchers.IO) {
          callbacks.emitCallback(
            requestId,
            fileOps.saveFile(
              projectName = payload.optString("projectName", ""),
              relativePath = payload.optString("path", ""),
              content = payload.optString("content", ""),
              encoding = payload.optString("encoding", settings.editorEncoding)
            )
          )
        }
      }

      "createFile" -> {
        scope.launch(Dispatchers.IO) {
          callbacks.emitCallback(
            requestId,
            fileOps.createFile(
              projectName = payload.optString("projectName", ""),
              parentRelPath = payload.optString("parentPath", ""),
              fileName = payload.optString("fileName", ""),
              initialContent = payload.optString("content", ""),
              overwrite = payload.optBoolean("overwrite", false)
            )
          )
        }
      }

      "createFolder" -> {
        scope.launch(Dispatchers.IO) {
          callbacks.emitCallback(
            requestId,
            fileOps.createFolder(
              projectName = payload.optString("projectName", ""),
              parentRelPath = payload.optString("parentPath", ""),
              folderName = payload.optString("folderName", "")
            )
          )
        }
      }

      "renameItem" -> {
        scope.launch(Dispatchers.IO) {
          callbacks.emitCallback(
            requestId,
            fileOps.renameItem(
              projectName = payload.optString("projectName", ""),
              relativePath = payload.optString("path", ""),
              newName = payload.optString("newName", "")
            )
          )
        }
      }

      "duplicateItem" -> {
        scope.launch(Dispatchers.IO) {
          callbacks.emitCallback(
            requestId,
            fileOps.duplicateItem(
              projectName = payload.optString("projectName", ""),
              relativePath = payload.optString("path", "")
            )
          )
        }
      }

      "deleteItems" -> {
        scope.launch(Dispatchers.IO) {
          val arr = payload.optJSONArray("paths") ?: JSONArray()
          callbacks.emitCallback(requestId, fileOps.deleteItems(payload.optString("projectName", ""), arr))
        }
      }

      "pasteItems" -> {
        scope.launch(Dispatchers.IO) {
          val arr = payload.optJSONArray("sourcePaths") ?: JSONArray()
          callbacks.emitCallback(
            requestId,
            fileOps.pasteItems(
              projectName = payload.optString("projectName", ""),
              sourcePaths = arr,
              destFolderRelPath = payload.optString("destFolder", ""),
              isMove = payload.optBoolean("isMove", false),
              overwrite = payload.optBoolean("overwrite", false)
            )
          )
        }
      }

      // === Local Preview Server & Isolated Preview WebView ===
      "startServer" -> {
        scope.launch(Dispatchers.IO) {
          val res = server.start(
            projectName = payload.optString("projectName", ""),
            preferredPort = payload.optInt("port", settings.previewPreferredPort)
          )
          callbacks.emitCallback(requestId, res)
        }
      }

      "stopServer" -> {
        scope.launch(Dispatchers.IO) {
          callbacks.previewHide()
          callbacks.emitCallback(requestId, server.stop())
        }
      }

      "getServerStatus" -> {
        callbacks.emitCallback(requestId, server.statusJson().put("ok", true))
      }

      "previewLoad" -> {
        callbacks.previewLoad(payload.optString("url", ""))
        callbacks.emitCallback(requestId, JSONObject().put("ok", true))
      }

      "previewBounds" -> {
        callbacks.previewBounds(
          leftDp = payload.optDouble("left", 0.0),
          topDp = payload.optDouble("top", 0.0),
          widthDp = payload.optDouble("width", 0.0),
          heightDp = payload.optDouble("height", 0.0),
          visible = payload.optBoolean("visible", false),
          zoomPercent = payload.optInt("zoom", 100)
        )
        callbacks.emitCallback(requestId, JSONObject().put("ok", true))
      }

      "previewReload" -> {
        callbacks.previewReload()
        callbacks.emitCallback(requestId, JSONObject().put("ok", true))
      }

      "previewBack" -> {
        callbacks.previewBack()
        callbacks.emitCallback(requestId, JSONObject().put("ok", true))
      }

      "previewForward" -> {
        callbacks.previewForward()
        callbacks.emitCallback(requestId, JSONObject().put("ok", true))
      }

      "previewHide" -> {
        callbacks.previewHide()
        callbacks.emitCallback(requestId, JSONObject().put("ok", true))
      }

      "previewSetDesktopMode" -> {
        callbacks.previewSetDesktopMode(payload.optBoolean("enabled", false))
        callbacks.emitCallback(requestId, JSONObject().put("ok", true))
      }

      // === Export, Share & Backup/Restore ===
      "exportProjectZip" -> {
        callbacks.requestZipExport(
          projectName = payload.optString("projectName", ""),
          includeMetadata = payload.optBoolean("includeMetadata", false)
        )
        callbacks.emitCallback(requestId, JSONObject().put("ok", true).put("launched", true))
      }

      "shareProjectZip" -> {
        scope.launch(Dispatchers.IO) {
          val pName = payload.optString("projectName", "")
          callbacks.emitEvent(
            "exportProgress",
            JSONObject().put("type", "share").put("percent", 4).put("message", "Preparing ZIP to share...")
          )
          val res = exporter.shareProjectZip(pName) { pct, msg ->
            callbacks.emitEvent(
              "exportProgress",
              JSONObject().put("type", "share").put("percent", pct).put("message", msg)
            )
          }
          callbacks.emitCallback(requestId, res)
        }
      }

      "createBackup" -> {
        scope.launch(Dispatchers.IO) {
          val arr = payload.optJSONArray("projectNames")
          val names = if (arr != null && arr.length() > 0) {
            (0 until arr.length()).mapNotNull { arr.optString(it, "").ifBlank { null } }
          } else null
          val res = exporter.createBackup(names) { pct, msg ->
            callbacks.emitEvent(
              "backupProgress",
              JSONObject().put("percent", pct).put("message", msg)
            )
          }
          callbacks.emitCallback(requestId, res)
        }
      }

      "listBackups" -> {
        scope.launch(Dispatchers.IO) {
          callbacks.emitCallback(requestId, exporter.listBackups())
        }
      }

      "restoreBackup" -> {
        scope.launch(Dispatchers.IO) {
          val res = exporter.restoreBackup(payload.optString("fileName", "")) { pct, msg ->
            callbacks.emitEvent(
              "backupProgress",
              JSONObject().put("percent", pct).put("message", msg)
            )
          }
          callbacks.emitCallback(requestId, res)
        }
      }

      "deleteBackup" -> {
        scope.launch(Dispatchers.IO) {
          callbacks.emitCallback(requestId, exporter.deleteBackup(payload.optString("fileName", "")))
        }
      }

      // === Global Search & Publishing Audit ===
      "searchProject" -> {
        scope.launch(Dispatchers.IO) {
          callbacks.emitCallback(
            requestId,
            searcher.searchProject(
              projectName = payload.optString("projectName", ""),
              query = payload.optString("query", ""),
              searchNames = payload.optBoolean("searchNames", true),
              searchContents = payload.optBoolean("searchContents", true),
              caseSensitive = payload.optBoolean("caseSensitive", false),
              wholeWord = payload.optBoolean("wholeWord", false),
              folderFilter = payload.optString("folderFilter", "")
            )
          )
        }
      }

      "auditStaticSite" -> {
        scope.launch(Dispatchers.IO) {
          callbacks.emitCallback(
            requestId,
            searcher.auditStaticSite(
              projectName = payload.optString("projectName", ""),
              outputFolder = payload.optString("outputFolder", "")
            )
          )
        }
      }

      // === Real On-Device Android APK Builder ===
      "buildProjectApk" -> {
        scope.launch(Dispatchers.IO) {
          val opts = ApkBuilder.BuildOptions(
            projectName = payload.optString("projectName", ""),
            appName = payload.optString("appName", ""),
            packageName = payload.optString("packageName", ""),
            versionName = payload.optString("versionName", "1.0.0"),
            versionCode = payload.optInt("versionCode", 1),
            homepage = payload.optString("homepage", "index.html"),
            titleBarColor = payload.optString("titleBarColor", "#0A162C"),
            orientation = payload.optString("orientation", "auto"),
            fullscreen = payload.optBoolean("fullscreen", false),
            hideTitleBar = payload.optBoolean("hideTitleBar", false),
            allowLongPress = payload.optBoolean("allowLongPress", true),
            showLoading = payload.optBoolean("showLoading", true),
            allowZoom = payload.optBoolean("allowZoom", false),
            pcMode = payload.optBoolean("pcMode", false),
            allowAutoplay = payload.optBoolean("allowAutoplay", false),
            allowCamera = payload.optBoolean("allowCamera", false),
            allowMicrophone = payload.optBoolean("allowMicrophone", false)
          )
          val result = apkBuilder.buildApk(opts) { pct, msg ->
            callbacks.emitEvent(
              "apkBuildProgress",
              JSONObject().put("percent", pct).put("message", msg)
            )
          }
          notifications.notifyApkBuildResult(
            appName = opts.appName.ifBlank { opts.projectName },
            success = result.optBoolean("ok", false),
            apkFileName = result.optString("apkFileName", ""),
            errorMessage = result.optString("error", "")
          )
          callbacks.emitCallback(requestId, result)
        }
      }

      "saveBuiltApk" -> {
        val fileName = payload.optString("apkFileName", "")
        callbacks.requestApkSave(fileName)
        callbacks.emitCallback(requestId, JSONObject().put("ok", true).put("launched", true))
      }

      "installBuiltApk" -> {
        val fileName = payload.optString("apkFileName", "")
        callbacks.emitCallback(requestId, callbacks.installBuiltApk(fileName))
      }

      "shareBuiltApk" -> {
        val fileName = payload.optString("apkFileName", "")
        callbacks.emitCallback(requestId, callbacks.shareBuiltApk(fileName))
      }

      "pickApkIcon" -> {
        callbacks.requestApkIconImport(payload.optString("projectName", ""))
        callbacks.emitCallback(requestId, JSONObject().put("ok", true).put("launched", true))
      }

      "listBuiltApks" -> {
        scope.launch(Dispatchers.IO) {
          callbacks.emitCallback(requestId, apkBuilder.listBuiltApks())
        }
      }

      "deleteBuiltApk" -> {
        scope.launch(Dispatchers.IO) {
          callbacks.emitCallback(requestId, apkBuilder.deleteBuiltApk(payload.optString("apkFileName", "")))
        }
      }

      "readFileDataUrl" -> {
        scope.launch(Dispatchers.IO) {
          val pName = payload.optString("projectName", "")
          val rel = payload.optString("path", "")
          val pair = fileOps.readProjectFileBytes(pName, rel)
          if (pair == null) {
            callbacks.emitCallback(requestId, JSONObject().put("ok", false).put("error", "File not found."))
          } else {
            val (name, bytes) = pair
            if (bytes.size > 4 * 1024 * 1024) {
              callbacks.emitCallback(requestId, JSONObject().put("ok", false).put("error", "Image is larger than 4 MB preview limit."))
            } else {
              val mime = StorageManager.guessMimeType(name)
              val b64 = android.util.Base64.encodeToString(bytes, android.util.Base64.NO_WRAP)
              callbacks.emitCallback(
                requestId,
                JSONObject()
                  .put("ok", true)
                  .put("name", name)
                  .put("mime", mime)
                  .put("sizeBytes", bytes.size)
                  .put("dataUrl", "data:$mime;base64,$b64")
              )
            }
          }
        }
      }

      "copyBundledAssetToProject" -> {
        scope.launch(Dispatchers.IO) {
          val pName = payload.optString("projectName", "")
          val assetPath = payload.optString("assetPath", "").trim().removePrefix("/")
          val targetFolder = payload.optString("targetFolder", "assets").trim().trim('/')
          val isAllowed = (assetPath.startsWith("img/") || assetPath.startsWith("fonts/")) &&
            !assetPath.contains("..") && !assetPath.contains("\\") && assetPath.isNotBlank()
          if (!isAllowed || pName.isBlank()) {
            callbacks.emitCallback(requestId, JSONObject().put("ok", false).put("error", "Invalid asset or project."))
            return@launch
          }
          val res = runCatching {
            if (targetFolder.isNotEmpty()) {
              var curParent = ""
              for (seg in targetFolder.split('/').filter { it.isNotBlank() && it != "." && it != ".." }) {
                fileOps.createFolder(pName, curParent, seg)
                curParent = if (curParent.isEmpty()) seg else "$curParent/$seg"
              }
            }
            val fileName = assetPath.substringAfterLast('/')
            val mime = StorageManager.guessMimeType(fileName)
            context.assets.open(assetPath).use { input ->
              fileOps.importStreamIntoProject(pName, targetFolder, fileName, mime, input)
            }
          }.getOrElse { err ->
            JSONObject().put("ok", false).put("error", err.message ?: "Failed to copy bundled asset.")
          }
          callbacks.emitCallback(requestId, res)
        }
      }

      // === Real Android Notifications & FCM Config Check ===
      "getNotificationStatus" -> {
        callbacks.emitCallback(requestId, notifications.getStatusJson())
      }

      "requestNotificationPermission" -> {
        callbacks.requestNotificationPermission()
        callbacks.emitCallback(requestId, JSONObject().put("ok", true).put("launched", true))
      }

      "updateNotificationPrefs" -> {
        if (payload.has("soundEnabled")) settings.notifSound = payload.optBoolean("soundEnabled", settings.notifSound)
        if (payload.has("vibrateEnabled")) settings.notifVibrate = payload.optBoolean("vibrateEnabled", settings.notifVibrate)
        if (payload.has("buildAlertsEnabled")) settings.notifBuildAlerts = payload.optBoolean("buildAlertsEnabled", settings.notifBuildAlerts)
        if (payload.has("pushEnabled")) settings.notifPushEnabled = payload.optBoolean("pushEnabled", settings.notifPushEnabled)
        notifications.ensureChannels()
        callbacks.emitCallback(requestId, notifications.getStatusJson())
      }

      // === Allowlisted URL Openers ===
      "openExternalUrl" -> {
        val opened = callbacks.openExternalUrl(payload.optString("url", ""))
        callbacks.emitCallback(
          requestId,
          if (opened) JSONObject().put("ok", true)
          else JSONObject().put("ok", false).put("error", "This URL is not permitted.")
        )
      }

      "openLocalUrl" -> {
        val opened = callbacks.openLocalUrl(payload.optString("url", ""))
        callbacks.emitCallback(
          requestId,
          if (opened) JSONObject().put("ok", true)
          else JSONObject().put("ok", false).put("error", "Only local 127.0.0.1 URLs can be opened here.")
        )
      }

      else -> {
        callbacks.emitCallback(
          requestId,
          JSONObject().put("ok", false).put("error", "Unknown native method: $method")
        )
      }
    }
  }

  @JavascriptInterface
  fun performHaptic(type: String) {
    if (!settings.hapticsEnabled) return
    runCatching {
      val vibrator: Vibrator? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        val manager = context.getSystemService(VibratorManager::class.java)
        manager?.defaultVibrator
      } else {
        @Suppress("DEPRECATION")
        context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
      }
      if (vibrator?.hasVibrator() != true) return
      val duration = when (type) {
        "heavy" -> 28L
        "success" -> 20L
        "medium" -> 14L
        else -> 8L
      }
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        val amplitude = when (type) {
          "heavy" -> 180
          "success" -> 140
          "medium" -> 110
          else -> 70
        }
        vibrator.vibrate(VibrationEffect.createOneShot(duration, amplitude))
      } else {
        @Suppress("DEPRECATION")
        vibrator.vibrate(duration)
      }
    }
  }
}
