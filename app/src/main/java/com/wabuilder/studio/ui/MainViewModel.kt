package com.wabuilder.studio.ui

import android.app.Application
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.webkit.WebStorage
import android.webkit.WebView
import androidx.core.content.FileProvider
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.wabuilder.studio.ApkBuilder
import com.wabuilder.studio.ExportBackupManager
import com.wabuilder.studio.FileOpsManager
import com.wabuilder.studio.ImportManager
import com.wabuilder.studio.LocalPreviewServer
import com.wabuilder.studio.NotificationManagerHelper
import com.wabuilder.studio.ProjectManager
import com.wabuilder.studio.SearchManager
import com.wabuilder.studio.SettingsManager
import com.wabuilder.studio.StorageManager
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream

data class MainUiState(
  val backStack: List<AppScreen> = listOf(AppScreen.Home),
  val homeTab: Int = 0, // 0 = Home, 1 = Templates (offline replacement for ideaSky)
  val storage: StorageInfo = StorageInfo(),
  val settings: AppSettingsState = AppSettingsState(),
  val projects: List<ProjectItem> = emptyList(),
  val templates: List<TemplateItem> = emptyList(),
  val workspaceFiles: List<FileEntry> = emptyList(),
  val workspaceFolder: String = "",
  val workspaceLoading: Boolean = false,
  val clipboard: ClipboardState? = null,
  val serverUrl: String = "",
  val serverRunning: Boolean = false,
  val serverProject: String = "",
  val openTabs: Map<String, List<EditorTab>> = emptyMap(),
  val activeTabPaths: Map<String, String> = emptyMap(),
  val editorCursorLine: Int = 1,
  val editorCursorCol: Int = 1,
  val builtApks: List<BuiltApkItem> = emptyList(),
  val apkForm: ApkBuildForm = ApkBuildForm(),
  val apkHtmlFiles: List<String> = listOf("index.html"),
  val apkHasCustomIcon: Boolean = false,
  val apkCustomIconBitmap: Bitmap? = null,
  val apkBuilding: Boolean = false,
  val apkProgress: Int = 0,
  val apkLogs: List<String> = emptyList(),
  val apkLastResult: ApkBuildResult? = null,
  val previewLogs: List<ConsoleLogItem> = emptyList(),
  val progressDialog: ProgressDialogState? = null,
  val imageViewer: ImageViewerState? = null,
  val searchResults: List<SearchHitItem> = emptyList(),
  val notifPermissionGranted: Boolean = false,
  val showStoragePrompt: Boolean = false,
  val pendingStorageAction: (() -> Unit)? = null
) {
  val currentScreen: AppScreen get() = backStack.lastOrNull() ?: AppScreen.Home
}

class MainViewModel(app: Application) : AndroidViewModel(app) {

  val settingsManager = SettingsManager(app)
  val storageManager = StorageManager(app, settingsManager)
  val projectManager = ProjectManager(storageManager)
  val fileOpsManager = FileOpsManager(storageManager)
  val importManager = ImportManager(app, storageManager, projectManager)
  val exportBackupManager = ExportBackupManager(app, storageManager, projectManager)
  val searchManager = SearchManager(storageManager)
  val localServer = LocalPreviewServer(storageManager)
  val apkBuilder = ApkBuilder(app, storageManager)
  val notificationHelper = NotificationManagerHelper(app, settingsManager)

  private val _uiState = MutableStateFlow(MainUiState())
  val uiState: StateFlow<MainUiState> = _uiState.asStateFlow()

  private val _toasts = MutableSharedFlow<String>(extraBufferCapacity = 16)
  val toasts: SharedFlow<String> = _toasts.asSharedFlow()

  private val _editorCommands = MutableSharedFlow<String>(extraBufferCapacity = 32)
  val editorCommands: SharedFlow<String> = _editorCommands.asSharedFlow()

  private var autosaveJob: Job? = null

  init {
    notificationHelper.ensureChannels()
    refreshAll()
  }

  fun toast(msg: String) {
    if (msg.isNotBlank()) _toasts.tryEmit(msg)
  }

  fun copyToClipboard(label: String, text: String) {
    val cm = getApplication<Application>().getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
    cm?.setPrimaryClip(ClipData.newPlainText(label, text))
    toast("Have copied.")
  }

  // ---- Navigation ----
  fun navigate(screen: AppScreen) {
    _uiState.update { st ->
      if (st.currentScreen == screen) st
      else st.copy(backStack = st.backStack + screen)
    }
    when (screen) {
      is AppScreen.Workspace -> loadWorkspaceFiles(screen.projectName)
      is AppScreen.AppConvert -> loadApkForm(screen.projectName)
      is AppScreen.BuiltApks -> refreshBuiltApks()
      is AppScreen.Editor -> {
        loadWorkspaceFiles(screen.projectName)
        screen.initialFilePath?.let { openFileInEditor(screen.projectName, it, screen.jumpLine) }
      }
      else -> Unit
    }
  }

  fun setHomeTab(tab: Int) {
    _uiState.update { it.copy(homeTab = tab.coerceIn(0, 1)) }
  }

  fun popBack(): Boolean {
    val st = _uiState.value
    return if (st.backStack.size > 1) {
      _uiState.update { it.copy(backStack = it.backStack.dropLast(1)) }
      true
    } else {
      false
    }
  }

  fun replaceTopWith(screen: AppScreen) {
    _uiState.update { st ->
      val next = if (st.backStack.size <= 1) listOf(screen) else st.backStack.dropLast(1) + screen
      st.copy(backStack = next)
    }
  }

  fun ensureStorageReady(action: () -> Unit) {
    val s = _uiState.value.storage
    if (s.configured && s.hasAccess) {
      action()
    } else {
      _uiState.update { it.copy(showStoragePrompt = true, pendingStorageAction = action) }
    }
  }

