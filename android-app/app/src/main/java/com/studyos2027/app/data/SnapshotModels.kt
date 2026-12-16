package com.studyos2027.app.data

import org.json.JSONArray
import org.json.JSONObject
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.temporal.TemporalAdjusters

data class ReminderConfig(
    val enabled: Boolean,
    val leadMinutes: Int? = null
)

data class ReminderSettings(
    val enabled: Boolean = true,
    val defaultLeadMinutes: Int = 15,
    val schoolDefaultEnabled: Boolean = false,
    val notifyTasks: Boolean = true,
    val notifyFixedTkb: Boolean = true
)

data class CountdownsInfo(
    val hsgDate: String = "2027-01-26",
    val thptDate: String = "2027-06-11"
)

data class WidgetStudioDefaults(
    val showSchoolTkb: Boolean = true,
    val showFixedTkb: Boolean = true,
    val showTasks: Boolean = true,
    val dashboardModules: List<String> = listOf("countdown", "goals", "schedule", "journal")
)

data class GoalItem(
    val id: String,
    val text: String,
    val done: Boolean,
    val subjectColor: String = "",
    val linkLabel: String = ""
)

data class FixedTkbItem(
    val id: String,
    val dayOfWeek: Int,
    val startMin: Int,
    val endMin: Int,
    val title: String,
    val subject: String = "other",
    val reminder: ReminderConfig? = null
)

data class SchoolPeriod(
    val id: String,
    val label: String,
    val startMin: Int,
    val endMin: Int,
    val session: String = ""
)

data class SchoolScheduleCell(
    val name: String,
    val kind: String = "main",
    val reminder: ReminderConfig? = null
)

data class SchoolDayTaskItem(
    val title: String,
    val done: Boolean = false,
    val period: String? = null,
    val id: String = "",
    val tag: String = ""
)

data class TaskItem(
    val id: String,
    val title: String,
    val date: String,
    val startMin: Int,
    val endMin: Int,
    val subject: String = "other",
    val status: String = "todo",
    val reminder: ReminderConfig? = null,
    val notes: String = ""
)

data class JournalCompact(
    val reminderEnabled: Boolean = true,
    val reminderTime: String = "22:00",
    val skipIfWritten: Boolean = true,
    val streak: Int = 0,
    val writtenDates: Set<String> = emptySet()
)

data class WidgetSnapshot(
    val schemaVersion: Int = 1,
    val generatedAt: Long = 0L,
    val todayISO: String = "",
    val timezoneOffsetMin: Int = 420,
    val countdowns: CountdownsInfo = CountdownsInfo(),
    val widgetStudio: WidgetStudioDefaults = WidgetStudioDefaults(),
    val goalsByDate: Map<String, List<GoalItem>> = emptyMap(),
    val fixedTkb: List<FixedTkbItem> = emptyList(),
    val schoolPeriods: List<SchoolPeriod> = emptyList(),
    val schoolSchedule: Map<String, SchoolScheduleCell> = emptyMap(),
    val schoolDayTasks: Map<String, List<SchoolDayTaskItem>> = emptyMap(),
    val tasks: List<TaskItem> = emptyList(),
    val journal: JournalCompact = JournalCompact(),
    val reminders: ReminderSettings = ReminderSettings()
)

data class PendingWidgetAction(
    val id: String,
    val type: String = "toggle_goal",
    val isoDate: String,
    val goalId: String,
    val goalIndex: Int,
    val done: Boolean,
    val createdAt: Long
) {
    fun toJson(): JSONObject {
        return JSONObject()
            .put("id", id)
            .put("type", type)
            .put("isoDate", isoDate)
            .put("goalId", goalId)
            .put("goalIndex", goalIndex)
            .put("done", done)
            .put("createdAt", createdAt)
    }

    companion object {
        fun fromJson(obj: JSONObject): PendingWidgetAction? {
            val id = obj.optString("id", "").trim()
            val isoDate = obj.optString("isoDate", "").trim()
            if (id.isEmpty() || isoDate.isEmpty()) return null
            return PendingWidgetAction(
                id = id,
                type = obj.optString("type", "toggle_goal").ifBlank { "toggle_goal" },
                isoDate = isoDate,
                goalId = obj.optString("goalId", ""),
                goalIndex = obj.optInt("goalIndex", 0),
                done = obj.optBoolean("done", false),
                createdAt = obj.optLong("createdAt", System.currentTimeMillis())
            )
        }
    }
}

