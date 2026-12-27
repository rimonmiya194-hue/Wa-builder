package com.wabuilder.studio

import android.net.Uri
import android.provider.DocumentsContract
import org.json.JSONArray
import org.json.JSONObject
import java.nio.charset.Charset
import java.nio.charset.StandardCharsets

class FileOpsManager(private val storage: StorageManager) {

  fun readAppConfig(projectName: String): JSONObject {
    val (treeUri, projectDir) = resolveProject(projectName)
      ?: return JSONObject().put("ok", false).put("error", "Project storage is unavailable.")
    val entry = storage.findChild(treeUri, projectDir.docId, "app-config.json")
    val config = entry?.let {
      runCatching { storage.readTextFile(treeUri, it.docId, 64 * 1024)?.let(::JSONObject) }.getOrNull()
    } ?: JSONObject()
    return JSONObject().put("ok", true).put("config", config)
  }

  fun saveAppConfig(projectName: String, config: JSONObject): JSONObject {
    val (treeUri, projectDir) = resolveProject(projectName)
      ?: return JSONObject().put("ok", false).put("error", "Project storage is unavailable.")
    val docId = storage.writeTextFile(
      treeUri = treeUri,
      parentDocId = projectDir.docId,
      fileName = "app-config.json",
      content = config.toString(2),
      mimeType = "application/json"
    ) ?: return JSONObject().put("ok", false).put("error", "Could not save app-config.json.")
    touchProjectMetadata(treeUri, projectDir.docId)
    return JSONObject().put("ok", true).put("docId", docId).put("path", "app-config.json")
  }

  fun importStreamIntoProject(
    projectName: String,
    parentRelPath: String,
    fileName: String,
    mimeType: String,
    input: java.io.InputStream
  ): JSONObject {
    val (treeUri, projectDir) = resolveProject(projectName)
      ?: return JSONObject().put("ok", false).put("error", "Project storage is unavailable.")
    val safeName = StorageManager.sanitizeFolderName(fileName.trim(), "imported_file")
    val parentSegments = parseSafeSegments(parentRelPath)
      ?: return JSONObject().put("ok", false).put("error", "Invalid target folder.")
    val parentDocId = resolveParentId(treeUri, projectDir.docId, parentSegments)
      ?: return JSONObject().put("ok", false).put("error", "Target folder not found.")
    val written = storage.copyStreamToFile(
      treeUri = treeUri,
      parentDocId = parentDocId,
      fileName = safeName,
      input = input,
      mimeType = mimeType.ifBlank { StorageManager.guessMimeType(safeName) },
      maxBytes = 50L * 1024L * 1024L
    )
    if (written < 0L) {
      return JSONObject().put("ok", false).put("error", "Failed to import '$safeName'.")
    }
    touchProjectMetadata(treeUri, projectDir.docId)
    val relPath = if (parentSegments.isEmpty()) safeName else "${parentSegments.joinToString("/")}/$safeName"
    return JSONObject().put("ok", true).put("name", safeName).put("path", relPath).put("bytes", written)
  }

