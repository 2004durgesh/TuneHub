import Foundation
import Network

/// A guest's side of a session: one LineConnection to the host. It pings the host's clock (a burst on connecting, then
/// every few seconds), keeps the estimate (ClockSync) and hands every other line to JS. Everything it holds is touched
/// only on its serial queue.
final class SessionClient {
  private static let connectTimeout: DispatchTimeInterval = .seconds(5)
  private static let burst = 8
  private static let burstInterval: DispatchTimeInterval = .milliseconds(120)
  private static let interval: DispatchTimeInterval = .seconds(2)
  private let queue = DispatchQueue(label: "tunehub.listen-together.client")
  private let emit: ListenTogetherEmit
  private var connection: LineConnection?
  private var clock = ClockSync()
  private var pinger: DispatchSourceTimer?
  private var pingsSent = 0

  init(emit: @escaping ListenTogetherEmit) {
    self.emit = emit
  }

  /// Connects to the host, leaving any current session
  func connect(host: String, port: Int) async throws {
    try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<Void, Error>) in
      queue.async { self.open(host: host, port: port, continuation) }
    }
  }

  func send(_ line: String) {
    queue.async { self.connection?.send(line) }
  }

  /// Leaves the session; JS asked, so no disconnect event
  func disconnect() {
    queue.async { self.leave() }
  }

  private func open(host: String, port: Int, _ continuation: CheckedContinuation<Void, Error>) {
    leave()
    guard let endpointPort = UInt16(exactly: port).flatMap(NWEndpoint.Port.init(rawValue:)) else {
      continuation.resume(throwing: ListenTogetherError.invalidAddress(host, port))
      return
    }
    let opened = LineConnection(
      connection: NWConnection(host: NWEndpoint.Host(host), port: endpointPort, using: SessionParameters.tcp()),
      queue: queue
    )
    var settled = false
    var connected = false
    let timeout = DispatchWorkItem { [weak opened] in
      guard !settled else {
        return
      }
      settled = true
      opened?.close()
      continuation.resume(throwing: ListenTogetherError.timedOut)
    }
    opened.onReady = { [weak self, weak opened] in
      guard !settled, let self, let opened else {
        return
      }
      settled = true
      connected = true
      timeout.cancel()
      startPinging(opened)
      continuation.resume()
    }
    opened.onLine = { [weak self] line, receivedAt in self?.handle(line, receivedAt: receivedAt) }
    opened.onClosed = { [weak self, weak opened] in
      if !settled {
        settled = true
        timeout.cancel()
        continuation.resume(throwing: ListenTogetherError.closed)
      }
      guard let self, let opened else {
        return
      }
      // Never connected (failed, or timed out): the connect failed, and there's nothing to report lost
      guard connected else {
        if connection === opened {
          connection = nil
        }
        return
      }
      lost(opened)
    }
    connection = opened
    clock = ClockSync()
    queue.asyncAfter(deadline: .now() + Self.connectTimeout, execute: timeout)
    opened.start()
  }

  private func leave() {
    stopPinging()
    let leaving = connection
    connection = nil
    leaving?.close()
  }

  private func lost(_ closed: LineConnection) {
    guard connection === closed else {
      return
    }
    connection = nil
    stopPinging()
    emit(ListenTogetherEvent.disconnected, [:])
  }

  private func startPinging(_ target: LineConnection) {
    stopPinging()
    pingsSent = 0
    let timer = DispatchSource.makeTimerSource(queue: queue)
    timer.setEventHandler { [weak self, weak target] in
      guard let self, let target else {
        return
      }
      target.send("\(ClockLines.ping)\(MonotonicClock.nowMs())")
      pingsSent += 1
      if pingsSent == Self.burst {
        pinger?.schedule(deadline: .now() + Self.interval, repeating: Self.interval)
      }
    }
    timer.schedule(deadline: .now(), repeating: Self.burstInterval)
    timer.resume()
    pinger = timer
  }

  private func stopPinging() {
    pinger?.cancel()
    pinger = nil
  }

  private func handle(_ line: String, receivedAt: Double) {
    guard line.hasPrefix(ClockLines.pong) else {
      emit(ListenTogetherEvent.hostMessage, ["line": line])
      return
    }
    let times = line.dropFirst(ClockLines.pong.count).split(separator: " ").compactMap { Double($0) }
    guard times.count == 3 else {
      return
    }
    clock.add(t0: times[0], t1: times[1], t2: times[2], t3: receivedAt)
    emit(ListenTogetherEvent.clock, ["offsetMs": clock.offsetMs])
  }
}
