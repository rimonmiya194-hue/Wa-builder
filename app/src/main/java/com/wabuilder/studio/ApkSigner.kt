package com.wabuilder.studio

import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.math.BigInteger
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.charset.StandardCharsets
import java.security.KeyFactory
import java.security.KeyPairGenerator
import java.security.MessageDigest
import java.security.PrivateKey
import java.security.SecureRandom
import java.security.Signature
import java.security.cert.CertificateFactory
import java.security.cert.X509Certificate
import java.security.spec.PKCS8EncodedKeySpec
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale
import java.util.TimeZone
import java.util.zip.CRC32
import java.util.zip.Deflater
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

/**
 * Pure-Kotlin/Java Android APK signer implementing:
 *  - Persistent 2048-bit RSA keypair & self-signed X.509 v3 certificate
 *  - 4-byte aligned STORED `resources.arsc` (Android 11+ mandatory)
 *  - APK Signature Scheme v1 (JAR signing: MANIFEST.MF, WAKEY.SF, PKCS#7 WAKEY.RSA)
 *  - APK Signature Scheme v2 (`APK Sig Block 42`, RSA PKCS#1 v1.5 SHA-256)
 */
object ApkSigner {

  private const val SIG_RSA_PKCS1_V1_5_WITH_SHA256 = 0x0103
  private const val APK_SIG_SCHEME_V2_BLOCK_ID = 0x7109871a
  private const val V2_CHUNK_SIZE = 1024 * 1024
  private val APK_SIG_BLOCK_MAGIC = "APK Sig Block 42".toByteArray(StandardCharsets.US_ASCII)

  data class SigningIdentity(
    val privateKey: PrivateKey,
    val certificateDer: ByteArray,
    val certificate: X509Certificate,
    val publicKeySpki: ByteArray,
    val sha256Fingerprint: String
  )

  data class ApkZipEntry(
    val name: String,
    val bytes: ByteArray,
    val stored: Boolean = false
  )

  data class SignedApkResult(
    val apkBytes: ByteArray,
    val certSha256: String,
    val signedV1: Boolean,
    val signedV2: Boolean
  )

  /**
   * Loads or generates a persistent local signing identity inside [keyDir].
   */
  fun loadOrCreateIdentity(keyDir: File): SigningIdentity {
    keyDir.mkdirs()
    val privFile = File(keyDir, "wa_signing_key.der")
    val certFile = File(keyDir, "wa_signing_cert.der")

    if (privFile.exists() && certFile.exists()) {
      val loaded = runCatching {
        val privBytes = privFile.readBytes()
        val certBytes = certFile.readBytes()
        val privKey = KeyFactory.getInstance("RSA").generatePrivate(PKCS8EncodedKeySpec(privBytes))
        val cert = CertificateFactory.getInstance("X.509")
          .generateCertificate(ByteArrayInputStream(certBytes)) as X509Certificate
        SigningIdentity(
          privateKey = privKey,
          certificateDer = certBytes,
          certificate = cert,
          publicKeySpki = cert.publicKey.encoded,
          sha256Fingerprint = sha256HexColon(certBytes)
        )
      }.getOrNull()
      if (loaded != null) return loaded
    }

    val kpg = KeyPairGenerator.getInstance("RSA")
    kpg.initialize(2048, SecureRandom())
    val pair = kpg.generateKeyPair()

    val certDer = buildSelfSignedX509V3Der(
      privateKey = pair.private,
      publicKeySpki = pair.public.encoded,
      commonName = "WA Builder Studio App",
      organization = "WA Builder",
      country = "US",
      validityYears = 25
    )

    privFile.writeBytes(pair.private.encoded)
    certFile.writeBytes(certDer)

    val cert = CertificateFactory.getInstance("X.509")
      .generateCertificate(ByteArrayInputStream(certDer)) as X509Certificate

    return SigningIdentity(
      privateKey = pair.private,
      certificateDer = certDer,
      certificate = cert,
      publicKeySpki = cert.publicKey.encoded,
      sha256Fingerprint = sha256HexColon(certDer)
    )
  }

