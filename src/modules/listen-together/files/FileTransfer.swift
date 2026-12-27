import Foundation
import Network

/// One song file coming from the host's FileServer: the request, the `OK <length>` answer, then the bytes into a
/// `.part` file that's renamed once whole. Everything it holds is touched only on its owner's serial queue.
final class FileTransfer {
  private static let stallTimeoutMs = 10_000.0
  private static let watchInterval: DispatchTimeInterval = .seconds(2)
  private static let progressIntervalMs = 100.0
  private let connection: NWConnection
  private let queue: DispatchQueue
  private let request: Data
  private let part: URL
  private let target: URL
  private let onProgress: (_ received: Int64, _ total: Int64) -> Void
  private var completion: ((Result<URL?, Error>) -> Void)?
  private var answer = Data()
  private var total: Int64?
  private var received: Int64 = 0
  private var output: FileHandle?
  private var reportedAt = 0.0
  private var heardAt = 0.0

  init(
    connection: NWConnection,
    queue: DispatchQueue,
    request: Data,
    part: URL,
    target: URL,
    onProgress: @escaping (_ received: Int64, _ total: Int64) -> Void
  ) {
    self.connection = connection
    self.queue = queue
    self.request = request
    self.part = part
    self.target = target
    self.onProgress = onProgress
  }

  /// Starts it; `completion` gets the file, nil when the host hasn't got the song, or why it failed
  func start(completion: @escaping (Result<URL?, Error>) -> Void) {
    self.completion = completion
    connection.stateUpdateHandler = { [weak self] state in
      switch state {
      case .ready:
        self?.sendRequest()
      case let .failed(error), let .waiting(error):
        self?.finish(.failure(error))
      case .cancelled:
        self?.finish(.failure(ListenTogetherError.closed))
      default:
        break
      }
    }
    heardAt = MonotonicClock.nowMs()
    connection.start(queue: queue)
    watch()
  }

  func cancel() {
    finish(.failure(CancellationError()))
  }

  private func sendRequest() {
    connection.send(content: request, completion: .contentProcessed { [weak self] error in
      if let error {
        self?.finish(.failure(error))
      }
    })
    receive()
  }

  private func receive() {
    connection.receive(minimumIncompleteLength: 1, maximumLength: 64 * 1024) { [weak self] data, _, isComplete, error in
      guard let self, completion != nil else {
        return
      }
      if let data, !data.isEmpty {
        heardAt = MonotonicClock.nowMs()
        do {
          try take(data)
        } catch {
          finish(.failure(error))
        }
      }
      guard completion != nil else {
        return
      }
      if let error {
        finish(.failure(error))
      } else if isComplete {
        finish(.failure(ListenTogetherError.closed))
      } else {
        receive()
      }
    }
  }

  private func take(_ data: Data) throws {
    if let total {
      try write(data, of: total)
      return
    }
    answer.append(data)
    guard let newline = answer.firstIndex(of: 0x0A) else {
      if answer.count > FileLines.maxLine {
        throw ListenTogetherError.badAnswer(String(decoding: answer.prefix(FileLines.maxLine), as: UTF8.self))
      }
      return
    }
    let line = String(decoding: answer[answer.startIndex..<newline], as: UTF8.self)
    if line == FileLines.no {
      finish(.success(nil))
      return
    }
    guard line.hasPrefix(FileLines.ok), let length = Int64(line.dropFirst(FileLines.ok.count)) else {
      throw ListenTogetherError.badAnswer(line)
    }
    FileManager.default.createFile(atPath: part.path, contents: nil)
    output = try FileHandle(forWritingTo: part)
    total = length
    try write(Data(answer[answer.index(after: newline)...]), of: length)
  }

  private func write(_ data: Data, of total: Int64) throws {
    try output?.write(contentsOf: data)
    received += Int64(data.count)
    let now = MonotonicClock.nowMs()
    if now - reportedAt >= Self.progressIntervalMs || received >= total {
      reportedAt = now
      onProgress(received, total)
    }
    if received >= total {
      try output?.close()
      output = nil
      try? FileManager.default.removeItem(at: target)
      try FileManager.default.moveItem(at: part, to: target)
      finish(.success(target))
    }
  }

  // A host gone quiet mid-file (or never there) doesn't close the connection
  private func watch() {
    queue.asyncAfter(deadline: .now() + Self.watchInterval) { [weak self] in
      guard let self, completion != nil else {
        return
      }
      if MonotonicClock.nowMs() - heardAt > Self.stallTimeoutMs {
        finish(.failure(ListenTogetherError.timedOut))
      } else {
        watch()
      }
    }
  }

  private func finish(_ result: Result<URL?, Error>) {
    guard let completion else {
      return
    }
    self.completion = nil
    try? output?.close()
    output = nil
    connection.stateUpdateHandler = nil
    connection.cancel()
    try? FileManager.default.removeItem(at: part)
    completion(result)
  }
}
