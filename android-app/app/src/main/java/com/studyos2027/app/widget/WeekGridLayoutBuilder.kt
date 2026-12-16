package com.studyos2027.app.widget

import com.studyos2027.app.data.ScheduleFilter
import com.studyos2027.app.data.ScheduleSession
import com.studyos2027.app.data.ScheduleSource
import com.studyos2027.app.data.ScheduleTimelineBuilder
import com.studyos2027.app.data.ScheduleTimelineItem
import com.studyos2027.app.data.WidgetSnapshot
import com.studyos2027.app.data.resolveSession
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.temporal.TemporalAdjusters

data class WeekDayHeader(
    val dowMon1: Int,
    val dowLabel: String,
    val dayNumber: Int,
    val isoDate: String,
    val isToday: Boolean
)

data class WeekHeaderModel(
    val monthTitle: String,
    val rangeLabel: String,
    val isCurrentWeek: Boolean,
    val mondayIso: String,
    val sundayIso: String,
    val days: List<WeekDayHeader>
)

data class WeekPillCell(
    val uid: String,
    val source: ScheduleSource,
    val isoDate: String,
    val startMin: Int,
    val endMin: Int,
    val title: String,
    val colorHex: String,
    val textColorHex: String,
    val isDone: Boolean,
    val hasNotes: Boolean,
    val groupedPeriodIds: List<String>,
    val rawId: String,
    val slotKey: String
)

sealed class WeekListCellState {
    object Empty : WeekListCellState()
    data class Pill(val item: WeekPillCell) : WeekListCellState()
    data class Overflow(val count: Int, val isoDate: String) : WeekListCellState()
}

data class WeekListRow(
    val rowIndex: Int,
    val cells: List<WeekListCellState>
)

data class WeekSessionMatrix(
    val morning: List<List<WeekPillCell>>,
    val afternoon: List<List<WeekPillCell>>,
    val evening: List<List<WeekPillCell>>
)

data class WeekGridModel(
    val header: WeekHeaderModel,
    val dayItems: List<List<WeekPillCell>>,
    val listRows: List<WeekListRow>,
    val sessionMatrix: WeekSessionMatrix
)

object WeekGridLayoutBuilder {

    const val DEFAULT_MAX_ROWS_PER_COL = 10

