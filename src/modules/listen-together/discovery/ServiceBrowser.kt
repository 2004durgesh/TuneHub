package com.anonymous.tunehub.modules

import android.content.Context
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import android.os.Build
import androidx.annotation.RequiresApi
import java.net.Inet4Address
import java.util.concurrent.Executor
import java.util.concurrent.Executors
import java.util.concurrent.RejectedExecutionException
import java.util.concurrent.ScheduledFuture
import java.util.concurrent.TimeUnit

/**
 * Finds TuneHub devices advertising on the local network and reports each with its TXT record (`emit`). From Android 14
 * each found service is watched, so a changed TXT record (a host that ended, a new listener count) is reported again.
 * Before that NSD only resolves, once and one service at a time, so services queue to resolve in turn, and every known
 * one is resolved again now and then to catch such changes. The queue, the watchers and their callbacks are owned by
 * one executor.
 */
internal class ServiceBrowser(context: Context, private val emit: ListenTogetherEmit) {
  private val nsd = context.getSystemService(NsdManager::class.java)
  private val queue = Executors.newSingleThreadScheduledExecutor()
  // NSD's callbacks can still come after `close`: they're dropped instead of throwing on NSD's thread
  private val owner = Executor { task ->
    try {
      queue.execute(task)
    } catch (e: RejectedExecutionException) {
      // Closed
    }
  }
  private val pending = ArrayDeque<NsdServiceInfo>()
  private val known = LinkedHashMap<String, NsdServiceInfo>()
  private var refreshing: ScheduledFuture<*>? = null
  private var resolving = false
  private val watchers = HashMap<String, NsdManager.ServiceInfoCallback>()
  private var discovery: NsdManager.DiscoveryListener? = null

  @Synchronized
  fun start() {
    if (discovery != null) return
    val listener = object : NsdManager.DiscoveryListener {
      override fun onDiscoveryStarted(serviceType: String) = Unit
      override fun onDiscoveryStopped(serviceType: String) = Unit
      override fun onStopDiscoveryFailed(serviceType: String, errorCode: Int) = Unit

      // So the next start tries again
      override fun onStartDiscoveryFailed(serviceType: String, errorCode: Int) {
        synchronized(this@ServiceBrowser) { if (discovery === this) stop() }
      }

      override fun onServiceFound(info: NsdServiceInfo) {
        owner.execute {
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            watch(info)
          } else {
            known[info.serviceName] = info
            pending.addLast(info)
            resolveNext()
          }
        }
      }

      override fun onServiceLost(info: NsdServiceInfo) {
        owner.execute {
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) unwatch(info.serviceName)
          known.remove(info.serviceName)
          pending.removeAll { it.serviceName == info.serviceName }
          emit(ListenTogetherEvent.SERVICE_LOST, mapOf("id" to info.serviceName))
        }
      }
    }
    discovery = listener
    nsd.discoverServices(ServiceAdvertiser.SERVICE_TYPE, NsdManager.PROTOCOL_DNS_SD, listener)
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      refreshing = queue.scheduleWithFixedDelay(::resolveKnown, REFRESH_SECONDS, REFRESH_SECONDS, TimeUnit.SECONDS)
    }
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
    refreshing?.cancel(false)
    refreshing = null
    owner.execute {
      pending.clear()
      known.clear()
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) watchers.keys.toList().forEach { unwatch(it) }
    }
  }

  /** The module is going: stops, then lets the executor's thread go once its queued work is done */
  fun close() {
    stop()
    queue.shutdown()
  }

  // Before Android 14 nothing reports a changed TXT record, so known services are resolved again
  private fun resolveKnown() {
    known.values.filter { info -> pending.none { it.serviceName == info.serviceName } }.forEach { pending.addLast(it) }
    resolveNext()
  }

  @RequiresApi(Build.VERSION_CODES.UPSIDE_DOWN_CAKE)
  private fun watch(info: NsdServiceInfo) {
    val name = info.serviceName
    if (watchers.containsKey(name)) return
    val callback = object : NsdManager.ServiceInfoCallback {
      override fun onServiceInfoCallbackRegistrationFailed(errorCode: Int) {
        watchers.remove(name)
      }

      override fun onServiceUpdated(updated: NsdServiceInfo) {
        if (watchers[name] === this) report(updated)
      }

      // Discovery reports it lost too, and that unwatches it
      override fun onServiceLost() = Unit

      override fun onServiceInfoCallbackUnregistered() = Unit
    }
    watchers[name] = callback
    nsd.registerServiceInfoCallback(info, owner, callback)
  }

  @RequiresApi(Build.VERSION_CODES.UPSIDE_DOWN_CAKE)
  private fun unwatch(name: String) {
    val callback = watchers.remove(name) ?: return
    try {
      nsd.unregisterServiceInfoCallback(callback)
    } catch (e: IllegalArgumentException) {
      // Its registration failed, so there's nothing to unregister
    }
  }

  private fun resolveNext() {
    if (resolving) return
    val next = pending.removeFirstOrNull() ?: return
    resolving = true
    @Suppress("DEPRECATION")
    nsd.resolveService(next, object : NsdManager.ResolveListener {
      override fun onServiceResolved(info: NsdServiceInfo) {
        owner.execute {
          resolving = false
          // Lost (or browsing stopped) while it resolved
          if (known.containsKey(info.serviceName)) report(info)
          resolveNext()
        }
      }

      override fun onResolveFailed(info: NsdServiceInfo, errorCode: Int) {
        owner.execute {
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

  private companion object {
    const val REFRESH_SECONDS = 15L
  }
}
