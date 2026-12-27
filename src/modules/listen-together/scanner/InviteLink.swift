import Foundation

/// A Listen Together invite as a scanned code carries it: `tunehub://join?h=&p=&t=&n=`, read as JS reads it
struct InviteLink {
  /// The host's device name, when the link says
  let hostName: String?

  /// The invite in `text`, or nil when it isn't one
  init?(_ text: String) {
    guard let link = URLComponents(string: text), link.scheme == "tunehub", link.host == "join" else {
      return nil
    }
    let query = Dictionary(
      (link.queryItems ?? []).map { ($0.name, $0.value ?? "") },
      uniquingKeysWith: { first, _ in first }
    )
    guard
      query["h"]?.isEmpty == false,
      query["t"]?.isEmpty == false,
      let port = query["p"].flatMap(Int.init),
      (1...65535).contains(port)
    else {
      return nil
    }
    hostName = query["n"].flatMap { $0.isEmpty ? nil : $0 }
  }
}
