import Foundation

/// The offline party's file requests, on a connection of their own: a guest sends `GET <key> <songId>`, and the host
/// answers `OK <length>` and the file's bytes, or `NO` when it hasn't got the song or the key is wrong.
enum FileLines {
  static let get = "GET"
  static let ok = "OK "
  static let no = "NO"
  static let maxLine = 256
  static let fileExtension = "m4a"

  /// Song ids name files, so only these characters: never a path
  static func isSongId(_ id: String) -> Bool {
    id.range(of: "^[A-Za-z0-9_-]{1,64}$", options: .regularExpression) != nil
  }
}
