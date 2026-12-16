package com.studyos2027.app.ui

import com.studyos2027.app.data.CalendarMutation
import com.studyos2027.app.data.CalendarSnapshotBuilder
import com.studyos2027.app.data.CountdownsInfo
import com.studyos2027.app.data.FixedTkbItem
import com.studyos2027.app.data.GoalItem
import com.studyos2027.app.data.ScheduleFilter
import com.studyos2027.app.data.ScheduleSession
import com.studyos2027.app.data.ScheduleTimelineBuilder
import com.studyos2027.app.data.ScheduleTimelineItem
import com.studyos2027.app.data.SchoolPeriod
import com.studyos2027.app.data.WidgetSnapshot
import com.studyos2027.app.data.resolveSession
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.temporal.ChronoUnit
import java.time.temporal.TemporalAdjusters
import java.util.UUID

enum class CalendarViewMode {
    DAY,
    THREE_DAYS,
    WEEK
}

data class CalendarColumnModel(
    val isoDate: String,
    val dowMon1: Int,
    val dowShort: String,
    val dateShort: String,
    val dayNumber: Int,
    val isToday: Boolean,
    val items: List<ScheduleTimelineItem>
)

data class NativeCalendarGridModel(
    val viewMode: CalendarViewMode,
    val anchorIso: String,
    val rangeTitle: String,
    val monthTitle: String,
    val isViewingCurrentPeriod: Boolean,
    val columns: List<CalendarColumnModel>
)

data class CountdownSummary(
    val hsgDaysLeft: Long,
    val hsgBadge: String,
    val hsgDateLabel: String,
    val thptDaysLeft: Long,
    val thptBadge: String,
    val thptDateLabel: String
)

data class SchoolPeriodSlotInfo(
    val period: SchoolPeriod,
    val subjectName: String,
    val kind: String,
    val slotKey: String,
    val taskCount: Int,
    val doneCount: Int
)

object NativeCalendarUiLogic {

    const val MAX_DAILY_GOALS = 8

    fun parseDateOrToday(raw: String?, today: LocalDate = LocalDate.now()): LocalDate {
        val clean = raw?.trim().orEmpty()
        if (clean.isEmpty()) return today
        return try {
            LocalDate.parse(clean)
        } catch (_: Exception) {
            today
        }
    }

    fun shiftAnchorDate(anchorIso: String, mode: CalendarViewMode, delta: Int): String {
        val anchor = parseDateOrToday(anchorIso)
        val shifted = when (mode) {
            CalendarViewMode.DAY -> anchor.plusDays(delta.toLong())
            CalendarViewMode.THREE_DAYS -> anchor.plusDays((delta * 3).toLong())
            CalendarViewMode.WEEK -> anchor.plusWeeks(delta.toLong())
        }
        return shifted.toString()
    }

