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
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.EditText
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.fragment.app.Fragment
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import com.google.android.material.button.MaterialButton
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.google.android.material.switchmaterial.SwitchMaterial
import com.studyos2027.app.BuildConfig
import com.studyos2027.app.R
import com.studyos2027.app.alarm.ReminderAlarmReceiver
import com.studyos2027.app.alarm.StudyOSAlarmScheduler
import com.studyos2027.app.data.AppSyncBus
import com.studyos2027.app.data.PairingPayloadParser
import com.studyos2027.app.data.SecureTokenStore
import com.studyos2027.app.data.SnapshotRepository
import com.studyos2027.app.data.SyncOutcome
import com.studyos2027.app.data.WebOtaManager
import com.studyos2027.app.data.WidgetSyncWorker
import com.studyos2027.app.widget.DashboardWidgetProvider
import com.studyos2027.app.widget.TodayGoalsWidgetProvider
import com.studyos2027.app.widget.TodayScheduleWidgetProvider
import com.studyos2027.app.widget.WeekScheduleWidgetProvider
import com.studyos2027.app.widget.WidgetUpdater
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.text.SimpleDateFormat
import java.time.LocalDate
import java.util.Date
import java.util.Locale

class SettingsFragment : Fragment() {

    private lateinit var tokenStore: SecureTokenStore
    private lateinit var repo: SnapshotRepository
    private lateinit var webOtaManager: WebOtaManager

    private lateinit var tvPairStatus: TextView
    private lateinit var tvSyncMeta: TextView
    private lateinit var tvDisconnect: TextView
    private lateinit var tvPermNotif: TextView
    private lateinit var tvPermAlarm: TextView
    private lateinit var tvPermBattery: TextView
    private lateinit var tvAppVersion: TextView
    private lateinit var tvUpdateStatus: TextView
    private lateinit var tvWebOtaStatus: TextView
    private lateinit var btnSyncNow: MaterialButton
    private lateinit var btnRefreshWebOta: MaterialButton
    private lateinit var btnCheckUpdate: MaterialButton
    private lateinit var switchDesktopMode: SwitchMaterial
    private var isBindingDesktopSwitch = false

