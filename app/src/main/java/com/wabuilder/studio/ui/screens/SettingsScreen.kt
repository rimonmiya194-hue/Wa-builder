package com.wabuilder.studio.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Android
import androidx.compose.material.icons.rounded.Build
import androidx.compose.material.icons.rounded.CleaningServices
import androidx.compose.material.icons.rounded.Code
import androidx.compose.material.icons.rounded.Dns
import androidx.compose.material.icons.rounded.FolderOpen
import androidx.compose.material.icons.rounded.Keyboard
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Translate
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wabuilder.studio.ui.AppSettingsState
import com.wabuilder.studio.ui.StorageInfo
import com.wabuilder.studio.ui.components.RadioSelectDialog
import com.wabuilder.studio.ui.components.TextInputDialog
import org.json.JSONObject

/**
 * Faithful reproduction of original HopWeb settings.xml (video 08:58:50):
 * Blue gear icon + large "Settings Panel" header + rounded #EFEFEF pill cards.
 */
@Composable
fun SettingsScreen(
  settings: AppSettingsState,
  storage: StorageInfo,
  builtApkCount: Int,
  notifGranted: Boolean,
  onBack: () -> Unit,
  onUpdateSettings: (JSONObject, String?) -> Unit,
  onClearCache: () -> Unit,
  onPickStorage: () -> Unit,
  onRequestNotifPermission: () -> Unit,
  onOpenBuiltApks: () -> Unit
) {
  BackHandler(onBack = onBack)

  var showSymbolsDlg by remember { mutableStateOf(false) }
  var showConsoleDlg by remember { mutableStateOf(false) }
  var showServerPortDlg by remember { mutableStateOf(false) }
  var showThemeDlg by remember { mutableStateOf(false) }
  var showLangDlg by remember { mutableStateOf(false) }
  var showFontSizeDlg by remember { mutableStateOf(false) }
  var showFontFamilyDlg by remember { mutableStateOf(false) }

  val themeLabel = when (settings.theme) {
    "dark" -> "Use Dark Mode"
    "light" -> "Use Light Mode"
    else -> "Follow System Settings"
  }
  val langLabel = when (settings.language) {
    "zh" -> "简体中文"
    "en" -> "English"
    "es" -> "Español"
    "bn" -> "বাংলা (Bangla)"
    else -> "Follow System Settings"
  }
  val fontFamilyLabel = when (settings.editorFontFamily) {
    "jetbrains" -> "JetBrains Mono"
    "firacode" -> "Fira Code"
    "system" -> "System Monospace"
    else -> "Source Code Pro"
  }

  Column(
    modifier = Modifier
      .fillMaxSize()
      .background(MaterialTheme.colorScheme.background)
  ) {
    Row(
      modifier = Modifier
        .fillMaxWidth()
        .padding(start = 6.dp, end = 6.dp, top = 8.dp),
      verticalAlignment = Alignment.CenterVertically
    ) {
      IconButton(onClick = onBack) {
        Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back")
      }
    }

    Column(
      modifier = Modifier
        .weight(1f)
        .fillMaxWidth()
        .verticalScroll(rememberScrollState())
        .padding(horizontal = 28.dp, vertical = 8.dp)
    ) {
      Icon(
        imageVector = Icons.Rounded.Settings,
        contentDescription = "Settings Panel",
        tint = MaterialTheme.colorScheme.primary,
        modifier = Modifier.size(36.dp)
      )
      Spacer(Modifier.height(10.dp))
      Text(
        text = "Settings Panel",
        fontSize = 30.sp,
        fontWeight = FontWeight.Normal,
        color = MaterialTheme.colorScheme.onSurface
      )

      Spacer(Modifier.height(34.dp))

      // Exact HopWeb 6 core settings cards (video 08:58:50)
      Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
        SettingsPillCard(
          icon = Icons.Rounded.Keyboard,
          title = "Configuration of Symbols Bar",
          subtitle = "Use whitespace to split characters.",
          onClick = { showSymbolsDlg = true }
        )
        SettingsPillCard(
          icon = Icons.Rounded.Build,
          title = "Switch Debug Console",
          subtitle = "Eruda / vConsole / None (${settings.debugConsoleMode})",
          onClick = { showConsoleDlg = true }
        )
        SettingsPillCard(
          icon = Icons.Rounded.CleaningServices,
          title = "Clear Cache of WebView",
          subtitle = "Clear cache of media, Cookies and data.",
          onClick = onClearCache
        )
        SettingsPillCard(
          icon = Icons.Rounded.Dns,
          title = "Configuration of PHP Server",
          subtitle = "Local server port: ${settings.previewPreferredPort} (Static HTTP; native PHP binary not bundled).",
          onClick = { showServerPortDlg = true }
        )
        SettingsPillCard(
          icon = Icons.Rounded.Palette,
          title = "Dark Mode Settings",
          subtitle = "The dark theme will be applied in UI and editor style. ($themeLabel)",
          onClick = { showThemeDlg = true }
        )
        SettingsPillCard(
          icon = Icons.Rounded.Translate,
          title = "Display Language",
          subtitle = "Configure display language of App. ($langLabel)",
          onClick = { showLangDlg = true }
        )
        SettingsPillCard(
          icon = Icons.Rounded.Code,
          title = "Editor Font Family",
          subtitle = "$fontFamilyLabel • ${settings.editorFontSize}px",
          onClick = { showFontFamilyDlg = true }
        )
        SettingsPillCard(
          icon = Icons.Rounded.Code,
          title = "Editor Font Size",
          subtitle = "Current size: ${settings.editorFontSize}px",
          onClick = { showFontSizeDlg = true }
        )
        SettingsPillCard(
          icon = Icons.Rounded.FolderOpen,
          title = "Project Storage Folder",
          subtitle = storage.displayPath.ifBlank { "Tap to select WA Builder Project folder (SAF)" },
          onClick = onPickStorage
        )
        SettingsPillCard(
          icon = Icons.Rounded.Android,
          title = "Built APKs",
          subtitle = "$builtApkCount compiled & signed APK(s)",
          onClick = onOpenBuiltApks
        )
        SettingsPillCard(
          icon = Icons.Rounded.Notifications,
          title = "Notifications",
          subtitle = if (notifGranted) "Build alerts enabled" else "Tap to allow notification permission",
          onClick = onRequestNotifPermission
        )
      }

      Spacer(Modifier.height(28.dp))
    }

    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant, thickness = 0.8.dp)
  }

  if (showSymbolsDlg) {
    var preset by remember(settings.symbolsBarPreset) { mutableStateOf(settings.symbolsBarPreset) }
    AlertDialog(
      onDismissRequest = { showSymbolsDlg = false },
      shape = RoundedCornerShape(20.dp),
      title = { Text("Configuration of Symbols Bar", fontWeight = FontWeight.Bold) },
      text = {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
          Text("Use whitespace to split characters.", style = MaterialTheme.typography.bodySmall)
          OutlinedTextField(
            value = preset,
            onValueChange = { preset = it },
            minLines = 3,
            modifier = Modifier.fillMaxWidth()
          )
        }
      },
      dismissButton = {
        TextButton(onClick = { preset = AppSettingsState.DEFAULT_SYMBOLS }) { Text("RESET") }
      },
      confirmButton = {
        TextButton(onClick = {
          showSymbolsDlg = false
          val v = preset.trim().ifBlank { AppSettingsState.DEFAULT_SYMBOLS }
          onUpdateSettings(JSONObject().put("symbolsBarPreset", v), "Symbols bar updated.")
        }) { Text("APPLY", fontWeight = FontWeight.Bold) }
      }
    )
  }

  if (showConsoleDlg) {
    RadioSelectDialog(
      title = "Switch Debug Console",
      options = listOf("eruda" to "Eruda", "vconsole" to "vConsole", "none" to "None"),
      selectedValue = settings.debugConsoleMode,
      onDismiss = { showConsoleDlg = false },
      onSelect = { onUpdateSettings(JSONObject().put("debugConsoleMode", it), "Debug console updated.") }
    )
  }

  if (showServerPortDlg) {
    TextInputDialog(
      title = "Configuration of PHP Server",
      label = "Local Server Port (1024–65535)",
      initialValue = settings.previewPreferredPort.toString(),
      numeric = true,
      confirmText = "APPLY",
      onDismiss = { showServerPortDlg = false },
      onConfirm = { v ->
        showServerPortDlg = false
        val port = (v.toIntOrNull() ?: 45267).coerceIn(1024, 65535)
        onUpdateSettings(JSONObject().put("previewPreferredPort", port), "Port set to $port.")
      }
    )
  }

  if (showThemeDlg) {
    RadioSelectDialog(
      title = "Dark Mode Settings",
      options = listOf(
        "system" to "Follow System Settings",
        "light" to "Use Light Mode",
        "dark" to "Use Dark Mode"
      ),
      selectedValue = settings.theme,
      onDismiss = { showThemeDlg = false },
      onSelect = { onUpdateSettings(JSONObject().put("theme", it), "Theme updated.") }
    )
  }

  if (showLangDlg) {
    RadioSelectDialog(
      title = "Display Language",
      options = listOf(
        "system" to "Follow System Settings",
        "zh" to "简体中文",
        "en" to "English",
        "es" to "Español",
        "bn" to "বাংলা (Bangla)"
      ),
      selectedValue = settings.language,
      onDismiss = { showLangDlg = false },
      onSelect = { onUpdateSettings(JSONObject().put("language", it), "Display language updated.") }
    )
  }

  if (showFontFamilyDlg) {
    RadioSelectDialog(
      title = "Editor Font Family",
      options = listOf(
        "sourcecode" to "Source Code Pro (HopWeb Default)",
        "jetbrains" to "JetBrains Mono",
        "firacode" to "Fira Code",
        "system" to "System Monospace"
      ),
      selectedValue = settings.editorFontFamily,
      onDismiss = { showFontFamilyDlg = false },
      onSelect = { onUpdateSettings(JSONObject().put("editorFontFamily", it), "Editor font updated.") }
    )
  }

  if (showFontSizeDlg) {
    RadioSelectDialog(
      title = "Editor Font Size",
      options = listOf(12, 13, 14, 15, 16, 18, 20).map { it.toString() to "${it}px" },
      selectedValue = settings.editorFontSize.toString(),
      onDismiss = { showFontSizeDlg = false },
      onSelect = { v -> onUpdateSettings(JSONObject().put("editorFontSize", v.toIntOrNull() ?: 14), "Font size updated.") }
    )
  }
}

