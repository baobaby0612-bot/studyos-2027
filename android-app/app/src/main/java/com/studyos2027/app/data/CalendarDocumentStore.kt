package com.studyos2027.app.data

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate

object CalendarSnapshotBuilder {

    val DEFAULT_SCHOOL_PERIODS: List<SchoolPeriod> = listOf(
        SchoolPeriod(id = "cc", label = "Chào cờ", startMin = 6 * 60 + 45, endMin = 7 * 60 + 5, session = "Sáng"),
        SchoolPeriod(id = "s1", label = "Sáng Tiết 1", startMin = 7 * 60 + 5, endMin = 7 * 60 + 50, session = "Sáng"),
        SchoolPeriod(id = "s2", label = "Sáng Tiết 2", startMin = 8 * 60 + 10, endMin = 8 * 60 + 55, session = "Sáng"),
        SchoolPeriod(id = "s3", label = "Sáng Tiết 3", startMin = 9 * 60, endMin = 9 * 60 + 45, session = "Sáng"),
        SchoolPeriod(id = "s4", label = "Sáng Tiết 4", startMin = 9 * 60 + 55, endMin = 10 * 60 + 40, session = "Sáng"),
        SchoolPeriod(id = "s5", label = "Sáng Tiết 5", startMin = 10 * 60 + 45, endMin = 11 * 60 + 30, session = "Sáng"),
        SchoolPeriod(id = "c1", label = "Chiều Tiết 1", startMin = 13 * 60 + 35, endMin = 14 * 60 + 20, session = "Chiều"),
        SchoolPeriod(id = "c2", label = "Chiều Tiết 2", startMin = 14 * 60 + 25, endMin = 15 * 60 + 10, session = "Chiều"),
        SchoolPeriod(id = "c3", label = "Chiều Tiết 3", startMin = 15 * 60 + 25, endMin = 16 * 60 + 10, session = "Chiều"),
        SchoolPeriod(id = "c4", label = "Chiều Tiết 4", startMin = 16 * 60 + 15, endMin = 17 * 60, session = "Chiều")
    )

    private val SUBJECT_COLORS = mapOf(
        "hsg" to "#f28b82",
        "toan" to "#8ab4f8",
        "ly" to "#fdd663",
        "hoa" to "#81c995",
        "other" to "#a5b4fc"
    )

    private val SLOT_KEY_REGEX = Regex("^(\\d{4}-\\d{2}-\\d{2})_([a-zA-Z0-9]+)$")
    private val ISO_DATE_REGEX = Regex("^\\d{4}-\\d{2}-\\d{2}$")

