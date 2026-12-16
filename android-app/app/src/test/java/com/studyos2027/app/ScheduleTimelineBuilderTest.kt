package com.studyos2027.app

import com.studyos2027.app.data.FixedTkbItem
import com.studyos2027.app.data.JournalCompact
import com.studyos2027.app.data.ReminderConfig
import com.studyos2027.app.data.ReminderSettings
import com.studyos2027.app.data.ScheduleFilter
import com.studyos2027.app.data.ScheduleSource
import com.studyos2027.app.data.ScheduleTimelineBuilder
import com.studyos2027.app.data.SchoolDayTaskItem
import com.studyos2027.app.data.SchoolPeriod
import com.studyos2027.app.data.SchoolScheduleCell
import com.studyos2027.app.data.TaskItem
import com.studyos2027.app.data.WidgetSnapshot
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ScheduleTimelineBuilderTest {

    private fun sampleSnapshot(): WidgetSnapshot {
        return WidgetSnapshot(
            todayISO = "2026-12-16", // Wednesday -> dowMon1 = 3
            schoolPeriods = listOf(
                SchoolPeriod(id = "s1", label = "Sáng Tiết 1", startMin = 425, endMin = 470, session = "Sáng"),
                SchoolPeriod(id = "s2", label = "Sáng Tiết 2", startMin = 490, endMin = 535, session = "Sáng")
            ),
            schoolSchedule = mapOf(
                "3_s1" to SchoolScheduleCell(name = "Toán"),
                "3_s2" to SchoolScheduleCell(name = "Sinh học"),
                "1_s1" to SchoolScheduleCell(name = "HĐTN")
            ),
            schoolDayTasks = mapOf(
                "2026-12-16" to listOf(SchoolDayTaskItem(title = "Kiểm tra 15p", period = "s1"))
            ),
            fixedTkb = listOf(
                FixedTkbItem(
                    id = "f1",
                    dayOfWeek = 3,
                    startMin = 1140,
                    endMin = 1260,
                    title = "Luyện đề HSG",
                    subject = "hsg",
                    reminder = ReminderConfig(enabled = true, leadMinutes = 10)
                )
            ),
            tasks = listOf(
                TaskItem(
                    id = "t1",
                    title = "Ôn tập Chương 2",
                    date = "2026-12-16",
                    startMin = 900,
                    endMin = 990,
                    subject = "ly",
                    status = "todo"
                ),
                TaskItem(
                    id = "t_thu",
                    title = "Giải đề Hóa",
                    date = "2026-12-17",
                    startMin = 960,
                    endMin = 1020,
                    subject = "hoa",
                    status = "todo"
                )
            ),
            journal = JournalCompact(
                reminderEnabled = true,
                reminderTime = "22:00",
                skipIfWritten = true,
                streak = 4,
                writtenDates = setOf("2026-12-16")
            ),
            reminders = ReminderSettings(
                enabled = true,
                defaultLeadMinutes = 15,
                schoolDefaultEnabled = false,
                notifyTasks = true,
                notifyFixedTkb = true
            )
        )
    }

    @Test
    fun buildScheduleItemsForDate_mergesAndSortsAllSources() {
        val snap = sampleSnapshot()
        // nowMinutesOfDay = 440 (07:20 -> inside s1 07:05-07:50)
        val items = ScheduleTimelineBuilder.buildScheduleItemsForDate(
            snapshot = snap,
            isoDate = "2026-12-16",
            filter = ScheduleFilter(showSchoolTkb = true, showFixedTkb = true, showTasks = true),
            nowMinutesOfDay = 440
        )

        assertEquals(4, items.size)
        assertEquals(425, items[0].startMin)
        assertEquals(ScheduleSource.SCHOOL, items[0].source)
        assertEquals("Kiểm tra 15p", items[0].dayNote)
        assertTrue(items[0].isOngoing)
        assertFalse(items[0].reminderEnabled) // schoolDefaultEnabled = false

        assertEquals(490, items[1].startMin)
        assertTrue(items[1].isUpcoming)

        assertEquals(900, items[2].startMin)
        assertEquals(ScheduleSource.TASK, items[2].source)
        assertTrue(items[2].reminderEnabled)
        assertEquals(15, items[2].leadMinutes)

        assertEquals(1140, items[3].startMin)
        assertEquals(ScheduleSource.FIXED, items[3].source)
        assertTrue(items[3].reminderEnabled)
        assertEquals(10, items[3].leadMinutes)

        // Filter out school TKB
        val noSchool = ScheduleTimelineBuilder.buildScheduleItemsForDate(
            snapshot = snap,
            isoDate = "2026-12-16",
            filter = ScheduleFilter(showSchoolTkb = false, showFixedTkb = true, showTasks = true)
        )
        assertEquals(2, noSchool.size)
        assertEquals("Ôn tập Chương 2", noSchool[0].title)
        assertEquals("Luyện đề HSG", noSchool[1].title)
    }

    @Test
    fun buildWeekScheduleItems_buildsMondayToSundayWithTodayFlag() {
        val snap = sampleSnapshot()
        val week = ScheduleTimelineBuilder.buildWeekScheduleItems(
            snapshot = snap,
            anchorIso = "2026-12-16",
            actualTodayIso = "2026-12-16"
        )

        assertEquals(7, week.size)
        assertEquals("2026-12-14", week[0].isoDate)
        assertEquals("T2", week[0].dayShort)
        assertEquals(1, week[0].items.size)

        assertEquals("2026-12-16", week[2].isoDate)
        assertEquals("T4", week[2].dayShort)
        assertTrue(week[2].isToday)
        assertEquals(4, week[2].items.size)

        assertEquals("2026-12-20", week[6].isoDate)
        assertEquals("CN", week[6].dayShort)
    }

    @Test
    fun buildJournalReminderPlan_skipsWrittenDatesWhenConfigured() {
        val snap = sampleSnapshot()
        val plan = ScheduleTimelineBuilder.buildJournalReminderPlan(
            snapshot = snap,
            candidateDates = listOf("2026-12-16", "2026-12-17")
        )

        assertEquals(1, plan.size)
        assertEquals("2026-12-17", plan[0].isoDate)
        assertEquals(22, plan[0].hour)
        assertEquals(0, plan[0].minute)

        val noSkipSnap = snap.copy(journal = snap.journal.copy(skipIfWritten = false))
        val planNoSkip = ScheduleTimelineBuilder.buildJournalReminderPlan(
            snapshot = noSkipSnap,
            candidateDates = listOf("2026-12-16", "2026-12-17")
        )
        assertEquals(2, planNoSkip.size)
    }
}
