package com.anonymous.tunehub.modules

import android.content.Context
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo

/** Advertises this device's session server on the local network (DNS-SD, `_tunehub._tcp`) through Android's NSD */
internal class ServiceAdvertiser(context: Context) {
  private val nsd = context.getSystemService(NsdManager::class.java)
  private var registration: NsdManager.RegistrationListener? = null

  /** Replaces any current advertisement: NSD can't change a registered service's TXT record */
  @Synchronized
  fun advertise(name: String, port: Int, txt: Map<String, String>) {
    stop()
    val info = NsdServiceInfo().apply {
      serviceName = name
      serviceType = SERVICE_TYPE
      this.port = port
      txt.forEach { (key, value) -> setAttribute(key, value) }
    }
    val listener = object : NsdManager.RegistrationListener {
      override fun onServiceRegistered(info: NsdServiceInfo) = Unit
      override fun onRegistrationFailed(info: NsdServiceInfo, errorCode: Int) = Unit
      override fun onServiceUnregistered(info: NsdServiceInfo) = Unit
      override fun onUnregistrationFailed(info: NsdServiceInfo, errorCode: Int) = Unit
    }
    registration = listener
    nsd.registerService(info, NsdManager.PROTOCOL_DNS_SD, listener)
  }

  @Synchronized
  fun stop() {
    val listener = registration ?: return
    registration = null
    try {
      nsd.unregisterService(listener)
    } catch (e: IllegalArgumentException) {
      // Its registration never completed
    }
  }

  companion object {
    const val SERVICE_TYPE = "_tunehub._tcp"
  }
}