    fun buildSnapshotFromCalendar(
        calendarJson: JSONObject,
        baseSnapshotJson: JSONObject? = null,
        todayIso: String = LocalDate.now().toString()
    ): JSONObject {
        val today = parseDateOrDefault(todayIso, LocalDate.now())
        val minIso = today.minusDays(14).toString()
        val maxIso = today.plusDays(35).toString()

        val settingsObj = calendarJson.optJSONObject("settings")
        val baseCountdowns = baseSnapshotJson?.optJSONObject("countdowns")
        val hsgDate = settingsObj?.optString("hsgDate", "")?.trim().orEmpty()
            .ifEmpty { baseCountdowns?.optString("hsgDate", "2027-01-26")?.trim().orEmpty() }
            .ifEmpty { "2027-01-26" }
        val thptDate = settingsObj?.optString("thptDate", "")?.trim().orEmpty()
            .ifEmpty { baseCountdowns?.optString("thptDate", "2027-06-11")?.trim().orEmpty() }
            .ifEmpty { "2027-06-11" }

        val countdowns = JSONObject()
            .put("hsgDate", hsgDate)
            .put("thptDate", thptDate)

        val wsSettings = settingsObj?.optJSONObject("widgetStudio")
            ?: baseSnapshotJson?.optJSONObject("widgetStudio")
            ?: JSONObject()
        val widgetStudio = JSONObject()
            .put("showSchoolTkb", wsSettings.optBoolean("showSchoolTkb", true))
            .put("showFixedTkb", wsSettings.optBoolean("showFixedTkb", true))
            .put("showTasks", wsSettings.optBoolean("showTasks", true))
            .put(
                "dashboardModules",
                wsSettings.optJSONArray("dashboardModules")
                    ?: JSONArray(listOf("countdown", "goals", "schedule", "journal"))
            )

        // Goals across [-14, +35] window (fallback to baseSnapshotJson for dates not in calendar)
        val goalsByDate = JSONObject()
        val rawGoals = calendarJson.optJSONObject("goals")
        if (rawGoals != null) {
            val gKeys = rawGoals.keys()
            while (gKeys.hasNext()) {
                val iso = gKeys.next()
                if (!ISO_DATE_REGEX.matches(iso) || iso < minIso || iso > maxIso) continue
                val arr = rawGoals.optJSONArray(iso) ?: continue
                val compactArr = JSONArray()
                val limit = minOf(arr.length(), 8)
                for (i in 0 until limit) {
                    val item = arr.optJSONObject(i) ?: continue
                    val link = item.optJSONObject("link")
                    val subjectId = link?.optString("subjectId", "")?.trim().orEmpty()
                    val subjectColor = link?.optString("subjectColor", "")?.trim().orEmpty()
                        .ifEmpty { SUBJECT_COLORS[subjectId].orEmpty() }
                    val linkLabel = link?.optString("titleSnapshot", "")?.trim().orEmpty().take(80)
                    compactArr.put(
                        JSONObject()
                            .put("id", item.optString("id", "goal_${iso}_$i").ifBlank { "goal_${iso}_$i" })
                            .put("text", item.optString("text", "").trim().take(160))
                            .put("done", item.optBoolean("done", false))
                            .put("subjectColor", subjectColor)
                            .put("linkLabel", linkLabel)
                    )
                }
                goalsByDate.put(iso, compactArr)
            }
        } else if (baseSnapshotJson?.optJSONObject("goalsByDate") != null) {
            val baseGoals = baseSnapshotJson.getJSONObject("goalsByDate")
            val keys = baseGoals.keys()
            while (keys.hasNext()) {
                val iso = keys.next()
                goalsByDate.put(iso, baseGoals.get(iso))
            }
        }

        // Fixed TKB
        val fixedOut = JSONArray()
        val rawFixed = calendarJson.optJSONArray("fixedTkb") ?: baseSnapshotJson?.optJSONArray("fixedTkb")
        if (rawFixed != null) {
            for (i in 0 until rawFixed.length()) {
                val f = rawFixed.optJSONObject(i) ?: continue
                val entry = JSONObject()
                    .put("id", f.optString("id", "tkb_$i").ifBlank { "tkb_$i" })
                    .put("dayOfWeek", f.optInt("dayOfWeek", 1))
                    .put("startMin", f.optInt("startMin", 480))
                    .put("endMin", f.optInt("endMin", 540))
                    .put("title", f.optString("title", "Lịch cố định").trim().ifEmpty { "Lịch cố định" }.take(100))
                    .put("subject", f.optString("subject", "other").trim().ifEmpty { "other" })
                f.optJSONObject("reminder")?.let { entry.put("reminder", compactReminder(it)) }
                fixedOut.put(entry)
            }
        }

        // School periods (use baseSnapshotJson if non-empty, else default 12A2 periods matching app.js)
        val periodsOut = JSONArray()
        val basePeriods = baseSnapshotJson?.optJSONArray("schoolPeriods")
        if (basePeriods != null && basePeriods.length() > 0) {
            for (i in 0 until basePeriods.length()) {
                periodsOut.put(basePeriods.get(i))
            }
        } else {
            for (p in DEFAULT_SCHOOL_PERIODS) {
                periodsOut.put(
                    JSONObject()
                        .put("id", p.id)
                        .put("label", p.label)
                        .put("startMin", p.startMin)
                        .put("endMin", p.endMin)
                        .put("session", p.session)
                )
            }
        }

        // School schedule
        val schoolScheduleOut = JSONObject()
        val rawSchool = calendarJson.optJSONObject("schoolSchedule") ?: baseSnapshotJson?.optJSONObject("schoolSchedule")
        if (rawSchool != null) {
            val sKeys = rawSchool.keys()
            while (sKeys.hasNext()) {
                val k = sKeys.next()
                val cell = rawSchool.optJSONObject(k) ?: continue
                val name = cell.optString("name", "").trim()
                if (name.isEmpty()) continue
                val entry = JSONObject()
                    .put("name", name.take(60))
                    .put("kind", cell.optString("kind", "main").trim().ifEmpty { "main" })
                cell.optJSONObject("reminder")?.let { entry.put("reminder", compactReminder(it)) }
                schoolScheduleOut.put(k, entry)
            }
        }

        // School day tasks (both "YYYY-MM-DD_periodId" and legacy "YYYY-MM-DD" in [-14, +35])
        val sdtOut = JSONObject()
        val rawSdt = calendarJson.optJSONObject("schoolDayTasks") ?: baseSnapshotJson?.optJSONObject("schoolDayTasks")
        if (rawSdt != null) {
            val kIter = rawSdt.keys()
            while (kIter.hasNext()) {
                val key = kIter.next()
                val rawVal = rawSdt.opt(key) ?: continue
                val slotMatch = SLOT_KEY_REGEX.matchEntire(key)
                if (slotMatch != null) {
                    val iso = slotMatch.groupValues[1]
                    val periodId = slotMatch.groupValues[2]
                    if (iso < minIso || iso > maxIso) continue
                    val arr = rawVal as? JSONArray ?: continue
                    val cleaned = JSONArray()
                    val limit = minOf(arr.length(), 16)
                    for (i in 0 until limit) {
                        val obj = arr.optJSONObject(i) ?: continue
                        val text = obj.optString("text", obj.optString("title", "")).trim().take(120)
                        if (text.isEmpty()) continue
                        cleaned.put(
                            JSONObject()
                                .put("id", obj.optString("id", "").trim())
                                .put("tag", obj.optString("tag", "").trim())
                                .put("text", text)
                                .put("done", obj.optBoolean("done", false))
                                .put("period", periodId)
                        )
                    }
                    if (cleaned.length() > 0) sdtOut.put(key, cleaned)
                } else if (ISO_DATE_REGEX.matches(key)) {
                    if (key < minIso || key > maxIso) continue
                    sdtOut.put(key, rawVal)
                }
            }
        }

        // Tasks in [-14, +35] window (strip heavy attachments/lessonLinks)
        val tasksOut = JSONArray()
        val rawTasks = calendarJson.optJSONArray("tasks") ?: baseSnapshotJson?.optJSONArray("tasks")
        if (rawTasks != null) {
            val tempList = mutableListOf<JSONObject>()
            for (i in 0 until rawTasks.length()) {
                val t = rawTasks.optJSONObject(i) ?: continue
                val date = t.optString("date", "").trim()
                if (!ISO_DATE_REGEX.matches(date) || date < minIso || date > maxIso) continue
                val compact = JSONObject()
                    .put("id", t.optString("id", "task_$i").ifBlank { "task_$i" })
                    .put("title", t.optString("title", "Việc cần làm").trim().ifEmpty { "Việc cần làm" }.take(140))
                    .put("date", date)
                    .put("startMin", t.optInt("startMin", 480))
                    .put("endMin", t.optInt("endMin", 540))
                    .put("subject", t.optString("subject", "other").trim().ifEmpty { "other" })
                    .put("status", t.optString("status", "todo").trim().ifEmpty { "todo" })
                val notes = t.optString("notes", "").trim().take(200)
                if (notes.isNotEmpty()) compact.put("notes", notes)
                t.optJSONObject("reminder")?.let { compact.put("reminder", compactReminder(it)) }
                tempList.add(compact)
            }
            tempList.sortWith(compareBy<JSONObject>({ it.optString("date") }, { it.optInt("startMin") }))
            tempList.forEach { tasksOut.put(it) }
        }

        // Journal (from baseSnapshotJson since journal lives in its own Firestore doc)
        val journalOut = baseSnapshotJson?.optJSONObject("journal") ?: JSONObject()
            .put("reminderEnabled", true)
            .put("reminderTime", "22:00")
            .put("skipIfWritten", true)
            .put("streak", 0)
            .put("writtenDates", JSONArray())

        // Reminders
        val remSrc = settingsObj?.optJSONObject("reminders")
            ?: baseSnapshotJson?.optJSONObject("reminders")
            ?: JSONObject()
        val remindersOut = JSONObject()
            .put("enabled", remSrc.optBoolean("enabled", true))
            .put("defaultLeadMinutes", remSrc.optInt("defaultLeadMinutes", 15).coerceIn(0, 720))
            .put("schoolDefaultEnabled", remSrc.optBoolean("schoolDefaultEnabled", false))
            .put("notifyTasks", remSrc.optBoolean("notifyTasks", true))
            .put("notifyFixedTkb", remSrc.optBoolean("notifyFixedTkb", true))

        return JSONObject()
            .put("schemaVersion", 1)
            .put("generatedAt", System.currentTimeMillis())
            .put("todayISO", todayIso)
            .put("timezoneOffsetMin", baseSnapshotJson?.optInt("timezoneOffsetMin", 420) ?: 420)
            .put("countdowns", countdowns)
            .put("widgetStudio", widgetStudio)
            .put("goalsByDate", goalsByDate)
            .put("fixedTkb", fixedOut)
            .put("schoolPeriods", periodsOut)
            .put("schoolSchedule", schoolScheduleOut)
            .put("schoolDayTasks", sdtOut)
            .put("tasks", tasksOut)
            .put("journal", journalOut)
            .put("reminders", remindersOut)
    }

