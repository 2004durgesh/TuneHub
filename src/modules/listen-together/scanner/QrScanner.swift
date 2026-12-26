import AVFoundation
import UIKit
import VisionKit

/// VisionKit's scanner, presented over the app. When it reads a TuneHub code it shows the session in a card: Join
/// returns the code's text, "Type a code instead" returns `typeCode`, closing returns nil; a camera that won't start
/// throws. Runs on the main actor, which owns the presented scanner and the one scan in progress.
@MainActor
final class QrScanner: NSObject, DataScannerViewControllerDelegate {
  static let typeCode = "#type-code"
  private static var current: QrScanner?
  private let colors: [String: String]
  private var continuation: CheckedContinuation<String?, Error>?
  private var presented: UIViewController?
  private var card: QrScanCard?

  private init(colors: [String: String]) {
    self.colors = colors
  }

  static func scan(colors: [String: String]) async throws -> String? {
    guard DataScannerViewController.isSupported else {
      throw ListenTogetherError.scanUnavailable
    }
    guard await AVCaptureDevice.cameraAccessGranted(), DataScannerViewController.isAvailable else {
      throw ListenTogetherError.cameraDenied
    }
    guard let host = UIApplication.shared.topViewController() else {
      throw ListenTogetherError.scanUnavailable
    }
    current?.finish(.success(nil))
    let scan = QrScanner(colors: colors)
    current = scan
    return try await withCheckedThrowingContinuation { scan.present(on: host, $0) }
  }

  private func color(_ key: String, _ fallback: UIColor) -> UIColor {
    colors[key].map(UIColor.init(hex:)) ?? fallback
  }

  private func present(on host: UIViewController, _ continuation: CheckedContinuation<String?, Error>) {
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
      primaryAction: UIAction { [weak self] _ in self?.finish(.success(nil)) }
    )
    let navigation = UINavigationController(rootViewController: scanner)
    navigation.overrideUserInterfaceStyle = .dark
    presented = navigation
    host.present(navigation, animated: true) { [weak self] in
      do {
        try scanner.startScanning()
      } catch {
        self?.finish(.failure(ListenTogetherError.scanUnavailable))
      }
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
    let host = InviteLink.hostName(in: text)
    let card = card ?? makeCard(in: scanner)
    card.show(
      title: host.map { "Found \($0)'s session" } ?? "Not a TuneHub code",
      subtitle: host == nil ? "Scan the code on the host’s Listen Together screen" : "Tap Join to listen together",
      canJoin: host != nil
    ) { [weak self] in
      self?.finish(.success(text))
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
      self?.finish(.success(Self.typeCode))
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

  private func finish(_ result: Result<String?, Error>) {
    guard let continuation else {
      return
    }
    self.continuation = nil
    presented?.dismiss(animated: true)
    presented = nil
    if Self.current === self {
      Self.current = nil
    }
    continuation.resume(with: result)
  }
}
