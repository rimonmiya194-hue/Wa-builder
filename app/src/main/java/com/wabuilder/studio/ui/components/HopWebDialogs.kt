package com.wabuilder.studio.ui.components

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Android
import androidx.compose.material.icons.rounded.Archive
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.CloudUpload
import androidx.compose.material.icons.rounded.FolderOpen
import androidx.compose.material.icons.rounded.Image
import androidx.compose.material.icons.rounded.InsertDriveFile
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.wabuilder.studio.ui.ImageViewerState
import com.wabuilder.studio.ui.ProgressDialogState
import com.wabuilder.studio.ui.theme.HopWebColors

@Composable
fun HopWebCardOption(
  icon: ImageVector,
  title: String,
  subtitle: String? = null,
  iconTint: Color = MaterialTheme.colorScheme.onSurface,
  onClick: () -> Unit
) {
  Surface(
    modifier = Modifier
      .fillMaxWidth()
      .clip(RoundedCornerShape(16.dp))
      .clickable(onClick = onClick),
    color = MaterialTheme.colorScheme.surfaceVariant,
    shape = RoundedCornerShape(16.dp)
  ) {
    Row(
      modifier = Modifier
        .fillMaxWidth()
        .padding(horizontal = 16.dp, vertical = 15.dp),
      verticalAlignment = Alignment.CenterVertically
    ) {
      Icon(
        imageVector = icon,
        contentDescription = title,
        tint = iconTint,
        modifier = Modifier.size(26.dp)
      )
      Spacer(Modifier.width(14.dp))
      Column(modifier = Modifier.weight(1f)) {
        Text(
          text = title,
          style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold),
          color = MaterialTheme.colorScheme.onSurface
        )
        if (!subtitle.isNullOrBlank()) {
          Spacer(Modifier.height(2.dp))
          Text(
            text = subtitle,
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
          )
        }
      }
    }
  }
}

@Composable
fun StoragePromptDialog(
  onDismiss: () -> Unit,
  onSelectFolder: () -> Unit
) {
  AlertDialog(
    onDismissRequest = onDismiss,
    shape = RoundedCornerShape(20.dp),
    title = { Text("Authorize to Continue", fontWeight = FontWeight.Bold) },
    text = {
      Text(
        "Choose a writable folder on your device. WA Builder Studio stores all your projects inside \"WA Builder Project\" using Android Scoped Storage (SAF).",
        style = MaterialTheme.typography.bodyMedium,
        color = MaterialTheme.colorScheme.onSurfaceVariant
      )
    },
    dismissButton = {
      TextButton(onClick = onDismiss) { Text("CANCEL") }
    },
    confirmButton = {
      TextButton(onClick = onSelectFolder) { Text("SELECT FOLDER", fontWeight = FontWeight.Bold) }
    }
  )
}

