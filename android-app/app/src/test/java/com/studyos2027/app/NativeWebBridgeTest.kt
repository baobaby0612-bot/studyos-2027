package com.studyos2027.app

import com.studyos2027.app.data.PairingCredentials
import com.studyos2027.app.ui.NativeWebBridgeCodec
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.nio.charset.StandardCharsets

class NativeWebBridgeTest {

    @Test
    fun buildAuthInfoJson_neverExposesRefreshTokenOrIdToken() {
        val secretRefresh = "1//0g_SECRET_REFRESH_TOKEN_DO_NOT_LEAK"
        val secretIdToken = "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.SECRET_ID_TOKEN"
        val creds = PairingCredentials(
            uid = "uid_12a2_bao",
            email = "bao@example.com",
            refreshToken = secretRefresh,
            apiKey = "AIzaSyFakeKey",
            projectId = "studyos-2027-9e79b",
            idToken = secretIdToken,
            idTokenExpiresAt = 9_999_999_999_000L
        )

        val jsonStr = NativeWebBridgeCodec.buildAuthInfoJson(creds)
        assertFalse(jsonStr.contains("refreshToken"))
        assertFalse(jsonStr.contains("\"rt\""))
        assertFalse(jsonStr.contains("idToken"))
        assertFalse(jsonStr.contains("apiKey"))
        assertFalse(jsonStr.contains(secretRefresh))
        assertFalse(jsonStr.contains(secretIdToken))

        val obj = JSONObject(jsonStr)
        assertTrue(obj.getBoolean("paired"))
        assertEquals("uid_12a2_bao", obj.getString("uid"))
        assertEquals("bao@example.com", obj.getString("email"))
        assertEquals(4, obj.length())
    }

    @Test
    fun buildAuthInfoJson_handlesUnpairedSafely() {
        val jsonStr = NativeWebBridgeCodec.buildAuthInfoJson(null)
        val obj = JSONObject(jsonStr)
        assertFalse(obj.getBoolean("paired"))
        assertEquals("", obj.getString("uid"))
        assertEquals("", obj.getString("email"))
        assertEquals("", obj.getString("displayName"))
    }

    @Test
    fun chunkItemsByUtf8Bytes_splitsUnder700KbAndCombinesLosslessly() {
        val items = JSONArray()
        val largeNote = "Ghi chú ôn thi HSG Toán TP.HCM — ".repeat(600) // ~22 KB UTF-8 per entry
        val totalItems = 45 // ~1 MB total -> must split into >= 2 chunks <= 700 KB
        for (i in 0 until totalItems) {
            items.put(
                JSONObject()
                    .put("id", "jrn_$i")
                    .put("isoDate", "2026-12-${"%02d".format((i % 28) + 1)}")
                    .put("mood", (i % 5) + 1)
                    .put("note", "$i: $largeNote")
                    .put("updatedAt", 1765890000000L + i)
            )
        }

        val chunks = NativeWebBridgeCodec.chunkItemsByUtf8Bytes(
            items = items,
            maxChunkBytes = NativeWebBridgeCodec.MAX_CHUNK_BYTES,
            updatedAt = 1765890999000L,
            clientId = "and_test"
        )

        assertTrue("Expected multiple chunks for ~1MB payload", chunks.size >= 2)
        for (chunk in chunks) {
            val bytes = chunk.toString().toByteArray(StandardCharsets.UTF_8).size
            assertTrue("Chunk size $bytes exceeds 700 KB", bytes <= NativeWebBridgeCodec.MAX_CHUNK_BYTES)
            assertEquals(chunks.size, chunk.getInt("chunkCount"))
            assertEquals("and_test", chunk.getString("clientId"))
        }

        val combined = NativeWebBridgeCodec.combineChunkedItems(
            mainDoc = chunks.first(),
            extraChunks = chunks.drop(1)
        )
        assertNotNull(combined)
        val combinedItems = combined!!.getJSONArray("items")
        assertEquals(totalItems, combinedItems.length())
        assertEquals("jrn_0", combinedItems.getJSONObject(0).getString("id"))
        assertEquals("jrn_${totalItems - 1}", combinedItems.getJSONObject(totalItems - 1).getString("id"))
    }

    @Test
    fun chunkItemsByUtf8Bytes_handlesEmptyArray() {
        val chunks = NativeWebBridgeCodec.chunkItemsByUtf8Bytes(JSONArray())
        assertEquals(1, chunks.size)
        assertEquals(1, chunks[0].getInt("chunkCount"))
        assertEquals(0, chunks[0].getJSONArray("items").length())
    }

