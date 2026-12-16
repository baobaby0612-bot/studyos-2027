package com.studyos2027.app.data

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import java.util.UUID

sealed class SyncOutcome {
    data class Success(val snapshot: WidgetSnapshot, val pushedActions: Int) : SyncOutcome()
    data class NotFound(val message: String) : SyncOutcome()
    data class Error(val message: String) : SyncOutcome()
}

object SnapshotActionOverlay {

    fun applyActionsToSnapshotJson(
        snapshotJson: JSONObject,
        actions: List<PendingWidgetAction>,
        onlyIfNewerThanGeneratedAt: Boolean = true
    ): JSONObject {
        if (actions.isEmpty()) return snapshotJson
        val generatedAt = snapshotJson.optLong("generatedAt", 0L)
        val goalsByDate = snapshotJson.optJSONObject("goalsByDate") ?: JSONObject().also {
            snapshotJson.put("goalsByDate", it)
        }

        for (action in actions.sortedBy { it.createdAt }) {
            if (action.type != "toggle_goal") continue
            if (onlyIfNewerThanGeneratedAt && generatedAt > action.createdAt + 2000L) continue

            val list = goalsByDate.optJSONArray(action.isoDate) ?: continue
            var matchedObj: JSONObject? = null
            if (action.goalId.isNotBlank()) {
                for (i in 0 until list.length()) {
                    val item = list.optJSONObject(i) ?: continue
                    if (item.optString("id", "") == action.goalId) {
                        matchedObj = item
                        break
                    }
                }
            }
            if (matchedObj == null && action.goalIndex in 0 until list.length()) {
                matchedObj = list.optJSONObject(action.goalIndex)
            }
            matchedObj?.put("done", action.done)
        }
        return snapshotJson
    }
}

class SnapshotRepository(context: Context) : CalendarStateStorage {

    private val appContext = context.applicationContext
    private val prefs = appContext.getSharedPreferences(CACHE_PREFS, Context.MODE_PRIVATE)
    private val widgetPrefs = appContext.getSharedPreferences(WIDGET_CONFIG_PREFS, Context.MODE_PRIVATE)
    private val tokenStore = SecureTokenStore(appContext)
    private val restClient = FirebaseRestClient(tokenStore)
    private val calendarStore = CalendarDocumentStore(appContext)
    private val syncEngine = CalendarSyncEngine(RestCalendarRemoteGateway(restClient), this)

    fun isPaired(): Boolean = tokenStore.getCredentials() != null

    fun getPairedEmail(): String = tokenStore.getCredentials()?.email.orEmpty()

    fun getCalendarDocumentStore(): CalendarDocumentStore = calendarStore

    override fun getClientId(): String {
        val existing = prefs.getString(KEY_CLIENT_ID, "")?.trim().orEmpty()
        if (existing.isNotEmpty()) return existing
        val created = "and_" + UUID.randomUUID().toString().replace("-", "").take(10)
        prefs.edit().putString(KEY_CLIENT_ID, created).apply()
        return created
    }

    fun getLastSyncAt(): Long = prefs.getLong(KEY_LAST_SYNC_AT, 0L)

    fun getLastSyncError(): String = prefs.getString(KEY_LAST_SYNC_ERROR, "").orEmpty()

    override fun loadCachedCalendarJson(): JSONObject? = calendarStore.loadCalendarJson()

    override fun saveCachedCalendarJson(json: JSONObject, updatedAt: Long) {
        calendarStore.saveCalendarJson(json, updatedAt)
    }

    override fun getPendingMutations(): List<CalendarMutation> = calendarStore.getPendingMutations()

    override fun clearPendingMutations(syncedIds: Set<String>?) {
        calendarStore.clearPendingMutations(syncedIds)
    }

    override fun loadCachedSnapshotJson(): JSONObject? {
        val raw = prefs.getString(KEY_SNAPSHOT_JSON, null) ?: return null
        return try {
            JSONObject(raw)
        } catch (_: Exception) {
            null
        }
    }

    override fun saveSyncSuccess(snapshotJson: JSONObject, syncAt: Long) {
        prefs.edit()
            .putString(KEY_SNAPSHOT_JSON, snapshotJson.toString())
            .putLong(KEY_LAST_SYNC_AT, syncAt)
            .putString(KEY_LAST_SYNC_ERROR, "")
            .apply()
        AppSyncBus.notifyUpdated(syncAt)
    }

    override fun saveSyncError(message: String) {
        prefs.edit().putString(KEY_LAST_SYNC_ERROR, message).apply()
        AppSyncBus.notifyUpdated()
    }

