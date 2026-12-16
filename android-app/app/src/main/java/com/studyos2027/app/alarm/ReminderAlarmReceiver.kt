package com.studyos2027.app.alarm

import android.Manifest
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import com.studyos2027.app.R
import com.studyos2027.app.data.SnapshotRepository
import com.studyos2027.app.ui.MainActivity
import java.time.LocalDate

class ReminderAlarmReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        val kind = intent.getStringExtra(EXTRA_KIND) ?: KIND_SCHEDULE
        val isoDate = intent.getStringExtra(EXTRA_ISO_DATE).orEmpty().ifEmpty { LocalDate.now().toString() }
        val title = intent.getStringExtra(EXTRA_TITLE).orEmpty().ifEmpty { "StudyOS 2027" }
        val body = intent.getStringExtra(EXTRA_BODY).orEmpty()
        val notifId = intent.getIntExtra(EXTRA_NOTIF_ID, 2027)
        val isTest = intent.getBooleanExtra(EXTRA_IS_TEST, false)

        if (!isTest && kind == KIND_JOURNAL) {
            val snapshot = SnapshotRepository(context).loadCachedSnapshot()
            if (snapshot.journal.skipIfWritten && snapshot.journal.writtenDates.contains(isoDate)) {
                return
            }
        }

        showNotification(context, kind, title, body, isoDate, notifId)
    }

    companion object {
        const val ACTION_FIRE_REMINDER = "com.studyos2027.app.ACTION_FIRE_REMINDER"
        const val EXTRA_KIND = "extra_kind"
        const val EXTRA_TITLE = "extra_title"
        const val EXTRA_BODY = "extra_body"
        const val EXTRA_ISO_DATE = "extra_iso_date"
        const val EXTRA_NOTIF_ID = "extra_notif_id"
        const val EXTRA_IS_TEST = "extra_is_test"

        const val KIND_SCHEDULE = "schedule"
        const val KIND_JOURNAL = "journal"

        fun showNotification(
            context: Context,
            kind: String,
            title: String,
            body: String,
            isoDate: String,
            notifId: Int
        ) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                val granted = ContextCompat.checkSelfPermission(
                    context,
                    Manifest.permission.POST_NOTIFICATIONS
                ) == PackageManager.PERMISSION_GRANTED
                if (!granted) return
            }

            StudyOSAlarmScheduler.ensureChannels(context)
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return

            if (kind == KIND_JOURNAL) {
                val openJournalPi = createMainPendingIntent(
                    context = context,
                    requestCode = notifId + 1,
                    tab = MainActivity.TAB_STUDYOS,
                    isoDate = isoDate,
                    webPath = "?tab=journal&date=$isoDate"
                )
                val openTodayPi = createMainPendingIntent(
                    context = context,
                    requestCode = notifId + 2,
                    tab = MainActivity.TAB_TODAY,
                    isoDate = isoDate,
                    webPath = "?tab=today"
                )
                val notif = NotificationCompat.Builder(context, StudyOSAlarmScheduler.CHANNEL_JOURNAL)
                    .setSmallIcon(R.drawable.ic_studyos_notif)
                    .setContentTitle(title)
                    .setContentText(body)
                    .setStyle(NotificationCompat.BigTextStyle().bigText(body))
                    .setPriority(NotificationCompat.PRIORITY_HIGH)
                    .setAutoCancel(true)
                    .setContentIntent(openJournalPi)
                    .addAction(0, "✍️ Viết ngay", openJournalPi)
                    .addAction(0, "🏠 Hôm nay", openTodayPi)
                    .build()
                nm.notify(notifId, notif)
            } else {
                val openCalPi = createMainPendingIntent(
                    context = context,
                    requestCode = notifId + 1,
                    tab = MainActivity.TAB_CALENDAR,
                    isoDate = isoDate,
                    webPath = "?tab=calendar&date=$isoDate"
                )
                val openFocusPi = createMainPendingIntent(
                    context = context,
                    requestCode = notifId + 2,
                    tab = MainActivity.TAB_STUDYOS,
                    isoDate = isoDate,
                    webPath = "?tab=pomodoro"
                )
                val notif = NotificationCompat.Builder(context, StudyOSAlarmScheduler.CHANNEL_SCHEDULE)
                    .setSmallIcon(R.drawable.ic_studyos_notif)
                    .setContentTitle(title)
                    .setContentText(body)
                    .setStyle(NotificationCompat.BigTextStyle().bigText(body))
                    .setPriority(NotificationCompat.PRIORITY_HIGH)
                    .setAutoCancel(true)
                    .setContentIntent(openCalPi)
                    .addAction(0, "📅 Mở Lịch", openCalPi)
                    .addAction(0, "▶ Vào Focus", openFocusPi)
                    .build()
                nm.notify(notifId, notif)
            }
        }

        private fun createMainPendingIntent(
            context: Context,
            requestCode: Int,
            tab: String,
            isoDate: String,
            webPath: String?
        ): PendingIntent {
            val intent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
                putExtra(MainActivity.EXTRA_OPEN_TAB, tab)
                putExtra(MainActivity.EXTRA_OPEN_DATE, isoDate)
                if (!webPath.isNullOrBlank()) {
                    putExtra(MainActivity.EXTRA_WEB_PATH, webPath)
                }
            }
            return PendingIntent.getActivity(
                context,
                requestCode,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
        }

        fun fireTestNotification(context: Context) {
            val today = LocalDate.now().toString()
            showNotification(
                context = context,
                kind = KIND_JOURNAL,
                title = "🔔 Thử nghiệm thông báo StudyOS 2027",
                body = "Thông báo Native & nhắc Nhật ký 22:00 đang hoạt động bình thường. Chạm để mở StudyOS!",
                isoDate = today,
                notifId = 992027
            )
        }
    }
}
