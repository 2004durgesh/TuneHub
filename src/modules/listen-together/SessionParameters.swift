import Network

/// TCP for session connections: no Nagle delay, since every message is small and timing matters, and keepalive
enum SessionParameters {
  static func tcp() -> NWParameters {
    let tcp = NWProtocolTCP.Options()
    tcp.noDelay = true
    tcp.enableKeepalive = true
    return NWParameters(tls: nil, tcp: tcp)
  }
}
