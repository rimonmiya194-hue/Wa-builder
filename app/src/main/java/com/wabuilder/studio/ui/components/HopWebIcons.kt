package com.wabuilder.studio.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Android
import androidx.compose.material.icons.rounded.Article
import androidx.compose.material.icons.rounded.BarChart
import androidx.compose.material.icons.rounded.Calculate
import androidx.compose.material.icons.rounded.CheckBox
import androidx.compose.material.icons.rounded.Code
import androidx.compose.material.icons.rounded.Css
import androidx.compose.material.icons.rounded.DataObject
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.Dns
import androidx.compose.material.icons.rounded.Folder
import androidx.compose.material.icons.rounded.Html
import androidx.compose.material.icons.rounded.Image
import androidx.compose.material.icons.rounded.InsertDriveFile
import androidx.compose.material.icons.rounded.Javascript
import androidx.compose.material.icons.rounded.Language
import androidx.compose.material.icons.rounded.Layers
import androidx.compose.material.icons.rounded.Link
import androidx.compose.material.icons.rounded.MusicNote
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Php
import androidx.compose.material.icons.rounded.ShoppingCart
import androidx.compose.material.icons.rounded.SportsEsports
import androidx.compose.material.icons.rounded.Storage
import androidx.compose.material.icons.rounded.Videocam
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.wabuilder.studio.ui.theme.HopWebColors
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

data class ProjectIconPreset(
  val id: String,
  val label: String,
  val color: Color,
  val icon: ImageVector
)

val ProjectIconPresets = listOf(
  ProjectIconPreset("globe", "Website", Color(0xFF007BFF), Icons.Rounded.Language),
  ProjectIconPreset("html", "HTML5", Color(0xFFE44D26), Icons.Rounded.Html),
  ProjectIconPreset("php", "PHP", Color(0xFF777BB4), Icons.Rounded.Php),
  ProjectIconPreset("code", "Code", Color(0xFF0D9488), Icons.Rounded.Code),
  ProjectIconPreset("chart", "Dashboard", Color(0xFF4F46E5), Icons.Rounded.BarChart),
  ProjectIconPreset("cart", "Store", Color(0xFFEA580C), Icons.Rounded.ShoppingCart),
  ProjectIconPreset("user", "Portfolio", Color(0xFF2563EB), Icons.Rounded.Person),
  ProjectIconPreset("calc", "Calculator", Color(0xFF059669), Icons.Rounded.Calculate),
  ProjectIconPreset("gamepad", "Game", Color(0xFF9333EA), Icons.Rounded.SportsEsports),
  ProjectIconPreset("checkSquare", "Tasks", Color(0xFF16A34A), Icons.Rounded.CheckBox),
  ProjectIconPreset("link", "Bio Link", Color(0xFFDB2777), Icons.Rounded.Link),
  ProjectIconPreset("server", "Server", Color(0xFF334155), Icons.Rounded.Dns),
  ProjectIconPreset("android", "Android", Color(0xFF2FA13C), Icons.Rounded.Android),
  ProjectIconPreset("layers", "UI Kit", Color(0xFF0284C7), Icons.Rounded.Layers)
)

fun projectIconPresetFor(id: String): ProjectIconPreset =
  ProjectIconPresets.firstOrNull { it.id == id } ?: ProjectIconPresets.first()

@Composable
fun ProjectBadgeIcon(iconId: String, size: Dp = 48.dp) {
  val preset = projectIconPresetFor(iconId)
  Box(
    modifier = Modifier
      .size(size)
      .clip(RoundedCornerShape(14.dp))
      .background(preset.color),
    contentAlignment = Alignment.Center
  ) {
    Icon(
      imageVector = preset.icon,
      contentDescription = preset.label,
      tint = Color.White,
      modifier = Modifier.size(size * 0.56f)
    )
  }
}

@Composable
fun StudioBrandEmblem(size: Dp = 44.dp) {
  Box(
    modifier = Modifier
      .size(size)
      .clip(RoundedCornerShape(size * 0.28f))
      .background(
        Brush.linearGradient(
          listOf(HopWebColors.PrimaryBright, HopWebColors.Primary)
        )
      ),
    contentAlignment = Alignment.Center
  ) {
    Icon(
      imageVector = Icons.Rounded.Code,
      contentDescription = "WA Builder Studio",
      tint = Color.White,
      modifier = Modifier.size(size * 0.58f)
    )
  }
}

fun fileIconInfo(fileName: String, isDirectory: Boolean): Pair<ImageVector, Color> {
  if (isDirectory) return Icons.Rounded.Folder to Color(0xFFF59E0B)
  return when (fileName.substringAfterLast('.', "").lowercase()) {
    "html", "htm" -> Icons.Rounded.Html to Color(0xFFE44D26)
    "css", "scss", "sass" -> Icons.Rounded.Css to Color(0xFF264DE4)
    "js", "mjs", "cjs", "ts", "tsx" -> Icons.Rounded.Javascript to Color(0xFFEAB308)
    "php" -> Icons.Rounded.Php to Color(0xFF777BB4)
    "json" -> Icons.Rounded.DataObject to Color(0xFFF59E0B)
    "xml", "svg" -> Icons.Rounded.Code to Color(0xFF0EA5E9)
    "sql" -> Icons.Rounded.Storage to Color(0xFF06B6D4)
    "md", "markdown" -> Icons.Rounded.Article to Color(0xFF6366F1)
    "txt" -> Icons.Rounded.Description to Color(0xFF64748B)
    "png", "jpg", "jpeg", "webp", "gif", "ico" -> Icons.Rounded.Image to Color(0xFF10B981)
    "mp3", "wav", "ogg", "m4a" -> Icons.Rounded.MusicNote to Color(0xFFEC4899)
    "mp4", "webm", "mkv", "mov" -> Icons.Rounded.Videocam to Color(0xFF8B5CF6)
    "apk" -> Icons.Rounded.Android to Color(0xFF2FA13C)
    else -> Icons.Rounded.InsertDriveFile to Color(0xFF78909C)
  }
}

fun formatTimestamp(ms: Long): String {
  if (ms <= 0L) return ""
  return SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.US).format(Date(ms))
}

fun formatFileSize(bytes: Long): String {
  if (bytes < 1024L) return "$bytes B"
  val kb = bytes / 1024.0
  if (kb < 1024.0) return String.format(Locale.US, "%.1f KB", kb)
  val mb = kb / 1024.0
  return String.format(Locale.US, "%.2f MB", mb)
}

fun isImageFile(name: String): Boolean {
  val ext = name.substringAfterLast('.', "").lowercase()
  return ext in setOf("png", "jpg", "jpeg", "webp", "gif", "ico")
}
