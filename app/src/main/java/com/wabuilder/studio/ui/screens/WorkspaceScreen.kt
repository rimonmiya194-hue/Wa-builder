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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.DriveFileMove
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Folder
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material.icons.rounded.OpenInNew
import androidx.compose.material.icons.rounded.Publish
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Source
import androidx.compose.material.icons.rounded.Upload
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wabuilder.studio.ui.ClipboardState
import com.wabuilder.studio.ui.FileEntry
import com.wabuilder.studio.ui.components.ConfirmActionDialog
import com.wabuilder.studio.ui.components.HowToPublishDialog
import com.wabuilder.studio.ui.components.ImportFileTypeDialog
import com.wabuilder.studio.ui.components.ServerReadyDialog
import com.wabuilder.studio.ui.components.StudioBrandEmblem
import com.wabuilder.studio.ui.components.TextInputDialog
import com.wabuilder.studio.ui.components.fileIconInfo
import com.wabuilder.studio.ui.components.formatFileSize
import com.wabuilder.studio.ui.components.formatTimestamp
import com.wabuilder.studio.ui.components.isImageFile
import com.wabuilder.studio.ui.theme.HopWebColors

/**
 * Faithful reproduction of original HopWeb Project Explorer / Workspace panel (video 00:35–02:58).
 */
