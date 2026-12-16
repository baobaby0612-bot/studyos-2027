package com.studyos2027.app.ui

import android.app.DatePickerDialog
import android.app.TimePickerDialog
import android.content.Intent
import android.graphics.Color
import android.graphics.Paint
import android.os.Bundle
import android.text.TextUtils
import android.view.View
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import com.google.android.material.button.MaterialButton
import com.google.android.material.card.MaterialCardView
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.studyos2027.app.R
import com.studyos2027.app.alarm.StudyOSAlarmScheduler
import com.studyos2027.app.data.ReminderConfig
import com.studyos2027.app.data.ScheduleSource
import com.studyos2027.app.data.ScheduleTimelineBuilder
import com.studyos2027.app.data.ScheduleTimelineItem
import com.studyos2027.app.data.SnapshotRepository
import com.studyos2027.app.data.WidgetSyncWorker
import com.studyos2027.app.widget.WidgetUpdater
import java.time.LocalDate
import java.time.LocalTime
import kotlin.math.roundToInt

class WidgetQuickActionActivity : AppCompatActivity() {

    private lateinit var repo: SnapshotRepository
    private lateinit var logic: WidgetQuickActionLogic

    // Shell views
    private lateinit var popupBackdrop: FrameLayout
    private lateinit var popupCard: MaterialCardView
    private lateinit var tvPopupBack: TextView
    private lateinit var ivPopupDot: ImageView
    private lateinit var tvPopupBadge: TextView
    private lateinit var tvPopupTitle: TextView
    private lateinit var tvPopupClose: TextView

    // Panels
    private lateinit var panelItemDetail: LinearLayout
    private lateinit var panelQuickForm: LinearLayout
    private lateinit var panelDayOverview: LinearLayout

    // Detail views
    private lateinit var tvDetailTitle: TextView
    private lateinit var tvDetailStatusPill: TextView
    private lateinit var tvDetailTimeLine: TextView
    private lateinit var tvDetailReminder: TextView
    private lateinit var tvDetailNotes: TextView
    private lateinit var groupTaskActions: LinearLayout
    private lateinit var btnTaskToggleDone: MaterialButton
    private lateinit var btnTaskEdit: MaterialButton
    private lateinit var btnTaskDelete: MaterialButton
    private lateinit var groupFixedActions: LinearLayout
    private lateinit var btnFixedAddTaskDay: MaterialButton
    private lateinit var btnFixedEdit: MaterialButton
    private lateinit var btnFixedDelete: MaterialButton
    private lateinit var groupSchoolSection: LinearLayout
    private lateinit var llSchoolPeriods: LinearLayout
    private lateinit var tvSchoolBtvnHeader: TextView
    private lateinit var llSchoolDayTasks: LinearLayout
    private lateinit var tvSchoolBtvnEmpty: TextView
    private lateinit var groupSchoolPeriodPicker: LinearLayout
    private lateinit var llSchoolPeriodChips: LinearLayout
    private lateinit var chipTagBtvn: TextView
    private lateinit var chipTagTest: TextView
    private lateinit var chipTagBring: TextView
    private lateinit var etSchoolBtvnInput: EditText
    private lateinit var btnSchoolBtvnAdd: MaterialButton

    // Quick form views
    private lateinit var etFormTitle: EditText
    private lateinit var rowFormDate: LinearLayout
    private lateinit var tvFormDateBtn: TextView
    private lateinit var rowFormDow: LinearLayout
    private lateinit var llFormDowChips: LinearLayout
    private lateinit var tvFormStartTime: TextView
    private lateinit var tvFormEndTime: TextView
    private lateinit var chipDur45: TextView
    private lateinit var chipDur60: TextView
    private lateinit var chipDur90: TextView
    private lateinit var chipDur120: TextView
    private lateinit var llFormSubjects: LinearLayout
    private lateinit var rowFormStatus: LinearLayout
    private lateinit var llFormStatusChips: LinearLayout
    private lateinit var llFormReminders: LinearLayout
    private lateinit var rowFormNotes: LinearLayout
    private lateinit var etFormNotes: EditText
    private lateinit var btnFormCancel: MaterialButton
    private lateinit var btnFormSave: MaterialButton

    // Day overview views
    private lateinit var tvOverviewSummary: TextView
    private lateinit var llOverviewItems: LinearLayout
    private lateinit var tvOverviewEmpty: TextView
    private lateinit var btnOverviewAdd: MaterialButton

    // Navigation & form state
    private var currentRequest: QuickActionRequest = QuickActionRequest(
        mode = QuickActionMode.QUICK_ADD,
        isoDate = LocalDate.now().toString()
    )
    private var backToDayOverviewIso: String? = null
    private var backToDetailRequest: QuickActionRequest? = null

    private enum class FormTargetKind {
        NEW_TASK, EDIT_TASK, EDIT_FIXED
    }

    private var formKind: FormTargetKind = FormTargetKind.NEW_TASK
    private var editingTaskId: String? = null
    private var editingFixedId: String? = null
    private var formDateIso: String = LocalDate.now().toString()
    private var formDowMon1: Int = 1
    private var formStartMin: Int = 19 * 60
    private var formEndMin: Int = 20 * 60
    private var formSubject: String = "other"
    private var formStatus: String = "todo"
    private var formReminderLead: Int = 15 // -1 = disabled, 0/5/15/30/60

