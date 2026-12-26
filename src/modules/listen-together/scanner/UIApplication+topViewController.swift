import UIKit

extension UIApplication {
  /// The view controller on top of the key window, to present over
  func topViewController() -> UIViewController? {
    let scene = connectedScenes.compactMap { $0 as? UIWindowScene }.first
    var top = scene?.keyWindow?.rootViewController
    while let next = top?.presentedViewController {
      top = next
    }
    return top
  }
}
