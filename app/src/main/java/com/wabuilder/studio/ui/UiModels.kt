package com.wabuilder.studio.ui

import android.graphics.Bitmap

sealed interface AppScreen {
  data object Home : AppScreen
  data object ProjectList : AppScreen
  data class Workspace(val projectName: String) : AppScreen
  data class Editor(val projectName: String, val initialFilePath: String? = null, val jumpLine: Int? = null) : AppScreen
  data class Preview(val projectName: String, val entryPath: String = "index.html") : AppScreen
  data class AppConvert(val projectName: String) : AppScreen
  data object Settings : AppScreen
  data object About : AppScreen
  data object DeveloperProfile : AppScreen
  data object BuiltApks : AppScreen
  data object Templates : AppScreen
}

data class StorageInfo(
  val configured: Boolean = false,
  val hasAccess: Boolean = false,
  val displayPath: String = "",
  val rootFolderName: String = "WA Builder Project"
)

data class AppSettingsState(
  val theme: String = "light",
  val effectiveDark: Boolean = false,
  val language: String = "system",
  val editorFontSize: Int = 14,
  val editorFontFamily: String = "sourcecode",
  val editorLineHeight: Float = 1.55f,
  val editorTabSize: Int = 2,
  val editorLineNumbers: Boolean = true,
  val editorWordWrap: Boolean = true,
  val editorAutosave: Boolean = true,
  val symbolsBarPreset: String = DEFAULT_SYMBOLS,
  val debugConsoleMode: String = "eruda",
  val previewPreferredPort: Int = 45267,
  val phpServerEnabled: Boolean = true,
  val phpServerAutoRestart: Boolean = true,
  val phpServerMaxMemory: Int = 128,
  val hapticsEnabled: Boolean = true,
  val notifSound: Boolean = true,
  val notifVibrate: Boolean = true,
  val notifBuildAlerts: Boolean = true
) {
  companion object {
    const val DEFAULT_SYMBOLS = "< > { } [ ] ( ) ; , . : ' & = + # \" ! ? % * - _ / | $ @ ~ \\"
  }
}

data class ProjectItem(
  val name: String,
  val icon: String = "globe",
  val template: String = "base",
  val description: String = "",
  val updatedAt: Long = 0L,
  val fileCount: Int = 0
)

data class FileEntry(
  val name: String,
  val path: String,
  val isDirectory: Boolean,
  val size: Long = 0L,
  val lastModified: Long = 0L,
  val extension: String = ""
)

data class TemplateItem(
  val id: String,
  val name: String,
  val subtitle: String,
  val category: String,
  val icon: String
)

data class EditorTab(
  val path: String,
  val name: String,
  val language: String,
  val content: String,
  val savedContent: String,
  val dirty: Boolean = false
)

data class ClipboardState(
  val mode: String, // "copy" or "move"
  val path: String
)

data class ApkBuildForm(
  val projectName: String = "",
  val appName: String = "",
  val packageName: String = "com.wabuilder.myapp",
  val versionName: String = "1.0.0",
  val versionCode: Int = 1,
  val homepage: String = "index.html",
  val titleBarColor: String = "#007BFF",
  val orientation: String = "auto",
  val fullscreen: Boolean = false,
  val hideTitleBar: Boolean = false,
  val allowLongPress: Boolean = true,
  val showLoading: Boolean = true,
  val allowZoom: Boolean = false,
  val pcMode: Boolean = false,
  val allowAutoplay: Boolean = false,
  val allowCamera: Boolean = false,
  val allowMicrophone: Boolean = false
)

data class BuiltApkItem(
  val fileName: String,
  val sizeBytes: Long,
  val createdAt: Long,
  val signedV2: Boolean
)

data class ConsoleLogItem(
  val level: String,
  val message: String,
  val source: String = "",
  val line: Int = 0
)

data class ProgressDialogState(
  val title: String,
  val message: String,
  val percent: Int,
  val cancellable: Boolean = false
)

data class ImageViewerState(
  val fileName: String,
  val mime: String,
  val sizeBytes: Long,
  val bitmap: Bitmap
)

data class ApkBuildResult(
  val ok: Boolean,
  val apkFileName: String = "",
  val sizeBytes: Long = 0L,
  val appName: String = "",
  val packageName: String = "",
  val error: String = ""
)

data class SearchHitItem(
  val path: String,
  val name: String,
  val line: Int,
  val snippet: String,
  val isNameMatch: Boolean
)
