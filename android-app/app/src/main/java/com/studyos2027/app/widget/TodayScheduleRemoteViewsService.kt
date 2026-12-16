package com.studyos2027.app.widget

import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Paint
import android.widget.RemoteViews
import android.widget.RemoteViewsService
import com.studyos2027.app.R
import com.studyos2027.app.data.ScheduleFilter
import com.studyos2027.app.data.ScheduleTimelineBuilder
import com.studyos2027.app.data.ScheduleTimelineItem
import com.studyos2027.app.data.SnapshotRepository
import java.time.LocalDate
import java.time.LocalTime

class TodayScheduleRemoteViewsService : RemoteViewsService() {
    override fun onGetViewFactory(intent: Intent): RemoteViewsFactory {
        val widgetId = intent.getIntExtra(
            AppWidgetManager.EXTRA_APPWIDGET_ID,
            AppWidgetManager.INVALID_APPWIDGET_ID
        )
        return ScheduleFactory(applicationContext, widgetId)
    }

    private class ScheduleFactory(
        private val context: Context,
        private val appWidgetId: Int
    ) : RemoteViewsFactory {

        private var items: List<ScheduleTimelineItem> = emptyList()
        private var todayIso: String = LocalDate.now().toString()
        private var nextUpcomingUid: String? = null

        override fun onCreate() {}

        override fun onDataSetChanged() {
            todayIso = LocalDate.now().toString()
            val repo = SnapshotRepository(context)
            val snapshot = repo.loadCachedSnapshot()
            val config = repo.getWidgetConfig(appWidgetId, snapshot)
            val nowTime = LocalTime.now()
            val nowMinutes = nowTime.hour * 60 + nowTime.minute

            val filter = ScheduleFilter(
                showSchoolTkb = config.showSchoolTkb,
                showFixedTkb = config.showFixedTkb,
                showTasks = config.showTasks
            )
            items = ScheduleTimelineBuilder.buildScheduleItemsForDate(snapshot, todayIso, filter, nowMinutes)
            nextUpcomingUid = items.firstOrNull { it.isUpcoming }?.uid
        }

        override fun onDestroy() {
            items = emptyList()
        }

        override fun getCount(): Int = items.size

        override fun getViewAt(position: Int): RemoteViews {
            val row = RemoteViews(context.packageName, R.layout.widget_schedule_row)
            val item = items.getOrNull(position) ?: return row

            val startStr = ScheduleTimelineBuilder.formatMinHHMM(item.startMin)
            val endStr = ScheduleTimelineBuilder.formatMinHHMM(item.endMin)
            row.setTextViewText(R.id.tv_sched_time, startStr)
            row.setTextViewText(R.id.tv_sched_title, if (item.isDone) "✓ ${item.title}" else item.title)
            row.setInt(
                R.id.tv_sched_title,
                "setPaintFlags",
                if (item.isDone) Paint.STRIKE_THRU_TEXT_FLAG or Paint.ANTI_ALIAS_FLAG else Paint.ANTI_ALIAS_FLAG
            )

            val isNext = (item.uid == nextUpcomingUid)
            when {
                item.isOngoing -> {
                    row.setInt(R.id.sched_row_root, "setBackgroundResource", R.drawable.widget_item_ongoing_bg)
                    row.setTextViewText(R.id.tv_sched_tag, "Đang học")
                    row.setTextColor(R.id.tv_sched_tag, Color.parseColor("#6EE7B7"))
                    row.setTextColor(R.id.tv_sched_time, Color.parseColor("#9F85F7"))
                }
                isNext -> {
                    row.setInt(R.id.sched_row_root, "setBackgroundResource", R.drawable.widget_item_ongoing_bg)
                    row.setTextViewText(R.id.tv_sched_tag, "Sắp tới")
                    row.setTextColor(R.id.tv_sched_tag, Color.parseColor("#FDD663"))
                    row.setTextColor(R.id.tv_sched_time, Color.parseColor("#FDD663"))
                }
                else -> {
                    row.setInt(R.id.sched_row_root, "setBackgroundResource", R.drawable.widget_item_bg)
                    row.setTextViewText(R.id.tv_sched_tag, item.tag)
                    row.setTextColor(R.id.tv_sched_tag, Color.parseColor("#9F85F7"))
                    row.setTextColor(R.id.tv_sched_time, Color.parseColor("#9CA3B4"))
                }
            }

            val subText = if (item.dayNote.isNotBlank()) {
                "$startStr–$endStr · ${item.dayNote}"
            } else {
                "$startStr – $endStr"
            }
            row.setTextViewText(R.id.tv_sched_sub, subText)

            val barColor = WidgetUpdater.parseColorSafe(item.colorHex, Color.parseColor("#9F85F7"))
            row.setInt(R.id.iv_sched_bar, "setBackgroundColor", barColor)

            val fillIntent = WidgetUpdater.createScheduleItemFillInIntent(appWidgetId, item)
            row.setOnClickFillInIntent(R.id.sched_row_root, fillIntent)

            return row
        }

        override fun getLoadingView(): RemoteViews? = null

        override fun getViewTypeCount(): Int = 1

        override fun getItemId(position: Int): Long = position.toLong()

        override fun hasStableIds(): Boolean = true
    }
}
