import XCTest

@testable import PoseEngine

final class CancelRegistryTests: XCTestCase {

  func testATaskIsNotCancelledUntilItIsAskedToBe() {
    let registry = CancelRegistry()
    let job = registry.start(1)
    XCTAssertFalse(registry.isCancelled(job))
    registry.cancel(1)
    XCTAssertTrue(registry.isCancelled(job))
  }

  func testCancellingATaskThatNeverStartedIsForgottenRatherThanKept() {
    let registry = CancelRegistry()
    registry.cancel(99)
    registry.enqueue(99)
    XCTAssertFalse(registry.isCancelled(registry.start(99)))
  }

  func testACancelWhileQueuedIsKeptWhenTheJobStarts() {
    let registry = CancelRegistry()
    registry.enqueue(5)
    registry.cancel(5)
    let job = registry.start(5)
    XCTAssertTrue(registry.isCancelled(job))
    registry.end(job)
    XCTAssertFalse(registry.isCancelled(registry.start(5)))
  }

  func testTasksDoNotCancelEachOther() {
    let registry = CancelRegistry()
    let first = registry.start(1)
    let second = registry.start(2)
    registry.cancel(2)
    XCTAssertFalse(registry.isCancelled(first))
    XCTAssertTrue(registry.isCancelled(second))
  }

  func testAReloadCancelsItsOwnJobsAndNotTheNextRuntimes() {
    let registry = CancelRegistry()
    let old = CancelRegistry.openRuntime()
    registry.enqueue(1)
    registry.enqueue(2)
    let running = registry.start(1)

    // Torn down only after the next runtime has queued a job under the same id.
    _ = CancelRegistry.openRuntime()
    registry.enqueue(1)
    registry.cancelAll(upTo: old)

    XCTAssertTrue(registry.isCancelled(running))
    registry.end(running)
    XCTAssertTrue(registry.isCancelled(registry.start(2)))
    XCTAssertFalse(registry.isCancelled(registry.start(1)))
  }

  func testAnOldJobEndingLeavesTheNewJobsCancelAlone() {
    let registry = CancelRegistry()
    let old = registry.start(1)
    registry.enqueue(1)
    registry.cancel(1)
    XCTAssertFalse(registry.isCancelled(old))
    registry.end(old)
    XCTAssertTrue(registry.isCancelled(registry.start(1)))
  }

  func testConcurrentStartsAndCancelsDoNotCorruptTheRegistry() {
    let registry = CancelRegistry()
    let group = DispatchGroup()
    for taskId in 0..<200 {
      DispatchQueue.global().async(group: group) {
        let job = registry.start(taskId)
        registry.cancel(taskId)
        XCTAssertTrue(registry.isCancelled(job))
        registry.end(job)
      }
    }
    group.wait()
    for taskId in 0..<200 {
      XCTAssertFalse(registry.isCancelled(registry.start(taskId)))
    }
  }
}
