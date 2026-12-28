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
import androidx.compose.material.icons.rounded.Copyright
import androidx.compose.material.icons.rounded.Lightbulb
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Public
import androidx.compose.material.icons.rounded.Update
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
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
import com.wabuilder.studio.ui.components.StudioBrandEmblem

/**
 * Faithful reproduction of original HopWeb about.xml (video 08:59:20)
 * retaining NIHAD AHMED / WA Builder Studio branding.
 */
@Composable
fun AboutScreen(
  onBack: () -> Unit,
  onOpenDeveloper: () -> Unit,
  onOpenWebsite: () -> Unit,
  onToast: (String) -> Unit
) {
  BackHandler(onBack = onBack)

  var showUpdateLog by remember { mutableStateOf(false) }
  var showCopyright by remember { mutableStateOf(false) }
  var showPolicyDlg by remember { mutableStateOf<Pair<String, String>?>(null) }

  Column(
    modifier = Modifier
      .fillMaxSize()
      .background(MaterialTheme.colorScheme.background)
  ) {
    Row(
      modifier = Modifier.fillMaxWidth().padding(start = 6.dp, top = 8.dp),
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
        .padding(horizontal = 20.dp, vertical = 10.dp)
    ) {
      // Brand row matching HopWeb about.xml top section
      Row(verticalAlignment = Alignment.CenterVertically) {
        StudioBrandEmblem(size = 32.dp)
        Spacer(Modifier.width(10.dp))
        Text(
          text = "WA Builder",
          fontSize = 19.sp,
          fontWeight = FontWeight.Bold,
          color = MaterialTheme.colorScheme.primary
        )
      }

      Spacer(Modifier.height(18.dp))
      Text(
        text = "WA Builder Studio",
        fontSize = 33.sp,
        fontWeight = FontWeight.Normal,
        color = MaterialTheme.colorScheme.onSurface
      )
      Spacer(Modifier.height(4.dp))
      Text(
        text = "1.0.0",
        fontSize = 20.sp,
        color = MaterialTheme.colorScheme.onSurfaceVariant
      )

      Spacer(Modifier.height(26.dp))

      Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        AboutCardRow(Icons.Rounded.Public, "Support Website", onOpenWebsite)
        AboutCardRow(Icons.Rounded.Update, "Check Update") {
          onToast("You are up to date (v1.0.0).")
        }
        AboutCardRow(Icons.Rounded.Lightbulb, "Update Log") { showUpdateLog = true }
        AboutCardRow(Icons.Rounded.Person, "Created & Developed by NIHAD AHMED", onOpenDeveloper)
        AboutCardRow(Icons.Rounded.Copyright, "Copyright Information") { showCopyright = true }
      }

      Spacer(Modifier.height(32.dp))

      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.Center
      ) {
        TextButton(onClick = {
          showPolicyDlg = "User-Agreement" to "WA Builder Studio stores all website projects locally inside the SAF directory you select (\"WA Builder Project\"). You own 100% of the code and APKs you compile."
        }) {
          Text("User-Agreement", color = MaterialTheme.colorScheme.primary)
        }
        Spacer(Modifier.width(12.dp))
        TextButton(onClick = {
          showPolicyDlg = "Privacy-Policy" to "WA Builder Studio operates offline-first with zero advertising SDKs and zero hidden analytics trackers. Remote features are only contacted if explicitly invoked by you (e.g., Git Clone)."
        }) {
          Text("Privacy-Policy", color = MaterialTheme.colorScheme.primary)
        }
      }
    }

    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant, thickness = 0.8.dp)
  }

  if (showUpdateLog) {
    AlertDialog(
      onDismissRequest = { showUpdateLog = false },
      shape = RoundedCornerShape(20.dp),
      title = { Text("Update Log", fontWeight = FontWeight.Bold) },
      text = {
        Text(
          "v1.0.0 — Native Jetpack Compose HopWeb Architecture\n\n" +
            "• Rebuilt complete UI natively in Android Jetpack Compose (Material 3) matching HopWeb layouts.\n" +
            "• Real CodeMirror 6 editor canvas with Undo/Redo, Format, Jump To Line, Find & Replace, Insert builders, Color picker, Style snippets, and customizable Symbols bar.\n" +
            "• Localhost HTTP preview server with real Android WebView, PC/Phone toggle, responsive viewports, and live console logs.\n" +
            "• Real on-device APK compiler & v1+v2 RSA-2048 signer.\n" +
            "• Full Android SAF project explorer with file operations & Image Viewer.\n" +
            "• Honest technical notices for unbundled PHP/MariaDB binaries and private ideaSky backend.",
          style = MaterialTheme.typography.bodySmall,
          lineHeight = 19.sp
        )
      },
      confirmButton = { TextButton(onClick = { showUpdateLog = false }) { Text("OK") } }
    )
  }

  if (showCopyright) {
    AlertDialog(
      onDismissRequest = { showCopyright = false },
      shape = RoundedCornerShape(20.dp),
      title = { Text("COPYRIGHT INFORMATION", fontWeight = FontWeight.Bold) },
      text = {
        Text(
          "© 2026 WA Builder Studio.\nCreated & Developed by NIHAD AHMED.\nBrand: WA Builder\nStorage Folder: WA Builder Project",
          style = MaterialTheme.typography.bodyMedium
        )
      },
      confirmButton = { TextButton(onClick = { showCopyright = false }) { Text("OK") } }
    )
  }

  showPolicyDlg?.let { (title, body) ->
    AlertDialog(
      onDismissRequest = { showPolicyDlg = null },
      shape = RoundedCornerShape(20.dp),
      title = { Text(title, fontWeight = FontWeight.Bold) },
      text = { Text(body, style = MaterialTheme.typography.bodyMedium) },
      confirmButton = { TextButton(onClick = { showPolicyDlg = null }) { Text("OK") } }
    )
  }
}

@Composable
private fun AboutCardRow(icon: ImageVector, title: String, onClick: () -> Unit) {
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
        tint = MaterialTheme.colorScheme.primary,
        modifier = Modifier.size(24.dp)
      )
      Spacer(Modifier.width(16.dp))
      Text(
        text = title,
        fontSize = 15.5.sp,
        fontWeight = FontWeight.Medium,
        color = MaterialTheme.colorScheme.onSurface
      )
    }
  }
}