  fun dismissStoragePrompt() {
    _uiState.update { it.copy(showStoragePrompt = false, pendingStorageAction = null) }
  }

  // ---- Refresh & Settings ----
  fun refreshAll() {
    viewModelScope.launch(Dispatchers.IO) {
      val sJson = settingsManager.toJson()
      val stJson = storageManager.getStorageStatusJson()
      val tplArr = projectManager.listTemplatesJson()
      val projJson = projectManager.listProjectsJson()
      val apkJson = apkBuilder.listBuiltApks()
      val notifOk = notificationHelper.isPermissionGranted()

      val sState = parseSettings(sJson)
      val stInfo = StorageInfo(
        configured = stJson.optBoolean("configured", false),
        hasAccess = stJson.optBoolean("hasAccess", false),
        displayPath = stJson.optString("displayPath", ""),
        rootFolderName = stJson.optString("rootFolderName", "WA Builder Project")
      )
      val tpls = buildList {
        for (i in 0 until tplArr.length()) {
          val o = tplArr.optJSONObject(i) ?: continue
          add(
            TemplateItem(
              id = o.optString("id", "base"),
              name = o.optString("name", "Template"),
              subtitle = o.optString("description", o.optString("subtitle", "")),
              category = o.optString("category", "General"),
              icon = o.optString("icon", "globe")
            )
          )
        }
      }
      val projs = buildList {
        val arr = projJson.optJSONArray("projects") ?: JSONArray()
        for (i in 0 until arr.length()) {
          val o = arr.optJSONObject(i) ?: continue
          add(
            ProjectItem(
              name = o.optString("name", ""),
              icon = o.optString("icon", "globe"),
              template = o.optString("template", "base"),
              description = o.optString("description", ""),
              updatedAt = o.optLong("updatedAt", 0L),
              fileCount = o.optInt("fileCount", 0)
            )
          )
        }
      }.sortedByDescending { it.updatedAt }

      val apks = parseBuiltApks(apkJson)
      val srvUp = localServer.isRunning()
      val srvUrl = localServer.getBaseUrl()

      _uiState.update {
        it.copy(
          settings = sState,
          storage = stInfo,
          templates = tpls,
          projects = projs,
          builtApks = apks,
          serverRunning = srvUp,
          serverUrl = srvUrl,
          notifPermissionGranted = notifOk
        )
      }
    }
  }

  private fun parseSettings(o: JSONObject): AppSettingsState = AppSettingsState(
    theme = o.optString("theme", "light"),
    effectiveDark = settingsManager.resolveEffectiveDark(),
    language = o.optString("language", "system"),
    editorFontSize = o.optInt("editorFontSize", 14),
    editorFontFamily = o.optString("editorFontFamily", "sourcecode"),
    editorLineHeight = o.optDouble("editorLineHeight", 1.55).toFloat(),
    editorTabSize = o.optInt("editorTabSize", 2),
    editorLineNumbers = o.optBoolean("editorLineNumbers", true),
    editorWordWrap = o.optBoolean("editorWordWrap", true),
    editorAutosave = o.optBoolean("editorAutosave", true),
    symbolsBarPreset = o.optString("symbolsBarPreset", AppSettingsState.DEFAULT_SYMBOLS).ifBlank { AppSettingsState.DEFAULT_SYMBOLS },
    debugConsoleMode = o.optString("debugConsoleMode", "eruda"),
    previewPreferredPort = o.optInt("previewPreferredPort", 45267),
    phpServerEnabled = o.optBoolean("phpServerEnabled", true),
    phpServerAutoRestart = o.optBoolean("phpServerAutoRestart", true),
    phpServerMaxMemory = o.optInt("phpServerMaxMemory", 128),
    hapticsEnabled = o.optBoolean("hapticsEnabled", true),
    notifSound = o.optBoolean("notifSound", true),
    notifVibrate = o.optBoolean("notifVibrate", true),
    notifBuildAlerts = o.optBoolean("notifBuildAlerts", true)
  )

  private fun parseBuiltApks(json: JSONObject): List<BuiltApkItem> {
    val arr = json.optJSONArray("apks") ?: return emptyList()
    return buildList {
      for (i in 0 until arr.length()) {
        val o = arr.optJSONObject(i) ?: continue
        add(
          BuiltApkItem(
            fileName = o.optString("fileName", ""),
            sizeBytes = o.optLong("sizeBytes", 0L),
            createdAt = o.optLong("createdAt", 0L),
            signedV2 = o.optBoolean("signedV2", false)
          )
        )
      }
    }
  }

  fun updateSettings(patch: JSONObject, toastMsg: String? = null) {
    viewModelScope.launch(Dispatchers.IO) {
      val updated = settingsManager.updateFromJson(patch)
      _uiState.update { it.copy(settings = parseSettings(updated)) }
      if (!toastMsg.isNullOrBlank()) toast(toastMsg)
    }
  }

  fun refreshNotificationPermission() {
    _uiState.update { it.copy(notifPermissionGranted = notificationHelper.isPermissionGranted()) }
  }

  fun clearWebViewCache() {
    viewModelScope.launch(Dispatchers.Main) {
      runCatching {
        WebView(getApplication()).apply {
          clearCache(true)
          clearHistory()
          destroy()
        }
        WebStorage.getInstance().deleteAllData()
      }
      toast("Cache cleared.")
    }
  }

  // ---- Storage / SAF ----
  fun onStorageDirectoryPicked(uri: Uri) {
    viewModelScope.launch(Dispatchers.IO) {
      val res = storageManager.saveSelectedTreeUri(uri)
      if (res.optBoolean("ok", false)) {
        val pending = _uiState.value.pendingStorageAction
        _uiState.update { it.copy(showStoragePrompt = false, pendingStorageAction = null) }
        refreshAll()
        toast("Storage directory configured.")
        if (pending != null) {
          withContext(Dispatchers.Main) { pending() }
        }
      } else {
        toast(res.optString("error", "Could not configure storage directory."))
      }
    }
  }

