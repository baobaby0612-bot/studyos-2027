package com.studyos2027.app.ui

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.webkit.JavascriptInterface
import com.studyos2027.app.alarm.StudyOSAlarmScheduler
import com.studyos2027.app.data.AppSyncBus
import com.studyos2027.app.data.DocFetchResult
import com.studyos2027.app.data.DocPushResult
import com.studyos2027.app.data.FirebaseRestClient
import com.studyos2027.app.data.PairingCredentials
import com.studyos2027.app.data.SecureTokenStore
import com.studyos2027.app.data.SnapshotRepository
import com.studyos2027.app.widget.WidgetUpdater
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.net.URI
import java.nio.charset.StandardCharsets

object NativeWebBridgeCodec {

    const val MAX_CHUNK_BYTES = 700 * 1024

    fun buildAuthInfoJson(creds: PairingCredentials?): String {
        val obj = JSONObject()
        if (creds != null && creds.isValid) {
            obj.put("paired", true)
            obj.put("uid", creds.uid)
            obj.put("email", creds.email)
            obj.put("displayName", "")
        } else {
            obj.put("paired", false)
            obj.put("uid", "")
            obj.put("email", "")
            obj.put("displayName", "")
        }
        return obj.toString()
    }

    fun chunkItemsByUtf8Bytes(
        items: JSONArray,
        maxChunkBytes: Int = MAX_CHUNK_BYTES,
        updatedAt: Long = System.currentTimeMillis(),
        clientId: String = "and_web_bridge"
    ): List<JSONObject> {
        val limit = maxChunkBytes.coerceAtLeast(1024)
        if (items.length() == 0) {
            return listOf(
                JSONObject()
                    .put("items", JSONArray())
                    .put("chunkCount", 1)
                    .put("updatedAt", updatedAt)
                    .put("clientId", clientId)
            )
        }

        val groups = mutableListOf<JSONArray>()
        var current = JSONArray()
        val baseOverhead = JSONObject()
            .put("items", JSONArray())
            .put("chunkCount", 999)
            .put("updatedAt", updatedAt)
            .put("clientId", clientId)
            .toString()
            .toByteArray(StandardCharsets.UTF_8)
            .size
        var currentBytes = baseOverhead

        for (i in 0 until items.length()) {
            val item = items.opt(i) ?: continue
            val itemSerialized = when (item) {
                is JSONObject -> item.toString()
                is JSONArray -> item.toString()
                is String -> JSONObject.quote(item)
                else -> item.toString()
            }
            val itemBytes = itemSerialized.toByteArray(StandardCharsets.UTF_8).size + 2
            if (current.length() > 0 && currentBytes + itemBytes > limit) {
                groups.add(current)
                current = JSONArray()
                currentBytes = baseOverhead
            }
            current.put(item)
            currentBytes += itemBytes
        }
        groups.add(current)

        val totalChunks = groups.size
        return groups.map { arr ->
            JSONObject()
                .put("items", arr)
                .put("chunkCount", totalChunks)
                .put("updatedAt", updatedAt)
                .put("clientId", clientId)
        }
    }

    fun combineChunkedItems(mainDoc: JSONObject?, extraChunks: List<JSONObject>): JSONObject? {
        if (mainDoc == null) return null
        val merged = JSONArray()
        val mainItems = mainDoc.optJSONArray("items")
        if (mainItems != null) {
            for (i in 0 until mainItems.length()) {
                merged.put(mainItems.opt(i))
            }
        }
        for (chunk in extraChunks) {
            val chunkItems = chunk.optJSONArray("items") ?: continue
            for (i in 0 until chunkItems.length()) {
                merged.put(chunkItems.opt(i))
            }
        }
        return JSONObject()
            .put("items", merged)
            .put("chunkCount", 1)
            .put("updatedAt", mainDoc.optLong("updatedAt", 0L))
            .put("clientId", mainDoc.optString("clientId", ""))
    }

    fun quoteJsString(value: String): String {
        return JSONObject.quote(value)
            .replace("<", "\\u003c")
            .replace(">", "\\u003e")
            .replace("\u2028", "\\u2028")
            .replace("\u2029", "\\u2029")
    }

    fun parseJsonObjectSafe(raw: String?): JSONObject? {
        val clean = raw?.trim().orEmpty()
        if (clean.isEmpty() || !clean.startsWith("{")) return null
        return try {
            JSONObject(clean)
        } catch (_: Exception) {
            null
        }
    }

