import Foundation

/// Why a Listen Together call failed, as JS sees it
enum ListenTogetherError: LocalizedError {
  case invalidAddress(String, Int)
  case timedOut
  case closed
  case scanUnavailable
  case cameraDenied
  case hotspotUnavailable
  case notAFile(String)

  var errorDescription: String? {
    switch self {
    case let .invalidAddress(host, port):
      return "Not a valid address: \(host):\(port)"
    case .timedOut:
      return "The host didn't answer"
    case .closed:
      return "The connection closed"
    case .scanUnavailable:
      return "This device can't scan codes in the app"
    case .cameraDenied:
      return "TuneHub isn't allowed to use the camera"
    case .hotspotUnavailable:
      return "An app can't make a hotspot on iPhone"
    case let .notAFile(uri):
      return "Not a file: \(uri)"
    }
  }
}
