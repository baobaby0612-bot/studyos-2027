package com.studyos2027.app

import com.studyos2027.app.data.WebOtaLogic
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.nio.charset.StandardCharsets

class WebOtaManagerTest {

    @Test
    fun extractSafeWebRelativePath_allowsValidPathsAndBlocksTraversal() {
        assertEquals("index.html", WebOtaLogic.extractSafeWebRelativePath("/assets/web/"))
        assertEquals("index.html", WebOtaLogic.extractSafeWebRelativePath("/assets/web/index.html"))
        assertEquals("sync.js", WebOtaLogic.extractSafeWebRelativePath("/assets/web/sync.js"))
        assertEquals(
            "data/tenschool-timetable.json",
            WebOtaLogic.extractSafeWebRelativePath("/assets/web/data/tenschool-timetable.json")
        )

        assertNull(WebOtaLogic.extractSafeWebRelativePath("/assets/vendor/chart.umd.min.js"))
        assertNull(WebOtaLogic.extractSafeWebRelativePath("/assets/web/../secret.txt"))
        assertNull(WebOtaLogic.extractSafeWebRelativePath("/assets/web/data/../../etc/passwd"))
        assertNull(WebOtaLogic.extractSafeWebRelativePath("/assets/web/sub\\file.js"))
        assertNull(WebOtaLogic.extractSafeWebRelativePath("/assets/web//double.js"))
        assertNull(WebOtaLogic.extractSafeWebRelativePath("/assets/web/bad\nname.js"))
        assertNull(WebOtaLogic.extractSafeWebRelativePath(null))
        assertNull(WebOtaLogic.extractSafeWebRelativePath(""))
    }

    @Test
    fun guessMimeType_returnsExpectedTypesForWebAssets() {
        assertEquals("text/html", WebOtaLogic.guessMimeType("index.html"))
        assertEquals("application/javascript", WebOtaLogic.guessMimeType("sync.js"))
        assertEquals("application/javascript", WebOtaLogic.guessMimeType("mod.mjs"))
        assertEquals("text/css", WebOtaLogic.guessMimeType("flashcards.css"))
        assertEquals("application/json", WebOtaLogic.guessMimeType("manifest.json"))
        assertEquals("image/svg+xml", WebOtaLogic.guessMimeType("icon.svg"))
        assertEquals("image/png", WebOtaLogic.guessMimeType("logo.png"))
    }

    @Test
    fun isValidFetchedPayload_acceptsRealAssetsAndRejects404HtmlOrEmpty() {
        val validHtml = "<!DOCTYPE html><html><head></head><body>StudyOS</body></html>"
            .toByteArray(StandardCharsets.UTF_8)
        val brokenHtml = "<!DOCTYPE html><html><body>truncated".toByteArray(StandardCharsets.UTF_8)
        val validJs = "export const ok = true;".toByteArray(StandardCharsets.UTF_8)
        val htmlErrorPage = "<!DOCTYPE html><html><head><title>404</title></head><body>Not found</body></html>"
            .toByteArray(StandardCharsets.UTF_8)
        val validCss = "body { color: #fff; }".toByteArray(StandardCharsets.UTF_8)
        val validJson = """{"name":"StudyOS"}""".toByteArray(StandardCharsets.UTF_8)

        assertTrue(WebOtaLogic.isValidFetchedPayload("index.html", validHtml))
        assertFalse(WebOtaLogic.isValidFetchedPayload("index.html", brokenHtml))
        assertFalse(WebOtaLogic.isValidFetchedPayload("index.html", ByteArray(0)))

        assertTrue(WebOtaLogic.isValidFetchedPayload("sync.js", validJs))
        assertFalse(WebOtaLogic.isValidFetchedPayload("sync.js", htmlErrorPage))
        assertFalse(WebOtaLogic.isValidFetchedPayload("style.css", htmlErrorPage))
        assertFalse(WebOtaLogic.isValidFetchedPayload("manifest.json", htmlErrorPage))
        assertFalse(WebOtaLogic.isValidFetchedPayload("flashcards.js", "  \n<html>404</html>".toByteArray()))

        assertTrue(WebOtaLogic.isValidFetchedPayload("style.css", validCss))
        assertTrue(WebOtaLogic.isValidFetchedPayload("manifest.json", validJson))
    }

    @Test
    fun buildRemoteUrl_formatsVersionedAndCacheBustedUrls() {
        assertEquals(
            "https://baobaby0612-bot.github.io/studyos-2027/sync.js?v=23",
            WebOtaLogic.buildRemoteUrl("sync.js", "23")
        )
        assertEquals(
            "https://baobaby0612-bot.github.io/studyos-2027/index.html?_ota=1765890000000",
            WebOtaLogic.buildRemoteUrl("index.html", null, 1765890000000L)
        )
        assertEquals(
            "https://baobaby0612-bot.github.io/studyos-2027/data/tenschool-timetable.json?_ota=123",
            WebOtaLogic.buildRemoteUrl("/data/tenschool-timetable.json", "", 123L)
        )
        assertEquals(
            "https://baobaby0612-bot.github.io/studyos-2027/manifest.json",
            WebOtaLogic.buildRemoteUrl("manifest.json", null, null)
        )
    }
}
