package com.studyos2027.app.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Paint
import android.os.Bundle
import android.view.View
import android.widget.RemoteViews
import com.studyos2027.app.R
import com.studyos2027.app.data.GoalItem
import com.studyos2027.app.data.ScheduleFilter
import com.studyos2027.app.data.ScheduleTimelineBuilder
import com.studyos2027.app.data.SnapshotRepository
import com.studyos2027.app.data.WidgetConfig
import com.studyos2027.app.data.WidgetSnapshot
import com.studyos2027.app.ui.DeepLinkHelper
import com.studyos2027.app.ui.MainActivity
import com.studyos2027.app.ui.WidgetConfigActivity
import java.time.LocalDate
import java.time.LocalTime

class DashboardWidgetProvider : AppWidgetProvider() {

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
            val views = RemoteViews(context.packageName, R.layout.widget_dashboard)
            views.setInt(R.id.widget_bg_image, "setImageAlpha", WidgetUpdater.bgAlphaInt(config.bgAlphaPercent))
            views.setTextViewText(R.id.tv_dash_date, WidgetUpdater.formatShortDate(todayIso))
            views.setTextViewText(
                R.id.tv_dash_title,
                if (tier == WidgetSizeTier.SMALL) "🧩 StudyOS" else "🧩 StudyOS 2027"
            )

            val openTodayPi = DeepLinkHelper.createWebPendingIntent(context, 4000 + appWidgetId, "?tab=today")
            views.setOnClickPendingIntent(R.id.tv_dash_title, openTodayPi)
            views.setOnClickPendingIntent(R.id.tv_dash_date, openTodayPi)

            val refreshIntent = Intent(context, WidgetActionReceiver::class.java).apply {
                action = WidgetActionReceiver.ACTION_REFRESH_WIDGETS
            }
            val refreshPi = PendingIntent.getBroadcast(
                context,
                4100 + appWidgetId,
                refreshIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.btn_refresh, refreshPi)

            val cfgIntent = Intent(context, WidgetConfigActivity::class.java).apply {
                putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            }
            val cfgPi = PendingIntent.getActivity(
                context,
                4200 + appWidgetId,
                cfgIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.btn_dash_config, cfgPi)

            views.removeAllViews(R.id.dash_vertical_wrap)
            views.removeAllViews(R.id.dash_col_left)
            views.removeAllViews(R.id.dash_col_right)