@Composable
fun CreateProjectDialog(
  initialTemplateId: String = "base",
  onDismiss: () -> Unit,
  onImportClick: () -> Unit,
  onCreate: (name: String, iconId: String, templateId: String) -> Unit
) {
  var name by remember { mutableStateOf("My Website") }
  var selectedIcon by remember(initialTemplateId) {
    mutableStateOf(if (initialTemplateId == "php") "php" else "globe")
  }
  var selectedTemplate by remember(initialTemplateId) { mutableStateOf(initialTemplateId) }
  var showIconPicker by remember { mutableStateOf(false) }

  val templates = remember {
    listOf(
      Triple("base", "Base Template", "HTML/CSS/JS"),
      Triple("php", "PHP Template", "Starter PHP"),
      Triple("bootstrap", "Bootstrap", "Responsive UI"),
      Triple("material", "Material Design", "MDUI Kit"),
      Triple("vue", "Vue 3", "Reactive App"),
      Triple("threejs", "Three.js", "3D Canvas"),
      Triple("portfolio", "Portfolio", "Creator Site"),
      Triple("dashboard", "Dashboard", "Analytics UI"),
      Triple("ecommerce", "Store", "Shop UI"),
      Triple("calculator", "Calculator", "Utility App"),
      Triple("todo", "Tasks", "Todo App"),
      Triple("game", "Snake Game", "Canvas Game"),
      Triple("linkbio", "Link Bio", "Profile Page")
    )
  }

  Dialog(onDismissRequest = onDismiss) {
    Surface(
      shape = RoundedCornerShape(22.dp),
      color = MaterialTheme.colorScheme.surface,
      tonalElevation = 6.dp
    ) {
      Column(
        modifier = Modifier
          .fillMaxWidth()
          .padding(22.dp)
          .verticalScroll(rememberScrollState())
      ) {
        Text("Create Project", style = MaterialTheme.typography.headlineSmall)
        Spacer(Modifier.height(16.dp))

        Text("Website Icon", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Spacer(Modifier.height(8.dp))
        Row(
          modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .clickable { showIconPicker = true }
            .padding(vertical = 4.dp),
          verticalAlignment = Alignment.CenterVertically
        ) {
          ProjectBadgeIcon(selectedIcon, size = 50.dp)
          Spacer(Modifier.width(12.dp))
          Text(
            "Tap icon to choose an icon",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
          )
        }

        Spacer(Modifier.height(14.dp))
        OutlinedTextField(
          value = name,
          onValueChange = { name = it },
          label = { Text("Project Name") },
          singleLine = true,
          shape = RoundedCornerShape(14.dp),
          modifier = Modifier.fillMaxWidth()
        )

        Spacer(Modifier.height(16.dp))
        Text("Template", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Spacer(Modifier.height(8.dp))
        LazyRow(
          horizontalArrangement = Arrangement.spacedBy(8.dp),
          contentPadding = PaddingValues(vertical = 2.dp)
        ) {
          items(templates) { (id, label, sub) ->
            val selected = id == selectedTemplate
            Surface(
              modifier = Modifier
                .width(122.dp)
                .clip(RoundedCornerShape(14.dp))
                .border(
                  width = if (selected) 2.dp else 1.dp,
                  color = if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outlineVariant,
                  shape = RoundedCornerShape(14.dp)
                )
                .clickable { selectedTemplate = id },
              color = if (selected) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surfaceVariant,
              shape = RoundedCornerShape(14.dp)
            ) {
              Column(modifier = Modifier.padding(12.dp)) {
                Row(
                  modifier = Modifier.fillMaxWidth(),
                  horizontalArrangement = Arrangement.SpaceBetween,
                  verticalAlignment = Alignment.CenterVertically
                ) {
                  Text(
                    label,
                    style = MaterialTheme.typography.labelLarge.copy(fontSize = 12.5.sp),
                    color = if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface,
                    maxLines = 1
                  )
                  if (selected) {
                    Icon(
                      Icons.Rounded.Check,
                      contentDescription = "Selected",
                      tint = MaterialTheme.colorScheme.primary,
                      modifier = Modifier.size(16.dp)
                    )
                  }
                }
                Spacer(Modifier.height(2.dp))
                Text(
                  sub,
                  style = MaterialTheme.typography.bodySmall.copy(fontSize = 11.sp),
                  color = MaterialTheme.colorScheme.onSurfaceVariant,
                  maxLines = 1
                )
              }
            }
          }
        }

        Spacer(Modifier.height(20.dp))
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically
        ) {
          TextButton(onClick = onImportClick) {
            Text("IMPORT PROJECT", fontWeight = FontWeight.SemiBold, fontSize = 12.sp)
          }
          Row {
            TextButton(onClick = onDismiss) { Text("CANCEL") }
            TextButton(onClick = { onCreate(name, selectedIcon, selectedTemplate) }) {
              Text("OK", fontWeight = FontWeight.Bold)
            }
          }
        }
      }
    }
  }

  if (showIconPicker) {
    Dialog(onDismissRequest = { showIconPicker = false }) {
      Surface(shape = RoundedCornerShape(20.dp), color = MaterialTheme.colorScheme.surface) {
        Column(modifier = Modifier.padding(20.dp)) {
          Text("Choose An Icon", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
          Spacer(Modifier.height(14.dp))
          LazyVerticalGrid(
            columns = GridCells.Fixed(4),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
            modifier = Modifier.heightIn(max = 260.dp)
          ) {
            items(ProjectIconPresets) { preset ->
              Box(
                modifier = Modifier
                  .clip(RoundedCornerShape(14.dp))
                  .border(
                    width = if (preset.id == selectedIcon) 2.5.dp else 0.dp,
                    color = if (preset.id == selectedIcon) MaterialTheme.colorScheme.primary else Color.Transparent,
                    shape = RoundedCornerShape(14.dp)
                  )
                  .clickable {
                    selectedIcon = preset.id
                    showIconPicker = false
                  }
                  .padding(4.dp),
                contentAlignment = Alignment.Center
              ) {
                ProjectBadgeIcon(preset.id, size = 48.dp)
              }
            }
          }
          Spacer(Modifier.height(10.dp))
          Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
            TextButton(onClick = { showIconPicker = false }) { Text("CLOSE") }
          }
        }
      }
    }
  }
}

@Composable
fun ImportProjectTypeDialog(
  onDismiss: () -> Unit,
  onPickZip: () -> Unit,
  onPickFolder: () -> Unit
) {
  AlertDialog(
    onDismissRequest = onDismiss,
    shape = RoundedCornerShape(20.dp),
    title = { Text("Import Project", fontWeight = FontWeight.Bold) },
    text = {
      Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        HopWebCardOption(
          icon = Icons.Rounded.Archive,
          title = "Import by ZIP File of Website",
          iconTint = HopWebColors.Primary,
          onClick = { onDismiss(); onPickZip() }
        )
        HopWebCardOption(
          icon = Icons.Rounded.FolderOpen,
          title = "Import by Website Root Directory",
          iconTint = Color(0xFFF59E0B),
          onClick = { onDismiss(); onPickFolder() }
        )
      }
    },
    confirmButton = {
      TextButton(onClick = onDismiss) { Text("CANCEL") }
    }
  )
}

