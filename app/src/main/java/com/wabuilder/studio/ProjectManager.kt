package com.wabuilder.studio

import android.net.Uri
import org.json.JSONArray
import org.json.JSONObject

class ProjectManager(private val storage: StorageManager) {

  fun listTemplatesJson(): JSONArray {
    val array = JSONArray()
    TemplateGenerator.templates.forEach { spec ->
      array.put(
        JSONObject().apply {
          put("id", spec.id)
          put("label", spec.label)
          put("description", spec.shortDescription)
          put("offlineReady", spec.offlineReady)
          put("requiresDepsNote", spec.requiresDepsNote ?: "")
        }
      )
    }
    return array
  }

  fun validateProjectName(name: String, excludeName: String? = null): JSONObject {
    val trimmed = name.trim()
    if (trimmed.isEmpty()) {
      return JSONObject()
        .put("valid", false)
        .put("error", "Please enter a project name.")
    }
    if (trimmed.length > 64) {
      return JSONObject()
        .put("valid", false)
        .put("error", "Project name must be 64 characters or fewer.")
    }
    if (!StorageManager.isValidEntryName(trimmed)) {
      return JSONObject()
        .put("valid", false)
        .put("error", "Name cannot contain / \\ : * ? \" < > | or end with a dot.")
    }
    val treeUri = storage.getTreeUri()
    if (treeUri != null && storage.hasValidAccess()) {
      val rootDocId = storage.resolveRootDocId(treeUri)
      if (rootDocId != null) {
        val collision = storage.listChildren(treeUri, rootDocId).any { entry ->
          entry.isDirectory &&
            entry.name.equals(trimmed, ignoreCase = true) &&
            (excludeName == null || !entry.name.equals(excludeName, ignoreCase = true))
        }
        if (collision) {
          return JSONObject()
            .put("valid", false)
            .put("error", "A project named '$trimmed' already exists.")
        }
      }
    }
    return JSONObject().put("valid", true).put("sanitized", trimmed)
  }

  fun listProjectsJson(): JSONObject {
    val treeUri = storage.getTreeUri()
      ?: return JSONObject()
        .put("ok", true)
        .put("projects", JSONArray())
        .put("storageReady", false)

    if (!storage.hasValidAccess()) {
      return JSONObject()
        .put("ok", false)
        .put("error", "Storage directory access is unavailable. Please select your '${StorageManager.ROOT_FOLDER_NAME}' folder.")
        .put("projects", JSONArray())
        .put("storageReady", false)
    }

    val rootDocId = storage.resolveRootDocId(treeUri)
      ?: return JSONObject()
        .put("ok", false)
        .put("error", "Could not access '${StorageManager.ROOT_FOLDER_NAME}'.")
        .put("projects", JSONArray())
        .put("storageReady", false)

    val entries = storage.listChildren(treeUri, rootDocId)
      .filter { it.isDirectory && !it.name.startsWith(".") && it.name != ExportBackupManager.BACKUPS_FOLDER_NAME }

    val projects = JSONArray()
    for (dir in entries) {
      projects.put(readProjectSummary(treeUri, dir))
    }

    return JSONObject()
      .put("ok", true)
      .put("storageReady", true)
      .put("projects", projects)
  }

  private fun readProjectSummary(treeUri: Uri, dir: DocEntry): JSONObject {
    val children = storage.listChildren(treeUri, dir.docId)
    val metaEntry = children.firstOrNull { !it.isDirectory && it.name == "project.json" }
    val meta = metaEntry?.let {
      runCatching {
        val raw = storage.readTextFile(treeUri, it.docId, 64 * 1024)
        if (raw.isNullOrBlank()) null else JSONObject(raw)
      }.getOrNull()
    }

    val hasIndexHtml = children.any { !it.isDirectory && it.name.equals("index.html", ignoreCase = true) }
    val updatedAt = maxOf(
      dir.lastModified,
      meta?.optLong("updatedAt", 0L) ?: 0L,
      children.maxOfOrNull { it.lastModified } ?: 0L
    ).let { if (it > 0L) it else System.currentTimeMillis() }

    val createdAt = meta?.optLong("createdAt", updatedAt) ?: updatedAt
    val templateId = meta?.optString("template", if (hasIndexHtml) "imported" else "custom")
      ?: if (hasIndexHtml) "imported" else "custom"
    val templateLabel = meta?.optString("templateLabel", friendlyTemplateLabel(templateId))
      ?: friendlyTemplateLabel(templateId)

    return JSONObject().apply {
      put("name", dir.name)
      put("description", meta?.optString("description", "") ?: "")
      put("icon", meta?.optString("icon", defaultIconForTemplate(templateId)) ?: defaultIconForTemplate(templateId))
      put("template", templateId)
      put("templateLabel", templateLabel)
      put("offlineReady", meta?.optBoolean("offlineReady", hasIndexHtml) ?: hasIndexHtml)
      put("entryFile", meta?.optString("entryFile", if (hasIndexHtml) "index.html" else "") ?: "")
      put("itemCount", children.count { !it.name.startsWith(".") })
      put("hasMetadata", meta != null)
      put("createdAt", createdAt)
      put("updatedAt", updatedAt)
      put("folderPath", "${StorageManager.ROOT_FOLDER_NAME}/${dir.name}")
    }
  }

