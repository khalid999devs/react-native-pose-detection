package com.posedetection.detector

import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Test

class SupportedAndroidTest {
    @Test
    fun `below Android 9 the error says which version is needed`() {
        val error = assertThrows(IllegalStateException::class.java) { requireSupportedAndroid(27) }
        assertEquals("Pose detection needs Android 9 (API 28) or newer. This device runs API 27.", error.message)
    }

    @Test
    fun `Android 9 and newer pass`() {
        requireSupportedAndroid(28)
        requireSupportedAndroid(36)
    }
}