enum class ScheduleSource {
    SCHOOL, FIXED, TASK
}

enum class ScheduleSession {
    MORNING, AFTERNOON, EVENING
}

fun resolveSession(startMin: Int): ScheduleSession {
    return when {
        startMin < 720 -> ScheduleSession.MORNING
        startMin in 720 until 1050 -> ScheduleSession.AFTERNOON
        else -> ScheduleSession.EVENING
    }
}

fun compactConsecutiveSchoolPeriods(
    items: List<ScheduleTimelineItem>,
    schoolPeriods: List<SchoolPeriod>
): List<ScheduleTimelineItem> {
    return ScheduleTimelineBuilder.compactConsecutiveSchoolPeriods(items, schoolPeriods)
}

data class ScheduleFilter(
    val showSchoolTkb: Boolean = true,
    val showFixedTkb: Boolean = true,
    val showTasks: Boolean = true
)

data class ScheduleTimelineItem(
    val uid: String,
    val source: ScheduleSource,
    val isoDate: String,
    val startMin: Int,
    val endMin: Int,
    val title: String,
    val tag: String,
    val subject: String,
    val colorHex: String,
    val isDone: Boolean = false,
    val isOngoing: Boolean = false,
    val isUpcoming: Boolean = false,
    val dayNote: String = "",
    val reminderEnabled: Boolean = false,
    val leadMinutes: Int = 15,
    val groupedPeriodIds: List<String> = emptyList(),
    val rawId: String = "",
    val notes: String = "",
    val slotKey: String = ""
)

data class DayScheduleGroup(
    val isoDate: String,
    val dowMon1: Int,
    val dayShort: String,
    val dateShort: String,
    val isToday: Boolean,
    val items: List<ScheduleTimelineItem>
)

data class JournalReminderTarget(
    val isoDate: String,
    val hour: Int,
    val minute: Int
)

enum class WeekLayoutMode {
    LIST_COLUMNS,
    SESSION_GRID
}

enum class WidgetThemeId {
    DARK_PASTEL,
    FOREST_DARK,
    MATERIAL_YOU
}

data class WidgetConfig(
    val appWidgetId: Int,
    val showSchoolTkb: Boolean = true,
    val showFixedTkb: Boolean = true,
    val showTasks: Boolean = true,
    val dashboardModules: List<String> = listOf("countdown", "goals", "schedule", "journal"),
    val bgAlphaPercent: Int = 94,
    val configured: Boolean = false,
    val weekLayoutMode: WeekLayoutMode = WeekLayoutMode.LIST_COLUMNS,
    val themeId: WidgetThemeId = WidgetThemeId.DARK_PASTEL,
    val compactSchoolPeriods: Boolean = true,
    val showFilterChips: Boolean = true
)

object SnapshotParser {
    val VALID_DASHBOARD_MODULES = setOf("countdown", "goals", "schedule", "journal")
    private val SCHOOL_SLOT_KEY_REGEX = Regex("^(\\d{4}-\\d{2}-\\d{2})_([a-zA-Z0-9]+)$")

