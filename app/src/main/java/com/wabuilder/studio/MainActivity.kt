package com.wabuilder.studio

import android.Manifest
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.core.view.WindowCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.wabuilder.studio.ui.HopWebApp
import com.wabuilder.studio.ui.MainViewModel
import com.wabuilder.studio.ui.theme.HopWebTheme

class MainActivity : ComponentActivity() {

  private val vm: MainViewModel by viewModels()

  private var pendingImportProject: String = ""
  private var pendingImportFolder: String = ""
  private var pendingExportProject: String = ""
  private var pendingApkSaveName: String = ""
  private var pendingApkIconProject: String = ""

  private val storagePickerLauncher =
    registerForActivityResult(ActivityResultContracts.OpenDocumentTree()) { uri: Uri? ->
      if (uri != null) {
        vm.onStorageDirectoryPicked(uri)
      }
    }

  private val zipImportLauncher =
    registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? ->
      if (uri != null) {
        vm.importZip(uri)
      }
    }

  private val dirImportLauncher =
    registerForActivityResult(ActivityResultContracts.OpenDocumentTree()) { uri: Uri? ->
      if (uri != null) {
        vm.importDirectory(uri)
      }
    }

  private val mediaImportLauncher =
    registerForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri: Uri? ->
      if (uri != null && pendingImportProject.isNotBlank()) {
        vm.importSingleUriIntoProject(pendingImportProject, pendingImportFolder, uri)
      }
    }

  private val otherImportLauncher =
    registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? ->
      if (uri != null && pendingImportProject.isNotBlank()) {
        vm.importSingleUriIntoProject(pendingImportProject, pendingImportFolder, uri)
      }
    }

  private val zipExportLauncher =
    registerForActivityResult(ActivityResultContracts.CreateDocument("application/zip")) { uri: Uri? ->
      if (uri != null && pendingExportProject.isNotBlank()) {
        vm.exportProjectZip(pendingExportProject, uri)
      }
    }

  private val apkSaveLauncher =
    registerForActivityResult(ActivityResultContracts.CreateDocument("application/vnd.android.package-archive")) { uri: Uri? ->
      if (uri != null && pendingApkSaveName.isNotBlank()) {
        vm.saveBuiltApkToUri(pendingApkSaveName, uri)
      }
    }

  private val apkIconLauncher =
    registerForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri: Uri? ->
      if (uri != null && pendingApkIconProject.isNotBlank()) {
        vm.saveApkIcon(pendingApkIconProject, uri)
      }
    }

  private val notifPermissionLauncher =
    registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
      vm.refreshNotificationPermission()
      vm.toast(if (granted) "Notifications enabled." else "Notification permission denied.")
    }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    applySystemBars(vm.settingsManager.resolveEffectiveDark())

    setContent {
      val uiState by vm.uiState.collectAsStateWithLifecycle()
      val isDark = uiState.settings.effectiveDark

      LaunchedEffect(isDark) {
        applySystemBars(isDark)
      }

      HopWebTheme(darkTheme = isDark) {
        HopWebApp(
          vm = vm,
          onPickStorage = {
            runCatching { storagePickerLauncher.launch(null) }
              .onFailure { vm.toast("No folder picker available on this device.") }
          },
          onPickZipImport = {
            runCatching {
              zipImportLauncher.launch(
                arrayOf("application/zip", "application/x-zip-compressed", "application/octet-stream")
              )
            }.onFailure { vm.toast("No file picker available on this device.") }
          },
          onPickDirImport = {
            runCatching { dirImportLauncher.launch(null) }
              .onFailure { vm.toast("No folder picker available on this device.") }
          },
          onPickMediaImport = { projectName, parentFolder ->
            pendingImportProject = projectName
            pendingImportFolder = parentFolder
            runCatching {
              mediaImportLauncher.launch(
                PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageAndVideo)
              )
            }.onFailure { vm.toast("Photo picker is unavailable on this device.") }
          },
          onPickOtherImport = { projectName, parentFolder ->
            pendingImportProject = projectName
            pendingImportFolder = parentFolder
            runCatching { otherImportLauncher.launch(arrayOf("*/*")) }
              .onFailure { vm.toast("File picker is unavailable on this device.") }
          },
          onExportZip = { projectName ->
            pendingExportProject = projectName
            val safeName = StorageManager.sanitizeFolderName(projectName, "website").replace(" ", "_") + ".zip"
            runCatching { zipExportLauncher.launch(safeName) }
              .onFailure { vm.toast("No file save picker available on this device.") }
          },
          onSaveBuiltApk = { apkFileName ->
            pendingApkSaveName = apkFileName
            val safeName = if (apkFileName.endsWith(".apk", ignoreCase = true)) apkFileName
            else "${apkFileName.ifBlank { "app" }}.apk"
            runCatching { apkSaveLauncher.launch(safeName) }
              .onFailure { vm.toast("No save picker available on this device.") }
          },
          onPickApkIcon = { projectName ->
            pendingApkIconProject = projectName
            runCatching {
              apkIconLauncher.launch(
                PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
              )
            }.onFailure { vm.toast("Image picker is unavailable on this device.") }
          },
          onRequestNotifPermission = {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
              if (vm.notificationHelper.isPermissionGranted()) {
                vm.toast("Notifications are already allowed.")
              } else {
                runCatching { notifPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS) }
                  .onFailure {
                    runCatching {
                      startActivity(
                        Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                          .putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
                      )
                    }
                  }
              }
            } else {
              vm.refreshNotificationPermission()
              vm.toast("Notifications enabled.")
            }
          }
        )
      }
    }
  }

  override fun onConfigurationChanged(newConfig: Configuration) {
    super.onConfigurationChanged(newConfig)
    vm.refreshAll()
    applySystemBars(vm.settingsManager.resolveEffectiveDark())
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
  }
}
