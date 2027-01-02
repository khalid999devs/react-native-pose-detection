package com.posedetection

import java.util.concurrent.atomic.AtomicBoolean

/** Cancel flags for video detection and export, keyed by the task id JavaScript minted. */
internal class CancelRegistry {
    class Job(
        val taskId: Int,
    ) {
        val cancelled = AtomicBoolean(false)
        var started = false
    }

    private val jobs = ArrayList<Job>()

    @Synchronized
    fun enqueue(taskId: Int) {
        jobs.add(Job(taskId))
    }

    /** The oldest waiting job with the id: ids restart after a reload, and the queue is serial. */
    @Synchronized
    fun start(taskId: Int): Job {
        val job = jobs.firstOrNull { it.taskId == taskId && !it.started } ?: Job(taskId).also { jobs.add(it) }
        job.started = true
        return job
    }

    @Synchronized
    fun end(job: Job) {
        jobs.remove(job)
    }

    /** Ignored unless the task is known: remembered cancels would pile up. */
    @Synchronized
    fun cancel(taskId: Int) {
        jobs.lastOrNull { it.taskId == taskId }?.cancelled?.set(true)
    }

    /** Each job still leaves through its own cleanup, which takes it off the list. */
    @Synchronized
    fun cancelAll() {
        jobs.forEach { it.cancelled.set(true) }
    }
}
