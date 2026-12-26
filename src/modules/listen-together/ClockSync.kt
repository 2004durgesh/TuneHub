package com.anonymous.tunehub.modules

/**
 * A guest's estimate of the host's clock from ping/pong pairs (NTP's offset and round trip). It keeps the sample with
 * the shortest round trip among the latest few: the one least delayed by the network or a busy thread. Owned by the
 * session client's reader thread.
 */
internal class ClockSync {
  private val offsets = ArrayDeque<Double>()
  private val roundTrips = ArrayDeque<Double>()

  /** Add this to the guest's clock for the host's */
  var offsetMs = 0.0
    private set
  var roundTripMs = Double.POSITIVE_INFINITY
    private set

  /** A ping sent at `t0`, received by the host at `t1`, answered at `t2` and back at `t3` */
  fun add(t0: Double, t1: Double, t2: Double, t3: Double) {
    offsets.addLast(((t1 - t0) + (t2 - t3)) / 2)
    roundTrips.addLast((t3 - t0) - (t2 - t1))
    if (offsets.size > WINDOW) {
      offsets.removeFirst()
      roundTrips.removeFirst()
    }
    val best = roundTrips.indices.minBy { roundTrips[it] }
    offsetMs = offsets[best]
    roundTripMs = roundTrips[best]
  }

  private companion object {
    const val WINDOW = 8
  }
}
