package com.wabuilder.studio

import android.net.Uri
import android.provider.DocumentsContract
import org.json.JSONArray
import org.json.JSONObject
import java.nio.charset.StandardCharsets
import java.util.regex.Pattern

class SearchManager(private val storage: StorageManager) {

  fun searchProject(
    projectName: String,
    query: String,
    searchNames: Boolean = true,
    searchContents: Boolean = true,
    caseSensitive: Boolean = false,
    wholeWord: Boolean = false,
    folderFilter: String = ""
  ): JSONObject {
    val trimmed = query.trim()
    if (trimmed.isEmpty()) {
      return JSONObject().put("ok", true).put("results", JSONArray()).put("totalMatches", 0)
    }
    if (!StorageManager.isValidEntryName(projectName)) {
      return JSONObject().put("ok", false).put("error", "Invalid project name.")
    }
    val treeUri = storage.getTreeUri() ?: return JSONObject().put("ok", false).put("error", "Storage unavailable.")
    if (!storage.hasValidAccess()) return JSONObject().put("ok", false).put("error", "Storage access lost.")
    val rootDocId = storage.resolveRootDocId(treeUri) ?: return JSONObject().put("ok", false).put("error", "Root folder missing.")
    val projDir = storage.findChild(treeUri, rootDocId, projectName)
      ?: return JSONObject().put("ok", false).put("error", "Project '$projectName' not found.")

    val patternFlags = if (caseSensitive) 0 else Pattern.CASE_INSENSITIVE
    val regexStr = if (wholeWord) "\\b${Pattern.quote(trimmed)}\\b" else Pattern.quote(trimmed)
    val pattern = Pattern.compile(regexStr, patternFlags)

    val normFilter = folderFilter.trim().trim('/')
    val results = JSONArray()
    var matchCount = 0

    fun scan(dirId: String, prefix: String) {
      if (matchCount >= MAX_TOTAL_MATCHES) return
      val children = storage.listChildren(treeUri, dirId)
      for (entry in children) {
        if (matchCount >= MAX_TOTAL_MATCHES) return
        if (!StorageManager.isValidEntryName(entry.name)) continue
        val rel = if (prefix.isEmpty()) entry.name else "$prefix/${entry.name}"
        if (entry.isDirectory) {
          scan(entry.docId, rel)
          continue
        }
        if (normFilter.isNotEmpty() && rel != normFilter && !rel.startsWith("$normFilter/")) continue

        if (searchNames && pattern.matcher(entry.name).find()) {
          results.put(JSONObject().apply {
            put("type", "file")
            put("path", rel)
            put("name", entry.name)
            put("line", 1)
            put("preview", rel)
          })
          matchCount++
        }

        if (!searchContents) continue
        val ext = entry.name.substringAfterLast('.', "").lowercase()
        if (ext in BINARY_EXTENSIONS || entry.size > MAX_SEARCH_FILE_BYTES) continue

        val docUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, entry.docId)
        val rawBytes = storage.readTextFileBytesSafe(docUri, MAX_SEARCH_FILE_BYTES) ?: continue
        val text = String(rawBytes, StandardCharsets.UTF_8)
        val lines = text.split('\n')
        var fileHits = 0
        for (idx in lines.indices) {
          if (matchCount >= MAX_TOTAL_MATCHES || fileHits >= MAX_HITS_PER_FILE) break
          val lineText = lines[idx]
          if (pattern.matcher(lineText).find()) {
            results.put(JSONObject().apply {
              put("type", "content")
              put("path", rel)
              put("name", entry.name)
              put("line", idx + 1)
              put("preview", lineText.trim().take(180))
            })
            fileHits++
            matchCount++
          }
        }
      }
    }

