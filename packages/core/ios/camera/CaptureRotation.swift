import AVFoundation
import UIKit

enum CaptureRotation {
  /// The raw values line up; it is `UIDeviceOrientation` whose landscape cases are swapped.
  static func videoOrientation(for interface: UIInterfaceOrientation) -> AVCaptureVideoOrientation {
    return AVCaptureVideoOrientation(rawValue: interface.rawValue) ?? .portrait
  }

  /// Not `videoRotationAngle`: it is relative to the sensor, and front sensors are mounted differently.
  static func apply(_ orientation: AVCaptureVideoOrientation, to connection: AVCaptureConnection) {
    if connection.isVideoOrientationSupported {
      connection.videoOrientation = orientation
    }
  }

  static func mirror(_ mirrored: Bool, on connection: AVCaptureConnection) {
    guard connection.isVideoMirroringSupported else { return }
    connection.automaticallyAdjustsVideoMirroring = false
    connection.isVideoMirrored = mirrored
  }
}
