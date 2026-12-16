package com.studyos2027.app.ui

import android.app.TimePickerDialog
import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.text.TextUtils
import android.view.Gravity
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.ScrollView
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
import com.studyos2027.app.R
import com.studyos2027.app.alarm.StudyOSAlarmScheduler
import com.studyos2027.app.data.AppSyncBus
import com.studyos2027.app.data.FixedTkbItem
import com.studyos2027.app.data.ReminderConfig
import com.studyos2027.app.data.ScheduleFilter
import com.studyos2027.app.data.ScheduleSession
import com.studyos2027.app.data.ScheduleSource
import com.studyos2027.app.data.ScheduleTimelineBuilder
import com.studyos2027.app.data.ScheduleTimelineItem
import com.studyos2027.app.data.SnapshotRepository
import com.studyos2027.app.data.SyncOutcome
import com.studyos2027.app.data.WidgetSnapshot
import com.studyos2027.app.data.WidgetSyncWorker
import com.studyos2027.app.widget.WidgetUpdater
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.LocalDate
import java.time.LocalTime
import kotlin.math.max
import kotlin.math.roundToInt

class WeekCalendarFragment : Fragment() {

    private lateinit var repo: SnapshotRepository
    private lateinit var quickLogic: WidgetQuickActionLogic

    private lateinit var swipeRefresh: SwipeRefreshLayout
    private lateinit var tvMonth: TextView
    private lateinit var tvRange: TextView
    private lateinit var chipModeDay: TextView
    private lateinit var chipMode3Day: TextView
    private lateinit var chipModeWeek: TextView
    private lateinit var btnPrev: TextView
    private lateinit var btnToday: TextView
    private lateinit var btnNext: TextView
    private lateinit var btnFixedTkb: TextView
    private lateinit var btnSchoolBtvn: TextView
    private lateinit var btnAdd: TextView
    private lateinit var chipSchool: TextView
    private lateinit var chipFixed: TextView
    private lateinit var chipTasks: TextView
    private lateinit var chipCompact: TextView
    private lateinit var calGridHost: FrameLayout

    private var viewMode: CalendarViewMode = CalendarViewMode.WEEK
    private var anchorIso: String = LocalDate.now().toString()
    private var showSchool = true
    private var showFixed = true
    private var showTasks = true
    private var compactSchool = true

