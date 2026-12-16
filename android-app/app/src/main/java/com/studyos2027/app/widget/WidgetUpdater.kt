package com.studyos2027.app.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import com.studyos2027.app.data.ScheduleTimelineItem
import com.studyos2027.app.ui.WidgetQuickActionActivity
import java.time.LocalDate
import java.time.temporal.ChronoUnit

enum class WidgetSizeTier {
    SMALL,   // ~2x2
    MEDIUM,  // ~4x2
    LARGE    // ~4x4+
}

object WidgetUpdater {

    const val EXTRA_QUICK_MODE = "extra_mode"
    const val MODE_ITEM_DETAIL = "ITEM_DETAIL"
    const val MODE_QUICK_ADD = "QUICK_ADD"
    const val MODE_DAY_OVERVIEW = "DAY_OVERVIEW"

    const val EXTRA_WIDGET_ID = "extra_widget_id"
    const val EXTRA_ISO_DATE = "extra_iso_date"
    const val EXTRA_ITEM_UID = "extra_item_uid"
    const val EXTRA_SOURCE = "extra_source"
    const val EXTRA_PERIOD_IDS = "extra_period_ids"
    const val EXTRA_TARGET_ID = "extra_target_id"

    fun updateAllWidgets(context: Context) {
        val appContext = context.applicationContext
        val mgr = AppWidgetManager.getInstance(appContext)

        val goalIds = mgr.getAppWidgetIds(ComponentName(appContext, TodayGoalsWidgetProvider::class.java))
        for (id in goalIds) TodayGoalsWidgetProvider.updateWidget(appContext, mgr, id)

        val schedIds = mgr.getAppWidgetIds(ComponentName(appContext, TodayScheduleWidgetProvider::class.java))
        for (id in schedIds) TodayScheduleWidgetProvider.updateWidget(appContext, mgr, id)

        val weekIds = mgr.getAppWidgetIds(ComponentName(appContext, WeekScheduleWidgetProvider::class.java))
        for (id in weekIds) WeekScheduleWidgetProvider.updateWidget(appContext, mgr, id)

        val dashIds = mgr.getAppWidgetIds(ComponentName(appContext, DashboardWidgetProvider::class.java))
        for (id in dashIds) DashboardWidgetProvider.updateWidget(appContext, mgr, id)
    }

