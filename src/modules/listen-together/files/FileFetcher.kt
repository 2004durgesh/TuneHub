package com.anonymous.tunehub.modules

import java.io.File
import java.io.IOException
import java.io.InputStream
import java.net.InetSocketAddress
import java.net.Socket
import java.util.concurrent.ConcurrentHashMap

/**
 * Fetches song files from the host's FileServer into `directory` (`<songId>.m4a`), for the offline party. A file is
 * written as a `.part` of its own and renamed once whole, so a song file only exists complete. A fetch blocks its
 * caller (JS's IO dispatcher); `cancelAll` closes the sockets of those under way from any thread, hence the concurrent
 * map.
 */
internal class FileFetcher(val directory: File, private val emit: ListenTogetherEmit) {
  private val active = ConcurrentHashMap<String, Socket>()

  /** The song's file, fetched unless it already is; null when the host hasn't got it */
  fun fetch(host: String, port: Int, key: String, songId: String): File? {
    require(FileLines.SONG_ID.matches(songId)) { "Not a song id: $songId" }
    val target = File(directory, "$songId.${FileLines.EXTENSION}")
    if (target.isFile) return target
    directory.mkdirs()
    // Its own: a fetch of the same song it replaces cleans up after itself as it fails
    val part = File.createTempFile("$songId-", ".part", directory)
    val socket = Socket()
    active.put(songId, socket)?.close()
    try {
      socket.connect(InetSocketAddress(host, port), CONNECT_TIMEOUT_MS)
      socket.soTimeout = READ_TIMEOUT_MS
      socket.getOutputStream().apply {
        write("${FileLines.GET} $key $songId\n".toByteArray())
        flush()
      }
      val input = socket.getInputStream()
      val answer = input.readLineUpTo(FileLines.MAX_LINE) ?: throw IOException("The host didn't answer")
      if (answer == FileLines.NO) return null
      val total = answer.removePrefix(FileLines.OK).toLongOrNull() ?: throw IOException("Not a file: $answer")
      receive(input, part, songId, total)
      if (!part.renameTo(target)) throw IOException("Couldn't keep $songId")
      return target
    } finally {
      active.remove(songId, socket)
      socket.close()
      part.delete()
    }
  }

  /** Stops every fetch under way: each throws */
  fun cancelAll() {
    active.values.forEach {
      try {
        it.close()
      } catch (e: IOException) {
        // Already closed
      }
    }
  }

  /** Deletes the fetched files but `keep`'s (song ids), and every unfinished one */
  fun clear(keep: Set<String>) {
    cancelAll()
    directory.listFiles()?.forEach { file ->
      if (file.extension != FileLines.EXTENSION || file.nameWithoutExtension !in keep) file.delete()
    }
  }

  private fun receive(input: InputStream, part: File, songId: String, total: Long) {
    var received = 0L
    var reportedAt = 0.0
    part.outputStream().use { output ->
      val buffer = ByteArray(CHUNK_BYTES)
      while (received < total) {
        val count = input.read(buffer)
        if (count == -1) throw IOException("The host stopped sending $songId")
        output.write(buffer, 0, count)
        received += count
        val now = MonotonicClock.nowMs()
        if (now - reportedAt >= PROGRESS_INTERVAL_MS || received >= total) {
          reportedAt = now
          emit(
            ListenTogetherEvent.FILE_PROGRESS,
            mapOf("songId" to songId, "received" to received.toDouble(), "total" to total.toDouble()),
          )
        }
      }
    }
  }

  private companion object {
    const val CONNECT_TIMEOUT_MS = 4000
    const val READ_TIMEOUT_MS = 10_000
    const val CHUNK_BYTES = 64 * 1024
    const val PROGRESS_INTERVAL_MS = 100.0
  }
}
