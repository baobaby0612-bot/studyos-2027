package com.studyos2027.app

import com.studyos2027.app.data.PairingPayloadParser
import com.studyos2027.app.data.PendingWidgetAction
import com.studyos2027.app.data.SnapshotActionOverlay
import com.studyos2027.app.data.SnapshotParser
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.nio.charset.StandardCharsets
import java.util.Base64

class SnapshotParserTest {

    @Test
    fun parse_fullSnapshotAndHandlesMissingFieldsSafely() {
        val raw = JSONObject(
            """
            {
              "schemaVersion": 1,
              "generatedAt": 1765890600000,
              "todayISO": "2026-12-16",
              "countdowns": { "hsgDate": "2027-01-26", "thptDate": "2027-06-11" },
              "widgetStudio": {
                "showSchoolTkb": true,
                "showFixedTkb": false,
                "showTasks": true,
                "dashboardModules": ["countdown", "goals", "invalid_mod", "journal"]
              },
              "goalsByDate": {
                "2026-12-16": [
                  { "id": "g1", "text": "Làm đề HSG 05", "done": false, "subjectColor": "#f28b82", "linkLabel": "Đề 05" },
                  { "id": "g2", "text": "Ôn Lý", "done": true }
                ]
              },
              "journal": {
                "reminderEnabled": true,
                "reminderTime": "22:00",
                "skipIfWritten": true,
                "streak": 7,
                "writtenDates": ["2026-12-15", "2026-12-16"]
              }
            }
            """.trimIndent()
        )

        val snap = SnapshotParser.parse(raw, "2026-12-16")
        assertEquals("2026-12-16", snap.todayISO)
        assertEquals("2027-01-26", snap.countdowns.hsgDate)
        assertFalse(snap.widgetStudio.showFixedTkb)
        assertEquals(listOf("countdown", "goals", "journal"), snap.widgetStudio.dashboardModules)

        val goals = snap.goalsByDate["2026-12-16"].orEmpty()
        assertEquals(2, goals.size)
        assertEquals("g1", goals[0].id)
        assertFalse(goals[0].done)
        assertEquals("Đề 05", goals[0].linkLabel)
        assertTrue(goals[1].done)

        assertEquals(7, snap.journal.streak)
        assertTrue(snap.journal.writtenDates.contains("2026-12-16"))

        // Empty JSON fallback
        val emptySnap = SnapshotParser.parse(JSONObject(), "2026-12-16")
        assertEquals("2026-12-16", emptySnap.todayISO)
        assertEquals("22:00", emptySnap.journal.reminderTime)
        assertTrue(emptySnap.goalsByDate.isEmpty())
    }

    @Test
    fun actionOverlay_appliesOptimisticToggleOnlyWhenNotSuperseded() {
        val snapJson = JSONObject(
            """
            {
              "generatedAt": 5000,
              "goalsByDate": {
                "2026-12-16": [
                  { "id": "goal_a", "text": "A", "done": false },
                  { "id": "goal_b", "text": "B", "done": false }
                ]
              }
            }
            """.trimIndent()
        )

        val newerAction = PendingWidgetAction(
            id = "wa_new",
            isoDate = "2026-12-16",
            goalId = "goal_a",
            goalIndex = 0,
            done = true,
            createdAt = 6000L
        )
        val staleAction = PendingWidgetAction(
            id = "wa_stale",
            isoDate = "2026-12-16",
            goalId = "missing",
            goalIndex = 1,
            done = true,
            createdAt = 1000L
        )

        SnapshotActionOverlay.applyActionsToSnapshotJson(
            snapshotJson = snapJson,
            actions = listOf(newerAction, staleAction),
            onlyIfNewerThanGeneratedAt = true
        )

        val arr = snapJson.getJSONObject("goalsByDate").getJSONArray("2026-12-16")
        assertTrue(arr.getJSONObject(0).getBoolean("done"))
        assertFalse(arr.getJSONObject(1).getBoolean("done"))
    }

    @Test
    fun pairingPayloadParser_decodesDeepLinkAndBase64Url() {
        val rawJson = """{"uid":"u_99","email":"test@gmail.com","rt":"rt_secret","apiKey":"AIzaTest","projectId":"studyos-2027-9e79b"}"""
        val b64 = Base64.getUrlEncoder().withoutPadding().encodeToString(rawJson.toByteArray(StandardCharsets.UTF_8))
        val uri = "studyos://pair?payload=$b64"

        val fromUri = PairingPayloadParser.parse(uri)
        assertNotNull(fromUri)
        assertEquals("u_99", fromUri!!.uid)
        assertEquals("test@gmail.com", fromUri.email)
        assertEquals("rt_secret", fromUri.refreshToken)
        assertEquals("AIzaTest", fromUri.apiKey)

        val fromRawB64 = PairingPayloadParser.parse(b64)
        assertNotNull(fromRawB64)
        assertEquals("u_99", fromRawB64!!.uid)

        assertNull(PairingPayloadParser.parse("invalid_garbage"))
    }

    @Test
    fun parse_schoolDayTasksSupportsSlotKeyAndLegacyFormats() {
        val raw = JSONObject(
            """
            {
              "todayISO": "2026-12-16",
              "schoolDayTasks": {
                "2026-12-16_s3": [
                  { "id": "st_1", "tag": "BTVN", "text": "Làm đề số 04 câu 1-5", "done": false },
                  { "id": "st_2", "tag": "Kiểm tra", "text": "KT 15p", "done": true }
                ],
                "2026-12-16_s4": [
                  { "id": "st_3", "tag": "Chuẩn bị", "text": "Mang máy tính", "done": false }
                ],
                "2026-12-17": [
                  { "title": "Legacy item", "done": true, "period": "s1" }
                ]
              }
            }
            """.trimIndent()
        )

        val snap = SnapshotParser.parse(raw, "2026-12-16")
        val day16 = snap.schoolDayTasks["2026-12-16"].orEmpty()
        assertEquals(3, day16.size)
        val st1 = day16.first { it.id == "st_1" }
        val st2 = day16.first { it.id == "st_2" }
        val st3 = day16.first { it.id == "st_3" }
        assertEquals("BTVN", st1.tag)
        assertEquals("Làm đề số 04 câu 1-5", st1.title)
        assertEquals("s3", st1.period)
        assertFalse(st1.done)
        assertTrue(st2.done)
        assertEquals("s4", st3.period)
        assertEquals("st_1", day16[0].id)

        val day17 = snap.schoolDayTasks["2026-12-17"].orEmpty()
        assertEquals(1, day17.size)
        assertEquals("Legacy item", day17[0].title)
        assertEquals("s1", day17[0].period)
        assertTrue(day17[0].done)
    }
}
