import UIKit

/// The launch animation's glyph (LaunchAnimation): the app icon's wave, from assets/icon-source/glyph.svg in its 1024
/// viewport. The two rests draw outward, then the wave draws across, as Core Animation animations that the system's
/// render server plays, so they stay smooth while React Native starts on the main thread.
final class LaunchAnimationGlyphView: UIView {
  private static let viewport: CGFloat = 1024
  private let rests: [CAShapeLayer]
  private let wave: CAShapeLayer

  init(side: CGFloat, colors: LaunchAnimationColors) {
    let scale = side / Self.viewport
    rests = [Self.line(from: 260, to: 168), Self.line(from: 764, to: 856)].map {
      Self.strokeLayer($0, scale: scale, color: colors.rest)
    }
    wave = Self.strokeLayer(Self.wavePath(), scale: scale, color: .black)
    super.init(frame: CGRect(x: 0, y: 0, width: side, height: side))

    let gradient = CAGradientLayer()
    gradient.frame = bounds
    gradient.colors = [colors.waveStart.cgColor, colors.waveEnd.cgColor]
    gradient.startPoint = CGPoint(x: 300 / Self.viewport, y: 0.5)
    gradient.endPoint = CGPoint(x: 724 / Self.viewport, y: 0.5)
    gradient.mask = wave
    rests.forEach(layer.addSublayer)
    layer.addSublayer(gradient)
  }

  @available(*, unavailable)
  required init?(coder: NSCoder) {
    fatalError("init(coder:) is not supported")
  }

  /// Draws the strokes within `duration`, which starts as the glyph is first shown, then calls `played`. Not
  /// `animated`, they're drawn from the start and `played` follows at once.
  func play(duration: CFTimeInterval, animated: Bool, played: @escaping () -> Void) {
    CATransaction.begin()
    CATransaction.setCompletionBlock(played)
    if animated {
      let restEasing = CAMediaTimingFunction(controlPoints: 0.3, 0, 0.2, 1)
      rests.forEach { animateStroke(of: $0, from: 0.067, to: 0.3, within: duration, easing: restEasing) }
      let waveEasing = CAMediaTimingFunction(controlPoints: 0.6, 0, 0.2, 1)
      animateStroke(of: wave, from: 0.167, to: 0.7, within: duration, easing: waveEasing)
    }
    CATransaction.commit()
  }

  private func animateStroke(
    of layer: CAShapeLayer,
    from start: CFTimeInterval,
    to end: CFTimeInterval,
    within duration: CFTimeInterval,
    easing: CAMediaTimingFunction
  ) {
    let stroke = CABasicAnimation(keyPath: "strokeEnd")
    stroke.fromValue = 0
    stroke.toValue = 1
    stroke.beginTime = start
    stroke.duration = end - start
    stroke.timingFunction = easing
    stroke.fillMode = .both
    // A group with no begin time starts when it's committed, and its animations' begin times count from there
    let timeline = CAAnimationGroup()
    timeline.animations = [stroke]
    timeline.duration = duration
    layer.add(timeline, forKey: "draw")
  }

  private static func strokeLayer(_ path: CGPath, scale: CGFloat, color: UIColor) -> CAShapeLayer {
    var transform = CGAffineTransform(scaleX: scale, y: scale)
    let layer = CAShapeLayer()
    layer.frame = CGRect(x: 0, y: 0, width: viewport * scale, height: viewport * scale)
    layer.path = path.copy(using: &transform)
    layer.lineWidth = 64 * scale
    layer.lineCap = .round
    layer.fillColor = nil
    layer.strokeColor = color.cgColor
    return layer
  }

  private static func line(from start: CGFloat, to end: CGFloat) -> CGPath {
    let path = CGMutablePath()
    path.move(to: CGPoint(x: start, y: 512))
    path.addLine(to: CGPoint(x: end, y: 512))
    return path
  }

  private static func wavePath() -> CGPath {
    let path = CGMutablePath()
    path.move(to: CGPoint(x: 300, y: 512))
    path.addCurve(to: CGPoint(x: 406, y: 512), control1: CGPoint(x: 335, y: 342), control2: CGPoint(x: 371, y: 342))
    path.addCurve(to: CGPoint(x: 512, y: 512), control1: CGPoint(x: 441, y: 682), control2: CGPoint(x: 477, y: 682))
    path.addCurve(to: CGPoint(x: 618, y: 512), control1: CGPoint(x: 547, y: 342), control2: CGPoint(x: 583, y: 342))
    path.addCurve(to: CGPoint(x: 724, y: 512), control1: CGPoint(x: 653, y: 682), control2: CGPoint(x: 689, y: 682))
    return path
  }
}
