package com.posedetection.export

import org.junit.Assert.assertEquals
import org.junit.Test

class ExportNameTest {
    @Test
    fun `vowel signs stay, and what could leave the folder goes`() {
        assertEquals("আমার ভিডিও", ExportOptions.fileName("আমার ভিডিও", "clip"))
        assertEquals("..etcpasswd", ExportOptions.fileName("../etc/passwd", "clip"))
        assertEquals("clip-pose", ExportOptions.fileName(null, "clip"))
        assertEquals("pose-export", ExportOptions.fileName("///", "clip"))
    }
}