    private fun compactReminder(rem: JSONObject): JSONObject {
        val out = JSONObject().put("enabled", rem.optBoolean("enabled", true))
        if (rem.has("leadMinutes") && !rem.isNull("leadMinutes")) {
            out.put("leadMinutes", rem.optInt("leadMinutes").coerceIn(0, 720))
        } else if (rem.has("minutesBefore") && !rem.isNull("minutesBefore")) {
            out.put("leadMinutes", rem.optInt("minutesBefore").coerceIn(0, 720))
        }
        return out
    }

    private fun parseDateOrDefault(raw: String, fallback: LocalDate): LocalDate {
        return try {
            LocalDate.parse(raw)
        } catch (_: Exception) {
            fallback
        }
    }
}

class CalendarDocumentStore(context: Context) {

    private val prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    @Synchronized
    fun loadCalendarJson(): JSONObject? {
        val raw = prefs.getString(KEY_CALENDAR_JSON, null) ?: return null
        return try {
            JSONObject(raw)
        } catch (_: Exception) {
            null
        }
    }

    @Synchronized
    fun saveCalendarJson(json: JSONObject, updatedAt: Long = System.currentTimeMillis()) {
        prefs.edit()
            .putString(KEY_CALENDAR_JSON, json.toString())
            .putLong(KEY_CALENDAR_UPDATED_AT, updatedAt)
            .apply()
    }

