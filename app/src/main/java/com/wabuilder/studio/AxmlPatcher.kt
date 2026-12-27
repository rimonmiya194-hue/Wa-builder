package com.wabuilder.studio

import java.io.ByteArrayOutputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.charset.StandardCharsets

/**
 * Pure-Kotlin binary AndroidManifest.xml (AXML) patcher.
 * Supports both UTF-8 and UTF-16LE string pools and updates literal manifest
 * attributes (package, label, versionName, versionCode) while preserving
 * chunk alignment, resource ID maps, and element indices.
 */
object AxmlPatcher {

  private const val RES_XML_TYPE = 0x0003
  private const val RES_STRING_POOL_TYPE = 0x0001
  private const val RES_XML_RESOURCE_MAP_TYPE = 0x0180
  private const val RES_XML_START_ELEMENT_TYPE = 0x0102

  private const val FLAG_SORTED = 0x0001
  private const val FLAG_UTF8 = 0x0100

  private const val ATTR_VERSION_CODE_RES_ID = 0x0101021b
  private const val TYPE_INT_DEC = 0x10
  private const val TYPE_INT_HEX = 0x11

  /**
   * Patches a compiled binary AndroidManifest.xml byte array.
   */
  fun patchManifest(
    original: ByteArray,
    replacements: Map<String, String>,
    newVersionCode: Int
  ): ByteArray {
    require(original.size >= 8) { "AXML file is too small." }
    val buf = ByteBuffer.wrap(original).order(ByteOrder.LITTLE_ENDIAN)
    val fileType = buf.getShort(0).toInt() and 0xFFFF
    require(fileType == RES_XML_TYPE) { "Invalid AXML magic type: 0x${fileType.toString(16)}" }
    val headerSize = buf.getShort(2).toInt() and 0xFFFF
    var offset = headerSize

    // 1. Parse string pool chunk (must be the first chunk after XML header)
    val spOffset = offset
    val spType = buf.getShort(spOffset).toInt() and 0xFFFF
    require(spType == RES_STRING_POOL_TYPE) { "Expected string pool chunk at offset $spOffset." }
    val spHeaderSize = buf.getShort(spOffset + 2).toInt() and 0xFFFF
    val spChunkSize = buf.getInt(spOffset + 4)
    val stringCount = buf.getInt(spOffset + 8)
    val styleCount = buf.getInt(spOffset + 12)
    val flags = buf.getInt(spOffset + 16)
    val stringsStart = buf.getInt(spOffset + 20)
    val stylesStart = buf.getInt(spOffset + 24)
    val isUtf8 = (flags and FLAG_UTF8) != 0

    val strOffsets = IntArray(stringCount) { i ->
      buf.getInt(spOffset + spHeaderSize + i * 4)
    }

    val absStringsStart = spOffset + stringsStart
    val strings = ArrayList<String>(stringCount)
    for (i in 0 until stringCount) {
      val sPos = absStringsStart + strOffsets[i]
      val decoded = if (isUtf8) readUtf8String(original, sPos) else readUtf16String(buf, sPos)
      strings.add(replacements[decoded] ?: decoded)
    }

    // Preserve raw style table bytes if any exist
    val styleOffsetsBytes = if (styleCount > 0) {
      val start = spOffset + spHeaderSize + stringCount * 4
      original.copyOfRange(start, start + styleCount * 4)
    } else ByteArray(0)

    val stylesDataBytes = if (styleCount > 0 && stylesStart > 0) {
      original.copyOfRange(spOffset + stylesStart, spOffset + spChunkSize)
    } else ByteArray(0)

    // 2. Rebuild string pool chunk cleanly (preserving original encoding flag, clearing sorted flag)
    val newSpChunk = buildStringPoolChunk(
      strings = strings,
      isUtf8 = isUtf8,
      originalFlags = flags and FLAG_SORTED.inv(),
      styleCount = styleCount,
      styleOffsetsBytes = styleOffsetsBytes,
      stylesDataBytes = stylesDataBytes
    )

    // 3. Copy trailing chunks and patch versionCode on <manifest>
    val tailStart = spOffset + spChunkSize
    val tail = original.copyOfRange(tailStart, original.size)
    patchVersionCodeInTail(tail, strings, newVersionCode)

    // 4. Assemble complete AXML with updated total size
    val totalSize = headerSize + newSpChunk.size + tail.size
    val out = ByteArray(totalSize)
    System.arraycopy(original, 0, out, 0, headerSize)
    ByteBuffer.wrap(out).order(ByteOrder.LITTLE_ENDIAN).putInt(4, totalSize)
    System.arraycopy(newSpChunk, 0, out, headerSize, newSpChunk.size)
    System.arraycopy(tail, 0, out, headerSize + newSpChunk.size, tail.size)
    return out
  }