    fun build(
        snapshot: WidgetSnapshot,
        actualTodayIso: String,
        weekOffset: Int = 0,
        filter: ScheduleFilter = ScheduleFilter(),
        compactSchoolPeriods: Boolean = true,
        maxRowsPerCol: Int = DEFAULT_MAX_ROWS_PER_COL,
        nowMinutesOfDay: Int = -1
    ): WeekGridModel {
        val todayDate = parseDateSafe(actualTodayIso)
        val resolvedTodayIso = todayDate.toString()
        val currentMonday = todayDate.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY))
        val targetMonday = currentMonday.plusWeeks(weekOffset.toLong())
        val targetSunday = targetMonday.plusDays(6)

        val isCurrentWeek = (weekOffset == 0) || (!todayDate.isBefore(targetMonday) && !todayDate.isAfter(targetSunday))
        val focusDate = if (isCurrentWeek) todayDate else targetMonday.plusDays(3)
        val baseMonthTitle = "Tháng ${focusDate.monthValue}"
        val monthTitle = if (focusDate.year != todayDate.year) {
            "$baseMonthTitle · ${focusDate.year}"
        } else {
            baseMonthTitle
        }
        val rangeLabel = "%02d/%02d–%02d/%02d".format(
            targetMonday.dayOfMonth,
            targetMonday.monthValue,
            targetSunday.dayOfMonth,
            targetSunday.monthValue
        )

        val days = mutableListOf<WeekDayHeader>()
        val dayItems = mutableListOf<List<WeekPillCell>>()

        for (offset in 0..6) {
            val date = targetMonday.plusDays(offset.toLong())
            val iso = date.toString()
            val dowMon1 = offset + 1
            val isToday = (iso == resolvedTodayIso)
            days.add(
                WeekDayHeader(
                    dowMon1 = dowMon1,
                    dowLabel = ScheduleTimelineBuilder.dayShortLabel(dowMon1),
                    dayNumber = date.dayOfMonth,
                    isoDate = iso,
                    isToday = isToday
                )
            )

            val raw = ScheduleTimelineBuilder.buildScheduleItemsForDate(
                snapshot = snapshot,
                isoDate = iso,
                filter = filter,
                nowMinutesOfDay = if (isToday) nowMinutesOfDay else -1
            )
            val resolved = if (compactSchoolPeriods) {
                ScheduleTimelineBuilder.compactConsecutiveSchoolPeriods(raw, snapshot.schoolPeriods)
            } else {
                raw
            }
            dayItems.add(resolved.map { toPillCell(it) })
        }

        val header = WeekHeaderModel(
            monthTitle = monthTitle,
            rangeLabel = rangeLabel,
            isCurrentWeek = isCurrentWeek,
            mondayIso = targetMonday.toString(),
            sundayIso = targetSunday.toString(),
            days = days
        )

        val listRows = buildListRows(days, dayItems, maxRowsPerCol)
        val sessionMatrix = buildSessionMatrix(dayItems)

        return WeekGridModel(
            header = header,
            dayItems = dayItems,
            listRows = listRows,
            sessionMatrix = sessionMatrix
        )
    }

    fun buildListRows(
        days: List<WeekDayHeader>,
        dayItems: List<List<WeekPillCell>>,
        maxRowsPerCol: Int = DEFAULT_MAX_ROWS_PER_COL
    ): List<WeekListRow> {
        val safeMax = maxRowsPerCol.coerceAtLeast(1)
        val maxNeeded = dayItems.maxOfOrNull { it.size } ?: 0
        val rowCount = minOf(maxNeeded, safeMax)
        if (rowCount <= 0) return emptyList()

        val rows = mutableListOf<WeekListRow>()
        for (r in 0 until rowCount) {
            val cells = mutableListOf<WeekListCellState>()
            for (col in 0..6) {
                val colItems = dayItems.getOrElse(col) { emptyList() }
                val isoDate = days.getOrNull(col)?.isoDate.orEmpty()
                val cell = if (colItems.size <= safeMax) {
                    if (r < colItems.size) WeekListCellState.Pill(colItems[r])
                    else WeekListCellState.Empty
                } else {
                    when {
                        r < safeMax - 1 -> WeekListCellState.Pill(colItems[r])
                        r == safeMax - 1 -> WeekListCellState.Overflow(
                            count = colItems.size - (safeMax - 1),
                            isoDate = isoDate
                        )
                        else -> WeekListCellState.Empty
                    }
                }
                cells.add(cell)
            }
            rows.add(WeekListRow(rowIndex = r, cells = cells))
        }
        return rows
    }

    fun buildSessionMatrix(dayItems: List<List<WeekPillCell>>): WeekSessionMatrix {
        val morning = mutableListOf<List<WeekPillCell>>()
        val afternoon = mutableListOf<List<WeekPillCell>>()
        val evening = mutableListOf<List<WeekPillCell>>()

        for (col in 0..6) {
            val items = dayItems.getOrElse(col) { emptyList() }
            val m = mutableListOf<WeekPillCell>()
            val a = mutableListOf<WeekPillCell>()
            val e = mutableListOf<WeekPillCell>()
            for (item in items) {
                when (resolveSession(item.startMin)) {
                    ScheduleSession.MORNING -> m.add(item)
                    ScheduleSession.AFTERNOON -> a.add(item)
                    ScheduleSession.EVENING -> e.add(item)
                }
            }
            morning.add(m)
            afternoon.add(a)
            evening.add(e)
        }

        return WeekSessionMatrix(morning = morning, afternoon = afternoon, evening = evening)
    }

    private fun toPillCell(item: ScheduleTimelineItem): WeekPillCell {
        val bgHex = item.colorHex.ifBlank { "#9F85F7" }
        val textHex = "#111216"
        return WeekPillCell(
            uid = item.uid,
            source = item.source,
            isoDate = item.isoDate,
            startMin = item.startMin,
            endMin = item.endMin,
            title = item.title,
            colorHex = bgHex,
            textColorHex = textHex,
            isDone = item.isDone,
            hasNotes = item.notes.isNotBlank() || item.dayNote.isNotBlank(),
            groupedPeriodIds = item.groupedPeriodIds,
            rawId = item.rawId,
            slotKey = item.slotKey
        )
    }

    private fun parseDateSafe(iso: String): LocalDate {
        return try {
            if (iso.isBlank()) LocalDate.now() else LocalDate.parse(iso.trim())
        } catch (_: Exception) {
            LocalDate.now()
        }
    }
}