  // ---- Projects ----
  fun createProject(name: String, iconId: String, templateId: String, description: String = "") {
    if (name.isBlank()) {
      toast("Please enter a project name.")
      return
    }
    viewModelScope.launch(Dispatchers.IO) {
      val res = projectManager.createProject(name.trim(), iconId, templateId, description)
      if (res.optBoolean("ok", false)) {
        val createdName = res.optJSONObject("project")?.optString("name", name.trim()) ?: name.trim()
        refreshAll()
        withContext(Dispatchers.Main) {
          navigate(AppScreen.Workspace(createdName))
        }
      } else {
        toast(res.optString("error", "Could not create project."))
      }
    }
  }

  fun renameProject(oldName: String, newName: String) {
    viewModelScope.launch(Dispatchers.IO) {
      val res = projectManager.renameProject(oldName, newName.trim())
      if (res.optBoolean("ok", false)) {
        refreshAll()
        toast("Renamed to ${newName.trim()}")
      } else {
        toast(res.optString("error", "Rename failed."))
      }
    }
  }

  fun duplicateProject(sourceName: String) {
    viewModelScope.launch(Dispatchers.IO) {
      val res = projectManager.duplicateProject(sourceName, null)
      if (res.optBoolean("ok", false)) {
        refreshAll()
        toast("Project duplicated.")
      } else {
        toast(res.optString("error", "Duplicate failed."))
      }
    }
  }

  fun deleteProject(name: String) {
    viewModelScope.launch(Dispatchers.IO) {
      val res = projectManager.deleteProject(name)
      if (res.optBoolean("ok", false)) {
        _uiState.update { st ->
          val nextTabs = st.openTabs - name
          val nextActive = st.activeTabPaths - name
          val cur = st.currentScreen
          val nextStack = if (cur is AppScreen.Workspace && cur.projectName == name) {
            listOf(AppScreen.Home)
          } else st.backStack
          st.copy(openTabs = nextTabs, activeTabPaths = nextActive, backStack = nextStack)
        }
        refreshAll()
        toast("Deleted $name")
      } else {
        toast(res.optString("error", "Delete failed."))
      }
    }
  }

  // ---- Imports & Git ----
  fun importZip(uri: Uri) {
    viewModelScope.launch(Dispatchers.IO) {
      _uiState.update { it.copy(progressDialog = ProgressDialogState("Import Project", "Reading ZIP...", 5, true)) }
      val res = importManager.importFromZip(uri) { pct, msg ->
        _uiState.update { it.copy(progressDialog = ProgressDialogState("Import Project", msg, pct, true)) }
      }
      _uiState.update { it.copy(progressDialog = null) }
      if (res.optBoolean("ok", false)) {
        val name = res.optString("projectName", "")
        refreshAll()
        toast("Import successfully.")
        if (name.isNotBlank()) withContext(Dispatchers.Main) { navigate(AppScreen.Workspace(name)) }
      } else {
        toast(res.optString("error", "Import failed."))
      }
    }
  }

  fun importDirectory(uri: Uri) {
    viewModelScope.launch(Dispatchers.IO) {
      _uiState.update { it.copy(progressDialog = ProgressDialogState("Import Project", "Copying folder...", 5, true)) }
      val res = importManager.importFromDirectory(uri) { pct, msg ->
        _uiState.update { it.copy(progressDialog = ProgressDialogState("Import Project", msg, pct, true)) }
      }
      _uiState.update { it.copy(progressDialog = null) }
      if (res.optBoolean("ok", false)) {
        val name = res.optString("projectName", "")
        refreshAll()
        toast("Import successfully.")
        if (name.isNotBlank()) withContext(Dispatchers.Main) { navigate(AppScreen.Workspace(name)) }
      } else {
        toast(res.optString("error", "Import failed."))
      }
    }
  }

  fun cancelImport() {
    importManager.cancelCurrentImport()
    _uiState.update { it.copy(progressDialog = null) }
  }

  fun cloneGitRepo(remoteUri: String, branch: String, localDirName: String, username: String, token: String) {
    if (remoteUri.isBlank() || localDirName.isBlank()) {
      toast("You must fill all the blanks.")
      return
    }
    viewModelScope.launch(Dispatchers.IO) {
      _uiState.update { it.copy(progressDialog = ProgressDialogState("Clone Git Repository", "Connecting...", 10)) }
      val res = importManager.cloneFromGitHub(remoteUri.trim(), branch.trim(), localDirName.trim(), username.trim(), token.trim()) { pct, msg ->
        _uiState.update { it.copy(progressDialog = ProgressDialogState("Clone Git Repository", msg, pct)) }
      }
      _uiState.update { it.copy(progressDialog = null) }
      if (res.optBoolean("ok", false)) {
        val pName = res.optString("projectName", localDirName.trim())
        refreshAll()
        toast("Cloned $pName")
        withContext(Dispatchers.Main) { navigate(AppScreen.Workspace(pName)) }
      } else {
        toast(res.optString("error", "Clone failed."))
      }
    }
  }

  fun initGitRepo(projectName: String) {
    viewModelScope.launch(Dispatchers.IO) {
      val res = importManager.initGitRepo(projectName)
      if (res.optBoolean("ok", false)) {
        loadWorkspaceFiles(projectName)
        toast("Git repository initialized.")
      } else {
        toast(res.optString("error", "Initialization is not successful."))
      }
    }
  }

