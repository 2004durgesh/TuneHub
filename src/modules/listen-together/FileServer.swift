import Foundation
import Network

/// Serves a host's song files to its guests, for the offline party (FileLines). Songs are looked up by id in
/// `directories`, and only for a guest with the session's key. Everything it holds is touched only on its serial
/// queue, which also reads the files, a chunk at a time.
final class FileServer {
  private static let chunkSize = 64 * 1024
  private let queue = DispatchQueue(label: "tunehub.listen-together.files")
  private var listener: NWListener?
  // Starts asked for while the listener gets ready: they all get its port
  private var starting: [CheckedContinuation<Int, Error>] = []
  private var directories: [URL] = []
  private var key: String?

  /// Serves `directories` to holders of `key`, starting if it isn't running; returns the port
  func start(directories: [URL], key: String) async throws -> Int {
    try await withCheckedThrowingContinuation { continuation in
      queue.async { self.listen(directories: directories, key: key, continuation) }
    }
  }

  func stop() {
    queue.async {
      self.key = nil
      self.listener?.cancel()
      self.listener = nil
      self.finishStarting(.failure(CancellationError()))
    }
  }

  private func listen(directories: [URL], key: String, _ continuation: CheckedContinuation<Int, Error>) {
    self.directories = directories
    self.key = key
    if let listener {
      if listener.state == .ready, let port = listener.port {
        continuation.resume(returning: Int(port.rawValue))
      } else {
        starting.append(continuation)
      }
      return
    }
    starting.append(continuation)
    let created: NWListener
    do {
      created = try NWListener(using: .tcp, on: .any)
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
        created.cancel()
        if listener === created {
          listener = nil
        }
        finishStarting(.failure(error))
      default:
        break
      }
    }
    created.newConnectionHandler = { [weak self] connection in self?.serve(connection) }
    listener = created
    created.start(queue: queue)
  }

  private func finishStarting(_ result: Result<Int, Error>) {
    let waiting = starting
    starting = []
    waiting.forEach { $0.resume(with: result) }
  }

  private func serve(_ connection: NWConnection) {
    connection.start(queue: queue)
    readRequest(on: connection, buffer: Data())
  }

  private func readRequest(on connection: NWConnection, buffer: Data) {
    connection.receive(minimumIncompleteLength: 1, maximumLength: FileLines.maxLine) { [weak self] data, _, isComplete, error in
      guard let self else {
        connection.cancel()
        return
      }
      var request = buffer
      if let data {
        request.append(data)
      }
      if let newline = request.firstIndex(of: 0x0A) {
        respond(to: String(decoding: request[request.startIndex..<newline], as: UTF8.self), on: connection)
      } else if isComplete || error != nil || request.count > FileLines.maxLine {
        connection.cancel()
      } else {
        readRequest(on: connection, buffer: request)
      }
    }
  }

  private func respond(to request: String, on connection: NWConnection) {
    guard let file = file(for: request),
          let size = (try? FileManager.default.attributesOfItem(atPath: file.path))?[.size] as? Int,
          let handle = try? FileHandle(forReadingFrom: file)
    else {
      connection.send(content: Data("\(FileLines.no)\n".utf8), completion: .contentProcessed { _ in })
      finish(connection)
      return
    }
    connection.send(content: Data("\(FileLines.ok)\(size)\n".utf8), completion: .contentProcessed { _ in })
    sendChunks(of: handle, on: connection)
  }

  private func sendChunks(of handle: FileHandle, on connection: NWConnection) {
    guard let chunk = try? handle.read(upToCount: Self.chunkSize), !chunk.isEmpty else {
      try? handle.close()
      finish(connection)
      return
    }
    connection.send(content: chunk, completion: .contentProcessed { [weak self] error in
      guard let self, error == nil else {
        try? handle.close()
        connection.cancel()
        return
      }
      sendChunks(of: handle, on: connection)
    })
  }

  /// Closes once everything sent is written
  private func finish(_ connection: NWConnection) {
    let closeWhenSent = NWConnection.SendCompletion.contentProcessed { _ in connection.cancel() }
    connection.send(content: nil, contentContext: .finalMessage, isComplete: true, completion: closeWhenSent)
  }

  private func file(for request: String) -> URL? {
    let parts = request.split(separator: " ").map(String.init)
    guard let key, parts.count == 3, parts[0] == FileLines.get, parts[1] == key, FileLines.isSongId(parts[2]) else {
      return nil
    }
    return directories
      .map { $0.appendingPathComponent("\(parts[2]).\(FileLines.fileExtension)") }
      .first { FileManager.default.fileExists(atPath: $0.path) }
  }
}
