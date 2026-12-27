package com.wabuilder.studio

import android.content.Context
import android.net.Uri
import android.provider.DocumentsContract
import android.provider.OpenableColumns
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.atomic.AtomicBoolean
import java.util.zip.ZipInputStream

class ImportManager(
  private val context: Context,
  private val storage: StorageManager,
  private val projects: ProjectManager
) {

  private val cancelFlag = AtomicBoolean(false)

  fun cancelCurrentImport() {
    cancelFlag.set(true)
  }

  private val resolver = context.contentResolver

  fun importFromZip(
    zipUri: Uri,
    customName: String? = null,
    onProgress: (Int, String) -> Unit
  ): JSONObject {
    cancelFlag.set(false)
    val treeUri = storage.getTreeUri()
      ?: return JSONObject()
        .put("ok", false)
        .put("error", "Please select your '${StorageManager.ROOT_FOLDER_NAME}' storage directory first.")
        .put("needsStorage", true)

    if (!storage.hasValidAccess()) {
      return JSONObject()
        .put("ok", false)
        .put("error", "Storage access is unavailable. Please re-select your project directory.")
        .put("needsStorage", true)
    }

    val rootDocId = storage.resolveRootDocId(treeUri)
      ?: return JSONObject().put("ok", false).put("error", "Unable to access project root directory.")

    val rawZipName = queryOpenableDisplayName(zipUri)
      ?.removeSuffix(".zip")
      ?.removeSuffix(".ZIP")
      ?: "Imported Website"

    val projectName = projects.ensureUniqueProjectName(customName?.ifBlank { rawZipName } ?: rawZipName)
    onProgress(5, "Inspecting ZIP archive...")

    val entries = mutableListOf<String>()
    var totalUncompressedPreview = 0L

    // Pass 1: validate entries safely and detect optional single wrapper folder
    val scanOk = runCatching {
      resolver.openInputStream(zipUri)?.use { rawIn ->
        ZipInputStream(BufferedInputStream(rawIn)).use { zis ->
          var count = 0
          while (true) {
            if (cancelFlag.get()) throw IllegalStateException("Import cancelled by user.")
            val entry = zis.nextEntry ?: break
            count++
            if (count > MAX_FILE_COUNT) {
              throw IllegalStateException("ZIP contains too many files (limit: $MAX_FILE_COUNT).")
            }
            val safeRel = validateAndNormalizeZipPath(entry.name)
              ?: throw SecurityException("Blocked unsafe path in ZIP archive: ${entry.name}")
            if (safeRel.isNotEmpty() && !entry.isDirectory && !shouldIgnoreSystemEntry(safeRel)) {
              entries.add(safeRel)
            }
            val size = entry.size
            if (size > 0) {
              totalUncompressedPreview += size
              if (totalUncompressedPreview > MAX_TOTAL_BYTES) {
                throw IllegalStateException("ZIP uncompressed size exceeds 250 MB safety limit.")
              }
            }
            zis.closeEntry()
          }
        }
      } ?: throw IllegalStateException("Could not open selected ZIP file.")
    }

    scanOk.exceptionOrNull()?.let { err ->
      return JSONObject()
        .put("ok", false)
        .put("error", err.message ?: "Invalid or corrupted ZIP archive.")
    }

    if (entries.isEmpty()) {
      return JSONObject()
        .put("ok", false)
        .put("error", "The selected ZIP file does not contain any importable files.")
    }

    // Detect single top-level wrapper folder (e.g., my-site/index.html -> index.html)
    val firstSegments = entries.map { it.substringBefore("/") }.distinct()
    val stripPrefix = if (firstSegments.size == 1 && entries.all { it.contains("/") }) {
      firstSegments.first() + "/"
    } else {
      ""
    }

    val projectDocId = storage.ensureDirectory(treeUri, rootDocId, projectName)
      ?: return JSONObject().put("ok", false).put("error", "Could not create destination project directory.")

    val totalCount = entries.size
    var extractedCount = 0
    var totalWritten = 0L

    val extractResult = runCatching {
      resolver.openInputStream(zipUri)?.use { rawIn ->
        ZipInputStream(BufferedInputStream(rawIn)).use { zis ->
          while (true) {
            if (cancelFlag.get()) throw IllegalStateException("Import cancelled by user.")
            val entry = zis.nextEntry ?: break
            val normalized = validateAndNormalizeZipPath(entry.name)
              ?: throw SecurityException("Blocked unsafe path in ZIP archive.")

            val relative = if (stripPrefix.isNotEmpty() && normalized.startsWith(stripPrefix)) {
              normalized.removePrefix(stripPrefix)
            } else {
              normalized
            }

            if (relative.isEmpty() || entry.isDirectory || shouldIgnoreSystemEntry(relative)) {
              zis.closeEntry()
              continue
            }

            val segments = relative.split("/").filter { it.isNotBlank() }
            if (segments.isEmpty()) {
              zis.closeEntry()
              continue
            }

            val fileName = segments.last()
            val dirSegments = segments.dropLast(1)
            val destDirId = if (dirSegments.isEmpty()) {
              projectDocId
            } else {
              storage.ensureNestedDirectory(treeUri, projectDocId, dirSegments)
                ?: throw IllegalStateException("Could not create folder: ${dirSegments.joinToString("/")}")
            }

            val written = storage.copyStreamToFile(
              treeUri = treeUri,
              parentDocId = destDirId,
              fileName = fileName,
              input = zis,
              mimeType = StorageManager.guessMimeType(fileName),
              maxBytes = MAX_SINGLE_FILE_BYTES
            )
            if (written < 0L) {
              throw IllegalStateException("Failed to extract file: $fileName")
            }

            totalWritten += written
            if (totalWritten > MAX_TOTAL_BYTES) {
              throw IllegalStateException("ZIP extraction exceeded 250 MB safety limit.")
            }

            extractedCount++
            val percent = 10 + ((extractedCount * 85) / maxOf(1, totalCount))
            onProgress(percent.coerceIn(10, 95), "Extracting $fileName...")
            zis.closeEntry()
          }
        }
      } ?: throw IllegalStateException("Could not re-read ZIP archive.")
    }

    extractResult.exceptionOrNull()?.let { err ->
      storage.deleteEntry(treeUri, projectDocId)
      return JSONObject()
        .put("ok", false)
        .put("error", err.message ?: "ZIP extraction failed.")
    }

    ensureImportedMetadata(treeUri, projectDocId, projectName, "Imported from ZIP archive")
    onProgress(100, "Import complete!")

    return JSONObject()
      .put("ok", true)
      .put("projectName", projectName)
      .put("filesImported", extractedCount)
      .put("bytesImported", totalWritten)
  }

  fun importFromDirectory(
    sourceTreeUri: Uri,
    customName: String? = null,
    onProgress: (Int, String) -> Unit
  ): JSONObject {
    val destTreeUri = storage.getTreeUri()
      ?: return JSONObject()
        .put("ok", false)
        .put("error", "Please select your '${StorageManager.ROOT_FOLDER_NAME}' storage directory first.")
        .put("needsStorage", true)

    if (!storage.hasValidAccess()) {
      return JSONObject()
        .put("ok", false)
        .put("error", "Storage access is unavailable. Please re-select your project directory.")
        .put("needsStorage", true)
    }

    if (sourceTreeUri == destTreeUri) {
      return JSONObject()
        .put("ok", false)
        .put("error", "Cannot import the WA Builder Project root directory into itself.")
    }

    val destRootDocId = storage.resolveRootDocId(destTreeUri)
      ?: return JSONObject().put("ok", false).put("error", "Could not access project root directory.")

    val sourceDocId = runCatching { DocumentsContract.getTreeDocumentId(sourceTreeUri) }.getOrNull()
      ?: return JSONObject().put("ok", false).put("error", "Could not read selected source directory.")

    if (sourceDocId == destRootDocId) {
      return JSONObject()
        .put("ok", false)
        .put("error", "Cannot import the WA Builder Project folder into itself.")
    }

    val sourceName = storage.queryDisplayName(sourceTreeUri, sourceDocId) ?: "Imported Website"
    val projectName = projects.ensureUniqueProjectName(customName?.ifBlank { sourceName } ?: sourceName)
    onProgress(8, "Scanning selected folder...")

    val projectDocId = storage.ensureDirectory(destTreeUri, destRootDocId, projectName)
      ?: return JSONObject().put("ok", false).put("error", "Could not create destination project directory.")

    val copiedCount = runCatching {
      var copied = 0
      storage.copyFolderContents(sourceTreeUri, sourceDocId, destTreeUri, projectDocId) { fileName ->
        copied++
        val pct = (12 + (copied * 3)).coerceAtMost(95)
        onProgress(pct, "Copying $fileName...")
      }
    }

    val total = copiedCount.getOrElse { err ->
      storage.deleteEntry(destTreeUri, projectDocId)
      return JSONObject()
        .put("ok", false)
        .put("error", err.message ?: "Failed to copy folder contents.")
    }

    if (total == 0) {
      storage.deleteEntry(destTreeUri, projectDocId)
      return JSONObject()
        .put("ok", false)
        .put("error", "The selected folder is empty or unreadable.")
    }

    ensureImportedMetadata(destTreeUri, projectDocId, projectName, "Imported from folder")
    onProgress(100, "Import complete!")

    return JSONObject()
      .put("ok", true)
      .put("projectName", projectName)
      .put("filesImported", total)
  }

  fun cloneFromGitHub(
    remoteUri: String,
    branch: String,
    localDirName: String,
    username: String,
    token: String,
    onProgress: (Int, String) -> Unit
  ): JSONObject {
    val cleanUri = remoteUri.trim().removeSuffix("/").removeSuffix(".git")
    val match = GITHUB_URL_REGEX.matchEntire(cleanUri)
      ?: return JSONObject()
        .put("ok", false)
        .put("error", "Please enter a valid GitHub repository URL (e.g. https://github.com/owner/repo).")

    val owner = match.groupValues[1]
    val repo = match.groupValues[2]
    val requestedBranch = branch.trim().ifBlank { "main" }
    val targetName = localDirName.trim().ifBlank { repo }

    val branchesToTry = if (branch.trim().isNotBlank()) listOf(requestedBranch) else listOf("main", "master")
    val tempZip = File(context.cacheDir, "gh_clone_${System.currentTimeMillis()}.zip")

    try {
      var downloaded = false
      var lastError = "Failed to download repository archive."

      for (candidateBranch in branchesToTry) {
        onProgress(10, "Connecting to GitHub ($owner/$repo@$candidateBranch)...")
        val archiveUrl = "https://github.com/$owner/$repo/archive/refs/heads/$candidateBranch.zip"
        val conn = (URL(archiveUrl).openConnection() as HttpURLConnection).apply {
          requestMethod = "GET"
          connectTimeout = 15000
          readTimeout = 30000
          instanceFollowRedirects = true
          setRequestProperty("Accept", "application/zip")
          setRequestProperty("User-Agent", "HopWeb/2.7.6")
          val authSecret = token.trim()
          if (authSecret.isNotBlank()) {
            setRequestProperty("Authorization", "Bearer $authSecret")
          }
        }
        try {
          val code = conn.responseCode
          if (code in 200..299) {
            onProgress(30, "Downloading repository archive...")
            conn.inputStream.use { input ->
              FileOutputStream(tempZip).use { out ->
                val buf = ByteArray(16 * 1024)
                var total = 0L
                while (true) {
                  val r = input.read(buf)
                  if (r <= 0) break
                  total += r
                  if (total > MAX_TOTAL_BYTES) {
                    throw IllegalStateException("Repository archive exceeds 250 MB safety limit.")
                  }
                  out.write(buf, 0, r)
                }
              }
            }
            downloaded = true
            break
          } else if (code == 401 || code == 403) {
            lastError = "GitHub denied access (HTTP $code). Check your Personal Access Token."
            break
          } else {
            lastError = "GitHub returned HTTP $code for branch '$candidateBranch'."
          }
        } finally {
          conn.disconnect()
        }
      }

      if (!downloaded) {
        return JSONObject().put("ok", false).put("error", lastError)
      }

      onProgress(55, "Extracting repository files...")
      val result = importFromZip(Uri.fromFile(tempZip), targetName) { pct, msg ->
        onProgress(55 + ((pct * 45) / 100), msg)
      }
      if (result.optBoolean("ok", false)) {
        val createdName = result.optString("projectName", targetName)
        initGitRepo(createdName, cleanUri, requestedBranch)
      }
      return result
    } catch (e: Exception) {
      return JSONObject().put("ok", false).put("error", e.message ?: "Clone failed.")
    } finally {
      runCatching { if (tempZip.exists()) tempZip.delete() }
    }
  }

  fun initGitRepo(projectName: String, remoteUrl: String = "", branch: String = "main"): JSONObject {
    if (!StorageManager.isValidEntryName(projectName)) {
      return JSONObject().put("ok", false).put("error", "Invalid project name.")
    }
    val treeUri = storage.getTreeUri() ?: return JSONObject().put("ok", false).put("error", "Storage not configured.")
    val rootDocId = storage.resolveRootDocId(treeUri) ?: return JSONObject().put("ok", false).put("error", "Storage unavailable.")
    val projectDir = storage.findChild(treeUri, rootDocId, projectName)
      ?: return JSONObject().put("ok", false).put("error", "Project not found.")

    val gitDocId = storage.ensureDirectory(treeUri, projectDir.docId, ".git")
      ?: return JSONObject().put("ok", false).put("error", "Could not create .git directory.")

    val safeBranch = branch.trim().ifBlank { "main" }
    val headOk = storage.writeTextFile(treeUri, gitDocId, "HEAD", "ref: refs/heads/$safeBranch\n", "text/plain") != null
    val configBuilder = StringBuilder().apply {
      append("[core]\n\trepositoryformatversion = 0\n\tfilemode = false\n\tbare = false\n")
      if (remoteUrl.isNotBlank()) {
        append("[remote \"origin\"]\n\turl = $remoteUrl.git\n\tfetch = +refs/heads/*:refs/remotes/origin/*\n")
      }
    }
    val configOk = storage.writeTextFile(treeUri, gitDocId, "config", configBuilder.toString(), "text/plain") != null
    return if (headOk && configOk) {
      JSONObject().put("ok", true).put("initialized", true).put("branch", safeBranch)
    } else {
      JSONObject().put("ok", false).put("error", "Could not write Git repository metadata.")
    }
  }

  private fun ensureImportedMetadata(
    treeUri: Uri,
    projectDocId: String,
    projectName: String,
    defaultDescription: String
  ) {
    val now = System.currentTimeMillis()
    val children = storage.listChildren(treeUri, projectDocId)
    val hasIndexHtml = children.any { !it.isDirectory && it.name.equals("index.html", ignoreCase = true) }
    val existingMeta = children.firstOrNull { !it.isDirectory && it.name == "project.json" }

    val meta = existingMeta?.let {
      runCatching { storage.readTextFile(treeUri, it.docId, 64 * 1024)?.let(::JSONObject) }.getOrNull()
    } ?: JSONObject().apply {
      put("schemaVersion", 1)
      put("description", defaultDescription)
      put("icon", "folder")
      put("template", "imported")
      put("templateLabel", "Imported Website")
      put("offlineReady", hasIndexHtml)
      put("entryFile", if (hasIndexHtml) "index.html" else "")
      put("createdAt", now)
    }
    meta.put("name", projectName)
    meta.put("updatedAt", now)
    storage.writeTextFile(treeUri, projectDocId, "project.json", meta.toString(2), "application/json")
  }

  private fun validateAndNormalizeZipPath(rawName: String): String? {
    if (rawName.contains('\u0000')) return null
    val slashPath = rawName.replace('\\', '/')
    if (slashPath.startsWith("/") || slashPath.contains(":")) return null
    val rawParts = slashPath.split("/")
    val cleanParts = mutableListOf<String>()
    for (part in rawParts) {
      if (part.isEmpty() || part == ".") continue
      if (part == "..") return null
      if (!StorageManager.isValidEntryName(part)) return null
      cleanParts.add(part)
    }
    val joined = cleanParts.joinToString("/")
    // Canonical double-check against traversal
    val virtualRoot = File("/virtual_root").canonicalFile
    val candidate = File(virtualRoot, joined).canonicalFile
    if (candidate.path != virtualRoot.path && !candidate.path.startsWith(virtualRoot.path + File.separator)) {
      return null
    }
    return joined
  }

  private fun shouldIgnoreSystemEntry(relative: String): Boolean {
    return relative.startsWith("__MACOSX/") || relative.endsWith("/.DS_Store") || relative == ".DS_Store"
  }

  private fun queryOpenableDisplayName(uri: Uri): String? {
    return runCatching {
      resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
        if (c.moveToFirst()) c.getString(0) else null
      }
    }.getOrNull()
  }

  companion object {
    private const val MAX_FILE_COUNT = 5000
    private const val MAX_SINGLE_FILE_BYTES = 50L * 1024L * 1024L
    private const val MAX_TOTAL_BYTES = 250L * 1024L * 1024L
    private val GITHUB_URL_REGEX = Regex("^https://github\\.com/([A-Za-z0-9._-]+)/([A-Za-z0-9._-]+)$")
  }
}