    fun loadCachedSnapshot(): WidgetSnapshot {
        val today = LocalDate.now().toString()
        val json = loadCachedSnapshotJson() ?: return WidgetSnapshot(todayISO = today)
        return SnapshotParser.parse(json, today)
    }

    fun getPendingMutationCount(): Int = calendarStore.getPendingMutations().size + getLegacyPendingActions().size

    fun getPendingActions(): List<PendingWidgetAction> {
        val legacy = getLegacyPendingActions()
        val fromCal = calendarStore.getPendingMutations().map { m ->
            when (m) {
                is CalendarMutation.ToggleGoal -> PendingWidgetAction(
                    id = m.id,
                    type = m.type,
                    isoDate = m.isoDate,
                    goalId = m.goalId,
                    goalIndex = m.goalIndex,
                    done = m.done,
                    createdAt = m.createdAt
                )
                else -> PendingWidgetAction(
                    id = m.id,
                    type = m.type,
                    isoDate = LocalDate.now().toString(),
                    goalId = "",
                    goalIndex = -1,
                    done = false,
                    createdAt = m.createdAt
                )
            }
        }
        return (legacy + fromCal).distinctBy { it.id }
    }

    override fun getLegacyPendingActions(): List<PendingWidgetAction> = readActionList(KEY_PENDING_ACTIONS)

    override fun clearLegacyPendingActions() {
        writeActionList(KEY_PENDING_ACTIONS, emptyList())
    }

    override fun getLegacyReconcilingActions(): List<PendingWidgetAction> = readActionList(KEY_RECONCILING_ACTIONS)

    override fun saveLegacyReconcilingActions(actions: List<PendingWidgetAction>) {
        writeActionList(KEY_RECONCILING_ACTIONS, actions)
    }

