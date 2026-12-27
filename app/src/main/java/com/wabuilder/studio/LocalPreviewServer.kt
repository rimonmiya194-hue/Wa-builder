package com.wabuilder.studio

import android.net.Uri
import android.provider.DocumentsContract
import org.json.JSONObject
import java.io.BufferedOutputStream
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.InetAddress
import java.net.ServerSocket
import java.net.Socket
import java.net.URLDecoder
import java.nio.charset.StandardCharsets
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

class LocalPreviewServer(private val storage: StorageManager) {

  private val running = AtomicBoolean(false)
  private var serverSocket: ServerSocket? = null
  private val executor = Executors.newCachedThreadPool()

  @Volatile var activeProject: String = ""
    private set
  @Volatile var activePort: Int = 0
    private set
  @Volatile var lastError: String = ""
    private set
  @Volatile var phpSupported: Boolean = false
    private set

  fun isRunning(): Boolean = running.get() && serverSocket?.isClosed == false

  fun start(projectName: String, preferredPort: Int = 0): JSONObject {
    if (!StorageManager.isValidEntryName(projectName)) {
      return errorJson("Invalid project name.")
    }
    if (!storage.hasValidAccess()) {
      return errorJson("Storage permission is unavailable. Please select your WA Builder Project folder.")
    }

    val treeUri = storage.getTreeUri() ?: return errorJson("Storage directory not configured.")
    val rootDocId = storage.resolveRootDocId(treeUri) ?: return errorJson("Root folder missing.")
    val projDir = storage.findChild(treeUri, rootDocId, projectName)
    if (projDir == null || !projDir.isDirectory) {
      return errorJson("Project '$projectName' was not found.")
    }

    // Reuse if already serving same project and port matches (or preferredPort == 0)
    if (isRunning() && activeProject == projectName && (preferredPort == 0 || preferredPort == activePort)) {
      return statusJson().put("ok", true)
    }

    stop()

    val candidatePorts = if (preferredPort in 1024..65535) {
      listOf(preferredPort, 8080, 8088, 3000, 5500, 0)
    } else {
      listOf(8080, 8088, 3000, 5500, 0)
    }

    var bound: ServerSocket? = null
    var bindFailure: String? = null
    val loopback = InetAddress.getByName("127.0.0.1")

    for (port in candidatePorts) {
      try {
        bound = ServerSocket(port, 32, loopback)
        break
      } catch (e: Exception) {
        bindFailure = e.message
      }
    }

    if (bound == null) {
      lastError = bindFailure ?: "Unable to bind a localhost port."
      return errorJson("Could not start preview server: $lastError")
    }

    serverSocket = bound
    activePort = bound.localPort
    activeProject = projectName
    lastError = ""
    running.set(true)

    executor.execute { acceptLoop(bound) }
    return statusJson().put("ok", true)
  }

  fun stop(): JSONObject {
    running.set(false)
    runCatching { serverSocket?.close() }
    serverSocket = null
    activePort = 0
    return statusJson().put("ok", true)
  }

  fun statusJson(): JSONObject {
    val isUp = isRunning()
    return JSONObject().apply {
      put("running", isUp)
      put("host", "127.0.0.1")
      put("port", if (isUp) activePort else 0)
      put("projectName", if (isUp) activeProject else "")
      put("url", if (isUp) "http://127.0.0.1:$activePort/" else "")
      put("lastError", lastError)
      put("phpSupported", phpSupported)
      put("phpNote", "Offline PHP runtime execution is not bundled on Android; PHP files can be edited and syntax-highlighted, and static HTML/CSS/JS/assets are served locally.")
    }
  }

  fun getBaseUrl(): String = if (isRunning()) "http://127.0.0.1:$activePort/" else ""

  private fun acceptLoop(socket: ServerSocket) {
    while (running.get() && !socket.isClosed) {
      val client = try {
        socket.accept()
      } catch (_: Exception) {
        break
      }
      executor.execute { handleClient(client) }
    }
    running.set(false)
  }

  private fun handleClient(socket: Socket) {
    socket.use { sock ->
      runCatching {
        sock.soTimeout = 10_000
        val reader = BufferedReader(InputStreamReader(sock.getInputStream(), StandardCharsets.US_ASCII))
        val requestLine = reader.readLine() ?: return
        val parts = requestLine.split(" ")
        if (parts.size < 2) {
          sendSimpleResponse(sock, 400, "Bad Request", "text/plain", "Invalid HTTP request".toByteArray())
          return
        }
        val method = parts[0].uppercase()
        if (method != "GET" && method != "HEAD") {
          sendSimpleResponse(sock, 405, "Method Not Allowed", "text/plain", "Only GET and HEAD are supported".toByteArray())
          return
        }
        val rawTarget = parts[1].substringBefore("?").substringBefore("#")
        // Consume remaining headers
        while (true) {
          val line = reader.readLine() ?: break
          if (line.isEmpty()) break
        }

        val decodedPath = runCatching { URLDecoder.decode(rawTarget, StandardCharsets.UTF_8.name()) }.getOrDefault(rawTarget)
        servePath(sock, decodedPath, headOnly = method == "HEAD")
      }
    }
  }

