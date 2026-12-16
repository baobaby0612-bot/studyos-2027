package com.studyos2027.app

import com.studyos2027.app.data.CalendarMutation
import com.studyos2027.app.data.CalendarRemoteGateway
import com.studyos2027.app.data.CalendarSnapshotBuilder
import com.studyos2027.app.data.CalendarStateStorage
import com.studyos2027.app.data.CalendarSyncEngine
import com.studyos2027.app.data.DocFetchResult
import com.studyos2027.app.data.DocPushResult
import com.studyos2027.app.data.PendingWidgetAction
import com.studyos2027.app.data.ReminderConfig
import com.studyos2027.app.data.ScheduleFilter
import com.studyos2027.app.data.ScheduleSource
import com.studyos2027.app.data.ScheduleTimelineBuilder
import com.studyos2027.app.data.SnapshotParser
import com.studyos2027.app.data.SyncOutcome
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class CalendarSyncEngineTest {

    private class FakeGateway(
        var remoteCalendar: JSONObject? = null,
        var remoteWidgetSnapshot: JSONObject? = null,
        var patchError: DocPushResult.Error? = null
    ) : CalendarRemoteGateway {
        val patchedDocs = linkedMapOf<String, JSONObject>()

        override fun fetchDoc(section: String): DocFetchResult {
            return when (section) {
                "calendar" -> remoteCalendar?.let { DocFetchResult.Success(JSONObject(it.toString()), "t1") }
                    ?: DocFetchResult.NotFound
                "widget_snapshot" -> remoteWidgetSnapshot?.let { DocFetchResult.Success(JSONObject(it.toString()), "t2") }
                    ?: DocFetchResult.NotFound
                else -> DocFetchResult.NotFound
            }
        }

        override fun patchDoc(section: String, payload: JSONObject): DocPushResult {
            patchError?.let { return it }
            patchedDocs[section] = JSONObject(payload.toString())
            if (section == "calendar") {
                remoteCalendar = JSONObject(payload.toString())
            }
            return DocPushResult.Success
        }
    }

    private class FakeStorage(
        private val clientId: String = "and_test01",
        initialMutations: List<CalendarMutation> = emptyList(),
        initialSnapshot: JSONObject? = null
    ) : CalendarStateStorage {
        var cachedCalendar: JSONObject? = null
        var cachedSnapshot: JSONObject? = initialSnapshot
        var lastSyncAt: Long = 0L
        var lastError: String = ""
        val mutations = initialMutations.toMutableList()
        val legacyPending = mutableListOf<PendingWidgetAction>()
        val legacyReconciling = mutableListOf<PendingWidgetAction>()

        override fun getClientId(): String = clientId
        override fun loadCachedCalendarJson(): JSONObject? = cachedCalendar
        override fun saveCachedCalendarJson(json: JSONObject, updatedAt: Long) {
            cachedCalendar = JSONObject(json.toString())
        }
        override fun getPendingMutations(): List<CalendarMutation> = mutations.toList()
        override fun clearPendingMutations(syncedIds: Set<String>?) {
            if (syncedIds == null) mutations.clear()
            else mutations.removeAll { it.id in syncedIds }
        }
        override fun loadCachedSnapshotJson(): JSONObject? = cachedSnapshot
        override fun saveSyncSuccess(snapshotJson: JSONObject, syncAt: Long) {
            cachedSnapshot = JSONObject(snapshotJson.toString())
            lastSyncAt = syncAt
            lastError = ""
        }
        override fun saveSyncError(message: String) {
            lastError = message
        }
        override fun getLegacyPendingActions(): List<PendingWidgetAction> = legacyPending.toList()
        override fun clearLegacyPendingActions() = legacyPending.clear()
        override fun getLegacyReconcilingActions(): List<PendingWidgetAction> = legacyReconciling.toList()
        override fun saveLegacyReconcilingActions(actions: List<PendingWidgetAction>) {
            legacyReconciling.clear()
            legacyReconciling.addAll(actions)
        }
    }

    private fun sampleRemoteCalendar(): JSONObject {
        return JSONObject(
            """
            {
              "settings": {
                "hsgDate": "2027-01-26",
                "thptDate": "2027-06-11",
                "smartScheduleRules": [{ "name": "TENS", "subject": "toan" }],
                "tenschoolConfig": { "defaultSubject": "toan" },
                "reminders": { "enabled": true, "defaultLeadMinutes": 15, "schoolDefaultEnabled": false }
              },
              "fixedTkb": [
                { "id": "f1", "dayOfWeek": 3, "startMin": 1140, "endMin": 1260, "title": "Toán HSG", "subject": "hsg" }
              ],
              "schoolSchedule": {
                "3_s3": { "name": "Toán", "kind": "main" }
              },
              "schoolDayTasks": {
                "2026-12-16_s3": [
                  { "id": "sdt_existing", "tag": "BTVN", "text": "Làm đề 04", "done": false }
                ]
              },
              "tasks": [
                {
                  "id": "t_web_1",
                  "title": "Giải đề Sở lần 1",
                  "date": "2026-12-16",
                  "startMin": 900,
                  "endMin": 1020,
                  "subject": "hsg",
                  "status": "todo",
                  "notes": "Ghi chú ban đầu",
                  "lessonLinks": [{ "title": "Video chữa", "url": "https://youtu.be/abc" }],
                  "attachments": [{ "name": "de.png", "dataUrl": "data:image/png;base64,AAAA1234" }],
                  "masteryExamRef": { "subjectId": "hsg", "nodeId": "node_5" },
                  "focusedSeconds": 3600
                }
              ],
              "goals": {
                "2026-12-16": [
                  { "id": "g1", "text": "Mục tiêu 1", "done": false, "link": { "subjectId": "hsg", "subjectColor": "#f28b82", "titleSnapshot": "Đề 01" } },
                  { "id": "g2", "text": "", "done": false, "link": null },
                  { "id": "g3", "text": "", "done": false, "link": null }
                ]
              },
              "updatedAt": 1000,
              "clientId": "dev_web01"
            }
            """.trimIndent()
        )
    }

    @Test
    fun readMergeWrite_preservesWebRichFieldsWhenAndroidUpdatesTaskAndSchoolDayTasks() {
        val remote = sampleRemoteCalendar()
        val mutations = listOf(
            CalendarMutation.UpsertTask(
                id = "m_1",
                createdAt = 2001L,
                taskId = "t_web_1",
                title = "Giải đề Sở lần 1 (đã sửa)",
                date = "2026-12-16",
                startMin = 930,
                endMin = 1050,
                subject = "hsg",
                status = "in_progress",
                notes = "Ghi chú mới",
                reminder = ReminderConfig(enabled = true, leadMinutes = 20)
            ),
            CalendarMutation.ToggleGoal(
                id = "m_2",
                createdAt = 2002L,
                isoDate = "2026-12-16",
                goalId = "g1",
                goalIndex = 0,
                done = true
            ),
            CalendarMutation.AddGoal(
                id = "m_3",
                createdAt = 2003L,
                isoDate = "2026-12-16",
                goalId = "g_new",
                text = "Ôn Bất đẳng thức"
            ),
            CalendarMutation.AddSchoolDayTask(
                id = "m_4",
                createdAt = 2004L,
                slotKey = "2026-12-16_s3",
                itemId = "sdt_new",
                tag = "Kiểm tra",
                text = "Ôn chương 2",
                done = false
            ),
            CalendarMutation.ToggleSchoolDayTask(
                id = "m_5",
                createdAt = 2005L,
                slotKey = "2026-12-16_s3",
                itemId = "sdt_existing",
                done = true
            )
        )

        val gateway = FakeGateway(
            remoteCalendar = remote,
            remoteWidgetSnapshot = JSONObject("""{"journal":{"streak":9,"writtenDates":["2026-12-16"]}}""")
        )
        val storage = FakeStorage(initialMutations = mutations)
        val engine = CalendarSyncEngine(gateway, storage)

        val outcome = engine.syncCalendarAndWidgets(todayIso = "2026-12-16")
        assertTrue(outcome is SyncOutcome.Success)
        val success = outcome as SyncOutcome.Success
        assertEquals(5, success.pushedActions)
        assertTrue(storage.getPendingMutations().isEmpty())

        val patchedCal = gateway.patchedDocs["calendar"]
        assertNotNull(patchedCal)

        // 1. Settings 100% preserved
        val settings = patchedCal!!.getJSONObject("settings")
        assertEquals(1, settings.getJSONArray("smartScheduleRules").length())
        assertEquals("toan", settings.getJSONObject("tenschoolConfig").getString("defaultSubject"))

        // 2. Task basic fields updated while preserving Web attachments, lessonLinks, masteryExamRef, focusedSeconds
        val mergedTask = patchedCal.getJSONArray("tasks").getJSONObject(0)
        assertEquals("Giải đề Sở lần 1 (đã sửa)", mergedTask.getString("title"))
        assertEquals(930, mergedTask.getInt("startMin"))
        assertEquals("in_progress", mergedTask.getString("status"))
        assertEquals("data:image/png;base64,AAAA1234", mergedTask.getJSONArray("attachments").getJSONObject(0).getString("dataUrl"))
        assertEquals("https://youtu.be/abc", mergedTask.getJSONArray("lessonLinks").getJSONObject(0).getString("url"))
        assertEquals("node_5", mergedTask.getJSONObject("masteryExamRef").getString("nodeId"))
        assertEquals(3600, mergedTask.getInt("focusedSeconds"))

        // 3. Goals & Legacy widget_actions compatibility
        val goals = patchedCal.getJSONObject("goals").getJSONArray("2026-12-16")
        assertTrue(goals.getJSONObject(0).getBoolean("done"))
        assertEquals("Ôn Bất đẳng thức", goals.getJSONObject(1).getString("text"))
        assertNotNull(gateway.patchedDocs["widget_actions"])

        // 4. schoolDayTasks "2026-12-16_s3" parsed & merged cleanly into snapshot & timeline
        val sdtArr = patchedCal.getJSONObject("schoolDayTasks").getJSONArray("2026-12-16_s3")
        assertEquals(2, sdtArr.length())
        assertTrue(sdtArr.getJSONObject(0).getBoolean("done"))
        assertEquals("Ôn chương 2", sdtArr.getJSONObject(1).getString("text"))

        assertEquals(9, success.snapshot.journal.streak)
        val timeline = ScheduleTimelineBuilder.buildScheduleItemsForDate(
            snapshot = success.snapshot,
            isoDate = "2026-12-16",
            filter = ScheduleFilter()
        )
        val schoolItem = timeline.firstOrNull { it.source == ScheduleSource.SCHOOL }
        assertNotNull(schoolItem)
        assertTrue(schoolItem!!.dayNote.contains("Làm đề 04"))
        assertTrue(schoolItem.dayNote.contains("Kiểm tra: Ôn chương 2"))
    }

    @Test
    fun syncCalendar_keepsQueueOnPatchErrorAndSupportsDeletes() {
        val remote = sampleRemoteCalendar()
        val delMutations = listOf(
            CalendarMutation.DeleteSchoolDayTask("m_d1", 3001L, "2026-12-16_s3", "sdt_existing"),
            CalendarMutation.DeleteTask("m_d2", 3002L, "t_web_1"),
            CalendarMutation.DeleteFixedTkb("m_d3", 3003L, "f1"),
            CalendarMutation.DeleteGoal("m_d4", 3004L, "2026-12-16", goalId = "g1")
        )

        // Failure case keeps queue intact
        val failingGateway = FakeGateway(
            remoteCalendar = remote,
            patchError = DocPushResult.Error("Network offline", 503)
        )
        val storage = FakeStorage(initialMutations = delMutations)
        val failingEngine = CalendarSyncEngine(failingGateway, storage)
        val failOutcome = failingEngine.syncCalendarAndWidgets("2026-12-16")
        assertTrue(failOutcome is SyncOutcome.Error)
        assertEquals(4, storage.getPendingMutations().size)

        // Retry succeeds and cleans queue
        failingGateway.patchError = null
        val okOutcome = failingEngine.syncCalendarAndWidgets("2026-12-16")
        assertTrue(okOutcome is SyncOutcome.Success)
        assertTrue(storage.getPendingMutations().isEmpty())

        val cal = failingGateway.patchedDocs["calendar"]!!
        assertEquals(0, cal.getJSONArray("tasks").length())
        assertEquals(0, cal.getJSONArray("fixedTkb").length())
        assertFalse(cal.getJSONObject("schoolDayTasks").has("2026-12-16_s3"))
        assertEquals("", cal.getJSONObject("goals").getJSONArray("2026-12-16").getJSONObject(0).getString("text"))
    }

    @Test
    fun syncCalendar_fallsBackToWidgetSnapshotWhenCalendarMissing() {
        val legacySnap = JSONObject(
            """
            {
              "schemaVersion": 1,
              "generatedAt": 5000,
              "todayISO": "2026-12-16",
              "goalsByDate": {
                "2026-12-16": [{ "id": "g1", "text": "Legacy goal", "done": false }]
              },
              "schoolDayTasks": {
                "2026-12-16_s3": [{ "id": "st_1", "tag": "BTVN", "text": "Bài 1", "done": false, "period": "s3" }]
              }
            }
            """.trimIndent()
        )
        val gateway = FakeGateway(remoteCalendar = null, remoteWidgetSnapshot = legacySnap)
        val storage = FakeStorage()
        val engine = CalendarSyncEngine(gateway, storage)

        val outcome = engine.syncCalendarAndWidgets("2026-12-16")
        assertTrue(outcome is SyncOutcome.Success)
        val snap = (outcome as SyncOutcome.Success).snapshot
        assertEquals("Legacy goal", snap.goalsByDate["2026-12-16"]?.firstOrNull()?.text)
        assertEquals("Bài 1", snap.schoolDayTasks["2026-12-16"]?.firstOrNull()?.title)
        assertNull(gateway.patchedDocs["calendar"])
    }

    @Test
    fun mutationJsonRoundTrip_preservesAllFields() {
        val original = CalendarMutation.UpsertFixedTkb(
            id = "m_ft",
            createdAt = 9999L,
            fixedId = "tkb_1",
            dayOfWeek = 5,
            startMin = 1080,
            endMin = 1170,
            title = "Học thêm Hóa",
            subject = "hoa",
            reminder = ReminderConfig(enabled = true, leadMinutes = 30)
        )
        val parsed = CalendarMutation.fromJson(original.toJson())
        assertEquals(original, parsed)

        val snapJson = CalendarSnapshotBuilder.buildSnapshotFromCalendar(sampleRemoteCalendar(), null, "2026-12-16")
        val parsedSnap = SnapshotParser.parse(snapJson, "2026-12-16")
        assertEquals(10, parsedSnap.schoolPeriods.size)
        assertEquals(1, parsedSnap.tasks.size)
    }
}
