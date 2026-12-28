package com.wabuilder.studio.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Android
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wabuilder.studio.ui.BuiltApkItem
import com.wabuilder.studio.ui.components.ConfirmActionDialog
import com.wabuilder.studio.ui.components.formatFileSize
import com.wabuilder.studio.ui.components.formatTimestamp
import com.wabuilder.studio.ui.theme.HopWebColors

@Composable
fun BuiltApksScreen(
  apks: List<BuiltApkItem>,
  onBack: () -> Unit,
  onInstall: (String) -> Unit,
  onSave: (String) -> Unit,
  onShare: (String) -> Unit,
  onDelete: (String) -> Unit
) {
  BackHandler(onBack = onBack)
  var deleteTarget by remember { mutableStateOf<BuiltApkItem?>(null) }

  Column(
    modifier = Modifier
      .fillMaxSize()
      .background(MaterialTheme.colorScheme.background)
  ) {
    Row(
      modifier = Modifier.fillMaxWidth().height(56.dp).padding(horizontal = 4.dp),
      verticalAlignment = Alignment.CenterVertically
    ) {
      IconButton(onClick = onBack) {
        Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back")
      }
      Text("Built APKs (${apks.size})", fontSize = 18.sp, fontWeight = FontWeight.SemiBold)
    }
    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant, thickness = 0.7.dp)

    if (apks.isEmpty()) {
      Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        Text("No compiled APKs saved yet.", color = MaterialTheme.colorScheme.onSurfaceVariant)
      }
    } else {
      LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
      ) {
        items(apks, key = { it.fileName }) { apk ->
          Surface(
            color = MaterialTheme.colorScheme.surfaceVariant,
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier.fillMaxWidth()
          ) {
            Row(
              modifier = Modifier.padding(14.dp),
              verticalAlignment = Alignment.CenterVertically
            ) {
              Surface(
                color = HopWebColors.ServerGreen,
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.size(44.dp)
              ) {
                Box(contentAlignment = Alignment.Center) {
                  Icon(Icons.Rounded.Android, null, tint = Color.White, modifier = Modifier.size(24.dp))
                }
              }
              Spacer(Modifier.width(12.dp))
              Column(modifier = Modifier.weight(1f)) {
                Text(apk.fileName, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(
                  "${formatFileSize(apk.sizeBytes)} • ${formatTimestamp(apk.createdAt)}" + if (apk.signedV2) " • v1+v2" else "",
                  style = MaterialTheme.typography.bodySmall,
                  color = MaterialTheme.colorScheme.onSurfaceVariant
                )
              }
              IconButton(onClick = { onInstall(apk.fileName) }) {
                Icon(Icons.Rounded.Android, "Install", tint = HopWebColors.ServerGreen)
              }
              IconButton(onClick = { onSave(apk.fileName) }) {
                Icon(Icons.Rounded.Download, "Save", tint = MaterialTheme.colorScheme.primary)
              }
              IconButton(onClick = { onShare(apk.fileName) }) {
                Icon(Icons.Rounded.Share, "Share")
              }
              IconButton(onClick = { deleteTarget = apk }) {
                Icon(Icons.Rounded.Delete, "Delete", tint = HopWebColors.DangerRed)
              }
            }
          }
        }
      }
    }
  }

  deleteTarget?.let { apk ->
    ConfirmActionDialog(
      title = "Delete Built APK?",
      message = "Remove \"${apk.fileName}\"?",
      confirmText = "DELETE",
      danger = true,
      onDismiss = { deleteTarget = null },
      onConfirm = { onDelete(apk.fileName) }
    )
  }
}
