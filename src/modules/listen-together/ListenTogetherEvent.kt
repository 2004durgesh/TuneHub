package com.anonymous.tunehub.modules

/** The events ListenTogetherModule sends to JS */
internal object ListenTogetherEvent {
  const val SERVICE_FOUND = "onServiceFound"
  const val SERVICE_LOST = "onServiceLost"
  const val PEER_JOINED = "onPeerJoined"
  const val PEER_LEFT = "onPeerLeft"
  const val MESSAGE = "onMessage"
  const val DISCONNECTED = "onDisconnected"
  const val CLOCK = "onClock"
  const val FILE_PROGRESS = "onFileProgress"
  const val LOCAL_NETWORK = "onLocalNetwork"
}
