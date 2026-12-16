package com.studyos2027.app.data

import org.json.JSONArray
import org.json.JSONObject

sealed class CalendarMutation {
    abstract val id: String
    abstract val createdAt: Long
    abstract val type: String

    abstract fun payloadJson(): JSONObject

    fun toJson(): JSONObject {
        return JSONObject()
            .put("id", id)
            .put("type", type)
            .put("createdAt", createdAt)
            .put("payload", payloadJson())
    }

    data class ToggleGoal(
        override val id: String,
        override val createdAt: Long,
        val isoDate: String,
        val goalId: String = "",
        val goalIndex: Int = -1,
        val done: Boolean
    ) : CalendarMutation() {
        override val type: String = TYPE_TOGGLE_GOAL

        override fun payloadJson(): JSONObject = JSONObject()
            .put("isoDate", isoDate)
            .put("goalId", goalId)
            .put("goalIndex", goalIndex)
            .put("done", done)
    }

    data class AddGoal(
        override val id: String,
        override val createdAt: Long,
        val isoDate: String,
        val goalId: String,
        val text: String
    ) : CalendarMutation() {
        override val type: String = TYPE_ADD_GOAL

        override fun payloadJson(): JSONObject = JSONObject()
            .put("isoDate", isoDate)
            .put("goalId", goalId)
            .put("text", text)
    }

    data class DeleteGoal(
        override val id: String,
        override val createdAt: Long,
        val isoDate: String,
        val goalId: String = "",
        val goalIndex: Int = -1
    ) : CalendarMutation() {
        override val type: String = TYPE_DELETE_GOAL

        override fun payloadJson(): JSONObject = JSONObject()
            .put("isoDate", isoDate)
            .put("goalId", goalId)
            .put("goalIndex", goalIndex)
    }

    data class UpsertTask(
        override val id: String,
        override val createdAt: Long,
        val taskId: String,
        val title: String,
        val date: String,
        val startMin: Int,
        val endMin: Int,
        val subject: String = "other",
        val status: String = "todo",
        val notes: String? = null,
        val reminder: ReminderConfig? = null,
        val clearReminder: Boolean = false
    ) : CalendarMutation() {
        override val type: String = TYPE_UPSERT_TASK

        override fun payloadJson(): JSONObject {
            val obj = JSONObject()
                .put("taskId", taskId)
                .put("title", title)
                .put("date", date)
                .put("startMin", startMin)
                .put("endMin", endMin)
                .put("subject", subject)
                .put("status", status)
                .put("clearReminder", clearReminder)
            if (notes != null) obj.put("notes", notes)
            if (reminder != null) obj.put("reminder", reminderToJson(reminder))
            return obj
        }
    }

    data class DeleteTask(
        override val id: String,
        override val createdAt: Long,
        val taskId: String
    ) : CalendarMutation() {
        override val type: String = TYPE_DELETE_TASK

        override fun payloadJson(): JSONObject = JSONObject().put("taskId", taskId)
    }

    data class ToggleTaskStatus(
        override val id: String,
        override val createdAt: Long,
        val taskId: String,
        val status: String
    ) : CalendarMutation() {
        override val type: String = TYPE_TOGGLE_TASK_STATUS

        override fun payloadJson(): JSONObject = JSONObject()
            .put("taskId", taskId)
            .put("status", status)
    }

    data class UpsertFixedTkb(
        override val id: String,
        override val createdAt: Long,
        val fixedId: String,
        val dayOfWeek: Int,
        val startMin: Int,
        val endMin: Int,
        val title: String,
        val subject: String = "other",
        val reminder: ReminderConfig? = null,
        val clearReminder: Boolean = false
    ) : CalendarMutation() {
        override val type: String = TYPE_UPSERT_FIXED_TKB

        override fun payloadJson(): JSONObject {
            val obj = JSONObject()
                .put("fixedId", fixedId)
                .put("dayOfWeek", dayOfWeek)
                .put("startMin", startMin)
                .put("endMin", endMin)
                .put("title", title)
                .put("subject", subject)
                .put("clearReminder", clearReminder)
            if (reminder != null) obj.put("reminder", reminderToJson(reminder))
            return obj
        }
    }