    private var selectedSchoolPeriodId: String = ""
    private var selectedSchoolTag: String = "BTVN"

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_widget_quick_action)

        repo = SnapshotRepository(this)
        logic = WidgetQuickActionLogic(RepositoryQuickActionStore(repo))

        bindViews()
        applyPopupCardWidthCap()
        setupStaticListeners()
        setupBackNavigation()
        loadFromIntent(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        backToDayOverviewIso = null
        backToDetailRequest = null
        loadFromIntent(intent)
    }

    private fun bindViews() {
        popupBackdrop = findViewById(R.id.popup_backdrop)
        popupCard = findViewById(R.id.popup_card)
        tvPopupBack = findViewById(R.id.tv_popup_back)
        ivPopupDot = findViewById(R.id.iv_popup_dot)
        tvPopupBadge = findViewById(R.id.tv_popup_badge)
        tvPopupTitle = findViewById(R.id.tv_popup_title)
        tvPopupClose = findViewById(R.id.tv_popup_close)

        panelItemDetail = findViewById(R.id.panel_item_detail)
        panelQuickForm = findViewById(R.id.panel_quick_form)
        panelDayOverview = findViewById(R.id.panel_day_overview)

        tvDetailTitle = findViewById(R.id.tv_detail_title)
        tvDetailStatusPill = findViewById(R.id.tv_detail_status_pill)
        tvDetailTimeLine = findViewById(R.id.tv_detail_time_line)
        tvDetailReminder = findViewById(R.id.tv_detail_reminder)
        tvDetailNotes = findViewById(R.id.tv_detail_notes)
        groupTaskActions = findViewById(R.id.group_task_actions)
        btnTaskToggleDone = findViewById(R.id.btn_task_toggle_done)
        btnTaskEdit = findViewById(R.id.btn_task_edit)
        btnTaskDelete = findViewById(R.id.btn_task_delete)
        groupFixedActions = findViewById(R.id.group_fixed_actions)
        btnFixedAddTaskDay = findViewById(R.id.btn_fixed_add_task_day)
        btnFixedEdit = findViewById(R.id.btn_fixed_edit)
        btnFixedDelete = findViewById(R.id.btn_fixed_delete)
        groupSchoolSection = findViewById(R.id.group_school_section)
        llSchoolPeriods = findViewById(R.id.ll_school_periods)
        tvSchoolBtvnHeader = findViewById(R.id.tv_school_btvn_header)
        llSchoolDayTasks = findViewById(R.id.ll_school_day_tasks)
        tvSchoolBtvnEmpty = findViewById(R.id.tv_school_btvn_empty)
        groupSchoolPeriodPicker = findViewById(R.id.group_school_period_picker)
        llSchoolPeriodChips = findViewById(R.id.ll_school_period_chips)
        chipTagBtvn = findViewById(R.id.chip_tag_btvn)
        chipTagTest = findViewById(R.id.chip_tag_test)
        chipTagBring = findViewById(R.id.chip_tag_bring)
        etSchoolBtvnInput = findViewById(R.id.et_school_btvn_input)
        btnSchoolBtvnAdd = findViewById(R.id.btn_school_btvn_add)

        etFormTitle = findViewById(R.id.et_form_title)
        rowFormDate = findViewById(R.id.row_form_date)
        tvFormDateBtn = findViewById(R.id.tv_form_date_btn)
        rowFormDow = findViewById(R.id.row_form_dow)
        llFormDowChips = findViewById(R.id.ll_form_dow_chips)
        tvFormStartTime = findViewById(R.id.tv_form_start_time)
        tvFormEndTime = findViewById(R.id.tv_form_end_time)
        chipDur45 = findViewById(R.id.chip_dur_45)
        chipDur60 = findViewById(R.id.chip_dur_60)
        chipDur90 = findViewById(R.id.chip_dur_90)
        chipDur120 = findViewById(R.id.chip_dur_120)
        llFormSubjects = findViewById(R.id.ll_form_subjects)
        rowFormStatus = findViewById(R.id.row_form_status)
        llFormStatusChips = findViewById(R.id.ll_form_status_chips)
        llFormReminders = findViewById(R.id.ll_form_reminders)
        rowFormNotes = findViewById(R.id.row_form_notes)
        etFormNotes = findViewById(R.id.et_form_notes)
        btnFormCancel = findViewById(R.id.btn_form_cancel)
        btnFormSave = findViewById(R.id.btn_form_save)

        tvOverviewSummary = findViewById(R.id.tv_overview_summary)
        llOverviewItems = findViewById(R.id.ll_overview_items)
        tvOverviewEmpty = findViewById(R.id.tv_overview_empty)
        btnOverviewAdd = findViewById(R.id.btn_overview_add)
    }

    private fun applyPopupCardWidthCap() {
        val density = resources.displayMetrics.density
        val maxCardWidthPx = (420f * density).roundToInt()
        val horizontalMarginPx = (28f * density).roundToInt()
        val screenW = resources.displayMetrics.widthPixels
        if (screenW - horizontalMarginPx > maxCardWidthPx) {
            val lp = popupCard.layoutParams as FrameLayout.LayoutParams
            lp.width = maxCardWidthPx
            popupCard.layoutParams = lp
        }
    }

    private fun setupStaticListeners() {
        popupBackdrop.setOnClickListener { finish() }
        popupCard.setOnClickListener { /* Chặn truyền click ra dim backdrop */ }
        tvPopupClose.setOnClickListener { finish() }
        tvPopupBack.setOnClickListener { handleBackAction() }

        chipTagBtvn.setOnClickListener { selectSchoolTag("BTVN") }
        chipTagTest.setOnClickListener { selectSchoolTag("Kiểm tra") }
        chipTagBring.setOnClickListener { selectSchoolTag("Mang đồ") }

        etSchoolBtvnInput.setOnEditorActionListener { _, actionId, _ ->
            if (actionId == EditorInfo.IME_ACTION_DONE) {
                btnSchoolBtvnAdd.performClick()
                true
            } else {
                false
            }
        }

        tvFormDateBtn.setOnClickListener { openDatePicker() }
        tvFormStartTime.setOnClickListener { openTimePicker(isStart = true) }
        tvFormEndTime.setOnClickListener { openTimePicker(isStart = false) }

        chipDur45.setOnClickListener { applyDurationChip(45) }
        chipDur60.setOnClickListener { applyDurationChip(60) }
        chipDur90.setOnClickListener { applyDurationChip(90) }
        chipDur120.setOnClickListener { applyDurationChip(120) }

        btnFormCancel.setOnClickListener { handleBackAction() }
        btnFormSave.setOnClickListener { saveQuickForm() }
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                handleBackAction()
            }
        })
    }

    private fun handleBackAction() {
        val detailBack = backToDetailRequest
        if (panelQuickForm.visibility == View.VISIBLE && detailBack != null) {
            backToDetailRequest = null
            currentRequest = detailBack
            renderCurrentRequest()
            return
        }
        val dayBack = backToDayOverviewIso
        if (dayBack != null && (panelItemDetail.visibility == View.VISIBLE || panelQuickForm.visibility == View.VISIBLE)) {
            backToDetailRequest = null
            backToDayOverviewIso = null
            currentRequest = QuickActionRequest(
                mode = QuickActionMode.DAY_OVERVIEW,
                appWidgetId = currentRequest.appWidgetId,
                isoDate = dayBack
            )
            renderCurrentRequest()
            return
        }
        finish()
    }

    private fun loadFromIntent(incoming: Intent?) {
        val todayIso = LocalDate.now().toString()
        currentRequest = WidgetQuickActionLogic.parseRequestFromBundle(incoming?.extras, todayIso)
        selectedSchoolPeriodId = currentRequest.groupedPeriodIds.firstOrNull().orEmpty()
        selectedSchoolTag = "BTVN"
        renderCurrentRequest()
    }

    private fun renderCurrentRequest() {
        val snapshot = logic.loadSnapshot()
        val now = LocalTime.now()
        val nowMin = now.hour * 60 + now.minute
        val config = if (currentRequest.appWidgetId != android.appwidget.AppWidgetManager.INVALID_APPWIDGET_ID) {
            repo.getWidgetConfig(currentRequest.appWidgetId, snapshot)
        } else {
            null
        }
        val compactSchool = config?.compactSchoolPeriods ?: true

        val resolved = WidgetQuickActionLogic.resolveTarget(
            snapshot = snapshot,
            request = currentRequest,
            compactSchoolPeriods = compactSchool,
            nowMinutesOfDay = nowMin
        )

        when (resolved) {
            is ResolvedQuickTarget.TaskTarget -> renderTaskDetail(resolved, snapshot.reminders.defaultLeadMinutes, snapshot.reminders.enabled && snapshot.reminders.notifyTasks)
            is ResolvedQuickTarget.FixedTarget -> renderFixedDetail(resolved, snapshot.reminders.defaultLeadMinutes, snapshot.reminders.enabled && snapshot.reminders.notifyFixedTkb)
            is ResolvedQuickTarget.SchoolTarget -> renderSchoolDetail(resolved)
            is ResolvedQuickTarget.QuickAddTarget -> openQuickAddForm(resolved.isoDate, resolved.defaultStartMin, resolved.defaultEndMin)
            is ResolvedQuickTarget.DayOverviewTarget -> renderDayOverview(resolved)
            is ResolvedQuickTarget.NotFoundTarget -> {
                Toast.makeText(this, resolved.reason, Toast.LENGTH_SHORT).show()
                backToDetailRequest = null
                val dayBack = backToDayOverviewIso
                if (dayBack != null) {
                    backToDayOverviewIso = null
                    currentRequest = QuickActionRequest(
                        mode = QuickActionMode.DAY_OVERVIEW,
                        appWidgetId = currentRequest.appWidgetId,
                        isoDate = dayBack
                    )
                    renderCurrentRequest()
                } else {
                    openQuickAddForm(resolved.isoDate, 19 * 60, 20 * 60)
                }
            }
        }
    }

    private fun updateHeader(
        badgeText: String,
        titleText: String,
        dotColorHex: String,
        showBack: Boolean
    ) {
        tvPopupBadge.text = badgeText
        tvPopupTitle.text = titleText
        ivPopupDot.setColorFilter(WidgetUpdater.parseColorSafe(dotColorHex, Color.parseColor("#9F85F7")))
        tvPopupBack.visibility = if (showBack) View.VISIBLE else View.GONE
    }

    private fun showOnlyPanel(panel: View) {
        panelItemDetail.visibility = if (panel === panelItemDetail) View.VISIBLE else View.GONE
        panelQuickForm.visibility = if (panel === panelQuickForm) View.VISIBLE else View.GONE
        panelDayOverview.visibility = if (panel === panelDayOverview) View.VISIBLE else View.GONE
    }

    private fun renderTaskDetail(
        target: ResolvedQuickTarget.TaskTarget,
        defaultLead: Int,
        defaultTaskNotify: Boolean
    ) {
        val task = target.task
        val isDone = task.status == "done"
        val colorHex = if (isDone) "#6EE7B7" else ScheduleTimelineBuilder.subjectColor(task.subject)
        updateHeader(
            badgeText = "VIỆC RIÊNG · ${WidgetQuickActionLogic.subjectDisplayName(task.subject).uppercase()}",
            titleText = "Chi tiết công việc",
            dotColorHex = colorHex,
            showBack = backToDayOverviewIso != null
        )
        showOnlyPanel(panelItemDetail)
        groupTaskActions.visibility = View.VISIBLE
        groupFixedActions.visibility = View.GONE
        groupSchoolSection.visibility = View.GONE

        tvDetailTitle.text = task.title
        tvDetailTitle.paintFlags = if (isDone) {
            Paint.STRIKE_THRU_TEXT_FLAG or Paint.ANTI_ALIAS_FLAG
        } else {
            Paint.ANTI_ALIAS_FLAG
        }

        tvDetailStatusPill.visibility = View.VISIBLE
        when (task.status) {
            "done" -> {
                tvDetailStatusPill.text = "✓ Hoàn thành"
                tvDetailStatusPill.setTextColor(ContextCompat.getColor(this, R.color.studyos_green))
            }
            "in_progress" -> {
                tvDetailStatusPill.text = "⏳ Đang làm"
                tvDetailStatusPill.setTextColor(ContextCompat.getColor(this, R.color.studyos_yellow))
            }
            "canceled" -> {
                tvDetailStatusPill.text = "Đã hủy"
                tvDetailStatusPill.setTextColor(ContextCompat.getColor(this, R.color.studyos_red))
            }
            else -> {
                tvDetailStatusPill.text = "Chưa xong"
                tvDetailStatusPill.setTextColor(ContextCompat.getColor(this, R.color.studyos_accent))
            }
        }

        val timeStr = "${ScheduleTimelineBuilder.formatMinHHMM(task.startMin)} – ${ScheduleTimelineBuilder.formatMinHHMM(task.endMin)}"
        tvDetailTimeLine.text = "🕒 $timeStr · ${WidgetQuickActionLogic.formatFullDateLabel(task.date)}"

        val remEnabled = defaultTaskNotify && !isDone && task.status != "canceled" && (task.reminder?.enabled != false)
        val remLead = task.reminder?.leadMinutes ?: defaultLead
        tvDetailReminder.text = WidgetQuickActionLogic.formatReminderSummary(remEnabled, remLead)

        if (task.notes.isNotBlank()) {
            tvDetailNotes.visibility = View.VISIBLE
            tvDetailNotes.text = task.notes
        } else {
            tvDetailNotes.visibility = View.GONE
        }

        if (isDone) {
            btnTaskToggleDone.text = "↺ Đặt lại chưa xong"
            btnTaskToggleDone.setBackgroundColor(ContextCompat.getColor(this, R.color.studyos_bg_card_elevated))
            btnTaskToggleDone.setTextColor(ContextCompat.getColor(this, R.color.studyos_text_primary))
        } else {
            btnTaskToggleDone.text = "✓ Đánh dấu hoàn thành"
            btnTaskToggleDone.setBackgroundColor(ContextCompat.getColor(this, R.color.studyos_green))
            btnTaskToggleDone.setTextColor(Color.parseColor("#111216"))
        }

        btnTaskToggleDone.setOnClickListener {
            when (val res = logic.toggleTaskDone(task.id)) {
                is QuickMutationResult.Success -> {
                    commitAndRefreshWidgets()
                    Toast.makeText(this, res.message, Toast.LENGTH_SHORT).show()
                    finish()
                }
                is QuickMutationResult.Error -> {
                    Toast.makeText(this, res.message, Toast.LENGTH_SHORT).show()
                }
            }
        }

        btnTaskEdit.setOnClickListener {
            backToDetailRequest = currentRequest
            openTaskEditForm(task, defaultLead)
        }

        btnTaskDelete.setOnClickListener {
            MaterialAlertDialogBuilder(this)
                .setTitle("Xóa lịch này?")
                .setMessage("\"${task.title}\" sẽ bị xóa khỏi lịch của bạn và đồng bộ lên StudyOS.")
                .setNegativeButton("Hủy", null)
                .setPositiveButton("Xóa") { _, _ ->
                    when (val res = logic.deleteTask(task.id)) {
                        is QuickMutationResult.Success -> {
                            commitAndRefreshWidgets()
                            Toast.makeText(this, res.message, Toast.LENGTH_SHORT).show()
                            val dayBack = backToDayOverviewIso
                            if (dayBack != null) {
                                backToDayOverviewIso = null
                                backToDetailRequest = null
                                currentRequest = QuickActionRequest(
                                    mode = QuickActionMode.DAY_OVERVIEW,
                                    appWidgetId = currentRequest.appWidgetId,
                                    isoDate = dayBack
                                )
                                renderCurrentRequest()
                            } else {
                                finish()
                            }
                        }
                        is QuickMutationResult.Error -> {
                            Toast.makeText(this, res.message, Toast.LENGTH_SHORT).show()
                        }
                    }
                }
                .show()
        }
    }

    private fun renderFixedDetail(
        target: ResolvedQuickTarget.FixedTarget,
        defaultLead: Int,
        defaultFixedNotify: Boolean
    ) {
        val fixed = target.fixed
        updateHeader(
            badgeText = "TKB CỐ ĐỊNH · ${WidgetQuickActionLogic.subjectDisplayName(fixed.subject).uppercase()}",
            titleText = "Chi tiết lịch cố định",
            dotColorHex = ScheduleTimelineBuilder.subjectColor(fixed.subject),
            showBack = backToDayOverviewIso != null
        )
        showOnlyPanel(panelItemDetail)
        groupTaskActions.visibility = View.GONE
        groupFixedActions.visibility = View.VISIBLE
        groupSchoolSection.visibility = View.GONE

        tvDetailTitle.text = fixed.title
        tvDetailTitle.paintFlags = Paint.ANTI_ALIAS_FLAG
        tvDetailStatusPill.visibility = View.GONE
        tvDetailNotes.visibility = View.GONE

        val timeStr = "${ScheduleTimelineBuilder.formatMinHHMM(fixed.startMin)} – ${ScheduleTimelineBuilder.formatMinHHMM(fixed.endMin)}"
        tvDetailTimeLine.text = "🔁 Hằng tuần · ${WidgetQuickActionLogic.dowDisplayName(fixed.dayOfWeek)} · $timeStr"

        val remEnabled = defaultFixedNotify && (fixed.reminder?.enabled != false)
        val remLead = fixed.reminder?.leadMinutes ?: defaultLead
        tvDetailReminder.text = WidgetQuickActionLogic.formatReminderSummary(remEnabled, remLead)

        btnFixedAddTaskDay.setOnClickListener {
            backToDetailRequest = currentRequest
            openQuickAddForm(target.isoDate, fixed.endMin.coerceAtMost(22 * 60), (fixed.endMin + 60).coerceAtMost(1440))
        }

        btnFixedEdit.setOnClickListener {
            backToDetailRequest = currentRequest
            openFixedEditForm(fixed, defaultLead)
        }

        btnFixedDelete.setOnClickListener {
            MaterialAlertDialogBuilder(this)
                .setTitle("Xóa TKB cố định?")
                .setMessage("\"${fixed.title}\" (${WidgetQuickActionLogic.dowDisplayName(fixed.dayOfWeek)}) sẽ bị xóa khỏi tất cả các tuần.")
                .setNegativeButton("Hủy", null)
                .setPositiveButton("Xóa") { _, _ ->
                    when (val res = logic.deleteFixedTkb(fixed.id)) {
                        is QuickMutationResult.Success -> {
                            commitAndRefreshWidgets()
                            Toast.makeText(this, res.message, Toast.LENGTH_SHORT).show()
                            val dayBack = backToDayOverviewIso
                            if (dayBack != null) {
                                backToDayOverviewIso = null
                                backToDetailRequest = null
                                currentRequest = QuickActionRequest(
                                    mode = QuickActionMode.DAY_OVERVIEW,
                                    appWidgetId = currentRequest.appWidgetId,
                                    isoDate = dayBack
                                )
                                renderCurrentRequest()
                            } else {
                                finish()
                            }
                        }
                        is QuickMutationResult.Error -> {
                            Toast.makeText(this, res.message, Toast.LENGTH_SHORT).show()
                        }
                    }
                }
                .show()
        }
    }

    private fun renderSchoolDetail(target: ResolvedQuickTarget.SchoolTarget) {
        val colorHex = if (target.isSelfStudy) "#78DCE8" else "#7aa2f7"
        updateHeader(
            badgeText = if (target.isSelfStudy) "GIỜ TỰ HỌC / KHÁC · 12A2" else "TIẾT TRƯỜNG 12A2",
            titleText = target.title,
            dotColorHex = colorHex,
            showBack = backToDayOverviewIso != null
        )
        showOnlyPanel(panelItemDetail)
        groupTaskActions.visibility = View.GONE
        groupFixedActions.visibility = View.GONE
        groupSchoolSection.visibility = View.VISIBLE

        tvDetailTitle.text = target.title
        tvDetailTitle.paintFlags = Paint.ANTI_ALIAS_FLAG
        tvDetailStatusPill.visibility = View.GONE
        tvDetailNotes.visibility = View.GONE

        val timeStr = "${ScheduleTimelineBuilder.formatMinHHMM(target.startMin)} – ${ScheduleTimelineBuilder.formatMinHHMM(target.endMin)}"
        tvDetailTimeLine.text = "🏫 $timeStr · ${WidgetQuickActionLogic.formatFullDateLabel(target.isoDate)}"
        tvDetailReminder.text = WidgetQuickActionLogic.formatReminderSummary(target.reminderEnabled, target.leadMinutes)

        // Danh sách từng tiết trong cụm
        llSchoolPeriods.removeAllViews()
        for (p in target.periods) {
            val tv = TextView(this).apply {
                val pTime = "${ScheduleTimelineBuilder.formatMinHHMM(p.startMin)}–${ScheduleTimelineBuilder.formatMinHHMM(p.endMin)}"
                text = "• ${p.label} ($pTime) · ${p.subjectName}"
                setTextColor(ContextCompat.getColor(this@WidgetQuickActionActivity, R.color.studyos_text_primary))
                textSize = 12.5f
                setPadding(0, 4, 0, 4)
            }
            llSchoolPeriods.addView(tv)
        }

        // Danh sách BTVN / Kiểm tra theo schoolDayTasks["YYYY-MM-DD_periodId"]
        tvSchoolBtvnHeader.text = "BTVN / Kiểm tra ngày ${WidgetUpdater.formatShortDate(target.isoDate)}"
        llSchoolDayTasks.removeAllViews()
        if (target.dayTasks.isEmpty()) {
            tvSchoolBtvnEmpty.visibility = View.VISIBLE
        } else {
            tvSchoolBtvnEmpty.visibility = View.GONE
            for (entry in target.dayTasks) {
                val row = layoutInflater.inflate(R.layout.item_quick_school_task, llSchoolDayTasks, false)
                val hitCheck = row.findViewById<FrameLayout>(R.id.hit_sdt_check)
                val tvCheck = row.findViewById<TextView>(R.id.tv_sdt_check)
                val tvMeta = row.findViewById<TextView>(R.id.tv_sdt_meta)
                val tvText = row.findViewById<TextView>(R.id.tv_sdt_text)
                val btnDel = row.findViewById<TextView>(R.id.btn_sdt_delete)

                val tagLabel = entry.item.tag.ifBlank { "BTVN" }
                tvMeta.text = "$tagLabel · ${entry.periodLabel}"
                tvText.text = entry.item.title

                if (entry.item.done) {
                    tvCheck.setBackgroundResource(R.drawable.widget_check_checked)
                    tvCheck.text = "✓"
                    tvText.setTextColor(ContextCompat.getColor(this, R.color.studyos_text_muted))
                    tvText.paintFlags = Paint.STRIKE_THRU_TEXT_FLAG or Paint.ANTI_ALIAS_FLAG
                } else {
                    tvCheck.setBackgroundResource(R.drawable.widget_check_unchecked)
                    tvCheck.text = ""
                    tvText.setTextColor(ContextCompat.getColor(this, R.color.studyos_text_primary))
                    tvText.paintFlags = Paint.ANTI_ALIAS_FLAG
                }

                val itemId = entry.item.id
                if (itemId.isNotBlank()) {
                    hitCheck.setOnClickListener {
                        when (val res = logic.toggleSchoolDayTask(entry.slotKey, itemId, entry.item.done)) {
                            is QuickMutationResult.Success -> {
                                commitAndRefreshWidgets()
                                renderCurrentRequest()
                            }
                            is QuickMutationResult.Error -> Toast.makeText(this, res.message, Toast.LENGTH_SHORT).show()
                        }
                    }
                    btnDel.setOnClickListener {
                        when (val res = logic.deleteSchoolDayTask(entry.slotKey, itemId)) {
                            is QuickMutationResult.Success -> {
                                commitAndRefreshWidgets()
                                Toast.makeText(this, res.message, Toast.LENGTH_SHORT).show()
                                renderCurrentRequest()
                            }
                            is QuickMutationResult.Error -> Toast.makeText(this, res.message, Toast.LENGTH_SHORT).show()
                        }
                    }
                } else {
                    hitCheck.alpha = 0.45f
                    btnDel.visibility = View.INVISIBLE
                }

                llSchoolDayTasks.addView(row)
            }
        }

        // Period picker khi là cụm gom nhiều tiết (Toán x2)
        if (selectedSchoolPeriodId.isEmpty() || target.periods.none { it.periodId == selectedSchoolPeriodId }) {
            selectedSchoolPeriodId = target.periods.firstOrNull()?.periodId.orEmpty()
        }
        if (target.periods.size > 1) {
            groupSchoolPeriodPicker.visibility = View.VISIBLE
            renderSchoolPeriodChips(target)
        } else {
            groupSchoolPeriodPicker.visibility = View.GONE
        }

        selectSchoolTag(selectedSchoolTag)

        btnSchoolBtvnAdd.setOnClickListener {
            val content = etSchoolBtvnInput.text?.toString().orEmpty()
            val targetPid = selectedSchoolPeriodId.ifEmpty { target.periods.firstOrNull()?.periodId.orEmpty() }
            when (val res = logic.addSchoolDayTask(target.isoDate, targetPid, selectedSchoolTag, content)) {
                is QuickMutationResult.Success -> {
                    etSchoolBtvnInput.setText("")
                    commitAndRefreshWidgets()
                    Toast.makeText(this, res.message, Toast.LENGTH_SHORT).show()
                    renderCurrentRequest()
                }
                is QuickMutationResult.Error -> {
                    Toast.makeText(this, res.message, Toast.LENGTH_SHORT).show()
                }
            }
        }
    }

    private fun renderSchoolPeriodChips(target: ResolvedQuickTarget.SchoolTarget) {
        llSchoolPeriodChips.removeAllViews()
        for (p in target.periods) {
            val isSelected = p.periodId == selectedSchoolPeriodId
            val chip = buildSelectableChip(p.label, isSelected) {
                selectedSchoolPeriodId = p.periodId
                renderSchoolPeriodChips(target)
            }
            llSchoolPeriodChips.addView(chip)
        }
    }

    private fun selectSchoolTag(tag: String) {
        selectedSchoolTag = tag
        val map = listOf(
            chipTagBtvn to "BTVN",
            chipTagTest to "Kiểm tra",
            chipTagBring to "Mang đồ"
        )
        for ((view, value) in map) {
            val active = value == tag
            view.setBackgroundResource(if (active) R.drawable.popup_pill_selected else R.drawable.popup_pill_outline)
            view.setTextColor(
                ContextCompat.getColor(
                    this,
                    if (active) R.color.studyos_text_primary else R.color.studyos_text_muted
                )
            )
        }
    }

    private fun openQuickAddForm(isoDate: String, startMin: Int, endMin: Int) {
        formKind = FormTargetKind.NEW_TASK
        editingTaskId = null
        editingFixedId = null
        formDateIso = isoDate
        formStartMin = startMin
        formEndMin = endMin.coerceAtLeast(startMin + 5).coerceAtMost(1440)
        formSubject = "other"
        formStatus = "todo"
        formReminderLead = 15

        updateHeader(
            badgeText = "THÊM LỊCH NHANH",
            titleText = "Tạo lịch học mới",
            dotColorHex = ScheduleTimelineBuilder.subjectColor(formSubject),
            showBack = backToDayOverviewIso != null || backToDetailRequest != null
        )
        showOnlyPanel(panelQuickForm)
        populateFormViews(title = "", notes = "", focusTitle = true)
    }

    private fun openTaskEditForm(task: com.studyos2027.app.data.TaskItem, defaultLead: Int) {
        formKind = FormTargetKind.EDIT_TASK
        editingTaskId = task.id
        editingFixedId = null
        formDateIso = task.date
        formStartMin = task.startMin
        formEndMin = task.endMin
        formSubject = task.subject.ifBlank { "other" }
        formStatus = task.status.ifBlank { "todo" }
        formReminderLead = when {
            task.reminder?.enabled == false -> -1
            task.reminder?.leadMinutes != null -> task.reminder.leadMinutes
            else -> defaultLead
        }

        updateHeader(
            badgeText = "SỬA NHANH LỊCH",
            titleText = task.title,
            dotColorHex = ScheduleTimelineBuilder.subjectColor(formSubject),
            showBack = true
        )
        showOnlyPanel(panelQuickForm)
        populateFormViews(title = task.title, notes = task.notes, focusTitle = false)
    }

    private fun openFixedEditForm(fixed: com.studyos2027.app.data.FixedTkbItem, defaultLead: Int) {
        formKind = FormTargetKind.EDIT_FIXED
        editingTaskId = null
        editingFixedId = fixed.id
        formDowMon1 = fixed.dayOfWeek.coerceIn(1, 7)
        formStartMin = fixed.startMin
        formEndMin = fixed.endMin
        formSubject = fixed.subject.ifBlank { "other" }
        formReminderLead = when {
            fixed.reminder?.enabled == false -> -1
            fixed.reminder?.leadMinutes != null -> fixed.reminder.leadMinutes
            else -> defaultLead
        }

        updateHeader(
            badgeText = "SỬA TKB CỐ ĐỊNH",
            titleText = fixed.title,
            dotColorHex = ScheduleTimelineBuilder.subjectColor(formSubject),
            showBack = true
        )
        showOnlyPanel(panelQuickForm)
        populateFormViews(title = fixed.title, notes = "", focusTitle = false)
    }

    private fun populateFormViews(title: String, notes: String, focusTitle: Boolean) {
        etFormTitle.setText(title)
        etFormTitle.setSelection(title.length)
        etFormNotes.setText(notes)

        val isFixed = formKind == FormTargetKind.EDIT_FIXED
        rowFormDate.visibility = if (isFixed) View.GONE else View.VISIBLE
        rowFormDow.visibility = if (isFixed) View.VISIBLE else View.GONE
        rowFormStatus.visibility = if (formKind == FormTargetKind.EDIT_TASK) View.VISIBLE else View.GONE
        rowFormNotes.visibility = if (isFixed) View.GONE else View.VISIBLE

        btnFormSave.text = when (formKind) {
            FormTargetKind.NEW_TASK -> "✓ Lưu lịch mới"
            FormTargetKind.EDIT_TASK -> "✓ Lưu thay đổi"
            FormTargetKind.EDIT_FIXED -> "✓ Cập nhật TKB"
        }

        updateFormDateAndTimeLabels()
        renderFormDowChips()
        renderFormSubjectChips()
        renderFormStatusChips()
        renderFormReminderChips()
        highlightMatchingDurationChip()

        if (focusTitle) {
            etFormTitle.requestFocus()
            etFormTitle.post {
                val imm = getSystemService(INPUT_METHOD_SERVICE) as? InputMethodManager
                imm?.showSoftInput(etFormTitle, InputMethodManager.SHOW_IMPLICIT)
            }
        }
    }

    private fun updateFormDateAndTimeLabels() {
        tvFormDateBtn.text = "📅 ${WidgetQuickActionLogic.formatFullDateLabel(formDateIso)}"
        tvFormStartTime.text = "Bắt đầu: ${ScheduleTimelineBuilder.formatMinHHMM(formStartMin)}"
        tvFormEndTime.text = "Kết thúc: ${ScheduleTimelineBuilder.formatMinHHMM(formEndMin)}"
    }

    private fun renderFormDowChips() {
        llFormDowChips.removeAllViews()
        for (dow in 1..7) {
            val label = ScheduleTimelineBuilder.dayShortLabel(dow)
            val chip = buildSelectableChip(label, dow == formDowMon1) {
                formDowMon1 = dow
                renderFormDowChips()
            }
            llFormDowChips.addView(chip)
        }
    }

    private fun renderFormSubjectChips() {
        llFormSubjects.removeAllViews()
        val subjects = listOf(
            "hsg" to "HSG",
            "toan" to "Toán",
            "ly" to "Lý",
            "hoa" to "Hóa",
            "other" to "Khác"
        )
        for ((key, label) in subjects) {
            val active = WidgetQuickActionLogic.normalizeSubject(formSubject) == key
            val chip = buildSelectableChip(label, active) {
                formSubject = key
                ivPopupDot.setColorFilter(
                    WidgetUpdater.parseColorSafe(ScheduleTimelineBuilder.subjectColor(key), Color.parseColor("#9F85F7"))
                )
                renderFormSubjectChips()
            }
            llFormSubjects.addView(chip)
        }
    }

    private fun renderFormStatusChips() {
        llFormStatusChips.removeAllViews()
        val statuses = listOf(
            "todo" to "Chưa xong",
            "in_progress" to "Đang làm",
            "done" to "✓ Hoàn thành"
        )
        for ((key, label) in statuses) {
            val chip = buildSelectableChip(label, formStatus == key) {
                formStatus = key
                renderFormStatusChips()
            }
            llFormStatusChips.addView(chip)
        }
    }

    private fun renderFormReminderChips() {
        llFormReminders.removeAllViews()
        val options = listOf(
            -1 to "Tắt",
            0 to "Đúng giờ",
            5 to "5p",
            15 to "15p",
            30 to "30p",
            60 to "60p"
        )
        for ((mins, label) in options) {
            val chip = buildSelectableChip(label, formReminderLead == mins) {
                formReminderLead = mins
                renderFormReminderChips()
            }
            llFormReminders.addView(chip)
        }
    }

    private fun applyDurationChip(durationMin: Int) {
        formEndMin = WidgetQuickActionLogic.applyDurationPreset(formStartMin, durationMin)
        updateFormDateAndTimeLabels()
        highlightMatchingDurationChip()
    }

    private fun highlightMatchingDurationChip() {
        val diff = formEndMin - formStartMin
        val mapping = listOf(
            chipDur45 to 45,
            chipDur60 to 60,
            chipDur90 to 90,
            chipDur120 to 120
        )
        for ((view, mins) in mapping) {
            val active = diff == mins
            view.setBackgroundResource(if (active) R.drawable.popup_pill_selected else R.drawable.popup_pill_outline)
            view.setTextColor(
                ContextCompat.getColor(
                    this,
                    if (active) R.color.studyos_accent else R.color.studyos_text_primary
                )
            )
        }
    }

    private fun openDatePicker() {
        val current = try {
            LocalDate.parse(formDateIso)
        } catch (_: Exception) {
            LocalDate.now()
        }
        DatePickerDialog(
            this,
            { _, year, monthZeroBased, dayOfMonth ->
                formDateIso = LocalDate.of(year, monthZeroBased + 1, dayOfMonth).toString()
                updateFormDateAndTimeLabels()
            },
            current.year,
            current.monthValue - 1,
            current.dayOfMonth
        ).show()
    }

    private fun openTimePicker(isStart: Boolean) {
        val currentMin = if (isStart) formStartMin else formEndMin
        val initH = (currentMin / 60).coerceIn(0, 23)
        val initM = (currentMin % 60).coerceIn(0, 59)
        TimePickerDialog(
            this,
            { _, hourOfDay, minute ->
                val picked = (hourOfDay * 60 + minute).coerceIn(0, 1440)
                if (isStart) {
                    val prevDur = (formEndMin - formStartMin).coerceAtLeast(30)
                    formStartMin = picked.coerceAtMost(1435)
                    formEndMin = (formStartMin + prevDur).coerceAtMost(1440)
                } else {
                    formEndMin = picked
                }
                updateFormDateAndTimeLabels()
                highlightMatchingDurationChip()
            },
            initH,
            initM,
            true
        ).show()
    }

    private fun saveQuickForm() {
        val title = etFormTitle.text?.toString().orEmpty()
        val remConfig = if (formReminderLead < 0) {
            ReminderConfig(enabled = false, leadMinutes = null)
        } else {
            ReminderConfig(enabled = true, leadMinutes = formReminderLead)
        }

        val result = when (formKind) {
            FormTargetKind.NEW_TASK, FormTargetKind.EDIT_TASK -> {
                logic.upsertTask(
                    TaskInput(
                        taskId = editingTaskId,
                        title = title,
                        date = formDateIso,
                        startMin = formStartMin,
                        endMin = formEndMin,
                        subject = formSubject,
                        status = formStatus,
                        notes = etFormNotes.text?.toString().orEmpty(),
                        reminder = remConfig,
                        clearReminder = false
                    )
                )
            }
            FormTargetKind.EDIT_FIXED -> {
                logic.upsertFixedTkb(
                    FixedTkbInput(
                        fixedId = editingFixedId,
                        dayOfWeek = formDowMon1,
                        startMin = formStartMin,
                        endMin = formEndMin,
                        title = title,
                        subject = formSubject,
                        reminder = remConfig,
                        clearReminder = false
                    )
                )
            }
        }

        when (result) {
            is QuickMutationResult.Success -> {
                commitAndRefreshWidgets()
                Toast.makeText(this, result.message, Toast.LENGTH_SHORT).show()
                finish()
            }
            is QuickMutationResult.Error -> {
                Toast.makeText(this, result.message, Toast.LENGTH_SHORT).show()
                if (title.isBlank()) etFormTitle.requestFocus()
            }
        }
    }

    private fun renderDayOverview(target: ResolvedQuickTarget.DayOverviewTarget) {
        updateHeader(
            badgeText = "LỊCH TRONG NGÀY",
            titleText = "📅 ${WidgetQuickActionLogic.formatFullDateLabel(target.isoDate)}",
            dotColorHex = "#9F85F7",
            showBack = false
        )
        showOnlyPanel(panelDayOverview)

        tvOverviewSummary.text = "${target.items.size} mục lịch · Chạm dòng để xem hoặc sửa"
        llOverviewItems.removeAllViews()

        if (target.items.isEmpty()) {
            tvOverviewEmpty.visibility = View.VISIBLE
        } else {
            tvOverviewEmpty.visibility = View.GONE
            for (item in target.items) {
                val row = layoutInflater.inflate(R.layout.item_quick_day_overview, llOverviewItems, false)
                val bar = row.findViewById<View>(R.id.view_ov_bar)
                val tvTime = row.findViewById<TextView>(R.id.tv_ov_time)
                val tvTag = row.findViewById<TextView>(R.id.tv_ov_tag)
                val tvTitle = row.findViewById<TextView>(R.id.tv_ov_title)
                val tvSub = row.findViewById<TextView>(R.id.tv_ov_sub)
                val hitCheck = row.findViewById<FrameLayout>(R.id.hit_ov_check)
                val tvCheck = row.findViewById<TextView>(R.id.tv_ov_check)

                bar.setBackgroundColor(WidgetUpdater.parseColorSafe(item.colorHex, Color.parseColor("#9F85F7")))
                tvTime.text = "${ScheduleTimelineBuilder.formatMinHHMM(item.startMin)}–${ScheduleTimelineBuilder.formatMinHHMM(item.endMin)}"
                tvTag.text = when (item.source) {
                    ScheduleSource.SCHOOL -> "Trường"
                    ScheduleSource.FIXED -> "TKB"
                    ScheduleSource.TASK -> if (item.isDone) "Xong" else "Việc"
                }
                tvTitle.text = item.title
                if (item.isDone) {
                    tvTitle.setTextColor(ContextCompat.getColor(this, R.color.studyos_text_muted))
                    tvTitle.paintFlags = Paint.STRIKE_THRU_TEXT_FLAG or Paint.ANTI_ALIAS_FLAG
                } else {
                    tvTitle.setTextColor(ContextCompat.getColor(this, R.color.studyos_text_primary))
                    tvTitle.paintFlags = Paint.ANTI_ALIAS_FLAG
                }

                val subText = item.dayNote.ifBlank { item.notes }.trim()
                if (subText.isNotEmpty()) {
                    tvSub.visibility = View.VISIBLE
                    tvSub.text = subText
                } else {
                    tvSub.visibility = View.GONE
                }

                if (item.source == ScheduleSource.TASK) {
                    hitCheck.visibility = View.VISIBLE
                    if (item.isDone) {
                        tvCheck.setBackgroundResource(R.drawable.widget_check_checked)
                        tvCheck.text = "✓"
                    } else {
                        tvCheck.setBackgroundResource(R.drawable.widget_check_unchecked)
                        tvCheck.text = ""
                    }
                    hitCheck.setOnClickListener {
                        when (val res = logic.toggleTaskDone(item.rawId)) {
                            is QuickMutationResult.Success -> {
                                commitAndRefreshWidgets()
                                renderCurrentRequest()
                            }
                            is QuickMutationResult.Error -> Toast.makeText(this, res.message, Toast.LENGTH_SHORT).show()
                        }
                    }
                } else {
                    hitCheck.visibility = View.GONE
                }

                row.setOnClickListener {
                    openItemDetailFromOverview(target.isoDate, item)
                }

                llOverviewItems.addView(row)
            }
        }

        btnOverviewAdd.setOnClickListener {
            backToDayOverviewIso = target.isoDate
            backToDetailRequest = null
            val (start, end) = WidgetQuickActionLogic.suggestDefaultTimes(
                isoDate = target.isoDate,
                todayIso = LocalDate.now().toString(),
                nowMinutesOfDay = LocalTime.now().let { it.hour * 60 + it.minute }
            )
            openQuickAddForm(target.isoDate, start, end)
        }
    }

    private fun openItemDetailFromOverview(isoDate: String, item: ScheduleTimelineItem) {
        backToDayOverviewIso = isoDate
        backToDetailRequest = null
        currentRequest = QuickActionRequest(
            mode = QuickActionMode.ITEM_DETAIL,
            appWidgetId = currentRequest.appWidgetId,
            isoDate = isoDate,
            itemUid = item.uid,
            source = item.source,
            targetId = item.rawId,
            groupedPeriodIds = item.groupedPeriodIds
        )
        selectedSchoolPeriodId = item.groupedPeriodIds.firstOrNull().orEmpty()
        renderCurrentRequest()
    }

    private fun buildSelectableChip(
        label: String,
        selected: Boolean,
        onClick: () -> Unit
    ): TextView {
        val dp = resources.displayMetrics.density
        return TextView(this).apply {
            text = label
            setBackgroundResource(if (selected) R.drawable.popup_pill_selected else R.drawable.popup_pill_outline)
            setTextColor(
                ContextCompat.getColor(
                    this@WidgetQuickActionActivity,
                    if (selected) R.color.studyos_text_primary else R.color.studyos_text_muted
                )
            )
            textSize = 12f
            setTypeface(typeface, android.graphics.Typeface.BOLD)
            maxLines = 1
            ellipsize = TextUtils.TruncateAt.END
            setPadding((11 * dp).roundToInt(), (6 * dp).roundToInt(), (11 * dp).roundToInt(), (6 * dp).roundToInt())
            val lp = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                marginEnd = (6 * dp).roundToInt()
            }
            layoutParams = lp
            setOnClickListener { onClick() }
        }
    }

    private fun commitAndRefreshWidgets() {
        com.studyos2027.app.data.AppSyncBus.notifyUpdated()
        WidgetUpdater.updateAllWidgets(this)
        StudyOSAlarmScheduler.rescheduleAll(this)
        WidgetSyncWorker.enqueueImmediateSync(this)
    }
}
