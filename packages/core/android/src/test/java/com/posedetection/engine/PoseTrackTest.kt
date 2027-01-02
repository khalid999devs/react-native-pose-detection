package com.posedetection.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PoseTrackTest {
    private val body = PoseBox(0.3f, 0.1f, 0.6f, 0.9f)
    private val someoneElse = PoseBox(0.7f, 0.1f, 0.95f, 0.9f)

    @Test
    fun `the gap follows the rate and never drops under 200 ms`() {
        assertEquals(200.0, Continuity.maxGapMs(30.0), 1e-9)
        assertEquals(250.0, Continuity.maxGapMs(10.0), 1e-9)
        assertEquals(1_250.0, Continuity.maxGapMs(2.0), 1e-9)
        assertEquals("an unknown rate falls back to the floor", 200.0, Continuity.maxGapMs(0.0), 1e-9)
    }

    @Test
    fun `the gap follows the frame's own cost when the model misses the rate`() {
        assertEquals("a cost inside the rate changes nothing", 250.0, Continuity.maxGapMs(10.0, 89.0), 1e-9)
        assertEquals(1_000.0, Continuity.maxGapMs(10.0, 400.0), 1e-9)
        assertEquals(1_000.0, Continuity.maxGapMs(0.0, 400.0), 1e-9)
    }

    @Test
    fun `the interval keeps the fraction of a millisecond`() {
        assertEquals(0.0333667f, Continuity.elapsedSeconds(1_000.0, 1_033.3667, 200.0), 1e-7f)
    }

    @Test
    fun `no interval is measured from nothing, backwards, in place or across a gap`() {
        assertTrue("no earlier frame", Continuity.elapsedSeconds(0.0, 1_000.0, 2_000.0).isNaN())
        assertTrue("a lens with an older clock", Continuity.elapsedSeconds(9_000.0, 1_000.0, 200.0).isNaN())
        assertTrue("a repeated frame", Continuity.elapsedSeconds(1_000.0, 1_000.0, 200.0).isNaN())
        assertTrue("a gap", Continuity.elapsedSeconds(1_000.0, 1_201.0, 200.0).isNaN())
        assertEquals("the gap itself still counts", 0.2f, Continuity.elapsedSeconds(1_000.0, 1_200.0, 200.0), 1e-6f)
    }

    @Test
    fun `a model slower than the rate's floor still has a velocity`() {
        val maxGapMs = Continuity.maxGapMs(10.0, 300.0)
        assertEquals(0.3f, Continuity.elapsedSeconds(1_000.0, 1_300.0, maxGapMs), 1e-6f)
    }

    @Test
    fun `the first frame starts the track`() {
        val track = PoseTrack(10)
        assertNull(track.advance(body, 0.0))
        assertEquals(0.1f, track.advance(body, 100.0)!!, 1e-6f)
    }

    @Test
    fun `the real interval is reported not the nominal one`() {
        val track = PoseTrack(10)
        track.advance(body, 0.0)
        assertEquals("a 24 fps clip sampled at 10", 0.125f, track.advance(body, 125.0)!!, 1e-6f)
    }

    @Test
    fun `a gap longer than two and a half samples starts over`() {
        val track = PoseTrack(10)
        track.advance(body, 0.0)
        assertNull(track.advance(body, 400.0))
    }

    @Test
    fun `a frame with nobody in it starts over`() {
        val track = PoseTrack(10)
        track.advance(body, 0.0)
        track.lose()
        assertNull(track.advance(body, 100.0))
    }

    @Test
    fun `somebody else starts over`() {
        val track = PoseTrack(10)
        track.advance(body, 0.0)
        assertNull(track.advance(someoneElse, 100.0))
    }

    @Test
    fun `velocity is unknown on the first frame and measured after`() {
        val track = PoseTrack(10)
        val out = FloatArray(2)
        track.velocity(0.5f, 0.5f, track.advance(body, 0.0), out, 0)
        assertTrue("unknown, not zero", out[0].isNaN() && out[1].isNaN())

        track.velocity(0.6f, 0.4f, track.advance(body, 100.0), out, 0)
        assertEquals(1f, out[0], 1e-5f)
        assertEquals(-1f, out[1], 1e-5f)
    }

    @Test
    fun `velocity is not measured across a lost pose`() {
        val track = PoseTrack(10)
        val out = FloatArray(2)
        track.velocity(0.5f, 0.5f, track.advance(body, 0.0), out, 0)
        track.lose()
        track.velocity(0.9f, 0.9f, track.advance(body, 100.0), out, 0)
        track.velocity(0.9f, 0.9f, track.advance(body, 200.0), out, 0)
        assertEquals("measured from the frame after the gap", 0f, out[0], 1e-6f)
    }
}
