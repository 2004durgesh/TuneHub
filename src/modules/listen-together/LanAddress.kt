package com.anonymous.tunehub.modules

import java.net.Inet4Address
import java.net.NetworkInterface

/**
 * This device's IPv4 address on the local network, for invites: Wi-Fi first, then a hotspot it's hosting, then any
 * other private one; null without a network
 */
internal fun lanAddress(): String? {
  val ranked = NetworkInterface.getNetworkInterfaces().asSequence()
    .filter { it.isUp && !it.isLoopback }
    .sortedBy {
      when {
        it.name == "wlan0" -> 0
        it.name.startsWith("wlan") || it.name.startsWith("ap") || it.name.startsWith("swlan") -> 1
        else -> 2
      }
    }
  return ranked
    .flatMap { it.inetAddresses.asSequence() }
    .firstOrNull { it is Inet4Address && it.isSiteLocalAddress }
    ?.hostAddress
}