    data class DeleteFixedTkb(
        override val id: String,
        override val createdAt: Long,
        val fixedId: String
    ) : CalendarMutation() {
        override val type: String = TYPE_DELETE_FIXED_TKB

        override fun payloadJson(): JSONObject = JSONObject().put("fixedId", fixedId)
    }

    data class AddSchoolDayTask(
        override val id: String,
        override val createdAt: Long,
        val slotKey: String,
        val itemId: String,
        val tag: String = "BTVN",
        val text: String,
        val done: Boolean = false
    ) : CalendarMutation() {
        override val type: String = TYPE_ADD_SCHOOL_DAY_TASK

        override fun payloadJson(): JSONObject = JSONObject()
            .put("slotKey", slotKey)
            .put("itemId", itemId)
            .put("tag", tag)
            .put("text", text)
            .put("done", done)
    }

    data class ToggleSchoolDayTask(
        override val id: String,
        override val createdAt: Long,
        val slotKey: String,
        val itemId: String,
        val done: Boolean
    ) : CalendarMutation() {
        override val type: String = TYPE_TOGGLE_SCHOOL_DAY_TASK

        override fun payloadJson(): JSONObject = JSONObject()
            .put("slotKey", slotKey)
            .put("itemId", itemId)
            .put("done", done)
    }

    data class DeleteSchoolDayTask(
        override val id: String,
        override val createdAt: Long,
        val slotKey: String,
        val itemId: String
    ) : CalendarMutation() {
        override val type: String = TYPE_DELETE_SCHOOL_DAY_TASK

        override fun payloadJson(): JSONObject = JSONObject()
            .put("slotKey", slotKey)
            .put("itemId", itemId)
    }

