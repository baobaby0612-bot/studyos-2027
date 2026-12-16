package com.studyos2027.app

import com.studyos2027.app.data.ScheduleFilter
import com.studyos2027.app.data.ScheduleSession
import com.studyos2027.app.data.ScheduleSource
import com.studyos2027.app.data.ScheduleTimelineBuilder
import com.studyos2027.app.data.SchoolDayTaskItem
import com.studyos2027.app.data.SchoolPeriod
import com.studyos2027.app.data.SchoolScheduleCell
import com.studyos2027.app.data.TaskItem
import com.studyos2027.app.data.WidgetSnapshot
import com.studyos2027.app.data.compactConsecutiveSchoolPeriods
import com.studyos2027.app.data.resolveSession
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class SchoolPeriodCompactorTest {

    private fun standardPeriods(): List<SchoolPeriod> = listOf(
        SchoolPeriod("cc", "Chào cờ", 405, 425, "Sáng"),
        SchoolPeriod("s1", "Sáng Tiết 1", 425, 470, "Sáng"),
        SchoolPeriod("s2", "Sáng Tiết 2", 490, 535, "Sáng"),
        SchoolPeriod("s3", "Sáng Tiết 3", 540, 585, "Sáng"),
        SchoolPeriod("s4", "Sáng Tiết 4", 595, 640, "Sáng"),
        SchoolPeriod("s5", "Sáng Tiết 5", 645, 690, "Sáng"),
        SchoolPeriod("c1", "Chiều Tiết 1", 815, 860, "Chiều"),
        SchoolPeriod("c2", "Chiều Tiết 2", 865, 910, "Chiều"),
        SchoolPeriod("c3", "Chiều Tiết 3", 925, 970, "Chiều"),
        SchoolPeriod("c4", "Chiều Tiết 4", 975, 1020, "Chiều")
    )

    @Test
    fun compactConsecutiveSchoolPeriods_mergesSameSubjectAndSessionOnly() {
        val periods = standardPeriods()
        // 2026-12-14 is Monday (dow = 1)
        val snap = WidgetSnapshot(
            todayISO = "2026-12-14",
            schoolPeriods = periods,
            schoolSchedule = mapOf(
                "1_cc" to SchoolScheduleCell("Chào cờ"),
                "1_s1" to SchoolScheduleCell("HĐTN"),
                "1_s2" to SchoolScheduleCell("HĐTN"),
                "1_s3" to SchoolScheduleCell("Toán"),
                "1_s4" to SchoolScheduleCell("Toán"),
                // s5 và c1 cùng tên "Lý" nhưng khác buổi (Sáng vs Chiều) -> KHÔNG gộp
                "1_s5" to SchoolScheduleCell("Lý"),
                "1_c1" to SchoolScheduleCell("Lý"),
                // c2 & c3 cùng là self_study -> gộp và giữ màu #78DCE8
                "1_c2" to SchoolScheduleCell("Tự học Toán", kind = "self_study"),
                "1_c3" to SchoolScheduleCell("Tự học Toán", kind = "self_study")
            ),
            schoolDayTasks = mapOf(
                "2026-12-14" to listOf(
                    SchoolDayTaskItem("Mang tập HĐTN", done = false, period = "s1", tag = "Chuẩn bị"),
                    SchoolDayTaskItem("Làm bài 1-3", done = false, period = "s4", tag = "BTVN")
                )
            ),
            tasks = listOf(
                TaskItem("t1", "Ôn Hóa buổi tối", "2026-12-14", 1140, 1230, subject = "hoa", status = "todo")
            )
        )

        val rawItems = ScheduleTimelineBuilder.buildScheduleItemsForDate(snap, "2026-12-14", ScheduleFilter())
        val compacted = compactConsecutiveSchoolPeriods(rawItems, periods)

        // Expected order: Chào cờ (1), HĐTN ×2 (2), Toán ×2 (3), Lý s5 (4), Lý c1 (5), Tự học Toán ×2 (6), Task tối (7)
        assertEquals(7, compacted.size)

        assertEquals("Chào cờ", compacted[0].title)
        assertEquals(listOf("cc"), compacted[0].groupedPeriodIds)

        assertEquals("HĐTN ×2", compacted[1].title)
        assertEquals(425, compacted[1].startMin)
        assertEquals(535, compacted[1].endMin)
        assertEquals(listOf("s1", "s2"), compacted[1].groupedPeriodIds)
        assertTrue(compacted[1].dayNote.contains("Mang tập HĐTN"))

        assertEquals("Toán ×2", compacted[2].title)
        assertEquals(540, compacted[2].startMin)
        assertEquals(640, compacted[2].endMin)
        assertEquals(listOf("s3", "s4"), compacted[2].groupedPeriodIds)
        assertTrue(compacted[2].dayNote.contains("Làm bài 1-3"))

        // s5 and c1 MUST NOT merge across Morning/Afternoon
        assertEquals("Lý", compacted[3].title)
        assertEquals(listOf("s5"), compacted[3].groupedPeriodIds)
        assertEquals("Lý", compacted[4].title)
        assertEquals(listOf("c1"), compacted[4].groupedPeriodIds)

        // self_study keeps #78DCE8
        assertEquals("Tự học Toán ×2", compacted[5].title)
        assertEquals("self_study", compacted[5].subject)
        assertEquals("#78DCE8", compacted[5].colorHex)
        assertEquals(listOf("c2", "c3"), compacted[5].groupedPeriodIds)

        // Evening task untouched
        assertEquals(ScheduleSource.TASK, compacted[6].source)
        assertEquals("Ôn Hóa buổi tối", compacted[6].title)
    }

    @Test
    fun compactConsecutiveSchoolPeriods_doesNotMergeAcrossEmptyGapOrDifferentKind() {
        val periods = standardPeriods()
        // 2026-12-16 is Wednesday (dow = 3)
        val snap = WidgetSnapshot(
            todayISO = "2026-12-16",
            schoolPeriods = periods,
            schoolSchedule = mapOf(
                "3_s1" to SchoolScheduleCell("Toán", kind = "main"),
                // s2 is empty!
                "3_s3" to SchoolScheduleCell("Toán", kind = "main"),
                // s4 same title "Toán" but kind="self_study" -> should NOT merge with main s3
                "3_s4" to SchoolScheduleCell("Toán", kind = "self_study")
            )
        )

        val rawItems = ScheduleTimelineBuilder.buildScheduleItemsForDate(snap, "2026-12-16", ScheduleFilter())
        val compacted = compactConsecutiveSchoolPeriods(rawItems, periods)

        assertEquals(3, compacted.size)
        assertEquals(listOf("s1"), compacted[0].groupedPeriodIds)
        assertEquals(listOf("s3"), compacted[1].groupedPeriodIds)
        assertEquals("#7aa2f7", compacted[1].colorHex)
        assertEquals(listOf("s4"), compacted[2].groupedPeriodIds)
        assertEquals("#78DCE8", compacted[2].colorHex)
    }

    @Test
    fun resolveSession_classifiesMorningAfternoonEveningCorrectly() {
        assertEquals(ScheduleSession.MORNING, resolveSession(425))
        assertEquals(ScheduleSession.MORNING, resolveSession(719))
        assertEquals(ScheduleSession.AFTERNOON, resolveSession(720))
        assertEquals(ScheduleSession.AFTERNOON, resolveSession(1049))
        assertEquals(ScheduleSession.EVENING, resolveSession(1050))
        assertEquals(ScheduleSession.EVENING, resolveSession(1320))
    }
}