    fun parse(json: JSONObject, fallbackTodayIso: String = LocalDate.now().toString()): WidgetSnapshot {
        val todayIso = json.optString("todayISO", "").trim().ifEmpty { fallbackTodayIso }

        val cdObj = json.optJSONObject("countdowns")
        val countdowns = CountdownsInfo(
            hsgDate = cdObj?.optString("hsgDate", "2027-01-26")?.trim().orEmpty().ifEmpty { "2027-01-26" },
            thptDate = cdObj?.optString("thptDate", "2027-06-11")?.trim().orEmpty().ifEmpty { "2027-06-11" }
        )

        val wsObj = json.optJSONObject("widgetStudio")
        val rawMods = wsObj?.optJSONArray("dashboardModules")
        val mods = mutableListOf<String>()
        if (rawMods != null) {
            for (i in 0 until rawMods.length()) {
                val m = rawMods.optString(i, "").trim()
                if (m in VALID_DASHBOARD_MODULES && m !in mods) mods.add(m)
            }
        }
        val widgetStudio = WidgetStudioDefaults(
            showSchoolTkb = wsObj?.optBoolean("showSchoolTkb", true) ?: true,
            showFixedTkb = wsObj?.optBoolean("showFixedTkb", true) ?: true,
            showTasks = wsObj?.optBoolean("showTasks", true) ?: true,
            dashboardModules = if (mods.isNotEmpty()) mods else listOf("countdown", "goals", "schedule", "journal")
        )

        val goalsByDate = linkedMapOf<String, List<GoalItem>>()
        val goalsObj = json.optJSONObject("goalsByDate")
        if (goalsObj != null) {
            val keys = goalsObj.keys()
            while (keys.hasNext()) {
                val iso = keys.next()
                val arr = goalsObj.optJSONArray(iso) ?: continue
                val list = mutableListOf<GoalItem>()
                for (i in 0 until arr.length()) {
                    val gObj = arr.optJSONObject(i) ?: continue
                    list.add(
                        GoalItem(
                            id = gObj.optString("id", "goal_${iso}_$i").trim().ifEmpty { "goal_${iso}_$i" },
                            text = gObj.optString("text", "").trim(),
                            done = gObj.optBoolean("done", false),
                            subjectColor = gObj.optString("subjectColor", "").trim(),
                            linkLabel = gObj.optString("linkLabel", "").trim()
                        )
                    )
                }
                goalsByDate[iso] = list
            }
        }

        val fixedTkb = mutableListOf<FixedTkbItem>()
        val fixedArr = json.optJSONArray("fixedTkb")
        if (fixedArr != null) {
            for (i in 0 until fixedArr.length()) {
                val f = fixedArr.optJSONObject(i) ?: continue
                fixedTkb.add(
                    FixedTkbItem(
                        id = f.optString("id", "tkb_$i").trim().ifEmpty { "tkb_$i" },
                        dayOfWeek = f.optInt("dayOfWeek", 1),
                        startMin = f.optInt("startMin", 480),
                        endMin = f.optInt("endMin", 540),
                        title = f.optString("title", "Lịch cố định").trim().ifEmpty { "Lịch cố định" },
                        subject = f.optString("subject", "other").trim().ifEmpty { "other" },
                        reminder = parseReminder(f.optJSONObject("reminder"))
                    )
                )
            }
        }

        val schoolPeriods = mutableListOf<SchoolPeriod>()
        val periodsArr = json.optJSONArray("schoolPeriods")
        if (periodsArr != null) {
            for (i in 0 until periodsArr.length()) {
                val p = periodsArr.optJSONObject(i) ?: continue
                val rawId = p.opt("id")?.toString()?.trim().orEmpty()
                if (rawId.isEmpty()) continue
                schoolPeriods.add(
                    SchoolPeriod(
                        id = rawId,
                        label = p.optString("label", "Tiết $rawId").trim(),
                        startMin = p.optInt("startMin", 0),
                        endMin = p.optInt("endMin", 0),
                        session = p.optString("session", "").trim()
                    )
                )
            }
        }

        val schoolSchedule = linkedMapOf<String, SchoolScheduleCell>()
        val ssObj = json.optJSONObject("schoolSchedule")
        if (ssObj != null) {
            val keys = ssObj.keys()
            while (keys.hasNext()) {
                val k = keys.next()
                val cellObj = ssObj.optJSONObject(k) ?: continue
                val name = cellObj.optString("name", "").trim()
                if (name.isEmpty()) continue
                schoolSchedule[k] = SchoolScheduleCell(
                    name = name,
                    kind = cellObj.optString("kind", "main").trim().ifEmpty { "main" },
                    reminder = parseReminder(cellObj.optJSONObject("reminder"))
                )
            }
        }

        val schoolDayTasks = linkedMapOf<String, MutableList<SchoolDayTaskItem>>()
        val sdtObj = json.optJSONObject("schoolDayTasks")
        if (sdtObj != null) {
            val sortedKeys = sdtObj.keys().asSequence().toList().sorted()
            for (rawKey in sortedKeys) {
                val rawVal = sdtObj.opt(rawKey)
                val slotMatch = SCHOOL_SLOT_KEY_REGEX.matchEntire(rawKey)
                val targetIso = slotMatch?.groupValues?.get(1) ?: rawKey
                val forcedPeriod = slotMatch?.groupValues?.get(2)
                val bucket = schoolDayTasks.getOrPut(targetIso) { mutableListOf() }

                when (rawVal) {
                    is JSONArray -> {
                        for (i in 0 until rawVal.length()) {
                            when (val elem = rawVal.opt(i)) {
                                is String -> if (elem.isNotBlank()) {
                                    bucket.add(
                                        SchoolDayTaskItem(
                                            title = elem.trim(),
                                            done = false,
                                            period = forcedPeriod
                                        )
                                    )
                                }
                                is JSONObject -> {
                                    val title = elem.optString("title", "").trim()
                                        .ifEmpty { elem.optString("text", "").trim() }
                                    if (title.isNotEmpty()) {
                                        val periodStr = if (elem.has("period") && !elem.isNull("period")) {
                                            elem.opt("period")?.toString()?.trim()?.ifEmpty { forcedPeriod }
                                        } else {
                                            forcedPeriod
                                        }
                                        bucket.add(
                                            SchoolDayTaskItem(
                                                title = title,
                                                done = elem.optBoolean("done", false),
                                                period = periodStr,
                                                id = elem.optString("id", "").trim(),
                                                tag = elem.optString("tag", "").trim()
                                            )
                                        )
                                    }
                                }
                            }
                        }
                    }
                    is JSONObject -> {
                        val pKeys = rawVal.keys()
                        while (pKeys.hasNext()) {
                            val pKey = pKeys.next()
                            val txt = rawVal.optString(pKey, "").trim()
                            if (txt.isNotEmpty()) {
                                bucket.add(
                                    SchoolDayTaskItem(
                                        title = txt,
                                        done = false,
                                        period = forcedPeriod ?: pKey
                                    )
                                )
                            }
                        }
                    }
                }
                if (bucket.isEmpty()) schoolDayTasks.remove(targetIso)
            }
        }

        val tasks = mutableListOf<TaskItem>()
        val tasksArr = json.optJSONArray("tasks")
        if (tasksArr != null) {
            for (i in 0 until tasksArr.length()) {
                val t = tasksArr.optJSONObject(i) ?: continue
                val date = t.optString("date", "").trim()
                if (date.isEmpty()) continue
                tasks.add(
                    TaskItem(
                        id = t.optString("id", "task_$i").trim().ifEmpty { "task_$i" },
                        title = t.optString("title", "Việc cần làm").trim().ifEmpty { "Việc cần làm" },
                        date = date,
                        startMin = t.optInt("startMin", 480),
                        endMin = t.optInt("endMin", 540),
                        subject = t.optString("subject", "other").trim().ifEmpty { "other" },
                        status = t.optString("status", "todo").trim().ifEmpty { "todo" },
                        reminder = parseReminder(t.optJSONObject("reminder")),
                        notes = t.optString("notes", "").trim()
                    )
                )
            }
        }

        val jObj = json.optJSONObject("journal")
        val writtenDates = linkedSetOf<String>()
        val wArr = jObj?.optJSONArray("writtenDates")
        if (wArr != null) {
            for (i in 0 until wArr.length()) {
                val d = wArr.optString(i, "").trim()
                if (d.isNotEmpty()) writtenDates.add(d)
            }
        }
        val journal = JournalCompact(
            reminderEnabled = jObj?.optBoolean("reminderEnabled", true) ?: true,
            reminderTime = jObj?.optString("reminderTime", "22:00")?.trim().orEmpty().ifEmpty { "22:00" },
            skipIfWritten = jObj?.optBoolean("skipIfWritten", true) ?: true,
            streak = jObj?.optInt("streak", 0) ?: 0,
            writtenDates = writtenDates
        )

        val rObj = json.optJSONObject("reminders")
        val reminders = ReminderSettings(
            enabled = rObj?.optBoolean("enabled", true) ?: true,
            defaultLeadMinutes = (rObj?.optInt("defaultLeadMinutes", 15) ?: 15).coerceIn(0, 720),
            schoolDefaultEnabled = rObj?.optBoolean("schoolDefaultEnabled", false) ?: false,
            notifyTasks = rObj?.optBoolean("notifyTasks", true) ?: true,
            notifyFixedTkb = rObj?.optBoolean("notifyFixedTkb", true) ?: true
        )

        return WidgetSnapshot(
            schemaVersion = json.optInt("schemaVersion", 1),
            generatedAt = json.optLong("generatedAt", 0L),
            todayISO = todayIso,
            timezoneOffsetMin = json.optInt("timezoneOffsetMin", 420),
            countdowns = countdowns,
            widgetStudio = widgetStudio,
            goalsByDate = goalsByDate,
            fixedTkb = fixedTkb,
            schoolPeriods = schoolPeriods,
            schoolSchedule = schoolSchedule,
            schoolDayTasks = schoolDayTasks.mapValues { it.value.toList() },
            tasks = tasks,
            journal = journal,
            reminders = reminders
        )
    }