            if (!repo.isPaired()) {
                views.setViewVisibility(R.id.dash_vertical_wrap, View.VISIBLE)
                views.setViewVisibility(R.id.dash_two_col_wrap, View.GONE)
                val emptyBox = RemoteViews(context.packageName, R.layout.widget_dash_journal_row)
                emptyBox.setTextViewText(R.id.tv_dash_journal_status, "Chạm để ghép nối tài khoản StudyOS")
                emptyBox.setTextViewText(R.id.tv_dash_journal_streak, "🔗")
                val pairPi = PendingIntent.getActivity(
                    context,
                    4300 + appWidgetId,
                    Intent(context, MainActivity::class.java),
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
                emptyBox.setOnClickPendingIntent(R.id.dash_journal_box, pairPi)
                views.addView(R.id.dash_vertical_wrap, emptyBox)
                appWidgetManager.updateAppWidget(appWidgetId, views)
                return
            }

            val mods = config.dashboardModules
            when (tier) {
                WidgetSizeTier.MEDIUM -> {
                    views.setViewVisibility(R.id.dash_vertical_wrap, View.GONE)
                    views.setViewVisibility(R.id.dash_two_col_wrap, View.VISIBLE)

                    // Left column: countdown + journal
                    if ("countdown" in mods) {
                        views.addView(R.id.dash_col_left, buildCountdownBlock(context, appWidgetId, snapshot, todayIso))
                    }
                    if ("journal" in mods) {
                        views.addView(R.id.dash_col_left, buildJournalBlock(context, appWidgetId, snapshot, todayIso))
                    }

                    // Right column: goals (max 2-3) or schedule
                    if ("goals" in mods) {
                        views.addView(R.id.dash_col_right, buildGoalsBlock(context, appWidgetId, snapshot, todayIso, maxItems = 3))
                    } else if ("schedule" in mods) {
                        views.addView(R.id.dash_col_right, buildScheduleBlock(context, appWidgetId, snapshot, config, todayIso, maxItems = 3))
                    }
                    // If countdown & journal both disabled, put schedule in left column
                    if ("countdown" !in mods && "journal" !in mods && "schedule" in mods) {
                        views.addView(R.id.dash_col_left, buildScheduleBlock(context, appWidgetId, snapshot, config, todayIso, maxItems = 3))
                    }
                }
                WidgetSizeTier.SMALL -> {
                    views.setViewVisibility(R.id.dash_vertical_wrap, View.VISIBLE)
                    views.setViewVisibility(R.id.dash_two_col_wrap, View.GONE)

                    // Compact 2x2: up to 2 highest-priority enabled blocks
                    var added = 0
                    if ("countdown" in mods && added < 2) {
                        views.addView(R.id.dash_vertical_wrap, buildCountdownBlock(context, appWidgetId, snapshot, todayIso))
                        added++
                    }
                    if ("goals" in mods && added < 2) {
                        views.addView(R.id.dash_vertical_wrap, buildGoalsBlock(context, appWidgetId, snapshot, todayIso, maxItems = 2))
                        added++
                    }
                    if ("schedule" in mods && added < 2) {
                        views.addView(R.id.dash_vertical_wrap, buildScheduleBlock(context, appWidgetId, snapshot, config, todayIso, maxItems = 2))
                        added++
                    }
                    if ("journal" in mods && added < 2) {
                        views.addView(R.id.dash_vertical_wrap, buildJournalBlock(context, appWidgetId, snapshot, todayIso))
                    }
                }
                WidgetSizeTier.LARGE -> {
                    views.setViewVisibility(R.id.dash_vertical_wrap, View.VISIBLE)
                    views.setViewVisibility(R.id.dash_two_col_wrap, View.GONE)

                    if ("countdown" in mods) {
                        views.addView(R.id.dash_vertical_wrap, buildCountdownBlock(context, appWidgetId, snapshot, todayIso))
                    }
                    if ("goals" in mods) {
                        views.addView(R.id.dash_vertical_wrap, buildGoalsBlock(context, appWidgetId, snapshot, todayIso, maxItems = 4))
                    }
                    if ("schedule" in mods) {
                        views.addView(R.id.dash_vertical_wrap, buildScheduleBlock(context, appWidgetId, snapshot, config, todayIso, maxItems = 4))
                    }
                    if ("journal" in mods) {
                        views.addView(R.id.dash_vertical_wrap, buildJournalBlock(context, appWidgetId, snapshot, todayIso))
                    }
                }
            }

            appWidgetManager.updateAppWidget(appWidgetId, views)
        }

        private fun buildCountdownBlock(
            context: Context,
            appWidgetId: Int,
            snapshot: WidgetSnapshot,
            todayIso: String
        ): RemoteViews {
            val block = RemoteViews(context.packageName, R.layout.widget_dash_countdown_row)
            block.setTextViewText(R.id.tv_cd_hsg_days, WidgetUpdater.daysUntilLabel(snapshot.countdowns.hsgDate, todayIso))
            block.setTextViewText(R.id.tv_cd_thpt_days, WidgetUpdater.daysUntilLabel(snapshot.countdowns.thptDate, todayIso))
            val pi = DeepLinkHelper.createWebPendingIntent(context, 4400 + appWidgetId, "?tab=today")
            block.setOnClickPendingIntent(R.id.pill_hsg, pi)
            block.setOnClickPendingIntent(R.id.pill_thpt, pi)
            return block
        }

