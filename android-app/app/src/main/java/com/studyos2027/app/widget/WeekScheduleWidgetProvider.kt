package com.studyos2027.app.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Paint
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.widget.RemoteViews
import com.studyos2027.app.R
import com.studyos2027.app.data.ScheduleFilter
import com.studyos2027.app.data.ScheduleSource
import com.studyos2027.app.data.SnapshotRepository
import com.studyos2027.app.data.WeekLayoutMode
import com.studyos2027.app.ui.DeepLinkHelper
import com.studyos2027.app.ui.MainActivity
import java.time.LocalDate
import java.time.LocalTime

class WeekScheduleWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        for (appWidgetId in appWidgetIds) {
            updateWidget(context, appWidgetManager, appWidgetId)
        }
    }

    override fun onAppWidgetOptionsChanged(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetId: Int,
        newOptions: Bundle
    ) {
        updateWidget(context, appWidgetManager, appWidgetId)
    }

    override fun onDeleted(context: Context, appWidgetIds: IntArray) {
        val repo = SnapshotRepository(context)
        for (id in appWidgetIds) repo.deleteWidgetConfig(id)
    }

    companion object {

        private val HEAD_COL_IDS = intArrayOf(
            R.id.col_head_0, R.id.col_head_1, R.id.col_head_2, R.id.col_head_3,
            R.id.col_head_4, R.id.col_head_5, R.id.col_head_6
        )
        private val HEAD_DOW_IDS = intArrayOf(
            R.id.tv_col_dow_0, R.id.tv_col_dow_1, R.id.tv_col_dow_2, R.id.tv_col_dow_3,
            R.id.tv_col_dow_4, R.id.tv_col_dow_5, R.id.tv_col_dow_6
        )
        private val HEAD_DAY_IDS = intArrayOf(
            R.id.tv_col_day_0, R.id.tv_col_day_1, R.id.tv_col_day_2, R.id.tv_col_day_3,
            R.id.tv_col_day_4, R.id.tv_col_day_5, R.id.tv_col_day_6
        )
        private val DIVIDER_IDS = intArrayOf(
            R.id.div_head_0, R.id.div_head_1, R.id.div_head_2,
            R.id.div_head_3, R.id.div_head_4, R.id.div_head_5,
            R.id.div_week_header_bottom,
            R.id.div_sess_1, R.id.div_sess_2,
            R.id.div_sm_0, R.id.div_sm_1, R.id.div_sm_2, R.id.div_sm_3, R.id.div_sm_4, R.id.div_sm_5,
            R.id.div_sa_0, R.id.div_sa_1, R.id.div_sa_2, R.id.div_sa_3, R.id.div_sa_4, R.id.div_sa_5,
            R.id.div_se_0, R.id.div_se_1, R.id.div_se_2, R.id.div_se_3, R.id.div_se_4, R.id.div_se_5
        )
        private val SESSION_M_CELLS = intArrayOf(
            R.id.cell_m_0, R.id.cell_m_1, R.id.cell_m_2, R.id.cell_m_3,
            R.id.cell_m_4, R.id.cell_m_5, R.id.cell_m_6
        )
        private val SESSION_A_CELLS = intArrayOf(
            R.id.cell_a_0, R.id.cell_a_1, R.id.cell_a_2, R.id.cell_a_3,
            R.id.cell_a_4, R.id.cell_a_5, R.id.cell_a_6
        )
        private val SESSION_E_CELLS = intArrayOf(
            R.id.cell_e_0, R.id.cell_e_1, R.id.cell_e_2, R.id.cell_e_3,
            R.id.cell_e_4, R.id.cell_e_5, R.id.cell_e_6
        )

        fun updateWidget(context: Context, appWidgetManager: AppWidgetManager, appWidgetId: Int) {
            val repo = SnapshotRepository(context)
            val snapshot = repo.loadCachedSnapshot()
            val config = repo.getWidgetConfig(appWidgetId, snapshot)
            val weekOffset = repo.getWeekOffset(appWidgetId)
            val theme = WidgetThemeHelper.resolve(context, config.themeId)

            val todayIso = LocalDate.now().toString()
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

            val views = RemoteViews(context.packageName, R.layout.widget_week_schedule)
            views.setInt(R.id.widget_bg_image, "setImageResource", theme.bgDrawableRes)
            views.setInt(R.id.widget_bg_image, "setImageAlpha", WidgetUpdater.bgAlphaInt(config.bgAlphaPercent))

            for (divId in DIVIDER_IDS) {
                views.setInt(divId, "setBackgroundColor", theme.dividerColor)
            }

            // Header labels & theme styling
            views.setTextViewText(R.id.tv_week_month, model.header.monthTitle)
            views.setTextViewText(R.id.tv_week_range, model.header.rangeLabel)
            views.setTextColor(R.id.tv_week_month, theme.textPrimaryColor)
            views.setTextColor(
                R.id.tv_week_range,
                if (model.header.isCurrentWeek) theme.textMutedColor else theme.accentColor
            )

            views.setInt(R.id.btn_week_prev, "setBackgroundResource", theme.navBtnDrawableRes)
            views.setInt(R.id.btn_week_next, "setBackgroundResource", theme.navBtnDrawableRes)
            views.setInt(R.id.btn_week_refresh, "setBackgroundResource", theme.navBtnDrawableRes)
            views.setTextColor(R.id.btn_week_prev, theme.textPrimaryColor)
            views.setTextColor(R.id.btn_week_next, theme.textPrimaryColor)
            views.setTextColor(R.id.btn_week_refresh, theme.textMutedColor)

            views.setInt(R.id.btn_week_add, "setBackgroundResource", theme.accentCircleDrawableRes)
            views.setTextColor(R.id.btn_week_add, theme.onAccentColor)

            // Header button PendingIntents
            val headerTapPi = if (model.header.isCurrentWeek) {
                DeepLinkHelper.createWebPendingIntent(
                    context,
                    30_000 + appWidgetId * 10 + 0,
                    "?tab=calendar&view=week&date=$todayIso"
                )
            } else {
                createWeekActionPi(
                    context,
                    30_000 + appWidgetId * 10 + 0,
                    WidgetActionReceiver.ACTION_WEEK_TODAY,
                    appWidgetId
                )
            }
            views.setOnClickPendingIntent(R.id.btn_week_today, headerTapPi)
            views.setOnClickPendingIntent(
                R.id.btn_week_prev,
                createWeekActionPi(context, 30_000 + appWidgetId * 10 + 1, WidgetActionReceiver.ACTION_WEEK_PREV, appWidgetId)
            )
            views.setOnClickPendingIntent(
                R.id.btn_week_next,
                createWeekActionPi(context, 30_000 + appWidgetId * 10 + 2, WidgetActionReceiver.ACTION_WEEK_NEXT, appWidgetId)
            )
            val refreshIntent = Intent(context, WidgetActionReceiver::class.java).apply {
                action = WidgetActionReceiver.ACTION_REFRESH_WIDGETS
            }
            views.setOnClickPendingIntent(
                R.id.btn_week_refresh,
                PendingIntent.getBroadcast(
                    context,
                    30_000 + appWidgetId * 10 + 3,
                    refreshIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
            )
            val quickAddDate = if (model.header.isCurrentWeek) todayIso else model.header.mondayIso
            views.setOnClickPendingIntent(
                R.id.btn_week_add,
                WidgetUpdater.createWeekQuickAddPendingIntent(
                    context,
                    30_000 + appWidgetId * 10 + 4,
                    appWidgetId,
                    quickAddDate
                )
            )

            // Filter chips row
            if (config.showFilterChips) {
                views.setViewVisibility(R.id.row_week_filter_chips, View.VISIBLE)
                bindLayerChip(
                    context = context,
                    views = views,
                    viewId = R.id.chip_week_school,
                    active = config.showSchoolTkb,
                    layer = ScheduleSource.SCHOOL,
                    appWidgetId = appWidgetId,
                    reqCode = 30_000 + appWidgetId * 10 + 5,
                    theme = theme
                )
                bindLayerChip(
                    context = context,
                    views = views,
                    viewId = R.id.chip_week_fixed,
                    active = config.showFixedTkb,
                    layer = ScheduleSource.FIXED,
                    appWidgetId = appWidgetId,
                    reqCode = 30_000 + appWidgetId * 10 + 6,
                    theme = theme
                )
                bindLayerChip(
                    context = context,
                    views = views,
                    viewId = R.id.chip_week_tasks,
                    active = config.showTasks,
                    layer = ScheduleSource.TASK,
                    appWidgetId = appWidgetId,
                    reqCode = 30_000 + appWidgetId * 10 + 7,
                    theme = theme
                )
            } else {
                views.setViewVisibility(R.id.row_week_filter_chips, View.GONE)
            }

            // 7 Day headers T2..CN
            for (col in 0..6) {
                val day = model.header.days[col]
                views.setTextViewText(HEAD_DOW_IDS[col], day.dowLabel)
                views.setTextViewText(HEAD_DAY_IDS[col], day.dayNumber.toString())
                if (day.isToday) {
                    views.setTextColor(HEAD_DOW_IDS[col], theme.accentColor)
                    views.setInt(HEAD_DAY_IDS[col], "setBackgroundResource", theme.accentCircleDrawableRes)
                    views.setTextColor(HEAD_DAY_IDS[col], theme.onAccentColor)
                } else {
                    views.setTextColor(HEAD_DOW_IDS[col], theme.textMutedColor)
                    views.setInt(HEAD_DAY_IDS[col], "setBackgroundResource", 0)
                    views.setTextColor(HEAD_DAY_IDS[col], theme.textPrimaryColor)
                }
                views.setOnClickPendingIntent(
                    HEAD_COL_IDS[col],
                    WidgetUpdater.createWeekDayOverviewPendingIntent(
                        context = context,
                        requestCode = 31_000 + appWidgetId * 10 + col,
                        appWidgetId = appWidgetId,
                        isoDate = day.isoDate
                    )
                )
            }

            if (!repo.isPaired()) {
                views.setViewVisibility(R.id.lv_week_grid, View.GONE)
                views.setViewVisibility(R.id.grid_week_sessions, View.GONE)
                views.setViewVisibility(R.id.tv_week_empty, View.VISIBLE)
                views.setTextColor(R.id.tv_week_empty, theme.textMutedColor)
                views.setTextViewText(R.id.tv_week_empty, "Chưa ghép nối tài khoản.\nChạm để mở StudyOS Android.")
                val pairPi = PendingIntent.getActivity(
                    context,
                    32_500 + appWidgetId,
                    Intent(context, MainActivity::class.java),
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
                views.setOnClickPendingIntent(R.id.tv_week_empty, pairPi)
                appWidgetManager.updateAppWidget(appWidgetId, views)
                return
            }

            when (config.weekLayoutMode) {
                WeekLayoutMode.LIST_COLUMNS -> {
                    views.setViewVisibility(R.id.grid_week_sessions, View.GONE)
                    if (model.listRows.isEmpty()) {
                        views.setViewVisibility(R.id.lv_week_grid, View.GONE)
                        views.setViewVisibility(R.id.tv_week_empty, View.VISIBLE)
                        views.setTextColor(R.id.tv_week_empty, theme.textMutedColor)
                        views.setTextViewText(
                            R.id.tv_week_empty,
                            "Tuần ${model.header.rangeLabel} chưa có lịch.\nChạm để thêm lịch mới."
                        )
                        views.setOnClickPendingIntent(
                            R.id.tv_week_empty,
                            WidgetUpdater.createWeekQuickAddPendingIntent(
                                context,
                                32_600 + appWidgetId,
                                appWidgetId,
                                quickAddDate
                            )
                        )
                    } else {
                        views.setViewVisibility(R.id.lv_week_grid, View.VISIBLE)
                        views.setViewVisibility(R.id.tv_week_empty, View.GONE)

                        val serviceIntent = Intent(context, WeekScheduleRemoteViewsService::class.java).apply {
                            putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)
                            data = Uri.parse(toUri(Intent.URI_INTENT_SCHEME))
                        }
                        views.setRemoteAdapter(R.id.lv_week_grid, serviceIntent)
                        views.setEmptyView(R.id.lv_week_grid, R.id.tv_week_empty)
                        views.setPendingIntentTemplate(
                            R.id.lv_week_grid,
                            WidgetUpdater.createQuickActionTemplatePendingIntent(context, 32_000 + appWidgetId)
                        )
                    }
                    appWidgetManager.updateAppWidget(appWidgetId, views)
                    appWidgetManager.notifyAppWidgetViewDataChanged(appWidgetId, R.id.lv_week_grid)
                }

                WeekLayoutMode.SESSION_GRID -> {
                    views.setViewVisibility(R.id.lv_week_grid, View.GONE)
                    views.setViewVisibility(R.id.tv_week_empty, View.GONE)
                    views.setViewVisibility(R.id.grid_week_sessions, View.VISIBLE)

                    views.setTextColor(R.id.tv_sess_label_m, theme.textMutedColor)
                    views.setTextColor(R.id.tv_sess_label_a, theme.textMutedColor)
                    views.setTextColor(R.id.tv_sess_label_e, theme.textMutedColor)

                    var reqCounter = 0
                    val bands = listOf(
                        SESSION_M_CELLS to model.sessionMatrix.morning,
                        SESSION_A_CELLS to model.sessionMatrix.afternoon,
                        SESSION_E_CELLS to model.sessionMatrix.evening
                    )

                    for ((cellIds, bandCols) in bands) {
                        for (col in 0..6) {
                            val cellId = cellIds[col]
                            val dayIso = model.header.days[col].isoDate
                            val items = bandCols[col]
                            views.removeAllViews(cellId)

                            val dayOverviewPi = WidgetUpdater.createWeekDayOverviewPendingIntent(
                                context = context,
                                requestCode = 33_000 + appWidgetId * 120 + (reqCounter++),
                                appWidgetId = appWidgetId,
                                isoDate = dayIso
                            )
                            views.setOnClickPendingIntent(cellId, dayOverviewPi)

                            val shown = items.take(3)
                            for (pill in shown) {
                                val pillRv = RemoteViews(context.packageName, R.layout.widget_week_session_pill)
                                val pillBg = WidgetUpdater.parseColorSafe(pill.colorHex, theme.accentColor)
                                val pillFg = WidgetUpdater.parseColorSafe(pill.textColorHex, Color.parseColor("#111216"))
                                pillRv.setInt(R.id.iv_session_pill_bg, "setColorFilter", pillBg)
                                pillRv.setTextViewText(
                                    R.id.tv_session_pill,
                                    if (pill.isDone) "✓ ${pill.title}" else pill.title
                                )
                                pillRv.setTextColor(R.id.tv_session_pill, pillFg)
                                if (pill.isDone) {
                                    pillRv.setInt(
                                        R.id.tv_session_pill,
                                        "setPaintFlags",
                                        Paint.STRIKE_THRU_TEXT_FLAG or Paint.ANTI_ALIAS_FLAG
                                    )
                                }
                                val itemPi = WidgetUpdater.createWeekItemPendingIntent(
                                    context = context,
                                    requestCode = 33_000 + appWidgetId * 120 + (reqCounter++),
                                    appWidgetId = appWidgetId,
                                    pill = pill
                                )
                                pillRv.setOnClickPendingIntent(R.id.week_pill_root, itemPi)
                                views.addView(cellId, pillRv)
                            }

                            if (items.size > 3) {
                                val moreRv = RemoteViews(context.packageName, R.layout.widget_week_session_pill)
                                moreRv.setInt(R.id.iv_session_pill_bg, "setColorFilter", theme.overflowPillColor)
                                moreRv.setTextViewText(R.id.tv_session_pill, "+${items.size - 3}")
                                moreRv.setTextColor(R.id.tv_session_pill, theme.textMutedColor)
                                moreRv.setOnClickPendingIntent(R.id.week_pill_root, dayOverviewPi)
                                views.addView(cellId, moreRv)
                            }
                        }
                    }

                    appWidgetManager.updateAppWidget(appWidgetId, views)
                }
            }
        }

        private fun createWeekActionPi(
            context: Context,
            requestCode: Int,
            actionName: String,
            appWidgetId: Int
        ): PendingIntent {
            val intent = Intent(context, WidgetActionReceiver::class.java).apply {
                action = actionName
                putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)
            }
            return PendingIntent.getBroadcast(
                context,
                requestCode,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
        }

        private fun bindLayerChip(
            context: Context,
            views: RemoteViews,
            viewId: Int,
            active: Boolean,
            layer: ScheduleSource,
            appWidgetId: Int,
            reqCode: Int,
            theme: ResolvedWidgetTheme
        ) {
            views.setInt(
                viewId,
                "setBackgroundResource",
                if (active) theme.chipActiveDrawableRes else theme.chipInactiveDrawableRes
            )
            views.setTextColor(
                viewId,
                if (active) theme.textPrimaryColor else theme.textMutedColor
            )
            val intent = Intent(context, WidgetActionReceiver::class.java).apply {
                action = WidgetActionReceiver.ACTION_TOGGLE_LAYER
                putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)
                putExtra(WidgetActionReceiver.EXTRA_LAYER, layer.name)
            }
            views.setOnClickPendingIntent(
                viewId,
                PendingIntent.getBroadcast(
                    context,
                    reqCode,
                    intent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
            )
        }
    }
}