    private fun parseReminder(obj: JSONObject?): ReminderConfig? {
        if (obj == null) return null
        val lead: Int? = when {
            obj.has("leadMinutes") && !obj.isNull("leadMinutes") -> obj.optInt("leadMinutes").coerceIn(0, 720)
            obj.has("minutesBefore") && !obj.isNull("minutesBefore") -> obj.optInt("minutesBefore").coerceIn(0, 720)
            else -> null
        }
        return ReminderConfig(
            enabled = obj.optBoolean("enabled", true),
            leadMinutes = lead
        )
    }
}

object ScheduleTimelineBuilder {

    fun resolveSession(startMin: Int): ScheduleSession {
        return com.studyos2027.app.data.resolveSession(startMin)
    }

    fun subjectColor(subject: String): String {
        return when (subject.lowercase()) {
            "hsg" -> "#f28b82"
            "toan", "math" -> "#8ab4f8"
            "ly", "physics" -> "#fdd663"
            "hoa", "chemistry" -> "#81c995"
            else -> "#a5b4fc"
        }
    }

    fun getDowMon1(isoDate: String): Int {
        return try {
            LocalDate.parse(isoDate).dayOfWeek.value // 1=Mon..7=Sun
        } catch (_: Exception) {
            1
        }
    }

    fun formatMinHHMM(min: Int): String {
        val safe = min.coerceIn(0, 1440)
        val hh = safe / 60
        val mm = safe % 60
        return "%02d:%02d".format(hh, mm)
    }

