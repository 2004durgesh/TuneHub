import Foundation
import Network

/// The host's side of a session: one listener, a LineConnection per guest, and the Bonjour advertisement
/// (`_tunehub._tcp`), which on iOS belongs to the listener. It answers clock pings itself and hands every other line
/// to JS (`emit`). Everything it holds is touched only on its serial queue.
final class SessionServer {
  static let serviceType = "_tunehub._tcp"
  private let queue = DispatchQueue(label: "tunehub.listen-together.server")
  private let emit: ListenTogetherEmit
  private var listener: NWListener?
  // Starts asked for while the listener gets ready: they all get its port
  private var starting: [CheckedContinuation<Int, Error>] = []
  private var peers: [String: LineConnection] = [:]

  init(emit: @escaping ListenTogetherEmit) {
    self.emit = emit
  }

  /// Starts listening on `preferredPort` (or a free one when it's taken), or keeps the current one; returns the port
  func start(preferredPort: Int) async throws -> Int {
    try await withCheckedThrowingContinuation { continuation in
      queue.async { self.listen(preferredPort: preferredPort, continuation) }
    }
  }

  func stop() {
    queue.async {
      self.listener?.cancel()
      self.listener = nil
      self.finishStarting(.failure(CancellationError()))
      self.peers.values.forEach { $0.closeAfterSending() }
    }
  }

  /// Advertises the listener, replacing its TXT record if it already is
  func advertise(name: String, txt: [String: String]) {
    queue.async {
      self.listener?.service = NWListener.Service(name: name, type: Self.serviceType, txtRecord: NWTXTRecord(txt))
    }
  }

  func stopAdvertising() {
    queue.async { self.listener?.service = nil }
  }

  func send(to peerId: String, _ line: String) {
    queue.async { self.peers[peerId]?.send(line) }
  }

  func broadcast(_ line: String) {
    queue.async { self.peers.values.forEach { $0.send(line) } }
  }

  func kick(_ peerId: String) {
    queue.async { self.peers[peerId]?.closeAfterSending() }
  }

  private func listen(preferredPort: Int, _ continuation: CheckedContinuation<Int, Error>) {
    if let listener {
      if listener.state == .ready, let port = listener.port {
        continuation.resume(returning: Int(port.rawValue))
      } else {
        starting.append(continuation)
      }
      return
    }
    starting.append(continuation)
    open(port: UInt16(exactly: preferredPort).flatMap(NWEndpoint.Port.init(rawValue:)))
  }

  /// Listens on `port`, or any free one when it's nil; a taken `port` falls back to any
  private func open(port: NWEndpoint.Port?) {
    let created: NWListener
    do {
      created = try port.map { try NWListener(using: SessionParameters.tcp(), on: $0) }
        ?? NWListener(using: SessionParameters.tcp(), on: .any)
    } catch {
      finishStarting(.failure(error))
      return
    }
    created.stateUpdateHandler = { [weak self, weak created] state in
      guard let self, let created else {
        return
      }
      switch state {
      case .ready:
        finishStarting(.success(Int(created.port?.rawValue ?? 0)))
      case let .failed(error):
        discard(created)
        if port != nil {
          // Taken, by another app or a session that hasn't let go of it yet
          open(port: nil)
        } else {
          finishStarting(.failure(error))
        }
      default:
        break
      }
    }
    created.newConnectionHandler = { [weak self] connection in self?.accept(connection) }
    listener = created
    created.start(queue: queue)
  }

  private func finishStarting(_ result: Result<Int, Error>) {
    let waiting = starting
    starting = []
    waiting.forEach { $0.resume(with: result) }
  }

  private func discard(_ failed: NWListener) {
    failed.cancel()
    if listener === failed {
      listener = nil
    }
  }

  private func accept(_ accepted: NWConnection) {
    let peerId = UUID().uuidString
    let connection = LineConnection(connection: accepted, queue: queue)
    connection.onLine = { [weak self, weak connection] line, receivedAt in
      guard let self, let connection else {
        return
      }
      handle(line, receivedAt: receivedAt, from: peerId, on: connection)
    }
    connection.onClosed = { [weak self] in
      self?.peers[peerId] = nil
      self?.emit(ListenTogetherEvent.peerLeft, ["peerId": peerId])
    }
    peers[peerId] = connection
    emit(ListenTogetherEvent.peerJoined, ["peerId": peerId, "address": connection.address])
    connection.start()
  }

  private func handle(_ line: String, receivedAt: Double, from peerId: String, on connection: LineConnection) {
    if line.hasPrefix(ClockLines.ping) {
      let sentAt = line.dropFirst(ClockLines.ping.count)
      connection.send("\(ClockLines.pong)\(sentAt) \(receivedAt) \(MonotonicClock.nowMs())")
      return
    }
    emit(ListenTogetherEvent.message, ["peerId": peerId, "line": line])
  }
}
