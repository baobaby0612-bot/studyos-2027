package com.studyos2027.app.alarm

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import com.studyos2027.app.data.ScheduleFilter
import com.studyos2027.app.data.ScheduleTimelineBuilder
import com.studyos2027.app.data.SnapshotRepository
import java.time.LocalDate
import java.time.ZoneId
import kotlin.math.abs

object StudyOSAlarmScheduler {

    const val CHANNEL_SCHEDULE = "studyos_schedule"
    const val CHANNEL_JOURNAL = "studyos_journal"
    private const val REGISTRY_PREFS = "studyos_alarm_registry"
    private const val KEY_CODES = "scheduled_codes"

    fun ensureChannels(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return

        val scheduleChannel = NotificationChannel(
            CHANNEL_SCHEDULE,
            "Lịch học StudyOS",
            NotificationManager.IMPORTANCE_HIGH
        ).apply {
            description = "Nhắc nhở tiết học, TKB cố định và việc cần làm trước giờ bắt đầu"
            enableVibration(true)
        }

        val journalChannel = NotificationChannel(
            CHANNEL_JOURNAL,
            "Nhắc viết Nhật ký cuối ngày",
            NotificationManager.IMPORTANCE_HIGH
        ).apply {
            description = "Nhắc viết nhật ký tổng kết ngày (tự bỏ qua nếu hôm đó đã viết)"
            enableVibration(true)
        }

        nm.createNotificationChannel(scheduleChannel)
        nm.createNotificationChannel(journalChannel)
    }

    fun canScheduleExact(context: Context): Boolean {
        val am = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return false
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            am.canScheduleExactAlarms()
        } else {
            true
        }
    }

    @Synchronized
    fun rescheduleAll(context: Context) {
        val appContext = context.applicationContext
        ensureChannels(appContext)
        val am = appContext.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return

        cancelExistingAlarms(appContext, am)

        val repo = SnapshotRepository(appContext)
        val snapshot = repo.loadCachedSnapshot()
        val nowMs = System.currentTimeMillis()
        val zone = ZoneId.systemDefault()

        val today = LocalDate.now()
        val tomorrow = today.plusDays(1)
        val candidateDates = listOf(today.toString(), tomorrow.toString())

        val newCodes = mutableSetOf<String>()

        // 1. Lên lịch thông báo Lịch học (hôm nay & ngày mai)
        if (snapshot.reminders.enabled) {
            for (iso in candidateDates) {
                val localDate = LocalDate.parse(iso)
                val dayStartMs = localDate.atStartOfDay(zone).toInstant().toEpochMilli()
                val items = ScheduleTimelineBuilder.buildScheduleItemsForDate(
                    snapshot = snapshot,
                    isoDate = iso,
                    filter = ScheduleFilter(showSchoolTkb = true, showFixedTkb = true, showTasks = true)
                )
                for (item in items) {
                    if (!item.reminderEnabled) continue
                    val triggerMs = dayStartMs + (item.startMin - item.leadMinutes) * 60_000L
                    if (triggerMs <= nowMs + 2_000L) continue

                    val reqCode = stableRequestCode("sched_${item.uid}_${item.leadMinutes}")
                    val timeLabel = ScheduleTimelineBuilder.formatMinHHMM(item.startMin)
                    val body = if (item.leadMinutes > 0) {
                        "Bắt đầu lúc $timeLabel (còn ${item.leadMinutes} phút) · ${item.tag}"
                    } else {
                        "Đến giờ lúc $timeLabel · ${item.tag}"
                    }

                    val intent = Intent(appContext, ReminderAlarmReceiver::class.java).apply {
                        action = ReminderAlarmReceiver.ACTION_FIRE_REMINDER
                        putExtra(ReminderAlarmReceiver.EXTRA_KIND, ReminderAlarmReceiver.KIND_SCHEDULE)
                        putExtra(ReminderAlarmReceiver.EXTRA_TITLE, item.title)
                        putExtra(ReminderAlarmReceiver.EXTRA_BODY, body)
                        putExtra(ReminderAlarmReceiver.EXTRA_ISO_DATE, iso)
                        putExtra(ReminderAlarmReceiver.EXTRA_NOTIF_ID, reqCode)
                    }

                    scheduleAlarm(appContext, am, reqCode, triggerMs, intent)
                    newCodes.add(reqCode.toString())
                }
            }
        }

        // 2. Lên lịch thông báo Nhật ký cuối ngày (tự bỏ qua nếu nằm trong writtenDates)
        val journalTargets = ScheduleTimelineBuilder.buildJournalReminderPlan(snapshot, candidateDates)
        for (target in journalTargets) {
            val localDate = LocalDate.parse(target.isoDate)
            val triggerMs = localDate.atTime(target.hour, target.minute)
                .atZone(zone)
                .toInstant()
                .toEpochMilli()
            if (triggerMs <= nowMs + 2_000L) continue

            val reqCode = stableRequestCode("journal_${target.isoDate}_${target.hour}_${target.minute}")
            val hhmm = "%02d:%02d".format(target.hour, target.minute)
            val intent = Intent(appContext, ReminderAlarmReceiver::class.java).apply {
                action = ReminderAlarmReceiver.ACTION_FIRE_REMINDER
                putExtra(ReminderAlarmReceiver.EXTRA_KIND, ReminderAlarmReceiver.KIND_JOURNAL)
                putExtra(ReminderAlarmReceiver.EXTRA_TITLE, "📔 Đến giờ viết Nhật ký cuối ngày ($hhmm)")
                putExtra(
                    ReminderAlarmReceiver.EXTRA_BODY,
                    "Dành 2 phút tổng kết hôm nay và giữ vững streak ${snapshot.journal.streak} ngày!"
                )
                putExtra(ReminderAlarmReceiver.EXTRA_ISO_DATE, target.isoDate)
                putExtra(ReminderAlarmReceiver.EXTRA_NOTIF_ID, reqCode)
            }

            scheduleAlarm(appContext, am, reqCode, triggerMs, intent)
            newCodes.add(reqCode.toString())
        }

        appContext.getSharedPreferences(REGISTRY_PREFS, Context.MODE_PRIVATE)
            .edit()
            .putStringSet(KEY_CODES, newCodes)
            .apply()
    }

    private fun cancelExistingAlarms(context: Context, am: AlarmManager) {
        val prefs = context.getSharedPreferences(REGISTRY_PREFS, Context.MODE_PRIVATE)
        val oldCodes = prefs.getStringSet(KEY_CODES, emptySet()).orEmpty()
        for (codeStr in oldCodes) {
            val code = codeStr.toIntOrNull() ?: continue
            val intent = Intent(context, ReminderAlarmReceiver::class.java).apply {
                action = ReminderAlarmReceiver.ACTION_FIRE_REMINDER
            }
            val pi = PendingIntent.getBroadcast(
                context,
                code,
                intent,
                PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE
            )
            if (pi != null) {
                am.cancel(pi)
                pi.cancel()
            }
        }
    }

    private fun scheduleAlarm(
        context: Context,
        am: AlarmManager,
        requestCode: Int,
        triggerAtMillis: Long,
        intent: Intent
    ) {
        val pi = PendingIntent.getBroadcast(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        try {
            if (canScheduleExact(context)) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi)
            } else {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi)
            }
        } catch (_: SecurityException) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi)
        }
    }

    private fun stableRequestCode(key: String): Int {
        val hash = abs(key.hashCode())
        return 10_000 + (hash % 1_900_000)
    }
}
