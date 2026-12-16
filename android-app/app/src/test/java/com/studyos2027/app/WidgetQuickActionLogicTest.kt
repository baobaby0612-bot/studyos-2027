package com.studyos2027.app

import com.studyos2027.app.data.CalendarMutation
import com.studyos2027.app.data.CalendarMutationApplier
import com.studyos2027.app.data.CalendarSnapshotBuilder
import com.studyos2027.app.data.ReminderConfig
import com.studyos2027.app.data.ScheduleSource
import com.studyos2027.app.data.SnapshotParser
import com.studyos2027.app.data.WidgetSnapshot
import com.studyos2027.app.ui.FixedTkbInput
import com.studyos2027.app.ui.QuickActionMode
import com.studyos2027.app.ui.QuickActionStore
import com.studyos2027.app.ui.QuickMutationResult
import com.studyos2027.app.ui.ResolvedQuickTarget
import com.studyos2027.app.ui.TaskInput
import com.studyos2027.app.ui.WidgetQuickActionLogic
import com.studyos2027.app.widget.WidgetUpdater
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class WidgetQuickActionLogicTest {

    private class FakeQuickActionStore(initialCalendar: JSONObject) : QuickActionStore {
        var calendarJson: JSONObject = JSONObject(initialCalendar.toString())
        var snapshotJson: JSONObject = CalendarSnapshotBuilder.buildSnapshotFromCalendar(
            calendarJson = calendarJson,
            baseSnapshotJson = null,
            todayIso = "2026-12-16"
        )
        val queue = mutableListOf<CalendarMutation>()

        override fun loadSnapshot(): WidgetSnapshot {
            return SnapshotParser.parse(snapshotJson, "2026-12-16")
        }

        override fun enqueueMutation(mutation: CalendarMutation): Boolean {
            queue.add(mutation)
            CalendarMutationApplier.applySingle(calendarJson, mutation)
            snapshotJson = CalendarSnapshotBuilder.buildSnapshotFromCalendar(
                calendarJson = calendarJson,
                baseSnapshotJson = snapshotJson,
                todayIso = "2026-12-16"
            )
            return true
        }
    }

    private fun sampleCalendarJson(): JSONObject {
        return JSONObject(
            """
            {
              "settings": {
                "hsgDate": "2027-01-26",
                "thptDate": "2027-06-11",
                "reminders": { "enabled": true, "defaultLeadMinutes": 15, "schoolDefaultEnabled": false }
              },
              "fixedTkb": [
                {
                  "id": "f_hsg",
                  "dayOfWeek": 3,
                  "startMin": 1140,
                  "endMin": 1260,
                  "title": "Toán HSG tối T4",
                  "subject": "hsg",
                  "reminder": { "enabled": true, "leadMinutes": 15 }
                }
              ],
              "schoolSchedule": {
                "3_s1": { "name": "Toán", "kind": "main" },
                "3_s2": { "name": "Toán", "kind": "main" },
                "3_s3": { "name": "Hóa học", "kind": "main" }
              },
              "schoolDayTasks": {
                "2026-12-16_s1": [
                  { "id": "st_1", "tag": "BTVN", "text": "Làm bài 1-5 SGK", "done": false }
                ],
                "2026-12-16_s2": [
                  { "id": "st_2", "tag": "Kiểm tra", "text": "Kiểm tra 15p Hình", "done": true }
                ]
              },
              "tasks": [
                {
                  "id": "t_1",
                  "title": "Giải đề Sở 04",
                  "date": "2026-12-16",
                  "startMin": 870,
                  "endMin": 990,
                  "subject": "hsg",
                  "status": "todo",
                  "notes": "Tập trung câu bất đẳng thức",
                  "lessonLinks": [{ "title": "PDF", "url": "https://example.com" }],
                  "attachments": [{ "name": "a.png", "dataUrl": "data:image/png;base64,ABC" }]
                }
              ],
              "goals": {}
            }
            """.trimIndent()
        )
    }

    @Test
    fun parseRequest_andResolveTarget_handlesTaskCompactedSchoolFixedQuickAddDayOverview() {
        val store = FakeQuickActionStore(sampleCalendarJson())
        val snapshot = store.loadSnapshot()

        // 1. TASK
        val taskReq = WidgetQuickActionLogic.parseRequest(
            mapOf(
                WidgetUpdater.EXTRA_QUICK_MODE to WidgetUpdater.MODE_ITEM_DETAIL,
                WidgetUpdater.EXTRA_WIDGET_ID to 11,
                WidgetUpdater.EXTRA_ISO_DATE to "2026-12-16",
                WidgetUpdater.EXTRA_ITEM_UID to "task:t_1:2026-12-16:870",
                WidgetUpdater.EXTRA_SOURCE to ScheduleSource.TASK.name,
                WidgetUpdater.EXTRA_TARGET_ID to "t_1"
            ),
            fallbackTodayIso = "2026-12-16"
        )
        assertEquals(QuickActionMode.ITEM_DETAIL, taskReq.mode)
        val taskTarget = WidgetQuickActionLogic.resolveTarget(snapshot, taskReq) as ResolvedQuickTarget.TaskTarget
        assertEquals("Giải đề Sở 04", taskTarget.task.title)
        assertEquals("Tập trung câu bất đẳng thức", taskTarget.task.notes)

        // 2. Compacted SCHOOL (Toán x2 with groupedPeriodIds = [s1, s2])
        val schoolReq = WidgetQuickActionLogic.parseRequest(
            mapOf(
                WidgetUpdater.EXTRA_QUICK_MODE to WidgetUpdater.MODE_ITEM_DETAIL,
                WidgetUpdater.EXTRA_ISO_DATE to "2026-12-16",
                WidgetUpdater.EXTRA_ITEM_UID to "school_grp:2026-12-16:s1,s2",
                WidgetUpdater.EXTRA_SOURCE to ScheduleSource.SCHOOL.name,
                WidgetUpdater.EXTRA_PERIOD_IDS to arrayListOf("s1", "s2"),
                WidgetUpdater.EXTRA_TARGET_ID to "3_s1"
            ),
            fallbackTodayIso = "2026-12-16"
        )
        val schoolTarget = WidgetQuickActionLogic.resolveTarget(snapshot, schoolReq) as ResolvedQuickTarget.SchoolTarget
        assertEquals("Toán ×2", schoolTarget.title)
        assertEquals(2, schoolTarget.periods.size)
        assertEquals("s1", schoolTarget.periods[0].periodId)
        assertEquals("s2", schoolTarget.periods[1].periodId)
        assertEquals(2, schoolTarget.dayTasks.size)
        assertEquals("2026-12-16_s1", schoolTarget.dayTasks[0].slotKey)
        assertEquals("2026-12-16_s2", schoolTarget.dayTasks[1].slotKey)

        // 3. FIXED
        val fixedReq = WidgetQuickActionLogic.parseRequest(
            mapOf(
                WidgetUpdater.EXTRA_QUICK_MODE to WidgetUpdater.MODE_ITEM_DETAIL,
                WidgetUpdater.EXTRA_ISO_DATE to "2026-12-16",
                WidgetUpdater.EXTRA_SOURCE to ScheduleSource.FIXED.name,
                WidgetUpdater.EXTRA_TARGET_ID to "f_hsg"
            ),
            fallbackTodayIso = "2026-12-16"
        )
        val fixedTarget = WidgetQuickActionLogic.resolveTarget(snapshot, fixedReq) as ResolvedQuickTarget.FixedTarget
        assertEquals("Toán HSG tối T4", fixedTarget.fixed.title)
        assertEquals(3, fixedTarget.dowMon1)

        // 4. QUICK_ADD
        val quickAddReq = WidgetQuickActionLogic.parseRequest(
            mapOf(
                WidgetUpdater.EXTRA_QUICK_MODE to WidgetUpdater.MODE_QUICK_ADD,
                WidgetUpdater.EXTRA_ISO_DATE to "2026-12-16"
            ),
            fallbackTodayIso = "2026-12-16"
        )
        assertEquals(QuickActionMode.QUICK_ADD, quickAddReq.mode)
        val quickAddTarget = WidgetQuickActionLogic.resolveTarget(snapshot, quickAddReq, nowMinutesOfDay = 850) as ResolvedQuickTarget.QuickAddTarget
        assertEquals(855, quickAddTarget.defaultStartMin) // 14:15
        assertEquals(915, quickAddTarget.defaultEndMin)   // 15:15

        // 5. DAY_OVERVIEW (compacts s1+s2 into Toán x2 + s3 Hóa + Task + Fixed = 4 items)
        val dayReq = WidgetQuickActionLogic.parseRequest(
            mapOf(
                WidgetUpdater.EXTRA_QUICK_MODE to WidgetUpdater.MODE_DAY_OVERVIEW,
                WidgetUpdater.EXTRA_ISO_DATE to "2026-12-16"
            ),
            fallbackTodayIso = "2026-12-16"
        )
        val dayTarget = WidgetQuickActionLogic.resolveTarget(snapshot, dayReq) as ResolvedQuickTarget.DayOverviewTarget
        assertEquals("T4", dayTarget.dayShort)
        assertEquals(4, dayTarget.items.size)
        assertEquals("Toán ×2", dayTarget.items[0].title)
    }

    @Test
    fun taskMutations_validateAndUpdateLocalCacheAndQueuePreservingWebFields() {
        val store = FakeQuickActionStore(sampleCalendarJson())
        var tick = 5000L
        val logic = WidgetQuickActionLogic(store, clockMillis = { tick++ }, idSuffixProvider = { "abc123" })

        // Invalid endMin <= startMin rejected
        val invalid = logic.upsertTask(
            TaskInput(
                title = "Lịch lỗi",
                date = "2026-12-16",
                startMin = 600,
                endMin = 540
            )
        )
        assertTrue(invalid is QuickMutationResult.Error)
        assertEquals(0, store.queue.size)

        // Add new task with +90p preset
        val endAfterPreset = WidgetQuickActionLogic.applyDurationPreset(1200, 90)
        assertEquals(1290, endAfterPreset)
        val addRes = logic.upsertTask(
            TaskInput(
                title = "Ôn Vật lí hạt nhân",
                date = "2026-12-16",
                startMin = 1200,
                endMin = endAfterPreset,
                subject = "ly",
                notes = "Đọc lại công thức",
                reminder = ReminderConfig(enabled = true, leadMinutes = 15)
            )
        )
        assertTrue(addRes is QuickMutationResult.Success)
        assertEquals(1, store.queue.size)
        assertTrue(store.queue.last() is CalendarMutation.UpsertTask)
        assertEquals(2, store.loadSnapshot().tasks.size)

        // Edit existing Web task t_1 -> preserves attachments & lessonLinks in calendarJson
        val editRes = logic.upsertTask(
            TaskInput(
                taskId = "t_1",
                title = "Giải đề Sở 04 (đã sửa)",
                date = "2026-12-16",
                startMin = 885,
                endMin = 1005,
                subject = "hsg",
                status = "in_progress",
                notes = "Đã làm 4/6 câu",
                reminder = ReminderConfig(enabled = false)
            )
        )
        assertTrue(editRes is QuickMutationResult.Success)
        val rawTask = store.calendarJson.getJSONArray("tasks").getJSONObject(0)
        assertEquals("Giải đề Sở 04 (đã sửa)", rawTask.getString("title"))
        assertEquals(1, rawTask.getJSONArray("attachments").length())
        assertEquals(1, rawTask.getJSONArray("lessonLinks").length())
        assertFalse(rawTask.getJSONObject("reminder").getBoolean("enabled"))

        // Toggle task done
        val toggleRes = logic.toggleTaskDone("t_1")
        assertTrue(toggleRes is QuickMutationResult.Success)
        val t1AfterToggle = store.loadSnapshot().tasks.first { it.id == "t_1" }
        assertEquals("done", t1AfterToggle.status)

        // Delete task
        val delRes = logic.deleteTask("t_1")
        assertTrue(delRes is QuickMutationResult.Success)
        assertFalse(store.loadSnapshot().tasks.any { it.id == "t_1" })
        assertEquals(4, store.queue.size)
    }

    @Test
    fun schoolDayTaskMutations_addToggleDeleteOnSlotKeyAndUpdateSnapshot() {
        val store = FakeQuickActionStore(sampleCalendarJson())
        var tick = 7000L
        val logic = WidgetQuickActionLogic(store, clockMillis = { tick++ }, idSuffixProvider = { "sdt99" })

        // Blank text rejected
        val badAdd = logic.addSchoolDayTask("2026-12-16", "s1", "BTVN", "   ")
        assertTrue(badAdd is QuickMutationResult.Error)

        // Add BTVN to s1
        val addRes = logic.addSchoolDayTask("2026-12-16", "s1", "Mang đồ", "Mang compa thước kẻ")
        assertTrue(addRes is QuickMutationResult.Success)
        val addMut = store.queue.last() as CalendarMutation.AddSchoolDayTask
        assertEquals("2026-12-16_s1", addMut.slotKey)
        assertEquals("Mang đồ", addMut.tag)

        // Check snapshot has 3 items total on 2026-12-16 (2 on s1, 1 on s2)
        val dayTasks = store.loadSnapshot().schoolDayTasks["2026-12-16"].orEmpty()
        assertEquals(3, dayTasks.size)
        assertTrue(dayTasks.any { it.period == "s1" && it.title == "Mang compa thước kẻ" && it.tag == "Mang đồ" && !it.done })

        // Toggle st_1 on 2026-12-16_s1
        val toggleRes = logic.toggleSchoolDayTask("2026-12-16_s1", "st_1")
        assertTrue(toggleRes is QuickMutationResult.Success)
        val st1 = store.loadSnapshot().schoolDayTasks["2026-12-16"].orEmpty().first { it.id == "st_1" }
        assertTrue(st1.done)

        // Delete st_2 on 2026-12-16_s2
        val delRes = logic.deleteSchoolDayTask("2026-12-16_s2", "st_2")
        assertTrue(delRes is QuickMutationResult.Success)
        assertFalse(store.loadSnapshot().schoolDayTasks["2026-12-16"].orEmpty().any { it.id == "st_2" })
        assertFalse(store.calendarJson.getJSONObject("schoolDayTasks").has("2026-12-16_s2"))
    }

    @Test
    fun fixedTkbMutations_upsertAndDeleteWorkCleanly() {
        val store = FakeQuickActionStore(sampleCalendarJson())
        var tick = 9000L
        val logic = WidgetQuickActionLogic(store, clockMillis = { tick++ }, idSuffixProvider = { "fix01" })

        val editRes = logic.upsertFixedTkb(
            FixedTkbInput(
                fixedId = "f_hsg",
                dayOfWeek = 3,
                startMin = 1170,
                endMin = 1290,
                title = "Toán HSG chuyên sâu",
                subject = "hsg",
                reminder = ReminderConfig(enabled = true, leadMinutes = 30)
            )
        )
        assertTrue(editRes is QuickMutationResult.Success)
        val updated = store.loadSnapshot().fixedTkb.first { it.id == "f_hsg" }
        assertEquals("Toán HSG chuyên sâu", updated.title)
        assertEquals(1170, updated.startMin)
        assertEquals(30, updated.reminder?.leadMinutes)

        val delRes = logic.deleteFixedTkb("f_hsg")
        assertTrue(delRes is QuickMutationResult.Success)
        assertTrue(store.loadSnapshot().fixedTkb.isEmpty())
    }
}
