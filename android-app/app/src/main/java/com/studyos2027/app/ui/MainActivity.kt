package com.studyos2027.app.ui

import android.content.Intent
import android.os.Bundle
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.fragment.app.Fragment
import androidx.lifecycle.lifecycleScope
import com.google.android.material.bottomnavigation.BottomNavigationView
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
    private lateinit var bottomNav: BottomNavigationView

    private var todayFragment: TodayFragment? = null
    private var calendarFragment: WeekCalendarFragment? = null
    private var studyOsFragment: StudyOSHostPlaceholderFragment? = null
    private var settingsFragment: SettingsFragment? = null

    private var currentTag: String = TAG_TODAY
    private var isProgrammaticNavChange = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        tokenStore = SecureTokenStore(this)
        repo = SnapshotRepository(this)
        StudyOSAlarmScheduler.ensureChannels(this)
        WidgetSyncWorker.schedulePeriodic(this)

        bottomNav = findViewById(R.id.bottom_nav)
        initFragments(savedInstanceState)
        setupBottomNav()

        if (savedInstanceState == null) {
            selectTab(TAB_TODAY)
        } else {
            val savedTab = savedInstanceState.getString(STATE_ACTIVE_TAB, TAB_TODAY)
            selectTab(savedTab)
        }

        handleIncomingIntent(intent)
        maybeTriggerBackgroundRefresh()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleIncomingIntent(intent)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        outState.putString(STATE_ACTIVE_TAB, tagToTabName(currentTag))
    }

    private fun initFragments(savedInstanceState: Bundle?) {
        val fm = supportFragmentManager
        if (savedInstanceState != null) {
            todayFragment = fm.findFragmentByTag(TAG_TODAY) as? TodayFragment
            calendarFragment = fm.findFragmentByTag(TAG_CALENDAR) as? WeekCalendarFragment
            studyOsFragment = fm.findFragmentByTag(TAG_STUDYOS) as? StudyOSHostPlaceholderFragment
            settingsFragment = fm.findFragmentByTag(TAG_SETTINGS) as? SettingsFragment
        }

        val tx = fm.beginTransaction()
        if (todayFragment == null) {
            todayFragment = TodayFragment()
            tx.add(R.id.main_fragment_container, todayFragment!!, TAG_TODAY)
        }
        if (calendarFragment == null) {
            calendarFragment = WeekCalendarFragment()
            tx.add(R.id.main_fragment_container, calendarFragment!!, TAG_CALENDAR).hide(calendarFragment!!)
        }
        if (studyOsFragment == null) {
            studyOsFragment = StudyOSHostPlaceholderFragment()
            tx.add(R.id.main_fragment_container, studyOsFragment!!, TAG_STUDYOS).hide(studyOsFragment!!)
        }
        if (settingsFragment == null) {
            settingsFragment = SettingsFragment()
            tx.add(R.id.main_fragment_container, settingsFragment!!, TAG_SETTINGS).hide(settingsFragment!!)
        }
        tx.commitNow()
    }

    private fun setupBottomNav() {
        bottomNav.setOnItemSelectedListener { item ->
            if (isProgrammaticNavChange) return@setOnItemSelectedListener true
            when (item.itemId) {
                R.id.nav_today -> {
                    showFragmentByTag(TAG_TODAY)
                    true
                }
                R.id.nav_calendar -> {
                    showFragmentByTag(TAG_CALENDAR)
                    true
                }
                R.id.nav_studyos -> {
                    showFragmentByTag(TAG_STUDYOS)
                    true
                }
                R.id.nav_settings -> {
                    showFragmentByTag(TAG_SETTINGS)
                    true
                }
                else -> false
            }
        }
    }

    fun openTodayTab() = selectTab(TAB_TODAY)

    fun openCalendarTab(isoDate: String? = null) {
        if (!isoDate.isNullOrBlank()) {
            calendarFragment?.focusDate(isoDate)
        }
        selectTab(TAB_CALENDAR)
    }

    fun openStudyOSTab(webPath: String? = null) {
        studyOsFragment?.setPendingWebPath(webPath)
        selectTab(TAB_STUDYOS)
    }

    fun openSettingsTab() = selectTab(TAB_SETTINGS)

    private fun selectTab(tabName: String) {
        val (tag, menuId) = when (tabName.lowercase()) {
            TAB_CALENDAR -> TAG_CALENDAR to R.id.nav_calendar
            TAB_STUDYOS -> TAG_STUDYOS to R.id.nav_studyos
            TAB_SETTINGS -> TAG_SETTINGS to R.id.nav_settings
            else -> TAG_TODAY to R.id.nav_today
        }
        showFragmentByTag(tag)
        if (bottomNav.selectedItemId != menuId) {
            isProgrammaticNavChange = true
            bottomNav.selectedItemId = menuId
            isProgrammaticNavChange = false
        }
    }

    private fun showFragmentByTag(targetTag: String) {
        currentTag = targetTag
        val all: List<Pair<String, Fragment?>> = listOf(
            TAG_TODAY to todayFragment,
            TAG_CALENDAR to calendarFragment,
            TAG_STUDYOS to studyOsFragment,
            TAG_SETTINGS to settingsFragment
        )
        val tx = supportFragmentManager.beginTransaction()
        for ((tag, frag) in all) {
            if (frag == null) continue
            if (tag == targetTag) {
                tx.show(frag)
            } else {
                tx.hide(frag)
            }
        }
        tx.commitAllowingStateLoss()
    }

    private fun tagToTabName(tag: String): String {
        return when (tag) {
            TAG_CALENDAR -> TAB_CALENDAR
            TAG_STUDYOS -> TAB_STUDYOS
            TAG_SETTINGS -> TAB_SETTINGS
            else -> TAB_TODAY
        }
    }

    private fun handleIncomingIntent(incoming: Intent?) {
        if (incoming == null) return

        // 1. Deep-link studyos://pair?payload=...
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
                routeToTab(qTab, qDate, qWeb)
                return
            }
        }

        // 2. Notification / Shortcut Intent extras
        val openTab = incoming.getStringExtra(EXTRA_OPEN_TAB)
        val openDate = incoming.getStringExtra(EXTRA_OPEN_DATE)
        val webPath = incoming.getStringExtra(EXTRA_WEB_PATH)
        if (!openTab.isNullOrBlank() || !openDate.isNullOrBlank() || !webPath.isNullOrBlank()) {
            routeToTab(openTab, openDate, webPath)
        }
    }

    private fun routeToTab(tab: String?, dateIso: String?, webPath: String?) {
        when (tab?.trim()?.lowercase()) {
            TAB_CALENDAR -> openCalendarTab(dateIso)
            TAB_STUDYOS -> openStudyOSTab(webPath)
            TAB_SETTINGS -> openSettingsTab()
            TAB_TODAY -> openTodayTab()
            else -> {
                if (!dateIso.isNullOrBlank()) {
                    openCalendarTab(dateIso)
                } else if (!webPath.isNullOrBlank()) {
                    openStudyOSTab(webPath)
                }
            }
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
        AppSyncBus.notifyUpdated()
        selectTab(TAB_SETTINGS)
        Toast.makeText(
            this,
            "Đã ghép nối 1 chạm (${parsed.email.ifEmpty { parsed.uid }})!",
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

        private const val TAG_TODAY = "frag_today"
        private const val TAG_CALENDAR = "frag_calendar"
        private const val TAG_STUDYOS = "frag_studyos"
        private const val TAG_SETTINGS = "frag_settings"
        private const val STATE_ACTIVE_TAB = "state_active_tab"
    }
}
