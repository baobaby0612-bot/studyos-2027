package com.studyos2027.app.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import com.studyos2027.app.ui.WebLauncherActivity
import java.time.LocalDate
import java.time.temporal.ChronoUnit

enum class WidgetSizeTier {
    SMALL,   // ~2x2
    MEDIUM,  // ~4x2
    LARGE    // ~4x4+
}

object WidgetUpdater {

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

    fun createWebTemplatePendingIntent(context: Context, requestCode: Int): PendingIntent {
        val intent = Intent(context, WebLauncherActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        return PendingIntent.getActivity(context, requestCode, intent, mutableActivityFlags())
    }
}
