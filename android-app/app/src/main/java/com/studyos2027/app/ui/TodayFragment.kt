package com.studyos2027.app.ui

import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Paint
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.core.content.ContextCompat
import androidx.fragment.app.Fragment
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import com.google.android.material.button.MaterialButton
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.google.android.material.floatingactionbutton.ExtendedFloatingActionButton
import com.studyos2027.app.R
import com.studyos2027.app.alarm.StudyOSAlarmScheduler
import com.studyos2027.app.data.AppSyncBus
import com.studyos2027.app.data.GoalItem
import com.studyos2027.app.data.ScheduleFilter
import com.studyos2027.app.data.ScheduleSource
import com.studyos2027.app.data.ScheduleTimelineBuilder
import com.studyos2027.app.data.ScheduleTimelineItem
import com.studyos2027.app.data.SnapshotRepository
import com.studyos2027.app.data.SyncOutcome
import com.studyos2027.app.data.WidgetSyncWorker
import com.studyos2027.app.widget.WidgetUpdater
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.text.SimpleDateFormat
import java.time.LocalDate
import java.time.LocalTime
import java.util.Date
import java.util.Locale

class TodayFragment : Fragment() {

    private lateinit var repo: SnapshotRepository
    private lateinit var quickLogic: WidgetQuickActionLogic

    private lateinit var swipeRefresh: SwipeRefreshLayout
    private lateinit var tvDateLabel: TextView
    private lateinit var tvSyncPill: TextView
    private lateinit var tvCdHsgDays: TextView
    private lateinit var tvCdHsgDate: TextView
    private lateinit var tvCdThptDays: TextView
    private lateinit var tvCdThptDate: TextView
    private lateinit var tvGoalsCount: TextView
    private lateinit var tvGoalAddBtn: TextView
    private lateinit var llTodayGoals: LinearLayout
    private lateinit var tvGoalsEmpty: TextView
    private lateinit var tvGoWeek: TextView
    private lateinit var tvAddTaskBtn: TextView
    private lateinit var chipSchool: TextView
    private lateinit var chipFixed: TextView
    private lateinit var chipTasks: TextView
    private lateinit var chipCompact: TextView
    private lateinit var llTodaySchedule: LinearLayout
    private lateinit var tvScheduleEmpty: TextView
    private lateinit var tvJournalStreak: TextView
    private lateinit var tvJournalStatus: TextView
    private lateinit var btnOpenJournal: MaterialButton
    private lateinit var fabAdd: ExtendedFloatingActionButton

    private var showSchool = true
    private var showFixed = true
    private var showTasks = true
    private var compactSchool = true

