struct SampleClock {
  let stepMs: Int
  private var nextMs = 0
  private var lastTimestampMs = -1

  init(stepMs: Int) {
    self.stepMs = stepMs
  }

  /// Nil when no sample is due. VIDEO mode needs rising timestamps; a VFR clip can repeat a ms.
  mutating func due(atMs positionMs: Int) -> Int? {
    guard positionMs >= nextMs else { return nil }
    let timestamp = max(positionMs, lastTimestampMs + 1)
    lastTimestampMs = timestamp
    // On the grid, not from this frame: a late frame would push every later sample back.
    while nextMs <= positionMs {
      nextMs += stepMs
    }
    return timestamp
  }
}