    scan(projDir.docId, "")
    return JSONObject()
      .put("ok", true)
      .put("query", trimmed)
      .put("results", results)
      .put("totalMatches", matchCount)
      .put("capped", matchCount >= MAX_TOTAL_MATCHES)
  }

  fun auditStaticSite(projectName: String, outputFolder: String = ""): JSONObject {
    if (!StorageManager.isValidEntryName(projectName)) {
      return JSONObject().put("ok", false).put("error", "Invalid project name.")
    }
    val treeUri = storage.getTreeUri() ?: return JSONObject().put("ok", false).put("error", "Storage unavailable.")
    val rootDocId = storage.resolveRootDocId(treeUri) ?: return JSONObject().put("ok", false).put("error", "Root missing.")
    val projDir = storage.findChild(treeUri, rootDocId, projectName)
      ?: return JSONObject().put("ok", false).put("error", "Project not found.")

    var targetDocId = projDir.docId
    val cleanSub = outputFolder.trim().trim('/')
    if (cleanSub.isNotEmpty()) {
      for (seg in cleanSub.split('/')) {
        if (!StorageManager.isValidEntryName(seg)) return JSONObject().put("ok", false).put("error", "Invalid output folder.")
        val found = storage.findChild(treeUri, targetDocId, seg)
          ?: return JSONObject().put("ok", false).put("error", "Output folder '$cleanSub' does not exist.")
        if (!found.isDirectory) return JSONObject().put("ok", false).put("error", "'$cleanSub' is not a folder.")
        targetDocId = found.docId
      }
    }

    val allFiles = mutableMapOf<String, DocEntry>()
    var totalBytes = 0L
    var phpCount = 0

    fun walk(dirId: String, prefix: String) {
      for (entry in storage.listChildren(treeUri, dirId)) {
        val rel = if (prefix.isEmpty()) entry.name else "$prefix/${entry.name}"
        if (entry.isDirectory) walk(entry.docId, rel)
        else {
          if (rel == "project.json") continue
          allFiles[rel.lowercase()] = entry
          totalBytes += entry.size
          if (entry.name.lowercase().endsWith(".php")) phpCount++
        }
      }
    }
    walk(targetDocId, "")

    val hasIndexHtml = allFiles.containsKey("index.html") || allFiles.containsKey("index.htm")
    val missingRefs = JSONArray()
    val absoluteRefs = JSONArray()

    // Check href/src relative paths in HTML files
    val refPattern = Pattern.compile("(?:href|src)\\s*=\\s*[\"']([^\"'#?]+)[\"']", Pattern.CASE_INSENSITIVE)
    allFiles.filterKeys { it.endsWith(".html") || it.endsWith(".htm") }.forEach { (htmlPath, entry) ->
      val docUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, entry.docId)
      val raw = storage.readTextFileBytesSafe(docUri, 512 * 1024) ?: return@forEach
      val html = String(raw, StandardCharsets.UTF_8)
      val htmlDir = htmlPath.substringBeforeLast('/', "")
      val m = refPattern.matcher(html)
      while (m.find()) {
        val ref = m.group(1)?.trim() ?: continue
        if (ref.startsWith("http://") || ref.startsWith("https://") || ref.startsWith("data:") || ref.startsWith("mailto:") || ref.startsWith("tel:") || ref.startsWith("//")) continue
        if (ref.startsWith("/")) {
          if (absoluteRefs.length() < 12) absoluteRefs.put("$htmlPath → $ref")
          continue
        }
        val resolved = resolveRelativePath(htmlDir, ref).lowercase()
        if (resolved.isNotEmpty() && !allFiles.containsKey(resolved)) {
          if (missingRefs.length() < 16) missingRefs.put("$htmlPath → $ref")
        }
      }
    }

    return JSONObject().apply {
      put("ok", true)
      put("projectName", projectName)
      put("outputFolder", cleanSub)
      put("fileCount", allFiles.size)
      put("totalBytes", totalBytes)
      put("hasIndexHtml", hasIndexHtml)
      put("phpFileCount", phpCount)
      put("missingRefs", missingRefs)
      put("absoluteRefs", absoluteRefs)
    }
  }

  private fun resolveRelativePath(baseDir: String, rel: String): String {
    val stack = ArrayDeque<String>()
    if (baseDir.isNotEmpty()) baseDir.split('/').filter { it.isNotBlank() }.forEach { stack.addLast(it) }
    for (part in rel.replace('\\', '/').split('/')) {
      when {
        part.isEmpty() || part == "." -> {}
        part == ".." -> if (stack.isNotEmpty()) stack.removeLast()
        else -> stack.addLast(part)
      }
    }
    return stack.joinToString("/")
  }

  companion object {
    private const val MAX_TOTAL_MATCHES = 180
    private const val MAX_HITS_PER_FILE = 20
    private const val MAX_SEARCH_FILE_BYTES = 2 * 1024 * 1024
    private val BINARY_EXTENSIONS = setOf(
      "png", "jpg", "jpeg", "gif", "webp", "ico", "bmp", "zip", "pdf",
      "mp3", "mp4", "webm", "ogg", "woff", "woff2", "ttf", "otf", "eot"
    )
  }
}
