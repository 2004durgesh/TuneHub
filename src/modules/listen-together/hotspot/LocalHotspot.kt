package com.anonymous.tunehub.modules

import android.content.Context
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

/**
 * A local-only hotspot: a Wi-Fi network without internet sharing, so phones with no Wi-Fi around can
 * still find each other. It stays on while the reservation is kept (until `stop` or the app goes).
 * The main thread owns the reservation: `start` and `stop` move there, and the callbacks come there.
 */
internal class LocalHotspot(private val context: Context) {
  private val main = Handler(Looper.getMainLooper())
  private var reservation: WifiManager.LocalOnlyHotspotReservation? = null

  /** Starts the hotspot (or keeps it) and returns its network name and password */
  suspend fun start(): Map<String, String> = withContext(Dispatchers.Main) {
    reservation?.let { return@withContext credentials(it) }
    val started = startReservation()
    reservation = started
    return@withContext credentials(started)
  }

  fun stop() {
    main.post {
      reservation?.close()
      reservation = null
    }
  }

  private suspend fun startReservation(): WifiManager.LocalOnlyHotspotReservation {
    val wifi = context.getSystemService(WifiManager::class.java)
    return suspendCancellableCoroutine { continuation ->
      wifi.startLocalOnlyHotspot(object : WifiManager.LocalOnlyHotspotCallback() {
        override fun onStarted(started: WifiManager.LocalOnlyHotspotReservation) {
          // Asked for and then given up on: don't leave it running
          if (continuation.isActive) continuation.resume(started) else started.close()
        }

        override fun onStopped() {
          reservation = null
        }

        override fun onFailed(reason: Int) {
          if (continuation.isActive) {
            continuation.resumeWithException(IllegalStateException("The hotspot didn't start (reason $reason)"))
          }
        }
      }, main)
    }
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