  fun readProjectFileBytes(projectName: String, relativePath: String): Pair<String, ByteArray>? {
    val (treeUri, projectDir) = resolveProject(projectName) ?: return null
    val segments = parseSafeSegments(relativePath) ?: return null
    if (segments.isEmpty()) return null
    val entry = resolveDoc(treeUri, projectDir.docId, segments) ?: return null
    if (entry.isDirectory) return null
    val docUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, entry.docId)
    val bytes = storage.readTextFileBytesSafe(docUri, 25 * 1024 * 1024) ?: return null
    return entry.name to bytes
  }

  private fun resolveProject(projectName: String): Pair<Uri, DocEntry>? {
    if (!StorageManager.isValidEntryName(projectName)) return null
    val treeUri = storage.getTreeUri() ?: return null
    if (!storage.hasValidAccess()) return null
    val rootDocId = storage.resolveRootDocId(treeUri) ?: return null
    val dir = storage.findChild(treeUri, rootDocId, projectName) ?: return null
    if (!dir.isDirectory) return null
    return treeUri to dir
  }

  private fun parseSafeSegments(relativePath: String): List<String>? {
    if (relativePath.isBlank()) return emptyList()
    if (relativePath.startsWith("/") || relativePath.contains("\\") || relativePath.contains('\u0000')) return null
    val parts = relativePath.split("/").filter { it.isNotBlank() }
    if (parts.any { !StorageManager.isValidEntryName(it) }) return null
    return parts
  }

  private fun resolveDoc(treeUri: Uri, projectDocId: String, segments: List<String>): DocEntry? {
    if (segments.isEmpty()) {
      return DocEntry(projectDocId, "", DocumentsContract.Document.MIME_TYPE_DIR, 0L, 0L)
    }
    var currentId = projectDocId
    var currentEntry: DocEntry? = null
    for (segment in segments) {
      val found = storage.findChild(treeUri, currentId, segment) ?: return null
      currentEntry = found
      currentId = found.docId
    }
    return currentEntry
  }

  private fun resolveParentId(treeUri: Uri, projectDocId: String, segments: List<String>): String? {
    if (segments.isEmpty()) return projectDocId
    var currentId = projectDocId
    for (segment in segments) {
      val found = storage.findChild(treeUri, currentId, segment) ?: return null
      if (!found.isDirectory) return null
      currentId = found.docId
    }
    return currentId
  }

  private fun resolveCharset(encoding: String): Charset {
    return when (encoding.uppercase()) {
      "ISO-8859-1" -> StandardCharsets.ISO_8859_1
      "US-ASCII" -> StandardCharsets.US_ASCII
      else -> StandardCharsets.UTF_8
    }
  }

  private fun touchProjectMetadata(treeUri: Uri, projectDocId: String) {
    val metaEntry = storage.findChild(treeUri, projectDocId, "project.json") ?: return
    val raw = storage.readTextFile(treeUri, metaEntry.docId, 64 * 1024) ?: return
    runCatching {
      val json = JSONObject(raw)
      json.put("updatedAt", System.currentTimeMillis())
      storage.writeTextFile(treeUri, projectDocId, "project.json", json.toString(2), "application/json")
    }
  }

  fun readFile(projectName: String, relativePath: String, encoding: String = "UTF-8"): JSONObject {
    val (treeUri, projectDir) = resolveProject(projectName)
      ?: return JSONObject().put("ok", false).put("error", "Project storage is unavailable.")
    val segments = parseSafeSegments(relativePath)
      ?: return JSONObject().put("ok", false).put("error", "Invalid file path.")
    if (segments.isEmpty()) {
      return JSONObject().put("ok", false).put("error", "Please select a file.")
    }
    val entry = resolveDoc(treeUri, projectDir.docId, segments)
      ?: return JSONObject().put("ok", false).put("error", "File not found: $relativePath")
    if (entry.isDirectory) {
      return JSONObject().put("ok", false).put("error", "Cannot open a folder in the editor.")
    }

    val ext = entry.name.substringAfterLast('.', "").lowercase()
    val isEditable = ext in EDITABLE_EXTENSIONS ||
      entry.mimeType.startsWith("text/") ||
      entry.mimeType.contains("json") ||
      entry.mimeType.contains("javascript") ||
      entry.mimeType.contains("xml")

    if (!isEditable) {
      return JSONObject()
        .put("ok", true)
        .put("binary", true)
        .put("name", entry.name)
        .put("path", relativePath)
        .put("size", entry.size)
        .put("extension", ext)
        .put("lastModified", entry.lastModified)
    }

    val charset = resolveCharset(encoding)
    val bytesLimit = MAX_EDITOR_FILE_BYTES
    val docUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, entry.docId)
    val readRes = runCatching {
      val bytes = storage.readTextFileBytesSafe(docUri, bytesLimit)
        ?: throw IllegalStateException("Could not read file contents.")
      val truncated = entry.size > bytesLimit
      val decoded = String(bytes, charset)
      decoded to truncated
    }

    return readRes.fold(
      onSuccess = { (text, truncated) ->
        JSONObject()
          .put("ok", true)
          .put("binary", false)
          .put("name", entry.name)
          .put("path", relativePath)
          .put("extension", ext)
          .put("size", entry.size)
          .put("lastModified", entry.lastModified)
          .put("encoding", charset.name())
          .put("truncated", truncated)
          .put("content", text)
      },
      onFailure = { err ->
        JSONObject().put("ok", false).put("error", err.message ?: "Failed to read $docUri")
      }
    )
  }

  fun saveFile(
    projectName: String,
    relativePath: String,
    content: String,
    encoding: String = "UTF-8"
  ): JSONObject {
    val (treeUri, projectDir) = resolveProject(projectName)
      ?: return JSONObject().put("ok", false).put("error", "Project storage is unavailable.")
    val segments = parseSafeSegments(relativePath)
      ?: return JSONObject().put("ok", false).put("error", "Invalid file path.")
    if (segments.isEmpty()) {
      return JSONObject().put("ok", false).put("error", "Invalid file target.")
    }
    val parentDocId = resolveParentId(treeUri, projectDir.docId, segments.dropLast(1))
      ?: return JSONObject().put("ok", false).put("error", "Parent folder no longer exists.")
    val fileName = segments.last()
    val charset = resolveCharset(encoding)
    val bytes = content.toByteArray(charset)
    val savedId = storage.writeBytesFile(
      treeUri = treeUri,
      parentDocId = parentDocId,
      fileName = fileName,
      bytes = bytes,
      mimeType = StorageManager.guessMimeType(fileName)
    ) ?: return JSONObject().put("ok", false).put("error", "Could not save '$fileName' to storage.")

    touchProjectMetadata(treeUri, projectDir.docId)
    return JSONObject()
      .put("ok", true)
      .put("path", relativePath)
      .put("size", bytes.size)
      .put("savedAt", System.currentTimeMillis())
      .put("docId", savedId)
  }

  fun createFile(
    projectName: String,
    parentRelPath: String,
    fileName: String,
    initialContent: String = "",
    overwrite: Boolean = false
  ): JSONObject {
    val (treeUri, projectDir) = resolveProject(projectName)
      ?: return JSONObject().put("ok", false).put("error", "Project storage is unavailable.")
    val trimmed = fileName.trim()
    if (!StorageManager.isValidEntryName(trimmed)) {
      return JSONObject().put("ok", false).put("error", "Invalid file name. Avoid / \\ : * ? \" < > | or trailing dots.")
    }
    val parentSegments = parseSafeSegments(parentRelPath)
      ?: return JSONObject().put("ok", false).put("error", "Invalid folder path.")
    val parentDocId = resolveParentId(treeUri, projectDir.docId, parentSegments)
      ?: return JSONObject().put("ok", false).put("error", "Target folder not found.")

    val existing = storage.findChild(treeUri, parentDocId, trimmed)
    if (existing != null && !overwrite) {
      return JSONObject()
        .put("ok", false)
        .put("exists", true)
        .put("error", "'$trimmed' already exists in this folder.")
    }

    val writtenId = storage.writeTextFile(
      treeUri = treeUri,
      parentDocId = parentDocId,
      fileName = trimmed,
      content = initialContent,
      mimeType = StorageManager.guessMimeType(trimmed)
    ) ?: return JSONObject().put("ok", false).put("error", "Failed to create file '$trimmed'.")

    touchProjectMetadata(treeUri, projectDir.docId)
    val relPath = if (parentSegments.isEmpty()) trimmed else "${parentSegments.joinToString("/")}/$trimmed"
    return JSONObject()
      .put("ok", true)
      .put("path", relPath)
      .put("name", trimmed)
      .put("docId", writtenId)
  }

  fun createFolder(projectName: String, parentRelPath: String, folderName: String): JSONObject {
    val (treeUri, projectDir) = resolveProject(projectName)
      ?: return JSONObject().put("ok", false).put("error", "Project storage is unavailable.")
    val trimmed = folderName.trim()
    if (!StorageManager.isValidEntryName(trimmed)) {
      return JSONObject().put("ok", false).put("error", "Invalid folder name.")
    }
    val parentSegments = parseSafeSegments(parentRelPath)
      ?: return JSONObject().put("ok", false).put("error", "Invalid folder path.")
    val parentDocId = resolveParentId(treeUri, projectDir.docId, parentSegments)
      ?: return JSONObject().put("ok", false).put("error", "Parent folder not found.")

    if (storage.findChild(treeUri, parentDocId, trimmed) != null) {
      return JSONObject().put("ok", false).put("error", "A file or folder named '$trimmed' already exists.")
    }

    storage.ensureDirectory(treeUri, parentDocId, trimmed)
      ?: return JSONObject().put("ok", false).put("error", "Could not create folder '$trimmed'.")

    touchProjectMetadata(treeUri, projectDir.docId)
    val relPath = if (parentSegments.isEmpty()) trimmed else "${parentSegments.joinToString("/")}/$trimmed"
    return JSONObject().put("ok", true).put("path", relPath).put("name", trimmed)
  }

  fun renameItem(projectName: String, relativePath: String, newName: String): JSONObject {
    val (treeUri, projectDir) = resolveProject(projectName)
      ?: return JSONObject().put("ok", false).put("error", "Project storage is unavailable.")
    val segments = parseSafeSegments(relativePath)
      ?: return JSONObject().put("ok", false).put("error", "Invalid path.")
    if (segments.isEmpty()) {
      return JSONObject().put("ok", false).put("error", "Use project settings to rename the project root.")
    }
    val trimmedNew = newName.trim()
    if (!StorageManager.isValidEntryName(trimmedNew)) {
      return JSONObject().put("ok", false).put("error", "Invalid name.")
    }
    val parentSegments = segments.dropLast(1)
    val parentDocId = resolveParentId(treeUri, projectDir.docId, parentSegments)
      ?: return JSONObject().put("ok", false).put("error", "Parent folder not found.")
    val oldName = segments.last()
    val entry = storage.findChild(treeUri, parentDocId, oldName)
      ?: return JSONObject().put("ok", false).put("error", "Item not found.")

    val collision = storage.listChildren(treeUri, parentDocId).any {
      it.name.equals(trimmedNew, ignoreCase = true) && !it.name.equals(oldName, ignoreCase = true)
    }
    if (collision) {
      return JSONObject().put("ok", false).put("error", "'$trimmedNew' already exists here.")
    }

    storage.renameEntry(treeUri, entry.docId, trimmedNew)
      ?: return JSONObject().put("ok", false).put("error", "Failed to rename '$oldName'.")

    touchProjectMetadata(treeUri, projectDir.docId)
    val newPath = if (parentSegments.isEmpty()) trimmedNew else "${parentSegments.joinToString("/")}/$trimmedNew"
    return JSONObject().put("ok", true).put("oldPath", relativePath).put("newPath", newPath).put("name", trimmedNew)
  }

  fun duplicateItem(projectName: String, relativePath: String): JSONObject {
    val (treeUri, projectDir) = resolveProject(projectName)
      ?: return JSONObject().put("ok", false).put("error", "Project storage is unavailable.")
    val segments = parseSafeSegments(relativePath)
      ?: return JSONObject().put("ok", false).put("error", "Invalid path.")
    if (segments.isEmpty()) {
      return JSONObject().put("ok", false).put("error", "Cannot duplicate project root here.")
    }
    val parentSegments = segments.dropLast(1)
    val parentDocId = resolveParentId(treeUri, projectDir.docId, parentSegments)
      ?: return JSONObject().put("ok", false).put("error", "Parent folder not found.")
    val source = storage.findChild(treeUri, parentDocId, segments.last())
      ?: return JSONObject().put("ok", false).put("error", "Item not found.")

    val existingLower = storage.listChildren(treeUri, parentDocId).map { it.name.lowercase() }.toSet()
    val targetName = uniqueSiblingName(source.name, source.isDirectory, existingLower)

    val ok = copySingleEntry(treeUri, source, treeUri, parentDocId, targetName)
    if (!ok) return JSONObject().put("ok", false).put("error", "Could not duplicate '${source.name}'.")

    touchProjectMetadata(treeUri, projectDir.docId)
    val newPath = if (parentSegments.isEmpty()) targetName else "${parentSegments.joinToString("/")}/$targetName"
    return JSONObject().put("ok", true).put("path", newPath).put("name", targetName)
  }

  fun deleteItems(projectName: String, paths: JSONArray): JSONObject {
    val (treeUri, projectDir) = resolveProject(projectName)
      ?: return JSONObject().put("ok", false).put("error", "Project storage is unavailable.")

    var deletedCount = 0
    val failed = JSONArray()

    for (i in 0 until paths.length()) {
      val rel = paths.optString(i, "")
      val segments = parseSafeSegments(rel)
      if (segments == null || segments.isEmpty()) {
        failed.put(rel)
        continue
      }
      val entry = resolveDoc(treeUri, projectDir.docId, segments)
      if (entry == null) {
        failed.put(rel)
        continue
      }
      if (storage.deleteEntry(treeUri, entry.docId)) {
        deletedCount++
      } else {
        failed.put(rel)
      }
    }

    if (deletedCount > 0) touchProjectMetadata(treeUri, projectDir.docId)
    return JSONObject()
      .put("ok", deletedCount > 0 || failed.length() == 0)
      .put("deletedCount", deletedCount)
      .put("failed", failed)
  }

  fun pasteItems(
    projectName: String,
    sourcePaths: JSONArray,
    destFolderRelPath: String,
    isMove: Boolean,
    overwrite: Boolean = false
  ): JSONObject {
    val (treeUri, projectDir) = resolveProject(projectName)
      ?: return JSONObject().put("ok", false).put("error", "Project storage is unavailable.")
    val destSegments = parseSafeSegments(destFolderRelPath)
      ?: return JSONObject().put("ok", false).put("error", "Invalid destination folder.")
    val destDocId = resolveParentId(treeUri, projectDir.docId, destSegments)
      ?: return JSONObject().put("ok", false).put("error", "Destination folder does not exist.")

    var processed = 0
    val conflicts = JSONArray()

    for (i in 0 until sourcePaths.length()) {
      val srcRel = sourcePaths.optString(i, "")
      val srcSegments = parseSafeSegments(srcRel) ?: continue
      if (srcSegments.isEmpty()) continue
      val sourceEntry = resolveDoc(treeUri, projectDir.docId, srcSegments) ?: continue

      // Prevent moving/copying a folder into itself or one of its descendants
      val srcPrefix = srcSegments.joinToString("/")
      val destPrefix = destSegments.joinToString("/")
      if (sourceEntry.isDirectory && (destPrefix == srcPrefix || destPrefix.startsWith("$srcPrefix/"))) {
        return JSONObject()
          .put("ok", false)
          .put("error", "Cannot place '${sourceEntry.name}' inside itself.")
      }

      val srcParentRel = srcSegments.dropLast(1).joinToString("/")
      if (isMove && srcParentRel == destPrefix) {
        continue
      }

      val existingTarget = storage.findChild(treeUri, destDocId, sourceEntry.name)
      var targetName = sourceEntry.name
      if (existingTarget != null && !overwrite) {
        if (isMove) {
          conflicts.put(sourceEntry.name)
          continue
        }
        val existingLower = storage.listChildren(treeUri, destDocId).map { it.name.lowercase() }.toSet()
        targetName = uniqueSiblingName(sourceEntry.name, sourceEntry.isDirectory, existingLower)
      }

      val copied = copySingleEntry(treeUri, sourceEntry, treeUri, destDocId, targetName)
      if (!copied) {
        return JSONObject().put("ok", false).put("error", "Failed while copying '${sourceEntry.name}'.")
      }
      if (isMove) {
        storage.deleteEntry(treeUri, sourceEntry.docId)
      }
      processed++
    }

    if (processed > 0) touchProjectMetadata(treeUri, projectDir.docId)
    return JSONObject()
      .put("ok", true)
      .put("processed", processed)
      .put("conflicts", conflicts)
  }

  private fun copySingleEntry(
    srcTreeUri: Uri,
    source: DocEntry,
    destTreeUri: Uri,
    destParentDocId: String,
    targetName: String
  ): Boolean {
    if (source.isDirectory) {
      val newDirId = storage.ensureDirectory(destTreeUri, destParentDocId, targetName) ?: return false
      storage.copyFolderContents(srcTreeUri, source.docId, destTreeUri, newDirId)
      return true
    }
    val srcDocUri = DocumentsContract.buildDocumentUriUsingTree(srcTreeUri, source.docId)
    return runCatching {
      val rawBytes = storage.readTextFileBytesSafe(srcDocUri) ?: return false
      storage.writeBytesFile(
        destTreeUri,
        destParentDocId,
        targetName,
        rawBytes,
        source.mimeType.ifBlank { StorageManager.guessMimeType(targetName) }
      ) != null
    }.getOrDefault(false)
  }

  private fun uniqueSiblingName(original: String, isDir: Boolean, existingLower: Set<String>): String {
    val dotIdx = if (!isDir) original.lastIndexOf('.') else -1
    val stem = if (dotIdx > 0) original.substring(0, dotIdx) else original
    val ext = if (dotIdx > 0) original.substring(dotIdx) else ""
    var candidate = "$stem Copy$ext"
    var idx = 2
    while (candidate.lowercase() in existingLower && idx < 999) {
      candidate = "$stem Copy $idx$ext"
      idx++
    }
    return candidate
  }

  companion object {
    private const val MAX_EDITOR_FILE_BYTES = 1024 * 1024 * 2 // 2 MB editor safety limit
    private val EDITABLE_EXTENSIONS = setOf(
      "html", "htm", "css", "scss", "sass", "js", "mjs", "cjs", "jsx",
      "ts", "tsx", "json", "xml", "svg", "php", "sql", "md", "markdown",
      "txt", "yml", "yaml", "csv", "log", "env", "keep", "gitignore", "htaccess"
    )
  }
}