    fun parseJsonArraySafe(raw: String?): JSONArray? {
        val clean = raw?.trim().orEmpty()
        if (clean.isEmpty() || !clean.startsWith("[")) return null
        return try {
            JSONArray(clean)
        } catch (_: Exception) {
            null
        }
    }

    const val DESKTOP_VIEWPORT_WIDTH_PX = 1120

    fun computeDesktopViewportSpec(
        screenWidthDp: Float,
        desktopWidthPx: Int = DESKTOP_VIEWPORT_WIDTH_PX
    ): Pair<Int, Float> {
        val safeWidth = desktopWidthPx.coerceIn(980, 1440)
        val scale = (screenWidthDp.coerceAtLeast(320f) / safeWidth.toFloat()).coerceIn(0.25f, 1.0f)
        return safeWidth to scale
    }

    private val ISO_DATE_REGEX = Regex("^\\d{4}-\\d{2}-\\d{2}$")

    fun buildRawChunkExtraDocNames(baseName: String, chunkCount: Int): List<String> {
        val safeCount = chunkCount.coerceIn(1, 200)
        if (safeCount <= 1) return emptyList()
        return (1 until safeCount).map { idx -> "${baseName}_c$idx" }
    }

    fun resolveRoutePathFromIntent(
        tab: String?,
        dateIso: String?,
        webPath: String?
    ): String {
        val cleanPath = webPath?.trim().orEmpty()
        if (cleanPath.isNotEmpty()) {
            return if (cleanPath.startsWith("?")) cleanPath else "?${cleanPath.trimStart('/')}"
        }
        val cleanDate = dateIso?.trim().orEmpty()
        val validDate = ISO_DATE_REGEX.matches(cleanDate)
        return when (tab?.trim()?.lowercase().orEmpty()) {
            "calendar" -> if (validDate) "?tab=calendar&date=$cleanDate" else "?tab=calendar"
            "journal" -> if (validDate) "?tab=journal&date=$cleanDate" else "?tab=journal"
            "pomodoro", "focus" -> "?tab=pomodoro"
            "mastery" -> "?tab=mastery"
            "flashcards" -> "?tab=flashcards"
            "analytics" -> "?tab=analytics"
            "finance" -> "?tab=finance"
            "today" -> "?tab=today"
            else -> if (validDate) "?tab=calendar&date=$cleanDate" else ""
        }
    }

    fun isSafeExternalUrl(rawUrl: String?): Boolean {
        val clean = rawUrl?.trim().orEmpty()
        if (clean.isEmpty()) return false
        return try {
            val uri = URI(clean)
            val scheme = uri.scheme?.lowercase().orEmpty()
            (scheme == "http" || scheme == "https") && !uri.host.isNullOrBlank()
        } catch (_: Exception) {
            false
        }
    }
}

