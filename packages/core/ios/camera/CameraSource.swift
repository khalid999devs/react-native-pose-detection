import AVFoundation
import UIKit

enum Facing {
  case front
  case back

  var nameForJs: String {
    return self == .front ? "front" : "back"
  }

  var position: AVCaptureDevice.Position {
    return self == .front ? .front : .back
  }

  var opposite: Facing {
    return self == .front ? .back : .front
  }
}

/// Owns the capture session, on its own queue because `startRunning` blocks until the camera is up.
final class CameraSource {
  let sessionQueue = DispatchQueue(label: "com.posedetection.session")
  let analysisQueue: DispatchQueue
  weak var previewView: PreviewView?

  /// Weak: the view owns this camera. Never cleared: a reattached view restarts this same camera.
  weak var sampleDelegate: AVCaptureVideoDataOutputSampleBufferDelegate?

  // Session queue only.
  var session: AVCaptureSession?
  var input: AVCaptureDeviceInput?
  var output: AVCaptureVideoDataOutput?
  var boundFacing: Facing = .front
  var boundPreviewSize = CaptureSize(width: 1280, height: 720)
  private var sessionObservers = [NSObjectProtocol]()
  private var lastRestartMs: Int64 = 0

  /// Main-thread mirror of the session state, so the view can report it without a queue hop.
  private(set) var facing: Facing = .front
  private(set) var isBound = false

  /// True from a start or resume until a pause or release. A failed start reports before `isBound`.
  private var wantsRunning = false

  /// Where queued switches are heading, so two quick switches go there and back.
  private(set) var targetFacing: Facing = .front
  private var switchesInFlight = 0

  var previewSize = CaptureSize(width: 1280, height: 720)
  var analysisSize = CaptureSize(width: 640, height: 480)

  /// Only `auto` may fall back to the other lens; a pinned lens fails instead.
  var facingFallbackAllowed = false

  /// Not 60: an iPhone 15 at 60 ran warm within minutes for a skeleton that looked identical.
  static let pinnedFps = 30

  /// Called on main with the rate the pinned camera actually delivers.
  var onFrameRate: ((Int) -> Void)?

  /// Called on main when the system takes the camera away, and again when it gives it back.
  var onInterruption: (() -> Void)?

  /// Called on main when the session failed and would not start again.
  var onSessionFailed: ((Error?) -> Void)?

  /// Bumped by every start, pause, resume and release so late work can tell it was superseded.
  /// Locked, not main-only: the session queue checks it around the blocking `startRunning`.
  let token = Guarded(0)

  /// Kept so `resume()` can re-run it.
  private var onBound: (() -> Void)?

  /// Written on main, read on the session queue.
  var orientation: AVCaptureVideoOrientation = .portrait

  private var analyzerEnabled = false

  init(previewView: PreviewView, analysisQueue: DispatchQueue, delegate: AVCaptureVideoDataOutputSampleBufferDelegate) {
    self.previewView = previewView
    self.analysisQueue = analysisQueue
    self.sampleDelegate = delegate
  }

  deinit {
    stopObserving()
  }

  // MARK: - Lifecycle

  func start(facing: Facing, onBound: @escaping () -> Void, onFailed: @escaping (ErrorCode, Error?) -> Void) {
    let current = bump()
    wantsRunning = true
    self.facing = facing
    targetFacing = facing
    self.onBound = onBound
    orientation = currentOrientation()
    let request = SessionRequest(
      target: facing,
      previewSize: previewSize,
      analysisSize: analysisSize,
      fallbackAllowed: facingFallbackAllowed,
      analyzerEnabled: analyzerEnabled,
      token: current
    )

    sessionQueue.async { [weak self] in
      guard let self = self else { return }
      let resolved: Facing
      do {
        resolved = try self.configure(request)
      } catch {
        PoseLog.error(.camera, "camera start failed: \(error.localizedDescription)")
        let code: ErrorCode = error is CameraMissing ? .cameraUnavailable : .cameraStartFailed
        DispatchQueue.main.async {
          guard self.isCurrent(current) else { return }
          onFailed(code, error)
        }
        return
      }
      let session = self.session
      DispatchQueue.main.async {
        guard self.isCurrent(current) else { return }
        self.facing = resolved
        self.targetFacing = resolved
        self.attachPreview(session)
        self.isBound = true
        onBound()
      }
    }
  }

