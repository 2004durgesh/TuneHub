package com.anonymous.tunehub.modules

import android.app.Activity
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning

/**
 * Google's code scanner (Play services): its own camera screen, so TuneHub needs no camera
 * permission. A QR code's text (`kind` text, as iOS's scan result), or null when the person closed it.
 */
internal object QrScanner {
  suspend fun scan(activity: Activity): Map<String, String>? {
    val options = GmsBarcodeScannerOptions.Builder()
      .setBarcodeFormats(Barcode.FORMAT_QR_CODE)
      .build()
    val text = GmsBarcodeScanning.getClient(activity, options).startScan().awaitOrNull()?.rawValue ?: return null
    return mapOf("kind" to "text", "text" to text)
  }
}