@Composable
fun ImportFileTypeDialog(
  onDismiss: () -> Unit,
  onPickMedia: () -> Unit,
  onPickOther: () -> Unit
) {
  AlertDialog(
    onDismissRequest = onDismiss,
    shape = RoundedCornerShape(20.dp),
    title = { Text("Import", fontWeight = FontWeight.Bold) },
    text = {
      Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        HopWebCardOption(
          icon = Icons.Rounded.Image,
          title = "Import Media File",
          subtitle = "Android Photo Picker (no storage permission needed)",
          iconTint = Color(0xFF10B981),
          onClick = { onDismiss(); onPickMedia() }
        )
        HopWebCardOption(
          icon = Icons.Rounded.InsertDriveFile,
          title = "Import Other Type File",
          subtitle = "HTML, CSS, JS, fonts, JSON, PDF, etc.",
          iconTint = HopWebColors.Primary,
          onClick = { onDismiss(); onPickOther() }
        )
      }
    },
    confirmButton = {
      TextButton(onClick = onDismiss) { Text("CANCEL") }
    }
  )
}

@Composable
fun CloneGitDialog(
  onDismiss: () -> Unit,
  onClone: (remoteUri: String, branch: String, localDir: String, username: String, token: String) -> Unit
) {
  var uri by remember { mutableStateOf("") }
  var branch by remember { mutableStateOf("") }
  var dirName by remember { mutableStateOf("") }
  var username by remember { mutableStateOf("") }
  var token by remember { mutableStateOf("") }

  AlertDialog(
    onDismissRequest = onDismiss,
    shape = RoundedCornerShape(20.dp),
    title = { Text("Clone Git Repository", fontWeight = FontWeight.Bold) },
    text = {
      Column(
        modifier = Modifier.verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(10.dp)
      ) {
        OutlinedTextField(
          value = uri,
          onValueChange = { uri = it },
          label = { Text("Remote URI (HTTPS)") },
          placeholder = { Text("https://github.com/owner/repo") },
          singleLine = true,
          shape = RoundedCornerShape(12.dp),
          modifier = Modifier.fillMaxWidth()
        )
        OutlinedTextField(
          value = dirName,
          onValueChange = { dirName = it },
          label = { Text("Local Project Directory Name") },
          singleLine = true,
          shape = RoundedCornerShape(12.dp),
          modifier = Modifier.fillMaxWidth()
        )
        OutlinedTextField(
          value = branch,
          onValueChange = { branch = it },
          label = { Text("Branch (Default is main)") },
          singleLine = true,
          shape = RoundedCornerShape(12.dp),
          modifier = Modifier.fillMaxWidth()
        )
        OutlinedTextField(
          value = username,
          onValueChange = { username = it },
          label = { Text("Username (Optional)") },
          singleLine = true,
          shape = RoundedCornerShape(12.dp),
          modifier = Modifier.fillMaxWidth()
        )
        OutlinedTextField(
          value = token,
          onValueChange = { token = it },
          label = { Text("GitHub Personal Access Token (Optional)") },
          singleLine = true,
          visualTransformation = PasswordVisualTransformation(),
          shape = RoundedCornerShape(12.dp),
          modifier = Modifier.fillMaxWidth()
        )
      }
    },
    dismissButton = { TextButton(onClick = onDismiss) { Text("CANCEL") } },
    confirmButton = {
      TextButton(onClick = { onClone(uri, branch, dirName, username, token) }) {
        Text("CLONE", fontWeight = FontWeight.Bold)
      }
    }
  )
}

