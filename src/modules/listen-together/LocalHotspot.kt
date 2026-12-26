package com.anonymous.tunehub.modules

import android.content.Context
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

/**
 * A local-only hotspot: a Wi-Fi network without internet sharing, so phones with no Wi-Fi around can
 * still find each other. It stays on while the reservation is kept (until `stop` or the app goes).
 * Its callbacks come on the main thread, which owns the reservation.
 */
internal class LocalHotspot(private val context: Context) {
  private var reservation: WifiManager.LocalOnlyHotspotReservation? = null

  /** Starts the hotspot (or keeps it) and returns its network name and password */
  suspend fun start(): Map<String, String> {
    reservation?.let { return credentials(it) }
    val wifi = context.getSystemService(WifiManager::class.java)
    val started = suspendCancellableCoroutine { continuation ->
      wifi.startLocalOnlyHotspot(object : WifiManager.LocalOnlyHotspotCallback() {
        override fun onStarted(started: WifiManager.LocalOnlyHotspotReservation) {
          continuation.resume(started)
        }

        override fun onStopped() {
          reservation = null
        }

        override fun onFailed(reason: Int) {
          if (continuation.isActive) {
            continuation.resumeWithException(IllegalStateException("The hotspot didn't start (reason $reason)"))
          }
        }
      }, Handler(Looper.getMainLooper()))
    }
    reservation = started
    return credentials(started)
  }

  fun stop() {
    reservation?.close()
    reservation = null
  }

  private fun credentials(reservation: WifiManager.LocalOnlyHotspotReservation): Map<String, String> {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      val config = reservation.softApConfiguration
      val ssid = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        config.wifiSsid?.toString()?.trim('"')
      } else {
        @Suppress("DEPRECATION")
        config.ssid
      }
      return mapOf("ssid" to ssid.orEmpty(), "password" to config.passphrase.orEmpty())
    }
    @Suppress("DEPRECATION")
    val config = reservation.wifiConfiguration
    @Suppress("DEPRECATION")
    return mapOf("ssid" to config?.SSID.orEmpty(), "password" to config?.preSharedKey.orEmpty())
  }
}
