import UIKit

extension UIColor {
  /// `#RRGGBB`, as src/theme/colors.ts writes them
  convenience init(hex: String) {
    guard hex.count == 7, hex.hasPrefix("#"), let value = UInt32(hex.dropFirst(), radix: 16) else {
      preconditionFailure("UIColor(hex:) expects #RRGGBB, got \(hex)")
    }
    self.init(
      red: CGFloat((value >> 16) & 0xFF) / 255,
      green: CGFloat((value >> 8) & 0xFF) / 255,
      blue: CGFloat(value & 0xFF) / 255,
      alpha: 1
    )
  }
}
