package com.wabuilder.studio

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.DocumentsContract
import androidx.core.content.FileProvider
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedOutputStream
import java.io.File
import java.io.FileOutputStream
import java.io.OutputStream
import java.security.DigestOutputStream
import java.security.MessageDigest
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.zip.ZipEntry
import java.util.zip.ZipInputStream
import java.util.zip.ZipOutputStream

class ExportBackupManager(
  private val context: Context,
  private val storage: StorageManager,
  private val projects: ProjectManager
) {

  private val resolver = context.contentResolver

  fun exportProjectToUri(
    projectName: String,
    destUri: Uri,
    includeMetadata: Boolean = false,
    onlyPaths: List<String>? = null,
    onProgress: (Int, String) -> Unit
  ): JSONObject {
    val treeUri = storage.getTreeUri() ?: return fail("Storage directory not configured.")
    if (!storage.hasValidAccess()) return fail("Storage permission unavailable.")
    val rootDocId = storage.resolveRootDocId(treeUri) ?: return fail("Root folder missing.")
    val projDir = storage.findChild(treeUri, rootDocId, projectName)
      ?: return fail("Project '$projectName' not found.")
    if (!projDir.isDirectory) return fail("Target is not a project directory.")

    onProgress(5, "Scanning project files...")
    val collected = mutableListOf<Pair<String, DocEntry>>()
    collectFiles(treeUri, projDir.docId, "", collected, includeMetadata, onlyPaths)

    if (collected.isEmpty()) {
      return fail("No files to export.")
    }

    var writtenBytes = 0L
    val result = runCatching {
      resolver.openOutputStream(destUri, "wt")?.use { rawOut ->
        ZipOutputStream(BufferedOutputStream(rawOut)).use { zos ->
          collected.forEachIndexed { idx, (relPath, entry) ->
            val docUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, entry.docId)
            val ze = ZipEntry(relPath)
            if (entry.lastModified > 0L) ze.time = entry.lastModified
            zos.putNextEntry(ze)
            resolver.openInputStream(docUri)?.use { input ->
              val buf = ByteArray(16 * 1024)
              while (true) {
                val r = input.read(buf)
                if (r <= 0) break
                zos.write(buf, 0, r)
                writtenBytes += r
              }
            }
            zos.closeEntry()
            val pct = 10 + (((idx + 1) * 85) / maxOf(1, collected.size))
            onProgress(pct.coerceIn(10, 95), "Packing ${entry.name}...")
          }
          zos.finish()
        }
      } ?: throw IllegalStateException("Could not open destination file for writing.")
    }

    return result.fold(
      onSuccess = {
        onProgress(100, "Export complete!")
        JSONObject()
          .put("ok", true)
          .put("projectName", projectName)
          .put("filesExported", collected.size)
          .put("bytesExported", writtenBytes)
      },
      onFailure = { err -> fail(err.message ?: "ZIP export failed.") }
    )
  }

  fun shareProjectZip(projectName: String, onProgress: (Int, String) -> Unit): JSONObject {
    val treeUri = storage.getTreeUri() ?: return fail("Storage directory not configured.")
    if (!storage.hasValidAccess()) return fail("Storage permission unavailable.")
    val rootDocId = storage.resolveRootDocId(treeUri) ?: return fail("Root folder missing.")
    val projDir = storage.findChild(treeUri, rootDocId, projectName)
      ?: return fail("Project '$projectName' not found.")

    val shareDir = File(context.cacheDir, "exports").apply { mkdirs() }
    val safeFileName = StorageManager.sanitizeFolderName(projectName, "project").replace(" ", "_") + ".zip"
    val tempZip = File(shareDir, safeFileName)

    val collected = mutableListOf<Pair<String, DocEntry>>()
    collectFiles(treeUri, projDir.docId, "", collected, includeMetadata = false, onlyPaths = null)
    if (collected.isEmpty()) return fail("No files to share.")

    val packed = runCatching {
      FileOutputStream(tempZip).use { raw ->
        packEntries(treeUri, collected, raw, onProgress)
      }
    }
    if (packed.isFailure) {
      tempZip.delete()
      return fail(packed.exceptionOrNull()?.message ?: "Could not prepare ZIP for sharing.")
    }

    return runCatching {
      val shareUri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", tempZip)
      val intent = Intent(Intent.ACTION_SEND).apply {
        type = "application/zip"
        putExtra(Intent.EXTRA_STREAM, shareUri)
        putExtra(Intent.EXTRA_SUBJECT, "$projectName — WA Builder Studio")
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      val chooser = Intent.createChooser(intent, "Share $projectName ZIP").apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      context.startActivity(chooser)
      JSONObject().put("ok", true).put("fileName", safeFileName).put("filesExported", collected.size)
    }.getOrElse { err ->
      fail(err.message ?: "Could not open Android share sheet.")
    }
  }

  fun createBackup(projectNames: List<String>?, onProgress: (Int, String) -> Unit): JSONObject {
    val treeUri = storage.getTreeUri() ?: return fail("Storage directory not configured.")
    if (!storage.hasValidAccess()) return fail("Storage permission unavailable.")
    val rootDocId = storage.resolveRootDocId(treeUri) ?: return fail("Root folder missing.")

    val backupsDirId = storage.ensureDirectory(treeUri, rootDocId, BACKUPS_FOLDER_NAME)
      ?: return fail("Could not create '$BACKUPS_FOLDER_NAME' directory.")

    val allProjects = storage.listChildren(treeUri, rootDocId)
      .filter { it.isDirectory && it.name != BACKUPS_FOLDER_NAME }
    val targets = if (projectNames.isNullOrEmpty()) {
      allProjects
    } else {
      allProjects.filter { it.name in projectNames }
    }

    if (targets.isEmpty()) return fail("No projects available to back up.")

    val stamp = SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(Date())
    val label = if (targets.size == 1) StorageManager.sanitizeFolderName(targets[0].name, "project").replace(" ", "_") else "AllProjects_${targets.size}"
    val zipName = "backup_${label}_$stamp.zip"

    val collected = mutableListOf<Pair<String, DocEntry>>()
    for (proj in targets) {
      collectFiles(treeUri, proj.docId, proj.name, collected, includeMetadata = true, onlyPaths = null)
    }
    if (collected.isEmpty()) return fail("Selected project(s) contain no files.")

    val backupDocUri = DocumentsContract.createDocument(
      resolver,
      DocumentsContract.buildDocumentUriUsingTree(treeUri, backupsDirId),
      "application/zip",
      zipName
    ) ?: return fail("Could not create backup file in storage.")

    val digest = MessageDigest.getInstance("SHA-256")
    var byteCount = 0L

    val packRes = runCatching {
      resolver.openOutputStream(backupDocUri, "wt")?.use { rawOut ->
        DigestOutputStream(rawOut, digest).use { dos ->
          byteCount = packEntries(treeUri, collected, dos, onProgress)
        }
      } ?: throw IllegalStateException("Could not write backup file.")
    }

    if (packRes.isFailure) {
      runCatching { DocumentsContract.deleteDocument(resolver, backupDocUri) }
      return fail(packRes.exceptionOrNull()?.message ?: "Backup failed.")
    }

    val checksum = digest.digest().joinToString("") { "%02x".format(it) }.take(16)
    val record = JSONObject().apply {
      put("fileName", zipName)
      put("createdAt", System.currentTimeMillis())
      put("projects", JSONArray(targets.map { it.name }))
      put("projectCount", targets.size)
      put("fileCount", collected.size)
      put("sizeBytes", byteCount)
      put("checksumPrefix", checksum)
    }

    appendBackupManifest(treeUri, backupsDirId, record)
    onProgress(100, "Backup verified & saved!")

    return JSONObject()
      .put("ok", true)
      .put("backup", record)
      .put("location", "${StorageManager.ROOT_FOLDER_NAME}/$BACKUPS_FOLDER_NAME/$zipName")
  }

  fun listBackups(): JSONObject {
    val treeUri = storage.getTreeUri() ?: return JSONObject().put("ok", true).put("backups", JSONArray())
    if (!storage.hasValidAccess()) return JSONObject().put("ok", false).put("error", "Storage access unavailable.")
    val rootDocId = storage.resolveRootDocId(treeUri) ?: return JSONObject().put("ok", true).put("backups", JSONArray())
    val backupsDir = storage.findChild(treeUri, rootDocId, BACKUPS_FOLDER_NAME)
      ?: return JSONObject().put("ok", true).put("backups", JSONArray())

    val manifestMap = readBackupManifest(treeUri, backupsDir.docId)
    val zips = storage.listChildren(treeUri, backupsDir.docId)
      .filter { !it.isDirectory && it.name.lowercase().endsWith(".zip") }
      .sortedByDescending { it.lastModified }

    val arr = JSONArray()
    for (zip in zips) {
      val meta = manifestMap[zip.name]
      arr.put(JSONObject().apply {
        put("fileName", zip.name)
        put("sizeBytes", zip.size)
        put("createdAt", meta?.optLong("createdAt", zip.lastModified) ?: zip.lastModified)
        put("fileCount", meta?.optInt("fileCount", 0) ?: 0)
        put("projectCount", meta?.optInt("projectCount", 0) ?: 0)
        put("projects", meta?.optJSONArray("projects") ?: JSONArray())
        put("checksumPrefix", meta?.optString("checksumPrefix", "") ?: "")
      })
    }
    return JSONObject().put("ok", true).put("backups", arr)
  }

  fun restoreBackup(fileName: String, onProgress: (Int, String) -> Unit): JSONObject {
    if (!StorageManager.isValidEntryName(fileName) || !fileName.lowercase().endsWith(".zip")) {
      return fail("Invalid backup file name.")
    }
    val treeUri = storage.getTreeUri() ?: return fail("Storage directory not configured.")
    if (!storage.hasValidAccess()) return fail("Storage permission unavailable.")
    val rootDocId = storage.resolveRootDocId(treeUri) ?: return fail("Root folder missing.")
    val backupsDir = storage.findChild(treeUri, rootDocId, BACKUPS_FOLDER_NAME)
      ?: return fail("Backups folder not found.")
    val zipEntryDoc = storage.findChild(treeUri, backupsDir.docId, fileName)
      ?: return fail("Backup file '$fileName' not found.")

    val zipUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, zipEntryDoc.docId)
    onProgress(8, "Verifying backup archive...")

    val restoredProjects = linkedSetOf<String>()
    val targetNameMap = mutableMapOf<String, String>()
    var fileCount = 0

    val restoreRes = runCatching {
      resolver.openInputStream(zipUri)?.use { rawIn ->
        ZipInputStream(rawIn).use { zis ->
          while (true) {
            val ze = zis.nextEntry ?: break
            val safe = ze.name.replace('\\', '/').trim('/')
            if (safe.isEmpty() || ze.isDirectory || safe.contains("..") || safe.contains(":") || safe.contains('\u0000')) {
              zis.closeEntry()
              continue
            }
            val segments = safe.split("/").filter { it.isNotBlank() }
            if (segments.size < 2 || segments.any { !StorageManager.isValidEntryName(it) }) {
              zis.closeEntry()
              continue
            }
            val originalProject = segments.first()
            val mappedProject = targetNameMap.getOrPut(originalProject) {
              val unique = projects.ensureUniqueProjectName("$originalProject Restored")
              restoredProjects.add(unique)
              unique
            }
            val projDocId = storage.ensureDirectory(treeUri, rootDocId, mappedProject)
              ?: throw IllegalStateException("Could not create restored folder for $mappedProject")
            val dirSegments = segments.drop(1).dropLast(1)
            val entryFileName = segments.last()
            val parentId = if (dirSegments.isEmpty()) projDocId else {
              storage.ensureNestedDirectory(treeUri, projDocId, dirSegments)
                ?: throw IllegalStateException("Could not create nested folder in $mappedProject")
            }
            storage.copyStreamToFile(treeUri, parentId, entryFileName, zis, StorageManager.guessMimeType(entryFileName))
            fileCount++
            onProgress((15 + (fileCount * 2)).coerceAtMost(94), "Restoring $entryFileName...")
            zis.closeEntry()
          }
        }
      } ?: throw IllegalStateException("Could not open backup archive.")
    }

    if (restoreRes.isFailure) {
      return fail(restoreRes.exceptionOrNull()?.message ?: "Restore failed.")
    }
    if (fileCount == 0) {
      return fail("Backup archive appears empty or invalid.")
    }

    onProgress(100, "Backup restored!")
    return JSONObject()
      .put("ok", true)
      .put("filesRestored", fileCount)
      .put("restoredProjects", JSONArray(restoredProjects.toList()))
  }

  fun deleteBackup(fileName: String): JSONObject {
    if (!StorageManager.isValidEntryName(fileName)) return fail("Invalid backup name.")
    val treeUri = storage.getTreeUri() ?: return fail("Storage unavailable.")
    val rootDocId = storage.resolveRootDocId(treeUri) ?: return fail("Root folder missing.")
    val backupsDir = storage.findChild(treeUri, rootDocId, BACKUPS_FOLDER_NAME)
      ?: return fail("Backups folder missing.")
    val target = storage.findChild(treeUri, backupsDir.docId, fileName)
      ?: return fail("Backup file not found.")
    val ok = storage.deleteEntry(treeUri, target.docId)
    return if (ok) JSONObject().put("ok", true) else fail("Could not delete backup.")
  }

  private fun packEntries(
    treeUri: Uri,
    collected: List<Pair<String, DocEntry>>,
    targetOut: OutputStream,
    onProgress: (Int, String) -> Unit
  ): Long {
    var total = 0L
    ZipOutputStream(BufferedOutputStream(targetOut)).use { zos ->
      collected.forEachIndexed { idx, (relPath, entry) ->
        val docUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, entry.docId)
        val ze = ZipEntry(relPath)
        if (entry.lastModified > 0L) ze.time = entry.lastModified
        zos.putNextEntry(ze)
        resolver.openInputStream(docUri)?.use { input ->
          val buf = ByteArray(16 * 1024)
          while (true) {
            val r = input.read(buf)
            if (r <= 0) break
            zos.write(buf, 0, r)
            total += r
          }
        }
        zos.closeEntry()
        val pct = 10 + (((idx + 1) * 84) / maxOf(1, collected.size))
        onProgress(pct.coerceIn(10, 94), "Packing ${entry.name}...")
      }
      zos.finish()
    }
    return total
  }

  private fun collectFiles(
    treeUri: Uri,
    dirDocId: String,
    prefix: String,
    out: MutableList<Pair<String, DocEntry>>,
    includeMetadata: Boolean,
    onlyPaths: List<String>?
  ) {
    val children = storage.listChildren(treeUri, dirDocId)
    for (entry in children) {
      if (!StorageManager.isValidEntryName(entry.name)) continue
      if (!includeMetadata && prefix.isEmpty() && entry.name == "project.json") continue
      val rel = if (prefix.isEmpty()) entry.name else "$prefix/${entry.name}"
      if (entry.isDirectory) {
        collectFiles(treeUri, entry.docId, rel, out, includeMetadata, onlyPaths)
      } else {
        if (onlyPaths == null || onlyPaths.isEmpty() || onlyPaths.any { rel == it || rel.startsWith("$it/") }) {
          out.add(rel to entry)
        }
      }
    }
  }

  private fun readBackupManifest(treeUri: Uri, backupsDirId: String): Map<String, JSONObject> {
    val manifest = storage.findChild(treeUri, backupsDirId, MANIFEST_FILE) ?: return emptyMap()
    val raw = storage.readTextFile(treeUri, manifest.docId, 512 * 1024) ?: return emptyMap()
    val map = mutableMapOf<String, JSONObject>()
    runCatching {
      val arr = JSONArray(raw)
      for (i in 0 until arr.length()) {
        val obj = arr.optJSONObject(i) ?: continue
        val key = obj.optString("fileName", "")
        if (key.isNotBlank()) map[key] = obj
      }
    }
    return map
  }

  private fun appendBackupManifest(treeUri: Uri, backupsDirId: String, record: JSONObject) {
    val existing = readBackupManifest(treeUri, backupsDirId).toMutableMap()
    existing[record.optString("fileName")] = record
    val arr = JSONArray()
    existing.values.sortedByDescending { it.optLong("createdAt", 0L) }.forEach { arr.put(it) }
    storage.writeTextFile(treeUri, backupsDirId, MANIFEST_FILE, arr.toString(2), "application/json")
  }

  private fun fail(msg: String): JSONObject = JSONObject().put("ok", false).put("error", msg)

  companion object {
    const val BACKUPS_FOLDER_NAME = "_Backups"
    private const val MANIFEST_FILE = "backup_history.json"
  }
}