    companion object {
        const val TYPE_TOGGLE_GOAL = "toggle_goal"
        const val TYPE_ADD_GOAL = "add_goal"
        const val TYPE_DELETE_GOAL = "delete_goal"
        const val TYPE_UPSERT_TASK = "upsert_task"
        const val TYPE_DELETE_TASK = "delete_task"
        const val TYPE_TOGGLE_TASK_STATUS = "toggle_task_status"
        const val TYPE_UPSERT_FIXED_TKB = "upsert_fixed_tkb"
        const val TYPE_DELETE_FIXED_TKB = "delete_fixed_tkb"
        const val TYPE_ADD_SCHOOL_DAY_TASK = "add_school_day_task"
        const val TYPE_TOGGLE_SCHOOL_DAY_TASK = "toggle_school_day_task"
        const val TYPE_DELETE_SCHOOL_DAY_TASK = "delete_school_day_task"

        private fun reminderToJson(rem: ReminderConfig): JSONObject {
            val obj = JSONObject().put("enabled", rem.enabled)
            if (rem.leadMinutes != null) obj.put("leadMinutes", rem.leadMinutes)
            return obj
        }

        private fun parseReminder(obj: JSONObject?): ReminderConfig? {
            if (obj == null) return null
            val lead = if (obj.has("leadMinutes") && !obj.isNull("leadMinutes")) {
                obj.optInt("leadMinutes").coerceIn(0, 720)
            } else {
                null
            }
            return ReminderConfig(enabled = obj.optBoolean("enabled", true), leadMinutes = lead)
        }

        fun fromJson(obj: JSONObject): CalendarMutation? {
            val id = obj.optString("id", "").trim()
            val type = obj.optString("type", "").trim()
            if (id.isEmpty() || type.isEmpty()) return null
            val createdAt = obj.optLong("createdAt", System.currentTimeMillis())
            val p = obj.optJSONObject("payload") ?: obj

            return when (type) {
                TYPE_TOGGLE_GOAL -> {
                    val isoDate = p.optString("isoDate", "").trim()
                    if (isoDate.isEmpty()) return null
                    ToggleGoal(
                        id = id,
                        createdAt = createdAt,
                        isoDate = isoDate,
                        goalId = p.optString("goalId", "").trim(),
                        goalIndex = p.optInt("goalIndex", -1),
                        done = p.optBoolean("done", false)
                    )
                }
                TYPE_ADD_GOAL -> {
                    val isoDate = p.optString("isoDate", "").trim()
                    val goalId = p.optString("goalId", "").trim()
                    val text = p.optString("text", "").trim()
                    if (isoDate.isEmpty() || text.isEmpty()) return null
                    AddGoal(
                        id = id,
                        createdAt = createdAt,
                        isoDate = isoDate,
                        goalId = goalId.ifEmpty { "goal_${createdAt}" },
                        text = text
                    )
                }
                TYPE_DELETE_GOAL -> {
                    val isoDate = p.optString("isoDate", "").trim()
                    if (isoDate.isEmpty()) return null
                    DeleteGoal(
                        id = id,
                        createdAt = createdAt,
                        isoDate = isoDate,
                        goalId = p.optString("goalId", "").trim(),
                        goalIndex = p.optInt("goalIndex", -1)
                    )
                }
                TYPE_UPSERT_TASK -> {
                    val taskId = p.optString("taskId", p.optString("id", "")).trim()
                    val date = p.optString("date", "").trim()
                    if (taskId.isEmpty() || date.isEmpty()) return null
                    UpsertTask(
                        id = id,
                        createdAt = createdAt,
                        taskId = taskId,
                        title = p.optString("title", "Việc cần làm").trim().ifEmpty { "Việc cần làm" },
                        date = date,
                        startMin = p.optInt("startMin", 480).coerceIn(0, 1440),
                        endMin = p.optInt("endMin", 540).coerceIn(0, 1440),
                        subject = p.optString("subject", "other").trim().ifEmpty { "other" },
                        status = p.optString("status", "todo").trim().ifEmpty { "todo" },
                        notes = if (p.has("notes") && !p.isNull("notes")) p.optString("notes", "") else null,
                        reminder = parseReminder(p.optJSONObject("reminder")),
                        clearReminder = p.optBoolean("clearReminder", false)
                    )
                }
                TYPE_DELETE_TASK -> {
                    val taskId = p.optString("taskId", "").trim()
                    if (taskId.isEmpty()) return null
                    DeleteTask(id = id, createdAt = createdAt, taskId = taskId)
                }
                TYPE_TOGGLE_TASK_STATUS -> {
                    val taskId = p.optString("taskId", "").trim()
                    val status = p.optString("status", "done").trim().ifEmpty { "done" }
                    if (taskId.isEmpty()) return null
                    ToggleTaskStatus(id = id, createdAt = createdAt, taskId = taskId, status = status)
                }
                TYPE_UPSERT_FIXED_TKB -> {
                    val fixedId = p.optString("fixedId", p.optString("id", "")).trim()
                    if (fixedId.isEmpty()) return null
                    UpsertFixedTkb(
                        id = id,
                        createdAt = createdAt,
                        fixedId = fixedId,
                        dayOfWeek = p.optInt("dayOfWeek", 1).coerceIn(0, 7),
                        startMin = p.optInt("startMin", 480).coerceIn(0, 1440),
                        endMin = p.optInt("endMin", 540).coerceIn(0, 1440),
                        title = p.optString("title", "Lịch cố định").trim().ifEmpty { "Lịch cố định" },
                        subject = p.optString("subject", "other").trim().ifEmpty { "other" },
                        reminder = parseReminder(p.optJSONObject("reminder")),
                        clearReminder = p.optBoolean("clearReminder", false)
                    )
                }
                TYPE_DELETE_FIXED_TKB -> {
                    val fixedId = p.optString("fixedId", "").trim()
                    if (fixedId.isEmpty()) return null
                    DeleteFixedTkb(id = id, createdAt = createdAt, fixedId = fixedId)
                }
                TYPE_ADD_SCHOOL_DAY_TASK -> {
                    val slotKey = p.optString("slotKey", "").trim()
                    val text = p.optString("text", p.optString("title", "")).trim()
                    if (slotKey.isEmpty() || text.isEmpty()) return null
                    AddSchoolDayTask(
                        id = id,
                        createdAt = createdAt,
                        slotKey = slotKey,
                        itemId = p.optString("itemId", "").trim().ifEmpty { "st_${createdAt}" },
                        tag = p.optString("tag", "BTVN").trim().ifEmpty { "BTVN" },
                        text = text,
                        done = p.optBoolean("done", false)
                    )
                }
                TYPE_TOGGLE_SCHOOL_DAY_TASK -> {
                    val slotKey = p.optString("slotKey", "").trim()
                    val itemId = p.optString("itemId", "").trim()
                    if (slotKey.isEmpty() || itemId.isEmpty()) return null
                    ToggleSchoolDayTask(
                        id = id,
                        createdAt = createdAt,
                        slotKey = slotKey,
                        itemId = itemId,
                        done = p.optBoolean("done", false)
                    )
                }
                TYPE_DELETE_SCHOOL_DAY_TASK -> {
                    val slotKey = p.optString("slotKey", "").trim()
                    val itemId = p.optString("itemId", "").trim()
                    if (slotKey.isEmpty() || itemId.isEmpty()) return null
                    DeleteSchoolDayTask(id = id, createdAt = createdAt, slotKey = slotKey, itemId = itemId)
                }
                else -> null
            }
        }
    }
}

