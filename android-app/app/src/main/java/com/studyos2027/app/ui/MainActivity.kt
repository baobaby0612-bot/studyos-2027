package com.studyos2027.app.ui

import android.Manifest
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.view.View
import android.widget.EditText
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import com.google.android.material.button.MaterialButton
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.studyos2027.app.R
import com.studyos2027.app.alarm.ReminderAlarmReceiver
import com.studyos2027.app.alarm.StudyOSAlarmScheduler
import com.studyos2027.app.data.PairingPayloadParser
import com.studyos2027.app.data.SecureTokenStore
import com.studyos2027.app.data.SnapshotRepository
import com.studyos2027.app.data.SyncOutcome
import com.studyos2027.app.data.WidgetSyncWorker
import com.studyos2027.app.widget.DashboardWidgetProvider
import com.studyos2027.app.widget.TodayGoalsWidgetProvider
import com.studyos2027.app.widget.TodayScheduleWidgetProvider
import com.studyos2027.app.widget.WeekScheduleWidgetProvider
import com.studyos2027.app.widget.WidgetUpdater
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.text.SimpleDateFormat
import java.time.LocalDate
import java.util.Date
import java.util.Locale

class MainActivity : AppCompatActivity() {

    private lateinit var tokenStore: SecureTokenStore
    private lateinit var repo: SnapshotRepository

    private lateinit var tvPairStatus: TextView
    private lateinit var tvSyncMeta: TextView
    private lateinit var tvDisconnect: TextView
    private lateinit var tvPermNotif: TextView
    private lateinit var tvPermAlarm: TextView
    private lateinit var tvPermBattery: TextView
    private lateinit var btnSyncNow: MaterialButton

    private val requestNotifPermission =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            refreshPermissionStatus()
            if (granted) {
                Toast.makeText(this, "Đã cấp quyền Thông báo!", Toast.LENGTH_SHORT).show()
                StudyOSAlarmScheduler.rescheduleAll(this)
            } else {
                Toast.makeText(this, "Chưa có quyền Thông báo. Hãy bật trong Cài đặt.", Toast.LENGTH_LONG).show()
            }
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        tokenStore = SecureTokenStore(this)
        repo = SnapshotRepository(this)
        StudyOSAlarmScheduler.ensureChannels(this)
        WidgetSyncWorker.schedulePeriodic(this)

