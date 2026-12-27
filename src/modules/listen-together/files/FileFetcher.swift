import Foundation
import Network

/// Fetches song files from the host's FileServer into `directory` (`<songId>.m4a`), for the offline party: a
/// FileTransfer per song. Everything it holds is touched only on its serial queue.
final class FileFetcher {
  let directory: URL
  private let queue = DispatchQueue(label: "tunehub.listen-together.fetch")
  private let emit: ListenTogetherEmit
  private var transfers: [String: FileTransfer] = [:]

  init(directory: URL, emit: @escaping ListenTogetherEmit) {
    self.directory = directory
    self.emit = emit
  }

  /// The song's file, fetched unless it already is; nil when the host hasn't got it
  func fetch(host: String, port: Int, key: String, songId: String) async throws -> URL? {
    try await withCheckedThrowingContinuation { continuation in
      queue.async {
        self.start(host: host, port: port, key: key, songId: songId) { continuation.resume(with: $0) }
      }
    }
  }

  /// Stops every fetch under way: each fails
  func cancelAll() {
    queue.async { self.transfers.values.forEach { $0.cancel() } }
  }

  /// Deletes the fetched files but `keep`'s (song ids), and every unfinished one
  func clear(keep: Set<String>) {
    queue.async {
      self.transfers.values.forEach { $0.cancel() }
      let files = (try? FileManager.default.contentsOfDirectory(at: self.directory, includingPropertiesForKeys: nil)) ?? []
      files
        .filter { $0.pathExtension != FileLines.fileExtension || !keep.contains($0.deletingPathExtension().lastPathComponent) }
        .forEach { try? FileManager.default.removeItem(at: $0) }
    }
  }

  private func start(
    host: String,
    port: Int,
    key: String,
    songId: String,
    completion: @escaping (Result<URL?, Error>) -> Void
  ) {
    guard FileLines.isSongId(songId) else {
      completion(.failure(ListenTogetherError.invalidSongId(songId)))
      return
    }
    guard let endpointPort = UInt16(exactly: port).flatMap(NWEndpoint.Port.init(rawValue:)) else {
      completion(.failure(ListenTogetherError.invalidAddress(host, port)))
      return
    }
    let target = directory.appendingPathComponent("\(songId).\(FileLines.fileExtension)")
    if FileManager.default.fileExists(atPath: target.path) {
      completion(.success(target))
      return
    }
    do {
      try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
    } catch {
      completion(.failure(error))
      return
    }
    let transfer = FileTransfer(
      connection: NWConnection(host: NWEndpoint.Host(host), port: endpointPort, using: .tcp),
      queue: queue,
      request: Data("\(FileLines.get) \(key) \(songId)\n".utf8),
      part: directory.appendingPathComponent("\(songId).part"),
      target: target,
      onProgress: { [weak self] received, total in
        self?.emit(
          ListenTogetherEvent.fileProgress,
          ["songId": songId, "received": Double(received), "total": Double(total)]
        )
      }
    )
    transfers[songId]?.cancel()
    transfers[songId] = transfer
    transfer.start { [weak self, weak transfer] result in
      if let self, let transfer, transfers[songId] === transfer {
        transfers[songId] = nil
      }
      completion(result)
    }
  }
}
