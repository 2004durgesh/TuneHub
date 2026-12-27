package com.anonymous.tunehub.modules

import java.io.BufferedInputStream
import java.io.IOException
import java.net.Socket
import java.util.concurrent.Executors
import java.util.concurrent.RejectedExecutionException
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.concurrent.thread

/**
 * One session connection carrying newline-delimited lines (ClockLines and JSON messages). It reads on a thread of its
 * own and writes in order on a single writer thread, so JS, the reader and the pinger can all send.
 */
internal class LineConnection(
  private val socket: Socket,
  private val onLine: (line: String, receivedAt: Double) -> Unit,
  private val onClosed: () -> Unit,
) {
  private val writer = Executors.newSingleThreadExecutor()
  private val closed = AtomicBoolean(false)

  val address: String = socket.inetAddress?.hostAddress.orEmpty()

  fun start(name: String) {
    thread(name = name, isDaemon = true) { read() }
  }

  fun send(line: String) {
    sendBuilt { line }
  }

  /** Builds the line on the writer thread just before writing it, so a clock line's time is when it really left */
  fun sendBuilt(build: () -> String) {
    enqueue { write(build()) }
  }

  /** Closes once everything sent so far is written, so a parting message still arrives */
  fun closeAfterSending() {
    enqueue { close() }
  }

  fun close() {
    if (!closed.compareAndSet(false, true)) return
    writer.shutdown()
    try {
      socket.close()
    } catch (e: IOException) {
      // Already gone
    }
    onClosed()
  }

  // Ends at a peer sending one endless line, as on iOS
  private fun read() {
    try {
      val input = BufferedInputStream(socket.getInputStream())
      while (true) {
        val line = input.readLineUpTo(MAX_LINE_BYTES) ?: break
        onLine(line, MonotonicClock.nowMs())
      }
    } catch (e: IOException) {
      // The peer went away, or this side closed the socket
    }
    close()
  }

  // Another thread can close the connection (and shut the writer down) between the check and the queueing
  private fun enqueue(task: () -> Unit) {
    if (closed.get()) return
    try {
      writer.execute(task)
    } catch (e: RejectedExecutionException) {
      // Closed meanwhile: nothing more goes out
    }
  }

  private fun write(line: String) {
    try {
      val output = socket.getOutputStream()
      output.write((line + "\n").toByteArray(Charsets.UTF_8))
      output.flush()
    } catch (e: IOException) {
      close()
    }
  }

  private companion object {
    const val MAX_LINE_BYTES = 4 * 1024 * 1024
  }
}