        private fun buildGoalsBlock(
            context: Context,
            appWidgetId: Int,
            snapshot: WidgetSnapshot,
            todayIso: String,
            maxItems: Int
        ): RemoteViews {
            val card = RemoteViews(context.packageName, R.layout.widget_dash_section_card)
            val raw = snapshot.goalsByDate[todayIso].orEmpty()
            val indexed = raw.mapIndexedNotNull { idx, g -> if (g.text.isBlank()) null else idx to g }
            val doneCount = indexed.count { it.second.done }
            card.setTextViewText(R.id.tv_dash_card_title, "🎯 Mục tiêu ($doneCount/${indexed.size})")

            val openTodayPi = DeepLinkHelper.createWebPendingIntent(context, 4500 + appWidgetId, "?tab=today")
            card.setOnClickPendingIntent(R.id.tv_dash_card_title, openTodayPi)

            if (indexed.isEmpty()) {
                val row = RemoteViews(context.packageName, R.layout.widget_dash_sched_row)
                row.setTextViewText(R.id.tv_dash_sched_time, "•")
                row.setTextViewText(R.id.tv_dash_sched_title, "Chưa đặt mục tiêu hôm nay")
                row.setOnClickPendingIntent(R.id.dash_sched_row, openTodayPi)
                card.addView(R.id.dash_card_items, row)
            } else {
                indexed.take(maxItems).forEachIndexed { pos, (origIdx, goal) ->
                    card.addView(
                        R.id.dash_card_items,
                        buildGoalItemRow(context, appWidgetId, todayIso, origIdx, pos, goal, openTodayPi)
                    )
                }
            }
            return card
        }

