import Foundation

/// A Listen Together invite as a scanned code carries it: `tunehub://join?h=&p=&t=&n=`
enum InviteLink {
  /// Whose session `text` invites to ("the host" when it doesn't say), or nil when it isn't an invite
  static func hostName(in text: String) -> String? {
    guard let link = URLComponents(string: text), link.scheme == "tunehub", link.host == "join" else {
      return nil
    }
    return link.queryItems?.first { $0.name == "n" }?.value ?? "the host"
  }
}