  /**
   * Builds a 4-byte-aligned ZIP containing [entries], adds v1 JAR signatures,
   * and appends an APK Signature Scheme v2 Signing Block before the Central Directory.
   */
  fun buildAndSignApk(
    entries: List<ApkZipEntry>,
    identity: SigningIdentity
  ): SignedApkResult {
    // Exclude any existing META-INF signature artifacts
    val cleanEntries = entries
      .filterNot { it.name.startsWith("META-INF/", ignoreCase = true) }
      .sortedBy { entry ->
        when (entry.name) {
          "AndroidManifest.xml" -> 0
          "resources.arsc" -> 1
          "classes.dex" -> 2
          else -> 3
        }
      }

    // 1. Build v1 JAR signature artifacts (MANIFEST.MF, WAKEY.SF, WAKEY.RSA)
    val manifestSections = linkedMapOf<String, String>()
    val manifestSb = StringBuilder()
    manifestSb.append("Manifest-Version: 1.0\r\n")
    manifestSb.append("Created-By: WA Builder Studio\r\n")
    manifestSb.append("\r\n")

    val sha256 = MessageDigest.getInstance("SHA-256")

    for (entry in cleanEntries) {
      val digest = encodeBase64(sha256.digest(entry.bytes))
      val section = buildString {
        appendLineWrapped("Name: ${entry.name}")
        append("SHA-256-Digest: $digest\r\n")
        append("\r\n")
      }
      manifestSections[entry.name] = section
      manifestSb.append(section)
    }
    val manifestBytes = manifestSb.toString().toByteArray(StandardCharsets.UTF_8)

    val sfSb = StringBuilder()
    sfSb.append("Signature-Version: 1.0\r\n")
    sfSb.append("Created-By: WA Builder Studio\r\n")
    sfSb.append("SHA-256-Digest-Manifest: ${encodeBase64(sha256.digest(manifestBytes))}\r\n")
    sfSb.append("X-Android-APK-Signed: 2\r\n")
    sfSb.append("\r\n")
    for ((name, section) in manifestSections) {
      val secDigest = encodeBase64(sha256.digest(section.toByteArray(StandardCharsets.UTF_8)))
      sfSb.append(lineWrapped("Name: $name"))
      sfSb.append("SHA-256-Digest: $secDigest\r\n")
      sfSb.append("\r\n")
    }
    val sfBytes = sfSb.toString().toByteArray(StandardCharsets.UTF_8)
    val rsaBytes = buildPkcs7SignatureBlock(sfBytes, identity)

    // 2. Write v1-signed ZIP with 4-byte alignment on STORED entries (especially resources.arsc)
    val allEntries = ArrayList<ApkZipEntry>(cleanEntries.size + 3)
    allEntries.addAll(cleanEntries)
    allEntries.add(ApkZipEntry("META-INF/MANIFEST.MF", manifestBytes, stored = false))
    allEntries.add(ApkZipEntry("META-INF/WAKEY.SF", sfBytes, stored = false))
    allEntries.add(ApkZipEntry("META-INF/WAKEY.RSA", rsaBytes, stored = false))

    val alignedZipBytes = writeAlignedZip(allEntries)

    // 3. Apply APK Signature Scheme v2 block
    val v2SignedBytes = applyV2Signature(alignedZipBytes, identity)

    return SignedApkResult(
      apkBytes = v2SignedBytes,
      certSha256 = identity.sha256Fingerprint,
      signedV1 = true,
      signedV2 = true
    )
  }

