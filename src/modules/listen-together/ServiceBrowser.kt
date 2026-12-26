package com.anonymous.tunehub.modules

import android.content.Context
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import android.os.Build
import java.net.Inet4Address
import java.util.concurrent.Executors

/**
 * Finds TuneHub devices advertising on the local network and reports each with its TXT record (`emit`). NSD gives the
 * TXT record only on resolving, and before Android 14 it resolves one service at a time, so services queue to resolve
 * in turn. The queue is owned by one executor.
 */
internal class ServiceBrowser(context: Context, private val emit: (String, Map<String, Any?>) -> Unit) {
  private val nsd = context.getSystemService(NsdManager::class.java)
  private val queue = Executors.newSingleThreadExecutor()
  private val pending = ArrayDeque<NsdServiceInfo>()
  private var resolving = false
  private var discovery: NsdManager.DiscoveryListener? = null

  @Synchronized
  fun start() {
    if (discovery != null) return
    val listener = object : NsdManager.DiscoveryListener {
      override fun onDiscoveryStarted(serviceType: String) = Unit
      override fun onDiscoveryStopped(serviceType: String) = Unit
      override fun onStartDiscoveryFailed(serviceType: String, errorCode: Int) = Unit
      override fun onStopDiscoveryFailed(serviceType: String, errorCode: Int) = Unit

      override fun onServiceFound(info: NsdServiceInfo) {
        queue.execute {
          pending.addLast(info)
          resolveNext()
        }
      }

      override fun onServiceLost(info: NsdServiceInfo) {
        emit(ListenTogetherEvent.SERVICE_LOST, mapOf("id" to info.serviceName))
      }
    }
    discovery = listener
    nsd.discoverServices(ServiceAdvertiser.SERVICE_TYPE, NsdManager.PROTOCOL_DNS_SD, listener)
  }

  @Synchronized
  fun stop() {
    val listener = discovery ?: return
    discovery = null
    try {
      nsd.stopServiceDiscovery(listener)
    } catch (e: IllegalArgumentException) {
      // Discovery never started
    }
    queue.execute { pending.clear() }
  }

  private fun resolveNext() {
    if (resolving) return
    val next = pending.removeFirstOrNull() ?: return
    resolving = true
    @Suppress("DEPRECATION")
    nsd.resolveService(next, object : NsdManager.ResolveListener {
      override fun onServiceResolved(info: NsdServiceInfo) {
        queue.execute {
          resolving = false
          report(info)
          resolveNext()
        }
      }

      override fun onResolveFailed(info: NsdServiceInfo, errorCode: Int) {
        queue.execute {
          resolving = false
          resolveNext()
        }
      }
    })
  }

  private fun report(info: NsdServiceInfo) {
    val txt = info.attributes.mapValues { (_, value) -> value?.toString(Charsets.UTF_8).orEmpty() }
    val host = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      info.hostAddresses.firstOrNull { it is Inet4Address } ?: info.hostAddresses.firstOrNull()
    } else {
      @Suppress("DEPRECATION")
      info.host
    }
    emit(
      ListenTogetherEvent.SERVICE_FOUND,
      mapOf("id" to info.serviceName, "host" to host?.hostAddress, "port" to info.port, "txt" to txt),
    )
  }
}
