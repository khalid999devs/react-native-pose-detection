package com.posedetection.engine

import com.posedetection.Skeleton
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class TriggerParsingTest {
    @Test
    fun `an absent duration falls back and a present one is taken`() {
        assertEquals(250L, duration(null, 250L))
        assertEquals(40L, duration(40, 250L))
        assertEquals(40L, duration(40.7, 250L))
    }

    @Test
    fun `a negative duration is floored rather than trusted`() {
        assertEquals(0L, duration(-5, 250L))
        assertEquals(1L, duration(-5, 250L, floor = 1L))
    }

    @Test
    fun `a zero throttle is floored to one, because emit while promises not to fire every frame`() {
        assertEquals(1L, duration(0, 250L, floor = 1L))
        // Debounce and minDuration may be zero, meaning no delay.
        assertEquals(0L, duration(0, 0L))
    }

    @Test
    fun `a non-finite duration falls back instead of becoming zero or forever`() {
        assertEquals(250L, duration(Double.NaN, 250L))
        assertEquals(250L, duration(Double.POSITIVE_INFINITY, 250L, floor = 1L))
        assertEquals(100L, duration(Double.NEGATIVE_INFINITY, 100L))
        val settings = parseData(mapOf("throttleMs" to Double.POSITIVE_INFINITY, "flushMs" to Double.NaN))
        assertEquals(DEFAULT_THROTTLE_MS, settings.throttleMs)
        assertEquals(DEFAULT_FLUSH_MS, settings.flushMs)
    }

    @Test
    fun `an absent exit becomes the negation of enter rather than a condition that never matches`() {
        val spec =
            parseTriggers(
                listOf(mapOf("id" to "rep", "enter" to mapOf("visibility" to "leftKnee", "above" to 0.5))),
            ).single()

        val frame = FrameContext()
        frame.landmarks = FloatArray(Skeleton.LANDMARK_COUNT * Skeleton.LANDMARK_STRIDE)
        assertFalse(spec.enter.matches(frame))
        assertTrue(spec.exit.matches(frame))

        frame.landmarks[Skeleton.LEFT_KNEE * Skeleton.LANDMARK_STRIDE + Skeleton.OFFSET_VISIBILITY] = 0.9f
        assertTrue(spec.enter.matches(frame))
        assertFalse("exit is the negation of enter while enter holds", spec.exit.matches(frame))
    }

    @Test
    fun `a condition naming something that is not a joint never matches`() {
        val frame = FrameContext()
        frame.landmarks = FloatArray(Skeleton.LANDMARK_COUNT * Skeleton.LANDMARK_STRIDE) { 1f }

        assertFalse(parseCondition(mapOf("visibility" to "elbow")).matches(frame))
        assertFalse("nose is not an angle joint", parseCondition(mapOf("angle" to "nose")).matches(frame))
        assertFalse(parseCondition(mapOf("nothing" to "at all")).matches(frame))
        assertFalse(parseCondition("not an object").matches(frame))
    }

    @Test
    fun `a spec parsed twice is equal, and one changed number makes it another`() {
        fun parsed(
            above: Double,
            debounceMs: Int = 0,
        ) = parseTriggers(
            listOf(
                mapOf(
                    "id" to "squat",
                    "enter" to
                        mapOf(
                            "all" to
                                listOf(
                                    mapOf("angle" to "leftKnee", "below" to 90),
                                    mapOf(
                                        "any" to
                                            listOf(
                                                mapOf("landmarkY" to "leftHip", "above" to "leftKnee"),
                                                mapOf("visibility" to "leftHip", "above" to 0.5),
                                            ),
                                    ),
                                ),
                        ),
                    "exit" to
                        mapOf(
                            "any" to
                                listOf(
                                    mapOf("angle" to "leftKnee", "above" to above),
                                    mapOf("velocityY" to "centerOfMass", "below" to -1),
                                ),
                        ),
                    "debounceMs" to debounceMs,
                ),
            ),
        ).single()

        assertEquals("absent thresholds are NaN and still equal", parsed(160.0), parsed(160.0))
        assertEquals(parsed(160.0).hashCode(), parsed(160.0).hashCode())
        assertNotEquals(parsed(160.0), parsed(150.0))
        assertNotEquals(parsed(160.0), parsed(160.0, debounceMs = 100))
    }
}