  /**
   * Manually tracks stream offset so every STORED entry's data payload begins
   * on a 4-byte boundary (required by Android 11+ for `resources.arsc`).
   */
  private fun writeAlignedZip(entries: List<ApkZipEntry>): ByteArray {
    val out = ByteArrayOutputStream()
    val cd = ByteArrayOutputStream()
    val crc = CRC32()
    val deflater = Deflater(Deflater.DEFAULT_COMPRESSION, true)

    try {
      for (entry in entries) {
        val nameBytes = entry.name.toByteArray(StandardCharsets.UTF_8)
        crc.reset()
        crc.update(entry.bytes)
        val crcVal = crc.value
        val uncompressedSize = entry.bytes.size

        val method: Int
        val payload: ByteArray
        if (entry.stored) {
          method = ZipEntry.STORED
          payload = entry.bytes
        } else {
          deflater.reset()
          deflater.setInput(entry.bytes)
          deflater.finish()
          val compBuf = ByteArrayOutputStream()
          val tmp = ByteArray(8192)
          while (!deflater.finished()) {
            val n = deflater.deflate(tmp)
            if (n > 0) compBuf.write(tmp, 0, n)
          }
          val compressed = compBuf.toByteArray()
          if (compressed.size < uncompressedSize) {
            method = ZipEntry.DEFLATED
            payload = compressed
          } else {
            method = ZipEntry.STORED
            payload = entry.bytes
          }
        }

        val localHeaderOffset = out.size()
        val extra = if (method == ZipEntry.STORED) {
          val unpaddedDataOffset = localHeaderOffset + 30 + nameBytes.size
          val remainder = unpaddedDataOffset % 4
          if (remainder == 0) ByteArray(0) else ByteArray(4 - remainder)
        } else {
          ByteArray(0)
        }

        // Write Local File Header
        val lfh = ByteBuffer.allocate(30).order(ByteOrder.LITTLE_ENDIAN)
        lfh.putInt(0x04034b50) // LFH signature
        lfh.putShort(20) // version needed
        lfh.putShort(0x0800.toShort()) // UTF-8 flag
        lfh.putShort(method.toShort())
        lfh.putShort(0) // mod time
        lfh.putShort(0x0021) // mod date (1980-01-01)
        lfh.putInt(crcVal.toInt())
        lfh.putInt(payload.size)
        lfh.putInt(uncompressedSize)
        lfh.putShort(nameBytes.size.toShort())
        lfh.putShort(extra.size.toShort())

        out.write(lfh.array())
        out.write(nameBytes)
        out.write(extra)
        out.write(payload)

        // Write Central Directory Header
        val cdh = ByteBuffer.allocate(46).order(ByteOrder.LITTLE_ENDIAN)
        cdh.putInt(0x02014b50) // CDH signature
        cdh.putShort(20) // version made by
        cdh.putShort(20) // version needed
        cdh.putShort(0x0800.toShort()) // UTF-8 flag
        cdh.putShort(method.toShort())
        cdh.putShort(0)
        cdh.putShort(0x0021)
        cdh.putInt(crcVal.toInt())
        cdh.putInt(payload.size)
        cdh.putInt(uncompressedSize)
        cdh.putShort(nameBytes.size.toShort())
        cdh.putShort(0) // extra length
        cdh.putShort(0) // comment length
        cdh.putShort(0) // disk start
        cdh.putShort(0) // internal attrs
        cdh.putInt(0) // external attrs
        cdh.putInt(localHeaderOffset)

        cd.write(cdh.array())
        cd.write(nameBytes)
      }
    } finally {
      deflater.end()
    }

    val cdOffset = out.size()
    val cdBytes = cd.toByteArray()
    out.write(cdBytes)

    // Write End of Central Directory (EOCD)
    val eocd = ByteBuffer.allocate(22).order(ByteOrder.LITTLE_ENDIAN)
    eocd.putInt(0x06054b50)
    eocd.putShort(0) // disk number
    eocd.putShort(0) // cd start disk
    eocd.putShort(entries.size.toShort())
    eocd.putShort(entries.size.toShort())
    eocd.putInt(cdBytes.size)
    eocd.putInt(cdOffset)
    eocd.putShort(0) // comment length
    out.write(eocd.array())

    return out.toByteArray()
  }