    private val requestNotifPermission =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            if (!isAdded) return@registerForActivityResult
            refreshPermissionStatus()
            if (granted) {
                Toast.makeText(requireContext(), "Đã cấp quyền Thông báo!", Toast.LENGTH_SHORT).show()
                StudyOSAlarmScheduler.rescheduleAll(requireContext())
            } else {
                Toast.makeText(requireContext(), "Chưa có quyền Thông báo. Hãy bật trong Cài đặt.", Toast.LENGTH_LONG).show()
            }
        }

    override fun onCreateView(
        inflater: LayoutInflater,
        container: ViewGroup?,
        savedInstanceState: Bundle?
    ): View {
        return inflater.inflate(R.layout.fragment_settings, container, false)
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)
        val ctx = requireContext()
        tokenStore = SecureTokenStore(ctx)
        repo = SnapshotRepository(ctx)
        webOtaManager = WebOtaManager(ctx)

        bindViews(view)
        setupListeners(view)
        observeSyncBus()
        refreshAllUi()
    }

    override fun onResume() {
        super.onResume()
        if (isAdded) refreshAllUi()
    }

    private fun bindViews(root: View) {
        tvPairStatus = root.findViewById(R.id.tv_pair_status)
        tvSyncMeta = root.findViewById(R.id.tv_sync_meta)
        tvDisconnect = root.findViewById(R.id.tv_disconnect_pair)
        tvPermNotif = root.findViewById(R.id.tv_perm_notif)
        tvPermAlarm = root.findViewById(R.id.tv_perm_exact_alarm)
        tvPermBattery = root.findViewById(R.id.tv_perm_battery)
        tvAppVersion = root.findViewById(R.id.tv_app_version)
        tvUpdateStatus = root.findViewById(R.id.tv_update_status)
        tvWebOtaStatus = root.findViewById(R.id.tv_web_ota_status)
        btnSyncNow = root.findViewById(R.id.btn_sync_now)
        btnRefreshWebOta = root.findViewById(R.id.btn_refresh_web_ota)
        btnCheckUpdate = root.findViewById(R.id.btn_check_update)
        switchDesktopMode = root.findViewById(R.id.switch_desktop_mode)
    }

    private fun setupListeners(root: View) {
        switchDesktopMode.setOnCheckedChangeListener { _, isChecked ->
            if (isBindingDesktopSwitch) return@setOnCheckedChangeListener
            repo.setWebDesktopMode(isChecked)
            val msg = if (isChecked) {
                "Đã bật chế độ Xem kiểu máy tính (PC)"
            } else {
                "Đã tắt — dùng giao diện chuẩn điện thoại"
            }
            Toast.makeText(requireContext(), msg, Toast.LENGTH_SHORT).show()
        }

        root.findViewById<MaterialButton>(R.id.btn_open_web).setOnClickListener {
            DeepLinkHelper.openWebInCustomTabs(requireContext(), "")
        }

        root.findViewById<MaterialButton>(R.id.btn_one_tap_google).setOnClickListener {
            DeepLinkHelper.openWebInCustomTabs(requireContext(), "?androidAuth=1")
        }

        btnSyncNow.setOnClickListener {
            triggerImmediateSync(showToast = true)
        }

        root.findViewById<MaterialButton>(R.id.btn_paste_pair).setOnClickListener {
            showManualPairDialog()
        }

        tvDisconnect.setOnClickListener {
            val ctx = requireContext()
            MaterialAlertDialogBuilder(ctx)
                .setTitle("Ngắt kết nối tài khoản?")
                .setMessage("Widget và nhắc lịch trên máy này sẽ tạm ngừng đồng bộ cho tới khi ghép nối lại.")
                .setNegativeButton("Hủy", null)
                .setPositiveButton("Ngắt kết nối") { _, _ ->
                    tokenStore.clear()
                    WidgetUpdater.updateAllWidgets(ctx)
                    AppSyncBus.notifyUpdated()
                    refreshAllUi()
                    Toast.makeText(ctx, "Đã xóa thông tin ghép nối trên máy.", Toast.LENGTH_SHORT).show()
                }
                .show()
        }

        root.findViewById<MaterialButton>(R.id.btn_pin_week).setOnClickListener {
            pinWidget(WeekScheduleWidgetProvider::class.java, "Lịch Tuần 7 Cột")
        }
        root.findViewById<MaterialButton>(R.id.btn_pin_goals).setOnClickListener {
            pinWidget(TodayGoalsWidgetProvider::class.java, "Mục tiêu ngày")
        }
        root.findViewById<MaterialButton>(R.id.btn_pin_schedule).setOnClickListener {
            pinWidget(TodayScheduleWidgetProvider::class.java, "Lịch hôm nay")
        }
        root.findViewById<MaterialButton>(R.id.btn_pin_dashboard).setOnClickListener {
            pinWidget(DashboardWidgetProvider::class.java, "StudyOS Tổng hợp")
        }

        root.findViewById<MaterialButton>(R.id.btn_grant_notif).setOnClickListener {
            val ctx = requireContext()
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                val granted = ContextCompat.checkSelfPermission(
                    ctx,
                    Manifest.permission.POST_NOTIFICATIONS
                ) == PackageManager.PERMISSION_GRANTED
                if (!granted) {
                    requestNotifPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
                    return@setOnClickListener
                }
            }
            openAppNotificationSettings()
        }

        root.findViewById<MaterialButton>(R.id.btn_grant_alarm_battery).setOnClickListener {
            val ctx = requireContext()
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !StudyOSAlarmScheduler.canScheduleExact(ctx)) {
                try {
                    startActivity(
                        Intent(
                            Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                            Uri.parse("package:${ctx.packageName}")
                        )
                    )
                    return@setOnClickListener
                } catch (_: Exception) {
                }
            }
            openBatteryOrAppSettings()
        }

        root.findViewById<MaterialButton>(R.id.btn_test_notif).setOnClickListener {
            val ctx = requireContext()
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
            ) {
                requestNotifPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
                return@setOnClickListener
            }
            ReminderAlarmReceiver.fireTestNotification(ctx)
            Toast.makeText(ctx, "Đã gửi thông báo thử nghiệm!", Toast.LENGTH_SHORT).show()
        }

        btnRefreshWebOta.setOnClickListener {
            val ctx = requireContext()
            webOtaManager.clearOtaCacheAndMarkReload()
            Toast.makeText(
                ctx,
                "Đã xóa bộ nhớ đệm Web — quay lại App để tải bản mới nhất!",
                Toast.LENGTH_SHORT
            ).show()
            refreshAllUi()
            activity?.finish()
        }

        btnCheckUpdate.setOnClickListener {
            checkApkReleaseUpdate()
        }
    }

    private fun observeSyncBus() {
        viewLifecycleOwner.lifecycleScope.launch {
            viewLifecycleOwner.repeatOnLifecycle(Lifecycle.State.STARTED) {
                AppSyncBus.events.collect {
                    if (isAdded) refreshAllUi()
                }
            }
        }
    }

    private fun showManualPairDialog() {
        val ctx = requireContext()
        val input = EditText(ctx).apply {
            hint = "Dán mã kết nối hoặc link studyos://pair?payload=..."
            minLines = 3
            maxLines = 5
            setPadding(36, 28, 36, 28)
        }
        MaterialAlertDialogBuilder(ctx)
            .setTitle("Ghép nối tài khoản StudyOS")
            .setMessage("Mở StudyOS Web → 📱 Widget Android → Cài App & Kết nối → bấm Sao chép mã kết nối rồi dán vào đây.")
            .setView(input)
            .setNegativeButton("Hủy", null)
            .setPositiveButton("Kết nối") { _, _ ->
                val raw = input.text?.toString().orEmpty()
                val parsed = PairingPayloadParser.parse(raw)
                if (parsed == null || !parsed.isValid) {
                    Toast.makeText(ctx, "Mã ghép nối không hợp lệ.", Toast.LENGTH_LONG).show()
                    return@setPositiveButton
                }
                tokenStore.savePairing(parsed)
                WidgetSyncWorker.schedulePeriodic(ctx)
                refreshAllUi()
                Toast.makeText(ctx, "Đã lưu kết nối (${parsed.email.ifEmpty { parsed.uid }})!", Toast.LENGTH_SHORT).show()
                triggerImmediateSync(showToast = true)
            }
            .show()
    }

    fun triggerImmediateSync(showToast: Boolean) {
        val ctx = context ?: return
        if (!repo.isPaired()) {
            if (showToast) {
                Toast.makeText(ctx, "Hãy đăng nhập Google hoặc ghép nối tài khoản trước.", Toast.LENGTH_SHORT).show()
            }
            return
        }
        btnSyncNow.isEnabled = false
        btnSyncNow.text = "↻ Đang đồng bộ..."

        viewLifecycleOwner.lifecycleScope.launch {
            val outcome = withContext(Dispatchers.IO) {
                val res = repo.syncNow()
                WidgetUpdater.updateAllWidgets(ctx)
                StudyOSAlarmScheduler.rescheduleAll(ctx)
                res
            }
            if (!isAdded) return@launch
            btnSyncNow.isEnabled = true
            btnSyncNow.text = "↻ Đồng bộ ngay"
            refreshAllUi()

            if (showToast) {
                val msg = when (outcome) {
                    is SyncOutcome.Success -> "Đã đồng bộ thành công (${outcome.snapshot.tasks.size} việc, streak ${outcome.snapshot.journal.streak} ngày)!"
                    is SyncOutcome.NotFound -> outcome.message
                    is SyncOutcome.Error -> outcome.message
                }
                Toast.makeText(ctx, msg, Toast.LENGTH_LONG).show()
            }
        }
    }

    private fun pinWidget(providerClass: Class<*>, label: String) {
        val ctx = requireContext()
        val mgr = AppWidgetManager.getInstance(ctx)
        if (!mgr.isRequestPinAppWidgetSupported) {
            Toast.makeText(
                ctx,
                "Trình launcher hiện tại chưa hỗ trợ ghim tự động — hãy nhấn giữ màn hình chính → Widget → chọn StudyOS ($label).",
                Toast.LENGTH_LONG
            ).show()
            return
        }
        val provider = ComponentName(ctx, providerClass)
        val ok = mgr.requestPinAppWidget(provider, null, null)
        if (!ok) {
            Toast.makeText(ctx, "Không thể mở hộp thoại ghim Widget $label.", Toast.LENGTH_SHORT).show()
        }
    }

    private fun checkApkReleaseUpdate() {
        val ctx = requireContext()
        btnCheckUpdate.isEnabled = false
        btnCheckUpdate.text = "🔄 Đang kiểm tra..."
        tvUpdateStatus.text = "Đang truy vấn GitHub Release android-latest..."

        viewLifecycleOwner.lifecycleScope.launch {
            val result = withContext(Dispatchers.IO) {
                fetchLatestReleaseInfo()
            }
            if (!isAdded) return@launch
            btnCheckUpdate.isEnabled = true
            btnCheckUpdate.text = "🔄 Kiểm tra bản cập nhật APK"

            result.onSuccess { info ->
                val sizeMb = if (info.apkSizeBytes > 0) {
                    String.format(Locale.US, "%.1f MB", info.apkSizeBytes / (1024.0 * 1024.0))
                } else {
                    "APK"
                }
                val dateShort = info.publishedAt.take(10).ifEmpty { "Mới nhất" }
                tvUpdateStatus.text = "Bản mới nhất: ${info.title} · $dateShort ($sizeMb)"

                MaterialAlertDialogBuilder(ctx)
                    .setTitle("Bản phát hành ${info.title}")
                    .setMessage(
                        buildString {
                            append("Phiên bản đang cài: ${BuildConfig.VERSION_NAME} (build ${BuildConfig.VERSION_CODE})\n")
                            append("Ngày phát hành: $dateShort · Dung lượng: $sizeMb\n")
                            if (info.notes.isNotBlank()) {
                                append("\nGhi chú:\n${info.notes.take(360)}")
                            }
                        }
                    )
                    .setNegativeButton("Đóng", null)
                    .setPositiveButton("⬇ Tải APK") { _, _ ->
                        try {
                            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(info.apkDownloadUrl)))
                        } catch (_: Exception) {
                            Toast.makeText(ctx, "Không thể mở liên kết tải APK.", Toast.LENGTH_SHORT).show()
                        }
                    }
                    .show()
            }.onFailure { err ->
                val msg = err.message ?: "Không thể kiểm tra cập nhật."
                tvUpdateStatus.text = "⚠ $msg"
                Toast.makeText(ctx, msg, Toast.LENGTH_LONG).show()
            }
        }
    }

    private data class ReleaseInfo(
        val tagName: String,
        val title: String,
        val publishedAt: String,
        val notes: String,
        val apkDownloadUrl: String,
        val apkSizeBytes: Long
    )

    private fun fetchLatestReleaseInfo(): Result<ReleaseInfo> {
        val url = URL("https://api.github.com/repos/baobaby0612-bot/studyos-2027/releases/tags/android-latest")
        val conn = (url.openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 10_000
            readTimeout = 10_000
            setRequestProperty("Accept", "application/vnd.github+json")
            setRequestProperty("User-Agent", "StudyOS-2027-Android")
        }
        return try {
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val body = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
            if (code !in 200..299) {
                return Result.failure(IllegalStateException("GitHub API lỗi HTTP $code"))
            }
            val obj = JSONObject(body)
            var apkUrl = "https://github.com/baobaby0612-bot/studyos-2027/releases/download/android-latest/StudyOS-2027.apk"
            var apkSize = 0L
            val assets = obj.optJSONArray("assets")
            if (assets != null) {
                for (i in 0 until assets.length()) {
                    val asset = assets.optJSONObject(i) ?: continue
                    val name = asset.optString("name", "")
                    if (name.endsWith(".apk", ignoreCase = true)) {
                        apkUrl = asset.optString("browser_download_url", apkUrl).ifBlank { apkUrl }
                        apkSize = asset.optLong("size", 0L)
                        break
                    }
                }
            }
            Result.success(
                ReleaseInfo(
                    tagName = obj.optString("tag_name", "android-latest"),
                    title = obj.optString("name", "StudyOS 2027 APK").ifBlank { "android-latest" },
                    publishedAt = obj.optString("published_at", ""),
                    notes = obj.optString("body", "").trim(),
                    apkDownloadUrl = apkUrl,
                    apkSizeBytes = apkSize
                )
            )
        } catch (e: Exception) {
            Result.failure(IllegalStateException("Lỗi mạng khi kiểm tra cập nhật: ${e.message}"))
        } finally {
            conn.disconnect()
        }
    }

    private fun refreshAllUi() {
        val ctx = context ?: return
        isBindingDesktopSwitch = true
        switchDesktopMode.isChecked = repo.isWebDesktopMode()
        isBindingDesktopSwitch = false

        val creds = tokenStore.getCredentials()
        if (creds != null) {
            val accountLabel = creds.email.ifBlank { creds.uid }
            tvPairStatus.text = "● Đã ghép nối: $accountLabel"
            tvPairStatus.setTextColor(ContextCompat.getColor(ctx, R.color.studyos_green))
            tvDisconnect.visibility = View.VISIBLE
        } else {
            tvPairStatus.text = "● Chưa ghép nối tài khoản StudyOS Web"
            tvPairStatus.setTextColor(ContextCompat.getColor(ctx, R.color.studyos_yellow))
            tvDisconnect.visibility = View.GONE
        }

        val lastSyncAt = repo.getLastSyncAt()
        val lastErr = repo.getLastSyncError()
        val pendingCount = repo.getPendingMutationCount()
        val snapshot = repo.loadCachedSnapshot()
        val todayIso = LocalDate.now().toString()
        val todayGoals = NativeCalendarUiLogic.visibleGoals(snapshot.goalsByDate[todayIso].orEmpty())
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
        if (pendingCount > 0) metaSb.append("\n⏳ Đang chờ đẩy $pendingCount thay đổi lên Cloud")
        if (lastErr.isNotBlank()) metaSb.append("\n⚠ $lastErr")
        tvSyncMeta.text = metaSb.toString()

        tvAppVersion.text = "Phiên bản hiện tại: ${BuildConfig.VERSION_NAME} (build ${BuildConfig.VERSION_CODE})"

        val lastOtaAt = webOtaManager.getLastOtaSyncAt()
        tvWebOtaStatus.text = if (lastOtaAt > 0L) {
            val otaTime = SimpleDateFormat("HH:mm dd/MM", Locale.getDefault()).format(Date(lastOtaAt))
            "Giao diện Web tự cập nhật: $otaTime (không cần cài lại APK)"
        } else {
            "Giao diện Web tự cập nhật: Tự động tải khi có mạng"
        }

        refreshPermissionStatus()
    }

    private fun refreshPermissionStatus() {
        val ctx = context ?: return
        val notifOk = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
        tvPermNotif.text = if (notifOk) {
            "• Quyền Thông báo: ✓ Đã bật"
        } else {
            "• Quyền Thông báo: ⚠ Chưa cấp (cần để nhắc 22:00)"
        }
        tvPermNotif.setTextColor(
            ContextCompat.getColor(ctx, if (notifOk) R.color.studyos_green else R.color.studyos_yellow)
        )

        val exactOk = StudyOSAlarmScheduler.canScheduleExact(ctx)
        tvPermAlarm.text = if (exactOk) {
            "• Báo thức chính xác (AlarmManager): ✓ Đã cấp"
        } else {
            "• Báo thức chính xác: ⚠ Chưa cấp (có thể trễ vài phút)"
        }
        tvPermAlarm.setTextColor(
            ContextCompat.getColor(ctx, if (exactOk) R.color.studyos_green else R.color.studyos_yellow)
        )

        val pm = ctx.getSystemService(Context.POWER_SERVICE) as? PowerManager
        val batteryOk = pm?.isIgnoringBatteryOptimizations(ctx.packageName) == true
        tvPermBattery.text = if (batteryOk) {
            "• Chạy nền không giới hạn pin: ✓ Đã bật"
        } else {
            "• Tối ưu hóa pin: ⚠ Nên tắt giới hạn pin cho StudyOS"
        }
        tvPermBattery.setTextColor(
            ContextCompat.getColor(ctx, if (batteryOk) R.color.studyos_green else R.color.studyos_text_muted)
        )
    }

    private fun openAppNotificationSettings() {
        val ctx = requireContext()
        val intent = Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
            putExtra(Settings.EXTRA_APP_PACKAGE, ctx.packageName)
        }
        try {
            startActivity(intent)
        } catch (_: Exception) {
            openBatteryOrAppSettings()
        }
    }

    private fun openBatteryOrAppSettings() {
        val ctx = requireContext()
        try {
            startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
        } catch (_: Exception) {
            try {
                startActivity(
                    Intent(
                        Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                        Uri.parse("package:${ctx.packageName}")
                    )
                )
            } catch (_: Exception) {
            }
        }
    }
}
