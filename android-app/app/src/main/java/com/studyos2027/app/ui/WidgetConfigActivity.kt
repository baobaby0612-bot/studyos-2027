package com.studyos2027.app.ui

import android.appwidget.AppWidgetManager
import android.content.Intent
import android.os.Bundle
import android.view.View
import android.widget.RadioGroup
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import com.google.android.material.button.MaterialButton
import com.google.android.material.card.MaterialCardView
import com.google.android.material.checkbox.MaterialCheckBox
import com.google.android.material.radiobutton.MaterialRadioButton
import com.google.android.material.slider.Slider
import com.studyos2027.app.R
import com.studyos2027.app.data.SnapshotRepository
import com.studyos2027.app.data.WeekLayoutMode
import com.studyos2027.app.data.WidgetConfig
import com.studyos2027.app.data.WidgetThemeId
import com.studyos2027.app.widget.DashboardWidgetProvider
import com.studyos2027.app.widget.TodayGoalsWidgetProvider
import com.studyos2027.app.widget.TodayScheduleWidgetProvider
import com.studyos2027.app.widget.WeekScheduleWidgetProvider

class WidgetConfigActivity : AppCompatActivity() {

    private var appWidgetId: Int = AppWidgetManager.INVALID_APPWIDGET_ID
    private var providerClassName: String = ""

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setResult(RESULT_CANCELED)
        setContentView(R.layout.activity_widget_config)

        appWidgetId = intent?.extras?.getInt(
            AppWidgetManager.EXTRA_APPWIDGET_ID,
            AppWidgetManager.INVALID_APPWIDGET_ID
        ) ?: AppWidgetManager.INVALID_APPWIDGET_ID

        if (appWidgetId == AppWidgetManager.INVALID_APPWIDGET_ID) {
            finish()
            return
        }

        val mgr = AppWidgetManager.getInstance(this)
        val info = mgr.getAppWidgetInfo(appWidgetId)
        providerClassName = info?.provider?.className.orEmpty()

        val repo = SnapshotRepository(this)
        val snapshot = repo.loadCachedSnapshot()
        val currentCfg = repo.getWidgetConfig(appWidgetId, snapshot)

        val tvTitle = findViewById<TextView>(R.id.tv_cfg_title)
        val tvAlpha = findViewById<TextView>(R.id.tv_alpha_label)
        val sliderAlpha = findViewById<Slider>(R.id.slider_bg_alpha)
        val cardSources = findViewById<MaterialCardView>(R.id.card_cfg_schedule_sources)
        val cardWeekOptions = findViewById<MaterialCardView>(R.id.card_cfg_week_options)
        val cardDash = findViewById<MaterialCardView>(R.id.card_cfg_dashboard_modules)

        val chkSchool = findViewById<MaterialCheckBox>(R.id.chk_show_school)
        val chkFixed = findViewById<MaterialCheckBox>(R.id.chk_show_fixed)
        val chkTasks = findViewById<MaterialCheckBox>(R.id.chk_show_tasks)

        val rgWeekLayout = findViewById<RadioGroup>(R.id.rg_week_layout_mode)
        val rbWeekList = findViewById<MaterialRadioButton>(R.id.rb_week_list)
        val rbWeekSession = findViewById<MaterialRadioButton>(R.id.rb_week_session)

        val rgTheme = findViewById<RadioGroup>(R.id.rg_widget_theme)
        val rbThemeDark = findViewById<MaterialRadioButton>(R.id.rb_theme_dark_pastel)
        val rbThemeForest = findViewById<MaterialRadioButton>(R.id.rb_theme_forest_dark)
        val rbThemeYou = findViewById<MaterialRadioButton>(R.id.rb_theme_material_you)

        val chkCompactSchool = findViewById<MaterialCheckBox>(R.id.chk_compact_school)
        val chkShowFilterChips = findViewById<MaterialCheckBox>(R.id.chk_show_filter_chips)

        val chkModCountdown = findViewById<MaterialCheckBox>(R.id.chk_mod_countdown)
        val chkModGoals = findViewById<MaterialCheckBox>(R.id.chk_mod_goals)
        val chkModSchedule = findViewById<MaterialCheckBox>(R.id.chk_mod_schedule)
        val chkModJournal = findViewById<MaterialCheckBox>(R.id.chk_mod_journal)

        val isGoals = providerClassName == TodayGoalsWidgetProvider::class.java.name
        val isSchedule = providerClassName == TodayScheduleWidgetProvider::class.java.name
        val isWeek = providerClassName == WeekScheduleWidgetProvider::class.java.name
        val isDashboard = providerClassName == DashboardWidgetProvider::class.java.name

        tvTitle.text = when {
            isGoals -> "🎯 Cấu hình · Mục tiêu ngày"
            isSchedule -> "📅 Cấu hình · Lịch hôm nay"
            isWeek -> "🗓 Cấu hình · Lịch Tuần 7 Cột"
            isDashboard -> "🧩 Cấu hình · Tổng hợp"
            else -> "⚙ Cấu hình Widget StudyOS"
        }