  /// Rolls back on failure, and settles exactly once even if a pause or release overtakes it.
  func switchTo(_ target: Facing, onDone: @escaping (Facing) -> Void, onFailed: @escaping (ErrorCode, Error?) -> Void) {
    guard isBound else {
      onFailed(.cameraSwitchFailed, CameraError("camera is not running"))
      return
    }
    // No `auto` fallback here: a missing lens fails the switch (guides/camera-control.md).
    guard device(for: target) != nil else {
      onFailed(.cameraSwitchFailed, CameraError("this device has no \(target.nameForJs) camera"))
      return
    }

    let current = token.value
    targetFacing = target
    switchesInFlight += 1

    let landedOrSuperseded: (Bool) -> Void = { superseded in
      if superseded {
        onFailed(.cameraSwitchFailed, CameraError("the camera was paused or released before the switch finished"))
      } else {
        onDone(target)
      }
    }

    sessionQueue.async { [weak self] in
      guard let self = self else { return }
      guard self.isCurrent(current), self.session != nil else {
        self.finishSwitch(current, landed: nil) { _ in
          onFailed(.cameraSwitchFailed, CameraError("the camera stopped before the switch ran"))
        }
        return
      }
      let previous = self.boundFacing
      if previous == target {
        // An earlier queued switch already got here.
        self.finishSwitch(current, landed: target, then: landedOrSuperseded)
        return
      }
      do {
        try self.swapInput(to: target)
        PoseLog.debug(.camera, "switched \(previous.nameForJs) to \(target.nameForJs)")
        self.finishSwitch(current, landed: target, then: landedOrSuperseded)
      } catch {
        PoseLog.warn(.camera, "switch to \(target.nameForJs) failed, rolling back: \(error.localizedDescription)")
        do {
          try self.swapInput(to: previous)
          self.finishSwitch(current, landed: previous) { _ in
            onFailed(.cameraSwitchFailed, error)
          }
        } catch let rollbackError {
          self.finishSwitch(current, landed: nil) { _ in
            self.isBound = false
            onFailed(.cameraUnavailable, rollbackError)
          }
        }
      }
    }
  }

  func updateTargetRotation() {
    let next = currentOrientation()
    orientation = next
    applyPreviewOrientation()
    sessionQueue.async { [weak self] in
      self?.applyOrientation(next)
    }
    PoseLog.debug(.camera, "target rotation now \(next.rawValue)")
  }

  func refreshTargetRotation() {
    if currentOrientation() != orientation { updateTargetRotation() }
  }

  func setPendingFacing(_ target: Facing) {
    guard !isBound else { return }
    facing = target
    targetFacing = target
  }

  func setAnalyzerEnabled(_ enabled: Bool) {
    analyzerEnabled = enabled
    let queue = analysisQueue
    sessionQueue.async { [weak self] in
      guard let self = self else { return }
      self.output?.setSampleBufferDelegate(enabled ? self.sampleDelegate : nil, queue: enabled ? queue : nil)
    }
  }

  /// Queued rather than guarded on `isBound`, so a pause during startup still stops that session.
  func pause() {
    bump()
    isBound = false
    wantsRunning = false
    sessionQueue.async { [weak self] in
      guard let session = self?.session, session.isRunning else { return }
      session.stopRunning()
      PoseLog.info(.camera, "session stopped")
    }
  }

  /// Also re-runs the preview attach and `onBound`, which a session paused mid-startup never had.
  func resume(onFailed: @escaping (ErrorCode, Error?) -> Void) {
    guard !isBound else { return }
    let current = bump()
    wantsRunning = true
    let target = targetFacing

    sessionQueue.async { [weak self] in
      guard let self = self, self.isCurrent(current) else { return }
      guard let session = self.session else {
        DispatchQueue.main.async {
          guard self.isCurrent(current) else { return }
          self.start(facing: target, onBound: self.onBound ?? {}, onFailed: onFailed)
        }
        return
      }

      // A facing parked while paused.
      if target != self.boundFacing {
        do {
          try self.swapInput(to: target)
        } catch {
          PoseLog.warn(.camera, "could not resume on \(target.nameForJs): \(error.localizedDescription)")
        }
      }
      if !session.isRunning { session.startRunning() }
      guard self.isCurrent(current) else {
        session.stopRunning()
        return
      }

      let bound = self.boundFacing
      DispatchQueue.main.async {
        guard self.isCurrent(current) else { return }
        self.facing = bound
        self.targetFacing = bound
        self.attachPreview(session)
        self.isBound = true
        self.onBound?()
      }
    }
  }