@Composable
fun HowToPublishDialog(
  onDismiss: () -> Unit,
  onPackZip: () -> Unit,
  onShareZip: () -> Unit,
  onConvertApk: () -> Unit,
  onUploadIdeaSky: () -> Unit
) {
  AlertDialog(
    onDismissRequest = onDismiss,
    shape = RoundedCornerShape(22.dp),
    title = { Text("How to publish?", fontWeight = FontWeight.Bold) },
    text = {
      Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        HopWebCardOption(
          icon = Icons.Rounded.Archive,
          title = "Pack to Compressed File",
          subtitle = "Export project source as ZIP file",
          onClick = { onDismiss(); onPackZip() }
        )
        HopWebCardOption(
          icon = Icons.Rounded.Android,
          title = "Convert to Android Application",
          subtitle = "Compile & sign real installable APK (v1 + v2)",
          iconTint = HopWebColors.ServerGreen,
          onClick = { onDismiss(); onConvertApk() }
        )
        HopWebCardOption(
          icon = Icons.Rounded.CloudUpload,
          title = "Upload to ideaSky",
          subtitle = "Requires remote community server (not included)",
          iconTint = MaterialTheme.colorScheme.onSurfaceVariant,
          onClick = { onDismiss(); onUploadIdeaSky() }
        )
        TextButton(onClick = { onDismiss(); onShareZip() }, modifier = Modifier.align(Alignment.End)) {
          Text("Share ZIP Directly")
        }
      }
    },
    confirmButton = { TextButton(onClick = onDismiss) { Text("CLOSE") } }
  )
}

@Composable
fun ServerReadyDialog(
  serverUrl: String,
  port: Int,
  isRunning: Boolean,
  onDismiss: () -> Unit,
  onStart: () -> Unit,
  onStop: () -> Unit,
  onCopyUrl: () -> Unit,
  onVisit: () -> Unit
) {
  val displayUrl = if (serverUrl.isNotBlank()) serverUrl else "http://127.0.0.1:$port/"
  AlertDialog(
    onDismissRequest = onDismiss,
    shape = RoundedCornerShape(22.dp),
    title = {
      Text(
        if (isRunning) "Local Server Ready" else "Start Local Web Server",
        fontWeight = FontWeight.Bold
      )
    },
    text = {
      Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text(
          "This website is served over the built-in localhost HTTP server:\n$displayUrl",
          style = MaterialTheme.typography.bodyMedium
        )
        Surface(
          shape = RoundedCornerShape(12.dp),
          color = MaterialTheme.colorScheme.surfaceVariant
        ) {
          Text(
            text = displayUrl,
            fontFamily = FontFamily.Monospace,
            fontSize = 13.sp,
            color = MaterialTheme.colorScheme.primary,
            modifier = Modifier.padding(12.dp)
          )
        }
        Text(
          "Technical Limitation: Native PHP 8.2 & MariaDB (MySQL) server binaries from HopWeb's proprietary APK are not bundled in this build. Static HTML, CSS, JavaScript, JSON, SVG, and media files run fully locally.",
          style = MaterialTheme.typography.bodySmall,
          color = MaterialTheme.colorScheme.onSurfaceVariant
        )
      }
    },
    dismissButton = {
      Row {
        if (isRunning) {
          TextButton(onClick = { onStop(); onDismiss() }) { Text("STOP", color = HopWebColors.DangerRed) }
        }
        TextButton(onClick = onCopyUrl) { Text("COPY ADDRESS") }
      }
    },
    confirmButton = {
      if (isRunning) {
        TextButton(onClick = { onDismiss(); onVisit() }) { Text("VISIT", fontWeight = FontWeight.Bold) }
      } else {
        TextButton(onClick = { onStart(); onDismiss() }) { Text("START", fontWeight = FontWeight.Bold) }
      }
    }
  )
}

@Composable
fun ProgressDialogModal(
  state: ProgressDialogState,
  onCancel: (() -> Unit)? = null
) {
  AlertDialog(
    onDismissRequest = {},
    shape = RoundedCornerShape(20.dp),
    title = { Text(state.title, fontWeight = FontWeight.Bold) },
    text = {
      Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        LinearProgressIndicator(
          progress = { (state.percent / 100f).coerceIn(0f, 1f) },
          modifier = Modifier.fillMaxWidth().height(6.dp).clip(RoundedCornerShape(3.dp))
        )
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
          Text(state.message, style = MaterialTheme.typography.bodySmall, modifier = Modifier.weight(1f))
          Text("${state.percent}%", style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold)
        }
      }
    },
    confirmButton = {
      if (state.cancellable && onCancel != null) {
        TextButton(onClick = onCancel) { Text("CANCEL") }
      }
    }
  )
}

