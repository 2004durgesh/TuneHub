package com.anonymous.tunehub.modules

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Listen Together's transport: a session server for the host, a client for a guest, DNS-SD to find each other, and
 * the monotonic clock both sides time playback by. Messages are JSON lines JS writes and reads; clock sync is native.
 */
class ListenTogetherModule : Module() {
  private val emit: (String, Map<String, Any?>) -> Unit = { name, body -> sendEvent(name, body) }
  private val server = SessionServer(emit)
  private val client = SessionClient(emit)
  private val advertiserHolder = lazy { ServiceAdvertiser(context()) }
  private val advertiser by advertiserHolder
  private val browserHolder = lazy { ServiceBrowser(context(), emit) }
  private val browser by browserHolder
  private val hotspotHolder = lazy { LocalHotspot(context()) }
  private val hotspot by hotspotHolder

  override fun definition() = ModuleDefinition {
    Name("ListenTogetherModule")

    Events(
      ListenTogetherEvent.SERVICE_FOUND,
      ListenTogetherEvent.SERVICE_LOST,
      ListenTogetherEvent.PEER_JOINED,
      ListenTogetherEvent.PEER_LEFT,
      ListenTogetherEvent.MESSAGE,
      ListenTogetherEvent.DISCONNECTED,
      ListenTogetherEvent.CLOCK,
    )

    Function("now") { MonotonicClock.nowMs() }

    // Lists network interfaces, so off the JS thread
    AsyncFunction("lanAddress") { lanAddress() }

    AsyncFunction("startServer") { preferredPort: Int -> server.start(preferredPort) }

    AsyncFunction("stopServer") { server.stop() }

    AsyncFunction("advertise") { name: String, port: Int, txt: Map<String, String> ->
      advertiser.advertise(name, port, txt)
    }

    AsyncFunction("stopAdvertising") { advertiser.stop() }

    Function("send") { peerId: String, line: String -> server.send(peerId, line) }

    Function("broadcast") { line: String -> server.broadcast(line) }

    Function("kick") { peerId: String -> server.kick(peerId) }

    AsyncFunction("startBrowsing") { browser.start() }

    AsyncFunction("stopBrowsing") { browser.stop() }

    AsyncFunction("connect") { host: String, port: Int -> client.connect(host, port) }

    Function("sendToHost") { line: String -> client.send(line) }

    AsyncFunction("disconnect") { client.disconnect() }

    // Google's scanner draws its own screen; the colours are for iOS's
    AsyncFunction("scanCode") Coroutine { _: Map<String, String> ->
      QrScanner.scan(requireNotNull(appContext.currentActivity) { "No activity to scan from" })
    }

    AsyncFunction("startLocalHotspot") Coroutine { ->
      check(requestHotspotPermission(appContext.permissions)) { "No permission for a hotspot" }
      hotspot.start()
    }

    AsyncFunction("stopLocalHotspot") { hotspot.stop() }.runOnQueue(Queues.MAIN)

    AsyncFunction("copyText") { text: String ->
      context().getSystemService(ClipboardManager::class.java)
        .setPrimaryClip(ClipData.newPlainText("TuneHub", text))
    }.runOnQueue(Queues.MAIN)

    OnDestroy {
      client.disconnect()
      server.stop()
      // Only what was used: creating them needs the React context, which may be gone by now
      if (advertiserHolder.isInitialized()) advertiser.stop()
      if (browserHolder.isInitialized()) browser.stop()
      if (hotspotHolder.isInitialized()) hotspot.stop()
    }
  }

  private fun context(): Context = requireNotNull(appContext.reactContext) { "No React context" }.applicationContext
}
