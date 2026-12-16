package com.studyos2027.app.data

import android.content.Context
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.studyos2027.app.alarm.StudyOSAlarmScheduler
import com.studyos2027.app.widget.WidgetUpdater
import java.util.concurrent.TimeUnit

class WidgetSyncWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        val repo = SnapshotRepository(applicationContext)
        if (!repo.isPaired()) {
            WidgetUpdater.updateAllWidgets(applicationContext)
            return Result.success()
        }

        return when (repo.syncNow()) {
            is SyncOutcome.Success -> {
                WidgetUpdater.updateAllWidgets(applicationContext)
                StudyOSAlarmScheduler.rescheduleAll(applicationContext)
                Result.success()
            }
            is SyncOutcome.NotFound -> {
                WidgetUpdater.updateAllWidgets(applicationContext)
                StudyOSAlarmScheduler.rescheduleAll(applicationContext)
                Result.success()
            }
            is SyncOutcome.Error -> {
                WidgetUpdater.updateAllWidgets(applicationContext)
                StudyOSAlarmScheduler.rescheduleAll(applicationContext)
                if (runAttemptCount < 3) Result.retry() else Result.failure()
            }
        }
    }

    companion object {
        private const val PERIODIC_WORK_NAME = "studyos_widget_periodic_sync"
        private const val ONE_TIME_WORK_NAME = "studyos_widget_immediate_sync"

        fun schedulePeriodic(context: Context) {
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()
            val req = PeriodicWorkRequestBuilder<WidgetSyncWorker>(15, TimeUnit.MINUTES)
                .setConstraints(constraints)
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
                .build()

            WorkManager.getInstance(context.applicationContext).enqueueUniquePeriodicWork(
                PERIODIC_WORK_NAME,
                ExistingPeriodicWorkPolicy.KEEP,
                req
            )
        }

        fun enqueueImmediateSync(context: Context) {
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()
            val req = OneTimeWorkRequestBuilder<WidgetSyncWorker>()
                .setConstraints(constraints)
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 15, TimeUnit.SECONDS)
                .build()

            WorkManager.getInstance(context.applicationContext).enqueueUniqueWork(
                ONE_TIME_WORK_NAME,
                ExistingWorkPolicy.REPLACE,
                req
            )
        }
    }
}
