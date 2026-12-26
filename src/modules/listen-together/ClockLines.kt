package com.anonymous.tunehub.modules

/**
 * The native clock lines on a session connection, answered without JS so the timing stays exact: a guest's
 * `#ping <sent>` gets `#pong <sent> <received> <replied>` in the host's clock. Every other line is a JSON message.
 */
internal object ClockLines {
  const val PING = "#ping "
  const val PONG = "#pong "
}