  // ---- Workspace & Files ----
  fun loadWorkspaceFiles(projectName: String, resetFolder: Boolean = false) {
    viewModelScope.launch(Dispatchers.IO) {
      _uiState.update {
        it.copy(
          workspaceLoading = true,
          workspaceFolder = if (resetFolder) "" else it.workspaceFolder
        )
      }
      val res = projectManager.getProjectDetails(projectName)
      val list = buildList {
        val arr = res.optJSONArray("files") ?: JSONArray()
        for (i in 0 until arr.length()) {
          val o = arr.optJSONObject(i) ?: continue
          val nm = o.optString("name", "")
          add(
            FileEntry(
              name = nm,
              path = o.optString("path", nm),
              isDirectory = o.optBoolean("isDirectory", false),
              size = o.optLong("size", 0L),
              lastModified = o.optLong("lastModified", 0L),
              extension = nm.substringAfterLast('.', "").lowercase()
            )
          )
        }
      }
      _uiState.update { it.copy(workspaceFiles = list, workspaceLoading = false) }
    }
  }

  fun setWorkspaceFolder(folder: String) {
    _uiState.update { it.copy(workspaceFolder = folder) }
  }

  fun createFile(projectName: String, parentFolder: String, fileName: String, starterContent: String) {
    viewModelScope.launch(Dispatchers.IO) {
      val res = fileOpsManager.createFile(projectName, parentFolder, fileName.trim(), starterContent)
      if (res.optBoolean("ok", false)) {
        loadWorkspaceFiles(projectName)
        toast("Created $fileName")
      } else {
        toast(res.optString("error", "Could not create file."))
      }
    }
  }

  fun createFolder(projectName: String, parentFolder: String, folderName: String) {
    viewModelScope.launch(Dispatchers.IO) {
      val res = fileOpsManager.createFolder(projectName, parentFolder, folderName.trim())
      if (res.optBoolean("ok", false)) {
        loadWorkspaceFiles(projectName)
        toast("Created folder $folderName")
      } else {
        toast(res.optString("error", "Could not create folder."))
      }
    }
  }

  fun renameItem(projectName: String, path: String, newName: String) {
    viewModelScope.launch(Dispatchers.IO) {
      val res = fileOpsManager.renameItem(projectName, path, newName.trim())
      if (res.optBoolean("ok", false)) {
        loadWorkspaceFiles(projectName)
        toast("Renamed.")
      } else {
        toast(res.optString("error", "Rename failed."))
      }
    }
  }

  fun duplicateItem(projectName: String, path: String) {
    viewModelScope.launch(Dispatchers.IO) {
      val res = fileOpsManager.duplicateItem(projectName, path)
      if (res.optBoolean("ok", false)) {
        loadWorkspaceFiles(projectName)
        toast("Duplicated.")
      } else {
        toast(res.optString("error", "Duplicate failed."))
      }
    }
  }

  fun deleteItem(projectName: String, path: String) {
    viewModelScope.launch(Dispatchers.IO) {
      val res = fileOpsManager.deleteItems(projectName, JSONArray().put(path))
      if (res.optBoolean("ok", false)) {
        loadWorkspaceFiles(projectName)
        toast("Deleted.")
      } else {
        toast(res.optString("error", "Delete failed."))
      }
    }
  }

  fun setClipboard(mode: String, path: String) {
    _uiState.update { it.copy(clipboard = ClipboardState(mode, path)) }
    toast("Navigate to target folder and tap PASTE.")
  }

  fun clearClipboard() {
    _uiState.update { it.copy(clipboard = null) }
  }

  fun pasteClipboard(projectName: String, destFolder: String) {
    val cb = _uiState.value.clipboard ?: return
    viewModelScope.launch(Dispatchers.IO) {
      val res = fileOpsManager.pasteItems(
        projectName = projectName,
        sourcePaths = JSONArray().put(cb.path),
        destFolderRelPath = destFolder,
        isMove = cb.mode == "move",
        overwrite = false
      )
      _uiState.update { it.copy(clipboard = null) }
      if (res.optBoolean("ok", false)) {
        loadWorkspaceFiles(projectName)
        toast(if (cb.mode == "move") "Moved." else "Copied.")
      } else {
        toast(res.optString("error", "Operation failed."))
      }
    }
  }

  fun importSingleUriIntoProject(projectName: String, parentFolder: String, uri: Uri) {
    viewModelScope.launch(Dispatchers.IO) {
      val resolver = getApplication<Application>().contentResolver
      val name = queryUriFileName(uri) ?: "imported_${System.currentTimeMillis()}"
      val mime = resolver.getType(uri) ?: StorageManager.guessMimeType(name)
      val res = resolver.openInputStream(uri)?.use { stream ->
        fileOpsManager.importStreamIntoProject(projectName, parentFolder, name, mime, stream)
      }
      if (res != null && res.optBoolean("ok", false)) {
        loadWorkspaceFiles(projectName)
        toast("Import successfully: $name")
      } else {
        toast(res?.optString("error") ?: "Import failed.")
      }
    }
  }

