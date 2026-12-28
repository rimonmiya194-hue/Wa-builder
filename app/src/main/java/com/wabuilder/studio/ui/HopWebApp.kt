package com.wabuilder.studio.ui

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.wabuilder.studio.ui.components.CloneGitDialog
import com.wabuilder.studio.ui.components.CreateProjectDialog
import com.wabuilder.studio.ui.components.ImageViewerDialog
import com.wabuilder.studio.ui.components.ImportProjectTypeDialog
import com.wabuilder.studio.ui.components.ProgressDialogModal
import com.wabuilder.studio.ui.components.StoragePromptDialog
import com.wabuilder.studio.ui.screens.AboutScreen
import com.wabuilder.studio.ui.screens.AppConvertScreen
import com.wabuilder.studio.ui.screens.BuiltApksScreen
import com.wabuilder.studio.ui.screens.DeveloperScreen
import com.wabuilder.studio.ui.screens.EditorScreen
import com.wabuilder.studio.ui.screens.HomeScreen
import com.wabuilder.studio.ui.screens.PreviewScreen
import com.wabuilder.studio.ui.screens.ProjectListScreen
import com.wabuilder.studio.ui.screens.SettingsScreen
import com.wabuilder.studio.ui.screens.WorkspaceScreen
import org.json.JSONObject