    override fun onCreateView(
        inflater: LayoutInflater,
        container: ViewGroup?,
        savedInstanceState: Bundle?
    ): View {
        return inflater.inflate(R.layout.fragment_today, container, false)
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)
        val ctx = requireContext()
        repo = SnapshotRepository(ctx)
        quickLogic = WidgetQuickActionLogic(RepositoryQuickActionStore(repo))
        loadFilterPrefs()
        bindViews(view)
        setupListeners()
        observeSyncBus()
        renderData()
    }

    override fun onResume() {
        super.onResume()
        if (isAdded) renderData()
    }

    private fun bindViews(root: View) {
        swipeRefresh = root.findViewById(R.id.swipe_today)
        tvDateLabel = root.findViewById(R.id.tv_today_date_label)
        tvSyncPill = root.findViewById(R.id.tv_today_sync_pill)
        tvCdHsgDays = root.findViewById(R.id.tv_cd_hsg_days)
        tvCdHsgDate = root.findViewById(R.id.tv_cd_hsg_date)
        tvCdThptDays = root.findViewById(R.id.tv_cd_thpt_days)
        tvCdThptDate = root.findViewById(R.id.tv_cd_thpt_date)
        tvGoalsCount = root.findViewById(R.id.tv_goals_count)
        tvGoalAddBtn = root.findViewById(R.id.tv_goal_add_btn)
        llTodayGoals = root.findViewById(R.id.ll_today_goals)
        tvGoalsEmpty = root.findViewById(R.id.tv_today_goals_empty)
        tvGoWeek = root.findViewById(R.id.tv_today_go_week)
        tvAddTaskBtn = root.findViewById(R.id.tv_today_add_task_btn)
        chipSchool = root.findViewById(R.id.chip_today_school)
        chipFixed = root.findViewById(R.id.chip_today_fixed)
        chipTasks = root.findViewById(R.id.chip_today_tasks)
        chipCompact = root.findViewById(R.id.chip_today_compact)
        llTodaySchedule = root.findViewById(R.id.ll_today_schedule)
        tvScheduleEmpty = root.findViewById(R.id.tv_today_schedule_empty)
        tvJournalStreak = root.findViewById(R.id.tv_today_journal_streak)
        tvJournalStatus = root.findViewById(R.id.tv_today_journal_status)
        btnOpenJournal = root.findViewById(R.id.btn_today_open_journal)
        fabAdd = root.findViewById(R.id.fab_today_add)

        swipeRefresh.setColorSchemeColors(ContextCompat.getColor(requireContext(), R.color.studyos_accent))
        swipeRefresh.setProgressBackgroundColorSchemeColor(ContextCompat.getColor(requireContext(), R.color.studyos_bg_card))
    }

    private fun setupListeners() {
        swipeRefresh.setOnRefreshListener { triggerCloudSync() }
        tvSyncPill.setOnClickListener { triggerCloudSync() }

        tvGoalAddBtn.setOnClickListener { showGoalEditDialog(existing = null) }

        val openQuickAdd = View.OnClickListener {
            val todayIso = LocalDate.now().toString()
            openQuickAction(
                Intent(requireContext(), WidgetQuickActionActivity::class.java).apply {
                    putExtra(WidgetUpdater.EXTRA_QUICK_MODE, WidgetUpdater.MODE_QUICK_ADD)
                    putExtra(WidgetUpdater.EXTRA_ISO_DATE, todayIso)
                }
            )
        }
        tvAddTaskBtn.setOnClickListener(openQuickAdd)
        fabAdd.setOnClickListener(openQuickAdd)

        tvGoWeek.setOnClickListener {
            (activity as? MainActivity)?.openCalendarTab(LocalDate.now().toString())
        }

        chipSchool.setOnClickListener {
            showSchool = !showSchool
            saveFilterPrefs()
            renderData()
        }
        chipFixed.setOnClickListener {
            showFixed = !showFixed
            saveFilterPrefs()
            renderData()
        }
        chipTasks.setOnClickListener {
            showTasks = !showTasks
            saveFilterPrefs()
            renderData()
        }
        chipCompact.setOnClickListener {
            compactSchool = !compactSchool
            saveFilterPrefs()
            renderData()
        }

        btnOpenJournal.setOnClickListener {
            val todayIso = LocalDate.now().toString()
            (activity as? MainActivity)?.openStudyOSTab("?tab=journal&date=$todayIso")
        }
    }

    private fun observeSyncBus() {
        viewLifecycleOwner.lifecycleScope.launch {
            viewLifecycleOwner.repeatOnLifecycle(Lifecycle.State.STARTED) {
                AppSyncBus.events.collect {
                    if (isAdded) renderData()
                }
            }
        }
    }

    private fun triggerCloudSync() {
        if (!repo.isPaired()) {
            swipeRefresh.isRefreshing = false
            Toast.makeText(requireContext(), "Chưa ghép nối tài khoản. Vào tab Cài đặt để đăng nhập Google 1 chạm.", Toast.LENGTH_SHORT).show()
            (activity as? MainActivity)?.openSettingsTab()
            return
        }
        swipeRefresh.isRefreshing = true
        viewLifecycleOwner.lifecycleScope.launch {
            val outcome = withContext(Dispatchers.IO) {
                val res = repo.syncNow()
                WidgetUpdater.updateAllWidgets(requireContext())
                StudyOSAlarmScheduler.rescheduleAll(requireContext())
                res
            }
            if (!isAdded) return@launch
            swipeRefresh.isRefreshing = false
            renderData()
            if (outcome is SyncOutcome.Error) {
                Toast.makeText(requireContext(), outcome.message, Toast.LENGTH_LONG).show()
            } else if (outcome is SyncOutcome.Success) {
                Toast.makeText(requireContext(), "✓ Đã đồng bộ mới nhất", Toast.LENGTH_SHORT).show()
            }
        }
    }

    private fun renderData() {
        val ctx = context ?: return
        val snapshot = repo.loadCachedSnapshot()
        val todayIso = LocalDate.now().toString()
        val now = LocalTime.now()
        val nowMin = now.hour * 60 + now.minute

        tvDateLabel.text = "Hôm nay · ${WidgetQuickActionLogic.formatFullDateLabel(todayIso)}"

        val pendingCount = repo.getPendingMutationCount()
        val lastSyncAt = repo.getLastSyncAt()
        tvSyncPill.text = when {
            !repo.isPaired() -> "Chưa ghép nối"
            pendingCount > 0 -> "⏳ $pendingCount chờ đẩy"
            lastSyncAt > 0L -> "✓ ${SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date(lastSyncAt))}"
            else -> "↻ Đồng bộ"
        }

        // Countdowns
        val cd = NativeCalendarUiLogic.buildCountdowns(snapshot.countdowns, todayIso)
        tvCdHsgDays.text = cd.hsgBadge
        tvCdHsgDate.text = cd.hsgDateLabel
        tvCdThptDays.text = cd.thptBadge
        tvCdThptDate.text = cd.thptDateLabel

        // Goals (3 -> 8)
        val rawGoals = snapshot.goalsByDate[todayIso].orEmpty()
        val visibleGoals = NativeCalendarUiLogic.visibleGoals(rawGoals)
        val doneCount = visibleGoals.count { it.done }
        tvGoalsCount.text = "$doneCount/${visibleGoals.size}"
        tvGoalAddBtn.visibility = if (NativeCalendarUiLogic.canAddGoal(rawGoals)) View.VISIBLE else View.GONE

        llTodayGoals.removeAllViews()
        if (visibleGoals.isEmpty()) {
            tvGoalsEmpty.visibility = View.VISIBLE
        } else {
            tvGoalsEmpty.visibility = View.GONE
            for (goal in visibleGoals) {
                val rawIndex = rawGoals.indexOfFirst { it.id == goal.id }
                llTodayGoals.addView(buildGoalRowView(ctx, todayIso, goal, rawIndex))
            }
        }

        // Filter chips
        applyChipStyle(chipSchool, showSchool)
        applyChipStyle(chipFixed, showFixed)
        applyChipStyle(chipTasks, showTasks)
        applyChipStyle(chipCompact, compactSchool)

        // Schedule
        val filter = ScheduleFilter(
            showSchoolTkb = showSchool,
            showFixedTkb = showFixed,
            showTasks = showTasks
        )
        val items = NativeCalendarUiLogic.buildTodaySchedule(
            snapshot = snapshot,
            todayIso = todayIso,
            filter = filter,
            compactSchoolPeriods = compactSchool,
            nowMinutesOfDay = nowMin
        )
        llTodaySchedule.removeAllViews()
        if (items.isEmpty()) {
            tvScheduleEmpty.visibility = View.VISIBLE
        } else {
            tvScheduleEmpty.visibility = View.GONE
            for (item in items) {
                llTodaySchedule.addView(buildScheduleRowView(ctx, item))
            }
        }

        // Journal status
        val writtenToday = todayIso in snapshot.journal.writtenDates
        tvJournalStreak.text = "🔥 ${snapshot.journal.streak} ngày"
        if (writtenToday) {
            tvJournalStatus.text = "✓ Hôm nay đã viết nhật ký cuối ngày!"
            tvJournalStatus.setTextColor(ContextCompat.getColor(ctx, R.color.studyos_green))
        } else {
            val remText = if (snapshot.journal.reminderEnabled) {
                "Nhắc lúc ${snapshot.journal.reminderTime}"
            } else {
                "Nhắc lịch đang tắt"
            }
            tvJournalStatus.text = "Chưa viết hôm nay · $remText"
            tvJournalStatus.setTextColor(ContextCompat.getColor(ctx, R.color.studyos_text_muted))
        }
    }

    private fun buildGoalRowView(
        ctx: Context,
        todayIso: String,
        goal: GoalItem,
        rawIndex: Int
    ): View {
        val row = layoutInflater.inflate(R.layout.item_today_goal, llTodayGoals, false)
        val hitCheck = row.findViewById<FrameLayout>(R.id.hit_goal_check)
        val tvCheck = row.findViewById<TextView>(R.id.tv_goal_check)
        val dot = row.findViewById<View>(R.id.view_goal_dot)
        val tvText = row.findViewById<TextView>(R.id.tv_goal_text)
        val tvLink = row.findViewById<TextView>(R.id.tv_goal_link)
        val btnEdit = row.findViewById<TextView>(R.id.btn_goal_edit)
        val btnDel = row.findViewById<TextView>(R.id.btn_goal_delete)

        if (goal.done) {
            tvCheck.setBackgroundResource(R.drawable.widget_check_checked)
            tvCheck.text = "✓"
            tvText.setTextColor(ContextCompat.getColor(ctx, R.color.studyos_text_muted))
            tvText.paintFlags = Paint.STRIKE_THRU_TEXT_FLAG or Paint.ANTI_ALIAS_FLAG
        } else {
            tvCheck.setBackgroundResource(R.drawable.widget_check_unchecked)
            tvCheck.text = ""
            tvText.setTextColor(ContextCompat.getColor(ctx, R.color.studyos_text_primary))
            tvText.paintFlags = Paint.ANTI_ALIAS_FLAG
        }
        tvText.text = goal.text

        val dotBg = (dot.background?.mutate() as? GradientDrawable) ?: GradientDrawable().apply {
            shape = GradientDrawable.OVAL
        }
        val dotColor = WidgetUpdater.parseColorSafe(
            goal.subjectColor,
            ContextCompat.getColor(ctx, R.color.studyos_accent)
        )
        dotBg.setColor(dotColor)
        dot.background = dotBg

        if (goal.linkLabel.isNotBlank()) {
            tvLink.visibility = View.VISIBLE
            tvLink.text = "🔗 ${goal.linkLabel}"
        } else {
            tvLink.visibility = View.GONE
        }

        hitCheck.setOnClickListener {
            val changed = repo.toggleGoalOptimistic(todayIso, goal.id, rawIndex)
            if (changed) {
                commitLocalSideEffects()
            }
        }
        row.setOnClickListener {
            val changed = repo.toggleGoalOptimistic(todayIso, goal.id, rawIndex)
            if (changed) {
                commitLocalSideEffects()
            }
        }
        btnEdit.setOnClickListener { showGoalEditDialog(existing = goal) }
        btnDel.setOnClickListener { confirmDeleteGoal(todayIso, goal, rawIndex) }

        return row
    }

    private fun buildScheduleRowView(ctx: Context, item: ScheduleTimelineItem): View {
        val row = layoutInflater.inflate(R.layout.item_today_schedule, llTodaySchedule, false)
        val root = row.findViewById<LinearLayout>(R.id.ll_sched_row_root)
        val bar = row.findViewById<View>(R.id.view_sched_bar)
        val tvTime = row.findViewById<TextView>(R.id.tv_sched_time)
        val tvTag = row.findViewById<TextView>(R.id.tv_sched_tag)
        val tvStatusPill = row.findViewById<TextView>(R.id.tv_sched_status_pill)
        val tvTitle = row.findViewById<TextView>(R.id.tv_sched_title)
        val tvSub = row.findViewById<TextView>(R.id.tv_sched_sub)
        val hitCheck = row.findViewById<FrameLayout>(R.id.hit_sched_check)
        val tvCheck = row.findViewById<TextView>(R.id.tv_sched_check)

        root.setBackgroundResource(if (item.isOngoing) R.drawable.bg_item_ongoing else R.drawable.bg_item_normal)
        bar.setBackgroundColor(WidgetUpdater.parseColorSafe(item.colorHex, Color.parseColor("#9F85F7")))

        tvTime.text = "${ScheduleTimelineBuilder.formatMinHHMM(item.startMin)}–${ScheduleTimelineBuilder.formatMinHHMM(item.endMin)}"
        tvTag.text = when (item.source) {
            ScheduleSource.SCHOOL -> item.tag.ifBlank { "Trường" }
            ScheduleSource.FIXED -> "TKB"
            ScheduleSource.TASK -> if (item.isDone) "Xong" else "Việc"
        }

        when {
            item.isOngoing -> {
                tvStatusPill.visibility = View.VISIBLE
                tvStatusPill.text = "● Đang diễn ra"
                tvStatusPill.setTextColor(ContextCompat.getColor(ctx, R.color.studyos_accent))
            }
            item.reminderEnabled -> {
                tvStatusPill.visibility = View.VISIBLE
                tvStatusPill.text = "🔔"
                tvStatusPill.setTextColor(ContextCompat.getColor(ctx, R.color.studyos_text_muted))
            }
            else -> tvStatusPill.visibility = View.GONE
        }

        tvTitle.text = item.title
        if (item.isDone) {
            tvTitle.setTextColor(ContextCompat.getColor(ctx, R.color.studyos_text_muted))
            tvTitle.paintFlags = Paint.STRIKE_THRU_TEXT_FLAG or Paint.ANTI_ALIAS_FLAG
        } else {
            tvTitle.setTextColor(ContextCompat.getColor(ctx, R.color.studyos_text_primary))
            tvTitle.paintFlags = Paint.ANTI_ALIAS_FLAG
        }

        val subText = item.dayNote.ifBlank { item.notes }.trim()
        if (subText.isNotEmpty()) {
            tvSub.visibility = View.VISIBLE
            tvSub.text = subText
        } else {
            tvSub.visibility = View.GONE
        }

        if (item.source == ScheduleSource.TASK && item.rawId.isNotBlank()) {
            hitCheck.visibility = View.VISIBLE
            if (item.isDone) {
                tvCheck.setBackgroundResource(R.drawable.widget_check_checked)
                tvCheck.text = "✓"
            } else {
                tvCheck.setBackgroundResource(R.drawable.widget_check_unchecked)
                tvCheck.text = ""
            }
            hitCheck.setOnClickListener {
                when (val res = quickLogic.toggleTaskDone(item.rawId)) {
                    is QuickMutationResult.Success -> {
                        commitLocalSideEffects()
                        Toast.makeText(ctx, res.message, Toast.LENGTH_SHORT).show()
                    }
                    is QuickMutationResult.Error -> Toast.makeText(ctx, res.message, Toast.LENGTH_SHORT).show()
                }
            }
        } else {
            hitCheck.visibility = View.GONE
        }

        row.setOnClickListener {
            openQuickAction(
                Intent(ctx, WidgetQuickActionActivity::class.java).apply {
                    putExtras(WidgetUpdater.createScheduleItemFillInIntent(android.appwidget.AppWidgetManager.INVALID_APPWIDGET_ID, item))
                }
            )
        }
        return row
    }

    private fun showGoalEditDialog(existing: GoalItem?) {
        val ctx = requireContext()
        val todayIso = LocalDate.now().toString()
        val currentGoals = repo.loadCachedSnapshot().goalsByDate[todayIso].orEmpty()

        val input = EditText(ctx).apply {
            hint = "Nhập mục tiêu hôm nay..."
            setText(existing?.text.orEmpty())
            setSelection(text?.length ?: 0)
            setPadding(40, 28, 40, 28)
        }

        MaterialAlertDialogBuilder(ctx)
            .setTitle(if (existing == null) "Thêm mục tiêu hôm nay" else "Sửa mục tiêu")
            .setMessage("Tối đa ${NativeCalendarUiLogic.MAX_DAILY_GOALS} mục tiêu mỗi ngày, đồng bộ trực tiếp lên StudyOS.")
            .setView(input)
            .setNegativeButton("Hủy", null)
            .setPositiveButton(if (existing == null) "Thêm" else "Lưu") { _, _ ->
                val result = NativeCalendarUiLogic.createAddOrUpdateGoalMutation(
                    isoDate = todayIso,
                    existingGoalId = existing?.id,
                    text = input.text?.toString().orEmpty(),
                    currentGoals = currentGoals
                )
                result.onSuccess { mutation ->
                    repo.enqueueMutation(mutation)
                    commitLocalSideEffects()
                    Toast.makeText(
                        ctx,
                        if (existing == null) "✓ Đã thêm mục tiêu" else "✓ Đã cập nhật mục tiêu",
                        Toast.LENGTH_SHORT
                    ).show()
                }.onFailure { err ->
                    Toast.makeText(ctx, err.message ?: "Không thể lưu mục tiêu", Toast.LENGTH_SHORT).show()
                }
            }
            .show()
    }

    private fun confirmDeleteGoal(todayIso: String, goal: GoalItem, rawIndex: Int) {
        val ctx = requireContext()
        MaterialAlertDialogBuilder(ctx)
            .setTitle("Xóa mục tiêu này?")
            .setMessage("\"${goal.text}\" sẽ bị xóa khỏi danh sách hôm nay.")
            .setNegativeButton("Hủy", null)
            .setPositiveButton("Xóa") { _, _ ->
                val mutation = NativeCalendarUiLogic.createDeleteGoalMutation(
                    isoDate = todayIso,
                    goalId = goal.id,
                    goalIndex = rawIndex
                )
                repo.enqueueMutation(mutation)
                commitLocalSideEffects()
                Toast.makeText(ctx, "🗑️ Đã xóa mục tiêu", Toast.LENGTH_SHORT).show()
            }
            .show()
    }

    private fun openQuickAction(intent: Intent) {
        startActivity(intent)
    }

    private fun commitLocalSideEffects() {
        val ctx = requireContext()
        WidgetUpdater.updateAllWidgets(ctx)
        StudyOSAlarmScheduler.rescheduleAll(ctx)
        WidgetSyncWorker.enqueueImmediateSync(ctx)
        renderData()
    }

    private fun applyChipStyle(view: TextView, active: Boolean) {
        val ctx = requireContext()
        view.setBackgroundResource(if (active) R.drawable.popup_pill_selected else R.drawable.popup_pill_outline)
        view.setTextColor(
            ContextCompat.getColor(
                ctx,
                if (active) R.color.studyos_text_primary else R.color.studyos_text_muted
            )
        )
    }

    private fun loadFilterPrefs() {
        val prefs = requireContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        showSchool = prefs.getBoolean(KEY_SHOW_SCHOOL, true)
        showFixed = prefs.getBoolean(KEY_SHOW_FIXED, true)
        showTasks = prefs.getBoolean(KEY_SHOW_TASKS, true)
        compactSchool = prefs.getBoolean(KEY_COMPACT_SCHOOL, true)
    }

    private fun saveFilterPrefs() {
        requireContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit()
            .putBoolean(KEY_SHOW_SCHOOL, showSchool)
            .putBoolean(KEY_SHOW_FIXED, showFixed)
            .putBoolean(KEY_SHOW_TASKS, showTasks)
            .putBoolean(KEY_COMPACT_SCHOOL, compactSchool)
            .apply()
    }

    companion object {
        private const val PREFS_NAME = "studyos_native_ui_prefs"
        private const val KEY_SHOW_SCHOOL = "today_show_school"
        private const val KEY_SHOW_FIXED = "today_show_fixed"
        private const val KEY_SHOW_TASKS = "today_show_tasks"
        private const val KEY_COMPACT_SCHOOL = "today_compact_school"
    }
}
