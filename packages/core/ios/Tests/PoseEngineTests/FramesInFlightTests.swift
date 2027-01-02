import XCTest

@testable import PoseEngine

final class FramesInFlightTests: XCTestCase {

  func testTimestampsAlwaysRise() {
    var frames = FramesInFlight()
    XCTAssertEqual(frames.send(atMs: 0), 1)
    XCTAssertEqual(frames.send(atMs: 40), 40)
    XCTAssertEqual(frames.send(atMs: 40), 41)
    XCTAssertEqual(frames.lastTimestamp, 41)
  }

  func testOnlyTheNewestFrameIsWaitedFor() {
    var frames = FramesInFlight()
    XCTAssertTrue(frames.isEmpty)
    _ = frames.send(atMs: 10)
    _ = frames.send(atMs: 20)
    _ = frames.send(atMs: 30)
    frames.answer(10)
    XCTAssertFalse(frames.isEmpty)
    frames.answer(30)
    XCTAssertTrue(frames.isEmpty)
  }

  func testARefusedFrameLeavesTheOneBeforeItInside() {
    var frames = FramesInFlight()
    _ = frames.send(atMs: 10)
    _ = frames.send(atMs: 20)
    frames.refuse(20)
    XCTAssertFalse(frames.isEmpty)
    frames.answer(10)
    XCTAssertTrue(frames.isEmpty)
  }

  func testNothingIsSentOnceClosed() {
    var frames = FramesInFlight()
    _ = frames.send(atMs: 10)
    frames.close()
    XCTAssertNil(frames.send(atMs: 20))
    XCTAssertFalse(frames.isEmpty)
    frames.answer(10)
    XCTAssertTrue(frames.isEmpty)
  }
}