@Composable
fun HopWebApp(
  vm: MainViewModel,
  onPickStorage: () -> Unit,
  onPickZipImport: () -> Unit,
  onPickDirImport: () -> Unit,
  onPickMediaImport: (projectName: String, parentFolder: String) -> Unit,
  onPickOtherImport: (projectName: String, parentFolder: String) -> Unit,
  onExportZip: (projectName: String) -> Unit,
  onSaveBuiltApk: (apkFileName: String) -> Unit,
  onPickApkIcon: (projectName: String) -> Unit,
  onRequestNotifPermission: () -> Unit
) {
  val uiState by vm.uiState.collectAsStateWithLifecycle()
  val snackbarHostState = remember { SnackbarHostState() }

  var createProjectTemplate by remember { mutableStateOf<String?>(null) }
  var showImportProjectDlg by remember { mutableStateOf(false) }
  var showCloneGitDlg by remember { mutableStateOf(false) }

  LaunchedEffect(Unit) {
    vm.toasts.collect { message ->
      snackbarHostState.showSnackbar(message)
    }
  }

  Scaffold(
    snackbarHost = { SnackbarHost(snackbarHostState) },
    contentWindowInsets = WindowInsets.safeDrawing
  ) { innerPadding ->
    Box(
      modifier = Modifier
        .fillMaxSize()
        .padding(innerPadding)
        .imePadding()
    ) {
      AnimatedContent(
        targetState = uiState.currentScreen,
        transitionSpec = {
          if (targetState is AppScreen.Home) {
            (fadeIn() + slideInHorizontally { -it / 5 }) togetherWith
              (fadeOut() + slideOutHorizontally { it / 5 })
          } else {
            (fadeIn() + slideInHorizontally { it / 5 }) togetherWith
              (fadeOut() + slideOutHorizontally { -it / 5 })
          }
        },
        label = "screen_transition"
      ) { screen ->
        when (screen) {
          is AppScreen.Home -> HomeScreen(
            homeTab = uiState.homeTab,
            projects = uiState.projects,
            templates = uiState.templates,
            onSelectHomeTab = vm::setHomeTab,
            onOpenDeveloper = { vm.navigate(AppScreen.DeveloperProfile) },
            onOpenAbout = { vm.navigate(AppScreen.About) },
            onOpenSettings = { vm.navigate(AppScreen.Settings) },
            onCreateProjectClick = { templateId ->
              vm.ensureStorageReady { createProjectTemplate = templateId }
            },
            onCloneGitClick = {
              vm.ensureStorageReady { showCloneGitDlg = true }
            },
            onOpenProjectList = { vm.navigate(AppScreen.ProjectList) },
            onOpenProject = { projectName ->
              vm.navigate(AppScreen.Workspace(projectName))
            },
            onRenameProject = vm::renameProject,
            onDuplicateProject = vm::duplicateProject,
            onExportProjectZip = onExportZip,
            onConvertProjectApk = { projectName ->
              vm.navigate(AppScreen.AppConvert(projectName))
            },
            onDeleteProject = vm::deleteProject
          )

          is AppScreen.ProjectList -> ProjectListScreen(
            projects = uiState.projects,
            onBack = { vm.popBack() },
            onOpenProject = { projectName ->
              vm.navigate(AppScreen.Workspace(projectName))
            },
            onRenameProject = vm::renameProject,
            onDuplicateProject = vm::duplicateProject,
            onExportProjectZip = onExportZip,
            onConvertProjectApk = { projectName ->
              vm.navigate(AppScreen.AppConvert(projectName))
            },
            onDeleteProject = vm::deleteProject
          )

          is AppScreen.Workspace -> {
            val projName = screen.projectName
            val hasOpenTabs = uiState.openTabs[projName].orEmpty().isNotEmpty()
            val firstOpenPath = uiState.activeTabPaths[projName]
              ?.takeIf { it.isNotBlank() }
              ?: uiState.openTabs[projName]?.firstOrNull()?.path
            val isServerForProject = uiState.serverRunning &&
              (uiState.serverProject.isBlank() || uiState.serverProject == projName)
            WorkspaceScreen(
              projectName = projName,
              files = uiState.workspaceFiles,
              currentFolder = uiState.workspaceFolder,
              clipboard = uiState.clipboard,
              serverRunning = isServerForProject,
              serverUrl = if (isServerForProject) uiState.serverUrl else "",
              preferredPort = uiState.settings.previewPreferredPort,
              hasOpenEditorTabs = hasOpenTabs,
              onClose = { vm.popBack() },
              onDoneClick = {
                if (hasOpenTabs) {
                  vm.navigate(AppScreen.Editor(projName, firstOpenPath))
                } else {
                  vm.popBack()
                }
              },
              onChangeFolder = vm::setWorkspaceFolder,
              onStartServer = { vm.startServer(projName) },
              onStopServer = vm::stopServer,
              onCopyText = vm::copyToClipboard,
              onVisitServer = { vm.startServer(projName, openPreviewAfter = true, entryPath = "index.html") },
              onPackZip = { onExportZip(projName) },
              onShareZip = { vm.shareProjectZip(projName) },
              onConvertApk = { vm.navigate(AppScreen.AppConvert(projName)) },
              onUploadIdeaSkyInfo = {
                vm.toast("ideaSky remote community server is not included in this standalone build.")
              },
              onOpenFile = { entry ->
                vm.navigate(AppScreen.Editor(projName, entry.path))
              },
              onOpenImage = { entry ->
                vm.openImageViewer(projName, entry.path)
              },
              onOpenExternal = { entry ->
                vm.openFileExternally(projName, entry.path)
              },
              onCreateFile = { parentFolder, name, content ->
                vm.createFile(projName, parentFolder, name, content)
              },
              onCreateFolder = { parentFolder, name ->
                vm.createFolder(projName, parentFolder, name)
              },
              onRenameItem = { path, newName ->
                vm.renameItem(projName, path, newName)
              },
              onDuplicateItem = { path ->
                vm.duplicateItem(projName, path)
              },
              onDeleteItem = { path ->
                vm.deleteItem(projName, path)
              },
              onSetClipboard = vm::setClipboard,
              onClearClipboard = vm::clearClipboard,
              onPasteClipboard = { destFolder ->
                vm.pasteClipboard(projName, destFolder)
              },
              onInitGit = { vm.initGitRepo(projName) },
              onPickMediaImport = { parentFolder ->
                onPickMediaImport(projName, parentFolder)
              },
              onPickOtherImport = { parentFolder ->
                onPickOtherImport(projName, parentFolder)
              }
            )
          }

          is AppScreen.Editor -> {
            val projName = screen.projectName
            val tabs = uiState.openTabs[projName].orEmpty()
            val activePath = uiState.activeTabPaths[projName]
              ?.takeIf { p -> tabs.any { it.path == p } }
              ?: tabs.firstOrNull()?.path.orEmpty()
            EditorScreen(
              projectName = projName,
              tabs = tabs,
              activeTabPath = activePath,
              projectFiles = uiState.workspaceFiles,
              settings = uiState.settings,
              isDarkTheme = uiState.settings.effectiveDark,
              cursorLine = uiState.editorCursorLine,
              cursorCol = uiState.editorCursorCol,
              editorCommands = vm.editorCommands,
              onBack = { vm.popBack() },
              onSelectTab = { path -> vm.switchEditorTab(projName, path) },
              onOpenFile = { path -> vm.openFileInEditor(projName, path) },
              onTextChanged = { path, text -> vm.onEditorTextChanged(projName, path, text) },
              onCursorChanged = vm::onEditorCursorChanged,
              onSaveTab = { path -> vm.saveTab(projName, path) },
              onCloseTab = { path -> vm.closeTab(projName, path) },
              onCloseOthers = { vm.closeOtherTabs(projName) },
              onCloseAll = { vm.closeAllTabs(projName) },
              onPreview = { entryPath -> vm.saveAllDirtyAndPreview(projName, entryPath) },
              onUpdateFontFamily = { font ->
                vm.updateSettings(JSONObject().put("editorFontFamily", font), "Font updated.")
              },
              onToggleWordWrap = {
                vm.updateSettings(JSONObject().put("editorWordWrap", !uiState.settings.editorWordWrap))
              },
              onToggleLineNumbers = {
                vm.updateSettings(JSONObject().put("editorLineNumbers", !uiState.settings.editorLineNumbers))
              },
              onToast = vm::toast
            )
          }

          is AppScreen.Preview -> {
            val projName = screen.projectName
            PreviewScreen(
              projectName = projName,
              entryPath = screen.entryPath,
              serverBaseUrl = uiState.serverUrl,
              consoleLogs = uiState.previewLogs,
              onBack = { vm.popBack() },
              onLog = vm::addPreviewLog,
              onClearLogs = vm::clearPreviewLogs,
              onCopyUrl = { url -> vm.copyToClipboard("Preview URL", url) },
              onOpenBrowser = vm::openExternalUrl,
              onConvertApk = { vm.navigate(AppScreen.AppConvert(projName)) }
            )
          }

          is AppScreen.AppConvert -> AppConvertScreen(
            form = uiState.apkForm,
            htmlFiles = uiState.apkHtmlFiles,
            customIconBitmap = uiState.apkCustomIconBitmap,
            isBuilding = uiState.apkBuilding,
            progress = uiState.apkProgress,
            logs = uiState.apkLogs,
            lastResult = uiState.apkLastResult,
            builtApkCount = uiState.builtApks.size,
            onBack = { vm.popBack() },
            onUpdateForm = vm::updateApkForm,
            onPickIcon = { onPickApkIcon(screen.projectName) },
            onSaveConfig = vm::saveApkConfigOnly,
            onBuildApk = vm::buildSignedApk,
            onInstallApk = vm::installBuiltApk,
            onSaveApk = onSaveBuiltApk,
            onShareApk = vm::shareBuiltApk,
            onOpenBuiltApks = { vm.navigate(AppScreen.BuiltApks) }
          )

          is AppScreen.Settings -> SettingsScreen(
            settings = uiState.settings,
            storage = uiState.storage,
            builtApkCount = uiState.builtApks.size,
            notifGranted = uiState.notifPermissionGranted,
            onBack = { vm.popBack() },
            onUpdateSettings = vm::updateSettings,
            onClearCache = vm::clearWebViewCache,
            onPickStorage = onPickStorage,
            onRequestNotifPermission = onRequestNotifPermission,
            onOpenBuiltApks = { vm.navigate(AppScreen.BuiltApks) }
          )

          is AppScreen.About -> AboutScreen(
            onBack = { vm.popBack() },
            onOpenDeveloper = { vm.navigate(AppScreen.DeveloperProfile) },
            onOpenWebsite = { vm.openExternalUrl("https://nihad.gt.tc") },
            onToast = vm::toast
          )

          is AppScreen.DeveloperProfile -> DeveloperScreen(
            onBack = { vm.popBack() },
            onOpenWebsite = { vm.openExternalUrl("https://nihad.gt.tc") }
          )

          is AppScreen.BuiltApks -> BuiltApksScreen(
            apks = uiState.builtApks,
            onBack = { vm.popBack() },
            onInstall = vm::installBuiltApk,
            onSave = onSaveBuiltApk,
            onShare = vm::shareBuiltApk,
            onDelete = vm::deleteBuiltApk
          )

          is AppScreen.Templates -> {
            HomeScreen(
              homeTab = 1,
              projects = uiState.projects,
              templates = uiState.templates,
              onSelectHomeTab = { tab ->
                vm.setHomeTab(tab)
                if (tab == 0) vm.replaceTopWith(AppScreen.Home)
              },
              onOpenDeveloper = { vm.navigate(AppScreen.DeveloperProfile) },
              onOpenAbout = { vm.navigate(AppScreen.About) },
              onOpenSettings = { vm.navigate(AppScreen.Settings) },
              onCreateProjectClick = { templateId ->
                vm.ensureStorageReady { createProjectTemplate = templateId }
              },
              onCloneGitClick = {
                vm.ensureStorageReady { showCloneGitDlg = true }
              },
              onOpenProjectList = { vm.navigate(AppScreen.ProjectList) },
              onOpenProject = { projectName ->
                vm.navigate(AppScreen.Workspace(projectName))
              },
              onRenameProject = vm::renameProject,
              onDuplicateProject = vm::duplicateProject,
              onExportProjectZip = onExportZip,
              onConvertProjectApk = { projectName ->
                vm.navigate(AppScreen.AppConvert(projectName))
              },
              onDeleteProject = vm::deleteProject
            )
          }
        }
      }
    }
  }

  // ---- Global Dialogs ----
  if (uiState.showStoragePrompt) {
    StoragePromptDialog(
      onDismiss = vm::dismissStoragePrompt,
      onSelectFolder = {
        vm.dismissStoragePrompt()
        onPickStorage()
      }
    )
  }

  createProjectTemplate?.let { tplId ->
    CreateProjectDialog(
      initialTemplateId = tplId,
      onDismiss = { createProjectTemplate = null },
      onImportClick = {
        createProjectTemplate = null
        showImportProjectDlg = true
      },
      onCreate = { name, iconId, selectedTpl ->
        createProjectTemplate = null
        vm.createProject(name, iconId, selectedTpl)
      }
    )
  }

  if (showImportProjectDlg) {
    ImportProjectTypeDialog(
      onDismiss = { showImportProjectDlg = false },
      onPickZip = onPickZipImport,
      onPickFolder = onPickDirImport
    )
  }

  if (showCloneGitDlg) {
    CloneGitDialog(
      onDismiss = { showCloneGitDlg = false },
      onClone = { remoteUri, branch, localDir, username, token ->
        showCloneGitDlg = false
        vm.cloneGitRepo(remoteUri, branch, localDir, username, token)
      }
    )
  }

  uiState.progressDialog?.let { pState ->
    ProgressDialogModal(
      state = pState,
      onCancel = if (pState.cancellable) vm::cancelImport else null
    )
  }

  uiState.imageViewer?.let { imgState ->
    ImageViewerDialog(
      state = imgState,
      onDismiss = vm::dismissImageViewer
    )
  }
}
