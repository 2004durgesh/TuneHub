package com.anonymous.tunehub.modules

import java.net.InetSocketAddress
import java.net.Socket
import java.util.concurrent.Executors
import java.util.concurrent.ScheduledFuture
import java.util.concurrent.TimeUnit

/**
 * A guest's side of a session: one LineConnection to the host. It pings the host's clock (a burst on connecting, then
 * every few seconds), keeps the estimate (ClockSync, on the reader thread) and hands every other line to JS.
 */
internal class SessionClient(private val emit: (String, Map<String, Any?>) -> Unit) {
  private val pinger = Executors.newSingleThreadScheduledExecutor()
  private var connection: LineConnection? = null
  private var pings: ScheduledFuture<*>? = null

  /** Connects to the host, leaving any current session; blocks until connected (JS calls it on its async queue) */
  fun connect(host: String, port: Int) {
    disconnect()
    val socket = Socket()
    socket.tcpNoDelay = true
    socket.keepAlive = true
    socket.connect(InetSocketAddress(host, port), CONNECT_TIMEOUT_MS)
    val clock = ClockSync()
    lateinit var opened: LineConnection
    opened = LineConnection(
      socket,
      onLine = { line, receivedAt -> onLine(clock, line, receivedAt) },
      onClosed = { onClosed(opened) },
    )
    synchronized(this) { connection = opened }
    opened.start("ListenTogetherClient")
    schedulePing(opened, sent = 0)
  }

  fun send(line: String) {
    synchronized(this) { connection }?.send(line)
  }

  /** Leaves the session; JS asked, so no disconnect event */
  fun disconnect() {
    val leaving = synchronized(this) {
      pings?.cancel(false)
      pings = null
      connection.also { connection = null }
    }
    leaving?.close()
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
      emit(ListenTogetherEvent.MESSAGE, mapOf("peerId" to HOST, "line" to line))
      return
    }
    val times = line.substring(ClockLines.PONG.length).split(' ').mapNotNull { it.toDoubleOrNull() }
    if (times.size != 3) return
    clock.add(times[0], times[1], times[2], receivedAt)
    emit(ListenTogetherEvent.CLOCK, mapOf("offsetMs" to clock.offsetMs, "roundTripMs" to clock.roundTripMs))
  }

  private fun onClosed(closed: LineConnection) {
    val lost = synchronized(this) {
      if (connection !== closed) return@synchronized false
      pings?.cancel(false)
      pings = null
      connection = null
      true
    }
    if (lost) emit(ListenTogetherEvent.DISCONNECTED, mapOf("reason" to "lost"))
  }

  private companion object {
    const val HOST = "host"
    const val CONNECT_TIMEOUT_MS = 5000
    const val BURST = 8
    const val BURST_INTERVAL_MS = 120L
    const val INTERVAL_MS = 2000L
  }
}