    fun getCalendarUpdatedAt(): Long = prefs.getLong(KEY_CALENDAR_UPDATED_AT, 0L)

    @Synchronized
    fun getPendingMutations(): List<CalendarMutation> {
        val raw = prefs.getString(KEY_PENDING_MUTATIONS, null) ?: return emptyList()
        return try {
            val arr = JSONArray(raw)
            val list = mutableListOf<CalendarMutation>()
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                CalendarMutation.fromJson(obj)?.let { list.add(it) }
            }
            list
        } catch (_: Exception) {
            emptyList()
        }
    }

    @Synchronized
    fun enqueueMutation(mutation: CalendarMutation) {
        val list = getPendingMutations().toMutableList()
        list.removeAll { it.id == mutation.id }
        list.add(mutation)
        savePendingMutations(list.takeLast(MAX_QUEUE_SIZE))
    }

    @Synchronized
    fun clearPendingMutations(syncedIds: Set<String>? = null) {
        if (syncedIds == null) {
            prefs.edit().remove(KEY_PENDING_MUTATIONS).apply()
            return
        }
        val remaining = getPendingMutations().filterNot { it.id in syncedIds }
        savePendingMutations(remaining)
    }

    @Synchronized
    fun applyMutationLocally(mutation: CalendarMutation, clientId: String): JSONObject {
        val base = loadCalendarJson() ?: JSONObject()
            .put("settings", JSONObject())
            .put("fixedTkb", JSONArray())
            .put("schoolSchedule", JSONObject())
            .put("schoolDayTasks", JSONObject())
            .put("tasks", JSONArray())
            .put("goals", JSONObject())
        CalendarMutationApplier.applySingle(base, mutation)
        val now = System.currentTimeMillis()
        base.put("updatedAt", now)
        base.put("clientId", clientId)
        saveCalendarJson(base, now)
        return base
    }

    fun buildSnapshotFromCalendar(
        calendarJson: JSONObject,
        baseSnapshotJson: JSONObject? = null,
        todayIso: String = LocalDate.now().toString()
    ): JSONObject {
        return CalendarSnapshotBuilder.buildSnapshotFromCalendar(calendarJson, baseSnapshotJson, todayIso)
    }

    private fun savePendingMutations(list: List<CalendarMutation>) {
        val arr = JSONArray()
        list.forEach { arr.put(it.toJson()) }
        prefs.edit().putString(KEY_PENDING_MUTATIONS, arr.toString()).apply()
    }

    companion object {
        private const val PREFS_NAME = "studyos_calendar_doc_v1"
        private const val KEY_CALENDAR_JSON = "calendar_json"
        private const val KEY_CALENDAR_UPDATED_AT = "calendar_updated_at"
        private const val KEY_PENDING_MUTATIONS = "pending_calendar_mutations"
        private const val MAX_QUEUE_SIZE = 100
    }
}
