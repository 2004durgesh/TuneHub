package com.anonymous.tunehub.modules

import java.io.ByteArrayOutputStream
import java.io.InputStream

/** One `\n`-ended line, read a byte at a time so nothing after it is consumed; null at the end or past `limit` bytes */
internal fun InputStream.readHeaderLine(limit: Int): String? {
  val line = ByteArrayOutputStream()
  while (line.size() <= limit) {
    val byte = read()
    if (byte == -1) return null
    if (byte == '\n'.code) return line.toString(Charsets.UTF_8.name())
    line.write(byte)
  }
  return null
}
