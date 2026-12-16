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

class SnapshotRepository(context: Context) {

    private val appContext = context.applicationContext
    private val prefs = appContext.getSharedPreferences(CACHE_PREFS, Context.MODE_PRIVATE)
    private val widgetPrefs = appContext.getSharedPreferences(WIDGET_CONFIG_PREFS, Context.MODE_PRIVATE)
    private val tokenStore = SecureTokenStore(appContext)
    private val restClient = FirebaseRestClient(tokenStore)

    fun isPaired(): Boolean = tokenStore.getCredentials() != null

    fun getPairedEmail(): String = tokenStore.getCredentials()?.email.orEmpty()

    fun getClientId(): String {
        val existing = prefs.getString(KEY_CLIENT_ID, "")?.trim().orEmpty()
        if (existing.isNotEmpty()) return existing
        val created = "and_" + UUID.randomUUID().toString().replace("-", "").take(10)
        prefs.edit().putString(KEY_CLIENT_ID, created).apply()
        return created
    }

    fun getLastSyncAt(): Long = prefs.getLong(KEY_LAST_SYNC_AT, 0L)

    fun getLastSyncError(): String = prefs.getString(KEY_LAST_SYNC_ERROR, "").orEmpty()

    fun loadCachedSnapshotJson(): JSONObject? {
        val raw = prefs.getString(KEY_SNAPSHOT_JSON, null) ?: return null
        return try {
            JSONObject(raw)
        } catch (_: Exception) {
            null
        }
    }

    fun loadCachedSnapshot(): WidgetSnapshot {
        val today = LocalDate.now().toString()
        val json = loadCachedSnapshotJson() ?: return WidgetSnapshot(todayISO = today)
        return SnapshotParser.parse(json, today)
    }

    fun getPendingActions(): List<PendingWidgetAction> = readActionList(KEY_PENDING_ACTIONS)

    private fun getReconcilingActions(): List<PendingWidgetAction> = readActionList(KEY_RECONCILING_ACTIONS)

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
        val act = PendingWidgetAction(
            id = "wa_${now}_${UUID.randomUUID().toString().take(6)}",
            type = "toggle_goal",
            isoDate = isoDate,
            goalId = targetObj.optString("id", goalId),
            goalIndex = resolvedIndex,
            done = newDone,
            createdAt = now
        )
        val pending = getPendingActions().toMutableList()
        pending.add(act)
        writeActionList(KEY_PENDING_ACTIONS, pending.takeLast(50))
        return true
    }

    fun syncNow(): SyncOutcome {
        if (!isPaired()) {
            return SyncOutcome.Error("Chưa kết nối tài khoản StudyOS")
        }

        var pushedCount = 0
        val pending = getPendingActions()
        val reconciling = getReconcilingActions()
            .filter { System.currentTimeMillis() - it.createdAt < 24 * 60 * 60 * 1000L }

        if (pending.isNotEmpty()) {
            val combinedToSend = (reconciling + pending)
                .distinctBy { it.id }
                .takeLast(40)
            val arr = JSONArray()
            combinedToSend.forEach { arr.put(it.toJson()) }

            val payload = JSONObject()
                .put("updatedAt", System.currentTimeMillis())
                .put("clientId", getClientId())
                .put("actions", arr)

            when (val pushRes = restClient.pushWidgetActions(payload)) {
                is ActionsPushResult.Success -> {
                    pushedCount = pending.size
                    writeActionList(KEY_PENDING_ACTIONS, emptyList())
                    writeActionList(KEY_RECONCILING_ACTIONS, combinedToSend)
                }
                is ActionsPushResult.Error -> {
                    prefs.edit().putString(KEY_LAST_SYNC_ERROR, pushRes.message).apply()
                    return SyncOutcome.Error(pushRes.message)
                }
            }
        }

        return when (val fetchRes = restClient.fetchWidgetSnapshot()) {
            is SnapshotFetchResult.Success -> {
                val remoteJson = fetchRes.data
                val remoteGenAt = remoteJson.optLong("generatedAt", 0L)
                val stillPending = getPendingActions()
                val activeReconciling = getReconcilingActions()
                    .filter { remoteGenAt <= it.createdAt + 2000L }

                SnapshotActionOverlay.applyActionsToSnapshotJson(
                    snapshotJson = remoteJson,
                    actions = activeReconciling + stillPending,
                    onlyIfNewerThanGeneratedAt = true
                )

                writeActionList(KEY_RECONCILING_ACTIONS, activeReconciling)
                prefs.edit()
                    .putString(KEY_SNAPSHOT_JSON, remoteJson.toString())
                    .putLong(KEY_LAST_SYNC_AT, System.currentTimeMillis())
                    .putString(KEY_LAST_SYNC_ERROR, "")
                    .apply()

                val parsed = SnapshotParser.parse(remoteJson, LocalDate.now().toString())
                SyncOutcome.Success(parsed, pushedCount)
            }
            is SnapshotFetchResult.NotFound -> {
                val msg = "Chưa có dữ liệu Widget trên Cloud. Hãy mở StudyOS Web → 📱 Widget Android → Đẩy lại dữ liệu."
                prefs.edit().putString(KEY_LAST_SYNC_ERROR, msg).apply()
                SyncOutcome.NotFound(msg)
            }
            is SnapshotFetchResult.Error -> {
                prefs.edit().putString(KEY_LAST_SYNC_ERROR, fetchRes.message).apply()
                SyncOutcome.Error(fetchRes.message)
            }
        }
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
                configured = obj.optBoolean("configured", true)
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
        widgetPrefs.edit().putString(configKey(config.appWidgetId), obj.toString()).apply()
    }

    fun deleteWidgetConfig(appWidgetId: Int) {
        widgetPrefs.edit().remove(configKey(appWidgetId)).apply()
    }

    private fun configKey(appWidgetId: Int) = "widget_cfg_$appWidgetId"

    companion object {
        private const val CACHE_PREFS = "studyos_widget_cache"
        private const val WIDGET_CONFIG_PREFS = "studyos_widget_configs"
        private const val KEY_SNAPSHOT_JSON = "snapshot_json"
        private const val KEY_PENDING_ACTIONS = "pending_widget_actions"
        private const val KEY_RECONCILING_ACTIONS = "reconciling_widget_actions"
        private const val KEY_LAST_SYNC_AT = "last_sync_at"
        private const val KEY_LAST_SYNC_ERROR = "last_sync_error"
        private const val KEY_CLIENT_ID = "client_id"
    }
}
