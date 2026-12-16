package com.studyos2027.app.alarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.studyos2027.app.data.WidgetSyncWorker
import com.studyos2027.app.widget.WidgetUpdater

class BootCompletedReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val action = intent.action ?: return
        if (
            action == Intent.ACTION_BOOT_COMPLETED ||
            action == Intent.ACTION_MY_PACKAGE_REPLACED ||
            action == Intent.ACTION_TIME_CHANGED ||
            action == Intent.ACTION_TIMEZONE_CHANGED
        ) {
            StudyOSAlarmScheduler.rescheduleAll(context)
            WidgetSyncWorker.schedulePeriodic(context)
            WidgetSyncWorker.enqueueImmediateSync(context)
            WidgetUpdater.updateAllWidgets(context)
        }
    }
}