  fun createProject(
    rawName: String,
    iconId: String,
    templateId: String,
    description: String
  ): JSONObject {
    val validation = validateProjectName(rawName)
    if (!validation.optBoolean("valid", false)) {
      return JSONObject()
        .put("ok", false)
        .put("error", validation.optString("error", "Invalid project name."))
    }

    val treeUri = storage.getTreeUri()
      ?: return JSONObject()
        .put("ok", false)
        .put("error", "Please select your '${StorageManager.ROOT_FOLDER_NAME}' storage directory first.")
        .put("needsStorage", true)

    if (!storage.hasValidAccess()) {
      return JSONObject()
        .put("ok", false)
        .put("error", "Storage access is unavailable. Please re-select your project folder.")
        .put("needsStorage", true)
    }

    val rootDocId = storage.resolveRootDocId(treeUri)
      ?: return JSONObject().put("ok", false).put("error", "Failed to access root project folder.")

    val name = validation.getString("sanitized")
    val projectDocId = storage.ensureDirectory(treeUri, rootDocId, name)
      ?: return JSONObject().put("ok", false).put("error", "Could not create project directory in storage.")

    val now = System.currentTimeMillis()
    val populated = TemplateGenerator.populateProject(
      storage = storage,
      treeUri = treeUri,
      projectDocId = projectDocId,
      projectName = name,
      templateId = templateId,
      iconId = iconId.ifBlank { defaultIconForTemplate(templateId) },
      description = description.trim(),
      createdAt = now
    )

    if (!populated) {
      storage.deleteEntry(treeUri, projectDocId)
      return JSONObject()
        .put("ok", false)
        .put("error", "Failed while generating starter files. No partial project was kept.")
    }

    val createdEntry = storage.findChild(treeUri, rootDocId, name)
      ?: return JSONObject().put("ok", false).put("error", "Project created but could not be verified.")

    return JSONObject()
      .put("ok", true)
      .put("project", readProjectSummary(treeUri, createdEntry))
  }

  fun getProjectDetails(projectName: String): JSONObject {
    if (!StorageManager.isValidEntryName(projectName)) {
      return JSONObject().put("ok", false).put("error", "Invalid project name.")
    }
    val treeUri = storage.getTreeUri() ?: return JSONObject().put("ok", false).put("error", "Storage not configured.")
    val rootDocId = storage.resolveRootDocId(treeUri) ?: return JSONObject().put("ok", false).put("error", "Storage unavailable.")
    val dir = storage.findChild(treeUri, rootDocId, projectName)
      ?: return JSONObject().put("ok", false).put("error", "Project '$projectName' was not found on disk.")

    if (!dir.isDirectory) {
      return JSONObject().put("ok", false).put("error", "Project path is not a directory.")
    }

    val files = JSONArray()
    val summary = readProjectSummary(treeUri, dir)
    collectTree(treeUri, dir.docId, "", 0, files)

    return JSONObject()
      .put("ok", true)
      .put("project", summary)
      .put("files", files)
  }

  private fun collectTree(
    treeUri: Uri,
    parentDocId: String,
    prefix: String,
    depth: Int,
    out: JSONArray
  ) {
    if (depth > 4 || out.length() >= 400) return
    val sorted = storage.listChildren(treeUri, parentDocId).sortedWith(
      compareBy<DocEntry> { !it.isDirectory }.thenBy { it.name.lowercase() }
    )
    for (entry in sorted) {
      if (out.length() >= 400) break
      val relPath = if (prefix.isEmpty()) entry.name else "$prefix/${entry.name}"
      out.put(
        JSONObject().apply {
          put("name", entry.name)
          put("path", relPath)
          put("isDirectory", entry.isDirectory)
          put("size", entry.size)
          put("depth", depth)
          put("lastModified", entry.lastModified)
          put("extension", entry.name.substringAfterLast('.', "").lowercase())
        }
      )
      if (entry.isDirectory) {
        collectTree(treeUri, entry.docId, relPath, depth + 1, out)
      }
    }
  }

