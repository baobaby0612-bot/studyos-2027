package com.studyos2027.app.ui

import android.appwidget.AppWidgetManager
import android.os.Bundle
import com.studyos2027.app.data.CalendarMutation
import com.studyos2027.app.data.CalendarSnapshotBuilder
import com.studyos2027.app.data.FixedTkbItem
import com.studyos2027.app.data.ReminderConfig
import com.studyos2027.app.data.ScheduleFilter
import com.studyos2027.app.data.ScheduleSource
import com.studyos2027.app.data.ScheduleTimelineBuilder
import com.studyos2027.app.data.ScheduleTimelineItem
import com.studyos2027.app.data.SchoolDayTaskItem
import com.studyos2027.app.data.SchoolPeriod
import com.studyos2027.app.data.SnapshotRepository
import com.studyos2027.app.data.TaskItem
import com.studyos2027.app.data.WidgetSnapshot
import com.studyos2027.app.widget.WidgetUpdater
import java.time.LocalDate
import java.util.UUID

enum class QuickActionMode {
    ITEM_DETAIL,
    QUICK_ADD,
    DAY_OVERVIEW
}

data class QuickActionRequest(
    val mode: QuickActionMode,
    val appWidgetId: Int = AppWidgetManager.INVALID_APPWIDGET_ID,
    val isoDate: String,
    val itemUid: String = "",
    val source: ScheduleSource? = null,
    val targetId: String = "",
    val groupedPeriodIds: List<String> = emptyList()
)

data class SchoolPeriodEntry(
    val periodId: String,
    val label: String,
    val startMin: Int,
    val endMin: Int,
    val subjectName: String,
    val kind: String
)

data class SchoolDayTaskEntry(
    val slotKey: String,
    val periodId: String,
    val periodLabel: String,
    val item: SchoolDayTaskItem
)

sealed class ResolvedQuickTarget {
    data class TaskTarget(
        val task: TaskItem,
        val timelineItem: ScheduleTimelineItem?
    ) : ResolvedQuickTarget()

    data class FixedTarget(
        val fixed: FixedTkbItem,
        val isoDate: String,
        val dowMon1: Int,
        val timelineItem: ScheduleTimelineItem?
    ) : ResolvedQuickTarget()

    data class SchoolTarget(
        val isoDate: String,
        val dowMon1: Int,
        val title: String,
        val startMin: Int,
        val endMin: Int,
        val isSelfStudy: Boolean,
        val reminderEnabled: Boolean,
        val leadMinutes: Int,
        val periods: List<SchoolPeriodEntry>,
        val dayTasks: List<SchoolDayTaskEntry>
    ) : ResolvedQuickTarget()

    data class QuickAddTarget(
        val isoDate: String,
        val defaultStartMin: Int,
        val defaultEndMin: Int
    ) : ResolvedQuickTarget()

    data class DayOverviewTarget(
        val isoDate: String,
        val dowMon1: Int,
        val dayShort: String,
        val dateShort: String,
        val items: List<ScheduleTimelineItem>
    ) : ResolvedQuickTarget()

    data class NotFoundTarget(
        val isoDate: String,
        val reason: String
    ) : ResolvedQuickTarget()
}

data class TaskInput(
    val taskId: String? = null,
    val title: String,
    val date: String,
    val startMin: Int,
    val endMin: Int,
    val subject: String = "other",
    val status: String = "todo",
    val notes: String = "",
    val reminder: ReminderConfig? = null,
    val clearReminder: Boolean = false
)

data class FixedTkbInput(
    val fixedId: String? = null,
    val dayOfWeek: Int,
    val startMin: Int,
    val endMin: Int,
    val title: String,
    val subject: String = "other",
    val reminder: ReminderConfig? = null,
    val clearReminder: Boolean = false
)

sealed class QuickMutationResult {
    data class Success(
        val message: String,
        val mutation: CalendarMutation,
        val snapshot: WidgetSnapshot
    ) : QuickMutationResult()

