internal import Expo
// @generated begin tunehub-launch-animation-import - expo prebuild (DO NOT MODIFY) sync-cb96ac68629f74d16723c586b314ee70d1c869db
import UIKit
// @generated end tunehub-launch-animation-import

@objc(SceneDelegate)
class SceneDelegate: ExpoAppSceneDelegate {
// @generated begin tunehub-launch-animation - expo prebuild (DO NOT MODIFY) sync-396d3a3403ae9eb42392508f8d9b278b1786a1ad
  override func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    super.scene(scene, willConnectTo: session, options: connectionOptions)
    if let window {
      LaunchAnimation.show(in: window, background: "#0D0D10", rest: "#3A3A45", waveStart: "#FFD9A1", waveEnd: "#FFB648")
    }
  }
// @generated end tunehub-launch-animation
  // Extension point for config plugins.
}