  fun readProjectFilePreview(projectName: String, relativePath: String): JSONObject {
    if (!StorageManager.isValidEntryName(projectName)) {
      return JSONObject().put("ok", false).put("error", "Invalid project name.")
    }
    val segments = relativePath.split("/").filter { it.isNotBlank() }
    if (segments.isEmpty() || segments.any { !StorageManager.isValidEntryName(it) }) {
      return JSONObject().put("ok", false).put("error", "Invalid file path.")
    }
    val treeUri = storage.getTreeUri() ?: return JSONObject().put("ok", false).put("error", "Storage not configured.")
    val rootDocId = storage.resolveRootDocId(treeUri) ?: return JSONObject().put("ok", false).put("error", "Storage unavailable.")
    val dir = storage.findChild(treeUri, rootDocId, projectName)
      ?: return JSONObject().put("ok", false).put("error", "Project not found.")

    var currentId = dir.docId
    var target: DocEntry? = null
    for ((idx, segment) in segments.withIndex()) {
      val found = storage.findChild(treeUri, currentId, segment) ?: return JSONObject().put("ok", false).put("error", "File not found.")
      if (idx == segments.lastIndex) {
        target = found
      } else {
        if (!found.isDirectory) return JSONObject().put("ok", false).put("error", "Invalid directory path.")
        currentId = found.docId
      }
    }
    val fileEntry = target ?: return JSONObject().put("ok", false).put("error", "File not found.")
    if (fileEntry.isDirectory) return JSONObject().put("ok", false).put("error", "Selected entry is a folder.")

    val ext = fileEntry.name.substringAfterLast('.', "").lowercase()
    val isText = ext in TEXT_EXTENSIONS || fileEntry.mimeType.startsWith("text/") || fileEntry.mimeType.contains("json") || fileEntry.mimeType.contains("javascript")
    if (!isText) {
      return JSONObject()
        .put("ok", true)
        .put("binary", true)
        .put("name", fileEntry.name)
        .put("size", fileEntry.size)
        .put("content", "")
    }
    val content = storage.readTextFile(treeUri, fileEntry.docId, 64 * 1024) ?: ""
    return JSONObject()
      .put("ok", true)
      .put("binary", false)
      .put("name", fileEntry.name)
      .put("path", relativePath)
      .put("size", fileEntry.size)
      .put("truncated", fileEntry.size > 64 * 1024)
      .put("content", content)
  }

  fun renameProject(oldName: String, rawNewName: String): JSONObject {
    if (!StorageManager.isValidEntryName(oldName)) {
      return JSONObject().put("ok", false).put("error", "Invalid source project name.")
    }
    val validation = validateProjectName(rawNewName, excludeName = oldName)
    if (!validation.optBoolean("valid", false)) {
      return JSONObject().put("ok", false).put("error", validation.optString("error", "Invalid new name."))
    }
    val newName = validation.getString("sanitized")
    val treeUri = storage.getTreeUri() ?: return JSONObject().put("ok", false).put("error", "Storage not configured.")
    val rootDocId = storage.resolveRootDocId(treeUri) ?: return JSONObject().put("ok", false).put("error", "Storage unavailable.")
    val dir = storage.findChild(treeUri, rootDocId, oldName)
      ?: return JSONObject().put("ok", false).put("error", "Project '$oldName' not found.")

    val newDocId = storage.renameEntry(treeUri, dir.docId, newName)
      ?: return JSONObject().put("ok", false).put("error", "Failed to rename folder in storage.")

    updateMetadataAfterChange(treeUri, newDocId, newName)
    val refreshed = storage.findChild(treeUri, rootDocId, newName)
    return JSONObject()
      .put("ok", true)
      .put("project", refreshed?.let { readProjectSummary(treeUri, it) } ?: JSONObject().put("name", newName))
  }

  fun duplicateProject(sourceName: String, requestedName: String? = null): JSONObject {
    if (!StorageManager.isValidEntryName(sourceName)) {
      return JSONObject().put("ok", false).put("error", "Invalid source project name.")
    }
    val treeUri = storage.getTreeUri() ?: return JSONObject().put("ok", false).put("error", "Storage not configured.")
    val rootDocId = storage.resolveRootDocId(treeUri) ?: return JSONObject().put("ok", false).put("error", "Storage unavailable.")
    val sourceDir = storage.findChild(treeUri, rootDocId, sourceName)
      ?: return JSONObject().put("ok", false).put("error", "Project '$sourceName' not found.")

    val existingNames = storage.listChildren(treeUri, rootDocId)
      .filter { it.isDirectory }
      .map { it.name.lowercase() }
      .toSet()

    val baseName = requestedName?.trim()?.takeIf { StorageManager.isValidEntryName(it) }
      ?: "$sourceName Copy"
    val targetName = generateUniqueName(baseName, existingNames)

    val destDocId = storage.ensureDirectory(treeUri, rootDocId, targetName)
      ?: return JSONObject().put("ok", false).put("error", "Could not create duplicate directory.")

    storage.copyFolderContents(treeUri, sourceDir.docId, treeUri, destDocId)
    updateMetadataAfterChange(treeUri, destDocId, targetName, resetCreatedAt = true)

    val created = storage.findChild(treeUri, rootDocId, targetName)
    return JSONObject()
      .put("ok", true)
      .put("project", created?.let { readProjectSummary(treeUri, it) } ?: JSONObject().put("name", targetName))
  }