    fun dayShortLabel(dowMon1: Int): String {
        return when (dowMon1) {
            1 -> "T2"
            2 -> "T3"
            3 -> "T4"
            4 -> "T5"
            5 -> "T6"
            6 -> "T7"
            7 -> "CN"
            else -> "T?"
        }
    }

    fun buildScheduleItemsForDate(
        snapshot: WidgetSnapshot,
        isoDate: String,
        filter: ScheduleFilter = ScheduleFilter(),
        nowMinutesOfDay: Int = -1
    ): List<ScheduleTimelineItem> {
        val dow = getDowMon1(isoDate)
        val out = mutableListOf<ScheduleTimelineItem>()
        val remCfg = snapshot.reminders
        val daySchoolNotes = snapshot.schoolDayTasks[isoDate].orEmpty()

        if (filter.showSchoolTkb) {
            for (period in snapshot.schoolPeriods) {
                val cellKey = "${dow}_${period.id}"
                val cell = snapshot.schoolSchedule[cellKey] ?: continue
                if (cell.name.isBlank()) continue

                val matchingNotes = daySchoolNotes.filter {
                    it.period != null && (it.period == period.id || "${dow}_${it.period}" == cellKey)
                }
                val matchingNote = matchingNotes.joinToString(" · ") { n ->
                    val prefix = if (n.done) "✓ " else ""
                    val tagPrefix = if (n.tag.isNotBlank()) "${n.tag}: " else ""
                    "$prefix$tagPrefix${n.title}"
                }

                val remEnabled = remCfg.enabled && when {
                    cell.reminder != null -> cell.reminder.enabled
                    else -> remCfg.schoolDefaultEnabled
                }
                val lead = cell.reminder?.leadMinutes ?: remCfg.defaultLeadMinutes

                val isOngoing = nowMinutesOfDay >= 0 && nowMinutesOfDay in period.startMin until period.endMin
                val isUpcoming = nowMinutesOfDay >= 0 && !isOngoing && period.startMin > nowMinutesOfDay
                val isSelfStudy = cell.kind == "self_study"

                out.add(
                    ScheduleTimelineItem(
                        uid = "school:$cellKey:$isoDate:${period.startMin}",
                        source = ScheduleSource.SCHOOL,
                        isoDate = isoDate,
                        startMin = period.startMin,
                        endMin = period.endMin,
                        title = cell.name,
                        tag = period.label.ifEmpty { "Tiết ${period.id}" },
                        subject = if (isSelfStudy) "self_study" else "school",
                        colorHex = if (isSelfStudy) "#78DCE8" else "#7aa2f7",
                        isOngoing = isOngoing,
                        isUpcoming = isUpcoming,
                        dayNote = matchingNote,
                        reminderEnabled = remEnabled,
                        leadMinutes = lead,
                        groupedPeriodIds = listOf(period.id),
                        rawId = cellKey,
                        slotKey = "${isoDate}_${period.id}"
                    )
                )
            }
        }

        if (filter.showFixedTkb) {
            for (fixed in snapshot.fixedTkb) {
                if (fixed.dayOfWeek != dow) continue
                val remEnabled = remCfg.enabled && remCfg.notifyFixedTkb && (fixed.reminder?.enabled != false)
                val lead = fixed.reminder?.leadMinutes ?: remCfg.defaultLeadMinutes
                val isOngoing = nowMinutesOfDay >= 0 && nowMinutesOfDay in fixed.startMin until fixed.endMin
                val isUpcoming = nowMinutesOfDay >= 0 && !isOngoing && fixed.startMin > nowMinutesOfDay

                out.add(
                    ScheduleTimelineItem(
                        uid = "fixed:${fixed.id}:$isoDate:${fixed.startMin}",
                        source = ScheduleSource.FIXED,
                        isoDate = isoDate,
                        startMin = fixed.startMin,
                        endMin = fixed.endMin,
                        title = fixed.title,
                        tag = "TKB",
                        subject = fixed.subject,
                        colorHex = subjectColor(fixed.subject),
                        isOngoing = isOngoing,
                        isUpcoming = isUpcoming,
                        reminderEnabled = remEnabled,
                        leadMinutes = lead,
                        rawId = fixed.id
                    )
                )
            }
        }

        if (filter.showTasks) {
            for (task in snapshot.tasks) {
                if (task.date != isoDate) continue
                val isDone = task.status == "done"
                val isCanceled = task.status == "canceled"
                val remEnabled = remCfg.enabled && remCfg.notifyTasks && !isDone && !isCanceled && (task.reminder?.enabled != false)
                val lead = task.reminder?.leadMinutes ?: remCfg.defaultLeadMinutes
                val isOngoing = nowMinutesOfDay >= 0 && !isDone && !isCanceled && nowMinutesOfDay in task.startMin until task.endMin
                val isUpcoming = nowMinutesOfDay >= 0 && !isDone && !isCanceled && !isOngoing && task.startMin > nowMinutesOfDay

                out.add(
                    ScheduleTimelineItem(
                        uid = "task:${task.id}:$isoDate:${task.startMin}",
                        source = ScheduleSource.TASK,
                        isoDate = isoDate,
                        startMin = task.startMin,
                        endMin = task.endMin,
                        title = task.title,
                        tag = if (isDone) "Xong" else "Việc",
                        subject = task.subject,
                        colorHex = if (isDone) "#6ee7b7" else subjectColor(task.subject),
                        isDone = isDone,
                        isOngoing = isOngoing,
                        isUpcoming = isUpcoming,
                        reminderEnabled = remEnabled,
                        leadMinutes = lead,
                        rawId = task.id,
                        notes = task.notes
                    )
                )
            }
        }

        out.sortWith(compareBy<ScheduleTimelineItem> { it.startMin }.thenBy { it.endMin }.thenBy { it.title })
        return out
    }

