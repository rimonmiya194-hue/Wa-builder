package com.wabuilder.studio.ui.screens

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.outlined.AccountCircle
import androidx.compose.material.icons.outlined.Info
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material.icons.rounded.AddCircleOutline
import androidx.compose.material.icons.rounded.Android
import androidx.compose.material.icons.rounded.Archive
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Layers
import androidx.compose.material.icons.rounded.Source
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wabuilder.studio.ui.ProjectItem
import com.wabuilder.studio.ui.TemplateItem
import com.wabuilder.studio.ui.components.ConfirmActionDialog
import com.wabuilder.studio.ui.components.ProjectBadgeIcon
import com.wabuilder.studio.ui.components.StudioBrandEmblem
import com.wabuilder.studio.ui.components.TextInputDialog
import com.wabuilder.studio.ui.components.formatTimestamp
import com.wabuilder.studio.ui.theme.HopWebColors

/**
 * Faithful reproduction of original HopWeb main.xml:
 * - Top bar: Account (left), Info & Settings (right)
 * - Centered brand logo + blue title
 * - Centered pill buttons: "(+) Create Project" + circular Git icon button
 * - Recent projects 2-row horizontal grid + "->" Project List button (or "No projects.")
 * - Bottom 2-tab switcher: Home | Templates (offline replacement for remote ideaSky)
 */
