package com.studyos2027.app.widget

import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.view.View
import android.widget.RemoteViews
import android.widget.RemoteViewsService
import com.studyos2027.app.R
import com.studyos2027.app.data.DayScheduleGroup
import com.studyos2027.app.data.ScheduleFilter
import com.studyos2027.app.data.ScheduleTimelineBuilder
import com.studyos2027.app.data.SnapshotRepository
import com.studyos2027.app.ui.DeepLinkHelper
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

        private var days: List<DayScheduleGroup> = emptyList()
        private var sizeTier: WidgetSizeTier = WidgetSizeTier.MEDIUM

        override fun onCreate() {}

        override fun onDataSetChanged() {
            val todayIso = LocalDate.now().toString()
            val repo = SnapshotRepository(context)
            val snapshot = repo.loadCachedSnapshot()
            val config = repo.getWidgetConfig(appWidgetId, snapshot)
            val mgr = AppWidgetManager.getInstance(context)
            sizeTier = WidgetUpdater.resolveSizeTier(mgr.getAppWidgetOptions(appWidgetId))

            val now = LocalTime.now()
            val nowMin = now.hour * 60 + now.minute
            val filter = ScheduleFilter(
                showSchoolTkb = config.showSchoolTkb,
                showFixedTkb = config.showFixedTkb,
                showTasks = config.showTasks
            )
            days = ScheduleTimelineBuilder.buildWeekScheduleItems(
                snapshot = snapshot,
                anchorIso = todayIso,
                filter = filter,
                actualTodayIso = todayIso,
                nowMinutesOfDay = nowMin
            )
        }

        override fun onDestroy() {
            days = emptyList()
        }

        override fun getCount(): Int = days.size

        override fun getViewAt(position: Int): RemoteViews {
            val row = RemoteViews(context.packageName, R.layout.widget_week_day_row)
            val group = days.getOrNull(position) ?: return row

            row.setTextViewText(R.id.tv_week_day_short, group.dayShort)
            row.setTextViewText(R.id.tv_week_date_short, group.dateShort)

            if (group.isToday) {
                row.setInt(R.id.week_row_root, "setBackgroundResource", R.drawable.widget_item_ongoing_bg)
                row.setTextColor(R.id.tv_week_day_short, Color.parseColor("#6EE7B7"))
            } else {
                row.setInt(R.id.week_row_root, "setBackgroundResource", R.drawable.widget_item_bg)
                row.setTextColor(R.id.tv_week_day_short, Color.parseColor("#9F85F7"))
            }

            if (group.items.isEmpty()) {
                row.setTextViewText(R.id.tv_week_summary, "Trống lịch")
                row.setTextColor(R.id.tv_week_summary, Color.parseColor("#7D8599"))
                row.setViewVisibility(R.id.tv_week_extra, View.GONE)
            } else {
                row.setTextColor(R.id.tv_week_summary, Color.parseColor("#F3F4F8"))
                val maxPrimary = if (sizeTier == WidgetSizeTier.LARGE) 3 else 2
                val primaryText = group.items.take(maxPrimary).joinToString(" · ") {
                    "${ScheduleTimelineBuilder.formatMinHHMM(it.startMin)} ${it.title}"
                }
                row.setTextViewText(R.id.tv_week_summary, primaryText)

                if (sizeTier == WidgetSizeTier.LARGE && group.items.size > maxPrimary) {
                    val extra = group.items.drop(maxPrimary).take(3).joinToString(" · ") {
                        "${ScheduleTimelineBuilder.formatMinHHMM(it.startMin)} ${it.title}"
                    }
                    val more = if (group.items.size > maxPrimary + 3) " (+${group.items.size - maxPrimary - 3})" else ""
                    row.setViewVisibility(R.id.tv_week_extra, View.VISIBLE)
                    row.setTextViewText(R.id.tv_week_extra, extra + more)
                } else if (group.items.size > maxPrimary) {
                    row.setViewVisibility(R.id.tv_week_extra, View.VISIBLE)
                    row.setTextViewText(R.id.tv_week_extra, "+${group.items.size - maxPrimary} lịch khác")
                } else {
                    row.setViewVisibility(R.id.tv_week_extra, View.GONE)
                }
            }

            val fillIntent = DeepLinkHelper.createFillInWebIntent("?tab=calendar&view=day&date=${group.isoDate}")
            row.setOnClickFillInIntent(R.id.week_row_root, fillIntent)

            return row
        }

        override fun getLoadingView(): RemoteViews? = null

        override fun getViewTypeCount(): Int = 1

        override fun getItemId(position: Int): Long = position.toLong()

        override fun hasStableIds(): Boolean = true
    }
}
