package com.wabuilder.studio.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.Layers
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wabuilder.studio.ui.TemplateItem
import com.wabuilder.studio.ui.components.ProjectBadgeIcon
import com.wabuilder.studio.ui.theme.HopWebColors

/**
 * Offline Template Library occupying HopWeb's 2nd bottom navigation tab.
 * Transparently notes that HopWeb's remote ideaSky cloud community requires
 * a private backend server (not included).
 */
@Composable
fun TemplatesScreen(
  templates: List<TemplateItem>,
  modifier: Modifier = Modifier,
  onUseTemplate: (String) -> Unit
) {
  val isDark = MaterialTheme.colorScheme.background == HopWebColors.DarkBackground

  Column(
    modifier = modifier
      .fillMaxSize()
      .background(MaterialTheme.colorScheme.background)
  ) {
    Row(
      modifier = Modifier
        .fillMaxWidth()
        .padding(start = 24.dp, end = 24.dp, top = 28.dp, bottom = 10.dp),
      verticalAlignment = Alignment.CenterVertically
    ) {
      Icon(
        imageVector = Icons.Rounded.Layers,
        contentDescription = "Templates",
        tint = MaterialTheme.colorScheme.primary,
        modifier = Modifier.size(30.dp)
      )
      Spacer(Modifier.width(10.dp))
      Text(
        text = "Templates",
        fontSize = 26.sp,
        fontWeight = FontWeight.Bold,
        color = MaterialTheme.colorScheme.onSurface
      )
    }

    Surface(
      modifier = Modifier
        .fillMaxWidth()
        .padding(horizontal = 20.dp, vertical = 6.dp),
      color = if (isDark) HopWebColors.TipBlueBgDark else HopWebColors.TipBlueBgLight,
      shape = RoundedCornerShape(16.dp)
    ) {
      Row(
        modifier = Modifier.padding(14.dp),
        verticalAlignment = Alignment.Top
      ) {
        Icon(
          Icons.Rounded.Info,
          contentDescription = null,
          tint = HopWebColors.TipBlueText,
          modifier = Modifier.size(18.dp).padding(top = 1.dp)
        )
        Spacer(Modifier.width(10.dp))
        Text(
          text = "HopWeb's online \"ideaSky\" community requires a private remote server not included here. All ${templates.size} starter templates below work 100% offline.",
          style = MaterialTheme.typography.bodySmall,
          color = if (isDark) Color(0xFFB3D4FF) else HopWebColors.TipBlueText
        )
      }
    }

    LazyColumn(
      contentPadding = PaddingValues(horizontal = 20.dp, vertical = 12.dp),
      verticalArrangement = Arrangement.spacedBy(10.dp),
      modifier = Modifier.fillMaxSize()
    ) {
      items(templates, key = { it.id }) { tpl ->
        Surface(
          modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .clickable { onUseTemplate(tpl.id) },
          color = MaterialTheme.colorScheme.surfaceVariant,
          shape = RoundedCornerShape(18.dp)
        ) {
          Row(
            modifier = Modifier
              .fillMaxWidth()
              .padding(14.dp),
            verticalAlignment = Alignment.CenterVertically
          ) {
            ProjectBadgeIcon(tpl.icon, size = 48.dp)
            Spacer(Modifier.width(14.dp))
            Column(modifier = Modifier.weight(1f)) {
              Text(tpl.name, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
              Spacer(Modifier.height(2.dp))
              Text(
                tpl.subtitle.ifBlank { tpl.category },
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 2
              )
            }
            Spacer(Modifier.width(8.dp))
            Surface(
              color = MaterialTheme.colorScheme.primary,
              shape = RoundedCornerShape(12.dp)
            ) {
              Icon(
                Icons.Rounded.Add,
                contentDescription = "Create from template",
                tint = Color.White,
                modifier = Modifier.padding(8.dp).size(18.dp)
              )
            }
          }
        }
      }
    }
  }
}