@OptIn(ExperimentalFoundationApi::class)
@Composable
fun HomeScreen(
  homeTab: Int,
  projects: List<ProjectItem>,
  templates: List<TemplateItem>,
  onSelectHomeTab: (Int) -> Unit,
  onOpenDeveloper: () -> Unit,
  onOpenAbout: () -> Unit,
  onOpenSettings: () -> Unit,
  onCreateProjectClick: (initialTemplateId: String) -> Unit,
  onCloneGitClick: () -> Unit,
  onOpenProjectList: () -> Unit,
  onOpenProject: (String) -> Unit,
  onRenameProject: (String, String) -> Unit,
  onDuplicateProject: (String) -> Unit,
  onExportProjectZip: (String) -> Unit,
  onConvertProjectApk: (String) -> Unit,
  onDeleteProject: (String) -> Unit
) {
  var renameTarget by remember { mutableStateOf<ProjectItem?>(null) }
  var deleteTarget by remember { mutableStateOf<ProjectItem?>(null) }

  Column(
    modifier = Modifier
      .fillMaxSize()
      .background(MaterialTheme.colorScheme.background)
  ) {
    if (homeTab == 0) {
      // Exact HopWeb top bar
      Row(
        modifier = Modifier
          .fillMaxWidth()
          .padding(horizontal = 8.dp, vertical = 6.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
      ) {
        IconButton(
          onClick = onOpenDeveloper,
          modifier = Modifier.testTag("home_account_button")
        ) {
          Icon(
            imageVector = Icons.Outlined.AccountCircle,
            contentDescription = "Developer Profile",
            tint = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.size(26.dp)
          )
        }
        Row(verticalAlignment = Alignment.CenterVertically) {
          IconButton(
            onClick = onOpenAbout,
            modifier = Modifier.testTag("home_about_button")
          ) {
            Icon(
              imageVector = Icons.Outlined.Info,
              contentDescription = "About",
              tint = MaterialTheme.colorScheme.onSurfaceVariant,
              modifier = Modifier.size(25.dp)
            )
          }
          IconButton(
            onClick = onOpenSettings,
            modifier = Modifier.testTag("home_settings_button")
          ) {
            Icon(
              imageVector = Icons.Outlined.Settings,
              contentDescription = "Settings",
              tint = MaterialTheme.colorScheme.onSurfaceVariant,
              modifier = Modifier.size(25.dp)
            )
          }
        }
      }

      // Centered HopWeb hero brand block + pill action row
      Column(
        modifier = Modifier
          .fillMaxWidth()
          .weight(1f),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
      ) {
        Row(
          verticalAlignment = Alignment.CenterVertically,
          horizontalArrangement = Arrangement.Center
        ) {
          StudioBrandEmblem(size = 44.dp)
          Spacer(Modifier.width(12.dp))
          Text(
            text = "WA Builder",
            fontSize = 30.sp,
            fontWeight = FontWeight.Bold,
            color = MaterialTheme.colorScheme.primary
          )
        }
        Spacer(Modifier.height(4.dp))
        Text(
          text = "Studio IDE • NIHAD AHMED",
          fontSize = 12.sp,
          color = MaterialTheme.colorScheme.onSurfaceVariant
        )

        Spacer(Modifier.height(26.dp))

        Row(
          verticalAlignment = Alignment.CenterVertically,
          horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
          // Exact HopWeb outlined pill "(+) Create Project"
          Surface(
            modifier = Modifier
              .clip(RoundedCornerShape(22.dp))
              .border(1.8.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.65f), RoundedCornerShape(22.dp))
              .clickable { onCreateProjectClick("base") }
              .testTag("create_project_button"),
            color = MaterialTheme.colorScheme.background,
            shape = RoundedCornerShape(22.dp)
          ) {
            Row(
              modifier = Modifier.padding(horizontal = 18.dp, vertical = 11.dp),
              verticalAlignment = Alignment.CenterVertically
            ) {
              Icon(
                imageVector = Icons.Rounded.AddCircleOutline,
                contentDescription = "Create Project",
                tint = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.size(20.dp)
              )
              Spacer(Modifier.width(8.dp))
              Text(
                text = "Create Project",
                fontSize = 14.sp,
                fontWeight = FontWeight.Medium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
              )
            }
          }

          // Exact HopWeb circular Git Clone pill button
          Surface(
            modifier = Modifier
              .size(46.dp)
              .clip(CircleShape)
              .border(1.8.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.65f), CircleShape)
              .clickable(onClick = onCloneGitClick)
              .testTag("git_clone_button"),
            color = MaterialTheme.colorScheme.background,
            shape = CircleShape
          ) {
            Box(contentAlignment = Alignment.Center) {
              Icon(
                imageVector = Icons.Rounded.Source,
                contentDescription = "Clone Git Repository",
                tint = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.size(20.dp)
              )
            }
          }
        }
      }

      // Bottom recent projects section (2-row horizontal card grid like HopWeb video 08:19)
      if (projects.isEmpty()) {
        Box(
          modifier = Modifier
            .fillMaxWidth()
            .weight(0.95f),
          contentAlignment = Alignment.Center
        ) {
          Text(
            text = "No projects.",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
          )
        }
      } else {
        Column(
          modifier = Modifier
            .fillMaxWidth()
            .weight(0.95f),
          verticalArrangement = Arrangement.Bottom
        ) {
          Row(
            modifier = Modifier
              .fillMaxWidth()
              .padding(horizontal = 14.dp, vertical = 4.dp),
            horizontalArrangement = Arrangement.End
          ) {
            IconButton(
              onClick = onOpenProjectList,
              modifier = Modifier.testTag("open_project_list_button")
            ) {
              Icon(
                imageVector = Icons.AutoMirrored.Rounded.ArrowForward,
                contentDescription = "Project List",
                tint = MaterialTheme.colorScheme.onSurfaceVariant
              )
            }
          }

          val columns = remember(projects) { projects.take(12).chunked(2) }
          LazyRow(
            contentPadding = PaddingValues(start = 12.dp, end = 12.dp, bottom = 14.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp)
          ) {
            items(columns) { pair ->
              Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                pair.forEach { proj ->
                  HopWebRecentProjectCard(
                    project = proj,
                    onClick = { onOpenProject(proj.name) },
                    onRename = { renameTarget = proj },
                    onDuplicate = { onDuplicateProject(proj.name) },
                    onExportZip = { onExportProjectZip(proj.name) },
                    onConvertApk = { onConvertProjectApk(proj.name) },
                    onDelete = { deleteTarget = proj }
                  )
                }
              }
            }
          }
        }
      }
    } else {
      TemplatesScreen(
        templates = templates,
        modifier = Modifier.weight(1f),
        onUseTemplate = { tplId -> onCreateProjectClick(tplId) }
      )
    }

    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant, thickness = 0.8.dp)

    // Exact HopWeb 2-tab Bottom Switcher
    NavigationBar(
      containerColor = MaterialTheme.colorScheme.surface,
      tonalElevation = 0.dp
    ) {
      NavigationBarItem(
        selected = homeTab == 0,
        onClick = { onSelectHomeTab(0) },
        icon = { Icon(Icons.Rounded.Home, contentDescription = "Home") },
        label = { Text("Home", fontWeight = if (homeTab == 0) FontWeight.SemiBold else FontWeight.Normal) },
        colors = NavigationBarItemDefaults.colors(
          selectedIconColor = MaterialTheme.colorScheme.primary,
          selectedTextColor = MaterialTheme.colorScheme.primary,
          unselectedIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
          unselectedTextColor = MaterialTheme.colorScheme.onSurfaceVariant,
          indicatorColor = Color.Transparent
        ),
        modifier = Modifier.testTag("nav_home_tab")
      )
      NavigationBarItem(
        selected = homeTab == 1,
        onClick = { onSelectHomeTab(1) },
        icon = { Icon(Icons.Rounded.Layers, contentDescription = "Templates") },
        label = { Text("Templates", fontWeight = if (homeTab == 1) FontWeight.SemiBold else FontWeight.Normal) },
        colors = NavigationBarItemDefaults.colors(
          selectedIconColor = MaterialTheme.colorScheme.primary,
          selectedTextColor = MaterialTheme.colorScheme.primary,
          unselectedIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
          unselectedTextColor = MaterialTheme.colorScheme.onSurfaceVariant,
          indicatorColor = Color.Transparent
        ),
        modifier = Modifier.testTag("nav_templates_tab")
      )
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

@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun HopWebRecentProjectCard(
  project: ProjectItem,
  onClick: () -> Unit,
  onRename: () -> Unit,
  onDuplicate: () -> Unit,
  onExportZip: () -> Unit,
  onConvertApk: () -> Unit,
  onDelete: () -> Unit
) {
  var menuOpen by remember { mutableStateOf(false) }

  Box {
    Surface(
      modifier = Modifier
        .width(232.dp)
        .height(106.dp)
        .clip(RoundedCornerShape(16.dp))
        .combinedClickable(
          onClick = onClick,
          onLongClick = { menuOpen = true }
        ),
      color = MaterialTheme.colorScheme.surfaceVariant,
      shape = RoundedCornerShape(16.dp)
    ) {
      Row(
        modifier = Modifier
          .fillMaxSize()
          .padding(horizontal = 14.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically
      ) {
        ProjectBadgeIcon(project.icon, size = 48.dp)
        Spacer(Modifier.width(12.dp))
        Column(
          modifier = Modifier.weight(1f),
          verticalArrangement = Arrangement.Center
        ) {
          Text(
            text = project.name,
            style = MaterialTheme.typography.titleMedium.copy(fontSize = 15.5.sp),
            color = MaterialTheme.colorScheme.onSurface,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis
          )
          Spacer(Modifier.height(6.dp))
          Text(
            text = formatTimestamp(project.updatedAt),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            maxLines = 1
          )
        }
      }
    }

    DropdownMenu(expanded = menuOpen, onDismissRequest = { menuOpen = false }) {
      DropdownMenuItem(
        text = { Text("Rename Project") },
        leadingIcon = { Icon(Icons.Rounded.Edit, null) },
        onClick = { menuOpen = false; onRename() }
      )
      DropdownMenuItem(
        text = { Text("Duplicate") },
        leadingIcon = { Icon(Icons.Rounded.ContentCopy, null) },
        onClick = { menuOpen = false; onDuplicate() }
      )
      DropdownMenuItem(
        text = { Text("Export Website to ZIP") },
        leadingIcon = { Icon(Icons.Rounded.Archive, null) },
        onClick = { menuOpen = false; onExportZip() }
      )
      DropdownMenuItem(
        text = { Text("Convert to Android App") },
        leadingIcon = { Icon(Icons.Rounded.Android, null, tint = HopWebColors.ServerGreen) },
        onClick = { menuOpen = false; onConvertApk() }
      )
      DropdownMenuItem(
        text = { Text("Delete Website", color = HopWebColors.DangerRed) },
        leadingIcon = { Icon(Icons.Rounded.Delete, null, tint = HopWebColors.DangerRed) },
        onClick = { menuOpen = false; onDelete() }
      )
    }
  }
}
