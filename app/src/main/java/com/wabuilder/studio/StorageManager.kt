package com.wabuilder.studio

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.DocumentsContract
import android.webkit.MimeTypeMap
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.InputStream
import java.nio.charset.StandardCharsets

data class DocEntry(
  val docId: String,
  val name: String,
  val mimeType: String,
  val size: Long,
  val lastModified: Long
) {
  val isDirectory: Boolean
    get() = mimeType == DocumentsContract.Document.MIME_TYPE_DIR
}

class StorageManager(
  private val context: Context,
  private val settings: SettingsManager
) {

  private val resolver = context.contentResolver

  fun getTreeUri(): Uri? {
    val raw = settings.storageTreeUri ?: return null
    return runCatching { Uri.parse(raw) }.getOrNull()
  }

  fun hasPersistedPermission(treeUri: Uri): Boolean {
    return resolver.persistedUriPermissions.any { perm ->
      perm.uri == treeUri && perm.isReadPermission && perm.isWritePermission
    }
  }

  fun hasValidAccess(): Boolean {
    val treeUri = getTreeUri() ?: return false
    if (!hasPersistedPermission(treeUri)) return false
    val rootDocId = resolveRootDocId(treeUri) ?: return false
    return runCatching {
      val docUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, rootDocId)
      resolver.query(
        docUri,
        arrayOf(DocumentsContract.Document.COLUMN_DOCUMENT_ID),
        null,
        null,
        null
      )?.use { cursor ->
        cursor.moveToFirst()
      } ?: false
    }.getOrDefault(false)
  }

  fun resolveRootDocId(treeUri: Uri): String? {
    val cached = settings.storageRootDocId
    if (!cached.isNullOrBlank()) {
      val exists = runCatching {
        val docUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, cached)
        resolver.query(
          docUri,
          arrayOf(DocumentsContract.Document.COLUMN_DISPLAY_NAME),
          null,
          null,
          null
        )?.use { cursor ->
          if (cursor.moveToFirst()) {
            cursor.getString(0) == ROOT_FOLDER_NAME
          } else {
            false
          }
        } ?: false
      }.getOrDefault(false)
      if (exists) return cached
    }
    return ensureWaRootDirectory(treeUri)
  }

  fun saveSelectedTreeUri(treeUri: Uri): JSONObject {
    return try {
      val flags = Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
      resolver.takePersistableUriPermission(treeUri, flags)

      val rootDocId = ensureWaRootDirectory(treeUri)
        ?: return JSONObject()
          .put("ok", false)
          .put("error", "Could not create or access the '$ROOT_FOLDER_NAME' folder inside the selected directory.")

      val volumeInfo = describeTreeUri(treeUri)
      settings.storageTreeUri = treeUri.toString()
      settings.storageRootDocId = rootDocId
      settings.storageDisplayPath = volumeInfo.displayPath
      settings.storageVolumeType = volumeInfo.volumeType
      settings.storagePromptDismissed = true

      getStorageStatusJson().put("ok", true)
    } catch (e: SecurityException) {
      JSONObject()
        .put("ok", false)
        .put("error", "Storage permission was denied by Android. Please select a writable folder.")
    } catch (e: Exception) {
      JSONObject()
        .put("ok", false)
        .put("error", e.message ?: "Unable to configure storage directory.")
    }
  }

  private fun ensureWaRootDirectory(treeUri: Uri): String? {
    val pickedDocId = DocumentsContract.getTreeDocumentId(treeUri)
    val pickedName = queryDisplayName(treeUri, pickedDocId)
    if (pickedName.equals(ROOT_FOLDER_NAME, ignoreCase = true)) {
      settings.storageRootDocId = pickedDocId
      return pickedDocId
    }
    val existing = findChild(treeUri, pickedDocId, ROOT_FOLDER_NAME)
    if (existing != null && existing.isDirectory) {
      settings.storageRootDocId = existing.docId
      return existing.docId
    }
    val created = ensureDirectory(treeUri, pickedDocId, ROOT_FOLDER_NAME)
    if (created != null) {
      settings.storageRootDocId = created
    }
    return created
  }

  fun getStorageStatusJson(): JSONObject {
    val treeUri = getTreeUri()
    val configured = treeUri != null
    val accessible = hasValidAccess()
    val errorMsg = when {
      !configured -> "No project directory selected yet."
      !hasPersistedPermission(treeUri!!) -> "Storage permission was revoked. Please re-select your '$ROOT_FOLDER_NAME' directory."
      !accessible -> "Selected directory is currently unavailable or unmounted."
      else -> ""
    }
    return JSONObject().apply {
      put("configured", configured)
      put("hasAccess", accessible)
      put("rootFolderName", ROOT_FOLDER_NAME)
      put("suggestedPath", "Internal Storage/$ROOT_FOLDER_NAME/")
      put("displayPath", if (configured) settings.storageDisplayPath else "Internal Storage/$ROOT_FOLDER_NAME/")
      put("volumeType", if (configured) settings.storageVolumeType else "unconfigured")
      put("treeUri", treeUri?.toString() ?: "")
      put("errorMessage", errorMsg)
    }
  }

  fun listChildren(treeUri: Uri, parentDocId: String): List<DocEntry> {
    val result = mutableListOf<DocEntry>()
    val childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(treeUri, parentDocId)
    val projection = arrayOf(
      DocumentsContract.Document.COLUMN_DOCUMENT_ID,
      DocumentsContract.Document.COLUMN_DISPLAY_NAME,
      DocumentsContract.Document.COLUMN_MIME_TYPE,
      DocumentsContract.Document.COLUMN_SIZE,
      DocumentsContract.Document.COLUMN_LAST_MODIFIED
    )
    runCatching {
      resolver.query(childrenUri, projection, null, null, null)?.use { cursor ->
        while (cursor.moveToNext()) {
          val docId = cursor.getString(0) ?: continue
          val name = cursor.getString(1) ?: continue
          val mime = cursor.getString(2) ?: "application/octet-stream"
          val size = if (cursor.isNull(3)) 0L else cursor.getLong(3)
          val lastMod = if (cursor.isNull(4)) 0L else cursor.getLong(4)
          result.add(DocEntry(docId, name, mime, size, lastMod))
        }
      }
    }
    return result
  }

  fun findChild(treeUri: Uri, parentDocId: String, name: String): DocEntry? {
    return listChildren(treeUri, parentDocId).firstOrNull { it.name == name }
  }

  fun ensureDirectory(treeUri: Uri, parentDocId: String, name: String): String? {
    if (!isValidEntryName(name)) return null
    val existing = findChild(treeUri, parentDocId, name)
    if (existing != null && existing.isDirectory) return existing.docId
    val parentUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, parentDocId)
    return runCatching {
      val createdUri = DocumentsContract.createDocument(
        resolver,
        parentUri,
        DocumentsContract.Document.MIME_TYPE_DIR,
        name
      )
      createdUri?.let { DocumentsContract.getDocumentId(it) }
    }.getOrNull()
  }

  fun ensureNestedDirectory(treeUri: Uri, rootDocId: String, segments: List<String>): String? {
    var current = rootDocId
    for (segment in segments) {
      if (segment.isBlank()) continue
      if (!isValidEntryName(segment)) return null
      current = ensureDirectory(treeUri, current, segment) ?: return null
    }
    return current
  }

  fun writeTextFile(
    treeUri: Uri,
    parentDocId: String,
    fileName: String,
    content: String,
    mimeType: String = guessMimeType(fileName)
  ): String? {
    return writeBytesFile(
      treeUri,
      parentDocId,
      fileName,
      content.toByteArray(StandardCharsets.UTF_8),
      mimeType
    )
  }

  fun writeBytesFile(
    treeUri: Uri,
    parentDocId: String,
    fileName: String,
    bytes: ByteArray,
    mimeType: String = guessMimeType(fileName)
  ): String? {
    if (!isValidEntryName(fileName)) return null
    val existing = findChild(treeUri, parentDocId, fileName)
    val docId = if (existing != null && !existing.isDirectory) {
      existing.docId
    } else {
      val parentUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, parentDocId)
      runCatching {
        DocumentsContract.createDocument(resolver, parentUri, mimeType, fileName)
          ?.let { DocumentsContract.getDocumentId(it) }
      }.getOrNull()
    } ?: return null

    val docUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, docId)
    val written = runCatching {
      resolver.openOutputStream(docUri, "wt")?.use { out ->
        out.write(bytes)
        out.flush()
        true
      } ?: false
    }.getOrDefault(false)
    return if (written) docId else null
  }

  fun copyStreamToFile(
    treeUri: Uri,
    parentDocId: String,
    fileName: String,
    input: InputStream,
    mimeType: String = guessMimeType(fileName),
    maxBytes: Long = 50L * 1024L * 1024L
  ): Long {
    if (!isValidEntryName(fileName)) return -1L
    val parentUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, parentDocId)
    val existing = findChild(treeUri, parentDocId, fileName)
    val docId = if (existing != null && !existing.isDirectory) {
      existing.docId
    } else {
      runCatching {
        DocumentsContract.createDocument(resolver, parentUri, mimeType, fileName)
          ?.let { DocumentsContract.getDocumentId(it) }
      }.getOrNull()
    } ?: return -1L

    val docUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, docId)
    return runCatching {
      var total = 0L
      resolver.openOutputStream(docUri, "wt")?.use { out ->
        val buffer = ByteArray(16 * 1024)
        while (true) {
          val read = input.read(buffer)
          if (read <= 0) break
          total += read
          if (total > maxBytes) {
            throw IllegalStateException("File exceeds maximum allowed size.")
          }
          out.write(buffer, 0, read)
        }
        out.flush()
      } ?: return -1L
      total
    }.getOrElse {
      runCatching { DocumentsContract.deleteDocument(resolver, docUri) }
      -1L
    }
  }

  fun readTextFile(treeUri: Uri, docId: String, maxBytes: Int = 256 * 1024): String? {
    val docUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, docId)
    return runCatching {
      resolver.openInputStream(docUri)?.use { input ->
        val out = ByteArrayOutputStream()
        val buffer = ByteArray(8192)
        var total = 0
        while (total < maxBytes) {
          val toRead = minOf(buffer.size, maxBytes - total)
          val read = input.read(buffer, 0, toRead)
          if (read <= 0) break
          out.write(buffer, 0, read)
          total += read
        }
        out.toString(StandardCharsets.UTF_8.name())
      }
    }.getOrNull()
  }

  fun readTextFileBytesSafe(docUri: Uri, maxBytes: Int = 20 * 1024 * 1024): ByteArray? {
    return runCatching {
      resolver.openInputStream(docUri)?.use { input ->
        val out = ByteArrayOutputStream()
        val buffer = ByteArray(16 * 1024)
        var total = 0
        while (total < maxBytes) {
          val read = input.read(buffer, 0, minOf(buffer.size, maxBytes - total))
          if (read <= 0) break
          out.write(buffer, 0, read)
          total += read
        }
        out.toByteArray()
      }
    }.getOrNull()
  }

  fun renameEntry(treeUri: Uri, docId: String, newName: String): String? {
    if (!isValidEntryName(newName)) return null
    val docUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, docId)
    return runCatching {
      val renamedUri = DocumentsContract.renameDocument(resolver, docUri, newName)
      renamedUri?.let { DocumentsContract.getDocumentId(it) }
    }.getOrNull()
  }

  fun deleteEntry(treeUri: Uri, docId: String): Boolean {
    val docUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, docId)
    return runCatching { DocumentsContract.deleteDocument(resolver, docUri) }.getOrDefault(false)
  }

  fun copyFolderContents(
    sourceTreeUri: Uri,
    sourceDocId: String,
    destTreeUri: Uri,
    destDocId: String,
    onFileCopied: ((String) -> Unit)? = null
  ): Int {
    var count = 0
    val children = listChildren(sourceTreeUri, sourceDocId)
    for (entry in children) {
      if (!isValidEntryName(entry.name)) continue
      if (entry.isDirectory) {
        val targetSub = ensureDirectory(destTreeUri, destDocId, entry.name) ?: continue
        count += copyFolderContents(sourceTreeUri, entry.docId, destTreeUri, targetSub, onFileCopied)
      } else {
        val srcUri = DocumentsContract.buildDocumentUriUsingTree(sourceTreeUri, entry.docId)
        val copied = runCatching {
          resolver.openInputStream(srcUri)?.use { input ->
            copyStreamToFile(
              destTreeUri,
              destDocId,
              entry.name,
              input,
              entry.mimeType.ifBlank { guessMimeType(entry.name) }
            ) >= 0L
          } ?: false
        }.getOrDefault(false)
        if (copied) {
          count++
          onFileCopied?.invoke(entry.name)
        }
      }
    }
    return count
  }

  fun queryDisplayName(treeUri: Uri, docId: String): String? {
    val docUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, docId)
    return runCatching {
      resolver.query(
        docUri,
        arrayOf(DocumentsContract.Document.COLUMN_DISPLAY_NAME),
        null,
        null,
        null
      )?.use { cursor ->
        if (cursor.moveToFirst()) cursor.getString(0) else null
      }
    }.getOrNull()
  }

  fun describeTreeUri(treeUri: Uri): VolumeInfo {
    val rawDocId = runCatching { DocumentsContract.getTreeDocumentId(treeUri) }.getOrDefault("")
    val authority = treeUri.authority ?: ""
    val isExternalStorage = authority.contains("externalstorage")
    val volumeType: String
    val volumeLabel: String
    val subPath: String

    if (isExternalStorage && rawDocId.contains(":")) {
      val split = rawDocId.split(":", limit = 2)
      val vol = split[0]
      subPath = split.getOrElse(1) { "" }.trim('/')
      if (vol.equals("primary", ignoreCase = true)) {
        volumeType = "internal"
        volumeLabel = "Internal Storage"
      } else {
        volumeType = "sd_card"
        volumeLabel = "SD Card ($vol)"
      }
    } else {
      volumeType = "external"
      volumeLabel = "Device Storage"
      subPath = rawDocId.trim('/')
    }

    val finalPath = when {
      subPath.isEmpty() -> "$volumeLabel/$ROOT_FOLDER_NAME/"
      subPath.endsWith(ROOT_FOLDER_NAME) -> "$volumeLabel/$subPath/"
      else -> "$volumeLabel/$subPath/$ROOT_FOLDER_NAME/"
    }
    return VolumeInfo(volumeType, finalPath)
  }

  data class VolumeInfo(val volumeType: String, val displayPath: String)

  companion object {
    const val ROOT_FOLDER_NAME = "WA Builder Project"
    private val INVALID_CHARS = Regex("[/\\\\:*?\"<>|\\x00-\\x1F]")

    fun isValidEntryName(name: String): Boolean {
      val trimmed = name.trim()
      if (trimmed.isEmpty() || trimmed.length > 100) return false
      if (trimmed == "." || trimmed == "..") return false
      if (trimmed.endsWith(".")) return false
      if (INVALID_CHARS.containsMatchIn(trimmed)) return false
      return true
    }

    fun sanitizeFolderName(raw: String, fallback: String = "Imported Website"): String {
      val cleaned = raw
        .replace(INVALID_CHARS, " ")
        .replace(Regex("\\s+"), " ")
        .trim()
        .trimEnd('.')
        .take(64)
      return if (isValidEntryName(cleaned)) cleaned else fallback
    }

    fun guessMimeType(fileName: String): String {
      val ext = fileName.substringAfterLast('.', "").lowercase()
      return when (ext) {
        "html", "htm" -> "text/html"
        "css", "scss", "sass" -> "text/css"
        "js", "mjs", "cjs", "jsx" -> "application/javascript"
        "ts", "tsx" -> "text/plain"
        "json" -> "application/json"
        "svg" -> "image/svg+xml"
        "png" -> "image/png"
        "jpg", "jpeg" -> "image/jpeg"
        "webp" -> "image/webp"
        "gif" -> "image/gif"
        "ico" -> "image/x-icon"
        "txt", "md", "markdown", "log", "env", "keep", "yml", "yaml", "sql", "php" -> "text/plain"
        "xml" -> "application/xml"
        "woff" -> "font/woff"
        "woff2" -> "font/woff2"
        "ttf" -> "font/ttf"
        "otf" -> "font/otf"
        "eot" -> "application/vnd.ms-fontobject"
        "avif" -> "image/avif"
        "mp4" -> "video/mp4"
        "webm" -> "video/webm"
        "mp3" -> "audio/mpeg"
        "ogg" -> "audio/ogg"
        "pdf" -> "application/pdf"
        else -> MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext) ?: "application/octet-stream"
      }
    }
  }
}
