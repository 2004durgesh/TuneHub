import Foundation

/// The clock Listen Together times everything by: monotonic, sub-millisecond, unaffected by changes to the time
enum MonotonicClock {
  static func nowMs() -> Double {
    Double(clock_gettime_nsec_np(CLOCK_MONOTONIC_RAW)) / 1_000_000
  }
}
