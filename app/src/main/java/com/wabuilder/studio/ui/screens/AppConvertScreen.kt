package com.wabuilder.studio.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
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
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Android
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.FolderZip
import androidx.compose.material.icons.rounded.Image
import androidx.compose.material.icons.rounded.Save
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wabuilder.studio.ui.ApkBuildForm
import com.wabuilder.studio.ui.ApkBuildResult
import com.wabuilder.studio.ui.components.RadioSelectDialog
import com.wabuilder.studio.ui.components.formatFileSize
import com.wabuilder.studio.ui.theme.HopWebColors
import android.graphics.Bitmap

/**
 * Faithful reproduction of original HopWeb app_convert.xml (AppConvertActivity)
 * backed by the real on-device ApkBuilder + AxmlPatcher + ApkSigner (v1+v2 RSA-2048).
 */
@Composable
fun AppConvertScreen(
  form: ApkBuildForm,
  htmlFiles: List<String>,
  customIconBitmap: Bitmap?,
  isBuilding: Boolean,
  progress: Int,
  logs: List<String>,
  lastResult: ApkBuildResult?,
  builtApkCount: Int,
  onBack: () -> Unit,
  onUpdateForm: ((ApkBuildForm) -> ApkBuildForm) -> Unit,
  onPickIcon: () -> Unit,
  onSaveConfig: (ApkBuildForm) -> Unit,
  onBuildApk: (ApkBuildForm) -> Unit,
  onInstallApk: (String) -> Unit,
  onSaveApk: (String) -> Unit,
  onShareApk: (String) -> Unit,
  onOpenBuiltApks: () -> Unit
) {
  BackHandler(enabled = !isBuilding, onBack = onBack)

  var showHomepagePicker by remember { mutableStateOf(false) }
  var showOrientationPicker by remember { mutableStateOf(false) }

  val orientationLabels = mapOf(
    "auto" to "Auto Rotate",
    "portrait" to "Keep in Portrait",
    "landscape" to "Keep in Landscape"
  )

  val swatchColor = remember(form.titleBarColor) {
    runCatching { Color(android.graphics.Color.parseColor(form.titleBarColor)) }
      .getOrDefault(HopWebColors.Primary)
  }

  Column(
    modifier = Modifier
      .fillMaxSize()
      .background(MaterialTheme.colorScheme.background)
  ) {
    Row(
      modifier = Modifier
        .fillMaxWidth()
        .height(56.dp)
        .padding(horizontal = 4.dp),
      verticalAlignment = Alignment.CenterVertically
    ) {
      IconButton(onClick = onBack, enabled = !isBuilding) {
        Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back")
      }
      Text(
        "Convert to Android Application",
        fontSize = 18.sp,
        fontWeight = FontWeight.SemiBold,
        maxLines = 1,
        modifier = Modifier.weight(1f)
      )
      IconButton(onClick = onOpenBuiltApks) {
        Icon(Icons.Rounded.FolderZip, contentDescription = "Built APKs ($builtApkCount)")
      }
      IconButton(onClick = { onSaveConfig(form) }, enabled = !isBuilding) {
        Icon(Icons.Rounded.Save, contentDescription = "Save Config")
      }
    }

    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant, thickness = 0.7.dp)

    Column(
      modifier = Modifier
        .weight(1f)
        .fillMaxWidth()
        .verticalScroll(rememberScrollState())
        .padding(18.dp),
      verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
      // App Icon & Identity Card
      Surface(
        color = MaterialTheme.colorScheme.surfaceVariant,
        shape = RoundedCornerShape(18.dp),
        modifier = Modifier.fillMaxWidth()
      ) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
          Text("Application Icon", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
          Row(verticalAlignment = Alignment.CenterVertically) {
            Box(
              modifier = Modifier
                .size(64.dp)
                .clip(RoundedCornerShape(16.dp))
                .background(HopWebColors.Primary)
                .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(16.dp)),
              contentAlignment = Alignment.Center
            ) {
              if (customIconBitmap != null) {
                Image(
                  bitmap = customIconBitmap.asImageBitmap(),
                  contentDescription = "App Icon",
                  contentScale = ContentScale.Crop,
                  modifier = Modifier.fillMaxSize()
                )
              } else {
                Icon(Icons.Rounded.Android, null, tint = Color.White, modifier = Modifier.size(34.dp))
              }
            }
            Spacer(Modifier.width(14.dp))
            Column(modifier = Modifier.weight(1f)) {
              Text(
                if (customIconBitmap != null) "Custom icon selected" else "Default WA Builder icon",
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = FontWeight.Medium
              )
              Text("Recommended: square PNG", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            OutlinedButton(onClick = onPickIcon, enabled = !isBuilding, shape = RoundedCornerShape(12.dp)) {
              Icon(Icons.Rounded.Image, null, modifier = Modifier.size(16.dp))
              Spacer(Modifier.width(6.dp))
              Text("Choose")
            }
          }

          OutlinedTextField(
            value = form.appName,
            onValueChange = { v -> onUpdateForm { it.copy(appName = v) } },
            label = { Text("Application Name") },
            singleLine = true,
            shape = RoundedCornerShape(12.dp),
            modifier = Modifier.fillMaxWidth()
          )
          OutlinedTextField(
            value = form.packageName,
            onValueChange = { v -> onUpdateForm { it.copy(packageName = v.lowercase()) } },
            label = { Text("Package Name") },
            placeholder = { Text("com.wabuilder.myapp") },
            singleLine = true,
            shape = RoundedCornerShape(12.dp),
            modifier = Modifier.fillMaxWidth()
          )
          Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            OutlinedTextField(
              value = form.versionName,
              onValueChange = { v -> onUpdateForm { it.copy(versionName = v) } },
              label = { Text("Version Name") },
              singleLine = true,
              shape = RoundedCornerShape(12.dp),
              modifier = Modifier.weight(1f)
            )
            OutlinedTextField(
              value = form.versionCode.toString(),
              onValueChange = { v -> onUpdateForm { it.copy(versionCode = v.toIntOrNull()?.coerceAtLeast(1) ?: 1) } },
              label = { Text("Version Code") },
              keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
              singleLine = true,
              shape = RoundedCornerShape(12.dp),
              modifier = Modifier.weight(1f)
            )
          }
        }
      }

      // Homepage, Color & Orientation
      Surface(
        color = MaterialTheme.colorScheme.surfaceVariant,
        shape = RoundedCornerShape(18.dp),
        modifier = Modifier.fillMaxWidth()
      ) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
          Text("Display & Entry", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)

          Surface(
            modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).clickable { showHomepagePicker = true },
            color = MaterialTheme.colorScheme.surface,
            shape = RoundedCornerShape(12.dp)
          ) {
            Row(modifier = Modifier.padding(14.dp), horizontalArrangement = Arrangement.SpaceBetween) {
              Text("Homepage", style = MaterialTheme.typography.bodyMedium)
              Text(form.homepage, fontFamily = FontFamily.Monospace, color = MaterialTheme.colorScheme.primary)
            }
          }

          Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Box(
              modifier = Modifier
                .size(44.dp)
                .clip(RoundedCornerShape(10.dp))
                .background(swatchColor)
                .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(10.dp))
            )
            OutlinedTextField(
              value = form.titleBarColor,
              onValueChange = { v -> onUpdateForm { it.copy(titleBarColor = v) } },
              label = { Text("Title Bar Background Color (#RRGGBB)") },
              singleLine = true,
              shape = RoundedCornerShape(12.dp),
              modifier = Modifier.weight(1f)
            )
          }

          Surface(
            modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).clickable { showOrientationPicker = true },
            color = MaterialTheme.colorScheme.surface,
            shape = RoundedCornerShape(12.dp)
          ) {
            Row(modifier = Modifier.padding(14.dp), horizontalArrangement = Arrangement.SpaceBetween) {
              Text("Screen Rotation Method", style = MaterialTheme.typography.bodyMedium)
              Text(orientationLabels[form.orientation] ?: "Auto Rotate", color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.Medium)
            }
          }
        }
      }

      // More Options (exact HopWeb switches)
      Surface(
        color = MaterialTheme.colorScheme.surfaceVariant,
        shape = RoundedCornerShape(18.dp),
        modifier = Modifier.fillMaxWidth()
      ) {
        Column(modifier = Modifier.padding(horizontal = 16.dp, vertical = 12.dp)) {
          Text("More Options", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, modifier = Modifier.padding(bottom = 6.dp))
          ApkSwitchRow("Fullscreen Mode", form.fullscreen) { v -> onUpdateForm { it.copy(fullscreen = v) } }
          ApkSwitchRow("Hide Title Bar", form.hideTitleBar) { v -> onUpdateForm { it.copy(hideTitleBar = v) } }
          ApkSwitchRow("Show Loading UI", form.showLoading) { v -> onUpdateForm { it.copy(showLoading = v) } }
          ApkSwitchRow("Allow Long Press", form.allowLongPress) { v -> onUpdateForm { it.copy(allowLongPress = v) } }
          ApkSwitchRow("Allow Zoom", form.allowZoom) { v -> onUpdateForm { it.copy(allowZoom = v) } }
          ApkSwitchRow("PC Mode", form.pcMode) { v -> onUpdateForm { it.copy(pcMode = v) } }
          ApkSwitchRow("Allow Media Autoplay", form.allowAutoplay) { v -> onUpdateForm { it.copy(allowAutoplay = v) } }
          ApkSwitchRow("Allow Using Camera", form.allowCamera) { v -> onUpdateForm { it.copy(allowCamera = v) } }
          ApkSwitchRow("Allow Using Microphone", form.allowMicrophone) { v -> onUpdateForm { it.copy(allowMicrophone = v) } }
        }
      }

      // Honest PHP Environment note
      Surface(
        color = MaterialTheme.colorScheme.surfaceVariant,
        shape = RoundedCornerShape(16.dp),
        modifier = Modifier.fillMaxWidth()
      ) {
        Column(modifier = Modifier.padding(14.dp)) {
          Text("Carry PHP Environment (Unavailable)", fontWeight = FontWeight.SemiBold, fontSize = 13.5.sp)
          Spacer(Modifier.height(4.dp))
          Text(
            "Packaging a native PHP 8.2 server runtime inside generated APKs is not available because proprietary PHP/MariaDB binaries from HopWeb are not bundled in this build.",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
          )
        }
      }

      // Build Button
      Button(
        onClick = { onBuildApk(form) },
        enabled = !isBuilding && form.projectName.isNotBlank(),
        shape = RoundedCornerShape(16.dp),
        colors = ButtonDefaults.buttonColors(containerColor = HopWebColors.ServerGreen),
        modifier = Modifier.fillMaxWidth().height(52.dp).testTag("build_signed_apk_button")
      ) {
        Icon(Icons.Rounded.Android, null, tint = Color.White)
        Spacer(Modifier.width(8.dp))
        Text(
          if (isBuilding) "Building APK ($progress%)..." else "Build Installable Signed APK",
          color = Color.White,
          fontWeight = FontWeight.Bold,
          fontSize = 15.sp
        )
      }

      // Live Build Progress & Logs
      if (isBuilding || logs.isNotEmpty()) {
        Surface(
          color = Color(0xFF181A1F),
          shape = RoundedCornerShape(16.dp),
          modifier = Modifier.fillMaxWidth()
        ) {
          Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
              Text("Build Output", color = Color.White, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
              Text("$progress%", color = Color(0xFF86EFAC), fontWeight = FontWeight.Bold, fontSize = 13.sp)
            }
            LinearProgressIndicator(
              progress = { (progress / 100f).coerceIn(0f, 1f) },
              color = HopWebColors.ServerGreen,
              modifier = Modifier.fillMaxWidth().height(6.dp).clip(RoundedCornerShape(3.dp))
            )
            logs.takeLast(12).forEach { line ->
              Text(line, color = Color(0xFFD1D5DB), fontFamily = FontFamily.Monospace, fontSize = 11.sp)
            }
          }
        }
      }

      // Result Card
      lastResult?.let { res ->
        Surface(
          color = if (res.ok) Color(0xFFECFDF5) else Color(0xFFFEF2F2),
          shape = RoundedCornerShape(18.dp),
          modifier = Modifier.fillMaxWidth()
        ) {
          Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
              if (res.ok) {
                Icon(Icons.Rounded.CheckCircle, null, tint = HopWebColors.ServerGreen)
                Spacer(Modifier.width(8.dp))
              }
              Text(
                if (res.ok) "Conversion Finished" else "Build Failed",
                fontWeight = FontWeight.Bold,
                color = if (res.ok) Color(0xFF065F46) else HopWebColors.DangerRed
              )
            }
            if (res.ok) {
              Text(
                "${res.apkFileName} (${formatFileSize(res.sizeBytes)}) • Signed v1+v2 RSA-2048",
                fontSize = 12.5.sp,
                color = Color(0xFF047857)
              )
              Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(
                  onClick = { onInstallApk(res.apkFileName) },
                  colors = ButtonDefaults.buttonColors(containerColor = HopWebColors.ServerGreen),
                  modifier = Modifier.weight(1f)
                ) {
                  Text("INSTALL", color = Color.White, fontWeight = FontWeight.Bold)
                }
                OutlinedButton(onClick = { onSaveApk(res.apkFileName) }) {
                  Icon(Icons.Rounded.Download, null, modifier = Modifier.size(16.dp))
                }
                OutlinedButton(onClick = { onShareApk(res.apkFileName) }) {
                  Icon(Icons.Rounded.Share, null, modifier = Modifier.size(16.dp))
                }
              }
            } else {
              Text(res.error, fontSize = 12.5.sp, color = HopWebColors.DangerRed)
            }
          }
        }
      }

      Spacer(Modifier.height(16.dp))
    }
  }

  if (showHomepagePicker) {
    RadioSelectDialog(
      title = "Homepage",
      options = htmlFiles.map { it to it },
      selectedValue = form.homepage,
      onDismiss = { showHomepagePicker = false },
      onSelect = { path -> onUpdateForm { it.copy(homepage = path) } }
    )
  }

  if (showOrientationPicker) {
    RadioSelectDialog(
      title = "Screen Rotation Method",
      options = orientationLabels.entries.map { it.key to it.value },
      selectedValue = form.orientation,
      onDismiss = { showOrientationPicker = false },
      onSelect = { o -> onUpdateForm { it.copy(orientation = o) } }
    )
  }
}

@Composable
private fun ApkSwitchRow(label: String, checked: Boolean, onChange: (Boolean) -> Unit) {
  Row(
    modifier = Modifier
      .fillMaxWidth()
      .padding(vertical = 4.dp),
    verticalAlignment = Alignment.CenterVertically,
    horizontalArrangement = Arrangement.SpaceBetween
  ) {
    Text(label, style = MaterialTheme.typography.bodyMedium, modifier = Modifier.weight(1f))
    Switch(checked = checked, onCheckedChange = onChange)
  }
}
