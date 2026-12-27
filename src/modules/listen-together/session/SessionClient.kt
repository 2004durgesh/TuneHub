package com.anonymous.tunehub.modules

import java.io.IOException
import java.net.InetSocketAddress
import java.net.Socket
import java.util.concurrent.Executors
import java.util.concurrent.ScheduledFuture
import java.util.concurrent.TimeUnit

/**
 * A guest's side of a session: one LineConnection to the host. It pings the host's clock (a burst on connecting, then
 * every few seconds), keeps the estimate (ClockSync, on the reader thread) and hands every other line to JS.
 */
internal class SessionClient(private val emit: ListenTogetherEmit) {
  private val pinger = Executors.newSingleThreadScheduledExecutor()
  private var connection: LineConnection? = null
  private var connecting: Socket? = null
  private var pings: ScheduledFuture<*>? = null

  /** Connects to the host, leaving any current session; blocks until connected (JS calls it on IO) */
  fun connect(host: String, port: Int) {
    disconnect()
    val socket = Socket()
    socket.tcpNoDelay = true
    socket.keepAlive = true
    synchronized(this) { connecting = socket }
    try {
      socket.connect(InetSocketAddress(host, port), CONNECT_TIMEOUT_MS)
    } finally {
      synchronized(this) { if (connecting === socket) connecting = null }
    }
    // A disconnect while it connected closed it
    if (socket.isClosed) throw IOException("Disconnected while connecting")
    val clock = ClockSync()
    lateinit var opened: LineConnection
    opened = LineConnection(
      socket,
      onLine = { line, receivedAt -> onLine(clock, line, receivedAt) },
      onClosed = { onClosed(opened) },
    )
    // Another connect can finish in between: the last one stays
    val replaced = synchronized(this) { connection.also { connection = opened } }
    replaced?.close()
    opened.start("ListenTogetherClient")
    schedulePing(opened, sent = 0)
  }

  fun send(line: String) {
    synchronized(this) { connection }?.send(line)
  }

  /** Leaves the session (or stops connecting to one); JS asked, so no disconnect event */
  fun disconnect() {
    val (leaving, stopped) = synchronized(this) {
      pings?.cancel(false)
      pings = null
      val open = connection
      val pending = connecting
      connection = null
      connecting = null
      open to pending
    }
    leaving?.close()
    try {
      stopped?.close()
    } catch (e: IOException) {
      // Already closed
    }
  }

  /** The module is going: disconnects and lets the pinger's thread go */
  fun close() {
    disconnect()
    pinger.shutdownNow()
  }

  private fun schedulePing(target: LineConnection, sent: Int) {
    val delay = if (sent < BURST) BURST_INTERVAL_MS else INTERVAL_MS
    val next = pinger.schedule({
      target.sendBuilt { "${ClockLines.PING}${MonotonicClock.nowMs()}" }
      schedulePing(target, sent + 1)
    }, if (sent == 0) 0 else delay, TimeUnit.MILLISECONDS)
    synchronized(this) {
      if (connection === target) pings = next else next.cancel(false)
    }
  }

  private fun onLine(clock: ClockSync, line: String, receivedAt: Double) {
    if (!line.startsWith(ClockLines.PONG)) {
      emit(ListenTogetherEvent.HOST_MESSAGE, mapOf("line" to line))
      return
    }
    val times = line.substring(ClockLines.PONG.length).split(' ').mapNotNull { it.toDoubleOrNull() }
    if (times.size != 3) return
    clock.add(times[0], times[1], times[2], receivedAt)
    emit(ListenTogetherEvent.CLOCK, mapOf("offsetMs" to clock.offsetMs))
  }

  private fun onClosed(closed: LineConnection) {
    val lost = synchronized(this) {
      if (connection !== closed) return@synchronized false
      pings?.cancel(false)
      pings = null
      connection = null
      true
    }
    if (lost) emit(ListenTogetherEvent.DISCONNECTED, emptyMap())
  }

  private companion object {
    const val CONNECT_TIMEOUT_MS = 5000
    const val BURST = 8
    const val BURST_INTERVAL_MS = 120L
    const val INTERVAL_MS = 2000L
  }
}
