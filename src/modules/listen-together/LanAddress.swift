import Darwin

/// This device's IPv4 address on the local network, for invites: Wi-Fi first, then the Personal Hotspot bridge it's
/// hosting, then any other private one
enum LanAddress {
  static func current() -> String? {
    var head: UnsafeMutablePointer<ifaddrs>?
    guard getifaddrs(&head) == 0, let first = head else {
      return nil
    }
    defer { freeifaddrs(head) }
    var found: [(interface: String, address: String)] = []
    for pointer in sequence(first: first, next: { $0.pointee.ifa_next }) {
      let entry = pointer.pointee
      let flags = Int32(entry.ifa_flags)
      guard let address = entry.ifa_addr, address.pointee.sa_family == UInt8(AF_INET),
            flags & IFF_UP != 0, flags & IFF_LOOPBACK == 0 else {
        continue
      }
      var host = [CChar](repeating: 0, count: Int(NI_MAXHOST))
      guard getnameinfo(address, socklen_t(address.pointee.sa_len), &host, socklen_t(host.count), nil, 0,
                        NI_NUMERICHOST) == 0 else {
        continue
      }
      found.append((String(cString: entry.ifa_name), String(cString: host)))
    }
    return found
      .filter { isPrivate($0.address) }
      .min { rank($0.interface) < rank($1.interface) }?
      .address
  }

  private static func rank(_ interface: String) -> Int {
    if interface == "en0" {
      return 0
    }
    if interface.hasPrefix("bridge") {
      return 1
    }
    return interface.hasPrefix("en") ? 2 : 3
  }

  private static func isPrivate(_ address: String) -> Bool {
    let octets = address.split(separator: ".").compactMap { Int($0) }
    guard octets.count == 4 else {
      return false
    }
    let (first, second) = (octets[0], octets[1])
    return first == 10 || (first == 172 && (16...31).contains(second)) || (first == 192 && second == 168)
  }
}
