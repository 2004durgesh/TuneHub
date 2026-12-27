// The app target imports Expo modules as internal (see SceneDelegate.swift), so this module is internal too
internal import ExpoModulesCore
import UIKit

/// Listen Together's transport: a session server for the host, a client for a guest, Bonjour to find each other, and
/// the monotonic clock both sides time playback by. Messages are JSON lines JS writes and reads; clock sync is native.
@ExpoModule("ListenTogetherModule")
final class ListenTogetherModule: Module {
  private lazy var server = SessionServer { [weak self] event, body in self?.sendEvent(event, body) }
  private lazy var client = SessionClient { [weak self] event, body in self?.sendEvent(event, body) }
  private lazy var browser = ServiceBrowser { [weak self] event, body in self?.sendEvent(event, body) }
  private lazy var files = FileServer()
  private lazy var fetcher = FileFetcher(
    directory: FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
      .appendingPathComponent("listen-together", isDirectory: true)
  ) { [weak self] event, body in self?.sendEvent(event, body) }

  func definition() -> ModuleDefinition {
    Events(
      ListenTogetherEvent.serviceFound,
      ListenTogetherEvent.serviceLost,
      ListenTogetherEvent.peerJoined,
      ListenTogetherEvent.peerLeft,
      ListenTogetherEvent.message,
      ListenTogetherEvent.disconnected,
      ListenTogetherEvent.clock,
      ListenTogetherEvent.fileProgress,
      ListenTogetherEvent.localNetwork
    )

    Function("now") { MonotonicClock.nowMs() }

    // The sync lab's lines, for the system log in any build
    Function("log") { (line: String) in NSLog("%@", line) }

    // Lists network interfaces, so off the JS thread
    AsyncFunction("lanAddress") { LanAddress.current() }

    AsyncFunction("startServer") { (preferredPort: Int) async throws -> Int in
      try await self.server.start(preferredPort: preferredPort)
    }

    AsyncFunction("stopServer") { self.server.stop() }

    // The port is the listener's own on iOS, which advertises itself
    AsyncFunction("advertise") { (name: String, _: Int, txt: [String: String]) in
      self.server.advertise(name: name, txt: txt)
    }

    AsyncFunction("stopAdvertising") { self.server.stopAdvertising() }

    Function("send") { (peerId: String, line: String) in self.server.send(to: peerId, line) }

    Function("broadcast") { (line: String) in self.server.broadcast(line) }

    Function("kick") { (peerId: String) in self.server.kick(peerId) }

    AsyncFunction("startBrowsing") { self.browser.start() }

    AsyncFunction("stopBrowsing") { self.browser.stop() }

    AsyncFunction("connect") { (host: String, port: Int) async throws in
      try await self.client.connect(host: host, port: port)
    }

    Function("sendToHost") { (line: String) in self.client.send(line) }

    AsyncFunction("disconnect") { self.client.disconnect() }

    // The host's downloads, and what it fetched itself as a guest before taking over
    AsyncFunction("serveFiles") { (directoryUri: String, key: String) async throws -> Int in
      guard let directory = URL(string: directoryUri), directory.isFileURL else {
        throw ListenTogetherError.notAFile(directoryUri)
      }
      return try await self.files.start(directories: [directory, self.fetcher.directory], key: key)
    }

    AsyncFunction("stopServingFiles") { self.files.stop() }

    AsyncFunction("fetchFile") { (host: String, port: Int, key: String, songId: String) async throws -> String? in
      try await self.fetcher.fetch(host: host, port: port, key: key, songId: songId)?.absoluteString
    }

    AsyncFunction("clearFetchedFiles") { (keep: [String]) in self.fetcher.clear(keep: Set(keep)) }

    AsyncFunction("scanCode") { (colors: [String: String]) async throws -> String? in
      try await QrScanner.scan(colors: colors)
    }

    // An app can't make a hotspot on iOS: the sheet sends people to Personal Hotspot instead
    AsyncFunction("startLocalHotspot") { () throws -> [String: String] in
      throw ListenTogetherError.hotspotUnavailable
    }

    AsyncFunction("stopLocalHotspot") {}

    AsyncFunction("copyText") { (text: String) in
      UIPasteboard.general.string = text
    }.runOnQueue(.main)

    OnDestroy {
      self.client.disconnect()
      self.server.stop()
      self.browser.stop()
      self.files.stop()
      self.fetcher.cancelAll()
    }
  }
}
