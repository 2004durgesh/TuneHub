import UIKit

/// The launch animation, drawn from the scene's first frame instead of once the JS bundle has loaded. SceneDelegate
/// shows it with the colours of src/theme/colors.ts (plugins/withLaunchAnimation.js); JS finishes it
/// (LaunchAnimationModule) when the app is ready, and it leaves once it has played. Its state is the main actor's.
@MainActor
enum LaunchAnimation {
  // A beat after the wave lands, so it reads as finished before it leaves
  private static let playDuration: CFTimeInterval = 0.95
  private static let exitDuration: TimeInterval = 0.55
  // Leaves after this even if JS never finishes it (a bundle that failed to load), so nothing hides behind it
  private static let unfinishedExitDelay: TimeInterval = 8
  private static var shown = false
  private static var overlay: UIView?
  private static var played = false
  private static var finishRequested = false
  private static var reduceMotion = false

  /// Once per process: a scene that reconnects keeps the app as it is
  static func show(in window: UIWindow, background: String, rest: String, waveStart: String, waveEnd: String) {
    guard !shown else {
      return
    }
    shown = true
    reduceMotion = UIAccessibility.isReduceMotionEnabled
    let colors = LaunchAnimationColors(
      background: UIColor(hex: background),
      rest: UIColor(hex: rest),
      waveStart: UIColor(hex: waveStart),
      waveEnd: UIColor(hex: waveEnd)
    )
    let view = UIView(frame: window.bounds)
    view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    view.backgroundColor = colors.background
    view.isAccessibilityElement = true
    view.accessibilityLabel = "TuneHub"
    // VoiceOver stays on it rather than reading the app mounting underneath
    view.accessibilityViewIsModal = true
    // Over the root view controller's view, where React Native draws
    window.addSubview(view)
    overlay = view

    let side = min(min(view.bounds.width, view.bounds.height) * 0.55, 300)
    let glyph = LaunchAnimationGlyphView(side: side, colors: colors)
    glyph.center = CGPoint(x: view.bounds.midX, y: view.bounds.midY)
    glyph.autoresizingMask = [.flexibleLeftMargin, .flexibleRightMargin, .flexibleTopMargin, .flexibleBottomMargin]
    view.addSubview(glyph)
    glyph.play(duration: playDuration, animated: !reduceMotion) { onPlayed() }
  }

  static func finish() {
    finishRequested = true
    if played {
      exit()
    }
  }

  private static func onPlayed() {
    played = true
    if finishRequested {
      exit()
    } else {
      DispatchQueue.main.asyncAfter(deadline: .now() + unfinishedExitDelay) { exit() }
    }
  }

  // Zooms toward the viewer as it fades, so the app shows through it instead of cutting in
  private static func exit() {
    guard let view = overlay else {
      return
    }
    overlay = nil
    let animator = UIViewPropertyAnimator(
      duration: exitDuration,
      controlPoint1: CGPoint(x: 0.65, y: 0),
      controlPoint2: CGPoint(x: 0.35, y: 1)
    ) {
      view.alpha = 0
      if !reduceMotion {
        view.transform = CGAffineTransform(scaleX: 1.6, y: 1.6)
      }
    }
    animator.addCompletion { _ in view.removeFromSuperview() }
    animator.startAnimation()
  }
}