    fun buildColumnsForMode(
        snapshot: WidgetSnapshot,
        anchorIso: String,
        actualTodayIso: String = LocalDate.now().toString(),
        mode: CalendarViewMode,
        filter: ScheduleFilter = ScheduleFilter(),
        compactSchoolPeriods: Boolean = true,
        nowMinutesOfDay: Int = -1
    ): NativeCalendarGridModel {
        val today = parseDateOrToday(actualTodayIso)
        val resolvedTodayIso = today.toString()
        val anchor = parseDateOrToday(anchorIso, today)

        val dates: List<LocalDate> = when (mode) {
            CalendarViewMode.DAY -> listOf(anchor)
            CalendarViewMode.THREE_DAYS -> listOf(anchor, anchor.plusDays(1), anchor.plusDays(2))
            CalendarViewMode.WEEK -> {
                val monday = anchor.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY))
                (0..6).map { monday.plusDays(it.toLong()) }
            }
        }

        val columns = dates.map { d ->
            val iso = d.toString()
            val dow = d.dayOfWeek.value
            val isToday = (iso == resolvedTodayIso)
            val raw = ScheduleTimelineBuilder.buildScheduleItemsForDate(
                snapshot = snapshot,
                isoDate = iso,
                filter = filter,
                nowMinutesOfDay = if (isToday) nowMinutesOfDay else -1
            )
            val items = if (compactSchoolPeriods) {
                ScheduleTimelineBuilder.compactConsecutiveSchoolPeriods(raw, snapshot.schoolPeriods)
            } else {
                raw
            }
            CalendarColumnModel(
                isoDate = iso,
                dowMon1 = dow,
                dowShort = ScheduleTimelineBuilder.dayShortLabel(dow),
                dateShort = "%02d/%02d".format(d.dayOfMonth, d.monthValue),
                dayNumber = d.dayOfMonth,
                isToday = isToday,
                items = items
            )
        }

        val first = dates.first()
        val last = dates.last()
        val rangeTitle = when (mode) {
            CalendarViewMode.DAY -> WidgetQuickActionLogic.formatFullDateLabel(first.toString())
            CalendarViewMode.THREE_DAYS, CalendarViewMode.WEEK -> {
                "%02d/%02d – %02d/%02d".format(
                    first.dayOfMonth,
                    first.monthValue,
                    last.dayOfMonth,
                    last.monthValue
                )
            }
        }

        val isCurrent = columns.any { it.isToday }
        val focusDate = if (isCurrent) today else dates[dates.size / 2]
        val monthTitle = "Tháng ${focusDate.monthValue} · ${focusDate.year}"

        return NativeCalendarGridModel(
            viewMode = mode,
            anchorIso = anchor.toString(),
            rangeTitle = rangeTitle,
            monthTitle = monthTitle,
            isViewingCurrentPeriod = isCurrent,
            columns = columns
        )
    }

    fun buildTodaySchedule(
        snapshot: WidgetSnapshot,
        todayIso: String = LocalDate.now().toString(),
        filter: ScheduleFilter = ScheduleFilter(),
        compactSchoolPeriods: Boolean = true,
        nowMinutesOfDay: Int = -1
    ): List<ScheduleTimelineItem> {
        val raw = ScheduleTimelineBuilder.buildScheduleItemsForDate(
            snapshot = snapshot,
            isoDate = todayIso,
            filter = filter,
            nowMinutesOfDay = nowMinutesOfDay
        )
        return if (compactSchoolPeriods) {
            ScheduleTimelineBuilder.compactConsecutiveSchoolPeriods(raw, snapshot.schoolPeriods)
        } else {
            raw
        }
    }

    fun buildCountdowns(
        countdowns: CountdownsInfo,
        todayIso: String = LocalDate.now().toString()
    ): CountdownSummary {
        val today = parseDateOrToday(todayIso)
        val hsgDate = parseDateOrToday(countdowns.hsgDate, LocalDate.of(2027, 1, 26))
        val thptDate = parseDateOrToday(countdowns.thptDate, LocalDate.of(2027, 6, 11))

        val hsgDiff = ChronoUnit.DAYS.between(today, hsgDate)
        val thptDiff = ChronoUnit.DAYS.between(today, thptDate)

        return CountdownSummary(
            hsgDaysLeft = hsgDiff,
            hsgBadge = if (hsgDiff >= 0) "$hsgDiff ngày" else "Đã qua",
            hsgDateLabel = "%02d/%02d/%04d".format(hsgDate.dayOfMonth, hsgDate.monthValue, hsgDate.year),
            thptDaysLeft = thptDiff,
            thptBadge = if (thptDiff >= 0) "$thptDiff ngày" else "Đã qua",
            thptDateLabel = "%02d/%02d/%04d".format(thptDate.dayOfMonth, thptDate.monthValue, thptDate.year)
        )
    }

    fun visibleGoals(goals: List<GoalItem>): List<GoalItem> {
        return goals.filter { it.text.isNotBlank() }
    }

    fun canAddGoal(goals: List<GoalItem>): Boolean {
        return visibleGoals(goals).size < MAX_DAILY_GOALS
    }

    fun createAddOrUpdateGoalMutation(
        isoDate: String,
        existingGoalId: String?,
        text: String,
        currentGoals: List<GoalItem>,
        nowMs: Long = System.currentTimeMillis(),
        idSuffix: String = UUID.randomUUID().toString().replace("-", "").take(6)
    ): Result<CalendarMutation.AddGoal> {
        val cleanText = text.trim()
        if (cleanText.isEmpty()) {
            return Result.failure(IllegalArgumentException("Vui lòng nhập nội dung mục tiêu."))
        }
        val cleanDate = isoDate.trim()
        if (!WidgetQuickActionLogic.isValidIsoDate(cleanDate)) {
            return Result.failure(IllegalArgumentException("Ngày không hợp lệ."))
        }
        val existingId = existingGoalId?.trim().orEmpty()
        if (existingId.isEmpty() && !canAddGoal(currentGoals)) {
            return Result.failure(IllegalStateException("Đã đạt tối đa $MAX_DAILY_GOALS mục tiêu trong ngày."))
        }
        val targetId = existingId.ifEmpty { "g_${nowMs}_${idSuffix}" }
        return Result.success(
            CalendarMutation.AddGoal(
                id = "ag_${nowMs}_${idSuffix}",
                createdAt = nowMs,
                isoDate = cleanDate,
                goalId = targetId,
                text = cleanText.take(160)
            )
        )
    }

    fun createDeleteGoalMutation(
        isoDate: String,
        goalId: String,
        goalIndex: Int = -1,
        nowMs: Long = System.currentTimeMillis(),
        idSuffix: String = UUID.randomUUID().toString().replace("-", "").take(6)
    ): CalendarMutation.DeleteGoal {
        return CalendarMutation.DeleteGoal(
            id = "dg_${nowMs}_${idSuffix}",
            createdAt = nowMs,
            isoDate = isoDate,
            goalId = goalId,
            goalIndex = goalIndex
        )
    }

    fun fixedTkbForDow(snapshot: WidgetSnapshot, dowMon1: Int?): List<FixedTkbItem> {
        val list = if (dowMon1 == null || dowMon1 !in 1..7) {
            snapshot.fixedTkb
        } else {
            snapshot.fixedTkb.filter { it.dayOfWeek == dowMon1 }
        }
        return list.sortedWith(
            compareBy<FixedTkbItem> { it.dayOfWeek }
                .thenBy { it.startMin }
                .thenBy { it.endMin }
                .thenBy { it.title }
        )
    }

    fun itemsBySession(items: List<ScheduleTimelineItem>): Map<ScheduleSession, List<ScheduleTimelineItem>> {
        val grouped = linkedMapOf(
            ScheduleSession.MORNING to mutableListOf<ScheduleTimelineItem>(),
            ScheduleSession.AFTERNOON to mutableListOf<ScheduleTimelineItem>(),
            ScheduleSession.EVENING to mutableListOf<ScheduleTimelineItem>()
        )
        for (item in items) {
            grouped[resolveSession(item.startMin)]?.add(item)
        }
        return grouped
    }

    fun schoolPeriodSlotsForDate(snapshot: WidgetSnapshot, isoDate: String): List<SchoolPeriodSlotInfo> {
        val dow = ScheduleTimelineBuilder.getDowMon1(isoDate)
        val periods = snapshot.schoolPeriods.ifEmpty { CalendarSnapshotBuilder.DEFAULT_SCHOOL_PERIODS }
        val dayTasks = snapshot.schoolDayTasks[isoDate].orEmpty()

        return periods.mapNotNull { period ->
            val cellKey = "${dow}_${period.id}"
            val cell = snapshot.schoolSchedule[cellKey] ?: return@mapNotNull null
            if (cell.name.isBlank()) return@mapNotNull null
            val matched = dayTasks.filter {
                it.period != null && (it.period == period.id || "${dow}_${it.period}" == cellKey)
            }
            SchoolPeriodSlotInfo(
                period = period,
                subjectName = cell.name,
                kind = cell.kind,
                slotKey = "${isoDate}_${period.id}",
                taskCount = matched.size,
                doneCount = matched.count { it.done }
            )
        }
    }
}