  private fun servePath(socket: Socket, decodedPath: String, headOnly: Boolean) {
    val cleanPath = decodedPath.replace('\\', '/')
    if (cleanPath.contains('\u0000') || cleanPath.contains("..")) {
      sendSimpleResponse(socket, 403, "Forbidden", "text/html; charset=utf-8", htmlError("403 Forbidden", "Path traversal blocked."))
      return
    }

    val treeUri = storage.getTreeUri()
    val rootDocId = treeUri?.let { storage.resolveRootDocId(it) }
    if (treeUri == null || rootDocId == null || activeProject.isBlank()) {
      sendSimpleResponse(socket, 503, "Service Unavailable", "text/html; charset=utf-8", htmlError("Storage Unavailable", "Please reconnect your WA Builder Project folder."))
      return
    }

    val projDir = storage.findChild(treeUri, rootDocId, activeProject)
    if (projDir == null || !projDir.isDirectory) {
      sendSimpleResponse(socket, 404, "Not Found", "text/html; charset=utf-8", htmlError("Project Not Found", "Could not find project '$activeProject'."))
      return
    }

    val segments = cleanPath.trim('/').split("/").filter { it.isNotBlank() }
    if (segments.any { !StorageManager.isValidEntryName(it) }) {
      sendSimpleResponse(socket, 400, "Bad Request", "text/html; charset=utf-8", htmlError("400 Bad Request", "Invalid resource path."))
      return
    }

    var targetEntry: DocEntry? = if (segments.isEmpty()) projDir else null
    if (segments.isNotEmpty()) {
      var curId = projDir.docId
      for (seg in segments) {
        val next = storage.findChild(treeUri, curId, seg)
        if (next == null) {
          targetEntry = null
          break
        }
        targetEntry = next
        curId = next.docId
      }
    }

    if (targetEntry != null && targetEntry.isDirectory) {
      targetEntry = storage.findChild(treeUri, targetEntry.docId, "index.html")
        ?: storage.findChild(treeUri, targetEntry.docId, "index.htm")
    }

    if (targetEntry == null) {
      val missing = escapeHtml(cleanPath.ifBlank { "/index.html" })
      sendSimpleResponse(
        socket,
        404,
        "Not Found",
        "text/html; charset=utf-8",
        htmlError("404 — File Not Found", "Could not locate <code>$missing</code> inside <strong>${escapeHtml(activeProject)}</strong>.")
      )
      return
    }

    val ext = targetEntry.name.substringAfterLast('.', "").lowercase()
    if (ext == "php") {
      sendSimpleResponse(
        socket,
        501,
        "Not Implemented",
        "text/html; charset=utf-8",
        htmlError(
          "PHP Runtime Not Supported Offline",
          "WA Builder Studio edits and highlights <code>.php</code> files offline, but does not bundle a PHP execution runtime on Android."
        )
      )
      return
    }

    val docUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, targetEntry.docId)
    val bytes = storage.readTextFileBytesSafe(docUri, MAX_SERVE_BYTES)
    if (bytes == null) {
      sendSimpleResponse(socket, 500, "Internal Server Error", "text/html; charset=utf-8", htmlError("Read Error", "Could not read file from storage."))
      return
    }

    val mime = StorageManager.guessMimeType(targetEntry.name)
    val contentType = if (mime.startsWith("text/") || mime == "application/javascript" || mime == "application/json" || mime == "application/xml") {
      "$mime; charset=utf-8"
    } else {
      mime
    }

    val out = BufferedOutputStream(socket.getOutputStream())
    val header = buildString {
      append("HTTP/1.1 200 OK\r\n")
      append("Content-Type: $contentType\r\n")
      append("Content-Length: ${bytes.size}\r\n")
      append("Cache-Control: no-store, no-cache, must-revalidate\r\n")
      append("X-Content-Type-Options: nosniff\r\n")
      append("Connection: close\r\n\r\n")
    }
    out.write(header.toByteArray(StandardCharsets.US_ASCII))
    if (!headOnly) {
      out.write(bytes)
    }
    out.flush()
  }

  private fun sendSimpleResponse(socket: Socket, code: Int, statusText: String, contentType: String, body: ByteArray) {
    val out = BufferedOutputStream(socket.getOutputStream())
    val header = buildString {
      append("HTTP/1.1 $code $statusText\r\n")
      append("Content-Type: $contentType\r\n")
      append("Content-Length: ${body.size}\r\n")
      append("Cache-Control: no-store\r\n")
      append("Connection: close\r\n\r\n")
    }
    out.write(header.toByteArray(StandardCharsets.US_ASCII))
    out.write(body)
    out.flush()
  }

  private fun htmlError(title: String, detail: String): ByteArray {
    return """<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>$title</title>
<style>body{font-family:system-ui,-apple-system,sans-serif;background:#f8fafc;color:#0f172a;padding:32px 20px;line-height:1.5}
.card{max-width:460px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:22px;box-shadow:0 8px 24px rgba(15,23,42,.06)}
h1{font-size:18px;margin:0 0 8px;color:#dc2626}p{margin:0;font-size:14px;color:#475569}code{background:#f1f5f9;padding:2px 6px;border-radius:5px;font-size:13px}</style>
</head><body><div class="card"><h1>$title</h1><p>$detail</p></div></body></html>""".toByteArray(StandardCharsets.UTF_8)
  }

  private fun escapeHtml(raw: String): String = raw
    .replace("&", "&amp;")
    .replace("<", "&lt;")
    .replace(">", "&gt;")
    .replace("\"", "&quot;")

  private fun errorJson(message: String): JSONObject = statusJson().put("ok", false).put("error", message)

  companion object {
    private const val MAX_SERVE_BYTES = 25 * 1024 * 1024
  }
}
