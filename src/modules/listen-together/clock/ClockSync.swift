/// A guest's estimate of the host's clock from ping/pong pairs (NTP's offset and round trip). It keeps the sample with
/// the shortest round trip among the latest few: the one least delayed by the network or a busy thread. Owned by the
/// session client's queue.
struct ClockSync {
  private static let window = 8
  private var offsets: [Double] = []
  private var roundTrips: [Double] = []

  /// Add this to the guest's clock for the host's
  private(set) var offsetMs = 0.0
  private(set) var roundTripMs = Double.infinity

  /// A ping sent at `t0`, received by the host at `t1`, answered at `t2` and back at `t3`
  mutating func add(t0: Double, t1: Double, t2: Double, t3: Double) {
    offsets.append(((t1 - t0) + (t2 - t3)) / 2)
    roundTrips.append((t3 - t0) - (t2 - t1))
    if offsets.count > Self.window {
      offsets.removeFirst()
      roundTrips.removeFirst()
    }
    guard let best = roundTrips.indices.min(by: { roundTrips[$0] < roundTrips[$1] }) else {
      return
    }
    offsetMs = offsets[best]
    roundTripMs = roundTrips[best]
  }
}