    fun resolveSizeTier(options: Bundle?): WidgetSizeTier {
        val minW = options?.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250) ?: 250
        val minH = options?.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 180) ?: 180
        return when {
            minH >= 200 -> WidgetSizeTier.LARGE
            minW >= 210 -> WidgetSizeTier.MEDIUM
            else -> WidgetSizeTier.SMALL
        }
    }

    fun bgAlphaInt(alphaPercent: Int): Int {
        return ((alphaPercent.coerceIn(80, 100) / 100f) * 255f).toInt().coerceIn(204, 255)
    }

    fun parseColorSafe(hex: String, fallback: Int): Int {
        if (hex.isBlank()) return fallback
        return try {
            Color.parseColor(hex)
        } catch (_: Exception) {
            fallback
        }
    }

    fun daysUntilLabel(targetIso: String, todayIso: String): String {
        return try {
            val t = LocalDate.parse(targetIso)
            val n = LocalDate.parse(todayIso)
            val diff = ChronoUnit.DAYS.between(n, t)
            if (diff >= 0) "$diff ngày" else "Đã qua"
        } catch (_: Exception) {
            "-- ngày"
        }
    }

    fun formatShortDate(isoDate: String): String {
        return try {
            val d = LocalDate.parse(isoDate)
            "%02d/%02d".format(d.dayOfMonth, d.monthValue)
        } catch (_: Exception) {
            isoDate
        }
    }

    fun mutableBroadcastFlags(): Int {
        return PendingIntent.FLAG_UPDATE_CURRENT or
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) PendingIntent.FLAG_MUTABLE else 0
    }

    fun mutableActivityFlags(): Int {
        return PendingIntent.FLAG_UPDATE_CURRENT or
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) PendingIntent.FLAG_MUTABLE else 0
    }

    fun createQuickActionTemplatePendingIntent(context: Context, requestCode: Int): PendingIntent {
        val intent = Intent(context, WidgetQuickActionActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        return PendingIntent.getActivity(context, requestCode, intent, mutableActivityFlags())
    }

    fun createQuickAddPendingIntent(
        context: Context,
        requestCode: Int,
        appWidgetId: Int,
        isoDate: String
    ): PendingIntent {
        val intent = Intent(context, WidgetQuickActionActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra(EXTRA_QUICK_MODE, MODE_QUICK_ADD)
            putExtra(EXTRA_WIDGET_ID, appWidgetId)
            putExtra(EXTRA_ISO_DATE, isoDate)
        }
        return PendingIntent.getActivity(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    fun createDayOverviewPendingIntent(
        context: Context,
        requestCode: Int,
        appWidgetId: Int,
        isoDate: String
    ): PendingIntent {
        val intent = Intent(context, WidgetQuickActionActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtras(createWeekDayOverviewFillInIntent(appWidgetId, isoDate))
        }
        return PendingIntent.getActivity(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    fun createScheduleItemPendingIntent(
        context: Context,
        requestCode: Int,
        appWidgetId: Int,
        item: ScheduleTimelineItem
    ): PendingIntent {
        val intent = Intent(context, WidgetQuickActionActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtras(createScheduleItemFillInIntent(appWidgetId, item))
        }
        return PendingIntent.getActivity(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    fun createWeekQuickAddPendingIntent(
        context: Context,
        requestCode: Int,
        appWidgetId: Int,
        isoDate: String
    ): PendingIntent = createQuickAddPendingIntent(context, requestCode, appWidgetId, isoDate)

    fun createWeekDayOverviewPendingIntent(
        context: Context,
        requestCode: Int,
        appWidgetId: Int,
        isoDate: String
    ): PendingIntent = createDayOverviewPendingIntent(context, requestCode, appWidgetId, isoDate)

    fun createWeekItemPendingIntent(
        context: Context,
        requestCode: Int,
        appWidgetId: Int,
        pill: WeekPillCell
    ): PendingIntent {
        val intent = Intent(context, WidgetQuickActionActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtras(createWeekItemFillInIntent(appWidgetId, pill))
        }
        return PendingIntent.getActivity(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    fun createWeekDayOverviewFillInIntent(appWidgetId: Int, isoDate: String): Intent {
        return Intent().apply {
            putExtra(EXTRA_QUICK_MODE, MODE_DAY_OVERVIEW)
            putExtra(EXTRA_WIDGET_ID, appWidgetId)
            putExtra(EXTRA_ISO_DATE, isoDate)
        }
    }

    fun createWeekItemFillInIntent(appWidgetId: Int, pill: WeekPillCell): Intent {
        return Intent().apply {
            putExtra(EXTRA_QUICK_MODE, MODE_ITEM_DETAIL)
            putExtra(EXTRA_WIDGET_ID, appWidgetId)
            putExtra(EXTRA_ISO_DATE, pill.isoDate)
            putExtra(EXTRA_ITEM_UID, pill.uid)
            putExtra(EXTRA_SOURCE, pill.source.name)
            putStringArrayListExtra(EXTRA_PERIOD_IDS, ArrayList(pill.groupedPeriodIds))
            putExtra(EXTRA_TARGET_ID, pill.rawId)
        }
    }

    fun createScheduleItemFillInIntent(appWidgetId: Int, item: ScheduleTimelineItem): Intent {
        return Intent().apply {
            putExtra(EXTRA_QUICK_MODE, MODE_ITEM_DETAIL)
            putExtra(EXTRA_WIDGET_ID, appWidgetId)
            putExtra(EXTRA_ISO_DATE, item.isoDate)
            putExtra(EXTRA_ITEM_UID, item.uid)
            putExtra(EXTRA_SOURCE, item.source.name)
            putStringArrayListExtra(EXTRA_PERIOD_IDS, ArrayList(item.groupedPeriodIds))
            putExtra(EXTRA_TARGET_ID, item.rawId)
        }
    }
}