@OptIn(ExperimentalFoundationApi::class)
@Composable
fun WorkspaceScreen(
  projectName: String,
  files: List<FileEntry>,
  currentFolder: String,
  clipboard: ClipboardState?,
  serverRunning: Boolean,
  serverUrl: String,
  preferredPort: Int,
  hasOpenEditorTabs: Boolean,
  onClose: () -> Unit,
  onDoneClick: () -> Unit,
  onChangeFolder: (String) -> Unit,
  onStartServer: () -> Unit,
  onStopServer: () -> Unit,
  onCopyText: (String, String) -> Unit,
  onVisitServer: () -> Unit,
  onPackZip: () -> Unit,
  onShareZip: () -> Unit,
  onConvertApk: () -> Unit,
  onUploadIdeaSkyInfo: () -> Unit,
  onOpenFile: (FileEntry) -> Unit,
  onOpenImage: (FileEntry) -> Unit,
  onOpenExternal: (FileEntry) -> Unit,
  onCreateFile: (parentFolder: String, name: String, content: String) -> Unit,
  onCreateFolder: (parentFolder: String, name: String) -> Unit,
  onRenameItem: (path: String, newName: String) -> Unit,
  onDuplicateItem: (path: String) -> Unit,
  onDeleteItem: (path: String) -> Unit,
  onSetClipboard: (mode: String, path: String) -> Unit,
  onClearClipboard: () -> Unit,
  onPasteClipboard: (destFolder: String) -> Unit,
  onInitGit: () -> Unit,
  onPickMediaImport: (parentFolder: String) -> Unit,
  onPickOtherImport: (parentFolder: String) -> Unit
) {
  BackHandler {
    if (currentFolder.isNotEmpty()) {
      onChangeFolder(currentFolder.substringBeforeLast('/', ""))
    } else {
      onClose()
    }
  }

  val isDark = MaterialTheme.colorScheme.background == HopWebColors.DarkBackground
  var showServerDlg by remember { mutableStateOf(false) }
  var showPublishDlg by remember { mutableStateOf(false) }
  var showConvertTip by remember { mutableStateOf(true) }
  var showDbTip by remember { mutableStateOf(true) }
  var searchOpen by remember { mutableStateOf(false) }
  var searchText by remember { mutableStateOf("") }
  var showNewMenu by remember { mutableStateOf(false) }
  var showImportDlg by remember { mutableStateOf(false) }
  var newEntryType by remember { mutableStateOf<Pair<String, String>?>(null) } // (kind, defaultName)
  var renameTarget by remember { mutableStateOf<FileEntry?>(null) }
  var deleteTarget by remember { mutableStateOf<FileEntry?>(null) }
  var copyPathTarget by remember { mutableStateOf<FileEntry?>(null) }
  var showGitDialog by remember { mutableStateOf(false) }

  val visibleEntries = remember(files, currentFolder, searchText) {
    if (searchText.isNotBlank()) {
      val q = searchText.trim().lowercase()
      files.filter { it.name.lowercase().contains(q) && it.name != ".git" }
        .sortedWith(compareByDescending<FileEntry> { it.isDirectory }.thenBy { it.name.lowercase() })
    } else {
      files.filter { entry ->
        val parent = entry.path.substringBeforeLast('/', "")
        val isRootChild = !entry.path.contains('/')
        (if (currentFolder.isEmpty()) isRootChild else parent == currentFolder) && entry.name != ".git"
      }.sortedWith(compareByDescending<FileEntry> { it.isDirectory }.thenBy { it.name.lowercase() })
    }
  }

  Box(
    modifier = Modifier
      .fillMaxSize()
      .background(MaterialTheme.colorScheme.background)
  ) {
    Column(modifier = Modifier.fillMaxSize()) {
      // Top bar: Project Name + X close button (exact HopWeb video 00:35)
      Row(
        modifier = Modifier
          .fillMaxWidth()
          .padding(start = 18.dp, end = 6.dp, top = 10.dp, bottom = 6.dp),
        verticalAlignment = Alignment.CenterVertically
      ) {
        Text(
          text = projectName,
          fontSize = 20.sp,
          fontWeight = FontWeight.Medium,
          color = MaterialTheme.colorScheme.onSurface,
          maxLines = 1,
          overflow = TextOverflow.Ellipsis,
          modifier = Modifier.weight(1f)
        )
        IconButton(onClick = onClose, modifier = Modifier.testTag("workspace_close_button")) {
          Icon(Icons.Rounded.Close, contentDescription = "Close", modifier = Modifier.size(26.dp))
        }
      }

      // Two side-by-side HopWeb status action buttons (Green Server Ready + Orange Publish)
      Row(
        modifier = Modifier
          .fillMaxWidth()
          .padding(horizontal = 16.dp, vertical = 6.dp),
        horizontalArrangement = Arrangement.spacedBy(10.dp)
      ) {
        Surface(
          modifier = Modifier
            .weight(1f)
            .clip(RoundedCornerShape(16.dp))
            .clickable {
              if (!serverRunning) onStartServer()
              showServerDlg = true
            }
            .testTag("server_ready_button"),
          color = HopWebColors.ServerGreen,
          shape = RoundedCornerShape(16.dp)
        ) {
          Row(
            modifier = Modifier.padding(horizontal = 14.dp, vertical = 14.dp),
            verticalAlignment = Alignment.CenterVertically
          ) {
            Icon(Icons.Rounded.CheckCircle, contentDescription = null, tint = Color.White, modifier = Modifier.size(22.dp))
            Spacer(Modifier.width(10.dp))
            Text(
              text = if (serverRunning) "Local Server\nReady" else "Start Local\nServer",
              color = Color.White,
              fontWeight = FontWeight.SemiBold,
              fontSize = 13.5.sp,
              lineHeight = 16.sp
            )
          }
        }

        Surface(
          modifier = Modifier
            .weight(1f)
            .clip(RoundedCornerShape(16.dp))
            .clickable { showPublishDlg = true }
            .testTag("publish_website_button"),
          color = HopWebColors.PublishOrange,
          shape = RoundedCornerShape(16.dp)
        ) {
          Row(
            modifier = Modifier.padding(horizontal = 14.dp, vertical = 14.dp),
            verticalAlignment = Alignment.CenterVertically
          ) {
            Icon(Icons.Rounded.Publish, contentDescription = null, tint = Color.White, modifier = Modifier.size(22.dp))
            Spacer(Modifier.width(10.dp))
            Text(
              text = "Publish Your\nWebsite",
              color = Color.White,
              fontWeight = FontWeight.SemiBold,
              fontSize = 13.5.sp,
              lineHeight = 16.sp
            )
          }
        }
      }

      // Dismissible orange tip card (matching HopWeb video 00:35)
      if (showConvertTip) {
        Surface(
          modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 4.dp)
            .clip(RoundedCornerShape(14.dp))
            .clickable { onConvertApk() },
          color = if (isDark) HopWebColors.TipOrangeBgDark else HopWebColors.TipOrangeBgLight,
          shape = RoundedCornerShape(14.dp)
        ) {
          Row(
            modifier = Modifier.padding(start = 12.dp, end = 4.dp, top = 8.dp, bottom = 8.dp),
            verticalAlignment = Alignment.CenterVertically
          ) {
            Text(
              text = "Converting your project to an App is a better way for publicity. Do it now with only few easy steps by clicking [Publish Your Website].",
              color = if (isDark) Color(0xFFFFCF8B) else HopWebColors.TipOrangeText,
              fontSize = 11.5.sp,
              lineHeight = 15.sp,
              modifier = Modifier.weight(1f)
            )
            IconButton(onClick = { showConvertTip = false }, modifier = Modifier.size(34.dp)) {
              Icon(Icons.Rounded.Close, contentDescription = "Dismiss", tint = HopWebColors.TipOrangeText, modifier = Modifier.size(16.dp))
            }
          }
        }
      }

      // Dismissible blue info card (honest local server status)
      if (showDbTip) {
        Surface(
          modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 3.dp),
          color = if (isDark) HopWebColors.TipBlueBgDark else HopWebColors.TipBlueBgLight,
          shape = RoundedCornerShape(14.dp)
        ) {
          Row(
            modifier = Modifier.padding(start = 12.dp, end = 4.dp, top = 8.dp, bottom = 8.dp),
            verticalAlignment = Alignment.CenterVertically
          ) {
            Text(
              text = "Local HTTP preview runs on 127.0.0.1:$preferredPort. Note: Native PHP & MariaDB server binaries are not bundled in this build.",
              color = if (isDark) Color(0xFFAACFFF) else HopWebColors.TipBlueText,
              fontSize = 11.5.sp,
              lineHeight = 15.sp,
              modifier = Modifier.weight(1f)
            )
            IconButton(onClick = { showDbTip = false }, modifier = Modifier.size(34.dp)) {
              Icon(Icons.Rounded.Close, contentDescription = "Dismiss", tint = HopWebColors.TipBlueText, modifier = Modifier.size(16.dp))
            }
          }
        }
      }

      // "Website" explorer toolbar row (matching video 00:35)
      Row(
        modifier = Modifier
          .fillMaxWidth()
          .padding(start = 16.dp, end = 12.dp, top = 10.dp, bottom = 4.dp),
        verticalAlignment = Alignment.CenterVertically
      ) {
        Text(
          text = "Website",
          fontSize = 18.sp,
          fontWeight = FontWeight.Medium,
          color = MaterialTheme.colorScheme.onSurface,
          modifier = Modifier.weight(1f)
        )
        IconButton(onClick = {
          searchOpen = !searchOpen
          if (!searchOpen) searchText = ""
        }) {
          Icon(Icons.Rounded.Search, contentDescription = "Search")
        }
        IconButton(onClick = { showGitDialog = true }) {
          Icon(Icons.Rounded.Source, contentDescription = "Git Control")
        }
        Box {
          IconButton(onClick = { showNewMenu = true }, modifier = Modifier.testTag("workspace_new_button")) {
            Icon(Icons.Rounded.Add, contentDescription = "New File")
          }
          DropdownMenu(expanded = showNewMenu, onDismissRequest = { showNewMenu = false }) {
            listOf(
              "HTML File" to ("file" to "index2.html"),
              "CSS File" to ("file" to "style.css"),
              "JS File" to ("file" to "script.js"),
              "JSON File" to ("file" to "data.json"),
              "XML File" to ("file" to "config.xml"),
              "PHP File" to ("file" to "api.php"),
              "PHP Webpage" to ("file" to "page.php"),
              "Empty File" to ("file" to "newfile.txt"),
              "Folder" to ("folder" to "new_folder")
            ).forEach { (label, pair) ->
              DropdownMenuItem(
                text = { Text(label) },
                leadingIcon = {
                  val (ic, tint) = if (pair.first == "folder") fileIconInfo("", true) else fileIconInfo(pair.second, false)
                  Icon(ic, null, tint = tint)
                },
                onClick = {
                  showNewMenu = false
                  newEntryType = pair
                }
              )
            }
          }
        }
        Button(
          onClick = { showImportDlg = true },
          shape = RoundedCornerShape(20.dp),
          contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp),
          colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary),
          modifier = Modifier.height(36.dp).testTag("import_file_button")
        ) {
          Icon(Icons.Rounded.Upload, contentDescription = null, modifier = Modifier.size(16.dp))
          Spacer(Modifier.width(5.dp))
          Text("Import", fontSize = 13.sp, fontWeight = FontWeight.Medium)
        }
      }

      if (searchOpen) {
        OutlinedTextField(
          value = searchText,
          onValueChange = { searchText = it },
          placeholder = { Text("Search files...") },
          trailingIcon = {
            IconButton(onClick = { searchText = ""; searchOpen = false }) {
              Icon(Icons.Rounded.Close, contentDescription = "Close Search")
            }
          },
          singleLine = true,
          shape = RoundedCornerShape(16.dp),
          modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 4.dp)
        )
      }

      // Folder breadcrumbs
      if (currentFolder.isNotEmpty() && searchText.isBlank()) {
        val segments = remember(currentFolder) { currentFolder.split('/') }
        LazyRow(
          contentPadding = PaddingValues(horizontal = 16.dp, vertical = 4.dp),
          horizontalArrangement = Arrangement.spacedBy(4.dp),
          verticalAlignment = Alignment.CenterVertically
        ) {
          item {
            Text(
              text = "/",
              color = MaterialTheme.colorScheme.primary,
              fontWeight = FontWeight.Bold,
              modifier = Modifier
                .clip(RoundedCornerShape(6.dp))
                .clickable { onChangeFolder("") }
                .padding(horizontal = 6.dp, vertical = 2.dp)
            )
          }
          items(segments.indices.toList()) { i ->
            val path = segments.take(i + 1).joinToString("/")
            Row(verticalAlignment = Alignment.CenterVertically) {
              Text(
                text = segments[i],
                color = if (i == segments.lastIndex) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.primary,
                fontWeight = if (i == segments.lastIndex) FontWeight.Bold else FontWeight.Medium,
                modifier = Modifier
                  .clip(RoundedCornerShape(6.dp))
                  .clickable { onChangeFolder(path) }
                  .padding(horizontal = 6.dp, vertical = 2.dp)
              )
              if (i != segments.lastIndex) {
                Text("/", color = MaterialTheme.colorScheme.onSurfaceVariant)
              }
            }
          }
        }
      }

      HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f), thickness = 0.7.dp)

      if (visibleEntries.isEmpty()) {
        Box(modifier = Modifier.weight(1f).fillMaxWidth(), contentAlignment = Alignment.Center) {
          Text("No Files", color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
      } else {
        LazyColumn(
          contentPadding = PaddingValues(bottom = 90.dp, top = 4.dp),
          modifier = Modifier.weight(1f).fillMaxWidth()
        ) {
          items(visibleEntries, key = { it.path }) { entry ->
            var itemMenuOpen by remember { mutableStateOf(false) }
            val (icon, tint) = fileIconInfo(entry.name, entry.isDirectory)

            Box {
              Row(
                modifier = Modifier
                  .fillMaxWidth()
                  .combinedClickable(
                    onClick = {
                      when {
                        entry.isDirectory -> onChangeFolder(entry.path)
                        isImageFile(entry.name) -> onOpenImage(entry)
                        else -> onOpenFile(entry)
                      }
                    },
                    onLongClick = { itemMenuOpen = true }
                  )
                  .padding(start = 16.dp, end = 4.dp, top = 11.dp, bottom = 11.dp),
                verticalAlignment = Alignment.CenterVertically
              ) {
                Icon(icon, contentDescription = entry.name, tint = tint, modifier = Modifier.size(30.dp))
                Spacer(Modifier.width(14.dp))
                Column(modifier = Modifier.weight(1f)) {
                  Text(
                    text = entry.name,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Normal,
                    color = MaterialTheme.colorScheme.onSurface,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                  )
                  Spacer(Modifier.height(2.dp))
                  Text(
                    text = if (entry.isDirectory) "Folder" else "${formatTimestamp(entry.lastModified)}  •  ${formatFileSize(entry.size)}",
                    fontSize = 12.sp,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                  )
                }
                IconButton(onClick = { itemMenuOpen = true }) {
                  Icon(Icons.Rounded.MoreVert, contentDescription = "Options", tint = MaterialTheme.colorScheme.onSurfaceVariant)
                }
              }

              // Exact HopWeb file menu (video 01:35)
              DropdownMenu(expanded = itemMenuOpen, onDismissRequest = { itemMenuOpen = false }) {
                if (!entry.isDirectory) {
                  DropdownMenuItem(
                    text = { Text("Open with Other Apps") },
                    leadingIcon = { Icon(Icons.Rounded.OpenInNew, null) },
                    onClick = { itemMenuOpen = false; onOpenExternal(entry) }
                  )
                }
                DropdownMenuItem(
                  text = { Text("Rename") },
                  leadingIcon = { Icon(Icons.Rounded.Edit, null) },
                  onClick = { itemMenuOpen = false; renameTarget = entry }
                )
                DropdownMenuItem(
                  text = { Text("Delete", color = HopWebColors.DangerRed) },
                  leadingIcon = { Icon(Icons.Rounded.Delete, null, tint = HopWebColors.DangerRed) },
                  onClick = { itemMenuOpen = false; deleteTarget = entry }
                )
                DropdownMenuItem(
                  text = { Text("Copy Path") },
                  leadingIcon = { Icon(Icons.Rounded.ContentCopy, null) },
                  onClick = { itemMenuOpen = false; copyPathTarget = entry }
                )
                DropdownMenuItem(
                  text = { Text("Move") },
                  leadingIcon = { Icon(Icons.Rounded.DriveFileMove, null) },
                  onClick = { itemMenuOpen = false; onSetClipboard("move", entry.path) }
                )
                DropdownMenuItem(
                  text = { Text("Copy") },
                  leadingIcon = { Icon(Icons.Rounded.ContentCopy, null) },
                  onClick = { itemMenuOpen = false; onSetClipboard("copy", entry.path) }
                )
                DropdownMenuItem(
                  text = { Text("Duplicate") },
                  leadingIcon = { Icon(Icons.Rounded.ContentCopy, null) },
                  onClick = { itemMenuOpen = false; onDuplicateItem(entry.path) }
                )
              }
            }
          }
        }
      }
    }

    // Paste bar when Copy/Move active
    if (clipboard != null) {
      Surface(
        modifier = Modifier
          .align(Alignment.BottomCenter)
          .fillMaxWidth()
          .padding(horizontal = 16.dp, vertical = 72.dp),
        color = MaterialTheme.colorScheme.primaryContainer,
        shape = RoundedCornerShape(16.dp),
        shadowElevation = 4.dp
      ) {
        Row(
          modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp),
          verticalAlignment = Alignment.CenterVertically
        ) {
          Text(
            text = "${if (clipboard.mode == "move") "Move" else "Copy"}: ${clipboard.path.substringAfterLast('/')}",
            style = MaterialTheme.typography.bodySmall,
            fontWeight = FontWeight.Medium,
            modifier = Modifier.weight(1f),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
          )
          TextButton(onClick = onClearClipboard) { Text("CANCEL") }
          TextButton(onClick = { onPasteClipboard(currentFolder) }) { Text("PASTE", fontWeight = FontWeight.Bold) }
        }
      }
    }

    // Exact HopWeb centered floating "Done." pill button at bottom (video 00:35)
    Surface(
      modifier = Modifier
        .align(Alignment.BottomCenter)
        .padding(bottom = 18.dp)
        .clip(RoundedCornerShape(26.dp))
        .clickable(onClick = onDoneClick),
      shape = RoundedCornerShape(26.dp),
      color = MaterialTheme.colorScheme.surface,
      shadowElevation = 6.dp
    ) {
      Row(
        modifier = Modifier.padding(horizontal = 22.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically
      ) {
        StudioBrandEmblem(size = 22.dp)
        Spacer(Modifier.width(8.dp))
        Text(
          text = if (hasOpenEditorTabs) "Editor" else "Done.",
          fontWeight = FontWeight.SemiBold,
          fontSize = 14.sp,
          color = MaterialTheme.colorScheme.onSurface
        )
      }
    }
  }

  // Dialogs
  if (showServerDlg) {
    ServerReadyDialog(
      serverUrl = serverUrl,
      port = preferredPort,
      isRunning = serverRunning,
      onDismiss = { showServerDlg = false },
      onStart = onStartServer,
      onStop = onStopServer,
      onCopyUrl = { onCopyText("Server URL", serverUrl.ifBlank { "http://127.0.0.1:$preferredPort/" }) },
      onVisit = onVisitServer
    )
  }

  if (showPublishDlg) {
    HowToPublishDialog(
      onDismiss = { showPublishDlg = false },
      onPackZip = onPackZip,
      onShareZip = onShareZip,
      onConvertApk = onConvertApk,
      onUploadIdeaSky = onUploadIdeaSkyInfo
    )
  }

  if (showImportDlg) {
    ImportFileTypeDialog(
      onDismiss = { showImportDlg = false },
      onPickMedia = { onPickMediaImport(currentFolder) },
      onPickOther = { onPickOtherImport(currentFolder) }
    )
  }

  newEntryType?.let { (kind, defaultName) ->
    TextInputDialog(
      title = if (kind == "folder") "New Folder" else "New File",
      label = if (kind == "folder") "Folder Name" else "Filename",
      initialValue = defaultName,
      confirmText = "CREATE",
      onDismiss = { newEntryType = null },
      onConfirm = { name ->
        newEntryType = null
        if (name.isNotBlank()) {
          if (kind == "folder") onCreateFolder(currentFolder, name)
          else onCreateFile(currentFolder, name, starterCodeFor(name))
        }
      }
    )
  }

  renameTarget?.let { entry ->
    TextInputDialog(
      title = "Rename",
      label = "New Name",
      initialValue = entry.name,
      confirmText = "RENAME",
      onDismiss = { renameTarget = null },
      onConfirm = { newName ->
        renameTarget = null
        if (newName.isNotBlank()) onRenameItem(entry.path, newName)
      }
    )
  }

  deleteTarget?.let { entry ->
    ConfirmActionDialog(
      title = "Do you want to delete?",
      message = "Permanently delete \"${entry.name}\"?",
      confirmText = "DELETE",
      danger = true,
      onDismiss = { deleteTarget = null },
      onConfirm = { onDeleteItem(entry.path) }
    )
  }

  copyPathTarget?.let { entry ->
    AlertDialog(
      onDismissRequest = { copyPathTarget = null },
      shape = RoundedCornerShape(20.dp),
      title = { Text("Copy Path", fontWeight = FontWeight.Bold) },
      text = {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
          TextButton(onClick = { onCopyText("Path", entry.path); copyPathTarget = null }) {
            Text("Copy Relative to Site Root (${entry.path})")
          }
          TextButton(onClick = { onCopyText("Path", "/${entry.path}"); copyPathTarget = null }) {
            Text("Copy Absolute Site Path (/${entry.path})")
          }
          TextButton(onClick = { onCopyText("Filename", entry.name); copyPathTarget = null }) {
            Text("Copy Filename (${entry.name})")
          }
        }
      },
      confirmButton = { TextButton(onClick = { copyPathTarget = null }) { Text("CLOSE") } }
    )
  }

  if (showGitDialog) {
    ConfirmActionDialog(
      title = "Git Control",
      message = if (files.any { it.name == ".git" }) {
        "This project already has a local .git repository structure. Full remote push/pull via JGit is not included in this build."
      } else {
        "This project is not a Git repository yet. Do you want to initialize a local .git structure?"
      },
      confirmText = if (files.any { it.name == ".git" }) "OK" else "INITIALIZE",
      onDismiss = { showGitDialog = false },
      onConfirm = { if (files.none { it.name == ".git" }) onInitGit() }
    )
  }
}

private fun starterCodeFor(fileName: String): String {
  return when (fileName.substringAfterLast('.', "").lowercase()) {
    "html", "htm" -> "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"UTF-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n  <title>Page</title>\n</head>\n<body>\n  \n</body>\n</html>\n"
    "css" -> "/* Stylesheet */\nbody {\n  margin: 0;\n  font-family: sans-serif;\n}\n"
    "js" -> "// JavaScript\n"
    "php" -> "<?php\n  echo \"Hello World!\";\n?>\n"
    "json" -> "{\n  \n}\n"
    "xml" -> "<?xml version=\"1.0\" encoding=\"utf-8\"?>\n<root>\n</root>\n"
    else -> ""
  }
}
