import AVFoundation
import UIKit
import VisionKit

/// VisionKit's scanner, presented over the app. When it reads a TuneHub code it shows the session in a card. The scan
/// result is a `kind`: Join gives `text` (the code's), "Type a code instead" `typeCode`, no camera access
/// `cameraDenied`; closing it gives nil, and a camera that won't start throws. Runs on the main actor, which owns the
/// presented scanner and the one scan in progress.
@MainActor
final class QrScanner: NSObject, DataScannerViewControllerDelegate, UIAdaptivePresentationControllerDelegate {
  private static var current: QrScanner?
  private let colors: ScanColors
  private var continuation: CheckedContinuation<[String: String]?, Error>?
  private var presented: UIViewController?
  private var card: QrScanCard?

  private init(colors: ScanColors) {
    self.colors = colors
  }

  static func scan(colors: ScanColors) async throws -> [String: String]? {
    guard DataScannerViewController.isSupported else {
      throw ListenTogetherError.scanUnavailable
    }
    guard await AVCaptureDevice.cameraAccessGranted(), DataScannerViewController.isAvailable else {
      return ["kind": "cameraDenied"]
    }
    guard let host = UIApplication.shared.topViewController() else {
      throw ListenTogetherError.scanUnavailable
    }
    current?.finish(.success(nil))
    let scan = QrScanner(colors: colors)
    current = scan
    return try await withCheckedThrowingContinuation { scan.present(on: host, $0) }
  }

  private func present(on host: UIViewController, _ continuation: CheckedContinuation<[String: String]?, Error>) {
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
    // A swipe down closes it too
    navigation.presentationController?.delegate = self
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

  func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
    presented = nil
    finish(.success(nil))
  }

  private func show(_ text: String, in scanner: DataScannerViewController) {
    let invite = InviteLink(text)
    let card = card ?? makeCard(in: scanner)
    card.show(
      title: invite.map { $0.hostName.map { "Found \($0)" } ?? "Found a TuneHub session" } ?? "Not a TuneHub code",
      subtitle: invite == nil ? "Scan the code on the host’s Listen Together screen" : "Tap Join to listen together",
      canJoin: invite != nil
    ) { [weak self] in
      self?.finish(.success(["kind": "text", "text": text]))
    }
  }

  private func makeCard(in scanner: DataScannerViewController) -> QrScanCard {
    let made = QrScanCard(
      accent: colors.accent,
      onAccent: colors.onAccent,
      surface: colors.surface,
      text: colors.text,
      secondary: colors.textSecondary
    ) { [weak self] in
      self?.finish(.success(["kind": "typeCode"]))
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

  private func finish(_ result: Result<[String: String]?, Error>) {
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