  private fun readUtf8String(data: ByteArray, pos: Int): String {
    var idx = pos
    // Skip UTF-16 char length (1 or 2 bytes)
    val c1 = data[idx++].toInt() and 0xFF
    if ((c1 and 0x80) != 0) idx++
    // Read UTF-8 byte length (1 or 2 bytes)
    val b1 = data[idx++].toInt() and 0xFF
    val byteLen = if ((b1 and 0x80) != 0) {
      val b2 = data[idx++].toInt() and 0xFF
      ((b1 and 0x7F) shl 8) or b2
    } else {
      b1
    }
    return String(data, idx, byteLen, StandardCharsets.UTF_8)
  }

  private fun readUtf16String(buf: ByteBuffer, pos: Int): String {
    var idx = pos
    val u1 = buf.getShort(idx).toInt() and 0xFFFF
    idx += 2
    val charLen = if ((u1 and 0x8000) != 0) {
      val u2 = buf.getShort(idx).toInt() and 0xFFFF
      idx += 2
      ((u1 and 0x7FFF) shl 16) or u2
    } else {
      u1
    }
    val chars = CharArray(charLen)
    for (i in 0 until charLen) {
      chars[i] = buf.getShort(idx + i * 2).toInt().toChar()
    }
    return String(chars)
  }

  private fun buildStringPoolChunk(
    strings: List<String>,
    isUtf8: Boolean,
    originalFlags: Int,
    styleCount: Int,
    styleOffsetsBytes: ByteArray,
    stylesDataBytes: ByteArray
  ): ByteArray {
    val stringCount = strings.size
    val offsets = IntArray(stringCount)
    val strData = ByteArrayOutputStream()

    for (i in 0 until stringCount) {
      offsets[i] = strData.size()
      val s = strings[i]
      if (isUtf8) {
        val utf8 = s.toByteArray(StandardCharsets.UTF_8)
        writeUtf8Len(strData, s.length)
        writeUtf8Len(strData, utf8.size)
        strData.write(utf8)
        strData.write(0)
      } else {
        writeUtf16Len(strData, s.length)
        for (ch in s) {
          val code = ch.code
          strData.write(code and 0xFF)
          strData.write((code ushr 8) and 0xFF)
        }
        strData.write(0)
        strData.write(0)
      }
    }

    // Pad string pool data to 4-byte boundary
    while (strData.size() % 4 != 0) {
      strData.write(0)
    }

    val rawStrData = strData.toByteArray()
    val headerSize = 28
    val stringsStart = headerSize + stringCount * 4 + styleOffsetsBytes.size
    val stylesStart = if (styleCount > 0) stringsStart + rawStrData.size else 0
    val rawStylesSize = stylesDataBytes.size
    val padStyles = if (rawStylesSize % 4 != 0) 4 - (rawStylesSize % 4) else 0
    val chunkSize = stringsStart + rawStrData.size + rawStylesSize + padStyles

    val out = ByteArray(chunkSize)
    val b = ByteBuffer.wrap(out).order(ByteOrder.LITTLE_ENDIAN)
    b.putShort(0, RES_STRING_POOL_TYPE.toShort())
    b.putShort(2, headerSize.toShort())
    b.putInt(4, chunkSize)
    b.putInt(8, stringCount)
    b.putInt(12, styleCount)
    b.putInt(16, originalFlags)
    b.putInt(20, stringsStart)
    b.putInt(24, stylesStart)

    for (i in 0 until stringCount) {
      b.putInt(headerSize + i * 4, offsets[i])
    }
    if (styleOffsetsBytes.isNotEmpty()) {
      System.arraycopy(styleOffsetsBytes, 0, out, headerSize + stringCount * 4, styleOffsetsBytes.size)
    }
    System.arraycopy(rawStrData, 0, out, stringsStart, rawStrData.size)
    if (stylesDataBytes.isNotEmpty()) {
      System.arraycopy(stylesDataBytes, 0, out, stylesStart, stylesDataBytes.size)
    }
    return out
  }