  /**
   * Inserts an APK Signature Scheme v2 Signing Block immediately before the Central Directory.
   */
  private fun applyV2Signature(zipBytes: ByteArray, identity: SigningIdentity): ByteArray {
    val eocdOffset = findEocdOffset(zipBytes)
      ?: throw IllegalStateException("Could not find ZIP EOCD record.")
    val zipBuf = ByteBuffer.wrap(zipBytes).order(ByteOrder.LITTLE_ENDIAN)
    val cdOffset = zipBuf.getInt(eocdOffset + 16).toLong() and 0xFFFFFFFFL
    val cdOffsetInt = cdOffset.toInt()

    // Section 1: local file headers & entries [0, cdOffset)
    // Section 2: central directory [cdOffset, eocdOffset)
    // Section 3: EOCD [eocdOffset, end) with CD offset set to start of APK Sig Block (original cdOffset)
    val eocdForDigest = zipBytes.copyOfRange(eocdOffset, zipBytes.size)
    ByteBuffer.wrap(eocdForDigest).order(ByteOrder.LITTLE_ENDIAN).putInt(16, cdOffsetInt)

    val topDigest = computeV2TopLevelDigest(
      zipBytes, 0, cdOffsetInt,
      zipBytes, cdOffsetInt, eocdOffset - cdOffsetInt,
      eocdForDigest, 0, eocdForDigest.size
    )

    // Build SignedData
    val digestEntry = lengthPrefixed(
      ByteBuffer.allocate(4).order(ByteOrder.LITTLE_ENDIAN).putInt(SIG_RSA_PKCS1_V1_5_WITH_SHA256).array() +
        lengthPrefixed(topDigest)
    )
    val digests = lengthPrefixed(digestEntry)
    val certificates = lengthPrefixed(lengthPrefixed(identity.certificateDer))
    val additionalAttrs = lengthPrefixed(ByteArray(0))
    val signedDataBytes = digests + certificates + additionalAttrs

    // Sign SignedData with SHA256withRSA
    val signerAlg = Signature.getInstance("SHA256withRSA")
    signerAlg.initSign(identity.privateKey)
    signerAlg.update(signedDataBytes)
    val sigBytes = signerAlg.sign()

    val sigEntry = lengthPrefixed(
      ByteBuffer.allocate(4).order(ByteOrder.LITTLE_ENDIAN).putInt(SIG_RSA_PKCS1_V1_5_WITH_SHA256).array() +
        lengthPrefixed(sigBytes)
    )
    val signatures = lengthPrefixed(sigEntry)
    val publicKey = lengthPrefixed(identity.publicKeySpki)

    val signerBlock = lengthPrefixed(lengthPrefixed(signedDataBytes) + signatures + publicKey)
    val v2Value = lengthPrefixed(signerBlock)

    // Build ID-value pair inside APK Signing Block
    val pairPayloadLen = 4L + v2Value.size.toLong()
    val pairBuf = ByteBuffer.allocate(8 + 4 + v2Value.size).order(ByteOrder.LITTLE_ENDIAN)
    pairBuf.putLong(pairPayloadLen)
    pairBuf.putInt(APK_SIG_SCHEME_V2_BLOCK_ID)
    pairBuf.put(v2Value)
    val pairBytes = pairBuf.array()

    // size-of-block = pairs + trailing uint64 size + 16-byte magic
    val sizeOfBlock = pairBytes.size.toLong() + 8L + 16L
    val sigBlockBuf = ByteBuffer.allocate(8 + pairBytes.size + 8 + 16).order(ByteOrder.LITTLE_ENDIAN)
    sigBlockBuf.putLong(sizeOfBlock)
    sigBlockBuf.put(pairBytes)
    sigBlockBuf.putLong(sizeOfBlock)
    sigBlockBuf.put(APK_SIG_BLOCK_MAGIC)
    val sigBlockBytes = sigBlockBuf.array()

    // Patch final EOCD with shifted Central Directory offset
    val finalEocd = zipBytes.copyOfRange(eocdOffset, zipBytes.size)
    val newCdOffset = cdOffsetInt + sigBlockBytes.size
    ByteBuffer.wrap(finalEocd).order(ByteOrder.LITTLE_ENDIAN).putInt(16, newCdOffset)

    val out = ByteArrayOutputStream(zipBytes.size + sigBlockBytes.size)
    out.write(zipBytes, 0, cdOffsetInt)
    out.write(sigBlockBytes)
    out.write(zipBytes, cdOffsetInt, eocdOffset - cdOffsetInt)
    out.write(finalEocd)
    return out.toByteArray()
  }