    fun compactConsecutiveSchoolPeriods(
        items: List<ScheduleTimelineItem>,
        schoolPeriods: List<SchoolPeriod>
    ): List<ScheduleTimelineItem> {
        if (items.isEmpty()) return emptyList()

        val periodIndexById = linkedMapOf<String, Int>()
        val periodSessionById = linkedMapOf<String, String>()
        schoolPeriods.forEachIndexed { index, p ->
            periodIndexById[p.id] = index
            periodSessionById[p.id] = p.session.trim().lowercase()
        }

        fun extractPeriodId(item: ScheduleTimelineItem): String {
            if (item.groupedPeriodIds.isNotEmpty()) return item.groupedPeriodIds.first()
            val slotPart = item.slotKey.substringAfter('_', "")
            if (slotPart.isNotEmpty()) return slotPart
            val rawPart = item.rawId.substringAfter('_', "")
            if (rawPart.isNotEmpty()) return rawPart
            return ""
        }

        val others = items.filter { it.source != ScheduleSource.SCHOOL }
        val schoolItems = items.filter { it.source == ScheduleSource.SCHOOL }
            .sortedWith(
                compareBy<ScheduleTimelineItem> {
                    val pid = extractPeriodId(it)
                    periodIndexById[pid] ?: Int.MAX_VALUE
                }.thenBy { it.startMin }
            )

        val compactedSchool = mutableListOf<ScheduleTimelineItem>()
        var i = 0
        while (i < schoolItems.size) {
            val first = schoolItems[i]
            val run = mutableListOf(first)
            var j = i + 1
            while (j < schoolItems.size) {
                val prev = run.last()
                val curr = schoolItems[j]

                val prevPid = extractPeriodId(prev)
                val currPid = extractPeriodId(curr)
                val prevIdx = periodIndexById[prevPid]
                val currIdx = periodIndexById[currPid]

                val areAdjacent = if (prevIdx != null && currIdx != null) {
                    currIdx == prevIdx + 1
                } else {
                    curr.startMin - prev.endMin <= 30 && curr.startMin >= prev.endMin
                }

                val sameResolvedSession = resolveSession(prev.startMin) == resolveSession(curr.startMin)
                val prevDeclaredSession = periodSessionById[prevPid].orEmpty()
                val currDeclaredSession = periodSessionById[currPid].orEmpty()
                val sameDeclaredSession = prevDeclaredSession.isEmpty() || currDeclaredSession.isEmpty() || prevDeclaredSession == currDeclaredSession

                val sameTitle = prev.title.trim().equals(curr.title.trim(), ignoreCase = true)
                val sameSubjectAndColor = prev.subject == curr.subject && prev.colorHex.equals(curr.colorHex, ignoreCase = true)

                if (areAdjacent && sameResolvedSession && sameDeclaredSession && sameTitle && sameSubjectAndColor) {
                    run.add(curr)
                    j++
                } else {
                    break
                }
            }

            if (run.size == 1) {
                val singlePid = extractPeriodId(first)
                val periodList = if (first.groupedPeriodIds.isNotEmpty()) first.groupedPeriodIds else if (singlePid.isNotEmpty()) listOf(singlePid) else emptyList()
                compactedSchool.add(first.copy(groupedPeriodIds = periodList))
            } else {
                val last = run.last()
                val periodIds = run.flatMap { item ->
                    if (item.groupedPeriodIds.isNotEmpty()) item.groupedPeriodIds
                    else listOfNotNull(extractPeriodId(item).takeIf { it.isNotEmpty() })
                }
                val combinedNotes = run.mapNotNull { it.dayNote.trim().takeIf { n -> n.isNotEmpty() } }
                    .distinct()
                    .joinToString(" · ")
                val baseTitle = first.title.trim()
                compactedSchool.add(
                    first.copy(
                        uid = "school_grp:${first.isoDate}:${periodIds.joinToString(",")}",
                        endMin = last.endMin,
                        title = "$baseTitle ×${run.size}",
                        tag = "${first.tag}–${last.tag}",
                        isOngoing = run.any { it.isOngoing },
                        isUpcoming = !run.any { it.isOngoing } && run.any { it.isUpcoming },
                        dayNote = combinedNotes,
                        reminderEnabled = run.any { it.reminderEnabled },
                        groupedPeriodIds = periodIds
                    )
                )
            }
            i = j
        }

        return (compactedSchool + others).sortedWith(
            compareBy<ScheduleTimelineItem> { it.startMin }.thenBy { it.endMin }.thenBy { it.title }
        )
    }