    override fun onCreateView(
        inflater: LayoutInflater,
        container: ViewGroup?,
        savedInstanceState: Bundle?
    ): View {
        return inflater.inflate(R.layout.fragment_week_calendar, container, false)
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)
        val ctx = requireContext()
        repo = SnapshotRepository(ctx)
        quickLogic = WidgetQuickActionLogic(RepositoryQuickActionStore(repo))
        loadPrefs()
        bindViews(view)
        setupListeners()
        observeSyncBus()
        renderCalendar()
    }

    override fun onResume() {
        super.onResume()
        if (isAdded) renderCalendar()
    }

    fun focusDate(isoDate: String?) {
        val clean = isoDate?.trim().orEmpty()
        if (WidgetQuickActionLogic.isValidIsoDate(clean)) {
            anchorIso = clean
            if (isAdded) renderCalendar()
        }
    }

    private fun bindViews(root: View) {
        swipeRefresh = root.findViewById(R.id.swipe_calendar)
        tvMonth = root.findViewById(R.id.tv_cal_month)
        tvRange = root.findViewById(R.id.tv_cal_range)
        chipModeDay = root.findViewById(R.id.chip_mode_day)
        chipMode3Day = root.findViewById(R.id.chip_mode_3day)
        chipModeWeek = root.findViewById(R.id.chip_mode_week)
        btnPrev = root.findViewById(R.id.btn_cal_prev)
        btnToday = root.findViewById(R.id.btn_cal_today)
        btnNext = root.findViewById(R.id.btn_cal_next)
        btnFixedTkb = root.findViewById(R.id.btn_cal_fixed_tkb)
        btnSchoolBtvn = root.findViewById(R.id.btn_cal_school_btvn)
        btnAdd = root.findViewById(R.id.btn_cal_add)
        chipSchool = root.findViewById(R.id.chip_cal_school)
        chipFixed = root.findViewById(R.id.chip_cal_fixed)
        chipTasks = root.findViewById(R.id.chip_cal_tasks)
        chipCompact = root.findViewById(R.id.chip_cal_compact)
        calGridHost = root.findViewById(R.id.cal_grid_host)

        swipeRefresh.setColorSchemeColors(ContextCompat.getColor(requireContext(), R.color.studyos_accent))
        swipeRefresh.setProgressBackgroundColorSchemeColor(ContextCompat.getColor(requireContext(), R.color.studyos_bg_card))
    }

    private fun setupListeners() {
        swipeRefresh.setOnRefreshListener { triggerCloudSync() }

        chipModeDay.setOnClickListener { setViewMode(CalendarViewMode.DAY) }
        chipMode3Day.setOnClickListener { setViewMode(CalendarViewMode.THREE_DAYS) }
        chipModeWeek.setOnClickListener { setViewMode(CalendarViewMode.WEEK) }

        btnPrev.setOnClickListener {
            anchorIso = NativeCalendarUiLogic.shiftAnchorDate(anchorIso, viewMode, -1)
            renderCalendar()
        }
        btnNext.setOnClickListener {
            anchorIso = NativeCalendarUiLogic.shiftAnchorDate(anchorIso, viewMode, +1)
            renderCalendar()
        }
        btnToday.setOnClickListener {
            anchorIso = LocalDate.now().toString()
            renderCalendar()
        }

        btnFixedTkb.setOnClickListener { showFixedTkbManagerDialog() }
        btnSchoolBtvn.setOnClickListener { showSchoolBtvnPickerDialog() }
        btnAdd.setOnClickListener { openQuickAdd(anchorIso) }

        chipSchool.setOnClickListener {
            showSchool = !showSchool
            savePrefs()
            renderCalendar()
        }
        chipFixed.setOnClickListener {
            showFixed = !showFixed
            savePrefs()
            renderCalendar()
        }
        chipTasks.setOnClickListener {
            showTasks = !showTasks
            savePrefs()
            renderCalendar()
        }
        chipCompact.setOnClickListener {
            compactSchool = !compactSchool
            savePrefs()
            renderCalendar()
        }
    }

    private fun observeSyncBus() {
        viewLifecycleOwner.lifecycleScope.launch {
            viewLifecycleOwner.repeatOnLifecycle(Lifecycle.State.STARTED) {
                AppSyncBus.events.collect {
                    if (isAdded) renderCalendar()
                }
            }
        }
    }

    private fun setViewMode(mode: CalendarViewMode) {
        viewMode = mode
        savePrefs()
        renderCalendar()
    }

    private fun triggerCloudSync() {
        if (!repo.isPaired()) {
            swipeRefresh.isRefreshing = false
            Toast.makeText(requireContext(), "Chưa ghép nối tài khoản. Vào Cài đặt để đăng nhập.", Toast.LENGTH_SHORT).show()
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
            renderCalendar()
            if (outcome is SyncOutcome.Error) {
                Toast.makeText(requireContext(), outcome.message, Toast.LENGTH_LONG).show()
            } else if (outcome is SyncOutcome.Success) {
                Toast.makeText(requireContext(), "✓ Đã cập nhật lịch mới nhất", Toast.LENGTH_SHORT).show()
            }
        }
    }

    private fun renderCalendar() {
        val ctx = context ?: return
        val snapshot = repo.loadCachedSnapshot()
        val todayIso = LocalDate.now().toString()
        val now = LocalTime.now()
        val nowMin = now.hour * 60 + now.minute

        val grid = NativeCalendarUiLogic.buildColumnsForMode(
            snapshot = snapshot,
            anchorIso = anchorIso,
            actualTodayIso = todayIso,
            mode = viewMode,
            filter = ScheduleFilter(showSchool, showFixed, showTasks),
            compactSchoolPeriods = compactSchool,
            nowMinutesOfDay = nowMin
        )

        tvMonth.text = grid.monthTitle
        tvRange.text = grid.rangeTitle
        updateModeChips()
        applyFilterChipStyle(chipSchool, showSchool)
        applyFilterChipStyle(chipFixed, showFixed)
        applyFilterChipStyle(chipTasks, showTasks)
        applyFilterChipStyle(chipCompact, compactSchool)

        calGridHost.removeAllViews()
        when (viewMode) {
            CalendarViewMode.DAY -> renderDayMode(ctx, grid)
            CalendarViewMode.THREE_DAYS -> renderMultiColumnMode(ctx, grid, isWeek = false)
            CalendarViewMode.WEEK -> renderMultiColumnMode(ctx, grid, isWeek = true)
        }
    }

    private fun renderDayMode(ctx: Context, grid: NativeCalendarGridModel) {
        val col = grid.columns.firstOrNull() ?: return
        val dp = ctx.resources.displayMetrics.density
        val container = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.WRAP_CONTENT
            )
        }

        // Day header bar
        val header = LinearLayout(ctx).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundResource(if (col.isToday) R.drawable.bg_item_ongoing else R.drawable.bg_item_normal)
            setPadding((12 * dp).roundToInt(), (10 * dp).roundToInt(), (12 * dp).roundToInt(), (10 * dp).roundToInt())
            val lp = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
            lp.bottomMargin = (10 * dp).roundToInt()
            layoutParams = lp
            setOnClickListener { openDayOverview(col.isoDate) }
        }
        val tvTitle = TextView(ctx).apply {
            text = "${if (col.isToday) "● Hôm nay · " else ""}${WidgetQuickActionLogic.formatFullDateLabel(col.isoDate)}"
            setTextColor(ContextCompat.getColor(ctx, R.color.studyos_text_primary))
            textSize = 14.5f
            setTypeface(typeface, Typeface.BOLD)
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        val tvCount = TextView(ctx).apply {
            text = "${col.items.size} mục · Chạm xem ngày"
            setTextColor(ContextCompat.getColor(ctx, R.color.studyos_accent))
            textSize = 11.5f
            setTypeface(typeface, Typeface.BOLD)
        }
        header.addView(tvTitle)
        header.addView(tvCount)
        container.addView(header)

        val grouped = NativeCalendarUiLogic.itemsBySession(col.items)
        val sections = listOf(
            ScheduleSession.MORNING to "🌅 Buổi Sáng",
            ScheduleSession.AFTERNOON to "☀️ Buổi Chiều",
            ScheduleSession.EVENING to "🌙 Buổi Tối"
        )

        for ((session, title) in sections) {
            val secLabel = TextView(ctx).apply {
                text = title
                setTextColor(ContextCompat.getColor(ctx, R.color.studyos_text_muted))
                textSize = 12f
                setTypeface(typeface, Typeface.BOLD)
                setPadding((2 * dp).roundToInt(), (6 * dp).roundToInt(), 0, (6 * dp).roundToInt())
            }
            container.addView(secLabel)

            val sessionItems = grouped[session].orEmpty()
            if (sessionItems.isEmpty()) {
                val emptySlot = TextView(ctx).apply {
                    text = "+ Trống · Chạm để thêm lịch vào ngày này"
                    setBackgroundResource(R.drawable.popup_pill_outline)
                    setTextColor(ContextCompat.getColor(ctx, R.color.studyos_text_muted))
                    textSize = 12f
                    gravity = Gravity.CENTER
                    setPadding((10 * dp).roundToInt(), (10 * dp).roundToInt(), (10 * dp).roundToInt(), (10 * dp).roundToInt())
                    val lp = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
                    lp.bottomMargin = (8 * dp).roundToInt()
                    layoutParams = lp
                    setOnClickListener { openQuickAdd(col.isoDate) }
                }
                container.addView(emptySlot)
            } else {
                for (item in sessionItems) {
                    container.addView(buildDetailedDayCard(ctx, item, container))
                }
            }
        }

        calGridHost.addView(container)
    }

    private fun buildDetailedDayCard(
        ctx: Context,
        item: ScheduleTimelineItem,
        parent: ViewGroup
    ): View {
        val row = layoutInflater.inflate(R.layout.item_today_schedule, parent, false)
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

        row.setOnClickListener { openItemDetail(item) }
        return row
    }

    private fun renderMultiColumnMode(
        ctx: Context,
        grid: NativeCalendarGridModel,
        isWeek: Boolean
    ) {
        val dp = ctx.resources.displayMetrics.density
        val cols = grid.columns
        val screenW = ctx.resources.displayMetrics.widthPixels - (20 * dp).roundToInt()
        val colWidthPx = if (isWeek) {
            max((screenW / 7f).roundToInt(), (78 * dp).roundToInt())
        } else {
            0 // 3 columns use weight = 1f
        }

        val gridTable = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                if (isWeek) colWidthPx * cols.size else LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            )
        }

        // Day headers row
        val headerRow = LinearLayout(ctx).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = (6 * dp).roundToInt()
            }
        }
        var todayColIndex = -1
        cols.forEachIndexed { idx, col ->
            if (col.isToday) todayColIndex = idx
            val cellLp = if (isWeek) {
                LinearLayout.LayoutParams(colWidthPx, LinearLayout.LayoutParams.WRAP_CONTENT)
            } else {
                LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            }.apply {
                if (idx < cols.lastIndex) marginEnd = (4 * dp).roundToInt()
            }
            val dayHeader = LinearLayout(ctx).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                layoutParams = cellLp
                setPadding((4 * dp).roundToInt(), (7 * dp).roundToInt(), (4 * dp).roundToInt(), (7 * dp).roundToInt())
                setBackgroundResource(if (col.isToday) R.drawable.bg_item_ongoing else R.drawable.bg_item_normal)
                setOnClickListener { openDayOverview(col.isoDate) }
            }
            val tvDow = TextView(ctx).apply {
                text = col.dowShort
                setTextColor(
                    ContextCompat.getColor(
                        ctx,
                        if (col.isToday) R.color.studyos_accent else R.color.studyos_text_muted
                    )
                )
                textSize = 11f
                setTypeface(typeface, Typeface.BOLD)
            }
            val tvNum = TextView(ctx).apply {
                text = col.dateShort
                setTextColor(ContextCompat.getColor(ctx, R.color.studyos_text_primary))
                textSize = 12f
                setTypeface(typeface, Typeface.BOLD)
            }
            dayHeader.addView(tvDow)
            dayHeader.addView(tvNum)
            headerRow.addView(dayHeader)
        }
        gridTable.addView(headerRow)

        val sessionDefs = listOf(
            ScheduleSession.MORNING to "🌅 SÁNG",
            ScheduleSession.AFTERNOON to "☀️ CHIỀU",
            ScheduleSession.EVENING to "🌙 TỐI"
        )

        for ((session, label) in sessionDefs) {
            val sessionHeader = TextView(ctx).apply {
                text = label
                setTextColor(ContextCompat.getColor(ctx, R.color.studyos_text_muted))
                textSize = 10.5f
                setTypeface(typeface, Typeface.BOLD)
                setPadding((4 * dp).roundToInt(), (6 * dp).roundToInt(), 0, (4 * dp).roundToInt())
            }
            gridTable.addView(sessionHeader)

            val row = LinearLayout(ctx).apply {
                orientation = LinearLayout.HORIZONTAL
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply {
                    bottomMargin = (4 * dp).roundToInt()
                }
            }

            cols.forEachIndexed { idx, col ->
                val cellLp = if (isWeek) {
                    LinearLayout.LayoutParams(colWidthPx, LinearLayout.LayoutParams.WRAP_CONTENT)
                } else {
                    LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
                }.apply {
                    if (idx < cols.lastIndex) marginEnd = (4 * dp).roundToInt()
                }

                val cellBox = LinearLayout(ctx).apply {
                    orientation = LinearLayout.VERTICAL
                    layoutParams = cellLp
                    minimumHeight = (62 * dp).roundToInt()
                    setPadding((4 * dp).roundToInt(), (5 * dp).roundToInt(), (4 * dp).roundToInt(), (5 * dp).roundToInt())
                    background = GradientDrawable().apply {
                        shape = GradientDrawable.RECTANGLE
                        cornerRadius = 10 * dp
                        setColor(
                            ContextCompat.getColor(
                                ctx,
                                if (col.isToday) R.color.studyos_bg_card else R.color.studyos_bg_surface
                            )
                        )
                        setStroke(
                            (1 * dp).roundToInt(),
                            ContextCompat.getColor(
                                ctx,
                                if (col.isToday) R.color.studyos_accent_soft else R.color.studyos_border
                            )
                        )
                    }
                    setOnClickListener { openQuickAdd(col.isoDate) }
                }

                val sessionItems = NativeCalendarUiLogic.itemsBySession(col.items)[session].orEmpty()
                for (item in sessionItems) {
                    cellBox.addView(buildGridPillView(ctx, item, dp))
                }

                val addSlotBtn = TextView(ctx).apply {
                    text = "+"
                    gravity = Gravity.CENTER
                    setTextColor(ContextCompat.getColor(ctx, R.color.studyos_text_muted))
                    textSize = 11.5f
                    alpha = 0.55f
                    setPadding(0, (3 * dp).roundToInt(), 0, (2 * dp).roundToInt())
                    setOnClickListener { openQuickAdd(col.isoDate) }
                }
                cellBox.addView(addSlotBtn)
                row.addView(cellBox)
            }
            gridTable.addView(row)
        }

        if (isWeek) {
            val hsv = HorizontalScrollView(ctx).apply {
                isHorizontalScrollBarEnabled = true
                layoutParams = FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT,
                    FrameLayout.LayoutParams.WRAP_CONTENT
                )
            }
            hsv.addView(gridTable)
            calGridHost.addView(hsv)
            if (todayColIndex >= 2) {
                hsv.post {
                    val targetX = ((todayColIndex - 1) * colWidthPx).coerceAtLeast(0)
                    hsv.scrollTo(targetX, 0)
                }
            }
        } else {
            calGridHost.addView(gridTable)
        }
    }

    private fun buildGridPillView(
        ctx: Context,
        item: ScheduleTimelineItem,
        dp: Float
    ): View {
        val accentColor = WidgetUpdater.parseColorSafe(item.colorHex, Color.parseColor("#9F85F7"))
        val bgColor = Color.argb(
            if (item.isDone) 28 else 46,
            Color.red(accentColor),
            Color.green(accentColor),
            Color.blue(accentColor)
        )
        val strokeColor = if (item.isOngoing) {
            ContextCompat.getColor(ctx, R.color.studyos_accent)
        } else {
            Color.argb(120, Color.red(accentColor), Color.green(accentColor), Color.blue(accentColor))
        }

        val pill = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = (4 * dp).roundToInt()
            }
            setPadding((5 * dp).roundToInt(), (4 * dp).roundToInt(), (5 * dp).roundToInt(), (4 * dp).roundToInt())
            background = GradientDrawable().apply {
                shape = GradientDrawable.RECTANGLE
                cornerRadius = 7 * dp
                setColor(bgColor)
                setStroke(if (item.isOngoing) (1.5f * dp).roundToInt() else (0.8f * dp).roundToInt(), strokeColor)
            }
            setOnClickListener { openItemDetail(item) }
        }

        val timeText = ScheduleTimelineBuilder.formatMinHHMM(item.startMin)
        val hasNote = item.dayNote.isNotBlank() || item.notes.isNotBlank()
        val tvTime = TextView(ctx).apply {
            text = buildString {
                append(timeText)
                if (item.isOngoing) append(" ●")
                if (hasNote) append(" 📝")
            }
            setTextColor(accentColor)
            textSize = 9.5f
            setTypeface(typeface, Typeface.BOLD)
            maxLines = 1
        }
        val tvTitle = TextView(ctx).apply {
            text = if (item.isDone) "✓ ${item.title}" else item.title
            setTextColor(
                ContextCompat.getColor(
                    ctx,
                    if (item.isDone) R.color.studyos_text_muted else R.color.studyos_text_primary
                )
            )
            textSize = 10.5f
            setTypeface(typeface, Typeface.BOLD)
            maxLines = 2
            ellipsize = TextUtils.TruncateAt.END
            if (item.isDone) {
                paintFlags = Paint.STRIKE_THRU_TEXT_FLAG or Paint.ANTI_ALIAS_FLAG
            }
        }
        pill.addView(tvTime)
        pill.addView(tvTitle)
        return pill
    }

    private fun openItemDetail(item: ScheduleTimelineItem) {
        startActivity(
            Intent(requireContext(), WidgetQuickActionActivity::class.java).apply {
                putExtras(
                    WidgetUpdater.createScheduleItemFillInIntent(
                        AppWidgetManager.INVALID_APPWIDGET_ID,
                        item
                    )
                )
            }
        )
    }

    private fun openDayOverview(isoDate: String) {
        startActivity(
            Intent(requireContext(), WidgetQuickActionActivity::class.java).apply {
                putExtras(
                    WidgetUpdater.createWeekDayOverviewFillInIntent(
                        AppWidgetManager.INVALID_APPWIDGET_ID,
                        isoDate
                    )
                )
            }
        )
    }

    private fun openQuickAdd(isoDate: String) {
        startActivity(
            Intent(requireContext(), WidgetQuickActionActivity::class.java).apply {
                putExtra(WidgetUpdater.EXTRA_QUICK_MODE, WidgetUpdater.MODE_QUICK_ADD)
                putExtra(WidgetUpdater.EXTRA_ISO_DATE, isoDate)
            }
        )
    }

    // ================= FIXED TKB MANAGER =================
    private fun showFixedTkbManagerDialog() {
        val ctx = requireContext()
        val dialogView = layoutInflater.inflate(R.layout.dialog_fixed_tkb_manager, null)
        val btnAdd = dialogView.findViewById<MaterialButton>(R.id.btn_fixed_mgr_add)
        val llDowFilter = dialogView.findViewById<LinearLayout>(R.id.ll_fixed_mgr_dow_filter)
        val llList = dialogView.findViewById<LinearLayout>(R.id.ll_fixed_mgr_list)
        val tvEmpty = dialogView.findViewById<TextView>(R.id.tv_fixed_mgr_empty)

        var selectedDow: Int? = null

        val dialog = MaterialAlertDialogBuilder(ctx)
            .setView(dialogView)
            .setPositiveButton("Đóng", null)
            .create()

        fun refreshManagerList() {
            val snapshot = repo.loadCachedSnapshot()
            llDowFilter.removeAllViews()
            val filterOptions: List<Pair<Int?, String>> = listOf(null to "Tất cả") + (1..7).map {
                it to ScheduleTimelineBuilder.dayShortLabel(it)
            }
            for ((dowVal, label) in filterOptions) {
                val chip = buildMiniChip(ctx, label, selectedDow == dowVal) {
                    selectedDow = dowVal
                    refreshManagerList()
                }
                llDowFilter.addView(chip)
            }

            val items = NativeCalendarUiLogic.fixedTkbForDow(snapshot, selectedDow)
            llList.removeAllViews()
            if (items.isEmpty()) {
                tvEmpty.visibility = View.VISIBLE
            } else {
                tvEmpty.visibility = View.GONE
                val dp = ctx.resources.displayMetrics.density
                for (item in items) {
                    val row = LinearLayout(ctx).apply {
                        orientation = LinearLayout.HORIZONTAL
                        gravity = Gravity.CENTER_VERTICAL
                        setBackgroundResource(R.drawable.bg_item_normal)
                        setPadding((10 * dp).roundToInt(), (8 * dp).roundToInt(), (10 * dp).roundToInt(), (8 * dp).roundToInt())
                        layoutParams = LinearLayout.LayoutParams(
                            LinearLayout.LayoutParams.MATCH_PARENT,
                            LinearLayout.LayoutParams.WRAP_CONTENT
                        ).apply {
                            bottomMargin = (6 * dp).roundToInt()
                        }
                    }

                    val bar = View(ctx).apply {
                        setBackgroundColor(WidgetUpdater.parseColorSafe(ScheduleTimelineBuilder.subjectColor(item.subject), Color.parseColor("#9F85F7")))
                        layoutParams = LinearLayout.LayoutParams((4 * dp).roundToInt(), (34 * dp).roundToInt()).apply {
                            marginEnd = (10 * dp).roundToInt()
                        }
                    }

                    val infoCol = LinearLayout(ctx).apply {
                        orientation = LinearLayout.VERTICAL
                        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
                    }
                    val timeLine = TextView(ctx).apply {
                        val timeRange = "${ScheduleTimelineBuilder.formatMinHHMM(item.startMin)}–${ScheduleTimelineBuilder.formatMinHHMM(item.endMin)}"
                        text = "${ScheduleTimelineBuilder.dayShortLabel(item.dayOfWeek)} · $timeRange · ${WidgetQuickActionLogic.subjectDisplayName(item.subject)}"
                        setTextColor(ContextCompat.getColor(ctx, R.color.studyos_text_muted))
                        textSize = 11.5f
                    }
                    val titleTv = TextView(ctx).apply {
                        text = item.title
                        setTextColor(ContextCompat.getColor(ctx, R.color.studyos_text_primary))
                        textSize = 13.5f
                        setTypeface(typeface, Typeface.BOLD)
                    }
                    infoCol.addView(timeLine)
                    infoCol.addView(titleTv)

                    val btnEdit = TextView(ctx).apply {
                        text = "✏️"
                        gravity = Gravity.CENTER
                        textSize = 14f
                        layoutParams = LinearLayout.LayoutParams((34 * dp).roundToInt(), (34 * dp).roundToInt())
                        setOnClickListener {
                            showFixedTkbEditDialog(item) { refreshManagerList() }
                        }
                    }
                    val btnDel = TextView(ctx).apply {
                        text = "🗑️"
                        gravity = Gravity.CENTER
                        textSize = 14f
                        layoutParams = LinearLayout.LayoutParams((34 * dp).roundToInt(), (34 * dp).roundToInt())
                        setOnClickListener {
                            MaterialAlertDialogBuilder(ctx)
                                .setTitle("Xóa lịch TKB cố định?")
                                .setMessage("\"${item.title}\" (${WidgetQuickActionLogic.dowDisplayName(item.dayOfWeek)}) sẽ bị xóa khỏi tất cả các tuần.")
                                .setNegativeButton("Hủy", null)
                                .setPositiveButton("Xóa") { _, _ ->
                                    when (val res = quickLogic.deleteFixedTkb(item.id)) {
                                        is QuickMutationResult.Success -> {
                                            commitLocalSideEffects()
                                            Toast.makeText(ctx, res.message, Toast.LENGTH_SHORT).show()
                                            refreshManagerList()
                                        }
                                        is QuickMutationResult.Error -> Toast.makeText(ctx, res.message, Toast.LENGTH_SHORT).show()
                                    }
                                }
                                .show()
                        }
                    }

                    row.addView(bar)
                    row.addView(infoCol)
                    row.addView(btnEdit)
                    row.addView(btnDel)
                    llList.addView(row)
                }
            }
        }

        btnAdd.setOnClickListener {
            showFixedTkbEditDialog(existing = null, defaultDow = selectedDow ?: ScheduleTimelineBuilder.getDowMon1(anchorIso)) {
                refreshManagerList()
            }
        }

        refreshManagerList()
        dialog.show()
    }

    private fun showFixedTkbEditDialog(
        existing: FixedTkbItem?,
        defaultDow: Int = 1,
        onSaved: () -> Unit
    ) {
        val ctx = requireContext()
        val view = layoutInflater.inflate(R.layout.dialog_fixed_tkb_edit, null)
        val tvHeading = view.findViewById<TextView>(R.id.tv_fedit_heading)
        val etTitle = view.findViewById<EditText>(R.id.et_fedit_title)
        val llDow = view.findViewById<LinearLayout>(R.id.ll_fedit_dow)
        val tvStart = view.findViewById<TextView>(R.id.tv_fedit_start)
        val tvEnd = view.findViewById<TextView>(R.id.tv_fedit_end)
        val llSubjects = view.findViewById<LinearLayout>(R.id.ll_fedit_subjects)
        val llReminders = view.findViewById<LinearLayout>(R.id.ll_fedit_reminders)

        tvHeading.text = if (existing == null) "Thêm tiết TKB cố định" else "Sửa TKB cố định"
        etTitle.setText(existing?.title.orEmpty())
        etTitle.setSelection(etTitle.text?.length ?: 0)

        var dowMon1 = (existing?.dayOfWeek ?: defaultDow).coerceIn(1, 7)
        var startMin = existing?.startMin ?: (19 * 60)
        var endMin = existing?.endMin ?: (20 * 60 + 30)
        var subject = existing?.subject?.ifBlank { "other" } ?: "other"
        var remLead = when {
            existing?.reminder?.enabled == false -> -1
            existing?.reminder?.leadMinutes != null -> existing.reminder.leadMinutes
            else -> 15
        }

        fun updateTimes() {
            tvStart.text = "Bắt đầu: ${ScheduleTimelineBuilder.formatMinHHMM(startMin)}"
            tvEnd.text = "Kết thúc: ${ScheduleTimelineBuilder.formatMinHHMM(endMin)}"
        }

        fun renderChips() {
            llDow.removeAllViews()
            for (d in 1..7) {
                llDow.addView(buildMiniChip(ctx, ScheduleTimelineBuilder.dayShortLabel(d), dowMon1 == d) {
                    dowMon1 = d
                    renderChips()
                })
            }

            llSubjects.removeAllViews()
            val subs = listOf("hsg" to "HSG", "toan" to "Toán", "ly" to "Lý", "hoa" to "Hóa", "other" to "Khác")
            for ((k, lbl) in subs) {
                llSubjects.addView(buildMiniChip(ctx, lbl, subject == k) {
                    subject = k
                    renderChips()
                })
            }

            llReminders.removeAllViews()
            val rems = listOf(-1 to "Tắt", 0 to "Đúng giờ", 5 to "5p", 15 to "15p", 30 to "30p", 60 to "60p")
            for ((m, lbl) in rems) {
                llReminders.addView(buildMiniChip(ctx, lbl, remLead == m) {
                    remLead = m
                    renderChips()
                })
            }
        }

        tvStart.setOnClickListener {
            TimePickerDialog(ctx, { _, h, m ->
                val picked = (h * 60 + m).coerceIn(0, 1435)
                val dur = (endMin - startMin).coerceAtLeast(30)
                startMin = picked
                endMin = (startMin + dur).coerceAtMost(1440)
                updateTimes()
            }, startMin / 60, startMin % 60, true).show()
        }

        tvEnd.setOnClickListener {
            TimePickerDialog(ctx, { _, h, m ->
                endMin = (h * 60 + m).coerceIn(5, 1440)
                updateTimes()
            }, endMin / 60, endMin % 60, true).show()
        }

        updateTimes()
        renderChips()

        MaterialAlertDialogBuilder(ctx)
            .setView(view)
            .setNegativeButton("Hủy", null)
            .setPositiveButton(if (existing == null) "Thêm" else "Lưu") { _, _ ->
                val remCfg = if (remLead < 0) {
                    ReminderConfig(enabled = false, leadMinutes = null)
                } else {
                    ReminderConfig(enabled = true, leadMinutes = remLead)
                }
                when (
                    val res = quickLogic.upsertFixedTkb(
                        FixedTkbInput(
                            fixedId = existing?.id,
                            dayOfWeek = dowMon1,
                            startMin = startMin,
                            endMin = endMin,
                            title = etTitle.text?.toString().orEmpty(),
                            subject = subject,
                            reminder = remCfg,
                            clearReminder = false
                        )
                    )
                ) {
                    is QuickMutationResult.Success -> {
                        commitLocalSideEffects()
                        Toast.makeText(ctx, res.message, Toast.LENGTH_SHORT).show()
                        onSaved()
                    }
                    is QuickMutationResult.Error -> {
                        Toast.makeText(ctx, res.message, Toast.LENGTH_LONG).show()
                    }
                }
            }
            .show()
    }

    // ================= SCHOOL BTVN PICKER =================
    private fun showSchoolBtvnPickerDialog() {
        val ctx = requireContext()
        val snapshot = repo.loadCachedSnapshot()
        val targetIso = anchorIso
        val slots = NativeCalendarUiLogic.schoolPeriodSlotsForDate(snapshot, targetIso)

        if (slots.isEmpty()) {
            MaterialAlertDialogBuilder(ctx)
                .setTitle("📚 BTVN tiết trường")
                .setMessage("Ngày ${WidgetQuickActionLogic.formatFullDateLabel(targetIso)} chưa có tiết học trường nào trong TKB 12A2.")
                .setPositiveButton("Đóng", null)
                .show()
            return
        }

        val dp = ctx.resources.displayMetrics.density
        val container = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            setPadding((16 * dp).roundToInt(), (10 * dp).roundToInt(), (16 * dp).roundToInt(), (8 * dp).roundToInt())
        }

        val dialog = MaterialAlertDialogBuilder(ctx)
            .setTitle("📚 BTVN tiết trường · ${WidgetQuickActionLogic.formatShortDateLabel(targetIso)}")
            .setView(ScrollView(ctx).apply { addView(container) })
            .setPositiveButton("Đóng", null)
            .create()

        for (slot in slots) {
            val row = LinearLayout(ctx).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setBackgroundResource(R.drawable.bg_item_normal)
                setPadding((10 * dp).roundToInt(), (9 * dp).roundToInt(), (10 * dp).roundToInt(), (9 * dp).roundToInt())
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply {
                    bottomMargin = (6 * dp).roundToInt()
                }
                setOnClickListener {
                    dialog.dismiss()
                    startActivity(
                        Intent(ctx, WidgetQuickActionActivity::class.java).apply {
                            putExtra(WidgetUpdater.EXTRA_QUICK_MODE, WidgetUpdater.MODE_ITEM_DETAIL)
                            putExtra(WidgetUpdater.EXTRA_ISO_DATE, targetIso)
                            putExtra(WidgetUpdater.EXTRA_SOURCE, ScheduleSource.SCHOOL.name)
                            putStringArrayListExtra(WidgetUpdater.EXTRA_PERIOD_IDS, arrayListOf(slot.period.id))
                        }
                    )
                }
            }

            val col = LinearLayout(ctx).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            }
            val tvTop = TextView(ctx).apply {
                val pTime = "${ScheduleTimelineBuilder.formatMinHHMM(slot.period.startMin)}–${ScheduleTimelineBuilder.formatMinHHMM(slot.period.endMin)}"
                text = "${slot.period.label} ($pTime)"
                setTextColor(ContextCompat.getColor(ctx, R.color.studyos_text_muted))
                textSize = 11.5f
            }
            val tvName = TextView(ctx).apply {
                text = slot.subjectName
                setTextColor(ContextCompat.getColor(ctx, R.color.studyos_text_primary))
                textSize = 14f
                setTypeface(typeface, Typeface.BOLD)
            }
            col.addView(tvTop)
            col.addView(tvName)

            val badge = TextView(ctx).apply {
                text = if (slot.taskCount > 0) "${slot.doneCount}/${slot.taskCount} mục" else "+ Ghi chú"
                setBackgroundResource(if (slot.taskCount > 0) R.drawable.popup_pill_selected else R.drawable.popup_pill_outline)
                setTextColor(
                    ContextCompat.getColor(
                        ctx,
                        if (slot.taskCount > 0) R.color.studyos_accent else R.color.studyos_text_muted
                    )
                )
                textSize = 11.5f
                setTypeface(typeface, Typeface.BOLD)
                setPadding((9 * dp).roundToInt(), (4 * dp).roundToInt(), (9 * dp).roundToInt(), (4 * dp).roundToInt())
            }

            row.addView(col)
            row.addView(badge)
            container.addView(row)
        }

        dialog.show()
    }

    private fun buildMiniChip(
        ctx: Context,
        label: String,
        selected: Boolean,
        onClick: () -> Unit
    ): TextView {
        val dp = ctx.resources.displayMetrics.density
        return TextView(ctx).apply {
            text = label
            setBackgroundResource(if (selected) R.drawable.popup_pill_selected else R.drawable.popup_pill_outline)
            setTextColor(
                ContextCompat.getColor(
                    ctx,
                    if (selected) R.color.studyos_accent else R.color.studyos_text_muted
                )
            )
            textSize = 11.5f
            setTypeface(typeface, Typeface.BOLD)
            setPadding((10 * dp).roundToInt(), (5 * dp).roundToInt(), (10 * dp).roundToInt(), (5 * dp).roundToInt())
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                marginEnd = (6 * dp).roundToInt()
            }
            setOnClickListener { onClick() }
        }
    }

    private fun updateModeChips() {
        val ctx = requireContext()
        val pairs = listOf(
            chipModeDay to (viewMode == CalendarViewMode.DAY),
            chipMode3Day to (viewMode == CalendarViewMode.THREE_DAYS),
            chipModeWeek to (viewMode == CalendarViewMode.WEEK)
        )
        for ((tv, active) in pairs) {
            if (active) {
                tv.setBackgroundResource(R.drawable.popup_pill_selected)
                tv.setTextColor(ContextCompat.getColor(ctx, R.color.studyos_accent))
            } else {
                tv.background = null
                tv.setTextColor(ContextCompat.getColor(ctx, R.color.studyos_text_muted))
            }
        }
    }

    private fun applyFilterChipStyle(view: TextView, active: Boolean) {
        val ctx = requireContext()
        view.setBackgroundResource(if (active) R.drawable.popup_pill_selected else R.drawable.popup_pill_outline)
        view.setTextColor(
            ContextCompat.getColor(
                ctx,
                if (active) R.color.studyos_text_primary else R.color.studyos_text_muted
            )
        )
    }

    private fun commitLocalSideEffects() {
        val ctx = requireContext()
        WidgetUpdater.updateAllWidgets(ctx)
        StudyOSAlarmScheduler.rescheduleAll(ctx)
        WidgetSyncWorker.enqueueImmediateSync(ctx)
        renderCalendar()
    }

    private fun loadPrefs() {
        val prefs = requireContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val rawMode = prefs.getString(KEY_VIEW_MODE, CalendarViewMode.WEEK.name).orEmpty()
        viewMode = try {
            CalendarViewMode.valueOf(rawMode)
        } catch (_: Exception) {
            CalendarViewMode.WEEK
        }
        showSchool = prefs.getBoolean(KEY_SHOW_SCHOOL, true)
        showFixed = prefs.getBoolean(KEY_SHOW_FIXED, true)
        showTasks = prefs.getBoolean(KEY_SHOW_TASKS, true)
        compactSchool = prefs.getBoolean(KEY_COMPACT_SCHOOL, true)
    }

    private fun savePrefs() {
        requireContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit()
            .putString(KEY_VIEW_MODE, viewMode.name)
            .putBoolean(KEY_SHOW_SCHOOL, showSchool)
            .putBoolean(KEY_SHOW_FIXED, showFixed)
            .putBoolean(KEY_SHOW_TASKS, showTasks)
            .putBoolean(KEY_COMPACT_SCHOOL, compactSchool)
            .apply()
    }

    companion object {
        private const val PREFS_NAME = "studyos_native_ui_prefs"
        private const val KEY_VIEW_MODE = "cal_view_mode"
        private const val KEY_SHOW_SCHOOL = "cal_show_school"
        private const val KEY_SHOW_FIXED = "cal_show_fixed"
        private const val KEY_SHOW_TASKS = "cal_show_tasks"
        private const val KEY_COMPACT_SCHOOL = "cal_compact_school"
    }
}
