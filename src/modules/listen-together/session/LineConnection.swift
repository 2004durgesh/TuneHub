import Foundation
import Network

/// One session connection carrying newline-delimited lines (ClockLines and JSON messages). Everything it holds is
/// touched only on its owner's serial queue.
final class LineConnection {
  private static let maxBuffer = 4 * 1024 * 1024
  private let connection: NWConnection
  private let queue: DispatchQueue
  private var buffer = Data()
  private var closed = false

  var onReady: (() -> Void)?
  var onLine: ((_ line: String, _ receivedAt: Double) -> Void)?
  var onClosed: (() -> Void)?

  init(connection: NWConnection, queue: DispatchQueue) {
    self.connection = connection
    self.queue = queue
  }

  var address: String {
    if case let .hostPort(host, _) = connection.endpoint {
      return "\(host)"
    }
    return ""
  }

  func start() {
    // Not `.waiting`: a connection also waits there while iOS asks for Local Network access, and turns ready once
    // allowed (the connect timeout bounds it)
    connection.stateUpdateHandler = { [weak self] state in
      switch state {
      case .ready:
        self?.onReady?()
      case .failed, .cancelled:
        self?.close()
      default:
        break
      }
    }
    connection.start(queue: queue)
    receive()
  }

  func send(_ line: String) {
    guard !closed else {
      return
    }
    connection.send(content: Data((line + "\n").utf8), completion: .contentProcessed { [weak self] error in
      if error != nil {
        self?.close()
      }
    })
  }

  /// Closes once everything sent so far is written, so a parting message still arrives
  func closeAfterSending() {
    guard !closed else {
      return
    }
    let closeWhenSent = NWConnection.SendCompletion.contentProcessed { [weak self] _ in self?.close() }
    connection.send(content: nil, contentContext: .finalMessage, isComplete: true, completion: closeWhenSent)
  }

  func close() {
    guard !closed else {
      return
    }
    closed = true
    connection.cancel()
    onClosed?()
  }

  private func receive() {
    connection.receive(minimumIncompleteLength: 1, maximumLength: 64 * 1024) { [weak self] data, _, isComplete, error in
      guard let self else {
        return
      }
      if let data {
        buffer.append(data)
        drainLines(receivedAt: MonotonicClock.nowMs())
      }
      if isComplete || error != nil {
        close()
        return
      }
      receive()
    }
  }

  private func drainLines(receivedAt: Double) {
    while let newline = buffer.firstIndex(of: 0x0A) {
      let line = String(decoding: buffer[buffer.startIndex..<newline], as: UTF8.self)
      buffer.removeSubrange(buffer.startIndex...newline)
      onLine?(line, receivedAt)
    }
    // A peer sending one endless line
    if buffer.count > Self.maxBuffer {
      close()
    }
  }
}
