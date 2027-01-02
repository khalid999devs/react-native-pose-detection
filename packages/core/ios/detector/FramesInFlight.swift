/// The frames a live landmarker has taken and not answered yet.
struct FramesInFlight {
  private(set) var lastTimestamp = 0
  private var awaited = 0
  private var awaitedBefore = 0
  private var answered = 0
  private var closed = false

  /// MediaPipe drops older waiting frames without a word, but always answers the newest.
  var isEmpty: Bool {
    return answered >= awaited
  }

  /// The timestamp to send a frame with, or nil once closed.
  /// Clamped: one non-increasing timestamp kills LIVE_STREAM, and camera ones can repeat in a ms.
  mutating func send(atMs cameraTimestampMs: Int) -> Int? {
    guard !closed else { return nil }
    lastTimestamp = max(cameraTimestampMs, lastTimestamp + 1)
    awaitedBefore = awaited
    awaited = lastTimestamp
    return lastTimestamp
  }

  /// A frame MediaPipe would not take has no answer to wait for.
  mutating func refuse(_ timestampMs: Int) {
    if awaited == timestampMs { awaited = awaitedBefore }
  }

  mutating func answer(_ timestampMs: Int) {
    answered = max(answered, timestampMs)
  }

  mutating func close() {
    closed = true
  }
}