  private fun queryUriFileName(uri: Uri): String? {
    val resolver = getApplication<Application>().contentResolver
    return runCatching {
      resolver.query(uri, arrayOf(android.provider.OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
        if (c.moveToFirst()) c.getString(0) else null
      }
    }.getOrNull()
  }

  fun openImageViewer(projectName: String, path: String) {
    viewModelScope.launch(Dispatchers.IO) {
      val pair = fileOpsManager.readProjectFileBytes(projectName, path)
      if (pair == null) {
        toast("The image is too big or has been damaged.")
        return@launch
      }
      val (name, bytes) = pair
      val bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
      if (bmp == null) {
        toast("The image is too big or has been damaged.")
        return@launch
      }
      _uiState.update {
        it.copy(
          imageViewer = ImageViewerState(
            fileName = name,
            mime = StorageManager.guessMimeType(name),
            sizeBytes = bytes.size.toLong(),
            bitmap = bmp
          )
        )
      }
    }
  }

  fun dismissImageViewer() {
    _uiState.update { it.copy(imageViewer = null) }
  }

  fun openFileExternally(projectName: String, path: String) {
    viewModelScope.launch(Dispatchers.IO) {
      val pair = fileOpsManager.readProjectFileBytes(projectName, path)
      if (pair == null) {
        toast("Could not open file.")
        return@launch
      }
      val (name, bytes) = pair
      val ctx = getApplication<Application>()
      val tmpDir = File(ctx.cacheDir, "shared_files").apply { mkdirs() }
      val tmpFile = File(tmpDir, name)
      FileOutputStream(tmpFile).use { it.write(bytes) }
      val uri = FileProvider.getUriForFile(ctx, "${ctx.packageName}.fileprovider", tmpFile)
      val intent = Intent(Intent.ACTION_VIEW).apply {
        setDataAndType(uri, StorageManager.guessMimeType(name))
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      withContext(Dispatchers.Main) {
        runCatching { ctx.startActivity(Intent.createChooser(intent, "Open with Other Apps").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
          .onFailure { toast("You have not installed relative App.") }
      }
    }
  }

  fun searchInProject(projectName: String, query: String) {
    if (query.isBlank()) {
      _uiState.update { it.copy(searchResults = emptyList()) }
      return
    }
    viewModelScope.launch(Dispatchers.IO) {
      val res = searchManager.searchProject(projectName, query)
      val hits = buildList {
        val arr = res.optJSONArray("results") ?: JSONArray()
        for (i in 0 until arr.length()) {
          val o = arr.optJSONObject(i) ?: continue
          add(
            SearchHitItem(
              path = o.optString("path", ""),
              name = o.optString("name", ""),
              line = o.optInt("line", 1),
              snippet = o.optString("snippet", o.optString("matchText", "")),
              isNameMatch = o.optBoolean("isNameMatch", false)
            )
          )
        }
      }
      _uiState.update { it.copy(searchResults = hits) }
    }
  }

  // ---- Local HTTP Server ----
  fun startServer(projectName: String, openPreviewAfter: Boolean = false, entryPath: String = "index.html") {
    viewModelScope.launch(Dispatchers.IO) {
      val port = _uiState.value.settings.previewPreferredPort
      val res = localServer.start(projectName, port)
      if (res.optBoolean("ok", false)) {
        val url = res.optString("url", localServer.getBaseUrl())
        _uiState.update { it.copy(serverRunning = true, serverUrl = url, serverProject = projectName) }
        if (openPreviewAfter) {
          withContext(Dispatchers.Main) { navigate(AppScreen.Preview(projectName, entryPath)) }
        }
      } else {
        toast(res.optString("error", "Could not start local server."))
      }
    }
  }

  fun stopServer() {
    viewModelScope.launch(Dispatchers.IO) {
      localServer.stop()
      _uiState.update { it.copy(serverRunning = false, serverUrl = "", serverProject = "") }
      toast("Local server stopped.")
    }
  }

  fun addPreviewLog(level: String, message: String, source: String = "", line: Int = 0) {
    _uiState.update { st ->
      val next = (st.previewLogs + ConsoleLogItem(level.lowercase(), message, source, line)).takeLast(250)
      st.copy(previewLogs = next)
    }
  }

  fun clearPreviewLogs() {
    _uiState.update { it.copy(previewLogs = emptyList()) }
  }

  // ---- Editor Tabs & Code ----
  fun detectLanguage(fileName: String): String {
    return when (fileName.substringAfterLast('.', "").lowercase()) {
      "html", "htm" -> "html"
      "css" -> "css"
      "scss", "sass" -> "scss"
      "js", "mjs", "cjs" -> "javascript"
      "ts", "tsx" -> "typescript"
      "json" -> "json"
      "xml", "svg" -> "xml"
      "php" -> "php"
      "sql" -> "sql"
      "md", "markdown" -> "markdown"
      "yaml", "yml" -> "yaml"
      else -> "text"
    }
  }

  fun openFileInEditor(projectName: String, path: String, jumpLine: Int? = null) {
    val existingTabs = _uiState.value.openTabs[projectName].orEmpty()
    val existing = existingTabs.firstOrNull { it.path == path }
    if (existing != null) {
      _uiState.update { st ->
        val nextActive = st.activeTabPaths.toMutableMap().apply { put(projectName, path) }
        st.copy(activeTabPaths = nextActive)
      }
      if (jumpLine != null) {
        viewModelScope.launch {
          delay(120)
          _editorCommands.emit("window.EditorHost && window.EditorHost.goToLine($jumpLine);")
        }
      }
      return
    }
    viewModelScope.launch(Dispatchers.IO) {
      val res = fileOpsManager.readFile(projectName, path, "UTF-8")
      if (!res.optBoolean("ok", false)) {
        toast(res.optString("error", "Could not open file."))
        return@launch
      }
      if (res.optBoolean("binary", false)) {
        toast("Binary file cannot be edited as text.")
        return@launch
      }
      val content = res.optString("content", "")
      val name = res.optString("name", path.substringAfterLast('/'))
      val tab = EditorTab(
        path = path,
        name = name,
        language = detectLanguage(name),
        content = content,
        savedContent = content,
        dirty = false
      )
      _uiState.update { st ->
        val list = st.openTabs[projectName].orEmpty() + tab
        st.copy(
          openTabs = st.openTabs + (projectName to list),
          activeTabPaths = st.activeTabPaths + (projectName to path)
        )
      }
      if (jumpLine != null) {
        delay(220)
        _editorCommands.emit("window.EditorHost && window.EditorHost.goToLine($jumpLine);")
      }
    }
  }

  fun switchEditorTab(projectName: String, path: String) {
    _uiState.update { st ->
      st.copy(activeTabPaths = st.activeTabPaths + (projectName to path))
    }
  }

  fun onEditorTextChanged(projectName: String, path: String, newText: String) {
    _uiState.update { st ->
      val tabs = st.openTabs[projectName].orEmpty()
      val updated = tabs.map { t ->
        if (t.path == path) t.copy(content = newText, dirty = newText != t.savedContent) else t
      }
      st.copy(openTabs = st.openTabs + (projectName to updated))
    }
    if (_uiState.value.settings.editorAutosave) {
      autosaveJob?.cancel()
      autosaveJob = viewModelScope.launch {
        delay(1200)
        saveTab(projectName, path, silent = true)
      }
    }
  }

  fun onEditorCursorChanged(line: Int, col: Int) {
    _uiState.update { it.copy(editorCursorLine = line, editorCursorCol = col) }
  }

  fun saveTab(projectName: String, path: String, silent: Boolean = false) {
    val tab = _uiState.value.openTabs[projectName].orEmpty().firstOrNull { it.path == path } ?: return
    viewModelScope.launch(Dispatchers.IO) {
      val res = fileOpsManager.saveFile(projectName, tab.path, tab.content, "UTF-8")
      if (res.optBoolean("ok", false)) {
        _uiState.update { st ->
          val updated = st.openTabs[projectName].orEmpty().map { t ->
            if (t.path == path) t.copy(savedContent = tab.content, dirty = false) else t
          }
          st.copy(openTabs = st.openTabs + (projectName to updated))
        }
        if (!silent) toast("Saved.")
      } else {
        if (!silent) toast(res.optString("error", "Save failed."))
      }
    }
  }

  fun saveAllDirtyAndPreview(projectName: String, entryPath: String) {
    viewModelScope.launch(Dispatchers.IO) {
      autosaveJob?.cancel()
      val tabs = _uiState.value.openTabs[projectName].orEmpty()
      for (t in tabs) {
        if (t.dirty) {
          val res = fileOpsManager.saveFile(projectName, t.path, t.content, "UTF-8")
          if (res.optBoolean("ok", false)) {
            _uiState.update { st ->
              val updated = st.openTabs[projectName].orEmpty().map { x ->
                if (x.path == t.path) x.copy(savedContent = t.content, dirty = false) else x
              }
              st.copy(openTabs = st.openTabs + (projectName to updated))
            }
          }
        }
      }
      val srv = localServer.start(projectName, _uiState.value.settings.previewPreferredPort)
      if (srv.optBoolean("ok", false)) {
        val url = srv.optString("url", localServer.getBaseUrl())
        _uiState.update { it.copy(serverRunning = true, serverUrl = url, serverProject = projectName) }
        withContext(Dispatchers.Main) {
          navigate(AppScreen.Preview(projectName, entryPath))
        }
      } else {
        toast(srv.optString("error", "Could not start preview server."))
      }
    }
  }

  fun closeTab(projectName: String, path: String) {
    _uiState.update { st ->
      val list = st.openTabs[projectName].orEmpty()
      val idx = list.indexOfFirst { it.path == path }
      if (idx == -1) return@update st
      val nextList = list.filterNot { it.path == path }
      val curActive = st.activeTabPaths[projectName]
      val nextActive = if (curActive == path) {
        nextList.getOrNull((idx - 1).coerceAtLeast(0))?.path ?: ""
      } else curActive ?: ""
      st.copy(
        openTabs = st.openTabs + (projectName to nextList),
        activeTabPaths = st.activeTabPaths + (projectName to nextActive)
      )
    }
  }

  fun closeOtherTabs(projectName: String) {
    _uiState.update { st ->
      val activePath = st.activeTabPaths[projectName]
      val keep = st.openTabs[projectName].orEmpty().filter { it.path == activePath }
      st.copy(openTabs = st.openTabs + (projectName to keep))
    }
  }

  fun closeAllTabs(projectName: String) {
    _uiState.update { st ->
      st.copy(
        openTabs = st.openTabs + (projectName to emptyList()),
        activeTabPaths = st.activeTabPaths + (projectName to "")
      )
    }
  }

  fun sendEditorJs(js: String) {
    _editorCommands.tryEmit(js)
  }

  // ---- Export ZIP & Share ----
  fun exportProjectZip(projectName: String, destUri: Uri, includeMeta: Boolean = false) {
    viewModelScope.launch(Dispatchers.IO) {
      _uiState.update { it.copy(progressDialog = ProgressDialogState("Pack to Compressed File", "Packing...", 5)) }
      val res = exportBackupManager.exportProjectToUri(projectName, destUri, includeMeta, null) { pct, msg ->
        _uiState.update { it.copy(progressDialog = ProgressDialogState("Pack to Compressed File", msg, pct)) }
      }
      _uiState.update { it.copy(progressDialog = null) }
      if (res.optBoolean("ok", false)) toast("ZIP exported successfully.")
      else toast(res.optString("error", "ZIP export failed."))
    }
  }

  fun shareProjectZip(projectName: String) {
    viewModelScope.launch(Dispatchers.IO) {
      _uiState.update { it.copy(progressDialog = ProgressDialogState("Share ZIP", "Packing...", 10)) }
      val res = exportBackupManager.shareProjectZip(projectName) { pct, msg ->
        _uiState.update { it.copy(progressDialog = ProgressDialogState("Share ZIP", msg, pct)) }
      }
      _uiState.update { it.copy(progressDialog = null) }
      if (res.optBoolean("ok", false)) {
        val filePath = res.optString("filePath", "")
        if (filePath.isNotBlank()) {
          val ctx = getApplication<Application>()
          val f = File(filePath)
          val uri = FileProvider.getUriForFile(ctx, "${ctx.packageName}.fileprovider", f)
          val intent = Intent(Intent.ACTION_SEND).apply {
            type = "application/zip"
            putExtra(Intent.EXTRA_STREAM, uri)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
          }
          withContext(Dispatchers.Main) {
            runCatching { ctx.startActivity(Intent.createChooser(intent, "Share ZIP").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
          }
        }
      } else {
        toast(res.optString("error", "Share failed."))
      }
    }
  }

  // ---- APK Builder (Real On-Device Signed APK Compiler) ----
  fun loadApkForm(projectName: String) {
    viewModelScope.launch(Dispatchers.IO) {
      val slug = projectName.lowercase().replace(Regex("[^a-z0-9]+"), "").take(24).let {
        if (it.isNotEmpty() && it[0].isLetter()) it else "app${it.ifEmpty { "1" }}"
      }
      val cfgRes = fileOpsManager.readAppConfig(projectName)
      val detRes = projectManager.getProjectDetails(projectName)
      val files = detRes.optJSONArray("files") ?: JSONArray()
      val htmls = buildList {
        for (i in 0 until files.length()) {
          val o = files.optJSONObject(i) ?: continue
          if (!o.optBoolean("isDirectory", false)) {
            val p = o.optString("path", "")
            if (p.endsWith(".html", true) || p.endsWith(".htm", true)) add(p)
          }
        }
      }.ifEmpty { listOf("index.html") }

      var hasIcon = false
      var iconBmp: Bitmap? = null
      for (cand in listOf("app-icon.png", "icon.png")) {
        val bytesPair = fileOpsManager.readProjectFileBytes(projectName, cand)
        if (bytesPair != null) {
          val bmp = BitmapFactory.decodeByteArray(bytesPair.second, 0, bytesPair.second.size)
          if (bmp != null) {
            hasIcon = true
            iconBmp = bmp
            break
          }
        }
      }

      val c = cfgRes.optJSONObject("config")
      val form = ApkBuildForm(
        projectName = projectName,
        appName = c?.optString("appName")?.ifBlank { null } ?: projectName,
        packageName = c?.optString("packageName")?.ifBlank { null } ?: "com.wabuilder.$slug",
        versionName = c?.optString("versionName")?.ifBlank { null } ?: "1.0.0",
        versionCode = (c?.optInt("versionCode", 1) ?: 1).coerceAtLeast(1),
        homepage = c?.optString("homepage")?.ifBlank { null } ?: htmls.first(),
        titleBarColor = c?.optString("titleBarColor")?.takeIf { Regex("^#[0-9a-fA-F]{6}$").matches(it) } ?: "#007BFF",
        orientation = c?.optString("orientation")?.ifBlank { null } ?: "auto",
        fullscreen = c?.optBoolean("fullscreen", false) ?: false,
        hideTitleBar = c?.optBoolean("hideTitleBar", false) ?: false,
        allowLongPress = c?.optBoolean("allowLongPress", true) ?: true,
        showLoading = c?.optBoolean("showLoading", true) ?: true,
        allowZoom = c?.optBoolean("allowZoom", false) ?: false,
        pcMode = c?.optBoolean("pcMode", false) ?: false,
        allowAutoplay = c?.optBoolean("allowAutoplay", false) ?: false,
        allowCamera = c?.optBoolean("allowCamera", false) ?: false,
        allowMicrophone = c?.optBoolean("allowMicrophone", false) ?: false
      )
      val apks = parseBuiltApks(apkBuilder.listBuiltApks())
      _uiState.update {
        it.copy(
          apkForm = form,
          apkHtmlFiles = htmls,
          apkHasCustomIcon = hasIcon,
          apkCustomIconBitmap = iconBmp,
          builtApks = apks,
          apkLastResult = null
        )
      }
    }
  }

  fun updateApkForm(transform: (ApkBuildForm) -> ApkBuildForm) {
    _uiState.update { it.copy(apkForm = transform(it.apkForm)) }
  }

  fun saveApkIcon(projectName: String, uri: Uri) {
    viewModelScope.launch(Dispatchers.IO) {
      val ctx = getApplication<Application>()
      val rawBytes = ctx.contentResolver.openInputStream(uri)?.use { it.readBytes() }
      if (rawBytes == null) {
        toast("Could not read image.")
        return@launch
      }
      val bmp = BitmapFactory.decodeByteArray(rawBytes, 0, rawBytes.size)
      if (bmp == null) {
        toast("Invalid image file.")
        return@launch
      }
      val scaled = Bitmap.createScaledBitmap(bmp, 256, 256, true)
      val out = java.io.ByteArrayOutputStream()
      scaled.compress(Bitmap.CompressFormat.PNG, 100, out)
      val pngBytes = out.toByteArray()
      val res = fileOpsManager.importStreamIntoProject(projectName, "", "app-icon.png", "image/png", java.io.ByteArrayInputStream(pngBytes))
      if (res.optBoolean("ok", false)) {
        _uiState.update { it.copy(apkHasCustomIcon = true, apkCustomIconBitmap = scaled) }
        toast("App icon updated.")
      } else {
        toast(res.optString("error", "Could not save icon."))
      }
    }
  }

  fun saveApkConfigOnly(form: ApkBuildForm) {
    viewModelScope.launch(Dispatchers.IO) {
      val obj = JSONObject().apply {
        put("appName", form.appName)
        put("packageName", form.packageName.lowercase())
        put("versionName", form.versionName)
        put("versionCode", form.versionCode)
        put("homepage", form.homepage)
        put("titleBarColor", form.titleBarColor)
        put("orientation", form.orientation)
        put("fullscreen", form.fullscreen)
        put("hideTitleBar", form.hideTitleBar)
        put("allowLongPress", form.allowLongPress)
        put("showLoading", form.showLoading)
        put("allowZoom", form.allowZoom)
        put("pcMode", form.pcMode)
        put("allowAutoplay", form.allowAutoplay)
        put("allowCamera", form.allowCamera)
        put("allowMicrophone", form.allowMicrophone)
      }
      val res = fileOpsManager.saveAppConfig(form.projectName, obj)
      toast(if (res.optBoolean("ok", false)) "Configuration saved." else res.optString("error", "Save failed."))
    }
  }

  fun buildSignedApk(form: ApkBuildForm) {
    if (!Regex("^[a-z][a-z0-9_]*(\\.[a-z][a-z0-9_]*)+$").matches(form.packageName.trim().lowercase())) {
      toast("Invalid package name (e.g. com.company.app).")
      return
    }
    if (!Regex("^#[0-9a-fA-F]{6}$").matches(form.titleBarColor.trim())) {
      toast("Invalid Background Color of Title Bar (6-digit HEX).")
      return
    }
    viewModelScope.launch(Dispatchers.IO) {
      _uiState.update { it.copy(apkBuilding = true, apkProgress = 2, apkLogs = listOf("[START] Preparing ${form.appName}..."), apkLastResult = null) }
      val opts = ApkBuilder.BuildOptions(
        projectName = form.projectName,
        appName = form.appName.ifBlank { form.projectName },
        packageName = form.packageName.trim().lowercase(),
        versionName = form.versionName.ifBlank { "1.0.0" },
        versionCode = form.versionCode.coerceAtLeast(1),
        homepage = form.homepage.ifBlank { "index.html" },
        titleBarColor = form.titleBarColor.trim(),
        orientation = form.orientation,
        fullscreen = form.fullscreen,
        hideTitleBar = form.hideTitleBar,
        allowLongPress = form.allowLongPress,
        showLoading = form.showLoading,
        allowZoom = form.allowZoom,
        pcMode = form.pcMode,
        allowAutoplay = form.allowAutoplay,
        allowCamera = form.allowCamera,
        allowMicrophone = form.allowMicrophone
      )
      val res = apkBuilder.buildApk(opts) { pct, msg ->
        _uiState.update { st ->
          st.copy(apkProgress = pct, apkLogs = (st.apkLogs + msg).takeLast(120))
        }
      }
      val ok = res.optBoolean("ok", false)
      val apkFileName = res.optString("apkFileName", "")
      val sizeBytes = res.optLong("sizeBytes", 0L)
      val err = res.optString("error", "APK build failed.")
      if (ok) {
        notificationHelper.notifyApkBuildResult(opts.appName, true, apkFileName, "")
      } else {
        notificationHelper.notifyApkBuildResult(opts.appName, false, "", err)
      }
      val refreshedApks = parseBuiltApks(apkBuilder.listBuiltApks())
      _uiState.update {
        it.copy(
          apkBuilding = false,
          apkProgress = if (ok) 100 else it.apkProgress,
          builtApks = refreshedApks,
          apkLastResult = if (ok) {
            ApkBuildResult(true, apkFileName, sizeBytes, opts.appName, opts.packageName)
          } else {
            ApkBuildResult(false, error = err)
          }
        )
      }
      toast(if (ok) "Conversion Finished: $apkFileName" else err)
    }
  }

  fun refreshBuiltApks() {
    viewModelScope.launch(Dispatchers.IO) {
      _uiState.update { it.copy(builtApks = parseBuiltApks(apkBuilder.listBuiltApks())) }
    }
  }

  fun installBuiltApk(apkFileName: String) {
    val file = apkBuilder.getBuiltApkFile(apkFileName)
    if (file == null) {
      toast("APK file not found.")
      return
    }
    val ctx = getApplication<Application>()
    val uri = FileProvider.getUriForFile(ctx, "${ctx.packageName}.fileprovider", file)
    val intent = Intent(Intent.ACTION_VIEW).apply {
      setDataAndType(uri, "application/vnd.android.package-archive")
      addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
    }
    runCatching { ctx.startActivity(intent) }
      .onFailure { toast("Could not launch package installer.") }
  }

  fun saveBuiltApkToUri(apkFileName: String, destUri: Uri) {
    viewModelScope.launch(Dispatchers.IO) {
      val res = apkBuilder.exportBuiltApkToUri(apkFileName, destUri)
      toast(if (res.optBoolean("ok", false)) "APK saved." else res.optString("error", "Save failed."))
    }
  }

  fun shareBuiltApk(apkFileName: String) {
    val file = apkBuilder.getBuiltApkFile(apkFileName) ?: run {
      toast("APK file not found.")
      return
    }
    val ctx = getApplication<Application>()
    val uri = FileProvider.getUriForFile(ctx, "${ctx.packageName}.fileprovider", file)
    val intent = Intent(Intent.ACTION_SEND).apply {
      type = "application/vnd.android.package-archive"
      putExtra(Intent.EXTRA_STREAM, uri)
      addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
    }
    runCatching { ctx.startActivity(Intent.createChooser(intent, "Share APK").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
      .onFailure { toast("Could not share APK.") }
  }

  fun deleteBuiltApk(apkFileName: String) {
    viewModelScope.launch(Dispatchers.IO) {
      val res = apkBuilder.deleteBuiltApk(apkFileName)
      if (res.optBoolean("ok", false)) {
        refreshBuiltApks()
        toast("APK deleted.")
      } else {
        toast(res.optString("error", "Delete failed."))
      }
    }
  }

  fun openExternalUrl(url: String) {
    val ctx = getApplication<Application>()
    runCatching {
      val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      ctx.startActivity(intent)
    }.onFailure {
      toast("No browser available.")
    }
  }

  override fun onCleared() {
    super.onCleared()
    localServer.stop()
  }
}
