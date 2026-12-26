import AVFoundation

extension AVCaptureDevice {
  /// Whether the app may use the camera, asking the first time
  static func cameraAccessGranted() async -> Bool {
    switch authorizationStatus(for: .video) {
    case .authorized:
      return true
    case .notDetermined:
      return await requestAccess(for: .video)
    default:
      return false
    }
  }
}
