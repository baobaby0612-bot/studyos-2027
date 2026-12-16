package com.studyos2027.app

import com.studyos2027.app.data.CalendarMutationApplier
import com.studyos2027.app.data.CalendarSnapshotBuilder
import com.studyos2027.app.data.CountdownsInfo
import com.studyos2027.app.data.FixedTkbItem
import com.studyos2027.app.data.GoalItem
import com.studyos2027.app.data.ScheduleFilter
import com.studyos2027.app.data.ScheduleSource
import com.studyos2027.app.data.SchoolDayTaskItem
import com.studyos2027.app.data.SchoolScheduleCell
import com.studyos2027.app.data.TaskItem
import com.studyos2027.app.data.WidgetSnapshot
import com.studyos2027.app.ui.CalendarViewMode
import com.studyos2027.app.ui.NativeCalendarUiLogic
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class NativeCalendarUiLogicTest {

    private fun buildSampleSnapshot(): WidgetSnapshot {
        return WidgetSnapshot(
            todayISO = "2026-12-16",
            countdowns = CountdownsInfo(hsgDate = "2027-01-26", thptDate = "2027-06-11"),
            schoolPeriods = CalendarSnapshotBuilder.DEFAULT_SCHOOL_PERIODS,
            schoolSchedule = mapOf(
                "3_s1" to SchoolScheduleCell(name = "Toán", kind = "main"),
                "3_s2" to SchoolScheduleCell(name = "Toán", kind = "main"),
                "3_s3" to SchoolScheduleCell(name = "Vật lí", kind = "main")
            ),
            schoolDayTasks = mapOf(
                "2026-12-16" to listOf(
                    SchoolDayTaskItem(title = "Làm 5 bài cực trị", done = false, period = "s1", id = "st1", tag = "BTVN")
                )
            ),
            fixedTkb = listOf(
                FixedTkbItem(id = "tkb1", dayOfWeek = 3, startMin = 17 * 60 + 30, endMin = 19 * 60, title = "Lớp Toán TENS", subject = "toan"),
                FixedTkbItem(id = "tkb2", dayOfWeek = 5, startMin = 18 * 60, endMin = 20 * 60, title = "Học thêm Lý", subject = "ly")
            ),
            tasks = listOf(
                TaskItem(id = "t1", title = "Giải đề HSG số 04", date = "2026-12-16", startMin = 19 * 60 + 30, endMin = 21 * 60 + 30, subject = "hsg", status = "todo"),
                TaskItem(id = "t2", title = "Ôn Hóa este", date = "2026-12-18", startMin = 20 * 60, endMin = 21 * 60, subject = "hoa", status = "done")
            ),
            goalsByDate = mapOf(
                "2026-12-16" to listOf(
                    GoalItem(id = "g1", text = "Xong đề HSG số 04", done = false),
                    GoalItem(id = "g2", text = "", done = false),
                    GoalItem(id = "g3", text = "", done = false)
                )
            )
        )
    }

    @Test
    fun `buildColumnsForMode DAY returns 1 column with exact anchor date`() {
        val snap = buildSampleSnapshot()
        val grid = NativeCalendarUiLogic.buildColumnsForMode(
            snapshot = snap,
            anchorIso = "2026-12-16",
            actualTodayIso = "2026-12-16",
            mode = CalendarViewMode.DAY
        )
        assertEquals(1, grid.columns.size)
        assertEquals("2026-12-16", grid.columns[0].isoDate)
        assertTrue(grid.columns[0].isToday)
        assertTrue(grid.isViewingCurrentPeriod)
        assertEquals("Tháng 12 · 2026", grid.monthTitle)
    }

    @Test
    fun `buildColumnsForMode THREE_DAYS returns 3 consecutive days starting from anchor`() {
        val snap = buildSampleSnapshot()
        val grid = NativeCalendarUiLogic.buildColumnsForMode(
            snapshot = snap,
            anchorIso = "2026-12-16",
            actualTodayIso = "2026-12-16",
            mode = CalendarViewMode.THREE_DAYS
        )
        assertEquals(3, grid.columns.size)
        assertEquals(listOf("2026-12-16", "2026-12-17", "2026-12-18"), grid.columns.map { it.isoDate })
        assertEquals("16/12 – 18/12", grid.rangeTitle)
        assertTrue(grid.columns[0].isToday)
        assertFalse(grid.columns[1].isToday)
    }

    @Test
    fun `buildColumnsForMode WEEK returns 7 columns Monday to Sunday`() {
        val snap = buildSampleSnapshot()
        val grid = NativeCalendarUiLogic.buildColumnsForMode(
            snapshot = snap,
            anchorIso = "2026-12-16", // Wednesday
            actualTodayIso = "2026-12-16",
            mode = CalendarViewMode.WEEK
        )
        assertEquals(7, grid.columns.size)
        assertEquals("2026-12-14", grid.columns.first().isoDate)
        assertEquals("2026-12-20", grid.columns.last().isoDate)
        assertEquals(listOf("T2", "T3", "T4", "T5", "T6", "T7", "CN"), grid.columns.map { it.dowShort })
        assertEquals("14/12 – 20/12", grid.rangeTitle)
        assertTrue(grid.columns[2].isToday)
    }

    @Test
    fun `shiftAnchorDate shifts correctly for DAY, THREE_DAYS and WEEK`() {
        assertEquals("2026-12-17", NativeCalendarUiLogic.shiftAnchorDate("2026-12-16", CalendarViewMode.DAY, 1))
        assertEquals("2026-12-15", NativeCalendarUiLogic.shiftAnchorDate("2026-12-16", CalendarViewMode.DAY, -1))
        assertEquals("2026-12-19", NativeCalendarUiLogic.shiftAnchorDate("2026-12-16", CalendarViewMode.THREE_DAYS, 1))
        assertEquals("2026-12-13", NativeCalendarUiLogic.shiftAnchorDate("2026-12-16", CalendarViewMode.THREE_DAYS, -1))
        assertEquals("2026-12-23", NativeCalendarUiLogic.shiftAnchorDate("2026-12-16", CalendarViewMode.WEEK, 1))
        assertEquals("2026-12-09", NativeCalendarUiLogic.shiftAnchorDate("2026-12-16", CalendarViewMode.WEEK, -1))
    }

    @Test
    fun `buildTodaySchedule filters 3 sources and compacts consecutive school periods`() {
        val snap = buildSampleSnapshot()
        val compacted = NativeCalendarUiLogic.buildTodaySchedule(
            snapshot = snap,
            todayIso = "2026-12-16",
            filter = ScheduleFilter(showSchoolTkb = true, showFixedTkb = true, showTasks = true),
            compactSchoolPeriods = true,
            nowMinutesOfDay = 19 * 60 + 45
        )
        // School: Toán x2 + Vật lí (2), Fixed: 1, Task: 1 -> 4 items
        assertEquals(4, compacted.size)
        assertEquals("Toán ×2", compacted[0].title)
        assertTrue(compacted.first { it.source == ScheduleSource.TASK }.isOngoing)

        val onlyTasks = NativeCalendarUiLogic.buildTodaySchedule(
            snapshot = snap,
            todayIso = "2026-12-16",
            filter = ScheduleFilter(showSchoolTkb = false, showFixedTkb = false, showTasks = true),
            compactSchoolPeriods = true
        )
        assertEquals(1, onlyTasks.size)
        assertEquals(ScheduleSource.TASK, onlyTasks[0].source)
    }

    @Test
    fun `daily goals enforce 3 to 8 slots and update or delete cleanly`() {
        val sevenGoals = (1..7).map { GoalItem(id = "g$it", text = "Mục tiêu $it", done = false) }
        assertTrue(NativeCalendarUiLogic.canAddGoal(sevenGoals))

        val res8 = NativeCalendarUiLogic.createAddOrUpdateGoalMutation(
            isoDate = "2026-12-16",
            existingGoalId = null,
            text = "Mục tiêu 8",
            currentGoals = sevenGoals,
            nowMs = 1000L,
            idSuffix = "abc"
        )
        assertTrue(res8.isSuccess)

        val eightGoals = sevenGoals + GoalItem(id = "g8", text = "Mục tiêu 8", done = false)
        assertFalse(NativeCalendarUiLogic.canAddGoal(eightGoals))

        val res9 = NativeCalendarUiLogic.createAddOrUpdateGoalMutation(
            isoDate = "2026-12-16",
            existingGoalId = null,
            text = "Mục tiêu 9",
            currentGoals = eightGoals
        )
        assertTrue(res9.isFailure)

        // Updating an existing goal works even when 8 goals exist
        val editRes = NativeCalendarUiLogic.createAddOrUpdateGoalMutation(
            isoDate = "2026-12-16",
            existingGoalId = "g2",
            text = "Mục tiêu 2 đã sửa",
            currentGoals = eightGoals,
            nowMs = 2000L,
            idSuffix = "xyz"
        )
        assertTrue(editRes.isSuccess)
        assertEquals("g2", editRes.getOrThrow().goalId)

        // Verify CalendarMutationApplier persists add -> edit -> delete cleanly
        val doc = JSONObject()
        CalendarMutationApplier.applySingle(doc, res8.getOrThrow())
        CalendarMutationApplier.applySingle(doc, editRes.getOrThrow())
        val delMut = NativeCalendarUiLogic.createDeleteGoalMutation("2026-12-16", "g2", 1)
        CalendarMutationApplier.applySingle(doc, delMut)
        val storedArr = doc.getJSONObject("goals").getJSONArray("2026-12-16")
        assertTrue(storedArr.length() >= 3)
    }

    @Test
    fun `fixedTkbForDow filters and sorts by day and time`() {
        val snap = buildSampleSnapshot()
        val all = NativeCalendarUiLogic.fixedTkbForDow(snap, null)
        assertEquals(2, all.size)
        assertEquals(listOf("tkb1", "tkb2"), all.map { it.id })

        val fridayOnly = NativeCalendarUiLogic.fixedTkbForDow(snap, 5)
        assertEquals(1, fridayOnly.size)
        assertEquals("Học thêm Lý", fridayOnly[0].title)
    }

    @Test
    fun `buildCountdowns computes remaining days accurately`() {
        val cd = NativeCalendarUiLogic.buildCountdowns(
            CountdownsInfo(hsgDate = "2027-01-26", thptDate = "2027-06-11"),
            todayIso = "2026-12-16"
        )
        assertEquals(41L, cd.hsgDaysLeft)
        assertEquals("41 ngày", cd.hsgBadge)
        assertEquals(177L, cd.thptDaysLeft)
        assertEquals("177 ngày", cd.thptBadge)
    }
}