        bindViews()
        handleIncomingIntent(intent)
        refreshAllUi()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleIncomingIntent(intent)
        refreshAllUi()
    }

    override fun onResume() {
        super.onResume()
        refreshAllUi()
    }

    private fun bindViews() {
        tvPairStatus = findViewById(R.id.tv_pair_status)
        tvSyncMeta = findViewById(R.id.tv_sync_meta)
        tvDisconnect = findViewById(R.id.tv_disconnect_pair)
        tvPermNotif = findViewById(R.id.tv_perm_notif)
        tvPermAlarm = findViewById(R.id.tv_perm_exact_alarm)
        tvPermBattery = findViewById(R.id.tv_perm_battery)
        btnSyncNow = findViewById(R.id.btn_sync_now)

        findViewById<MaterialButton>(R.id.btn_open_web).setOnClickListener {
            DeepLinkHelper.openWebInCustomTabs(this, "")
        }

        btnSyncNow.setOnClickListener {
            triggerImmediateSync(showToast = true)
        }

        findViewById<MaterialButton>(R.id.btn_paste_pair).setOnClickListener {
            showManualPairDialog()
        }

        tvDisconnect.setOnClickListener {
            MaterialAlertDialogBuilder(this)
                .setTitle("Ngắt kết nối tài khoản?")
                .setMessage("Widget và nhắc lịch trên máy này sẽ tạm ngừng đồng bộ cho tới khi ghép nối lại.")
                .setNegativeButton("Hủy", null)
                .setPositiveButton("Ngắt kết nối") { _, _ ->
                    tokenStore.clear()
                    WidgetUpdater.updateAllWidgets(this)
                    refreshAllUi()
                    Toast.makeText(this, "Đã xóa thông tin ghép nối trên máy.", Toast.LENGTH_SHORT).show()
                }
                .show()
        }

        findViewById<MaterialButton>(R.id.btn_pin_goals).setOnClickListener {
            pinWidget(TodayGoalsWidgetProvider::class.java, "Mục tiêu ngày")
        }
        findViewById<MaterialButton>(R.id.btn_pin_schedule).setOnClickListener {
            pinWidget(TodayScheduleWidgetProvider::class.java, "Lịch hôm nay")
        }
        findViewById<MaterialButton>(R.id.btn_pin_week).setOnClickListener {
            pinWidget(WeekScheduleWidgetProvider::class.java, "TKB Tuần")
        }
        findViewById<MaterialButton>(R.id.btn_pin_dashboard).setOnClickListener {
            pinWidget(DashboardWidgetProvider::class.java, "StudyOS Tổng hợp")
        }

        findViewById<MaterialButton>(R.id.btn_grant_notif).setOnClickListener {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                val granted = ContextCompat.checkSelfPermission(
                    this,
                    Manifest.permission.POST_NOTIFICATIONS
                ) == PackageManager.PERMISSION_GRANTED
                if (!granted) {
                    requestNotifPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
                    return@setOnClickListener
                }
            }
            openAppNotificationSettings()
        }

        findViewById<MaterialButton>(R.id.btn_grant_alarm_battery).setOnClickListener {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !StudyOSAlarmScheduler.canScheduleExact(this)) {
                try {
                    startActivity(
                        Intent(
                            Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                            Uri.parse("package:$packageName")
                        )
                    )
                    return@setOnClickListener
                } catch (_: Exception) {
                }
            }
            openBatteryOrAppSettings()
        }

        findViewById<MaterialButton>(R.id.btn_test_notif).setOnClickListener {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
            ) {
                requestNotifPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
                return@setOnClickListener
            }
            ReminderAlarmReceiver.fireTestNotification(this)
            Toast.makeText(this, "Đã gửi thông báo thử nghiệm!", Toast.LENGTH_SHORT).show()
        }
    }

    private fun handleIncomingIntent(intent: Intent?) {
        val data = intent?.data ?: return
        if (data.scheme.equals("studyos", ignoreCase = true) && data.host.equals("pair", ignoreCase = true)) {
            val raw = data.toString()
            applyPairingInput(raw, fromDeepLink = true)
        }
    }

    private fun showManualPairDialog() {
        val input = EditText(this).apply {
            hint = "Dán mã kết nối hoặc link studyos://pair?payload=..."
            minLines = 3
            maxLines = 5
            setPadding(36, 28, 36, 28)
        }
        MaterialAlertDialogBuilder(this)
            .setTitle("Ghép nối tài khoản StudyOS")
            .setMessage("Mở StudyOS Web → 📱 Widget Android → Cài App & Kết nối → bấm Sao chép mã kết nối rồi dán vào đây.")
            .setView(input)
            .setNegativeButton("Hủy", null)
            .setPositiveButton("Kết nối") { _, _ ->
                applyPairingInput(input.text?.toString().orEmpty(), fromDeepLink = false)
            }
            .show()
    }

    private fun applyPairingInput(rawInput: String, fromDeepLink: Boolean) {
        val parsed = PairingPayloadParser.parse(rawInput)
        if (parsed == null || !parsed.isValid) {
            Toast.makeText(
                this,
                "Mã ghép nối không hợp lệ. Hãy sao chép lại từ Widget Studio trên Web.",
                Toast.LENGTH_LONG
            ).show()
            return
        }
        tokenStore.savePairing(parsed)
        WidgetSyncWorker.schedulePeriodic(this)
        refreshAllUi()
        Toast.makeText(
            this,
            if (fromDeepLink) "Đã ghép nối 1 chạm (${parsed.email.ifEmpty { parsed.uid }})!"
            else "Đã lưu kết nối (${parsed.email.ifEmpty { parsed.uid }})!",
            Toast.LENGTH_SHORT
        ).show()
        triggerImmediateSync(showToast = true)
    }

    private fun triggerImmediateSync(showToast: Boolean) {
        if (!repo.isPaired()) {
            if (showToast) {
                Toast.makeText(this, "Hãy ghép nối tài khoản StudyOS trước khi đồng bộ.", Toast.LENGTH_SHORT).show()
            }
            return
        }
        btnSyncNow.isEnabled = false
        btnSyncNow.text = "↻ Đang đồng bộ..."

        lifecycleScope.launch {
            val outcome = withContext(Dispatchers.IO) {
                val res = repo.syncNow()
                WidgetUpdater.updateAllWidgets(this@MainActivity)
                StudyOSAlarmScheduler.rescheduleAll(this@MainActivity)
                res
            }

            btnSyncNow.isEnabled = true
            btnSyncNow.text = "↻ Đồng bộ ngay"
            refreshAllUi()

            if (showToast) {
                val msg = when (outcome) {
                    is SyncOutcome.Success -> "Đã đồng bộ thành công (${outcome.snapshot.tasks.size} việc, streak ${outcome.snapshot.journal.streak} ngày)!"
                    is SyncOutcome.NotFound -> outcome.message
                    is SyncOutcome.Error -> outcome.message
                }
                Toast.makeText(this@MainActivity, msg, Toast.LENGTH_LONG).show()
            }
        }
    }

    private fun pinWidget(providerClass: Class<*>, label: String) {
        val mgr = AppWidgetManager.getInstance(this)
        if (!mgr.isRequestPinAppWidgetSupported) {
            Toast.makeText(
                this,
                "Trình launcher hiện tại chưa hỗ trợ ghim tự động — hãy nhấn giữ màn hình chính → Widget → chọn StudyOS ($label).",
                Toast.LENGTH_LONG
            ).show()
            return
        }
        val provider = ComponentName(this, providerClass)
        val ok = mgr.requestPinAppWidget(provider, null, null)
        if (!ok) {
            Toast.makeText(this, "Không thể mở hộp thoại ghim Widget $label.", Toast.LENGTH_SHORT).show()
        }
    }

    private fun refreshAllUi() {
        val creds = tokenStore.getCredentials()
        if (creds != null) {
            val accountLabel = creds.email.ifBlank { creds.uid }
            tvPairStatus.text = "● Đã ghép nối: $accountLabel"
            tvPairStatus.setTextColor(ContextCompat.getColor(this, R.color.studyos_green))
            tvDisconnect.visibility = View.VISIBLE
        } else {
            tvPairStatus.text = "● Chưa ghép nối tài khoản StudyOS Web"
            tvPairStatus.setTextColor(ContextCompat.getColor(this, R.color.studyos_yellow))
            tvDisconnect.visibility = View.GONE
        }

        val lastSyncAt = repo.getLastSyncAt()
        val lastErr = repo.getLastSyncError()
        val pendingCount = repo.getPendingActions().size
        val snapshot = repo.loadCachedSnapshot()
        val todayIso = LocalDate.now().toString()
        val todayGoals = snapshot.goalsByDate[todayIso].orEmpty().filter { it.text.isNotBlank() }
        val doneGoals = todayGoals.count { it.done }

        val timeText = if (lastSyncAt > 0L) {
            SimpleDateFormat("HH:mm dd/MM", Locale.getDefault()).format(Date(lastSyncAt))
        } else {
            "Chưa đồng bộ"
        }

        val metaSb = StringBuilder()
        metaSb.append("Đồng bộ gần nhất: $timeText")
        metaSb.append(" · Mục tiêu hôm nay: $doneGoals/${todayGoals.size}")
        metaSb.append(" · Streak Nhật ký: ${snapshot.journal.streak}")
        if (pendingCount > 0) metaSb.append("\n⏳ Đang chờ đẩy $pendingCount thao tác widget")
        if (lastErr.isNotBlank()) metaSb.append("\n⚠ $lastErr")
        tvSyncMeta.text = metaSb.toString()

        refreshPermissionStatus()
    }

    private fun refreshPermissionStatus() {
        val notifOk = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
        tvPermNotif.text = if (notifOk) {
            "• Quyền Thông báo: ✓ Đã bật"
        } else {
            "• Quyền Thông báo: ⚠ Chưa cấp (cần để nhắc 22:00)"
        }
        tvPermNotif.setTextColor(
            ContextCompat.getColor(this, if (notifOk) R.color.studyos_green else R.color.studyos_yellow)
        )

        val exactOk = StudyOSAlarmScheduler.canScheduleExact(this)
        tvPermAlarm.text = if (exactOk) {
            "• Báo thức chính xác (AlarmManager): ✓ Đã cấp"
        } else {
            "• Báo thức chính xác: ⚠ Chưa cấp (có thể trễ vài phút)"
        }
        tvPermAlarm.setTextColor(
            ContextCompat.getColor(this, if (exactOk) R.color.studyos_green else R.color.studyos_yellow)
        )

        val pm = getSystemService(Context.POWER_SERVICE) as? PowerManager
        val batteryOk = pm?.isIgnoringBatteryOptimizations(packageName) == true
        tvPermBattery.text = if (batteryOk) {
            "• Chạy nền không giới hạn pin: ✓ Đã bật"
        } else {
            "• Tối ưu hóa pin: ⚠ Nên tắt giới hạn pin cho StudyOS"
        }
        tvPermBattery.setTextColor(
            ContextCompat.getColor(this, if (batteryOk) R.color.studyos_green else R.color.studyos_text_muted)
        )
    }

    private fun openAppNotificationSettings() {
        val intent = Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
            putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
        }
        try {
            startActivity(intent)
        } catch (_: Exception) {
            openBatteryOrAppSettings()
        }
    }

    private fun openBatteryOrAppSettings() {
        try {
            startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
        } catch (_: Exception) {
            try {
                startActivity(
                    Intent(
                        Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                        Uri.parse("package:$packageName")
                    )
                )
            } catch (_: Exception) {
            }
        }
    }
}
