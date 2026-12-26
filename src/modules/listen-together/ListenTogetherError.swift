import Foundation

/// Why a Listen Together call failed, as JS sees it
enum ListenTogetherError: LocalizedError {
  case invalidAddress(String, Int)
  case timedOut
  case closed

  var errorDescription: String? {
    switch self {
    case let .invalidAddress(host, port):
      return "Not a valid address: \(host):\(port)"
    case .timedOut:
      return "The host didn't answer"
    case .closed:
      return "The connection closed"
    }
  }
}
