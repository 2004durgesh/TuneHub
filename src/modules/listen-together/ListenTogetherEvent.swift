/// The events ListenTogetherModule sends to JS
enum ListenTogetherEvent {
  static let serviceFound = "onServiceFound"
  static let serviceLost = "onServiceLost"
  static let peerJoined = "onPeerJoined"
  static let peerLeft = "onPeerLeft"
  static let message = "onMessage"
  static let hostMessage = "onHostMessage"
  static let disconnected = "onDisconnected"
  static let clock = "onClock"
  static let fileProgress = "onFileProgress"
  static let localNetwork = "onLocalNetwork"
}
