package com.anonymous.tunehub.modules

import android.os.SystemClock

/** The clock Listen Together times everything by: monotonic, sub-millisecond, unaffected by changes to the time */
internal object MonotonicClock {
  fun nowMs(): Double = SystemClock.elapsedRealtimeNanos() / 1_000_000.0
}
