package com.wabuilder.studio.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Public
import androidx.compose.material.icons.rounded.Verified
import androidx.compose.material3.Button
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wabuilder.studio.ui.theme.HopWebColors

@Composable
fun DeveloperScreen(
  onBack: () -> Unit,
  onOpenWebsite: () -> Unit
) {
  BackHandler(onBack = onBack)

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
      Text("Developer Profile", fontSize = 18.sp, fontWeight = FontWeight.SemiBold)
    }
    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant, thickness = 0.7.dp)

    Column(
      modifier = Modifier
        .fillMaxSize()
        .padding(24.dp),
      horizontalAlignment = Alignment.CenterHorizontally,
      verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
      Spacer(Modifier.height(14.dp))
      Box(
        modifier = Modifier
          .size(92.dp)
          .clip(CircleShape)
          .background(Brush.linearGradient(listOf(HopWebColors.PrimaryBright, HopWebColors.Primary))),
        contentAlignment = Alignment.Center
      ) {
        Text("NA", color = Color.White, fontSize = 34.sp, fontWeight = FontWeight.Bold)
      }
      Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        Text("NIHAD AHMED", fontSize = 24.sp, fontWeight = FontWeight.Bold)
        Icon(Icons.Rounded.Verified, contentDescription = "Verified Creator", tint = HopWebColors.Primary, modifier = Modifier.size(22.dp))
      }
      Text("App Owner & Lead Developer • WA Builder Studio", color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 13.5.sp)

      Surface(
        color = MaterialTheme.colorScheme.surfaceVariant,
        shape = RoundedCornerShape(18.dp),
        modifier = Modifier.fillMaxWidth()
      ) {
        Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
          Text("App Name: WA Builder Studio", fontWeight = FontWeight.Medium)
          Text("Brand: WA Builder", color = MaterialTheme.colorScheme.onSurfaceVariant)
          Text("Credit: Created & Developed by NIHAD AHMED", color = MaterialTheme.colorScheme.onSurfaceVariant)
          Text("Storage Directory: WA Builder Project (Android SAF)", color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
      }

      Button(
        onClick = onOpenWebsite,
        shape = RoundedCornerShape(16.dp),
        modifier = Modifier.fillMaxWidth().height(48.dp)
      ) {
        Icon(Icons.Rounded.Public, null, modifier = Modifier.size(18.dp))
        Spacer(Modifier.size(8.dp))
        Text("Visit nihad.gt.tc")
      }
    }
  }
}
