import Foundation

/// Cancel flags for video detection and export, keyed by the task id JavaScript minted.
final class CancelRegistry {
  final class Job {
    fileprivate let taskId: Int
    fileprivate let runtime: Int
    fileprivate var started = false
    fileprivate var cancelled = false

    fileprivate init(taskId: Int, runtime: Int) {
      self.taskId = taskId
      self.runtime = runtime
    }
  }

  private static let runtimes = Guarded(0)

  private let lock = NSLock()
  private var jobs = [Job]()

  /// One per module instance: a reload builds the next one before the last is torn down.
  static func openRuntime() -> Int {
    return runtimes.mutate { count in
      count += 1
      return count
    }
  }

  func enqueue(_ taskId: Int) {
    lock.lock()
    defer { lock.unlock() }
    jobs.append(Job(taskId: taskId, runtime: CancelRegistry.runtimes.value))
  }

  /// The oldest waiting job with the id: ids restart after a reload, and the queue is serial.
  func start(_ taskId: Int) -> Job {
    lock.lock()
    defer { lock.unlock() }
    let waiting = jobs.first { $0.taskId == taskId && !$0.started }
    let job = waiting ?? Job(taskId: taskId, runtime: CancelRegistry.runtimes.value)
    if waiting == nil { jobs.append(job) }
    job.started = true
    return job
  }

  func end(_ job: Job) {
    lock.lock()
    defer { lock.unlock() }
    jobs.removeAll { $0 === job }
  }

  /// Ignored unless the task is known: remembered cancels would pile up.
  func cancel(_ taskId: Int) {
    lock.lock()
    defer { lock.unlock() }
    jobs.last { $0.taskId == taskId }?.cancelled = true
  }

  func cancel(_ job: Job) {
    lock.lock()
    defer { lock.unlock() }
    job.cancelled = true
  }

  /// Each job still leaves through its own cleanup, which takes it off the list.
  func cancelAll(upTo runtime: Int) {
    lock.lock()
    defer { lock.unlock() }
    for job in jobs where job.runtime <= runtime {
      job.cancelled = true
    }
  }

  func isCancelled(_ job: Job) -> Bool {
    lock.lock()
    defer { lock.unlock() }
    return job.cancelled
  }
}