        cardSources.visibility = if (isGoals) View.GONE else View.VISIBLE
        cardWeekOptions.visibility = if (isWeek) View.VISIBLE else View.GONE
        cardDash.visibility = if (isDashboard || (!isGoals && !isSchedule && !isWeek)) View.VISIBLE else View.GONE

        sliderAlpha.value = currentCfg.bgAlphaPercent.coerceIn(80, 100).toFloat()
        tvAlpha.text = "Độ mờ nền Widget: ${sliderAlpha.value.toInt()}%"
        sliderAlpha.addOnChangeListener { _, value, _ ->
            tvAlpha.text = "Độ mờ nền Widget: ${value.toInt()}%"
        }

        chkSchool.isChecked = currentCfg.showSchoolTkb
        chkFixed.isChecked = currentCfg.showFixedTkb
        chkTasks.isChecked = currentCfg.showTasks

        if (currentCfg.weekLayoutMode == WeekLayoutMode.SESSION_GRID) {
            rbWeekSession.isChecked = true
        } else {
            rbWeekList.isChecked = true
        }

        when (currentCfg.themeId) {
            WidgetThemeId.FOREST_DARK -> rbThemeForest.isChecked = true
            WidgetThemeId.MATERIAL_YOU -> rbThemeYou.isChecked = true
            WidgetThemeId.DARK_PASTEL -> rbThemeDark.isChecked = true
        }

        chkCompactSchool.isChecked = currentCfg.compactSchoolPeriods
        chkShowFilterChips.isChecked = currentCfg.showFilterChips

        chkModCountdown.isChecked = "countdown" in currentCfg.dashboardModules
        chkModGoals.isChecked = "goals" in currentCfg.dashboardModules
        chkModSchedule.isChecked = "schedule" in currentCfg.dashboardModules
        chkModJournal.isChecked = "journal" in currentCfg.dashboardModules

        findViewById<MaterialButton>(R.id.btn_cfg_cancel).setOnClickListener {
            setResult(RESULT_CANCELED)
            finish()
        }

        findViewById<MaterialButton>(R.id.btn_cfg_save).setOnClickListener {
            val selectedModules = mutableListOf<String>()
            if (chkModCountdown.isChecked) selectedModules.add("countdown")
            if (chkModGoals.isChecked) selectedModules.add("goals")
            if (chkModSchedule.isChecked) selectedModules.add("schedule")
            if (chkModJournal.isChecked) selectedModules.add("journal")

            if (cardDash.visibility == View.VISIBLE && selectedModules.isEmpty()) {
                Toast.makeText(this, "Cần chọn ít nhất 1 khối trong Widget Tổng hợp.", Toast.LENGTH_SHORT).show()
                return@setOnClickListener
            }

            val selectedLayoutMode = if (cardWeekOptions.visibility == View.VISIBLE) {
                if (rgWeekLayout.checkedRadioButtonId == R.id.rb_week_session) {
                    WeekLayoutMode.SESSION_GRID
                } else {
                    WeekLayoutMode.LIST_COLUMNS
                }
            } else {
                currentCfg.weekLayoutMode
            }

            val selectedThemeId = if (cardWeekOptions.visibility == View.VISIBLE) {
                when (rgTheme.checkedRadioButtonId) {
                    R.id.rb_theme_forest_dark -> WidgetThemeId.FOREST_DARK
                    R.id.rb_theme_material_you -> WidgetThemeId.MATERIAL_YOU
                    else -> WidgetThemeId.DARK_PASTEL
                }
            } else {
                currentCfg.themeId
            }

            val updated = WidgetConfig(
                appWidgetId = appWidgetId,
                showSchoolTkb = chkSchool.isChecked,
                showFixedTkb = chkFixed.isChecked,
                showTasks = chkTasks.isChecked,
                dashboardModules = if (selectedModules.isNotEmpty()) selectedModules else currentCfg.dashboardModules,
                bgAlphaPercent = sliderAlpha.value.toInt().coerceIn(80, 100),
                configured = true,
                weekLayoutMode = selectedLayoutMode,
                themeId = selectedThemeId,
                compactSchoolPeriods = if (cardWeekOptions.visibility == View.VISIBLE) chkCompactSchool.isChecked else currentCfg.compactSchoolPeriods,
                showFilterChips = if (cardWeekOptions.visibility == View.VISIBLE) chkShowFilterChips.isChecked else currentCfg.showFilterChips
            )
            repo.saveWidgetConfig(updated)

            when {
                isGoals -> TodayGoalsWidgetProvider.updateWidget(this, mgr, appWidgetId)
                isSchedule -> TodayScheduleWidgetProvider.updateWidget(this, mgr, appWidgetId)
                isWeek -> WeekScheduleWidgetProvider.updateWidget(this, mgr, appWidgetId)
                else -> DashboardWidgetProvider.updateWidget(this, mgr, appWidgetId)
            }

            val resultValue = Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)
            setResult(RESULT_OK, resultValue)
            finish()
        }
    }
}
