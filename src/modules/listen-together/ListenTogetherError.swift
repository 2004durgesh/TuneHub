import Foundation

/// Why a Listen Together call failed, as JS sees it
enum ListenTogetherError: LocalizedError {
  case invalidAddress(String, Int)
  case invalidSongId(String)
  case timedOut
  case closed
  case badAnswer(String)
  case scanUnavailable
  case notAFile(String)

  var errorDescription: String? {
    switch self {
    case let .invalidAddress(host, port):
      return "Not a valid address: \(host):\(port)"
    case let .invalidSongId(songId):
      return "Not a song id: \(songId)"
    case .timedOut:
      return "The host didn't answer"
    case .closed:
      return "The connection closed"
    case let .badAnswer(answer):
      return "Not an answer to a file request: \(answer)"
    case .scanUnavailable:
      return "This device can't scan codes in the app"
    case let .notAFile(uri):
      return "Not a file: \(uri)"
    }
  }
}