@Composable
fun ImageViewerDialog(
  state: ImageViewerState,
  onDismiss: () -> Unit
) {
  Dialog(onDismissRequest = onDismiss) {
    Surface(shape = RoundedCornerShape(20.dp), color = MaterialTheme.colorScheme.surface) {
      Column(modifier = Modifier.padding(18.dp)) {
        Text(state.fileName, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, maxLines = 1)
        Spacer(Modifier.height(12.dp))
        Box(
          modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 160.dp, max = 380.dp)
            .clip(RoundedCornerShape(12.dp))
            .background(Color(0xFF1F2124)),
          contentAlignment = Alignment.Center
        ) {
          Image(
            bitmap = state.bitmap.asImageBitmap(),
            contentDescription = state.fileName,
            contentScale = ContentScale.Fit,
            modifier = Modifier.fillMaxWidth().padding(8.dp)
          )
        }
        Spacer(Modifier.height(10.dp))
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
          Text(state.mime, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
          Text(formatFileSize(state.sizeBytes), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Spacer(Modifier.height(6.dp))
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
          TextButton(onClick = onDismiss) { Text("CLOSE", fontWeight = FontWeight.Bold) }
        }
      }
    }
  }
}

@Composable
fun TextInputDialog(
  title: String,
  label: String,
  initialValue: String,
  confirmText: String = "OK",
  numeric: Boolean = false,
  placeholder: String = "",
  onDismiss: () -> Unit,
  onConfirm: (String) -> Unit
) {
  var text by remember(initialValue) { mutableStateOf(initialValue) }
  AlertDialog(
    onDismissRequest = onDismiss,
    shape = RoundedCornerShape(20.dp),
    title = { Text(title, fontWeight = FontWeight.Bold) },
    text = {
      OutlinedTextField(
        value = text,
        onValueChange = { text = it },
        label = { Text(label) },
        placeholder = if (placeholder.isNotEmpty()) ({ Text(placeholder) }) else null,
        singleLine = true,
        keyboardOptions = if (numeric) KeyboardOptions(keyboardType = KeyboardType.Number) else KeyboardOptions.Default,
        shape = RoundedCornerShape(12.dp),
        modifier = Modifier.fillMaxWidth()
      )
    },
    dismissButton = { TextButton(onClick = onDismiss) { Text("CANCEL") } },
    confirmButton = {
      TextButton(onClick = { onConfirm(text.trim()) }) {
        Text(confirmText, fontWeight = FontWeight.Bold)
      }
    }
  )
}

@Composable
fun RadioSelectDialog(
  title: String,
  options: List<Pair<String, String>>,
  selectedValue: String,
  onDismiss: () -> Unit,
  onSelect: (String) -> Unit
) {
  AlertDialog(
    onDismissRequest = onDismiss,
    shape = RoundedCornerShape(20.dp),
    title = { Text(title, fontWeight = FontWeight.Bold) },
    text = {
      LazyColumn(modifier = Modifier.heightIn(max = 360.dp)) {
        items(options) { (value, label) ->
          Row(
            modifier = Modifier
              .fillMaxWidth()
              .clip(RoundedCornerShape(10.dp))
              .clickable {
                onSelect(value)
                onDismiss()
              }
              .padding(vertical = 8.dp, horizontal = 4.dp),
            verticalAlignment = Alignment.CenterVertically
          ) {
            RadioButton(selected = value == selectedValue, onClick = {
              onSelect(value)
              onDismiss()
            })
            Spacer(Modifier.width(8.dp))
            Text(label, style = MaterialTheme.typography.bodyLarge)
          }
        }
      }
    },
    confirmButton = { TextButton(onClick = onDismiss) { Text("CANCEL") } }
  )
}

@Composable
fun ConfirmActionDialog(
  title: String,
  message: String,
  confirmText: String = "OK",
  danger: Boolean = false,
  onDismiss: () -> Unit,
  onConfirm: () -> Unit
) {
  AlertDialog(
    onDismissRequest = onDismiss,
    shape = RoundedCornerShape(20.dp),
    title = { Text(title, fontWeight = FontWeight.Bold) },
    text = { Text(message, style = MaterialTheme.typography.bodyMedium) },
    dismissButton = { TextButton(onClick = onDismiss) { Text("CANCEL") } },
    confirmButton = {
      TextButton(onClick = { onDismiss(); onConfirm() }) {
        Text(
          confirmText,
          fontWeight = FontWeight.Bold,
          color = if (danger) HopWebColors.DangerRed else MaterialTheme.colorScheme.primary
        )
      }
    }
  )
}
