package com.studyos2027.app

import com.studyos2027.app.data.FixedTkbItem
import com.studyos2027.app.data.ScheduleFilter
import com.studyos2027.app.data.ScheduleSource
import com.studyos2027.app.data.SchoolPeriod
import com.studyos2027.app.data.SchoolScheduleCell
import com.studyos2027.app.data.TaskItem
import com.studyos2027.app.data.WidgetSnapshot
import com.studyos2027.app.widget.WeekGridLayoutBuilder
import com.studyos2027.app.widget.WeekListCellState
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class WeekGridLayoutBuilderTest {

    private fun standardPeriods(): List<SchoolPeriod> = listOf(
        SchoolPeriod("cc", "Chào cờ", 405, 425, "Sáng"),
        SchoolPeriod("s1", "Sáng Tiết 1", 425, 470, "Sáng"),
        SchoolPeriod("s2", "Sáng Tiết 2", 490, 535, "Sáng"),
        SchoolPeriod("s3", "Sáng Tiết 3", 540, 585, "Sáng"),
        SchoolPeriod("c1", "Chiều Tiết 1", 815, 860, "Chiều"),
        SchoolPeriod("c2", "Chiều Tiết 2", 865, 910, "Chiều")
    )

    private fun sampleSnapshot(): WidgetSnapshot {
        return WidgetSnapshot(
            todayISO = "2026-12-16", // Wednesday
            schoolPeriods = standardPeriods(),
            schoolSchedule = mapOf(
                "1_s1" to SchoolScheduleCell("Toán"),
                "1_s2" to SchoolScheduleCell("Toán"),
                "3_s1" to SchoolScheduleCell("Vật lí"),
                "3_c1" to SchoolScheduleCell("Hóa học")
            ),
            fixedTkb = listOf(
                FixedTkbItem("f1", dayOfWeek = 3, startMin = 1140, endMin = 1230, title = "Luyện đề HSG", subject = "hsg")
            ),
            tasks = listOf(
                TaskItem("t1", "Làm đề 01", "2026-12-14", 840, 900, subject = "toan", status = "todo"),
                TaskItem("t2", "Làm đề 02", "2026-12-14", 920, 980, subject = "toan", status = "done"),
                TaskItem("t3", "Ôn Lý", "2026-12-14", 1140, 1200, subject = "ly", status = "todo"),
                TaskItem("t4", "Đề 03", "2026-12-14", 1220, 1280, subject = "hoa", status = "todo"),
                TaskItem("t5", "Đọc SGK", "2026-12-14", 1300, 1340, subject = "other", status = "todo"),
                // Week +1 (2026-12-21..2026-12-27)
                TaskItem("t_next", "Thi thử cuối kỳ", "2026-12-22", 480, 600, subject = "hsg", status = "todo"),
                // Week -1 (2026-12-07..2026-12-13)
                TaskItem("t_prev", "Tổng kết tuần trước", "2026-12-08", 1140, 1200, subject = "toan", status = "todo")
            )
        )
    }

    @Test
    fun weekFlipping_handlesMonthAndYearBoundariesWithTodayHighlight() {
        val snap = sampleSnapshot()

        // Current week: 2026-12-14 (Mon) -> 2026-12-20 (Sun)
        val cur = WeekGridLayoutBuilder.build(snap, actualTodayIso = "2026-12-16", weekOffset = 0)
        assertEquals("Tháng 12", cur.header.monthTitle)
        assertEquals("14/12–20/12", cur.header.rangeLabel)
        assertTrue(cur.header.isCurrentWeek)
        assertEquals(7, cur.header.days.size)
        assertEquals(1, cur.header.days.count { it.isToday })
        assertTrue(cur.header.days[2].isToday)
        assertEquals("T4", cur.header.days[2].dowLabel)
        assertEquals(16, cur.header.days[2].dayNumber)

        // Previous week: 2026-12-07 -> 2026-12-13 (no today highlight)
        val prev = WeekGridLayoutBuilder.build(snap, actualTodayIso = "2026-12-16", weekOffset = -1)
        assertEquals("Tháng 12", prev.header.monthTitle)
        assertEquals("07/12–13/12", prev.header.rangeLabel)
        assertFalse(prev.header.isCurrentWeek)
        assertEquals(0, prev.header.days.count { it.isToday })
        assertTrue(prev.dayItems[1].any { it.title == "Tổng kết tuần trước" })

        // Cross month to November: weekOffset = -3 (2026-11-23 -> 2026-11-29)
        val nov = WeekGridLayoutBuilder.build(snap, actualTodayIso = "2026-12-16", weekOffset = -3)
        assertEquals("Tháng 11", nov.header.monthTitle)
        assertEquals("23/11–29/11", nov.header.rangeLabel)

        // Cross year boundary: weekOffset = +2 (2026-12-28 -> 2027-01-03) and +3 (2027-01-04 -> 2027-01-10)
        val crossYear = WeekGridLayoutBuilder.build(snap, actualTodayIso = "2026-12-16", weekOffset = 2)
        assertEquals("28/12–03/01", crossYear.header.rangeLabel)
        assertFalse(crossYear.header.isCurrentWeek)

        val jan2027 = WeekGridLayoutBuilder.build(snap, actualTodayIso = "2026-12-16", weekOffset = 3)
        assertEquals("Tháng 1 · 2027", jan2027.header.monthTitle)
        assertEquals("04/01–10/01", jan2027.header.rangeLabel)
        assertEquals(0, jan2027.header.days.count { it.isToday })
    }

    @Test
    fun listColumns_stacksPillsAndMarksOverflowWhenExceedingMaxRows() {
        val snap = sampleSnapshot()
        // On Monday 2026-12-14 with compactSchoolPeriods=true:
        // Toán ×2 (1), Làm đề 01 (2), Làm đề 02 (3), Ôn Lý (4), Đề 03 (5), Đọc SGK (6) => 6 items
        val model = WeekGridLayoutBuilder.build(
            snapshot = snap,
            actualTodayIso = "2026-12-16",
            weekOffset = 0,
            compactSchoolPeriods = true,
            maxRowsPerCol = 4
        )

        assertEquals(4, model.listRows.size)
        val r0Mon = model.listRows[0].cells[0] as WeekListCellState.Pill
        assertEquals("Toán ×2", r0Mon.item.title)
        assertEquals(listOf("s1", "s2"), r0Mon.item.groupedPeriodIds)
        assertEquals(ScheduleSource.SCHOOL, r0Mon.item.source)

        val r1Mon = model.listRows[1].cells[0] as WeekListCellState.Pill
        assertEquals("Làm đề 01", r1Mon.item.title)
        assertFalse(r1Mon.item.isDone)

        val r2Mon = model.listRows[2].cells[0] as WeekListCellState.Pill
        assertEquals("Làm đề 02", r2Mon.item.title)
        assertTrue(r2Mon.item.isDone)

        val r3Mon = model.listRows[3].cells[0] as WeekListCellState.Overflow
        assertEquals(3, r3Mon.count)
        assertEquals("2026-12-14", r3Mon.isoDate)

        for (r in 0..3) {
            assertTrue(model.listRows[r].cells[1] is WeekListCellState.Empty)
        }
    }

    @Test
    fun sessionGrid_andCompactToggle_partitionMorningAfternoonEveningCorrectly() {
        val snap = sampleSnapshot()

        val compacted = WeekGridLayoutBuilder.build(
            snapshot = snap,
            actualTodayIso = "2026-12-16",
            weekOffset = 0,
            compactSchoolPeriods = true
        )
        assertEquals(1, compacted.sessionMatrix.morning[0].size)
        assertEquals("Toán ×2", compacted.sessionMatrix.morning[0][0].title)
        assertEquals(2, compacted.sessionMatrix.afternoon[0].size)
        assertEquals(3, compacted.sessionMatrix.evening[0].size)

        assertEquals(1, compacted.sessionMatrix.morning[2].size)
        assertEquals("Vật lí", compacted.sessionMatrix.morning[2][0].title)
        assertEquals(1, compacted.sessionMatrix.afternoon[2].size)
        assertEquals("Hóa học", compacted.sessionMatrix.afternoon[2][0].title)
        assertEquals(1, compacted.sessionMatrix.evening[2].size)
        assertEquals("Luyện đề HSG", compacted.sessionMatrix.evening[2][0].title)

        val uncompacted = WeekGridLayoutBuilder.build(
            snapshot = snap,
            actualTodayIso = "2026-12-16",
            weekOffset = 0,
            compactSchoolPeriods = false
        )
        assertEquals(2, uncompacted.sessionMatrix.morning[0].size)
        assertEquals("Toán", uncompacted.sessionMatrix.morning[0][0].title)
        assertEquals("Toán", uncompacted.sessionMatrix.morning[0][1].title)

        val noSchool = WeekGridLayoutBuilder.build(
            snapshot = snap,
            actualTodayIso = "2026-12-16",
            weekOffset = 0,
            filter = ScheduleFilter(showSchoolTkb = false, showFixedTkb = true, showTasks = true)
        )
        assertEquals(0, noSchool.sessionMatrix.morning[0].size)
        assertEquals(0, noSchool.sessionMatrix.morning[2].size)
        assertEquals(1, noSchool.sessionMatrix.evening[2].size)
    }
}