    private fun readActionList(key: String): List<PendingWidgetAction> {
        val raw = prefs.getString(key, null) ?: return emptyList()
        return try {
            val arr = JSONArray(raw)
            val list = mutableListOf<PendingWidgetAction>()
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                PendingWidgetAction.fromJson(obj)?.let { list.add(it) }
            }
            list
        } catch (_: Exception) {
            emptyList()
        }
    }

    private fun writeActionList(key: String, actions: List<PendingWidgetAction>) {
        val arr = JSONArray()
        actions.forEach { arr.put(it.toJson()) }
        prefs.edit().putString(key, arr.toString()).apply()
    }

    @Synchronized
    fun enqueueMutation(mutation: CalendarMutation): Boolean {
        val baseSnapshot = loadCachedSnapshotJson()
        if (calendarStore.loadCalendarJson() == null && baseSnapshot != null) {
            val seeded = seedCalendarFromSnapshot(baseSnapshot)
            calendarStore.saveCalendarJson(seeded, System.currentTimeMillis())
        }
        calendarStore.enqueueMutation(mutation)
        val updatedCal = calendarStore.applyMutationLocally(mutation, getClientId())
        val rebuiltSnapshot = calendarStore.buildSnapshotFromCalendar(
            calendarJson = updatedCal,
            baseSnapshotJson = baseSnapshot,
            todayIso = LocalDate.now().toString()
        )
        prefs.edit().putString(KEY_SNAPSHOT_JSON, rebuiltSnapshot.toString()).apply()
        AppSyncBus.notifyUpdated()
        return true
    }

    @Synchronized
    fun saveCalendarFromWeb(calendarJson: JSONObject) {
        val updatedAt = calendarJson.optLong("updatedAt", System.currentTimeMillis()).let {
            if (it > 0L) it else System.currentTimeMillis()
        }
        calendarStore.saveCalendarJson(calendarJson, updatedAt)
        val baseSnapshot = loadCachedSnapshotJson()
        val rebuiltSnapshot = calendarStore.buildSnapshotFromCalendar(
            calendarJson = calendarJson,
            baseSnapshotJson = baseSnapshot,
            todayIso = LocalDate.now().toString()
        )
        prefs.edit()
            .putString(KEY_SNAPSHOT_JSON, rebuiltSnapshot.toString())
            .putLong(KEY_LAST_SYNC_AT, System.currentTimeMillis())
            .putString(KEY_LAST_SYNC_ERROR, "")
            .apply()
        AppSyncBus.notifyUpdated(updatedAt, fromWeb = true)
    }

    @Synchronized
    fun saveSnapshotFromWeb(snapshotJson: JSONObject) {
        prefs.edit()
            .putString(KEY_SNAPSHOT_JSON, snapshotJson.toString())
            .putLong(KEY_LAST_SYNC_AT, System.currentTimeMillis())
            .apply()
        AppSyncBus.notifyUpdated(fromWeb = true)
    }

    @Synchronized
    fun toggleGoalOptimistic(isoDate: String, goalId: String, goalIndex: Int): Boolean {
        val json = loadCachedSnapshotJson() ?: return false
        val goalsByDate = json.optJSONObject("goalsByDate") ?: return false
        val list = goalsByDate.optJSONArray(isoDate) ?: return false

        var targetObj: JSONObject? = null
        var resolvedIndex = goalIndex
        if (goalId.isNotBlank()) {
            for (i in 0 until list.length()) {
                val item = list.optJSONObject(i) ?: continue
                if (item.optString("id", "") == goalId) {
                    targetObj = item
                    resolvedIndex = i
                    break
                }
            }
        }
        if (targetObj == null && goalIndex in 0 until list.length()) {
            targetObj = list.optJSONObject(goalIndex)
        }
        if (targetObj == null) return false

        val newDone = !targetObj.optBoolean("done", false)
        targetObj.put("done", newDone)
        prefs.edit().putString(KEY_SNAPSHOT_JSON, json.toString()).apply()

        val now = System.currentTimeMillis()
        val resolvedGoalId = targetObj.optString("id", goalId)
        val mutation = CalendarMutation.ToggleGoal(
            id = "wa_${now}_${UUID.randomUUID().toString().take(6)}",
            createdAt = now,
            isoDate = isoDate,
            goalId = resolvedGoalId,
            goalIndex = resolvedIndex,
            done = newDone
        )
        enqueueMutation(mutation)
        return true
    }

    fun syncNow(): SyncOutcome {
        if (!isPaired()) {
            return SyncOutcome.Error("Chưa kết nối tài khoản StudyOS")
        }
        return syncEngine.syncCalendarAndWidgets(LocalDate.now().toString())
    }

    private fun seedCalendarFromSnapshot(snapshotJson: JSONObject): JSONObject {
        val settings = JSONObject()
        snapshotJson.optJSONObject("countdowns")?.let { cd ->
            settings.put("hsgDate", cd.optString("hsgDate", "2027-01-26"))
            settings.put("thptDate", cd.optString("thptDate", "2027-06-11"))
        }
        snapshotJson.optJSONObject("widgetStudio")?.let { settings.put("widgetStudio", it) }
        snapshotJson.optJSONObject("reminders")?.let { settings.put("reminders", it) }

        return JSONObject()
            .put("settings", settings)
            .put("fixedTkb", snapshotJson.optJSONArray("fixedTkb") ?: JSONArray())
            .put("schoolSchedule", snapshotJson.optJSONObject("schoolSchedule") ?: JSONObject())
            .put("schoolDayTasks", snapshotJson.optJSONObject("schoolDayTasks") ?: JSONObject())
            .put("tasks", snapshotJson.optJSONArray("tasks") ?: JSONArray())
            .put("goals", snapshotJson.optJSONObject("goalsByDate") ?: JSONObject())
    }

    fun getWidgetConfig(appWidgetId: Int, snapshot: WidgetSnapshot = loadCachedSnapshot()): WidgetConfig {
        val raw = widgetPrefs.getString(configKey(appWidgetId), null)
        if (raw.isNullOrBlank()) {
            val defaults = snapshot.widgetStudio
            return WidgetConfig(
                appWidgetId = appWidgetId,
                showSchoolTkb = defaults.showSchoolTkb,
                showFixedTkb = defaults.showFixedTkb,
                showTasks = defaults.showTasks,
                dashboardModules = defaults.dashboardModules,
                bgAlphaPercent = 94,
                configured = false
            )
        }
        return try {
            val obj = JSONObject(raw)
            val modsArr = obj.optJSONArray("dashboardModules")
            val mods = mutableListOf<String>()
            if (modsArr != null) {
                for (i in 0 until modsArr.length()) {
                    val m = modsArr.optString(i, "")
                    if (m in SnapshotParser.VALID_DASHBOARD_MODULES && m !in mods) mods.add(m)
                }
            }
            WidgetConfig(
                appWidgetId = appWidgetId,
                showSchoolTkb = obj.optBoolean("showSchoolTkb", true),
                showFixedTkb = obj.optBoolean("showFixedTkb", true),
                showTasks = obj.optBoolean("showTasks", true),
                dashboardModules = if (mods.isNotEmpty()) mods else listOf("countdown", "goals", "schedule", "journal"),
                bgAlphaPercent = obj.optInt("bgAlphaPercent", 94).coerceIn(80, 100),
                configured = obj.optBoolean("configured", true),
                weekLayoutMode = parseWeekLayoutMode(obj.optString("weekLayoutMode", "")),
                themeId = parseThemeId(obj.optString("themeId", "")),
                compactSchoolPeriods = obj.optBoolean("compactSchoolPeriods", true),
                showFilterChips = obj.optBoolean("showFilterChips", true)
            )
        } catch (_: Exception) {
            WidgetConfig(appWidgetId = appWidgetId)
        }
    }

    fun saveWidgetConfig(config: WidgetConfig) {
        val arr = JSONArray()
        config.dashboardModules.forEach { arr.put(it) }
        val obj = JSONObject()
            .put("showSchoolTkb", config.showSchoolTkb)
            .put("showFixedTkb", config.showFixedTkb)
            .put("showTasks", config.showTasks)
            .put("dashboardModules", arr)
            .put("bgAlphaPercent", config.bgAlphaPercent.coerceIn(80, 100))
            .put("configured", true)
            .put("weekLayoutMode", config.weekLayoutMode.name)
            .put("themeId", config.themeId.name)
            .put("compactSchoolPeriods", config.compactSchoolPeriods)
            .put("showFilterChips", config.showFilterChips)
        widgetPrefs.edit().putString(configKey(config.appWidgetId), obj.toString()).apply()
    }

    fun deleteWidgetConfig(appWidgetId: Int) {
        widgetPrefs.edit()
            .remove(configKey(appWidgetId))
            .remove(weekOffsetKey(appWidgetId))
            .apply()
    }

    fun getWeekOffset(appWidgetId: Int): Int {
        return widgetPrefs.getInt(weekOffsetKey(appWidgetId), 0).coerceIn(-52, 52)
    }

    fun shiftWeekOffset(appWidgetId: Int, delta: Int): Int {
        val next = (getWeekOffset(appWidgetId) + delta).coerceIn(-52, 52)
        widgetPrefs.edit().putInt(weekOffsetKey(appWidgetId), next).apply()
        return next
    }

    fun resetWeekOffset(appWidgetId: Int): Int {
        widgetPrefs.edit().putInt(weekOffsetKey(appWidgetId), 0).apply()
        return 0
    }

    fun toggleWidgetLayer(appWidgetId: Int, layer: ScheduleSource): WidgetConfig {
        val current = getWidgetConfig(appWidgetId)
        val updated = when (layer) {
            ScheduleSource.SCHOOL -> current.copy(showSchoolTkb = !current.showSchoolTkb, configured = true)
            ScheduleSource.FIXED -> current.copy(showFixedTkb = !current.showFixedTkb, configured = true)
            ScheduleSource.TASK -> current.copy(showTasks = !current.showTasks, configured = true)
        }
        saveWidgetConfig(updated)
        return updated
    }

    private fun parseWeekLayoutMode(raw: String): WeekLayoutMode {
        return try {
            if (raw.isBlank()) WeekLayoutMode.LIST_COLUMNS else WeekLayoutMode.valueOf(raw.trim().uppercase())
        } catch (_: Exception) {
            WeekLayoutMode.LIST_COLUMNS
        }
    }

    private fun parseThemeId(raw: String): WidgetThemeId {
        return try {
            if (raw.isBlank()) WidgetThemeId.DARK_PASTEL else WidgetThemeId.valueOf(raw.trim().uppercase())
        } catch (_: Exception) {
            WidgetThemeId.DARK_PASTEL
        }
    }

    fun isWebDesktopMode(): Boolean = prefs.getBoolean(KEY_WEB_DESKTOP_MODE, false)

    fun setWebDesktopMode(enabled: Boolean) {
        prefs.edit().putBoolean(KEY_WEB_DESKTOP_MODE, enabled).apply()
    }

    private fun configKey(appWidgetId: Int) = "widget_cfg_$appWidgetId"
    private fun weekOffsetKey(appWidgetId: Int) = "widget_week_offset_$appWidgetId"

    companion object {
        private const val CACHE_PREFS = "studyos_widget_cache"
        private const val WIDGET_CONFIG_PREFS = "studyos_widget_configs"
        private const val KEY_SNAPSHOT_JSON = "snapshot_json"
        private const val KEY_PENDING_ACTIONS = "pending_widget_actions"
        private const val KEY_RECONCILING_ACTIONS = "reconciling_widget_actions"
        private const val KEY_LAST_SYNC_AT = "last_sync_at"
        private const val KEY_LAST_SYNC_ERROR = "last_sync_error"
        private const val KEY_CLIENT_ID = "client_id"
        private const val KEY_WEB_DESKTOP_MODE = "web_desktop_mode"
    }
}
