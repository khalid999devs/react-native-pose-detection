import XCTest

@testable import PoseEngine

final class SampleClockTests: XCTestCase {

  private func samples(sourceFps: Int, stepMs: Int, seconds: Int) -> [Int] {
    var clock = SampleClock(stepMs: stepMs)
    return (0..<sourceFps * seconds).compactMap { clock.due(atMs: $0 * 1_000 / sourceFps) }
  }

  func testAFrameRateThatMissesTheGridStillGivesTheRateAskedFor() {
    XCTAssertEqual(samples(sourceFps: 24, stepMs: 100, seconds: 5).count, 50)
    XCTAssertEqual(samples(sourceFps: 30, stepMs: 40, seconds: 2).count, 50)
  }

  func testAFrameOnTheGridIsSampledOnIt() {
    XCTAssertEqual(samples(sourceFps: 30, stepMs: 100, seconds: 1), Array(stride(from: 0, to: 1_000, by: 100)))
  }

  func testAGapIsNotMadeUpFor() {
    var clock = SampleClock(stepMs: 100)
    XCTAssertEqual(clock.due(atMs: 0), 0)
    XCTAssertEqual(clock.due(atMs: 950), 950)
    XCTAssertNil(clock.due(atMs: 960))
    XCTAssertEqual(clock.due(atMs: 1_000), 1_000)
  }
}
