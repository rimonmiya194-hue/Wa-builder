package com.wabuilder.studio

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.provider.DocumentsContract
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.charset.StandardCharsets
import java.util.zip.ZipFile
import java.util.zip.ZipInputStream

/**
 * Orchestrates building a genuine, cryptographically signed (v1 + v2),
 * installable Android WebView wrapper APK from a SAF web project.
 */
class ApkBuilder(
  private val context: Context,
  private val storage: StorageManager
) {

  data class BuildOptions(
    val projectName: String,
    val appName: String,
    val packageName: String,
    val versionName: String,
    val versionCode: Int,
    val homepage: String,
    val titleBarColor: String,
    val orientation: String,
    val fullscreen: Boolean,
    val hideTitleBar: Boolean,
    val allowLongPress: Boolean,
    val showLoading: Boolean,
    val allowZoom: Boolean,
    val pcMode: Boolean,
    val allowAutoplay: Boolean,
    val allowCamera: Boolean,
    val allowMicrophone: Boolean
  )

  private val builtDir: File
    get() = File(context.cacheDir, "built_apks").apply { mkdirs() }

  fun getBuiltApkFile(apkFileName: String): File? {
    val clean = StorageManager.sanitizeFolderName(apkFileName.removeSuffix(".apk"), "")
    if (clean.isBlank()) return null
    val f = File(builtDir, "$clean.apk")
    return if (f.exists() && f.isFile && f.length() > 0L) f else null
  }

  fun listBuiltApks(): JSONObject {
    return runCatching {
      val items = builtDir.listFiles()
        ?.filter { it.isFile && it.name.endsWith(".apk", ignoreCase = true) && it.length() > 0L }
        ?.sortedByDescending { it.lastModified() }
        ?: emptyList()
      val arr = JSONArray()
      for (f in items) {
        val hasV2 = runCatching { ApkSigner.containsV2SigBlock(f.readBytes()) }.getOrDefault(false)
        arr.put(
          JSONObject().apply {
            put("fileName", f.name)
            put("sizeBytes", f.length())
            put("createdAt", f.lastModified())
            put("signedV2", hasV2)
          }
        )
      }
      JSONObject().put("ok", true).put("apks", arr)
    }.getOrElse { err ->
      JSONObject().put("ok", false).put("error", err.message ?: "Failed to list built APKs.")
    }
  }

  fun deleteBuiltApk(apkFileName: String): JSONObject {
    val f = getBuiltApkFile(apkFileName)
      ?: return JSONObject().put("ok", false).put("error", "APK file not found.")
    return if (f.delete()) {
      JSONObject().put("ok", true).put("fileName", f.name)
    } else {
      JSONObject().put("ok", false).put("error", "Could not delete APK file.")
    }
  }

  fun buildApk(
    opts: BuildOptions,
    onProgress: (percent: Int, message: String) -> Unit
  ): JSONObject {
    return runCatching {
      onProgress(5, "Validating APK configuration...")
      val appName = opts.appName.trim().ifBlank { opts.projectName }.take(40)
      val pkgName = normalizeAndValidatePackageName(opts.packageName)
        ?: return JSONObject()
          .put("ok", false)
          .put("error", "Invalid Package ID. Use lowercase letters, numbers, and dots (e.g. com.example.myapp).")
      val versionName = opts.versionName.trim().ifBlank { "1.0.0" }.take(24)
      val versionCode = opts.versionCode.coerceIn(1, 2_000_000_000)
      val homepage = opts.homepage.trim().removePrefix("/").ifBlank { "index.html" }

      val treeUri = storage.getTreeUri()
        ?: return JSONObject().put("ok", false).put("error", "Project storage is not configured.")
      if (!storage.hasValidAccess()) {
        return JSONObject().put("ok", false).put("error", "Project storage permission is unavailable.")
      }
      val rootDocId = storage.resolveRootDocId(treeUri)
        ?: return JSONObject().put("ok", false).put("error", "Could not resolve WA Builder Project folder.")
      val projectDir = storage.findChild(treeUri, rootDocId, opts.projectName)
        ?: return JSONObject().put("ok", false).put("error", "Project '${opts.projectName}' not found.")
      if (!projectDir.isDirectory) {
        return JSONObject().put("ok", false).put("error", "Selected project is not a directory.")
      }

      onProgress(15, "Loading Android WebView wrapper template...")
      val baseTemplateBytes = context.assets.open(TEMPLATE_ASSET_PATH).use { it.readBytes() }
      val entriesByName = linkedMapOf<String, ApkSigner.ApkZipEntry>()
      ZipInputStream(ByteArrayInputStream(baseTemplateBytes)).use { zis ->
        while (true) {
          val entry = zis.nextEntry ?: break
          if (entry.isDirectory) continue
          val name = entry.name
          // Skip template placeholder www files and old META-INF signatures
          if (name.startsWith("assets/www/") || name.startsWith("META-INF/")) continue
          val bytes = zis.readBytes()
          entriesByName[name] = ApkSigner.ApkZipEntry(
            name = name,
            bytes = bytes,
            stored = (name == "resources.arsc")
          )
        }
      }

      val manifestRaw = entriesByName["AndroidManifest.xml"]?.bytes
        ?: return JSONObject().put("ok", false).put("error", "Base template is missing AndroidManifest.xml.")

      onProgress(28, "Patching binary AndroidManifest.xml...")
      val patchedManifest = AxmlPatcher.patchManifest(
        original = manifestRaw,
        replacements = mapOf(
          TEMPLATE_PACKAGE to pkgName,
          TEMPLATE_LABEL to appName,
          TEMPLATE_VERSION_NAME to versionName
        ),
        newVersionCode = versionCode
      )
      entriesByName["AndroidManifest.xml"] = ApkSigner.ApkZipEntry(
        name = "AndroidManifest.xml",
        bytes = patchedManifest,
        stored = false
      )

      onProgress(40, "Writing runtime WebView configuration...")
      val wwwConfig = JSONObject().apply {
        put("appName", appName)
        put("homepage", homepage)
        put("titleBarColor", normalizeHexColor(opts.titleBarColor, "#0A162C"))
        put("orientation", opts.orientation.ifBlank { "auto" })
        put("fullscreen", opts.fullscreen)
        put("hideTitleBar", opts.hideTitleBar)
        put("allowLongPress", opts.allowLongPress)
        put("showLoading", opts.showLoading)
        put("allowZoom", opts.allowZoom)
        put("pcMode", opts.pcMode)
        put("allowAutoplay", opts.allowAutoplay)
        put("allowCamera", opts.allowCamera)
        put("allowMicrophone", opts.allowMicrophone)
      }
      entriesByName["assets/www_config.json"] = ApkSigner.ApkZipEntry(
        name = "assets/www_config.json",
        bytes = wwwConfig.toString(2).toByteArray(StandardCharsets.UTF_8),
        stored = false
      )

      onProgress(52, "Collecting web project assets...")
      val projectFiles = ArrayList<Pair<String, ByteArray>>()
      collectProjectFiles(treeUri, projectDir.docId, "", projectFiles)

      var iconSourceBytes: ByteArray? = null
      for ((relPath, bytes) in projectFiles) {
        if (relPath.equals("app-icon.png", ignoreCase = true) ||
          (iconSourceBytes == null && relPath.equals("icon.png", ignoreCase = true))
        ) {
          iconSourceBytes = bytes
        }
        entriesByName["assets/www/$relPath"] = ApkSigner.ApkZipEntry(
          name = "assets/www/$relPath",
          bytes = bytes,
          stored = false
        )
      }

      if (iconSourceBytes != null) {
        onProgress(64, "Generating launcher icons for all densities...")
        applyCustomIcons(iconSourceBytes, entriesByName)
      } else {
        onProgress(64, "Using default launcher icon...")
      }

      onProgress(74, "Signing APK (v1 JAR + APK Signature Scheme v2)...")
      val signingDir = File(context.filesDir, "wa_signing")
      val identity = ApkSigner.loadOrCreateIdentity(signingDir)
      val signed = ApkSigner.buildAndSignApk(entriesByName.values.toList(), identity)

      onProgress(86, "Writing signed APK package...")
      val safeBase = StorageManager.sanitizeFolderName(appName, "WAApp").replace(" ", "_")
      val apkFileName = "${safeBase}_v${versionName.replace(Regex("[^a-zA-Z0-9._-]"), "_")}.apk"
      val outFile = File(builtDir, apkFileName)
      outFile.writeBytes(signed.apkBytes)

      onProgress(94, "Verifying APK integrity and signatures...")
      val verification = verifyBuiltApk(outFile, signed.apkBytes, homepage)

      onProgress(100, if (verification.optBoolean("valid")) "APK build & verification complete." else "APK written with warnings.")

      JSONObject().apply {
        put("ok", verification.optBoolean("valid"))
        put("apkFileName", apkFileName)
        put("sizeBytes", outFile.length())
        put("appName", appName)
        put("packageName", pkgName)
        put("versionName", versionName)
        put("versionCode", versionCode)
        put("homepage", homepage)
        put("filesBundled", projectFiles.size)
        put("customIconApplied", iconSourceBytes != null)
        put("certSha256", signed.certSha256)
        put("signedV1", signed.signedV1)
        put("signedV2", signed.signedV2)
        put("verified", verification.optBoolean("valid"))
        put("verification", verification)
        if (!verification.optBoolean("valid")) {
          put("error", "APK verification failed: ${verification.optJSONArray("issues")}")
        }
      }
    }.getOrElse { err ->
      JSONObject()
        .put("ok", false)
        .put("error", err.message ?: "APK build failed unexpectedly.")
    }
  }

  fun exportBuiltApkToUri(apkFileName: String, destUri: Uri): JSONObject {
    val file = getBuiltApkFile(apkFileName)
      ?: return JSONObject().put("ok", false).put("error", "Built APK file not found. Build again first.")
    return runCatching {
      context.contentResolver.openOutputStream(destUri, "wt")?.use { out ->
        file.inputStream().use { input -> input.copyTo(out) }
        out.flush()
      } ?: return JSONObject().put("ok", false).put("error", "Could not open destination URI.")
      JSONObject()
        .put("ok", true)
        .put("apkFileName", file.name)
        .put("sizeBytes", file.length())
    }.getOrElse { err ->
      JSONObject().put("ok", false).put("error", err.message ?: "Failed to save APK.")
    }
  }

  private fun collectProjectFiles(
    treeUri: Uri,
    parentDocId: String,
    relPrefix: String,
    out: MutableList<Pair<String, ByteArray>>
  ) {
    val children = storage.listChildren(treeUri, parentDocId)
    for (entry in children) {
      val name = entry.name
      if (name.startsWith(".git") || name == "_Backups") continue
      if (relPrefix.isEmpty() && (name == "project.json" || name == "app-config.json")) continue
      if (name.endsWith(".apk", ignoreCase = true)) continue
      val relPath = if (relPrefix.isEmpty()) name else "$relPrefix/$name"
      if (entry.isDirectory) {
        collectProjectFiles(treeUri, entry.docId, relPath, out)
      } else {
        val docUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, entry.docId)
        val bytes = storage.readTextFileBytesSafe(docUri, MAX_ASSET_BYTES) ?: continue
        out.add(relPath to bytes)
      }
    }
  }

  private fun applyCustomIcons(
    rawIconBytes: ByteArray,
    entriesByName: MutableMap<String, ApkSigner.ApkZipEntry>
  ) {
    val decoded = BitmapFactory.decodeByteArray(rawIconBytes, 0, rawIconBytes.size) ?: return
    try {
      for ((entryPath, sizePx) in ICON_DENSITIES) {
        val scaled = Bitmap.createScaledBitmap(decoded, sizePx, sizePx, true)
        val pngOut = ByteArrayOutputStream()
        scaled.compress(Bitmap.CompressFormat.PNG, 100, pngOut)
        if (scaled != decoded) scaled.recycle()
        entriesByName[entryPath] = ApkSigner.ApkZipEntry(
          name = entryPath,
          bytes = pngOut.toByteArray(),
          stored = false
        )
      }
    } finally {
      decoded.recycle()
    }
  }

  private fun verifyBuiltApk(file: File, apkBytes: ByteArray, homepage: String): JSONObject {
    val issues = JSONArray()
    var hasManifest = false
    var hasDex = false
    var hasArsc = false
    var hasHomepage = false
    var hasV1Rsa = false
    var arscStored = false

    runCatching {
      ZipFile(file).use { zf ->
        val manifestEntry = zf.getEntry("AndroidManifest.xml")
        if (manifestEntry != null) {
          val mBytes = zf.getInputStream(manifestEntry).use { it.readBytes() }
          if (mBytes.size >= 8) {
            val type = ByteBuffer.wrap(mBytes).order(ByteOrder.LITTLE_ENDIAN).getShort(0).toInt() and 0xFFFF
            hasManifest = (type == 0x0003)
          }
        }
        val dexEntry = zf.getEntry("classes.dex")
        if (dexEntry != null) {
          val dBytes = zf.getInputStream(dexEntry).use { it.readBytes() }
          hasDex = dBytes.size >= 4 && dBytes[0] == 'd'.code.toByte() &&
            dBytes[1] == 'e'.code.toByte() && dBytes[2] == 'x'.code.toByte()
        }
        val arscEntry = zf.getEntry("resources.arsc")
        if (arscEntry != null) {
          hasArsc = true
          arscStored = (arscEntry.method == java.util.zip.ZipEntry.STORED)
        }
        hasHomepage = homepage.startsWith("http://") || homepage.startsWith("https://") ||
          zf.getEntry("assets/www/$homepage") != null
        hasV1Rsa = zf.getEntry("META-INF/WAKEY.RSA") != null &&
          zf.getEntry("META-INF/MANIFEST.MF") != null &&
          zf.getEntry("META-INF/WAKEY.SF") != null
      }
    }.onFailure {
      issues.put("Corrupt ZIP container: ${it.message}")
    }

    val hasV2Block = ApkSigner.containsV2SigBlock(apkBytes)

    if (!hasManifest) issues.put("Missing or invalid binary AndroidManifest.xml")
    if (!hasDex) issues.put("Missing or invalid classes.dex")
    if (!hasArsc) issues.put("Missing resources.arsc")
    if (!arscStored) issues.put("resources.arsc is not stored uncompressed")
    if (!hasV1Rsa) issues.put("Missing v1 JAR signature entries")
    if (!hasV2Block) issues.put("Missing APK Signature Scheme v2 block")

    return JSONObject().apply {
      put("valid", issues.length() == 0)
      put("hasManifest", hasManifest)
      put("hasDex", hasDex)
      put("hasArsc", hasArsc)
      put("arscStored", arscStored)
      put("hasHomepage", hasHomepage)
      put("hasV1Signature", hasV1Rsa)
      put("hasV2Signature", hasV2Block)
      put("issues", issues)
    }
  }

  private fun normalizeAndValidatePackageName(raw: String): String? {
    val pkg = raw.trim().lowercase()
    if (!PACKAGE_REGEX.matches(pkg)) return null
    val parts = pkg.split(".")
    if (parts.size < 2) return null
    val reserved = setOf("class", "package", "default", "interface", "new", "void", "int", "public", "private", "static")
    if (parts.any { it.isEmpty() || it in reserved }) return null
    return pkg
  }

  private fun normalizeHexColor(raw: String, fallback: String): String {
    val cleaned = raw.trim()
    return if (Regex("^#[0-9a-fA-F]{6}$").matches(cleaned)) cleaned else fallback
  }

  companion object {
    const val TEMPLATE_ASSET_PATH = "apk_template/base_webview.apk"
    const val TEMPLATE_PACKAGE = "com.wabuilder.generated.app"
    const val TEMPLATE_LABEL = "WA Generated App"
    const val TEMPLATE_VERSION_NAME = "1.0.0"

    private const val MAX_ASSET_BYTES = 25 * 1024 * 1024
    private val PACKAGE_REGEX = Regex("^[a-z][a-z0-9_]*(\\.[a-z][a-z0-9_]*)+$")

    private val ICON_DENSITIES = listOf(
      "res/mipmap-mdpi-v4/ic_launcher.png" to 48,
      "res/mipmap-hdpi-v4/ic_launcher.png" to 72,
      "res/mipmap-xhdpi-v4/ic_launcher.png" to 96,
      "res/mipmap-xxhdpi-v4/ic_launcher.png" to 144,
      "res/mipmap-xxxhdpi-v4/ic_launcher.png" to 192
    )
  }
}