  fun deleteProject(projectName: String): JSONObject {
    if (!StorageManager.isValidEntryName(projectName)) {
      return JSONObject().put("ok", false).put("error", "Invalid project name.")
    }
    val treeUri = storage.getTreeUri() ?: return JSONObject().put("ok", false).put("error", "Storage not configured.")
    val rootDocId = storage.resolveRootDocId(treeUri) ?: return JSONObject().put("ok", false).put("error", "Storage unavailable.")
    val dir = storage.findChild(treeUri, rootDocId, projectName)
      ?: return JSONObject().put("ok", false).put("error", "Project '$projectName' does not exist.")

    val deleted = storage.deleteEntry(treeUri, dir.docId)
    return if (deleted) {
      JSONObject().put("ok", true).put("deletedName", projectName)
    } else {
      JSONObject().put("ok", false).put("error", "Android refused to delete '$projectName'. Check folder permissions.")
    }
  }

  fun ensureUniqueProjectName(desired: String): String {
    val safe = StorageManager.sanitizeFolderName(desired, "Imported Website")
    val treeUri = storage.getTreeUri() ?: return safe
    val rootDocId = storage.resolveRootDocId(treeUri) ?: return safe
    val existing = storage.listChildren(treeUri, rootDocId)
      .filter { it.isDirectory }
      .map { it.name.lowercase() }
      .toSet()
    return generateUniqueName(safe, existing)
  }

  private fun generateUniqueName(base: String, existingLower: Set<String>): String {
    val trimmed = base.take(58).trim().trimEnd('.')
    if (trimmed.lowercase() !in existingLower) return trimmed
    var i = 2
    while (i < 999) {
      val candidate = "$trimmed $i"
      if (candidate.lowercase() !in existingLower) return candidate
      i++
    }
    return "$trimmed ${System.currentTimeMillis() % 10000}"
  }

  private fun updateMetadataAfterChange(
    treeUri: Uri,
    projectDocId: String,
    newName: String,
    resetCreatedAt: Boolean = false
  ) {
    val now = System.currentTimeMillis()
    val metaEntry = storage.findChild(treeUri, projectDocId, "project.json")
    val json = metaEntry?.let {
      runCatching {
        storage.readTextFile(treeUri, it.docId, 64 * 1024)?.let { raw -> JSONObject(raw) }
      }.getOrNull()
    } ?: JSONObject().apply {
      put("schemaVersion", 1)
      put("template", "imported")
      put("templateLabel", "Imported Project")
      put("icon", "folder")
      put("entryFile", "index.html")
      put("createdAt", now)
    }
    json.put("name", newName)
    json.put("updatedAt", now)
    if (resetCreatedAt) json.put("createdAt", now)
    storage.writeTextFile(treeUri, projectDocId, "project.json", json.toString(2), "application/json")
  }

  private fun friendlyTemplateLabel(templateId: String): String {
    return when (templateId) {
      "base" -> "Base Template"
      "php" -> "PHP Template"
      "blank" -> "Blank Website"
      "html_starter" -> "HTML Starter"
      "bootstrap" -> "Bootstrap"
      "material" -> "MDUI"
      "vue" -> "Vue3"
      "threejs" -> "Three.js"
      "imported" -> "Imported Website"
      else -> "Custom Website"
    }
  }

  private fun defaultIconForTemplate(templateId: String): String {
    return when (templateId) {
      "base" -> "globe"
      "php" -> "php"
      "blank" -> "code"
      "html_starter" -> "globe"
      "bootstrap" -> "layers"
      "material" -> "palette"
      "vue" -> "bolt"
      "threejs" -> "cube"
      "imported" -> "folder"
      else -> "globe"
    }
  }

  companion object {
    private val TEXT_EXTENSIONS = setOf(
      "html", "htm", "css", "scss", "js", "mjs", "cjs", "ts", "json",
      "md", "txt", "xml", "svg", "yml", "yaml", "csv", "env", "keep"
    )
  }
}
