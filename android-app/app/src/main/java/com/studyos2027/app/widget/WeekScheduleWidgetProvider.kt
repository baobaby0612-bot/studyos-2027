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
import com.studyos2027.app.data.SnapshotRepository
import com.studyos2027.app.ui.DeepLinkHelper
import com.studyos2027.app.ui.MainActivity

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
        fun updateWidget(context: Context, appWidgetManager: AppWidgetManager, appWidgetId: Int) {
            val repo = SnapshotRepository(context)
            val snapshot = repo.loadCachedSnapshot()
            val config = repo.getWidgetConfig(appWidgetId, snapshot)

            val views = RemoteViews(context.packageName, R.layout.widget_week_schedule)
            views.setInt(R.id.widget_bg_image, "setImageAlpha", WidgetUpdater.bgAlphaInt(config.bgAlphaPercent))

            val openWeekPi = DeepLinkHelper.createWebPendingIntent(context, 3000 + appWidgetId, "?tab=calendar&view=week")
            views.setOnClickPendingIntent(R.id.tv_week_header, openWeekPi)

            val refreshIntent = Intent(context, WidgetActionReceiver::class.java).apply {
                action = WidgetActionReceiver.ACTION_REFRESH_WIDGETS
            }
            val refreshPi = PendingIntent.getBroadcast(
                context,
                3100 + appWidgetId,
                refreshIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.btn_refresh, refreshPi)

            if (!repo.isPaired()) {
                views.setViewVisibility(R.id.lv_week, View.GONE)
                views.setViewVisibility(R.id.tv_week_empty, View.VISIBLE)
                val pairPi = PendingIntent.getActivity(
                    context,
                    3200 + appWidgetId,
                    Intent(context, MainActivity::class.java),
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
                views.setOnClickPendingIntent(R.id.tv_week_empty, pairPi)
            } else {
                views.setViewVisibility(R.id.lv_week, View.VISIBLE)
                views.setViewVisibility(R.id.tv_week_empty, View.GONE)

                val serviceIntent = Intent(context, WeekScheduleRemoteViewsService::class.java).apply {
                    putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)
                    data = Uri.parse(toUri(Intent.URI_INTENT_SCHEME))
                }
                views.setRemoteAdapter(R.id.lv_week, serviceIntent)
                views.setEmptyView(R.id.lv_week, R.id.tv_week_empty)
                views.setPendingIntentTemplate(
                    R.id.lv_week,
                    WidgetUpdater.createWebTemplatePendingIntent(context, 3300 + appWidgetId)
                )
            }

            appWidgetManager.updateAppWidget(appWidgetId, views)
            appWidgetManager.notifyAppWidgetViewDataChanged(appWidgetId, R.id.lv_week)
        }
    }
}
