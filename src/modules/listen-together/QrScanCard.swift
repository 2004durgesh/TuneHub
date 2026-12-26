import UIKit

/// The card over VisionKit's scanner once it has read a code: the session it found, Join, and "Type a code instead"
final class QrScanCard: UIView {
  private let titleLabel = UILabel()
  private let subtitleLabel = UILabel()
  private let joinButton: UIButton
  private var onJoin: (() -> Void)?

  init(
    accent: UIColor,
    onAccent: UIColor,
    surface: UIColor,
    text: UIColor,
    secondary: UIColor,
    onTypeCode: @escaping () -> Void
  ) {
    var join = UIButton.Configuration.filled()
    join.title = "Join"
    join.image = UIImage(systemName: "person.2.wave.2")
    join.imagePadding = 8
    join.baseBackgroundColor = accent
    join.baseForegroundColor = onAccent
    join.cornerStyle = .large
    join.buttonSize = .large
    joinButton = UIButton(configuration: join)

    var typeCode = UIButton.Configuration.plain()
    typeCode.title = "Type a code instead"
    typeCode.image = UIImage(systemName: "number")
    typeCode.imagePadding = 6
    typeCode.baseForegroundColor = accent
    let typeCodeButton = UIButton(configuration: typeCode, primaryAction: UIAction { _ in onTypeCode() })

    super.init(frame: .zero)
    backgroundColor = surface
    layer.cornerRadius = 24
    layer.cornerCurve = .continuous
    isHidden = true

    titleLabel.font = .systemFont(ofSize: 17, weight: .bold)
    titleLabel.textColor = text
    titleLabel.textAlignment = .center
    subtitleLabel.font = .systemFont(ofSize: 15)
    subtitleLabel.textColor = secondary
    subtitleLabel.textAlignment = .center
    subtitleLabel.numberOfLines = 0
    joinButton.addAction(UIAction { [weak self] _ in self?.onJoin?() }, for: .primaryActionTriggered)

    let stack = UIStackView(arrangedSubviews: [titleLabel, subtitleLabel, joinButton, typeCodeButton])
    stack.axis = .vertical
    stack.spacing = 8
    stack.setCustomSpacing(16, after: subtitleLabel)
    stack.translatesAutoresizingMaskIntoConstraints = false
    addSubview(stack)
    NSLayoutConstraint.activate([
      stack.topAnchor.constraint(equalTo: topAnchor, constant: 20),
      stack.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 16),
      stack.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -16),
      stack.bottomAnchor.constraint(equalTo: bottomAnchor, constant: -12),
    ])
  }

  @available(*, unavailable)
  required init?(coder: NSCoder) {
    fatalError("init(coder:) is not supported")
  }

  func show(title: String, subtitle: String, canJoin: Bool, onJoin: @escaping () -> Void) {
    titleLabel.text = title
    subtitleLabel.text = subtitle
    joinButton.isHidden = !canJoin
    self.onJoin = onJoin
    isHidden = false
  }
}
