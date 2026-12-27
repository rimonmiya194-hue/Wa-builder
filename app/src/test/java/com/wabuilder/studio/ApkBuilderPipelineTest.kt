package com.wabuilder.studio

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.ByteArrayInputStream
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.charset.StandardCharsets
import java.nio.file.Files
import java.util.zip.ZipEntry
import java.util.zip.ZipFile
import java.util.zip.ZipInputStream

class ApkBuilderPipelineTest {

  @Test
  fun patchManifestAndSignV1V2ProducesValidApk() {
    val templateFile = listOf(
      File("src/main/assets/apk_template/base_webview.apk"),
      File("app/src/main/assets/apk_template/base_webview.apk")
    ).firstOrNull { it.exists() }
    assertNotNull("base_webview.apk template must exist", templateFile)

    val templateBytes = templateFile!!.readBytes()
    val entriesByName = linkedMapOf<String, ApkSigner.ApkZipEntry>()
    ZipInputStream(ByteArrayInputStream(templateBytes)).use { zis ->
      while (true) {
        val entry = zis.nextEntry ?: break
        if (entry.isDirectory) continue
        if (entry.name.startsWith("assets/www/") || entry.name.startsWith("META-INF/")) continue
        val bytes = zis.readBytes()
        entriesByName[entry.name] = ApkSigner.ApkZipEntry(
          name = entry.name,
          bytes = bytes,
          stored = (entry.name == "resources.arsc")
        )
      }
    }

    val rawManifest = entriesByName["AndroidManifest.xml"]?.bytes
    assertNotNull("Template AndroidManifest.xml missing", rawManifest)

    val patchedManifest = AxmlPatcher.patchManifest(
      original = rawManifest!!,
      replacements = mapOf(
        ApkBuilder.TEMPLATE_PACKAGE to "com.test.wabuilder",
        ApkBuilder.TEMPLATE_LABEL to "Test Studio App",
        ApkBuilder.TEMPLATE_VERSION_NAME to "2.3.4"
      ),
      newVersionCode = 7
    )
    assertTrue("Patched manifest must remain binary AXML", patchedManifest.size >= 8)
    val magic = ByteBuffer.wrap(patchedManifest).order(ByteOrder.LITTLE_ENDIAN).getShort(0).toInt() and 0xFFFF
    assertEquals(0x0003, magic)

    entriesByName["AndroidManifest.xml"] = ApkSigner.ApkZipEntry(
      name = "AndroidManifest.xml",
      bytes = patchedManifest,
      stored = false
    )
    entriesByName["assets/www_config.json"] = ApkSigner.ApkZipEntry(
      name = "assets/www_config.json",
      bytes = """{"appName":"Test Studio App","homepage":"index.html","fullscreen":false}""".toByteArray(StandardCharsets.UTF_8),
      stored = false
    )
    entriesByName["assets/www/index.html"] = ApkSigner.ApkZipEntry(
      name = "assets/www/index.html",
      bytes = "<!DOCTYPE html><html><head><title>Test</title></head><body><h1>Hello WA Builder Studio</h1></body></html>".toByteArray(StandardCharsets.UTF_8),
      stored = false
    )

    val tempKeyDir = Files.createTempDirectory("wa_signer_test_").toFile()
    try {
      val identity = ApkSigner.loadOrCreateIdentity(tempKeyDir)
      val identityReloaded = ApkSigner.loadOrCreateIdentity(tempKeyDir)
      assertEquals(identity.sha256Fingerprint, identityReloaded.sha256Fingerprint)

      val result = ApkSigner.buildAndSignApk(entriesByName.values.toList(), identity)
      assertTrue("v1 signing flag must be true", result.signedV1)
      assertTrue("v2 signing flag must be true", result.signedV2)
      assertTrue("APK must contain v2 APK Sig Block 42", ApkSigner.containsV2SigBlock(result.apkBytes))

      val outApk = File("/tmp/wa_test_signed.apk")
      outApk.writeBytes(result.apkBytes)

      ZipFile(outApk).use { zf ->
        assertNotNull(zf.getEntry("AndroidManifest.xml"))
        assertNotNull(zf.getEntry("classes.dex"))
        assertNotNull(zf.getEntry("assets/www/index.html"))
        assertNotNull(zf.getEntry("assets/www_config.json"))
        assertNotNull(zf.getEntry("META-INF/MANIFEST.MF"))
        assertNotNull(zf.getEntry("META-INF/WAKEY.SF"))
        assertNotNull(zf.getEntry("META-INF/WAKEY.RSA"))
        val arsc = zf.getEntry("resources.arsc")
        assertNotNull(arsc)
        assertEquals("resources.arsc must be STORED", ZipEntry.STORED, arsc.method)
      }
    } finally {
      tempKeyDir.deleteRecursively()
    }
  }
}