  private fun computeV2TopLevelDigest(
    s1: ByteArray, o1: Int, l1: Int,
    s2: ByteArray, o2: Int, l2: Int,
    s3: ByteArray, o3: Int, l3: Int
  ): ByteArray {
    val chunkDigests = ByteArrayOutputStream()
    var chunkCount = 0
    val sha = MessageDigest.getInstance("SHA-256")
    val lenBuf = ByteBuffer.allocate(4).order(ByteOrder.LITTLE_ENDIAN)

    fun processSection(data: ByteArray, offset: Int, length: Int) {
      var pos = offset
      val end = offset + length
      while (pos < end) {
        val chunkLen = minOf(V2_CHUNK_SIZE, end - pos)
        sha.reset()
        sha.update(0xA5.toByte())
        lenBuf.putInt(0, chunkLen)
        sha.update(lenBuf.array(), 0, 4)
        sha.update(data, pos, chunkLen)
        chunkDigests.write(sha.digest())
        chunkCount++
        pos += chunkLen
      }
    }

    processSection(s1, o1, l1)
    processSection(s2, o2, l2)
    processSection(s3, o3, l3)

    sha.reset()
    sha.update(0x5A.toByte())
    lenBuf.putInt(0, chunkCount)
    sha.update(lenBuf.array(), 0, 4)
    sha.update(chunkDigests.toByteArray())
    return sha.digest()
  }

  fun findEocdOffset(zipBytes: ByteArray): Int? {
    val minPos = maxOf(0, zipBytes.size - 65557)
    for (i in zipBytes.size - 22 downTo minPos) {
      if (zipBytes[i] == 0x50.toByte() &&
        zipBytes[i + 1] == 0x4b.toByte() &&
        zipBytes[i + 2] == 0x05.toByte() &&
        zipBytes[i + 3] == 0x06.toByte()
      ) {
        return i
      }
    }
    return null
  }

  fun containsV2SigBlock(apkBytes: ByteArray): Boolean {
    val eocdOffset = findEocdOffset(apkBytes) ?: return false
    val cdOffset = ByteBuffer.wrap(apkBytes).order(ByteOrder.LITTLE_ENDIAN).getInt(eocdOffset + 16)
    if (cdOffset < 24 || cdOffset > eocdOffset) return false
    val magicStart = cdOffset - 16
    for (i in 0 until 16) {
      if (apkBytes[magicStart + i] != APK_SIG_BLOCK_MAGIC[i]) return false
    }
    return true
  }

  private fun lengthPrefixed(data: ByteArray): ByteArray {
    val out = ByteArray(4 + data.size)
    ByteBuffer.wrap(out).order(ByteOrder.LITTLE_ENDIAN).putInt(0, data.size)
    System.arraycopy(data, 0, out, 4, data.size)
    return out
  }

  // === Minimal pure-DER ASN.1 builder for X.509 v3 cert & PKCS#7/CMS SignedData ===

  private val OID_DATA = oidBytes(1, 2, 840, 113549, 1, 7, 1)
  private val OID_SIGNED_DATA = oidBytes(1, 2, 840, 113549, 1, 7, 2)
  private val OID_SHA256 = oidBytes(2, 16, 840, 1, 101, 3, 4, 2, 1)
  private val OID_RSA_ENCRYPTION = oidBytes(1, 2, 840, 113549, 1, 1, 1)
  private val OID_SHA256_WITH_RSA = oidBytes(1, 2, 840, 113549, 1, 1, 11)
  private val OID_CN = oidBytes(2, 5, 4, 3)
  private val OID_O = oidBytes(2, 5, 4, 10)
  private val OID_C = oidBytes(2, 5, 4, 6)

