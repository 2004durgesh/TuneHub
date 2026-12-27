package com.anonymous.tunehub.modules

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.net.Uri
import android.util.Log
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/**
 * Listen Together's transport: a session server for the host, a client for a guest, DNS-SD to find each other, and
 * the monotonic clock both sides time playback by. Messages are JSON lines JS writes and reads; clock sync is native.
 */
class ListenTogetherModule : Module() {
  private val emit: ListenTogetherEmit = { name, body -> sendEvent(name, body) }
  private val server = SessionServer(emit)
  private val client = SessionClient(emit)
  private val advertiserHolder = lazy { ServiceAdvertiser(context()) }
  private val advertiser by advertiserHolder
  private val browserHolder = lazy { ServiceBrowser(context(), emit) }
  private val browser by browserHolder
  private val hotspotHolder = lazy { LocalHotspot(context()) }
  private val hotspot by hotspotHolder
  private val files = FileServer()
  private val fetcherHolder = lazy { FileFetcher(File(context().cacheDir, "listen-together"), emit) }
  private val fetcher by fetcherHolder

  override fun definition() = ModuleDefinition {
    Name("ListenTogetherModule")

    Events(
      ListenTogetherEvent.SERVICE_FOUND,
      ListenTogetherEvent.SERVICE_LOST,
      ListenTogetherEvent.PEER_JOINED,
      ListenTogetherEvent.PEER_LEFT,
      ListenTogetherEvent.MESSAGE,
      ListenTogetherEvent.HOST_MESSAGE,
      ListenTogetherEvent.DISCONNECTED,
      ListenTogetherEvent.CLOCK,
      ListenTogetherEvent.FILE_PROGRESS,
    )

    Function("now") { MonotonicClock.nowMs() }

    // The sync lab's lines, for `adb logcat -s TuneHubLab` in any build
    Function("log") { line: String -> Log.i(LAB_LOG_TAG, line) }

    // Lists network interfaces, so off the JS thread
    AsyncFunction("lanAddress") { LanAddress.current() }

    AsyncFunction("startServer") { preferredPort: Int -> server.start(preferredPort) }

    AsyncFunction("stopServer") { server.stop() }

    AsyncFunction("advertise") { name: String, port: Int, txt: Map<String, String> ->
      advertiser.advertise(name, port, txt)
    }

    AsyncFunction("stopAdvertising") { advertiser.stop() }

    Function("send") { peerId: String, line: String -> server.send(peerId, line) }

    Function("kick") { peerId: String -> server.kick(peerId) }

    AsyncFunction("startBrowsing") { browser.start() }

    AsyncFunction("stopBrowsing") { browser.stop() }

    // Blocks until connected: on IO, not the one thread every AsyncFunction in the app shares
    AsyncFunction("connect") Coroutine { host: String, port: Int ->
      withContext(Dispatchers.IO) { client.connect(host, port) }
    }

    Function("sendToHost") { line: String -> client.send(line) }

    AsyncFunction("disconnect") { client.disconnect() }

    // The host's downloads, and what it fetched itself as a guest before taking over
    AsyncFunction("serveFiles") { directoryUri: String, key: String ->
      files.start(listOf(fileAt(directoryUri), fetcher.directory), key)
    }

    AsyncFunction("stopServingFiles") { files.stop() }

    AsyncFunction("fetchFile") Coroutine { host: String, port: Int, key: String, songId: String ->
      withContext(Dispatchers.IO) { fetcher.fetch(host, port, key, songId) }?.let { Uri.fromFile(it).toString() }
    }

    AsyncFunction("clearFetchedFiles") { keep: List<String> -> fetcher.clear(keep.toSet()) }

    // Google's scanner draws its own screen; the colours are for iOS's
    AsyncFunction("scanCode") Coroutine { _: Map<String, Any?> ->
      QrScanner.scan(requireNotNull(appContext.currentActivity) { "No activity to scan from" })
    }

    AsyncFunction("startLocalHotspot") Coroutine { ->
      if (requestHotspotPermission(appContext.permissions)) hotspot.start() else null
    }

    AsyncFunction("stopLocalHotspot") { hotspot.stop() }

    AsyncFunction("copyText") { text: String ->
      context().getSystemService(ClipboardManager::class.java)
        .setPrimaryClip(ClipData.newPlainText("TuneHub", text))
    }.runOnQueue(Queues.MAIN)

    OnDestroy {
      client.close()
      server.stop()
      files.stop()
      // Only what was used: creating them needs the React context, which may be gone by now
      if (advertiserHolder.isInitialized()) advertiser.stop()
      if (browserHolder.isInitialized()) browser.close()
      if (hotspotHolder.isInitialized()) hotspot.stop()
      if (fetcherHolder.isInitialized()) fetcher.cancelAll()
    }
  }

  private companion object {
    const val LAB_LOG_TAG = "TuneHubLab"
  }

  private fun fileAt(uri: String) = File(requireNotNull(Uri.parse(uri).path) { "Not a file: $uri" })

  private fun context(): Context = requireNotNull(appContext.reactContext) { "No React context" }.applicationContext
}