        private fun buildGoalItemRow(
            context: Context,
            appWidgetId: Int,
            todayIso: String,
            originalIndex: Int,
            rowPosition: Int,
            goal: GoalItem,
            openTodayPi: PendingIntent
        ): RemoteViews {
            val row = RemoteViews(context.packageName, R.layout.widget_dash_goal_row)
            row.setTextViewText(R.id.tv_dash_goal_text, goal.text)
            if (goal.done) {
                row.setInt(R.id.tv_dash_goal_check, "setBackgroundResource", R.drawable.widget_check_checked)
                row.setTextViewText(R.id.tv_dash_goal_check, "✓")
                row.setTextColor(R.id.tv_dash_goal_text, Color.parseColor("#8A90A2"))
                row.setInt(R.id.tv_dash_goal_text, "setPaintFlags", Paint.STRIKE_THRU_TEXT_FLAG or Paint.ANTI_ALIAS_FLAG)
            } else {
                row.setInt(R.id.tv_dash_goal_check, "setBackgroundResource", R.drawable.widget_check_unchecked)
                row.setTextViewText(R.id.tv_dash_goal_check, "")
                row.setTextColor(R.id.tv_dash_goal_text, Color.parseColor("#F3F4F8"))
                row.setInt(R.id.tv_dash_goal_text, "setPaintFlags", Paint.ANTI_ALIAS_FLAG)
            }

            val toggleIntent = Intent(context, WidgetActionReceiver::class.java).apply {
                action = WidgetActionReceiver.ACTION_TOGGLE_GOAL
                putExtra(WidgetActionReceiver.EXTRA_ISO_DATE, todayIso)
                putExtra(WidgetActionReceiver.EXTRA_GOAL_ID, goal.id)
                putExtra(WidgetActionReceiver.EXTRA_GOAL_INDEX, originalIndex)
            }
            val togglePi = PendingIntent.getBroadcast(
                context,
                50_000 + appWidgetId * 20 + rowPosition,
                toggleIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            row.setOnClickPendingIntent(R.id.dash_goal_check_hit, togglePi)
            row.setOnClickPendingIntent(R.id.tv_dash_goal_text, openTodayPi)
            return row
        }

        private fun buildScheduleBlock(
            context: Context,
            appWidgetId: Int,
            snapshot: WidgetSnapshot,
            config: WidgetConfig,
            todayIso: String,
            maxItems: Int
        ): RemoteViews {
            val card = RemoteViews(context.packageName, R.layout.widget_dash_section_card)
            val now = LocalTime.now()
            val nowMin = now.hour * 60 + now.minute
            val filter = ScheduleFilter(
                showSchoolTkb = config.showSchoolTkb,
                showFixedTkb = config.showFixedTkb,
                showTasks = config.showTasks
            )
            val allItems = ScheduleTimelineBuilder.buildScheduleItemsForDate(snapshot, todayIso, filter, nowMin)
            val activeOrUpcoming = allItems.filter { it.endMin > nowMin && !it.isDone }
            val shown = (if (activeOrUpcoming.isNotEmpty()) activeOrUpcoming else allItems).take(maxItems)

            card.setTextViewText(R.id.tv_dash_card_title, "📅 Lịch sắp tới (${allItems.size})")
            val dayOverviewPi = WidgetUpdater.createDayOverviewPendingIntent(
                context,
                4600 + appWidgetId,
                appWidgetId,
                todayIso
            )
            card.setOnClickPendingIntent(R.id.tv_dash_card_title, dayOverviewPi)

            val quickAddPi = WidgetUpdater.createQuickAddPendingIntent(
                context,
                4650 + appWidgetId,
                appWidgetId,
                todayIso
            )
            card.setViewVisibility(R.id.btn_dash_card_add, View.VISIBLE)
            card.setOnClickPendingIntent(R.id.btn_dash_card_add, quickAddPi)

            if (shown.isEmpty()) {
                val row = RemoteViews(context.packageName, R.layout.widget_dash_sched_row)
                row.setTextViewText(R.id.tv_dash_sched_time, "+")
                row.setTextViewText(R.id.tv_dash_sched_title, "Trống lịch · Chạm thêm nhanh")
                row.setOnClickPendingIntent(R.id.dash_sched_row, quickAddPi)
                card.addView(R.id.dash_card_items, row)
            } else {
                shown.forEachIndexed { idx, item ->
                    val row = RemoteViews(context.packageName, R.layout.widget_dash_sched_row)
                    row.setTextViewText(R.id.tv_dash_sched_time, ScheduleTimelineBuilder.formatMinHHMM(item.startMin))
                    row.setTextViewText(R.id.tv_dash_sched_title, item.title)
                    row.setTextColor(
                        R.id.tv_dash_sched_time,
                        if (item.isOngoing) Color.parseColor("#6EE7B7") else Color.parseColor("#9F85F7")
                    )
                    row.setOnClickPendingIntent(
                        R.id.dash_sched_row,
                        WidgetUpdater.createScheduleItemPendingIntent(
                            context = context,
                            requestCode = 60_000 + appWidgetId * 20 + idx,
                            appWidgetId = appWidgetId,
                            item = item
                        )
                    )
                    card.addView(R.id.dash_card_items, row)
                }
            }
            return card
        }

        private fun buildJournalBlock(
            context: Context,
            appWidgetId: Int,
            snapshot: WidgetSnapshot,
            todayIso: String
        ): RemoteViews {
            val row = RemoteViews(context.packageName, R.layout.widget_dash_journal_row)
            val written = snapshot.journal.writtenDates.contains(todayIso)
            val statusText = if (written) {
                "📔 Nhật ký: Đã viết ✓"
            } else {
                "📔 Nhật ký: Nhắc ${snapshot.journal.reminderTime}"
            }
            row.setTextViewText(R.id.tv_dash_journal_status, statusText)
            row.setTextColor(
                R.id.tv_dash_journal_status,
                if (written) Color.parseColor("#6EE7B7") else Color.parseColor("#F3F4F8")
            )
            row.setTextViewText(R.id.tv_dash_journal_streak, "🔥 ${snapshot.journal.streak}")

            val openJournalPi = DeepLinkHelper.createWebPendingIntent(
                context,
                4700 + appWidgetId,
                "?tab=journal&date=$todayIso"
            )
            row.setOnClickPendingIntent(R.id.dash_journal_box, openJournalPi)
            return row
        }
    }
}