object CalendarMutationApplier {

    private const val MIN_DAILY_GOALS = 3
    private const val MAX_DAILY_GOALS = 8

    fun applyAll(
        remoteCalendar: JSONObject,
        mutations: List<CalendarMutation>,
        clientId: String,
        updatedAt: Long = System.currentTimeMillis()
    ): JSONObject {
        val merged = JSONObject(remoteCalendar.toString())
        for (mutation in mutations.sortedBy { it.createdAt }) {
            applySingle(merged, mutation)
        }
        merged.put("updatedAt", updatedAt)
        merged.put("clientId", clientId)
        return merged
    }

    fun applySingle(calendarDoc: JSONObject, mutation: CalendarMutation) {
        when (mutation) {
            is CalendarMutation.ToggleGoal -> applyToggleGoal(calendarDoc, mutation)
            is CalendarMutation.AddGoal -> applyAddGoal(calendarDoc, mutation)
            is CalendarMutation.DeleteGoal -> applyDeleteGoal(calendarDoc, mutation)
            is CalendarMutation.UpsertTask -> applyUpsertTask(calendarDoc, mutation)
            is CalendarMutation.DeleteTask -> applyDeleteTask(calendarDoc, mutation)
            is CalendarMutation.ToggleTaskStatus -> applyToggleTaskStatus(calendarDoc, mutation)
            is CalendarMutation.UpsertFixedTkb -> applyUpsertFixedTkb(calendarDoc, mutation)
            is CalendarMutation.DeleteFixedTkb -> applyDeleteFixedTkb(calendarDoc, mutation)
            is CalendarMutation.AddSchoolDayTask -> applyAddSchoolDayTask(calendarDoc, mutation)
            is CalendarMutation.ToggleSchoolDayTask -> applyToggleSchoolDayTask(calendarDoc, mutation)
            is CalendarMutation.DeleteSchoolDayTask -> applyDeleteSchoolDayTask(calendarDoc, mutation)
        }
    }

    private fun ensureGoalsList(calendarDoc: JSONObject, isoDate: String): JSONArray {
        val goalsObj = calendarDoc.optJSONObject("goals") ?: JSONObject().also {
            calendarDoc.put("goals", it)
        }
        val existing = goalsObj.optJSONArray(isoDate)
        if (existing != null) {
            while (existing.length() < MIN_DAILY_GOALS) {
                val idx = existing.length()
                existing.put(
                    JSONObject()
                        .put("id", "goal_${isoDate}_$idx")
                        .put("text", "")
                        .put("done", false)
                        .put("link", JSONObject.NULL)
                )
            }
            return existing
        }
        val created = JSONArray()
        for (i in 0 until MIN_DAILY_GOALS) {
            created.put(
                JSONObject()
                    .put("id", "goal_${isoDate}_$i")
                    .put("text", "")
                    .put("done", false)
                    .put("link", JSONObject.NULL)
            )
        }
        goalsObj.put(isoDate, created)
        return created
    }

    private fun applyToggleGoal(calendarDoc: JSONObject, m: CalendarMutation.ToggleGoal) {
        val list = ensureGoalsList(calendarDoc, m.isoDate)
        var target: JSONObject? = null
        if (m.goalId.isNotBlank()) {
            for (i in 0 until list.length()) {
                val obj = list.optJSONObject(i) ?: continue
                if (obj.optString("id", "") == m.goalId) {
                    target = obj
                    break
                }
            }
        }
        if (target == null && m.goalIndex in 0 until list.length()) {
            target = list.optJSONObject(m.goalIndex)
        }
        target?.put("done", m.done)
    }

