package com.studyos2027.app.data

import org.json.JSONArray
import org.json.JSONObject
import java.nio.charset.StandardCharsets
import java.time.LocalDate

interface CalendarRemoteGateway {
    fun fetchDoc(section: String): DocFetchResult
    fun patchDoc(section: String, payload: JSONObject): DocPushResult
}

class RestCalendarRemoteGateway(
    private val restClient: FirebaseRestClient
) : CalendarRemoteGateway {
    override fun fetchDoc(section: String): DocFetchResult = restClient.fetchDoc(section)
    override fun patchDoc(section: String, payload: JSONObject): DocPushResult = restClient.patchDoc(section, payload)
}

interface CalendarStateStorage {
    fun getClientId(): String
    fun loadCachedCalendarJson(): JSONObject?
    fun saveCachedCalendarJson(json: JSONObject, updatedAt: Long)
    fun getPendingMutations(): List<CalendarMutation>
    fun clearPendingMutations(syncedIds: Set<String>?)
    fun loadCachedSnapshotJson(): JSONObject?
    fun saveSyncSuccess(snapshotJson: JSONObject, syncAt: Long)
    fun saveSyncError(message: String)
    fun getLegacyPendingActions(): List<PendingWidgetAction>
    fun clearLegacyPendingActions()
    fun getLegacyReconcilingActions(): List<PendingWidgetAction>
    fun saveLegacyReconcilingActions(actions: List<PendingWidgetAction>)
}

