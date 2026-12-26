package com.anonymous.tunehub.modules

import java.net.Inet4Address
import java.net.NetworkInterface

/** This device's IPv4 address on the local network, for invites */
internal object LanAddress {
  /** Wi-Fi first, then a hotspot it's hosting, then any other private one; null without a network. Lists interfaces */
  fun current(): String? {
    val ranked = NetworkInterface.getNetworkInterfaces().asSequence()
      .filter { it.isUp && !it.isLoopback }
      .sortedBy { rank(it) }
    return ranked
      .flatMap { it.inetAddresses.asSequence() }
      .firstOrNull { it is Inet4Address && it.isSiteLocalAddress }
      ?.hostAddress
  }

  private fun rank(networkInterface: NetworkInterface): Int {
    val name = networkInterface.name
    if (name == "wlan0") return 0
    if (name.startsWith("wlan") || name.startsWith("ap") || name.startsWith("swlan")) return 1
    return 2
  }
}