  private fun buildSelfSignedX509V3Der(
    privateKey: PrivateKey,
    publicKeySpki: ByteArray,
    commonName: String,
    organization: String,
    country: String,
    validityYears: Int
  ): ByteArray {
    val version = derTlv(0xA0, derInteger(BigInteger.valueOf(2)))
    val serialBytes = ByteArray(16).also { SecureRandom().nextBytes(it) }
    serialBytes[0] = (serialBytes[0].toInt() and 0x7F).toByte()
    if (serialBytes[0].toInt() == 0) serialBytes[0] = 0x01
    val serial = derInteger(BigInteger(1, serialBytes))
    val sigAlgId = derSeq(OID_SHA256_WITH_RSA + derNull())

    val dn = derSeq(
      derRdn(OID_C, country, 0x13) +
        derRdn(OID_O, organization, 0x0C) +
        derRdn(OID_CN, commonName, 0x0C)
    )

    val calStart = Calendar.getInstance(TimeZone.getTimeZone("UTC")).apply {
      add(Calendar.DAY_OF_YEAR, -1)
    }
    val calEnd = Calendar.getInstance(TimeZone.getTimeZone("UTC")).apply {
      add(Calendar.YEAR, validityYears)
    }
    val validity = derSeq(derTime(calStart) + derTime(calEnd))

    val tbsCert = derSeq(version + serial + sigAlgId + dn + validity + dn + publicKeySpki)

    val signer = Signature.getInstance("SHA256withRSA")
    signer.initSign(privateKey)
    signer.update(tbsCert)
    val signature = signer.sign()

    return derSeq(tbsCert + sigAlgId + derBitString(signature))
  }

  private fun buildPkcs7SignatureBlock(sfBytes: ByteArray, identity: SigningIdentity): ByteArray {
    val signer = Signature.getInstance("SHA256withRSA")
    signer.initSign(identity.privateKey)
    signer.update(sfBytes)
    val sigBytes = signer.sign()

    val cert = identity.certificate
    val issuerAndSerial = derSeq(cert.issuerX500Principal.encoded + derInteger(cert.serialNumber))
    val digestAlg = derSeq(OID_SHA256 + derNull())
    val digestEncAlg = derSeq(OID_RSA_ENCRYPTION + derNull())

    val signerInfo = derSeq(
      derInteger(BigInteger.ONE) +
        issuerAndSerial +
        digestAlg +
        digestEncAlg +
        derOctetString(sigBytes)
    )

    val signedData = derSeq(
      derInteger(BigInteger.ONE) +
        derSet(digestAlg) +
        derSeq(OID_DATA) +
        derTlv(0xA0, identity.certificateDer) +
        derSet(signerInfo)
    )

    return derSeq(OID_SIGNED_DATA + derTlv(0xA0, signedData))
  }

  private fun derRdn(oid: ByteArray, value: String, tag: Int): ByteArray {
    return derSet(derSeq(oid + derTlv(tag, value.toByteArray(StandardCharsets.UTF_8))))
  }

  private fun derTime(cal: Calendar): ByteArray {
    val year = cal.get(Calendar.YEAR)
    return if (year in 1950..2049) {
      val fmt = SimpleDateFormat("yyMMddHHmmss'Z'", Locale.US).apply {
        timeZone = TimeZone.getTimeZone("UTC")
      }
      derTlv(0x17, fmt.format(cal.time).toByteArray(StandardCharsets.US_ASCII))
    } else {
      val fmt = SimpleDateFormat("yyyyMMddHHmmss'Z'", Locale.US).apply {
        timeZone = TimeZone.getTimeZone("UTC")
      }
      derTlv(0x18, fmt.format(cal.time).toByteArray(StandardCharsets.US_ASCII))
    }
  }