class CalendarSyncEngine(
    private val gateway: CalendarRemoteGateway,
    private val storage: CalendarStateStorage
) {

    fun syncCalendarAndWidgets(todayIso: String = LocalDate.now().toString()): SyncOutcome {
        val pendingMutations = storage.getPendingMutations()
        val clientId = storage.getClientId()

        return when (val calRes = gateway.fetchDoc("calendar")) {
            is DocFetchResult.Success -> {
                var workingCalendar = calRes.data
                var pushedCount = 0

                if (pendingMutations.isNotEmpty()) {
                    val now = System.currentTimeMillis()
                    val merged = mergeAndApplyMutations(
                        remoteCalendar = calRes.data,
                        mutations = pendingMutations,
                        clientId = clientId,
                        updatedAt = now
                    )
                    val byteSize = estimateUtf8Bytes(merged)
                    if (byteSize > HARD_MAX_DOC_BYTES) {
                        val errMsg = "Tài liệu calendar vượt giới hạn đồng bộ (${byteSize / 1024} KB). Không thể ghi đè an toàn."
                        storage.saveSyncError(errMsg)
                        return SyncOutcome.Error(errMsg)
                    }

                    when (val pushRes = gateway.patchDoc("calendar", merged)) {
                        is DocPushResult.Success -> {
                            pushedCount = pendingMutations.size
                            storage.clearPendingMutations(pendingMutations.map { it.id }.toSet())
                            storage.clearLegacyPendingActions()
                            workingCalendar = merged

                            // Tương thích ngược thiết bị/tab Web cũ với widget_actions
                            buildLegacyWidgetActionsPayload(pendingMutations, clientId, now)?.let { actionsPayload ->
                                gateway.patchDoc("widget_actions", actionsPayload)
                            }
                        }
                        is DocPushResult.Error -> {
                            storage.saveSyncError(pushRes.message)
                            return SyncOutcome.Error(pushRes.message)
                        }
                    }
                }

                storage.saveCachedCalendarJson(workingCalendar, System.currentTimeMillis())

                val baseSnapshot = when (val wsRes = gateway.fetchDoc("widget_snapshot")) {
                    is DocFetchResult.Success -> wsRes.data
                    else -> storage.loadCachedSnapshotJson()
                }

                val rebuiltSnapshot = CalendarSnapshotBuilder.buildSnapshotFromCalendar(
                    calendarJson = workingCalendar,
                    baseSnapshotJson = baseSnapshot,
                    todayIso = todayIso
                )
                storage.saveSyncSuccess(rebuiltSnapshot, System.currentTimeMillis())
                val parsed = SnapshotParser.parse(rebuiltSnapshot, todayIso)
                SyncOutcome.Success(parsed, pushedCount)
            }
            is DocFetchResult.NotFound -> {
                syncLegacyWidgetSnapshotFallback(pendingMutations, clientId, todayIso)
            }
            is DocFetchResult.Error -> {
                storage.saveSyncError(calRes.message)
                SyncOutcome.Error(calRes.message)
            }
        }
    }

    private fun syncLegacyWidgetSnapshotFallback(
        pendingMutations: List<CalendarMutation>,
        clientId: String,
        todayIso: String
    ): SyncOutcome {
        var pushedCount = 0
        val legacyPending = storage.getLegacyPendingActions()
        val reconciling = storage.getLegacyReconcilingActions()
            .filter { System.currentTimeMillis() - it.createdAt < 24 * 60 * 60 * 1000L }

        val goalActionsFromMutations = pendingMutations.filterIsInstance<CalendarMutation.ToggleGoal>().map {
            PendingWidgetAction(
                id = it.id,
                type = "toggle_goal",
                isoDate = it.isoDate,
                goalId = it.goalId,
                goalIndex = it.goalIndex,
                done = it.done,
                createdAt = it.createdAt
            )
        }
        val toPush = (legacyPending + goalActionsFromMutations).distinctBy { it.id }

        if (toPush.isNotEmpty()) {
            val combinedToSend = (reconciling + toPush)
                .distinctBy { it.id }
                .takeLast(40)
            val arr = JSONArray()
            combinedToSend.forEach { arr.put(it.toJson()) }
            val payload = JSONObject()
                .put("updatedAt", System.currentTimeMillis())
                .put("clientId", clientId)
                .put("actions", arr)

            when (val pushRes = gateway.patchDoc("widget_actions", payload)) {
                is DocPushResult.Success -> {
                    pushedCount = toPush.size
                    storage.clearLegacyPendingActions()
                    storage.saveLegacyReconcilingActions(combinedToSend)
                }
                is DocPushResult.Error -> {
                    storage.saveSyncError(pushRes.message)
                    return SyncOutcome.Error(pushRes.message)
                }
            }
        }

        return when (val fetchRes = gateway.fetchDoc("widget_snapshot")) {
            is DocFetchResult.Success -> {
                val remoteJson = fetchRes.data
                val remoteGenAt = remoteJson.optLong("generatedAt", 0L)
                val stillPending = storage.getLegacyPendingActions()
                val activeReconciling = storage.getLegacyReconcilingActions()
                    .filter { remoteGenAt <= it.createdAt + 2000L }

                SnapshotActionOverlay.applyActionsToSnapshotJson(
                    snapshotJson = remoteJson,
                    actions = activeReconciling + stillPending,
                    onlyIfNewerThanGeneratedAt = true
                )

                storage.saveLegacyReconcilingActions(activeReconciling)
                storage.saveSyncSuccess(remoteJson, System.currentTimeMillis())
                val parsed = SnapshotParser.parse(remoteJson, todayIso)
                SyncOutcome.Success(parsed, pushedCount)
            }
            is DocFetchResult.NotFound -> {
                val msg = "Chưa có dữ liệu trên Cloud. Hãy mở StudyOS Web → đăng nhập Google hoặc 📱 Widget Android → Đẩy lại dữ liệu."
                storage.saveSyncError(msg)
                SyncOutcome.NotFound(msg)
            }
            is DocFetchResult.Error -> {
                storage.saveSyncError(fetchRes.message)
                SyncOutcome.Error(fetchRes.message)
            }
        }
    }

    companion object {
        const val SAFE_MAX_DOC_BYTES = 800 * 1024
        const val HARD_MAX_DOC_BYTES = 850 * 1024

        fun mergeAndApplyMutations(
            remoteCalendar: JSONObject,
            mutations: List<CalendarMutation>,
            clientId: String,
            updatedAt: Long = System.currentTimeMillis()
        ): JSONObject {
            return CalendarMutationApplier.applyAll(
                remoteCalendar = remoteCalendar,
                mutations = mutations,
                clientId = clientId,
                updatedAt = updatedAt
            )
        }

        fun estimateUtf8Bytes(json: JSONObject): Int {
            return json.toString().toByteArray(StandardCharsets.UTF_8).size
        }

        fun buildLegacyWidgetActionsPayload(
            mutations: List<CalendarMutation>,
            clientId: String,
            updatedAt: Long = System.currentTimeMillis()
        ): JSONObject? {
            val toggleGoals = mutations.filterIsInstance<CalendarMutation.ToggleGoal>()
            if (toggleGoals.isEmpty()) return null
            val arr = JSONArray()
            for (g in toggleGoals.takeLast(40)) {
                arr.put(
                    PendingWidgetAction(
                        id = g.id,
                        type = "toggle_goal",
                        isoDate = g.isoDate,
                        goalId = g.goalId,
                        goalIndex = g.goalIndex,
                        done = g.done,
                        createdAt = g.createdAt
                    ).toJson()
                )
            }
            return JSONObject()
                .put("updatedAt", updatedAt)
                .put("clientId", clientId)
                .put("actions", arr)
        }
    }
}
