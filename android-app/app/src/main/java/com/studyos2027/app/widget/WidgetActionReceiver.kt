package com.studyos2027.app.widget

import android.appwidget.AppWidgetManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.studyos2027.app.data.ScheduleSource
import com.studyos2027.app.data.SnapshotRepository
import com.studyos2027.app.data.WidgetSyncWorker
import com.studyos2027.app.ui.DeepLinkHelper
import com.studyos2027.app.ui.MainActivity
import java.time.LocalDate

class WidgetActionReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        val action = intent.action ?: return
        val opType = intent.getStringExtra(EXTRA_ROW_OP).orEmpty()

        if (action == ACTION_OPEN_WEB || opType == OP_OPEN_WEB) {
            val path = intent.getStringExtra(DeepLinkHelper.EXTRA_WEB_PATH).orEmpty()
            val launchIntent = Intent(context, MainActivity::class.java).apply {
                putExtra(DeepLinkHelper.EXTRA_WEB_PATH, path)
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
            }
            context.startActivity(launchIntent)
            return
        }

        if (action == ACTION_REFRESH_WIDGETS) {
            WidgetUpdater.updateAllWidgets(context)
            WidgetSyncWorker.enqueueImmediateSync(context)
            return
        }

        if (action == ACTION_WEEK_PREV || action == ACTION_WEEK_NEXT || action == ACTION_WEEK_TODAY) {
            val appWidgetId = intent.getIntExtra(
                AppWidgetManager.EXTRA_APPWIDGET_ID,
                AppWidgetManager.INVALID_APPWIDGET_ID
            )
            if (appWidgetId == AppWidgetManager.INVALID_APPWIDGET_ID) return
            val repo = SnapshotRepository(context)
            when (action) {
                ACTION_WEEK_PREV -> repo.shiftWeekOffset(appWidgetId, -1)
                ACTION_WEEK_NEXT -> repo.shiftWeekOffset(appWidgetId, +1)
                ACTION_WEEK_TODAY -> repo.resetWeekOffset(appWidgetId)
            }
            WeekScheduleWidgetProvider.updateWidget(context, AppWidgetManager.getInstance(context), appWidgetId)
            return
        }

        if (action == ACTION_TOGGLE_LAYER) {
            val appWidgetId = intent.getIntExtra(
                AppWidgetManager.EXTRA_APPWIDGET_ID,
                AppWidgetManager.INVALID_APPWIDGET_ID
            )
            val layerRaw = intent.getStringExtra(EXTRA_LAYER).orEmpty().trim()
            if (appWidgetId == AppWidgetManager.INVALID_APPWIDGET_ID || layerRaw.isEmpty()) return
            val layer = try {
                ScheduleSource.valueOf(layerRaw.uppercase())
            } catch (_: Exception) {
                null
            } ?: return
            val repo = SnapshotRepository(context)
            repo.toggleWidgetLayer(appWidgetId, layer)
            WeekScheduleWidgetProvider.updateWidget(context, AppWidgetManager.getInstance(context), appWidgetId)
            return
        }

        if (action == ACTION_TOGGLE_GOAL || opType == OP_TOGGLE_GOAL) {
            val isoDate = intent.getStringExtra(EXTRA_ISO_DATE).orEmpty().ifEmpty { LocalDate.now().toString() }
            val goalId = intent.getStringExtra(EXTRA_GOAL_ID).orEmpty()
            val goalIndex = intent.getIntExtra(EXTRA_GOAL_INDEX, -1)
            if (goalIndex >= 0 || goalId.isNotEmpty()) {
                val repo = SnapshotRepository(context)
                val changed = repo.toggleGoalOptimistic(isoDate, goalId, goalIndex)
                if (changed) {
                    WidgetUpdater.updateAllWidgets(context)
                    WidgetSyncWorker.enqueueImmediateSync(context)
                }
            }
        }
    }

    companion object {
        const val ACTION_TOGGLE_GOAL = "com.studyos2027.app.ACTION_TOGGLE_GOAL"
        const val ACTION_REFRESH_WIDGETS = "com.studyos2027.app.ACTION_REFRESH_WIDGETS"
        const val ACTION_OPEN_WEB = "com.studyos2027.app.ACTION_OPEN_WEB"

        const val ACTION_WEEK_PREV = "com.studyos2027.app.ACTION_WEEK_PREV"
        const val ACTION_WEEK_NEXT = "com.studyos2027.app.ACTION_WEEK_NEXT"
        const val ACTION_WEEK_TODAY = "com.studyos2027.app.ACTION_WEEK_TODAY"
        const val ACTION_TOGGLE_LAYER = "com.studyos2027.app.ACTION_TOGGLE_LAYER"

        const val EXTRA_ROW_OP = "extra_row_op"
        const val OP_TOGGLE_GOAL = "toggle_goal"
        const val OP_OPEN_WEB = "open_web"

        const val EXTRA_ISO_DATE = "extra_iso_date"
        const val EXTRA_GOAL_ID = "extra_goal_id"
        const val EXTRA_GOAL_INDEX = "extra_goal_index"
        const val EXTRA_LAYER = "extra_layer"
    }
}