  private fun derSeq(content: ByteArray) = derTlv(0x30, content)
  private fun derSet(content: ByteArray) = derTlv(0x31, content)
  private fun derOctetString(content: ByteArray) = derTlv(0x04, content)
  private fun derInteger(value: BigInteger) = derTlv(0x02, value.toByteArray())
  private fun derNull() = byteArrayOf(0x05, 0x00)
  private fun derBitString(bytes: ByteArray) = derTlv(0x03, byteArrayOf(0x00) + bytes)

  private fun derTlv(tag: Int, content: ByteArray): ByteArray {
    val lenBytes = encodeDerLength(content.size)
    val out = ByteArray(1 + lenBytes.size + content.size)
    out[0] = tag.toByte()
    System.arraycopy(lenBytes, 0, out, 1, lenBytes.size)
    System.arraycopy(content, 0, out, 1 + lenBytes.size, content.size)
    return out
  }

  private fun encodeDerLength(len: Int): ByteArray {
    if (len < 0x80) return byteArrayOf(len.toByte())
    val out = ByteArrayOutputStream()
    var v = len
    val tmp = ArrayList<Byte>()
    while (v > 0) {
      tmp.add((v and 0xFF).toByte())
      v = v ushr 8
    }
    out.write(0x80 or tmp.size)
    for (i in tmp.size - 1 downTo 0) out.write(tmp[i].toInt())
    return out.toByteArray()
  }

  private fun oidBytes(vararg arcs: Int): ByteArray {
    val body = ByteArrayOutputStream()
    body.write(arcs[0] * 40 + arcs[1])
    for (i in 2 until arcs.size) {
      var v = arcs[i]
      val stack = ArrayList<Int>()
      stack.add(v and 0x7F)
      v = v ushr 7
      while (v > 0) {
        stack.add((v and 0x7F) or 0x80)
        v = v ushr 7
      }
      for (j in stack.size - 1 downTo 0) body.write(stack[j])
    }
    return derTlv(0x06, body.toByteArray())
  }

  private fun lineWrapped(line: String): String {
    val utf8 = line.toByteArray(StandardCharsets.UTF_8)
    if (utf8.size <= 70) return "$line\r\n"
    val sb = StringBuilder()
    var byteLen = 0
    var first = true
    for (ch in line) {
      val chBytes = ch.toString().toByteArray(StandardCharsets.UTF_8).size
      val limit = if (first) 70 else 69
      if (byteLen + chBytes > limit) {
        sb.append("\r\n ")
        byteLen = 0
        first = false
      }
      sb.append(ch)
      byteLen += chBytes
    }
    sb.append("\r\n")
    return sb.toString()
  }

  private fun StringBuilder.appendLineWrapped(line: String) {
    append(lineWrapped(line))
  }

  fun sha256HexColon(bytes: ByteArray): String {
    val digest = MessageDigest.getInstance("SHA-256").digest(bytes)
    return digest.joinToString(":") { "%02X".format(it) }
  }

  private const val BASE64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"

  private fun encodeBase64(data: ByteArray): String {
    val sb = StringBuilder(((data.size + 2) / 3) * 4)
    var i = 0
    while (i < data.size) {
      val b0 = data[i].toInt() and 0xFF
      val b1 = if (i + 1 < data.size) data[i + 1].toInt() and 0xFF else 0
      val b2 = if (i + 2 < data.size) data[i + 2].toInt() and 0xFF else 0
      val n = (b0 shl 16) or (b1 shl 8) or b2
      sb.append(BASE64_CHARS[(n ushr 18) and 0x3F])
      sb.append(BASE64_CHARS[(n ushr 12) and 0x3F])
      sb.append(if (i + 1 < data.size) BASE64_CHARS[(n ushr 6) and 0x3F] else '=')
      sb.append(if (i + 2 < data.size) BASE64_CHARS[n and 0x3F] else '=')
      i += 3
    }
    return sb.toString()
  }
}
