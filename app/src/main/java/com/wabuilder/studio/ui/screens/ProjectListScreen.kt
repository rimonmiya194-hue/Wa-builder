package com.wabuilder.studio.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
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
import androidx.compose.material.icons.automirrored.rounded.ListAlt
import androidx.compose.material.icons.rounded.Android
import androidx.compose.material.icons.rounded.Archive
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wabuilder.studio.ui.ProjectItem
import com.wabuilder.studio.ui.components.ConfirmActionDialog
import com.wabuilder.studio.ui.components.ProjectBadgeIcon
import com.wabuilder.studio.ui.components.TextInputDialog
import com.wabuilder.studio.ui.components.formatTimestamp
import com.wabuilder.studio.ui.theme.HopWebColors

/**
 * Faithful reproduction of original HopWeb project_list.xml (video 08:34).
 */
@OptIn(ExperimentalFoundationApi::class)
@Composable
fun ProjectListScreen(
  projects: List<ProjectItem>,
  onBack: () -> Unit,
  onOpenProject: (String) -> Unit,
  onRenameProject: (String, String) -> Unit,
  onDuplicateProject: (String) -> Unit,
  onExportProjectZip: (String) -> Unit,
  onConvertProjectApk: (String) -> Unit,
  onDeleteProject: (String) -> Unit
) {
  BackHandler(onBack = onBack)

  var query by remember { mutableStateOf("") }
  var showTip by remember { mutableStateOf(true) }
  var renameTarget by remember { mutableStateOf<ProjectItem?>(null) }
  var deleteTarget by remember { mutableStateOf<ProjectItem?>(null) }

  val filtered = remember(projects, query) {
    val q = query.trim().lowercase()
    if (q.isEmpty()) projects
    else projects.filter { it.name.lowercase().contains(q) }
  }

  Column(
    modifier = Modifier
      .fillMaxSize()
      .background(MaterialTheme.colorScheme.background)
  ) {
    // Header matching HopWeb Project List
    Row(
      modifier = Modifier
        .fillMaxWidth()
        .padding(start = 8.dp, end = 24.dp, top = 12.dp, bottom = 8.dp),
      verticalAlignment = Alignment.CenterVertically
    ) {
      IconButton(onClick = onBack) {
        Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back")
      }
      Spacer(Modifier.width(4.dp))
      Icon(
        imageVector = Icons.AutoMirrored.Rounded.ListAlt,
        contentDescription = "Project List",
        tint = MaterialTheme.colorScheme.primary,
        modifier = Modifier.size(28.dp)
      )
      Spacer(Modifier.width(10.dp))
      Text(
        text = "Project List",
        fontSize = 21.sp,
        fontWeight = FontWeight.SemiBold,
        color = MaterialTheme.colorScheme.onSurface
      )
    }

    // Pill search field
    OutlinedTextField(
      value = query,
      onValueChange = { query = it },
      placeholder = { Text("Search") },
      leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = "Search") },
      trailingIcon = {
        if (query.isNotEmpty()) {
          IconButton(onClick = { query = "" }) {
            Icon(Icons.Rounded.Close, contentDescription = "Clear")
          }
        }
      },
      singleLine = true,
      shape = RoundedCornerShape(24.dp),
      modifier = Modifier
        .fillMaxWidth()
        .padding(horizontal = 24.dp, vertical = 10.dp)
    )

    if (showTip) {
      Surface(
        modifier = Modifier
          .fillMaxWidth()
          .padding(horizontal = 24.dp, vertical = 6.dp),
        color = MaterialTheme.colorScheme.surfaceVariant,
        shape = RoundedCornerShape(20.dp)
      ) {
        Row(
          modifier = Modifier.padding(start = 18.dp, end = 8.dp, top = 12.dp, bottom = 12.dp),
          verticalAlignment = Alignment.CenterVertically
        ) {
          Text(
            text = "Only recently opened projects are shown on Home, and you can review all projects here.",
            style = MaterialTheme.typography.bodyMedium,
            modifier = Modifier.weight(1f)
          )
          IconButton(onClick = { showTip = false }) {
            Icon(Icons.Rounded.Close, contentDescription = "Dismiss", tint = MaterialTheme.colorScheme.onSurfaceVariant)
          }
        }
      }
    }

    Spacer(Modifier.height(8.dp))
    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant, thickness = 0.8.dp)

    if (filtered.isEmpty()) {
      Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        Text(
          text = if (query.isNotBlank()) "No result." else "No projects.",
          color = MaterialTheme.colorScheme.onSurfaceVariant,
          style = MaterialTheme.typography.bodyLarge
        )
      }
    } else {
      LazyColumn(
        contentPadding = PaddingValues(horizontal = 24.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
        modifier = Modifier.fillMaxSize()
      ) {
        items(filtered, key = { it.name }) { proj ->
          var menuOpen by remember { mutableStateOf(false) }
          Box {
            Surface(
              modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(16.dp))
                .combinedClickable(
                  onClick = { onOpenProject(proj.name) },
                  onLongClick = { menuOpen = true }
                ),
              color = MaterialTheme.colorScheme.surfaceVariant,
              shape = RoundedCornerShape(16.dp)
            ) {
              Row(
                modifier = Modifier
                  .fillMaxWidth()
                  .padding(start = 14.dp, end = 6.dp, top = 12.dp, bottom = 12.dp),
                verticalAlignment = Alignment.CenterVertically
              ) {
                ProjectBadgeIcon(proj.icon, size = 48.dp)
                Spacer(Modifier.width(14.dp))
                Column(modifier = Modifier.weight(1f)) {
                  Text(
                    text = proj.name,
                    style = MaterialTheme.typography.titleMedium,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                  )
                  Spacer(Modifier.height(2.dp))
                  Text(
                    text = formatTimestamp(proj.updatedAt),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                  )
                }
                IconButton(onClick = { menuOpen = true }) {
                  Icon(Icons.Rounded.MoreVert, contentDescription = "Options")
                }
              }
            }

            DropdownMenu(expanded = menuOpen, onDismissRequest = { menuOpen = false }) {
              DropdownMenuItem(
                text = { Text("Rename Project") },
                leadingIcon = { Icon(Icons.Rounded.Edit, null) },
                onClick = { menuOpen = false; renameTarget = proj }
              )
              DropdownMenuItem(
                text = { Text("Duplicate") },
                leadingIcon = { Icon(Icons.Rounded.ContentCopy, null) },
                onClick = { menuOpen = false; onDuplicateProject(proj.name) }
              )
              DropdownMenuItem(
                text = { Text("Export Website to ZIP") },
                leadingIcon = { Icon(Icons.Rounded.Archive, null) },
                onClick = { menuOpen = false; onExportProjectZip(proj.name) }
              )
              DropdownMenuItem(
                text = { Text("Convert to Android App") },
                leadingIcon = { Icon(Icons.Rounded.Android, null, tint = HopWebColors.ServerGreen) },
                onClick = { menuOpen = false; onConvertProjectApk(proj.name) }
              )
              DropdownMenuItem(
                text = { Text("Delete Website", color = HopWebColors.DangerRed) },
                leadingIcon = { Icon(Icons.Rounded.Delete, null, tint = HopWebColors.DangerRed) },
                onClick = { menuOpen = false; deleteTarget = proj }
              )
            }
          }
        }
      }
    }
  }

  renameTarget?.let { proj ->
    TextInputDialog(
      title = "Rename Project",
      label = "Project Name",
      initialValue = proj.name,
      confirmText = "RENAME",
      onDismiss = { renameTarget = null },
      onConfirm = { newName ->
        renameTarget = null
        if (newName.isNotBlank()) onRenameProject(proj.name, newName)
      }
    )
  }

  deleteTarget?.let { proj ->
    ConfirmActionDialog(
      title = "Delete Website",
      message = "Do you want to delete \"${proj.name}\"?",
      confirmText = "DELETE",
      danger = true,
      onDismiss = { deleteTarget = null },
      onConfirm = { onDeleteProject(proj.name) }
    )
  }
}