class NativeWebBridge(
    context: Context,
    private val scope: CoroutineScope,
    private val onEvaluateJs: (String) -> Unit,
    private val onOpenNativeTab: (String) -> Unit,
    private val onPinWidget: (String) -> Unit,
    private val onOpenExternalUrl: (String) -> Unit,
    private val onOpenNativeSettings: () -> Unit = {},
    private val onStartGooglePairing: () -> Unit = {},
    private val onSetDesktopMode: (Boolean) -> Unit = {}
) {

    private val appContext = context.applicationContext
    private val mainHandler = Handler(Looper.getMainLooper())
    private val tokenStore = SecureTokenStore(appContext)
    private val restClient = FirebaseRestClient(tokenStore)
    private val repo = SnapshotRepository(appContext)

    @JavascriptInterface
    fun isInNativeApp(): Boolean = true

    @JavascriptInterface
    fun getAuthInfo(): String {
        return NativeWebBridgeCodec.buildAuthInfoJson(tokenStore.getCredentials())
    }

    @JavascriptInterface
    fun pullAllDocs(callbackId: String) {
        scope.launch(Dispatchers.IO) {
            val creds = tokenStore.getCredentials()
            if (creds == null || !creds.isValid) {
                val docs = JSONObject()
                repo.loadCachedCalendarJson()?.let { docs.put("calendar", it) }
                val res = JSONObject()
                    .put("ok", false)
                    .put("paired", false)
                    .put("docs", docs)
                    .put("error", "Chưa ghép nối tài khoản StudyOS")
                dispatchCallback("__onStudyOSNativeDocs", callbackId, res.toString())
                return@launch
            }

            try {
                // Flush any offline Android widget/native mutations first so WebView reads merged calendar
                if (repo.getPendingMutationCount() > 0) {
                    repo.syncNow()
                }

                val singleSections = listOf(
                    "calendar",
                    "exams",
                    "pomodoro",
                    "mastery",
                    "resources",
                    "finance_settings",
                    "journal_settings",
                    "hsg_progress",
                    "hsg_exam_inbox",
                    "hsg_exam_sets_meta",
                    "studyos_hsg_sets_bridge"
                )
                val chunkedSections = listOf("finance_incomes", "finance_expenses", "journal")
                val rawChunkedSections = listOf("exam_extracts", "flashcards")

                val docsObj = JSONObject()
                var successOrNotFoundCount = 0
                var firstError = ""

                coroutineScope {
                    val singleJobs = singleSections.map { section ->
                        async { section to restClient.fetchDoc(section) }
                    }
                    val chunkJobs = chunkedSections.map { baseName ->
                        async { baseName to fetchChunkedList(baseName) }
                    }
                    val rawChunkJobs = rawChunkedSections.map { baseName ->
                        async { baseName to fetchRawChunkedDocs(baseName) }
                    }

                    for ((section, fetchRes) in singleJobs.awaitAll()) {
                        when (fetchRes) {
                            is DocFetchResult.Success -> {
                                successOrNotFoundCount++
                                docsObj.put(section, fetchRes.data)
                            }
                            is DocFetchResult.NotFound -> {
                                successOrNotFoundCount++
                                docsObj.put(section, JSONObject.NULL)
                            }
                            is DocFetchResult.Error -> {
                                if (firstError.isEmpty()) firstError = fetchRes.message
                                docsObj.put(section, JSONObject.NULL)
                            }
                        }
                    }

                    for ((baseName, chunkRes) in chunkJobs.awaitAll()) {
                        when (chunkRes) {
                            is ChunkFetchOutcome.Success -> {
                                successOrNotFoundCount++
                                docsObj.put(baseName, chunkRes.doc ?: JSONObject.NULL)
                            }
                            is ChunkFetchOutcome.Error -> {
                                if (firstError.isEmpty()) firstError = chunkRes.message
                                docsObj.put(baseName, JSONObject.NULL)
                            }
                        }
                    }

                    for ((baseName, rawRes) in rawChunkJobs.awaitAll()) {
                        when (rawRes) {
                            is RawChunkFetchOutcome.Success -> {
                                successOrNotFoundCount++
                                for ((docKey, docJson) in rawRes.docs) {
                                    docsObj.put(docKey, docJson)
                                }
                            }
                            is RawChunkFetchOutcome.NotFound -> {
                                successOrNotFoundCount++
                                docsObj.put(baseName, JSONObject.NULL)
                            }
                            is RawChunkFetchOutcome.Error -> {
                                if (firstError.isEmpty()) firstError = rawRes.message
                                docsObj.put(baseName, JSONObject.NULL)
                            }
                        }
                    }
                }

                val remoteCal = docsObj.optJSONObject("calendar")
                if (remoteCal != null) {
                    repo.saveCalendarFromWeb(remoteCal)
                    WidgetUpdater.updateAllWidgets(appContext)
                    StudyOSAlarmScheduler.rescheduleAll(appContext)
                } else if (successOrNotFoundCount == 0) {
                    repo.loadCachedCalendarJson()?.let { docsObj.put("calendar", it) }
                }

                val overallOk = successOrNotFoundCount > 0
                val payload = JSONObject()
                    .put("ok", overallOk)
                    .put("paired", true)
                    .put("docs", docsObj)
                    .put("error", if (overallOk) "" else firstError.ifBlank { "Không thể tải dữ liệu từ Cloud" })

                dispatchCallback("__onStudyOSNativeDocs", callbackId, payload.toString())
            } catch (e: Exception) {
                val docs = JSONObject()
                repo.loadCachedCalendarJson()?.let { docs.put("calendar", it) }
                val payload = JSONObject()
                    .put("ok", false)
                    .put("paired", true)
                    .put("docs", docs)
                    .put("error", e.message ?: "Lỗi đồng bộ không xác định")
                dispatchCallback("__onStudyOSNativeDocs", callbackId, payload.toString())
            }
        }
    }

    @JavascriptInterface
    fun pushDoc(section: String, jsonBody: String, callbackId: String) {
        scope.launch(Dispatchers.IO) {
            val cleanSection = section.trim()
            val payload = NativeWebBridgeCodec.parseJsonObjectSafe(jsonBody)
            if (cleanSection.isEmpty() || payload == null) {
                val err = JSONObject()
                    .put("ok", false)
                    .put("section", cleanSection)
                    .put("error", "Dữ liệu JSON không hợp lệ")
                dispatchCallback("__onStudyOSNativePushResult", callbackId, err.toString())
                return@launch
            }

            if (cleanSection == "calendar") {
                repo.saveCalendarFromWeb(payload)
                WidgetUpdater.updateAllWidgets(appContext)
                StudyOSAlarmScheduler.rescheduleAll(appContext)
            } else if (cleanSection == "widget_snapshot") {
                repo.saveSnapshotFromWeb(payload)
                WidgetUpdater.updateAllWidgets(appContext)
                StudyOSAlarmScheduler.rescheduleAll(appContext)
            }

            if (!repo.isPaired()) {
                val err = JSONObject()
                    .put("ok", false)
                    .put("section", cleanSection)
                    .put("error", "Chưa ghép nối tài khoản StudyOS")
                dispatchCallback("__onStudyOSNativePushResult", callbackId, err.toString())
                return@launch
            }

            val resultObj = when (val res = restClient.patchDoc(cleanSection, payload)) {
                is DocPushResult.Success -> JSONObject()
                    .put("ok", true)
                    .put("section", cleanSection)
                    .put("error", "")
                is DocPushResult.Error -> JSONObject()
                    .put("ok", false)
                    .put("section", cleanSection)
                    .put("error", res.message)
            }
            dispatchCallback("__onStudyOSNativePushResult", callbackId, resultObj.toString())
        }
    }

    @JavascriptInterface
    fun pushChunkedList(baseName: String, itemsJson: String, callbackId: String) {
        scope.launch(Dispatchers.IO) {
            val cleanBase = baseName.trim()
            val itemsArr = NativeWebBridgeCodec.parseJsonArraySafe(itemsJson)
            if (cleanBase.isEmpty() || itemsArr == null) {
                val err = JSONObject()
                    .put("ok", false)
                    .put("section", cleanBase)
                    .put("error", "Danh sách JSON không hợp lệ")
                dispatchCallback("__onStudyOSNativePushResult", callbackId, err.toString())
                return@launch
            }

            if (!repo.isPaired()) {
                val err = JSONObject()
                    .put("ok", false)
                    .put("section", cleanBase)
                    .put("error", "Chưa ghép nối tài khoản StudyOS")
                dispatchCallback("__onStudyOSNativePushResult", callbackId, err.toString())
                return@launch
            }

            val chunks = NativeWebBridgeCodec.chunkItemsByUtf8Bytes(
                items = itemsArr,
                updatedAt = System.currentTimeMillis(),
                clientId = repo.getClientId()
            )
            var firstError = ""
            coroutineScope {
                val jobs = chunks.mapIndexed { idx, chunkObj ->
                    val docName = if (idx == 0) cleanBase else "${cleanBase}_c$idx"
                    async { restClient.patchDoc(docName, chunkObj) }
                }
                for (res in jobs.awaitAll()) {
                    if (res is DocPushResult.Error && firstError.isEmpty()) {
                        firstError = res.message
                    }
                }
            }

            val resultObj = JSONObject()
                .put("ok", firstError.isEmpty())
                .put("section", cleanBase)
                .put("chunkCount", chunks.size)
                .put("error", firstError)
            dispatchCallback("__onStudyOSNativePushResult", callbackId, resultObj.toString())
        }
    }

    @JavascriptInterface
    fun syncCalendarCache(calendarJson: String) {
        val payload = NativeWebBridgeCodec.parseJsonObjectSafe(calendarJson) ?: return
        scope.launch(Dispatchers.IO) {
            repo.saveCalendarFromWeb(payload)
            WidgetUpdater.updateAllWidgets(appContext)
            StudyOSAlarmScheduler.rescheduleAll(appContext)
        }
    }

    @JavascriptInterface
    fun notifyCalendarChanged() {
        scope.launch(Dispatchers.IO) {
            WidgetUpdater.updateAllWidgets(appContext)
            StudyOSAlarmScheduler.rescheduleAll(appContext)
            AppSyncBus.notifyUpdated(fromWeb = true)
        }
    }

    @JavascriptInterface
    fun openNativeTab(tab: String) {
        val clean = tab.trim()
        if (clean.equals("settings", ignoreCase = true)) {
            mainHandler.post { onOpenNativeSettings() }
        } else {
            mainHandler.post { onOpenNativeTab(clean) }
        }
    }

    @JavascriptInterface
    fun openNativeSettings() {
        mainHandler.post { onOpenNativeSettings() }
    }

    @JavascriptInterface
    fun startGooglePairing() {
        mainHandler.post { onStartGooglePairing() }
    }

    @JavascriptInterface
    fun isDesktopMode(): Boolean = repo.isWebDesktopMode()

    @JavascriptInterface
    fun setDesktopMode(enabled: Boolean) {
        repo.setWebDesktopMode(enabled)
        mainHandler.post { onSetDesktopMode(enabled) }
    }

    @JavascriptInterface
    fun openPinWidget(type: String) {
        mainHandler.post { onPinWidget(type.trim()) }
    }

    @JavascriptInterface
    fun openExternalUrl(url: String) {
        if (NativeWebBridgeCodec.isSafeExternalUrl(url)) {
            mainHandler.post { onOpenExternalUrl(url.trim()) }
        }
    }

    private sealed class ChunkFetchOutcome {
        data class Success(val doc: JSONObject?) : ChunkFetchOutcome()
        data class Error(val message: String) : ChunkFetchOutcome()
    }

    private sealed class RawChunkFetchOutcome {
        data class Success(val docs: Map<String, JSONObject>) : RawChunkFetchOutcome()
        object NotFound : RawChunkFetchOutcome()
        data class Error(val message: String) : RawChunkFetchOutcome()
    }

    private suspend fun fetchRawChunkedDocs(baseName: String): RawChunkFetchOutcome {
        return when (val mainRes = restClient.fetchDoc(baseName)) {
            is DocFetchResult.NotFound -> RawChunkFetchOutcome.NotFound
            is DocFetchResult.Error -> RawChunkFetchOutcome.Error(mainRes.message)
            is DocFetchResult.Success -> {
                val map = linkedMapOf(baseName to mainRes.data)
                val extraNames = NativeWebBridgeCodec.buildRawChunkExtraDocNames(
                    baseName = baseName,
                    chunkCount = mainRes.data.optInt("chunkCount", 1)
                )
                if (extraNames.isNotEmpty()) {
                    val extras = coroutineScope {
                        extraNames.map { docName ->
                            async { docName to restClient.fetchDoc(docName) }
                        }.awaitAll()
                    }
                    for ((docName, res) in extras) {
                        if (res is DocFetchResult.Success) {
                            map[docName] = res.data
                        }
                    }
                }
                RawChunkFetchOutcome.Success(map)
            }
        }
    }

    private suspend fun fetchChunkedList(baseName: String): ChunkFetchOutcome {
        return when (val mainRes = restClient.fetchDoc(baseName)) {
            is DocFetchResult.NotFound -> ChunkFetchOutcome.Success(null)
            is DocFetchResult.Error -> ChunkFetchOutcome.Error(mainRes.message)
            is DocFetchResult.Success -> {
                val mainData = mainRes.data
                val count = mainData.optInt("chunkCount", 1).coerceIn(1, 200)
                if (count <= 1) {
                    ChunkFetchOutcome.Success(mainData)
                } else {
                    val extras = coroutineScope {
                        (1 until count).map { idx ->
                            async { restClient.fetchDoc("${baseName}_c$idx") }
                        }.awaitAll()
                    }
                    val extraDocs = mutableListOf<JSONObject>()
                    for (ex in extras) {
                        if (ex is DocFetchResult.Success) {
                            extraDocs.add(ex.data)
                        }
                    }
                    ChunkFetchOutcome.Success(
                        NativeWebBridgeCodec.combineChunkedItems(mainData, extraDocs)
                    )
                }
            }
        }
    }

    private fun dispatchCallback(fnName: String, callbackId: String, jsonPayload: String) {
        val quotedId = NativeWebBridgeCodec.quoteJsString(callbackId)
        val quotedPayload = NativeWebBridgeCodec.quoteJsString(jsonPayload)
        val script = "window.$fnName && window.$fnName($quotedId, $quotedPayload);"
        mainHandler.post { onEvaluateJs(script) }
    }
}
