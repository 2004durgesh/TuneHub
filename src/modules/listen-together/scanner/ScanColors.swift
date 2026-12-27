internal import ExpoModulesCore
import UIKit

/// The scanner card's colours, the app's own, from JS
struct ScanColors: Record {
  @Field var accent: UIColor = .systemOrange
  @Field var onAccent: UIColor = .black
  @Field var surface: UIColor = .secondarySystemBackground
  @Field var text: UIColor = .label
  @Field var textSecondary: UIColor = .secondaryLabel
}
