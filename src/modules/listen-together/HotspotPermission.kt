package com.anonymous.tunehub.modules

import android.Manifest
import android.os.Build
import expo.modules.interfaces.permissions.Permissions
import expo.modules.interfaces.permissions.PermissionsStatus
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlin.coroutines.resume

/**
 * Asks for what a local-only hotspot needs: Nearby devices on Android 13+, precise location before
 * that. True when granted.
 */
internal suspend fun requestHotspotPermission(permissions: Permissions?): Boolean {
  val permission = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
    Manifest.permission.NEARBY_WIFI_DEVICES
  } else {
    Manifest.permission.ACCESS_FINE_LOCATION
  }
  if (permissions == null) return false
  return suspendCancellableCoroutine { continuation ->
    permissions.askForPermissions({ result ->
      continuation.resume(result[permission]?.status == PermissionsStatus.GRANTED)
    }, permission)
  }
}
