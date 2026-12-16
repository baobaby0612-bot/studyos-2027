package com.studyos2027.app.widget

import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Paint
import android.view.View
import android.widget.RemoteViews
import android.widget.RemoteViewsService
import com.studyos2027.app.R
import com.studyos2027.app.data.GoalItem
import com.studyos2027.app.data.SnapshotRepository
import com.studyos2027.app.ui.DeepLinkHelper
import java.time.LocalDate

class TodayGoalsRemoteViewsService : RemoteViewsService() {
    override fun onGetViewFactory(intent: Intent): RemoteViewsFactory {
        return GoalsFactory(applicationContext)
    }

    private data class IndexedGoal(val originalIndex: Int, val goal: GoalItem)

    private class GoalsFactory(private val context: Context) : RemoteViewsFactory {
        private var items: List<IndexedGoal> = emptyList()
        private var todayIso: String = LocalDate.now().toString()

        override fun onCreate() {}

        override fun onDataSetChanged() {
            todayIso = LocalDate.now().toString()
            val snapshot = SnapshotRepository(context).loadCachedSnapshot()
            val raw = snapshot.goalsByDate[todayIso].orEmpty()
            items = raw.mapIndexedNotNull { idx, goal ->
                if (goal.text.isBlank()) null else IndexedGoal(idx, goal)
            }.take(8)
        }

        override fun onDestroy() {
            items = emptyList()
        }

        override fun getCount(): Int = items.size

        override fun getViewAt(position: Int): RemoteViews {
            val row = RemoteViews(context.packageName, R.layout.widget_goal_row)
            val entry = items.getOrNull(position) ?: return row
            val goal = entry.goal

            row.setTextViewText(R.id.tv_goal_text, goal.text)
            if (goal.done) {
                row.setInt(R.id.tv_goal_check, "setBackgroundResource", R.drawable.widget_check_checked)
                row.setTextViewText(R.id.tv_goal_check, "✓")
                row.setTextColor(R.id.tv_goal_text, Color.parseColor("#8A90A2"))
                row.setInt(R.id.tv_goal_text, "setPaintFlags", Paint.STRIKE_THRU_TEXT_FLAG or Paint.ANTI_ALIAS_FLAG)
            } else {
                row.setInt(R.id.tv_goal_check, "setBackgroundResource", R.drawable.widget_check_unchecked)
                row.setTextViewText(R.id.tv_goal_check, "")
                row.setTextColor(R.id.tv_goal_text, Color.parseColor("#F3F4F8"))
                row.setInt(R.id.tv_goal_text, "setPaintFlags", Paint.ANTI_ALIAS_FLAG)
            }

            if (goal.linkLabel.isNotBlank()) {
                row.setViewVisibility(R.id.tv_goal_link, View.VISIBLE)
                row.setTextViewText(R.id.tv_goal_link, goal.linkLabel)
            } else {
                row.setViewVisibility(R.id.tv_goal_link, View.GONE)
            }

            if (goal.subjectColor.isNotBlank()) {
                row.setViewVisibility(R.id.iv_goal_dot, View.VISIBLE)
                val c = WidgetUpdater.parseColorSafe(goal.subjectColor, Color.parseColor("#9F85F7"))
                row.setInt(R.id.iv_goal_dot, "setColorFilter", c)
            } else {
                row.setViewVisibility(R.id.iv_goal_dot, View.GONE)
            }

            val toggleFill = Intent().apply {
                putExtra(WidgetActionReceiver.EXTRA_ROW_OP, WidgetActionReceiver.OP_TOGGLE_GOAL)
                putExtra(WidgetActionReceiver.EXTRA_ISO_DATE, todayIso)
                putExtra(WidgetActionReceiver.EXTRA_GOAL_ID, goal.id)
                putExtra(WidgetActionReceiver.EXTRA_GOAL_INDEX, entry.originalIndex)
            }
            row.setOnClickFillInIntent(R.id.goal_check_hit, toggleFill)

            val openFill = Intent().apply {
                putExtra(WidgetActionReceiver.EXTRA_ROW_OP, WidgetActionReceiver.OP_OPEN_WEB)
                putExtra(DeepLinkHelper.EXTRA_WEB_PATH, "?tab=today")
            }
            row.setOnClickFillInIntent(R.id.goal_text_hit, openFill)

            return row
        }

        override fun getLoadingView(): RemoteViews? = null

        override fun getViewTypeCount(): Int = 1

        override fun getItemId(position: Int): Long = position.toLong()

        override fun hasStableIds(): Boolean = true
    }
}
