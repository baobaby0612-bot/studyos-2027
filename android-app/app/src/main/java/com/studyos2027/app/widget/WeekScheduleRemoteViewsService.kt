package com.studyos2027.app.widget

import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Paint
import android.view.View
import android.widget.RemoteViews
import android.widget.RemoteViewsService
import com.studyos2027.app.R
import com.studyos2027.app.data.ScheduleFilter
import com.studyos2027.app.data.SnapshotRepository
import com.studyos2027.app.data.WidgetThemeId
import java.time.LocalDate
import java.time.LocalTime

class WeekScheduleRemoteViewsService : RemoteViewsService() {
    override fun onGetViewFactory(intent: Intent): RemoteViewsFactory {
        val widgetId = intent.getIntExtra(
            AppWidgetManager.EXTRA_APPWIDGET_ID,
            AppWidgetManager.INVALID_APPWIDGET_ID
        )
        return WeekFactory(applicationContext, widgetId)
    }

    private class WeekFactory(
        private val context: Context,
        private val appWidgetId: Int
    ) : RemoteViewsFactory {

        private var rows: List<WeekListRow> = emptyList()
        private var days: List<WeekDayHeader> = emptyList()
        private var todayIso: String = LocalDate.now().toString()
        private var resolvedTheme: ResolvedWidgetTheme? = null

        override fun onCreate() {}

        override fun onDataSetChanged() {
            todayIso = LocalDate.now().toString()
            val repo = SnapshotRepository(context)
            val snapshot = repo.loadCachedSnapshot()
            val config = repo.getWidgetConfig(appWidgetId, snapshot)
            val weekOffset = repo.getWeekOffset(appWidgetId)
            resolvedTheme = WidgetThemeHelper.resolve(context, config.themeId)

            val now = LocalTime.now()
            val nowMin = now.hour * 60 + now.minute
            val filter = ScheduleFilter(
                showSchoolTkb = config.showSchoolTkb,
                showFixedTkb = config.showFixedTkb,
                showTasks = config.showTasks
            )
            val model = WeekGridLayoutBuilder.build(
                snapshot = snapshot,
                actualTodayIso = todayIso,
                weekOffset = weekOffset,
                filter = filter,
                compactSchoolPeriods = config.compactSchoolPeriods,
                maxRowsPerCol = WeekGridLayoutBuilder.DEFAULT_MAX_ROWS_PER_COL,
                nowMinutesOfDay = nowMin
            )
            days = model.header.days
            rows = model.listRows
        }

        override fun onDestroy() {
            rows = emptyList()
            days = emptyList()
        }

        override fun getCount(): Int = rows.size

        override fun getViewAt(position: Int): RemoteViews {
            val row = RemoteViews(context.packageName, R.layout.widget_week_grid_row)
            val rowModel = rows.getOrNull(position) ?: return row
            val theme = resolvedTheme ?: WidgetThemeHelper.resolve(context, WidgetThemeId.DARK_PASTEL)

            for (divId in DIVIDER_IDS) {
                row.setInt(divId, "setBackgroundColor", theme.dividerColor)
            }

            for (col in 0..6) {
                val cellId = CELL_IDS[col]
                val wrapId = PILL_WRAP_IDS[col]
                val bgId = PILL_BG_IDS[col]
                val tvId = PILL_TV_IDS[col]
                val colIso = days.getOrNull(col)?.isoDate ?: todayIso

                when (val state = rowModel.cells.getOrElse(col) { WeekListCellState.Empty }) {
                    is WeekListCellState.Empty -> {
                        row.setViewVisibility(wrapId, View.GONE)
                        row.setOnClickFillInIntent(
                            cellId,
                            WidgetUpdater.createWeekDayOverviewFillInIntent(appWidgetId, colIso)
                        )
                    }
                    is WeekListCellState.Overflow -> {
                        row.setViewVisibility(wrapId, View.VISIBLE)
                        row.setInt(bgId, "setColorFilter", theme.overflowPillColor)
                        row.setTextViewText(tvId, "+${state.count}")
                        row.setTextColor(tvId, theme.textMutedColor)
                        row.setInt(tvId, "setPaintFlags", Paint.ANTI_ALIAS_FLAG)
                        row.setOnClickFillInIntent(
                            cellId,
                            WidgetUpdater.createWeekDayOverviewFillInIntent(appWidgetId, state.isoDate)
                        )
                    }
                    is WeekListCellState.Pill -> {
                        val pill = state.item
                        row.setViewVisibility(wrapId, View.VISIBLE)
                        val pillBg = WidgetUpdater.parseColorSafe(pill.colorHex, theme.accentColor)
                        val pillFg = WidgetUpdater.parseColorSafe(pill.textColorHex, Color.parseColor("#111216"))
                        row.setInt(bgId, "setColorFilter", pillBg)
                        row.setTextViewText(tvId, if (pill.isDone) "✓ ${pill.title}" else pill.title)
                        row.setTextColor(tvId, pillFg)
                        row.setInt(
                            tvId,
                            "setPaintFlags",
                            if (pill.isDone) Paint.STRIKE_THRU_TEXT_FLAG or Paint.ANTI_ALIAS_FLAG else Paint.ANTI_ALIAS_FLAG
                        )
                        row.setOnClickFillInIntent(
                            cellId,
                            WidgetUpdater.createWeekItemFillInIntent(appWidgetId, pill)
                        )
                    }
                }
            }

            return row
        }

        override fun getLoadingView(): RemoteViews? = null

        override fun getViewTypeCount(): Int = 1

        override fun getItemId(position: Int): Long = position.toLong()

        override fun hasStableIds(): Boolean = true

        companion object {
            private val CELL_IDS = intArrayOf(
                R.id.cell_week_0, R.id.cell_week_1, R.id.cell_week_2, R.id.cell_week_3,
                R.id.cell_week_4, R.id.cell_week_5, R.id.cell_week_6
            )
            private val PILL_WRAP_IDS = intArrayOf(
                R.id.pill_wrap_0, R.id.pill_wrap_1, R.id.pill_wrap_2, R.id.pill_wrap_3,
                R.id.pill_wrap_4, R.id.pill_wrap_5, R.id.pill_wrap_6
            )
            private val PILL_BG_IDS = intArrayOf(
                R.id.iv_pill_bg_0, R.id.iv_pill_bg_1, R.id.iv_pill_bg_2, R.id.iv_pill_bg_3,
                R.id.iv_pill_bg_4, R.id.iv_pill_bg_5, R.id.iv_pill_bg_6
            )
            private val PILL_TV_IDS = intArrayOf(
                R.id.tv_pill_0, R.id.tv_pill_1, R.id.tv_pill_2, R.id.tv_pill_3,
                R.id.tv_pill_4, R.id.tv_pill_5, R.id.tv_pill_6
            )
            private val DIVIDER_IDS = intArrayOf(
                R.id.div_row_0, R.id.div_row_1, R.id.div_row_2,
                R.id.div_row_3, R.id.div_row_4, R.id.div_row_5
            )
        }
    }
}
