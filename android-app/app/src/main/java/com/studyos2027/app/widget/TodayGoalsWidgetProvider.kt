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
import java.time.LocalDate

class TodayGoalsWidgetProvider : AppWidgetProvider() {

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
            val options = appWidgetManager.getAppWidgetOptions(appWidgetId)
            val tier = WidgetUpdater.resolveSizeTier(options)

            val todayIso = LocalDate.now().toString()
            val goals = snapshot.goalsByDate[todayIso].orEmpty().filter { it.text.isNotBlank() }
            val doneCount = goals.count { it.done }

            val views = RemoteViews(context.packageName, R.layout.widget_today_goals)
            views.setInt(R.id.widget_bg_image, "setImageAlpha", WidgetUpdater.bgAlphaInt(config.bgAlphaPercent))

            val titleText = if (tier == WidgetSizeTier.SMALL) {
                "🎯 $doneCount/${goals.size}"
            } else {
                "🎯 Mục tiêu ($doneCount/${goals.size})"
            }
            views.setTextViewText(R.id.tv_goals_title, titleText)

            val openTodayPi = DeepLinkHelper.createWebPendingIntent(context, 1000 + appWidgetId, "?tab=today")
            views.setOnClickPendingIntent(R.id.tv_goals_title, openTodayPi)
            views.setOnClickPendingIntent(R.id.btn_add_goal, openTodayPi)

            val refreshIntent = Intent(context, WidgetActionReceiver::class.java).apply {
                action = WidgetActionReceiver.ACTION_REFRESH_WIDGETS
            }
            val refreshPi = PendingIntent.getBroadcast(
                context,
                1100 + appWidgetId,
                refreshIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.btn_refresh, refreshPi)

            if (!repo.isPaired()) {
                views.setViewVisibility(R.id.lv_goals, View.GONE)
                views.setViewVisibility(R.id.tv_goals_empty, View.VISIBLE)
                views.setTextViewText(R.id.tv_goals_empty, "Chưa ghép nối tài khoản.\nChạm để mở StudyOS Android.")
                val pairPi = PendingIntent.getActivity(
                    context,
                    1200 + appWidgetId,
                    Intent(context, MainActivity::class.java),
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
                views.setOnClickPendingIntent(R.id.tv_goals_empty, pairPi)
            } else if (goals.isEmpty()) {
                views.setViewVisibility(R.id.lv_goals, View.GONE)
                views.setViewVisibility(R.id.tv_goals_empty, View.VISIBLE)
                views.setTextViewText(R.id.tv_goals_empty, "Chưa có mục tiêu hôm nay.\nChạm + để thêm trên StudyOS.")
                views.setOnClickPendingIntent(R.id.tv_goals_empty, openTodayPi)
            } else {
                views.setViewVisibility(R.id.lv_goals, View.VISIBLE)
                views.setViewVisibility(R.id.tv_goals_empty, View.GONE)

                val serviceIntent = Intent(context, TodayGoalsRemoteViewsService::class.java).apply {
                    putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)
                    data = Uri.parse(toUri(Intent.URI_INTENT_SCHEME))
                }
                views.setRemoteAdapter(R.id.lv_goals, serviceIntent)
                views.setEmptyView(R.id.lv_goals, R.id.tv_goals_empty)

                val templateIntent = Intent(context, WidgetActionReceiver::class.java).apply {
                    action = WidgetActionReceiver.ACTION_TOGGLE_GOAL
                }
                val templatePi = PendingIntent.getBroadcast(
                    context,
                    1300 + appWidgetId,
                    templateIntent,
                    WidgetUpdater.mutableBroadcastFlags()
                )
                views.setPendingIntentTemplate(R.id.lv_goals, templatePi)
            }

            appWidgetManager.updateAppWidget(appWidgetId, views)
            appWidgetManager.notifyAppWidgetViewDataChanged(appWidgetId, R.id.lv_goals)
        }
    }
}
