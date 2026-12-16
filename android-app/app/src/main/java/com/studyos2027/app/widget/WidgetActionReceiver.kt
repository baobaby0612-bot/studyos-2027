package com.studyos2027.app.widget

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.studyos2027.app.data.SnapshotRepository
import com.studyos2027.app.data.WidgetSyncWorker
import com.studyos2027.app.ui.DeepLinkHelper
import java.time.LocalDate

class WidgetActionReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        val action = intent.action ?: return
        val opType = intent.getStringExtra(EXTRA_ROW_OP).orEmpty()

        if (action == ACTION_OPEN_WEB || opType == OP_OPEN_WEB) {
            val path = intent.getStringExtra(DeepLinkHelper.EXTRA_WEB_PATH).orEmpty()
            DeepLinkHelper.openWebInCustomTabs(context, path)
            return
        }

        if (action == ACTION_REFRESH_WIDGETS) {
            WidgetUpdater.updateAllWidgets(context)
            WidgetSyncWorker.enqueueImmediateSync(context)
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

        const val EXTRA_ROW_OP = "extra_row_op"
        const val OP_TOGGLE_GOAL = "toggle_goal"
        const val OP_OPEN_WEB = "open_web"

        const val EXTRA_ISO_DATE = "extra_iso_date"
        const val EXTRA_GOAL_ID = "extra_goal_id"
        const val EXTRA_GOAL_INDEX = "extra_goal_index"
    }
}