@Composable
private fun SettingsPillCard(
  icon: ImageVector,
  title: String,
  subtitle: String,
  onClick: () -> Unit
) {
  Surface(
    modifier = Modifier
      .fillMaxWidth()
      .clip(RoundedCornerShape(18.dp))
      .clickable(onClick = onClick),
    color = MaterialTheme.colorScheme.surfaceVariant,
    shape = RoundedCornerShape(18.dp)
  ) {
    Row(
      modifier = Modifier
        .fillMaxWidth()
        .padding(horizontal = 20.dp, vertical = 18.dp),
      verticalAlignment = Alignment.CenterVertically
    ) {
      Icon(
        imageVector = icon,
        contentDescription = title,
        tint = MaterialTheme.colorScheme.onSurface,
        modifier = Modifier.size(26.dp)
      )
      Spacer(Modifier.width(16.dp))
      Column(modifier = Modifier.weight(1f)) {
        Text(
          text = title,
          fontSize = 15.5.sp,
          fontWeight = FontWeight.Medium,
          color = MaterialTheme.colorScheme.onSurface
        )
        Spacer(Modifier.height(3.dp))
        Text(
          text = subtitle,
          fontSize = 12.sp,
          lineHeight = 16.sp,
          color = MaterialTheme.colorScheme.onSurfaceVariant
        )
      }
    }
  }
}
