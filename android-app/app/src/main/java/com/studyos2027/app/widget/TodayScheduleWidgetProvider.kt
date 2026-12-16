package com.studyos2027.app.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.widget.RemoteViews
import com.studyos2027.app.R
import com.studyos2027.app.data.ScheduleFilter
import com.studyos2027.app.data.ScheduleTimelineBuilder
import com.studyos2027.app.data.SnapshotRepository
import com.studyos2027.app.ui.DeepLinkHelper
import com.studyos2027.app.ui.MainActivity
import java.time.LocalDate
import java.time.LocalTime

class TodayScheduleWidgetProvider : AppWidgetProvider() {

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
        fun updateWidget(context: Context, appWidgetManager: AppWidgetManager, appWidgetId: Int) {
            val repo = SnapshotRepository(context)
            val snapshot = repo.loadCachedSnapshot()
            val config = repo.getWidgetConfig(appWidgetId, snapshot)
            val tier = WidgetUpdater.resolveSizeTier(appWidgetManager.getAppWidgetOptions(appWidgetId))

            val todayIso = LocalDate.now().toString()
            val nowTime = LocalTime.now()
            val nowMinutes = nowTime.hour * 60 + nowTime.minute
            val filter = ScheduleFilter(
                showSchoolTkb = config.showSchoolTkb,
                showFixedTkb = config.showFixedTkb,
                showTasks = config.showTasks
            )
            val items = ScheduleTimelineBuilder.buildScheduleItemsForDate(snapshot, todayIso, filter, nowMinutes)

            val views = RemoteViews(context.packageName, R.layout.widget_today_schedule)
            views.setInt(R.id.widget_bg_image, "setImageAlpha", WidgetUpdater.bgAlphaInt(config.bgAlphaPercent))

            val shortDate = WidgetUpdater.formatShortDate(todayIso)
            val headerText = if (tier == WidgetSizeTier.SMALL) "📅 $shortDate" else "📅 Lịch hôm nay · $shortDate"
            views.setTextViewText(R.id.tv_sched_header, headerText)
            views.setTextViewText(R.id.tv_sched_count, items.size.toString())

            val openCalendarPi = DeepLinkHelper.createWebPendingIntent(
                context,
                2000 + appWidgetId,
                "?tab=calendar&date=$todayIso"
            )
            views.setOnClickPendingIntent(R.id.tv_sched_header, openCalendarPi)
            views.setOnClickPendingIntent(R.id.tv_sched_count, openCalendarPi)

            val refreshIntent = Intent(context, WidgetActionReceiver::class.java).apply {
                action = WidgetActionReceiver.ACTION_REFRESH_WIDGETS
            }
            val refreshPi = PendingIntent.getBroadcast(
                context,
                2100 + appWidgetId,
                refreshIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.btn_refresh, refreshPi)

            val quickAddPi = WidgetUpdater.createQuickAddPendingIntent(
                context,
                2400 + appWidgetId,
                appWidgetId,
                todayIso
            )
            views.setOnClickPendingIntent(R.id.btn_add_schedule, quickAddPi)

            if (!repo.isPaired()) {
                views.setViewVisibility(R.id.lv_schedule, View.GONE)
                views.setViewVisibility(R.id.tv_schedule_empty, View.VISIBLE)
                views.setTextViewText(R.id.tv_schedule_empty, "Chưa ghép nối tài khoản.\nChạm để mở StudyOS Android.")
                val pairPi = PendingIntent.getActivity(
                    context,
                    2200 + appWidgetId,
                    Intent(context, MainActivity::class.java),
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
                views.setOnClickPendingIntent(R.id.tv_schedule_empty, pairPi)
            } else if (items.isEmpty()) {
                views.setViewVisibility(R.id.lv_schedule, View.GONE)
                views.setViewVisibility(R.id.tv_schedule_empty, View.VISIBLE)
                views.setTextViewText(R.id.tv_schedule_empty, "Hôm nay trống lịch theo nguồn đã chọn.\nChạm để thêm lịch mới.")
                views.setOnClickPendingIntent(R.id.tv_schedule_empty, quickAddPi)
            } else {
                views.setViewVisibility(R.id.lv_schedule, View.VISIBLE)
                views.setViewVisibility(R.id.tv_schedule_empty, View.GONE)

                val serviceIntent = Intent(context, TodayScheduleRemoteViewsService::class.java).apply {
                    putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)
                    data = Uri.parse(toUri(Intent.URI_INTENT_SCHEME))
                }
                views.setRemoteAdapter(R.id.lv_schedule, serviceIntent)
                views.setEmptyView(R.id.lv_schedule, R.id.tv_schedule_empty)
                views.setPendingIntentTemplate(
                    R.id.lv_schedule,
                    WidgetUpdater.createQuickActionTemplatePendingIntent(context, 2300 + appWidgetId)
                )
            }

            appWidgetManager.updateAppWidget(appWidgetId, views)
            appWidgetManager.notifyAppWidgetViewDataChanged(appWidgetId, R.id.lv_schedule)
        }
    }
}