    private fun applyAddGoal(calendarDoc: JSONObject, m: CalendarMutation.AddGoal) {
        val list = ensureGoalsList(calendarDoc, m.isoDate)
        // Update if goalId already exists
        for (i in 0 until list.length()) {
            val obj = list.optJSONObject(i) ?: continue
            if (obj.optString("id", "") == m.goalId) {
                obj.put("text", m.text)
                return
            }
        }
        // Fill first blank slot if available
        for (i in 0 until list.length()) {
            val obj = list.optJSONObject(i) ?: continue
            if (obj.optString("text", "").isBlank()) {
                obj.put("id", m.goalId)
                obj.put("text", m.text)
                obj.put("done", false)
                if (!obj.has("link")) obj.put("link", JSONObject.NULL)
                return
            }
        }
        if (list.length() < MAX_DAILY_GOALS) {
            list.put(
                JSONObject()
                    .put("id", m.goalId)
                    .put("text", m.text)
                    .put("done", false)
                    .put("link", JSONObject.NULL)
            )
        }
    }

    private fun applyDeleteGoal(calendarDoc: JSONObject, m: CalendarMutation.DeleteGoal) {
        val goalsObj = calendarDoc.optJSONObject("goals") ?: return
        val list = goalsObj.optJSONArray(m.isoDate) ?: return
        var targetIdx = -1
        if (m.goalId.isNotBlank()) {
            for (i in 0 until list.length()) {
                val obj = list.optJSONObject(i) ?: continue
                if (obj.optString("id", "") == m.goalId) {
                    targetIdx = i
                    break
                }
            }
        }
        if (targetIdx == -1 && m.goalIndex in 0 until list.length()) {
            targetIdx = m.goalIndex
        }
        if (targetIdx == -1) return

        if (list.length() > MIN_DAILY_GOALS) {
            val next = JSONArray()
            for (i in 0 until list.length()) {
                if (i != targetIdx) next.put(list.opt(i))
            }
            goalsObj.put(m.isoDate, next)
        } else {
            val obj = list.optJSONObject(targetIdx) ?: return
            obj.put("text", "")
            obj.put("done", false)
            obj.put("link", JSONObject.NULL)
        }
    }

    private fun applyUpsertTask(calendarDoc: JSONObject, m: CalendarMutation.UpsertTask) {
        val tasksArr = calendarDoc.optJSONArray("tasks") ?: JSONArray().also {
            calendarDoc.put("tasks", it)
        }
        var existing: JSONObject? = null
        for (i in 0 until tasksArr.length()) {
            val item = tasksArr.optJSONObject(i) ?: continue
            if (item.optString("id", "") == m.taskId) {
                existing = item
                break
            }
        }

        if (existing != null) {
            // Read-Merge-Write: chỉ ghi các trường cơ bản, bảo toàn 100% attachments, lessonLinks, masteryExamRef, focusedSeconds...
            existing.put("title", m.title)
            existing.put("date", m.date)
            existing.put("startMin", m.startMin)
            existing.put("endMin", m.endMin.coerceAtLeast(m.startMin + 5).coerceAtMost(1440))
            existing.put("subject", m.subject)
            existing.put("status", m.status)
            if (m.notes != null) {
                existing.put("notes", m.notes)
            }
            if (m.clearReminder) {
                existing.remove("reminder")
            } else if (m.reminder != null) {
                existing.put("reminder", reminderToJson(m.reminder))
            }
        } else {
            val created = JSONObject()
                .put("id", m.taskId)
                .put("title", m.title)
                .put("date", m.date)
                .put("startMin", m.startMin)
                .put("endMin", m.endMin.coerceAtLeast(m.startMin + 5).coerceAtMost(1440))
                .put("subject", m.subject)
                .put("status", m.status)
                .put("notes", m.notes ?: "")
                .put("lessonLinks", JSONArray())
                .put("attachments", JSONArray())
            if (m.reminder != null && !m.clearReminder) {
                created.put("reminder", reminderToJson(m.reminder))
            }
            tasksArr.put(created)
        }
    }

    private fun applyDeleteTask(calendarDoc: JSONObject, m: CalendarMutation.DeleteTask) {
        val tasksArr = calendarDoc.optJSONArray("tasks") ?: return
        val next = JSONArray()
        for (i in 0 until tasksArr.length()) {
            val item = tasksArr.optJSONObject(i) ?: continue
            if (item.optString("id", "") != m.taskId) {
                next.put(item)
            }
        }
        calendarDoc.put("tasks", next)
    }