  private fun writeUtf8Len(out: ByteArrayOutputStream, len: Int) {
    if (len < 0x80) {
      out.write(len)
    } else {
      out.write(((len ushr 8) and 0x7F) or 0x80)
      out.write(len and 0xFF)
    }
  }

  private fun writeUtf16Len(out: ByteArrayOutputStream, len: Int) {
    if (len < 0x8000) {
      out.write(len and 0xFF)
      out.write((len ushr 8) and 0xFF)
    } else {
      val hi = ((len ushr 16) and 0x7FFF) or 0x8000
      val lo = len and 0xFFFF
      out.write(hi and 0xFF)
      out.write((hi ushr 8) and 0xFF)
      out.write(lo and 0xFF)
      out.write((lo ushr 8) and 0xFF)
    }
  }

  private fun patchVersionCodeInTail(tail: ByteArray, strings: List<String>, newVersionCode: Int) {
    if (newVersionCode <= 0) return
    val buf = ByteBuffer.wrap(tail).order(ByteOrder.LITTLE_ENDIAN)
    var pos = 0
    var resourceIds = IntArray(0)

    while (pos + 8 <= tail.size) {
      val type = buf.getShort(pos).toInt() and 0xFFFF
      val chunkSize = buf.getInt(pos + 4)
      if (chunkSize <= 0 || pos + chunkSize > tail.size) break

      when (type) {
        RES_XML_RESOURCE_MAP_TYPE -> {
          val headerSize = buf.getShort(pos + 2).toInt() and 0xFFFF
          val count = (chunkSize - headerSize) / 4
          resourceIds = IntArray(count) { i ->
            buf.getInt(pos + headerSize + i * 4)
          }
        }
        RES_XML_START_ELEMENT_TYPE -> {
          val headerSize = buf.getShort(pos + 2).toInt() and 0xFFFF
          val nameIdx = buf.getInt(pos + headerSize + 4)
          val elemName = strings.getOrNull(nameIdx)
          if (elemName == "manifest") {
            val attrStart = buf.getShort(pos + headerSize + 8).toInt() and 0xFFFF
            val attrSize = buf.getShort(pos + headerSize + 10).toInt() and 0xFFFF
            val attrCount = buf.getShort(pos + headerSize + 12).toInt() and 0xFFFF
            for (i in 0 until attrCount) {
              val attrPos = pos + headerSize + attrStart + i * attrSize
              if (attrPos + 20 > tail.size) break
              val attrNameIdx = buf.getInt(attrPos + 4)
              val resId = resourceIds.getOrNull(attrNameIdx) ?: 0
              val attrName = strings.getOrNull(attrNameIdx)
              val dataType = buf.get(attrPos + 15).toInt() and 0xFF
              if ((resId == ATTR_VERSION_CODE_RES_ID || attrName == "versionCode") &&
                (dataType == TYPE_INT_DEC || dataType == TYPE_INT_HEX)
              ) {
                buf.putInt(attrPos + 16, newVersionCode)
              }
            }
          }
        }
      }
      pos += chunkSize
    }
  }
}
