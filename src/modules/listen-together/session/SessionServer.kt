package com.anonymous.tunehub.modules

import java.io.IOException
import java.net.ServerSocket
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import kotlin.concurrent.thread

/**
 * The host's side of a session: one listening socket, a LineConnection per guest. It answers clock pings itself and
 * hands every other line to JS (`emit`). `start` and `stop` come from JS's async queue; peers are added by the accept
 * thread and removed by their reader threads, hence the concurrent map.
 */
internal class SessionServer(private val emit: ListenTogetherEmit) {
  private val peers = ConcurrentHashMap<String, LineConnection>()
  private var listening: ServerSocket? = null

  /** Starts listening on `preferredPort` (or a free one when it's taken), or keeps the current one; returns the port */
  @Synchronized
  fun start(preferredPort: Int): Int {
    listening?.takeIf { !it.isClosed }?.let { return it.localPort }
    val socket = bind(preferredPort)
    listening = socket
    thread(name = "ListenTogetherServer", isDaemon = true) { accept(socket) }
    return socket.localPort
  }

  @Synchronized
  fun stop() {
    try {
      listening?.close()
    } catch (e: IOException) {
      // Already closed
    }
    listening = null
    peers.values.forEach { it.closeAfterSending() }
  }

  private fun bind(preferredPort: Int): ServerSocket {
    try {
      return ServerSocket(preferredPort)
    } catch (e: IOException) {
      // Taken, by another app or a session that hasn't let go of it yet
      return ServerSocket(0)
    }
  }

  fun send(peerId: String, line: String) {
    peers[peerId]?.send(line)
  }

  fun kick(peerId: String) {
    peers[peerId]?.closeAfterSending()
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
      client.tcpNoDelay = true
      client.keepAlive = true
      val peerId = UUID.randomUUID().toString()
      lateinit var connection: LineConnection
      connection = LineConnection(
        client,
        onLine = { line, receivedAt -> onLine(peerId, connection, line, receivedAt) },
        onClosed = {
          peers.remove(peerId)
          emit(ListenTogetherEvent.PEER_LEFT, mapOf("peerId" to peerId))
        },
      )
      peers[peerId] = connection
      emit(ListenTogetherEvent.PEER_JOINED, mapOf("peerId" to peerId, "address" to connection.address))
      connection.start("ListenTogetherPeer")
    }
  }

  private fun onLine(peerId: String, connection: LineConnection, line: String, receivedAt: Double) {
    if (line.startsWith(ClockLines.PING)) {
      val sentAt = line.substring(ClockLines.PING.length)
      connection.sendBuilt { "${ClockLines.PONG}$sentAt $receivedAt ${MonotonicClock.nowMs()}" }
      return
    }
    emit(ListenTogetherEvent.MESSAGE, mapOf("peerId" to peerId, "line" to line))
  }
}
