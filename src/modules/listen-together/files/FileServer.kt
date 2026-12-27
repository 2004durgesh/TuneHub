package com.anonymous.tunehub.modules

import java.io.File
import java.io.IOException
import java.net.ServerSocket
import java.net.Socket
import kotlin.concurrent.thread

/**
 * Serves a host's song files to its guests, for the offline party (FileLines). Songs are looked up by id in
 * `directories`, and only for a guest with the session's key. `start` and `stop` come from JS's async queue; each
 * request is served on a thread of its own, which reads the key and directories, hence volatile.
 */
internal class FileServer {
  private var listening: ServerSocket? = null
  @Volatile private var key: String? = null
  @Volatile private var directories: List<File> = emptyList()

  /** Serves `directories` to holders of `key`, starting if it isn't running; returns the port */
  @Synchronized
  fun start(directories: List<File>, key: String): Int {
    this.directories = directories
    this.key = key
    listening?.takeIf { !it.isClosed }?.let { return it.localPort }
    val socket = ServerSocket(0)
    listening = socket
    thread(name = "ListenTogetherFiles", isDaemon = true) { accept(socket) }
    return socket.localPort
  }

  @Synchronized
  fun stop() {
    key = null
    try {
      listening?.close()
    } catch (e: IOException) {
      // Already closed
    }
    listening = null
  }

  private fun accept(socket: ServerSocket) {
    while (!socket.isClosed) {
      val client = try {
        socket.accept()
      } catch (e: IOException) {
        // Stopped, or the socket failed: closed either way, so the next start listens again
        runCatching { socket.close() }
        return
      }
      thread(name = "ListenTogetherFile", isDaemon = true) { serve(client) }
    }
  }

  private fun serve(client: Socket) {
    try {
      client.use { socket ->
        socket.soTimeout = REQUEST_TIMEOUT_MS
        val output = socket.getOutputStream()
        val file = socket.getInputStream().readLineUpTo(FileLines.MAX_LINE)?.let { fileFor(it) }
        if (file == null) {
          output.write("${FileLines.NO}\n".toByteArray())
          output.flush()
          return
        }
        output.write("${FileLines.OK}${file.length()}\n".toByteArray())
        file.inputStream().use { it.copyTo(output, CHUNK_BYTES) }
        output.flush()
      }
    } catch (e: IOException) {
      // The guest went away mid-file: it fetches again or streams
    }
  }

  private fun fileFor(request: String): File? {
    val expected = key ?: return null
    val parts = request.split(' ')
    if (parts.size != 3 || parts[0] != FileLines.GET || parts[1] != expected) return null
    if (!FileLines.SONG_ID.matches(parts[2])) return null
    return directories.map { File(it, "${parts[2]}.${FileLines.EXTENSION}") }.firstOrNull { it.isFile }
  }

  private companion object {
    const val REQUEST_TIMEOUT_MS = 10_000
    const val CHUNK_BYTES = 64 * 1024
  }
}