    private fun applyToggleTaskStatus(calendarDoc: JSONObject, m: CalendarMutation.ToggleTaskStatus) {
        val tasksArr = calendarDoc.optJSONArray("tasks") ?: return
        for (i in 0 until tasksArr.length()) {
            val item = tasksArr.optJSONObject(i) ?: continue
            if (item.optString("id", "") == m.taskId) {
                item.put("status", m.status)
                break
            }
        }
    }

    private fun applyUpsertFixedTkb(calendarDoc: JSONObject, m: CalendarMutation.UpsertFixedTkb) {
        val fixedArr = calendarDoc.optJSONArray("fixedTkb") ?: JSONArray().also {
            calendarDoc.put("fixedTkb", it)
        }
        var existing: JSONObject? = null
        for (i in 0 until fixedArr.length()) {
            val item = fixedArr.optJSONObject(i) ?: continue
            if (item.optString("id", "") == m.fixedId) {
                existing = item
                break
            }
        }
        val target = existing ?: JSONObject().put("id", m.fixedId).also { fixedArr.put(it) }
        target.put("dayOfWeek", m.dayOfWeek)
        target.put("startMin", m.startMin)
        target.put("endMin", m.endMin.coerceAtLeast(m.startMin + 5).coerceAtMost(1440))
        target.put("title", m.title)
        target.put("subject", m.subject)
        if (m.clearReminder) {
            target.remove("reminder")
        } else if (m.reminder != null) {
            target.put("reminder", reminderToJson(m.reminder))
        }
    }

    private fun applyDeleteFixedTkb(calendarDoc: JSONObject, m: CalendarMutation.DeleteFixedTkb) {
        val fixedArr = calendarDoc.optJSONArray("fixedTkb") ?: return
        val next = JSONArray()
        for (i in 0 until fixedArr.length()) {
            val item = fixedArr.optJSONObject(i) ?: continue
            if (item.optString("id", "") != m.fixedId) {
                next.put(item)
            }
        }
        calendarDoc.put("fixedTkb", next)
    }

    private fun applyAddSchoolDayTask(calendarDoc: JSONObject, m: CalendarMutation.AddSchoolDayTask) {
        val sdtObj = calendarDoc.optJSONObject("schoolDayTasks") ?: JSONObject().also {
            calendarDoc.put("schoolDayTasks", it)
        }
        val list = sdtObj.optJSONArray(m.slotKey) ?: JSONArray().also {
            sdtObj.put(m.slotKey, it)
        }
        for (i in 0 until list.length()) {
            val item = list.optJSONObject(i) ?: continue
            if (item.optString("id", "") == m.itemId) {
                item.put("tag", m.tag)
                item.put("text", m.text)
                item.put("done", m.done)
                return
            }
        }
        list.put(
            JSONObject()
                .put("id", m.itemId)
                .put("tag", m.tag)
                .put("text", m.text)
                .put("done", m.done)
        )
    }

    private fun applyToggleSchoolDayTask(calendarDoc: JSONObject, m: CalendarMutation.ToggleSchoolDayTask) {
        val sdtObj = calendarDoc.optJSONObject("schoolDayTasks") ?: return
        val list = sdtObj.optJSONArray(m.slotKey) ?: return
        for (i in 0 until list.length()) {
            val item = list.optJSONObject(i) ?: continue
            if (item.optString("id", "") == m.itemId) {
                item.put("done", m.done)
                break
            }
        }
    }

    private fun applyDeleteSchoolDayTask(calendarDoc: JSONObject, m: CalendarMutation.DeleteSchoolDayTask) {
        val sdtObj = calendarDoc.optJSONObject("schoolDayTasks") ?: return
        val list = sdtObj.optJSONArray(m.slotKey) ?: return
        val next = JSONArray()
        for (i in 0 until list.length()) {
            val item = list.optJSONObject(i) ?: continue
            if (item.optString("id", "") != m.itemId) {
                next.put(item)
            }
        }
        if (next.length() == 0) {
            sdtObj.remove(m.slotKey)
        } else {
            sdtObj.put(m.slotKey, next)
        }
    }

    private fun reminderToJson(rem: ReminderConfig): JSONObject {
        val obj = JSONObject().put("enabled", rem.enabled)
        if (rem.leadMinutes != null) obj.put("leadMinutes", rem.leadMinutes)
        return obj
    }
}