    @Test
    fun quoteJsString_andJsonParsers_handleSpecialCharsSafely() {
        val raw = "Đề HSG \"TP.HCM\"\n</script>\u2028\u2029"
        val quoted = NativeWebBridgeCodec.quoteJsString(raw)
        assertFalse(quoted.contains("</script>"))
        assertFalse(quoted.contains("\n"))
        assertTrue(quoted.contains("\\u003c"))
        assertTrue(quoted.contains("\\u003e"))
        assertTrue(quoted.contains("\\u2028"))
        assertTrue(quoted.contains("\\u2029"))
        assertEquals(raw, org.json.JSONTokener(quoted).nextValue())

        assertNotNull(NativeWebBridgeCodec.parseJsonObjectSafe("""{"a":1}"""))
        assertNull(NativeWebBridgeCodec.parseJsonObjectSafe("not-json"))
        assertNull(NativeWebBridgeCodec.parseJsonObjectSafe("[1,2]"))

        assertNotNull(NativeWebBridgeCodec.parseJsonArraySafe("""[{"id":"1"}]"""))
        assertNull(NativeWebBridgeCodec.parseJsonArraySafe("""{"a":1}"""))

        assertTrue(NativeWebBridgeCodec.isSafeExternalUrl("https://www.youtube.com/watch?v=abc"))
        assertFalse(NativeWebBridgeCodec.isSafeExternalUrl("javascript:alert(1)"))
        assertFalse(NativeWebBridgeCodec.isSafeExternalUrl("file:///etc/passwd"))
    }

    @Test
    fun computeDesktopViewportSpec_scalesWithinBounds() {
        val (wPhone, sPhone) = NativeWebBridgeCodec.computeDesktopViewportSpec(360f)
        assertEquals(1120, wPhone)
        assertEquals(360f / 1120f, sPhone, 0.001f)

        val (wTiny, sTiny) = NativeWebBridgeCodec.computeDesktopViewportSpec(200f, 1440)
        assertEquals(1440, wTiny)
        assertEquals(0.25f, sTiny, 0.001f)

        val (wTablet, sTablet) = NativeWebBridgeCodec.computeDesktopViewportSpec(1280f, 1120)
        assertEquals(1120, wTablet)
        assertEquals(1.0f, sTablet, 0.001f)
    }

    @Test
    fun resolveRoutePathFromIntent_mapsTabsDatesAndPaths() {
        assertEquals("?tab=pomodoro", NativeWebBridgeCodec.resolveRoutePathFromIntent("today", null, "?tab=pomodoro"))
        assertEquals("?tab=mastery", NativeWebBridgeCodec.resolveRoutePathFromIntent(null, null, "tab=mastery"))
        assertEquals("?tab=calendar&date=2026-12-16", NativeWebBridgeCodec.resolveRoutePathFromIntent("calendar", "2026-12-16", null))
        assertEquals("?tab=calendar", NativeWebBridgeCodec.resolveRoutePathFromIntent("calendar", "bad-date", null))
        assertEquals("?tab=journal&date=2026-12-16", NativeWebBridgeCodec.resolveRoutePathFromIntent("journal", "2026-12-16", ""))
        assertEquals("?tab=pomodoro", NativeWebBridgeCodec.resolveRoutePathFromIntent("focus", null, null))
        assertEquals("?tab=flashcards", NativeWebBridgeCodec.resolveRoutePathFromIntent("flashcards", null, null))
        assertEquals("?tab=today", NativeWebBridgeCodec.resolveRoutePathFromIntent("today", "2026-12-16", null))
        assertEquals("?tab=calendar&date=2026-12-16", NativeWebBridgeCodec.resolveRoutePathFromIntent(null, "2026-12-16", null))
        assertEquals("", NativeWebBridgeCodec.resolveRoutePathFromIntent(null, null, null))
    }

    @Test
    fun buildRawChunkExtraDocNames_generatesIndexedChunkSuffixes() {
        assertEquals(emptyList<String>(), NativeWebBridgeCodec.buildRawChunkExtraDocNames("flashcards", 1))
        assertEquals(emptyList<String>(), NativeWebBridgeCodec.buildRawChunkExtraDocNames("flashcards", 0))
        assertEquals(
            listOf("flashcards_c1", "flashcards_c2"),
            NativeWebBridgeCodec.buildRawChunkExtraDocNames("flashcards", 3)
        )
        assertEquals(
            listOf("exam_extracts_c1"),
            NativeWebBridgeCodec.buildRawChunkExtraDocNames("exam_extracts", 2)
        )
    }
}