    data class Error(val message: String) : QuickMutationResult()
}

interface QuickActionStore {
    fun loadSnapshot(): WidgetSnapshot
    fun enqueueMutation(mutation: CalendarMutation): Boolean
}

class RepositoryQuickActionStore(
    private val repo: SnapshotRepository
) : QuickActionStore {
    override fun loadSnapshot(): WidgetSnapshot = repo.loadCachedSnapshot()
    override fun enqueueMutation(mutation: CalendarMutation): Boolean = repo.enqueueMutation(mutation)
}

class WidgetQuickActionLogic(
    private val store: QuickActionStore,
    private val clockMillis: () -> Long = { System.currentTimeMillis() },
    private val idSuffixProvider: () -> String = { UUID.randomUUID().toString().replace("-", "").take(6) }
) {

    fun loadSnapshot(): WidgetSnapshot = store.loadSnapshot()

    fun toggleTaskDone(taskId: String): QuickMutationResult {
        val cleanId = taskId.trim()
        if (cleanId.isEmpty()) return QuickMutationResult.Error("Thiếu mã lịch cần cập nhật.")
        val snap = store.loadSnapshot()
        val task = snap.tasks.firstOrNull { it.id == cleanId }
            ?: return QuickMutationResult.Error("Không tìm thấy lịch này trong dữ liệu.")
        val nextStatus = if (task.status == "done") "todo" else "done"
        val now = clockMillis()
        val mutation = CalendarMutation.ToggleTaskStatus(
            id = newMutationId("qt", now),
            createdAt = now,
            taskId = cleanId,
            status = nextStatus
        )
        if (!store.enqueueMutation(mutation)) {
            return QuickMutationResult.Error("Không thể lưu thay đổi cục bộ.")
        }
        val msg = if (nextStatus == "done") "✓ Đã hoàn thành: ${task.title}" else "↺ Đặt lại chưa xong: ${task.title}"
        return QuickMutationResult.Success(msg, mutation, store.loadSnapshot())
    }

    fun upsertTask(input: TaskInput): QuickMutationResult {
        val title = input.title.trim()
        if (title.isEmpty()) return QuickMutationResult.Error("Vui lòng nhập tên lịch.")

        val date = input.date.trim()
        if (!isValidIsoDate(date)) return QuickMutationResult.Error("Ngày không hợp lệ (YYYY-MM-DD).")

        val start = input.startMin
        val end = input.endMin
        if (start !in 0 until 1440 || end !in 5..1440 || end <= start) {
            return QuickMutationResult.Error("Giờ kết thúc phải sau giờ bắt đầu.")
        }

        val now = clockMillis()
        val isNew = input.taskId.isNullOrBlank()
        val resolvedTaskId = input.taskId?.trim()?.takeIf { it.isNotEmpty() }
            ?: "task_${now}_${idSuffixProvider()}"
        val cleanSubject = normalizeSubject(input.subject)
        val cleanStatus = input.status.trim().ifEmpty { "todo" }

        val mutation = CalendarMutation.UpsertTask(
            id = newMutationId("ut", now),
            createdAt = now,
            taskId = resolvedTaskId,
            title = title,
            date = date,
            startMin = start,
            endMin = end,
            subject = cleanSubject,
            status = cleanStatus,
            notes = input.notes.trim(),
            reminder = input.reminder,
            clearReminder = input.clearReminder
        )
        if (!store.enqueueMutation(mutation)) {
            return QuickMutationResult.Error("Không thể lưu lịch.")
        }
        val msg = if (isNew) "✓ Đã thêm: $title" else "✓ Đã cập nhật: $title"
        return QuickMutationResult.Success(msg, mutation, store.loadSnapshot())
    }

    fun deleteTask(taskId: String): QuickMutationResult {
        val cleanId = taskId.trim()
        if (cleanId.isEmpty()) return QuickMutationResult.Error("Thiếu mã lịch cần xóa.")
        val now = clockMillis()
        val mutation = CalendarMutation.DeleteTask(
            id = newMutationId("dt", now),
            createdAt = now,
            taskId = cleanId
        )
        if (!store.enqueueMutation(mutation)) {
            return QuickMutationResult.Error("Không thể xóa lịch.")
        }
        return QuickMutationResult.Success("🗑️ Đã xóa lịch", mutation, store.loadSnapshot())
    }

    fun upsertFixedTkb(input: FixedTkbInput): QuickMutationResult {
        val title = input.title.trim()
        if (title.isEmpty()) return QuickMutationResult.Error("Vui lòng nhập tên buổi học.")
        if (input.dayOfWeek !in 1..7) return QuickMutationResult.Error("Thứ trong tuần không hợp lệ.")
        if (input.startMin !in 0 until 1440 || input.endMin !in 5..1440 || input.endMin <= input.startMin) {
            return QuickMutationResult.Error("Giờ kết thúc phải sau giờ bắt đầu.")
        }

        val now = clockMillis()
        val isNew = input.fixedId.isNullOrBlank()
        val resolvedId = input.fixedId?.trim()?.takeIf { it.isNotEmpty() }
            ?: "tkb_${now}_${idSuffixProvider()}"

        val mutation = CalendarMutation.UpsertFixedTkb(
            id = newMutationId("uf", now),
            createdAt = now,
            fixedId = resolvedId,
            dayOfWeek = input.dayOfWeek,
            startMin = input.startMin,
            endMin = input.endMin,
            title = title,
            subject = normalizeSubject(input.subject),
            reminder = input.reminder,
            clearReminder = input.clearReminder
        )
        if (!store.enqueueMutation(mutation)) {
            return QuickMutationResult.Error("Không thể lưu TKB cố định.")
        }
        val msg = if (isNew) "✓ Đã thêm TKB: $title" else "✓ Đã cập nhật TKB: $title"
        return QuickMutationResult.Success(msg, mutation, store.loadSnapshot())
    }

    fun deleteFixedTkb(fixedId: String): QuickMutationResult {
        val cleanId = fixedId.trim()
        if (cleanId.isEmpty()) return QuickMutationResult.Error("Thiếu mã TKB cố định.")
        val now = clockMillis()
        val mutation = CalendarMutation.DeleteFixedTkb(
            id = newMutationId("df", now),
            createdAt = now,
            fixedId = cleanId
        )
        if (!store.enqueueMutation(mutation)) {
            return QuickMutationResult.Error("Không thể xóa TKB cố định.")
        }
        return QuickMutationResult.Success("🗑️ Đã xóa lịch TKB cố định", mutation, store.loadSnapshot())
    }

    fun addSchoolDayTask(
        isoDate: String,
        periodId: String,
        tag: String,
        text: String
    ): QuickMutationResult {
        val cleanDate = isoDate.trim()
        val cleanPeriod = periodId.trim()
        val cleanText = text.trim()
        if (!isValidIsoDate(cleanDate) || cleanPeriod.isEmpty()) {
            return QuickMutationResult.Error("Thiếu thông tin tiết học.")
        }
        if (cleanText.isEmpty()) {
            return QuickMutationResult.Error("Vui lòng nhập nội dung BTVN / ghi chú.")
        }

        val now = clockMillis()
        val slotKey = "${cleanDate}_${cleanPeriod}"
        val itemId = "st_${now}_${idSuffixProvider()}"
        val cleanTag = tag.trim().ifEmpty { "BTVN" }

        val mutation = CalendarMutation.AddSchoolDayTask(
            id = newMutationId("as", now),
            createdAt = now,
            slotKey = slotKey,
            itemId = itemId,
            tag = cleanTag,
            text = cleanText,
            done = false
        )
        if (!store.enqueueMutation(mutation)) {
            return QuickMutationResult.Error("Không thể thêm BTVN.")
        }
        return QuickMutationResult.Success("✓ Đã thêm $cleanTag", mutation, store.loadSnapshot())
    }

    fun toggleSchoolDayTask(
        slotKey: String,
        itemId: String,
        currentDone: Boolean? = null
    ): QuickMutationResult {
        val cleanSlot = slotKey.trim()
        val cleanItemId = itemId.trim()
        if (cleanSlot.isEmpty() || cleanItemId.isEmpty()) {
            return QuickMutationResult.Error("Không thể cập nhật mục BTVN chưa có mã ID.")
        }

        val nextDone = if (currentDone != null) {
            !currentDone
        } else {
            val iso = cleanSlot.substringBefore('_')
            val period = cleanSlot.substringAfter('_', "")
            val snap = store.loadSnapshot()
            val match = snap.schoolDayTasks[iso].orEmpty().firstOrNull {
                it.id == cleanItemId && (period.isEmpty() || it.period == null || it.period == period)
            }
            !(match?.done ?: false)
        }

        val now = clockMillis()
        val mutation = CalendarMutation.ToggleSchoolDayTask(
            id = newMutationId("ts", now),
            createdAt = now,
            slotKey = cleanSlot,
            itemId = cleanItemId,
            done = nextDone
        )
        if (!store.enqueueMutation(mutation)) {
            return QuickMutationResult.Error("Không thể cập nhật BTVN.")
        }
        return QuickMutationResult.Success(
            if (nextDone) "✓ Đã xong BTVN" else "↺ Chưa xong BTVN",
            mutation,
            store.loadSnapshot()
        )
    }

    fun deleteSchoolDayTask(slotKey: String, itemId: String): QuickMutationResult {
        val cleanSlot = slotKey.trim()
        val cleanItemId = itemId.trim()
        if (cleanSlot.isEmpty() || cleanItemId.isEmpty()) {
            return QuickMutationResult.Error("Không thể xóa mục BTVN chưa có mã ID.")
        }
        val now = clockMillis()
        val mutation = CalendarMutation.DeleteSchoolDayTask(
            id = newMutationId("ds", now),
            createdAt = now,
            slotKey = cleanSlot,
            itemId = cleanItemId
        )
        if (!store.enqueueMutation(mutation)) {
            return QuickMutationResult.Error("Không thể xóa BTVN.")
        }
        return QuickMutationResult.Success("🗑️ Đã xóa mục BTVN", mutation, store.loadSnapshot())
    }

    private fun newMutationId(prefix: String, now: Long): String {
        return "${prefix}_${now}_${idSuffixProvider()}"
    }

    companion object {
        private val ISO_DATE_REGEX = Regex("^\\d{4}-\\d{2}-\\d{2}$")

        fun isValidIsoDate(raw: String): Boolean {
            if (!ISO_DATE_REGEX.matches(raw)) return false
            return try {
                LocalDate.parse(raw)
                true
            } catch (_: Exception) {
                false
            }
        }

        fun normalizeSubject(raw: String): String {
            return when (raw.trim().lowercase()) {
                "hsg", "hsg toán" -> "hsg"
                "toan", "toán", "math" -> "toan"
                "ly", "lý", "vật lí", "physics" -> "ly"
                "hoa", "hóa", "hóa học", "chemistry" -> "hoa"
                else -> "other"
            }
        }

        fun subjectDisplayName(subject: String): String {
            return when (subject.trim().lowercase()) {
                "hsg" -> "HSG Toán"
                "toan", "math" -> "Toán"
                "ly", "physics" -> "Vật lí"
                "hoa", "chemistry" -> "Hóa học"
                "self_study" -> "Tự học"
                "school" -> "Tiết trường"
                else -> "Khác"
            }
        }

        fun dowDisplayName(dowMon1: Int): String {
            return when (dowMon1) {
                1 -> "Thứ 2"
                2 -> "Thứ 3"
                3 -> "Thứ 4"
                4 -> "Thứ 5"
                5 -> "Thứ 6"
                6 -> "Thứ 7"
                7 -> "Chủ nhật"
                else -> "Thứ ?"
            }
        }

        fun formatFullDateLabel(isoDate: String): String {
            return try {
                val d = LocalDate.parse(isoDate)
                val dow = dowDisplayName(d.dayOfWeek.value)
                "%s, %02d/%02d/%04d".format(dow, d.dayOfMonth, d.monthValue, d.year)
            } catch (_: Exception) {
                isoDate
            }
        }

        fun formatShortDateLabel(isoDate: String): String {
            return try {
                val d = LocalDate.parse(isoDate)
                val dow = ScheduleTimelineBuilder.dayShortLabel(d.dayOfWeek.value)
                "%s, %02d/%02d".format(dow, d.dayOfMonth, d.monthValue)
            } catch (_: Exception) {
                isoDate
            }
        }

        fun formatReminderSummary(enabled: Boolean, leadMinutes: Int): String {
            if (!enabled) return "🔕 Đang tắt nhắc lịch"
            return if (leadMinutes <= 0) "🔔 Nhắc đúng giờ bắt đầu" else "🔔 Nhắc trước $leadMinutes phút"
        }

        fun suggestDefaultTimes(
            isoDate: String,
            todayIso: String = LocalDate.now().toString(),
            nowMinutesOfDay: Int = -1
        ): Pair<Int, Int> {
            val start = if (isoDate == todayIso && nowMinutesOfDay in 0 until 23 * 60) {
                val rounded = ((nowMinutesOfDay + 14) / 15) * 15
                rounded.coerceIn(7 * 60, 22 * 60 + 30)
            } else {
                19 * 60 // 19:00 mặc định buổi tối học bài
            }
            val end = (start + 60).coerceAtMost(1440)
            return start to end
        }

        fun applyDurationPreset(startMin: Int, durationMinutes: Int): Int {
            return (startMin + durationMinutes).coerceIn(startMin + 5, 1440)
        }

        fun parseRequestFromBundle(
            bundle: Bundle?,
            fallbackTodayIso: String = LocalDate.now().toString()
        ): QuickActionRequest {
            if (bundle == null) {
                return QuickActionRequest(
                    mode = QuickActionMode.QUICK_ADD,
                    isoDate = fallbackTodayIso
                )
            }
            val map = linkedMapOf<String, Any?>()
            for (key in bundle.keySet()) {
                @Suppress("DEPRECATION")
                map[key] = bundle.get(key)
            }
            return parseRequest(map, fallbackTodayIso)
        }

        fun parseRequest(
            extras: Map<String, Any?>,
            fallbackTodayIso: String = LocalDate.now().toString()
        ): QuickActionRequest {
            val rawDate = extras[WidgetUpdater.EXTRA_ISO_DATE]?.toString()?.trim().orEmpty()
            val isoDate = if (isValidIsoDate(rawDate)) rawDate else fallbackTodayIso

            val widgetId = (extras[WidgetUpdater.EXTRA_WIDGET_ID] as? Number)?.toInt()
                ?: extras[WidgetUpdater.EXTRA_WIDGET_ID]?.toString()?.toIntOrNull()
                ?: AppWidgetManager.INVALID_APPWIDGET_ID

            val itemUid = extras[WidgetUpdater.EXTRA_ITEM_UID]?.toString()?.trim().orEmpty()
            val rawTargetId = extras[WidgetUpdater.EXTRA_TARGET_ID]?.toString()?.trim().orEmpty()
            val rawSource = extras[WidgetUpdater.EXTRA_SOURCE]?.toString()?.trim().orEmpty()

            val source = parseSource(rawSource, itemUid)
            val targetId = if (rawTargetId.isNotEmpty()) rawTargetId else extractTargetIdFromUid(itemUid)
            val periodIds = parsePeriodIds(extras[WidgetUpdater.EXTRA_PERIOD_IDS], itemUid, targetId, source)

            val rawMode = extras[WidgetUpdater.EXTRA_QUICK_MODE]?.toString()?.trim().orEmpty()
            val mode = when (rawMode.uppercase()) {
                WidgetUpdater.MODE_ITEM_DETAIL -> QuickActionMode.ITEM_DETAIL
                WidgetUpdater.MODE_QUICK_ADD -> QuickActionMode.QUICK_ADD
                WidgetUpdater.MODE_DAY_OVERVIEW -> QuickActionMode.DAY_OVERVIEW
                else -> when {
                    source != null || itemUid.isNotEmpty() || targetId.isNotEmpty() -> QuickActionMode.ITEM_DETAIL
                    extras.containsKey(WidgetUpdater.EXTRA_ISO_DATE) -> QuickActionMode.DAY_OVERVIEW
                    else -> QuickActionMode.QUICK_ADD
                }
            }

            return QuickActionRequest(
                mode = mode,
                appWidgetId = widgetId,
                isoDate = isoDate,
                itemUid = itemUid,
                source = source,
                targetId = targetId,
                groupedPeriodIds = periodIds
            )
        }

        fun resolveTarget(
            snapshot: WidgetSnapshot,
            request: QuickActionRequest,
            compactSchoolPeriods: Boolean = true,
            nowMinutesOfDay: Int = -1
        ): ResolvedQuickTarget {
            val todayIso = snapshot.todayISO.ifBlank { LocalDate.now().toString() }
            return when (request.mode) {
                QuickActionMode.QUICK_ADD -> {
                    val (start, end) = suggestDefaultTimes(request.isoDate, todayIso, nowMinutesOfDay)
                    ResolvedQuickTarget.QuickAddTarget(
                        isoDate = request.isoDate,
                        defaultStartMin = start,
                        defaultEndMin = end
                    )
                }

                QuickActionMode.DAY_OVERVIEW -> {
                    val dow = ScheduleTimelineBuilder.getDowMon1(request.isoDate)
                    val raw = ScheduleTimelineBuilder.buildScheduleItemsForDate(
                        snapshot = snapshot,
                        isoDate = request.isoDate,
                        filter = ScheduleFilter(showSchoolTkb = true, showFixedTkb = true, showTasks = true),
                        nowMinutesOfDay = if (request.isoDate == todayIso) nowMinutesOfDay else -1
                    )
                    val items = if (compactSchoolPeriods) {
                        ScheduleTimelineBuilder.compactConsecutiveSchoolPeriods(raw, snapshot.schoolPeriods)
                    } else {
                        raw
                    }
                    val d = try {
                        LocalDate.parse(request.isoDate)
                    } catch (_: Exception) {
                        LocalDate.now()
                    }
                    ResolvedQuickTarget.DayOverviewTarget(
                        isoDate = request.isoDate,
                        dowMon1 = dow,
                        dayShort = ScheduleTimelineBuilder.dayShortLabel(dow),
                        dateShort = "%02d/%02d".format(d.dayOfMonth, d.monthValue),
                        items = items
                    )
                }

                QuickActionMode.ITEM_DETAIL -> resolveItemDetail(snapshot, request, nowMinutesOfDay)
            }
        }

        private fun resolveItemDetail(
            snapshot: WidgetSnapshot,
            request: QuickActionRequest,
            nowMinutesOfDay: Int
        ): ResolvedQuickTarget {
            val todayIso = snapshot.todayISO.ifBlank { LocalDate.now().toString() }
            val dayItems = ScheduleTimelineBuilder.buildScheduleItemsForDate(
                snapshot = snapshot,
                isoDate = request.isoDate,
                filter = ScheduleFilter(showSchoolTkb = true, showFixedTkb = true, showTasks = true),
                nowMinutesOfDay = if (request.isoDate == todayIso) nowMinutesOfDay else -1
            )

            return when (request.source) {
                ScheduleSource.TASK -> {
                    val task = snapshot.tasks.firstOrNull { it.id == request.targetId }
                        ?: return ResolvedQuickTarget.NotFoundTarget(request.isoDate, "Không tìm thấy việc này (có thể đã bị xóa).")
                    val timelineItem = dayItems.firstOrNull { it.source == ScheduleSource.TASK && it.rawId == task.id }
                    ResolvedQuickTarget.TaskTarget(task = task, timelineItem = timelineItem)
                }

                ScheduleSource.FIXED -> {
                    val fixed = snapshot.fixedTkb.firstOrNull { it.id == request.targetId }
                        ?: return ResolvedQuickTarget.NotFoundTarget(request.isoDate, "Không tìm thấy lịch TKB cố định này.")
                    val dow = ScheduleTimelineBuilder.getDowMon1(request.isoDate)
                    val timelineItem = dayItems.firstOrNull { it.source == ScheduleSource.FIXED && it.rawId == fixed.id }
                    ResolvedQuickTarget.FixedTarget(
                        fixed = fixed,
                        isoDate = request.isoDate,
                        dowMon1 = dow,
                        timelineItem = timelineItem
                    )
                }

                ScheduleSource.SCHOOL -> resolveSchoolTarget(snapshot, request)

                null -> ResolvedQuickTarget.NotFoundTarget(request.isoDate, "Không xác định được mục lịch được chọn.")
            }
        }

        private fun resolveSchoolTarget(
            snapshot: WidgetSnapshot,
            request: QuickActionRequest
        ): ResolvedQuickTarget {
            val dow = ScheduleTimelineBuilder.getDowMon1(request.isoDate)
            val allPeriods: List<SchoolPeriod> = snapshot.schoolPeriods.ifEmpty {
                CalendarSnapshotBuilder.DEFAULT_SCHOOL_PERIODS
            }
            val periodMap = allPeriods.associateBy { it.id }

            val periodIds = request.groupedPeriodIds.ifEmpty {
                val fromTarget = request.targetId.substringAfter('_', "")
                if (fromTarget.isNotEmpty()) listOf(fromTarget) else emptyList()
            }.distinct()

            if (periodIds.isEmpty()) {
                return ResolvedQuickTarget.NotFoundTarget(request.isoDate, "Không xác định được tiết trường.")
            }

            val entries = mutableListOf<SchoolPeriodEntry>()
            var remEnabled = false
            var remLead = snapshot.reminders.defaultLeadMinutes

            for (pid in periodIds) {
                val period = periodMap[pid]
                val cellKey = "${dow}_${pid}"
                val cell = snapshot.schoolSchedule[cellKey]
                val subjectName = cell?.name?.trim().orEmpty().ifEmpty {
                    period?.label ?: "Tiết $pid"
                }
                val kind = cell?.kind?.trim().orEmpty().ifEmpty { "main" }
                entries.add(
                    SchoolPeriodEntry(
                        periodId = pid,
                        label = period?.label ?: "Tiết $pid",
                        startMin = period?.startMin ?: 420,
                        endMin = period?.endMin ?: 465,
                        subjectName = subjectName,
                        kind = kind
                    )
                )
                val cellRemEnabled = snapshot.reminders.enabled && when {
                    cell?.reminder != null -> cell.reminder.enabled
                    else -> snapshot.reminders.schoolDefaultEnabled
                }
                if (cellRemEnabled) {
                    remEnabled = true
                    remLead = cell?.reminder?.leadMinutes ?: snapshot.reminders.defaultLeadMinutes
                }
            }

            if (entries.isEmpty()) {
                return ResolvedQuickTarget.NotFoundTarget(request.isoDate, "Không tìm thấy thông tin tiết học.")
            }

            val baseTitle = entries.first().subjectName
            val combinedTitle = if (entries.size > 1 && entries.all { it.subjectName.equals(baseTitle, ignoreCase = true) }) {
                "$baseTitle ×${entries.size}"
            } else {
                entries.joinToString(" · ") { it.subjectName }
            }

            val periodIdSet = periodIds.toSet()
            val rawDayTasks = snapshot.schoolDayTasks[request.isoDate].orEmpty()
            val matchedDayTasks = rawDayTasks.mapNotNull { item ->
                val pid = item.period?.trim().orEmpty().ifEmpty {
                    if (periodIds.size == 1) periodIds.first() else ""
                }
                if (pid.isEmpty() || pid !in periodIdSet) return@mapNotNull null
                val pLabel = periodMap[pid]?.label ?: "Tiết $pid"
                SchoolDayTaskEntry(
                    slotKey = "${request.isoDate}_$pid",
                    periodId = pid,
                    periodLabel = pLabel,
                    item = item
                )
            }

            return ResolvedQuickTarget.SchoolTarget(
                isoDate = request.isoDate,
                dowMon1 = dow,
                title = combinedTitle,
                startMin = entries.minOf { it.startMin },
                endMin = entries.maxOf { it.endMin },
                isSelfStudy = entries.all { it.kind == "self_study" },
                reminderEnabled = remEnabled,
                leadMinutes = remLead,
                periods = entries,
                dayTasks = matchedDayTasks
            )
        }

        private fun parseSource(rawSource: String, itemUid: String): ScheduleSource? {
            if (rawSource.isNotEmpty()) {
                try {
                    return ScheduleSource.valueOf(rawSource.uppercase())
                } catch (_: Exception) {
                }
            }
            return when {
                itemUid.startsWith("task:") -> ScheduleSource.TASK
                itemUid.startsWith("fixed:") -> ScheduleSource.FIXED
                itemUid.startsWith("school:") || itemUid.startsWith("school_grp:") -> ScheduleSource.SCHOOL
                else -> null
            }
        }

        private fun extractTargetIdFromUid(itemUid: String): String {
            if (itemUid.isBlank()) return ""
            val parts = itemUid.split(':')
            return when {
                itemUid.startsWith("task:") && parts.size >= 2 -> parts[1]
                itemUid.startsWith("fixed:") && parts.size >= 2 -> parts[1]
                itemUid.startsWith("school:") && parts.size >= 2 -> parts[1]
                else -> ""
            }
        }

        private fun parsePeriodIds(
            rawExtra: Any?,
            itemUid: String,
            targetId: String,
            source: ScheduleSource?
        ): List<String> {
            val fromExtra = when (rawExtra) {
                is List<*> -> rawExtra.mapNotNull { it?.toString()?.trim()?.takeIf { s -> s.isNotEmpty() } }
                is Array<*> -> rawExtra.mapNotNull { it?.toString()?.trim()?.takeIf { s -> s.isNotEmpty() } }
                is String -> rawExtra.split(',').mapNotNull { it.trim().takeIf { s -> s.isNotEmpty() } }
                else -> emptyList()
            }
            if (fromExtra.isNotEmpty()) return fromExtra.distinct()

            if (itemUid.startsWith("school_grp:")) {
                val parts = itemUid.split(':')
                if (parts.size >= 3) {
                    val parsed = parts[2].split(',').mapNotNull { it.trim().takeIf { s -> s.isNotEmpty() } }
                    if (parsed.isNotEmpty()) return parsed.distinct()
                }
            }

            if (source == ScheduleSource.SCHOOL) {
                val fromTarget = targetId.substringAfter('_', "").trim()
                if (fromTarget.isNotEmpty()) return listOf(fromTarget)
                if (itemUid.startsWith("school:")) {
                    val parts = itemUid.split(':')
                    val cellKey = parts.getOrNull(1).orEmpty()
                    val pid = cellKey.substringAfter('_', "").trim()
                    if (pid.isNotEmpty()) return listOf(pid)
                }
            }
            return emptyList()
        }
    }
}
