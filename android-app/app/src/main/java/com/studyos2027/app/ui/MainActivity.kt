package com.studyos2027.app.ui

import android.content.Intent
import android.os.Bundle
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.lifecycle.lifecycleScope
import com.studyos2027.app.R
import com.studyos2027.app.alarm.StudyOSAlarmScheduler
import com.studyos2027.app.data.AppSyncBus
import com.studyos2027.app.data.PairingPayloadParser
import com.studyos2027.app.data.SecureTokenStore
import com.studyos2027.app.data.SnapshotRepository
import com.studyos2027.app.data.WidgetSyncWorker
import com.studyos2027.app.widget.WidgetUpdater
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

class MainActivity : AppCompatActivity() {

    private lateinit var tokenStore: SecureTokenStore
    private lateinit var repo: SnapshotRepository
    private var studyOsFragment: StudyOSWebFragment? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        tokenStore = SecureTokenStore(this)
        repo = SnapshotRepository(this)
        StudyOSAlarmScheduler.ensureChannels(this)
        WidgetSyncWorker.schedulePeriodic(this)

        initWebFragment(savedInstanceState)
        handleIncomingIntent(intent)
        maybeTriggerBackgroundRefresh()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleIncomingIntent(intent)
    }

    private fun initWebFragment(savedInstanceState: Bundle?) {
        val fm = supportFragmentManager
        if (savedInstanceState != null) {
            studyOsFragment = fm.findFragmentByTag(TAG_STUDYOS) as? StudyOSWebFragment
        }
        if (studyOsFragment == null) {
            studyOsFragment = StudyOSWebFragment()
            fm.beginTransaction()
                .replace(R.id.main_fragment_container, studyOsFragment!!, TAG_STUDYOS)
                .commitNow()
        }
    }

    fun openSettingsScreen() {
        startActivity(Intent(this, SettingsActivity::class.java))
    }

    fun openStudyOSRoute(webPath: String?) {
        val clean = webPath?.trim().orEmpty()
        if (clean.isNotEmpty()) {
            studyOsFragment?.setPendingWebPath(clean)
        }
    }

    private fun handleIncomingIntent(incoming: Intent?) {
        if (incoming == null) return

        // 1. Deep-link studyos://pair?payload=... or studyos://open?...
        val data = incoming.data
        if (data != null && data.scheme.equals("studyos", ignoreCase = true)) {
            if (data.host.equals("pair", ignoreCase = true)) {
                applyPairingFromDeepLink(data.toString())
                return
            }
            if (data.host.equals("open", ignoreCase = true)) {
                val qTab = data.getQueryParameter("tab")
                val qDate = data.getQueryParameter("date")
                val qWeb = data.getQueryParameter("path")
                routeFromIntent(qTab, qDate, qWeb)
                return
            }
        }

        // 2. Notification / Shortcut / Widget Intent extras
        val openTab = incoming.getStringExtra(EXTRA_OPEN_TAB)
        val openDate = incoming.getStringExtra(EXTRA_OPEN_DATE)
        val webPath = incoming.getStringExtra(EXTRA_WEB_PATH)
        if (!openTab.isNullOrBlank() || !openDate.isNullOrBlank() || !webPath.isNullOrBlank()) {
            routeFromIntent(openTab, openDate, webPath)
        }
    }

    private fun routeFromIntent(tab: String?, dateIso: String?, webPath: String?) {
        if (tab?.trim().equals(TAB_SETTINGS, ignoreCase = true)) {
            openSettingsScreen()
            return
        }
        val resolvedRoute = NativeWebBridgeCodec.resolveRoutePathFromIntent(tab, dateIso, webPath)
        if (resolvedRoute.isNotEmpty()) {
            openStudyOSRoute(resolvedRoute)
        }
    }

    private fun applyPairingFromDeepLink(rawUri: String) {
        val parsed = PairingPayloadParser.parse(rawUri)
        if (parsed == null || !parsed.isValid) {
            Toast.makeText(
                this,
                "Mã ghép nối không hợp lệ. Hãy thử lại từ StudyOS Web.",
                Toast.LENGTH_LONG
            ).show()
            return
        }
        tokenStore.savePairing(parsed)
        WidgetSyncWorker.schedulePeriodic(this)
        AppSyncBus.notifyUpdated(fromWeb = false)

        val accountLabel = parsed.email.ifEmpty { parsed.uid }
        Toast.makeText(
            this,
            "Đã ghép nối 1 chạm ($accountLabel) — Đang tải dữ liệu StudyOS!",
            Toast.LENGTH_SHORT
        ).show()

        lifecycleScope.launch(Dispatchers.IO) {
            repo.syncNow()
            WidgetUpdater.updateAllWidgets(this@MainActivity)
            StudyOSAlarmScheduler.rescheduleAll(this@MainActivity)
        }
    }

    private fun maybeTriggerBackgroundRefresh() {
        if (!repo.isPaired()) return
        val ageMs = System.currentTimeMillis() - repo.getLastSyncAt()
        if (ageMs < 2 * 60 * 1000L && repo.getPendingMutationCount() == 0) return

        lifecycleScope.launch(Dispatchers.IO) {
            repo.syncNow()
            WidgetUpdater.updateAllWidgets(this@MainActivity)
            StudyOSAlarmScheduler.rescheduleAll(this@MainActivity)
        }
    }

    companion object {
        const val EXTRA_OPEN_TAB = "extra_open_tab"
        const val EXTRA_OPEN_DATE = "extra_open_date"
        const val EXTRA_WEB_PATH = DeepLinkHelper.EXTRA_WEB_PATH

        const val TAB_TODAY = "today"
        const val TAB_CALENDAR = "calendar"
        const val TAB_STUDYOS = "studyos"
        const val TAB_SETTINGS = "settings"

        private const val TAG_STUDYOS = "frag_studyos"
    }
}