  func release() {
    bump()
    isBound = false
    wantsRunning = false
    onBound = nil
    let layer = previewView?.previewLayer
    // Strong capture: the session must stop even if the view is gone by then.
    sessionQueue.async { [self] in
      output?.setSampleBufferDelegate(nil, queue: nil)
      stopObserving()
      let ended = session
      ended?.stopRunning()
      session = nil
      input = nil
      output = nil
      // After the stop: detaching opens a configuration block, and a stop inside one aborts.
      DispatchQueue.main.async {
        if layer?.session === ended { layer?.session = nil }
      }
    }
  }

  // MARK: - Tokens

  @discardableResult
  private func bump() -> Int {
    return token.mutate { value -> Int in
      value += 1
      return value
    }
  }

  func isCurrent(_ candidate: Int) -> Bool {
    return token.value == candidate
  }

  // MARK: - Switch bookkeeping, main thread

  /// Settles one switch on main. `landed` is nil when the switch never reached the session.
  private func finishSwitch(_ current: Int, landed: Facing?, then settle: @escaping (_ superseded: Bool) -> Void) {
    DispatchQueue.main.async {
      self.switchesInFlight -= 1
      let superseded = !self.isCurrent(current)
      if !superseded, let landed = landed {
        self.facing = landed
        // The preview keeps its connection across an input swap, still mirrored for the old lens.
        self.applyPreviewOrientation()
      }
      self.syncTargetWhenIdle()
      settle(superseded)
    }
  }

  private func syncTargetWhenIdle() {
    if switchesInFlight <= 0 {
      switchesInFlight = 0
      targetFacing = facing
    }
  }
}

// MARK: - What the system does to the session

extension CameraSource {
  private static let restartWindowMs: Int64 = 10_000

  /// Session queue. The blocks run on main and hold no session: one never released would stay on.
  func observe(_ session: AVCaptureSession) {
    stopObserving()
    let center = NotificationCenter.default
    sessionObservers = [
      center.addObserver(forName: .AVCaptureSessionRuntimeError, object: session, queue: .main) { [weak self] note in
        self?.recover(from: note)
      },
      center.addObserver(forName: .AVCaptureSessionWasInterrupted, object: session, queue: .main) { [weak self] _ in
        PoseLog.info(.camera, "session interrupted by the system")
        self?.onInterruption?()
      },
      center.addObserver(forName: .AVCaptureSessionInterruptionEnded, object: session, queue: .main) { [weak self] _ in
        PoseLog.info(.camera, "session interruption ended")
        self?.onInterruption?()
      }
    ]
  }

  private func stopObserving() {
    sessionObservers.forEach { NotificationCenter.default.removeObserver($0) }
    sessionObservers = []
  }

  /// Main thread. `startRunning` cannot throw, so a failed start lands here too.
  private func recover(from note: Notification) {
    let error = note.userInfo?[AVCaptureSessionErrorKey] as? AVError
    PoseLog.error(.camera, "capture session error: \(error?.localizedDescription ?? "unknown")")
    guard wantsRunning, let failed = note.object as? AVCaptureSession else { return }

    let current = token.value
    sessionQueue.async { [weak self] in
      guard let self = self, self.isCurrent(current), self.session === failed else { return }
      let now = Monotonic.nowMs()
      // One attempt, or a session that starts and dies again would loop.
      let triedAlready = self.lastRestartMs != 0 && now - self.lastRestartMs < CameraSource.restartWindowMs
      if error?.code == .mediaServicesWereReset || !triedAlready {
        self.lastRestartMs = now
        failed.startRunning()
      }
      // An interrupted session starts by itself once the interruption ends.
      if failed.isRunning || failed.isInterrupted {
        PoseLog.info(.camera, "session running again after the error")
        return
      }
      DispatchQueue.main.async {
        guard self.isCurrent(current), self.wantsRunning else { return }
        self.isBound = false
        self.wantsRunning = false
        self.onSessionFailed?(error)
      }
    }
  }
}