    fun buildWeekScheduleItems(
        snapshot: WidgetSnapshot,
        anchorIso: String,
        filter: ScheduleFilter = ScheduleFilter(),
        actualTodayIso: String = anchorIso,
        nowMinutesOfDay: Int = -1
    ): List<DayScheduleGroup> {
        val anchorDate = try {
            LocalDate.parse(anchorIso)
        } catch (_: Exception) {
            LocalDate.now()
        }
        val monday = anchorDate.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY))
        val out = mutableListOf<DayScheduleGroup>()
        for (offset in 0..6) {
            val d = monday.plusDays(offset.toLong())
            val iso = d.toString()
            val dow = offset + 1
            val isToday = iso == actualTodayIso
            val items = buildScheduleItemsForDate(
                snapshot = snapshot,
                isoDate = iso,
                filter = filter,
                nowMinutesOfDay = if (isToday) nowMinutesOfDay else -1
            )
            out.add(
                DayScheduleGroup(
                    isoDate = iso,
                    dowMon1 = dow,
                    dayShort = dayShortLabel(dow),
                    dateShort = "%02d/%02d".format(d.dayOfMonth, d.monthValue),
                    isToday = isToday,
                    items = items
                )
            )
        }
        return out
    }

    fun buildJournalReminderPlan(
        snapshot: WidgetSnapshot,
        candidateDates: List<String>
    ): List<JournalReminderTarget> {
        val j = snapshot.journal
        if (!j.reminderEnabled) return emptyList()
        val (hour, minute) = parseHHMM(j.reminderTime)
        val out = mutableListOf<JournalReminderTarget>()
        for (iso in candidateDates) {
            if (j.skipIfWritten && j.writtenDates.contains(iso)) continue
            out.add(JournalReminderTarget(isoDate = iso, hour = hour, minute = minute))
        }
        return out
    }

    fun parseHHMM(raw: String): Pair<Int, Int> {
        val parts = raw.trim().split(":")
        val hh = parts.getOrNull(0)?.toIntOrNull()?.coerceIn(0, 23) ?: 22
        val mm = parts.getOrNull(1)?.toIntOrNull()?.coerceIn(0, 59) ?: 0
        return hh to mm
    }
}
