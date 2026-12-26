/// The native clock lines on a session connection, answered without JS so the timing stays exact: a guest's
/// `#ping <sent>` gets `#pong <sent> <received> <replied>` in the host's clock. Every other line is a JSON message.
enum ClockLines {
  static let ping = "#ping "
  static let pong = "#pong "
}
