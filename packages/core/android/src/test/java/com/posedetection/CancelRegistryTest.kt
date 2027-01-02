package com.posedetection

import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotSame
import org.junit.Assert.assertTrue
import org.junit.Test

class CancelRegistryTest {
    private val registry = CancelRegistry()

    @Test
    fun `a cancel while the job waits is kept`() {
        registry.enqueue(1)
        registry.cancel(1)
        assertTrue(registry.start(1).cancelled.get())
    }

    @Test
    fun `a cancel reaches a running job and no other`() {
        registry.enqueue(1)
        registry.enqueue(2)
        val first = registry.start(1)
        registry.cancel(1)
        assertTrue(first.cancelled.get())
        assertFalse(registry.start(2).cancelled.get())
    }

    @Test
    fun `a cancel for an unknown or finished task is not remembered`() {
        registry.cancel(1)
        registry.enqueue(1)
        val job = registry.start(1)
        registry.end(job)
        registry.cancel(1)
        assertFalse(registry.start(1).cancelled.get())
    }

    @Test
    fun `after a reload an old job with the same id leaves the new one alone`() {
        registry.enqueue(1)
        val old = registry.start(1)
        registry.cancelAll()
        registry.enqueue(1)
        registry.end(old)
        registry.cancel(1)

        val new = registry.start(1)
        assertNotSame(old, new)
        assertTrue(new.cancelled.get())
    }

    @Test
    fun `a teardown cancels running and waiting jobs, and not later ones`() {
        registry.enqueue(1)
        registry.enqueue(2)
        val running = registry.start(1)
        registry.cancelAll()
        registry.enqueue(3)
        assertTrue(running.cancelled.get())
        assertTrue(registry.start(2).cancelled.get())
        assertFalse(registry.start(3).cancelled.get())
    }
}
