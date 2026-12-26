import AVFoundation
import UIKit
import VisionKit

/// VisionKit's scanner, presented over the app until it reads a QR code. Its text, or nil when the person closed it.
/// Runs on the main actor, which owns the presented scanner and the one scan in progress.
@MainActor
final class QrScanner: NSObject, DataScannerViewControllerDelegate {
  private static var current: QrScanner?
  private var continuation: CheckedContinuation<String?, Never>?
  private var presented: UIViewController?

  static func scan() async throws -> String? {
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
    let scan = QrScanner()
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

  private func present(on host: UIViewController, _ continuation: CheckedContinuation<String?, Never>) {
    self.continuation = continuation
    let scanner = DataScannerViewController(
      recognizedDataTypes: [.barcode(symbologies: [.qr])],
      qualityLevel: .balanced,
      isHighlightingEnabled: true
    )
    scanner.delegate = self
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
        finish(text)
        return
      }
    }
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
