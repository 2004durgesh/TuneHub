import AVFoundation
import UIKit
import VisionKit

/// VisionKit's scanner, presented over the app. When it reads a TuneHub code it shows the session in a card: Join
/// returns the code's text, "Type a code instead" returns `typeCode`, closing returns nil. Runs on the main actor,
/// which owns the presented scanner and the one scan in progress.
@MainActor
final class QrScanner: NSObject, DataScannerViewControllerDelegate {
  static let typeCode = "#type-code"
  private static var current: QrScanner?
  private let colors: [String: String]
  private var continuation: CheckedContinuation<String?, Never>?
  private var presented: UIViewController?
  private var card: QrScanCard?

  private init(colors: [String: String]) {
    self.colors = colors
  }

  static func scan(colors: [String: String]) async throws -> String? {
    guard DataScannerViewController.isSupported else {
      throw ListenTogetherError.scanUnavailable
    }
    guard await cameraAllowed(), DataScannerViewController.isAvailable else {
      throw ListenTogetherError.cameraDenied
    }
    guard let host = topViewController() else {
      throw ListenTogetherError.scanUnavailable
    }
    current?.finish(nil)
    let scan = QrScanner(colors: colors)
    current = scan
    return await withCheckedContinuation { scan.present(on: host, $0) }
  }

  private static func cameraAllowed() async -> Bool {
    switch AVCaptureDevice.authorizationStatus(for: .video) {
    case .authorized:
      return true
    case .notDetermined:
      return await AVCaptureDevice.requestAccess(for: .video)
    default:
      return false
    }
  }

  private static func topViewController() -> UIViewController? {
    let scene = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first
    var top = scene?.keyWindow?.rootViewController
    while let next = top?.presentedViewController {
      top = next
    }
    return top
  }

  private func color(_ key: String, _ fallback: UIColor) -> UIColor {
    colors[key].map(UIColor.init(hex:)) ?? fallback
  }

  private func present(on host: UIViewController, _ continuation: CheckedContinuation<String?, Never>) {
    self.continuation = continuation
    let scanner = DataScannerViewController(
      recognizedDataTypes: [.barcode(symbologies: [.qr])],
      qualityLevel: .balanced,
      isHighlightingEnabled: true
    )
    scanner.delegate = self
    scanner.title = "Scan code"
    scanner.navigationItem.leftBarButtonItem = UIBarButtonItem(
      systemItem: .close,
      primaryAction: UIAction { [weak self] _ in self?.finish(nil) }
    )
    let navigation = UINavigationController(rootViewController: scanner)
    navigation.overrideUserInterfaceStyle = .dark
    presented = navigation
    host.present(navigation, animated: true) {
      try? scanner.startScanning()
    }
  }

  func dataScanner(
    _ dataScanner: DataScannerViewController,
    didAdd addedItems: [RecognizedItem],
    allItems: [RecognizedItem]
  ) {
    for item in addedItems {
      if case let .barcode(barcode) = item, let text = barcode.payloadStringValue {
        show(text, in: dataScanner)
        return
      }
    }
  }

  private func show(_ text: String, in scanner: DataScannerViewController) {
    let host = URLComponents(string: text).flatMap { link -> String? in
      guard link.scheme == "tunehub", link.host == "join" else {
        return nil
      }
      return link.queryItems?.first { $0.name == "n" }?.value ?? "the host"
    }
    let card = card ?? makeCard(in: scanner)
    card.show(
      title: host.map { "Found \($0)'s session" } ?? "Not a TuneHub code",
      subtitle: host == nil ? "Scan the code on the host’s Listen Together screen" : "Tap Join to listen together",
      canJoin: host != nil
    ) { [weak self] in
      self?.finish(text)
    }
  }

  private func makeCard(in scanner: DataScannerViewController) -> QrScanCard {
    let made = QrScanCard(
      accent: color("accent", .systemOrange),
      onAccent: color("onAccent", .black),
      surface: color("surface", .secondarySystemBackground),
      text: color("text", .label),
      secondary: color("textSecondary", .secondaryLabel)
    ) { [weak self] in
      self?.finish(Self.typeCode)
    }
    scanner.overlayContainerView.addSubview(made)
    made.translatesAutoresizingMaskIntoConstraints = false
    let guide = scanner.overlayContainerView.safeAreaLayoutGuide
    NSLayoutConstraint.activate([
      made.leadingAnchor.constraint(equalTo: guide.leadingAnchor, constant: 16),
      made.trailingAnchor.constraint(equalTo: guide.trailingAnchor, constant: -16),
      made.bottomAnchor.constraint(equalTo: guide.bottomAnchor, constant: -16),
    ])
    card = made
    return made
  }

  private func finish(_ text: String?) {
    guard let continuation else {
      return
    }
    self.continuation = nil
    presented?.dismiss(animated: true)
    presented = nil
    if Self.current === self {
      Self.current = nil
    }
    continuation.resume(returning: text)
  }
}
