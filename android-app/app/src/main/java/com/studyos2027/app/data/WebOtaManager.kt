package com.studyos2027.app.data

import android.content.Context
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.webkit.WebResourceResponse
import com.studyos2027.app.BuildConfig
import java.io.ByteArrayInputStream
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.nio.charset.StandardCharsets
import java.util.Locale

object WebOtaLogic {

    const val REMOTE_BASE_URL = "https://baobaby0612-bot.github.io/studyos-2027/"
    const val WEB_ASSET_PREFIX = "/assets/web/"
    const val ALLOWED_ORIGIN = "https://appassets.androidplatform.net"

    fun extractSafeWebRelativePath(path: String?): String? {
        val raw = path?.trim().orEmpty()
        if (!raw.startsWith(WEB_ASSET_PREFIX)) return null
        val rel = raw.removePrefix(WEB_ASSET_PREFIX)
        if (rel.isEmpty()) return "index.html"
        if (rel.startsWith("/") || rel.contains("..") || rel.contains("\\")) return null
        for (ch in rel) {
            if (ch.code < 0x20 || ch == '\u007f') return null
        }
        return rel
    }

    fun guessMimeType(relPath: String): String {
        val lower = relPath.lowercase(Locale.ROOT)
        return when {
            lower.endsWith(".html") || lower.endsWith(".htm") -> "text/html"
            lower.endsWith(".js") || lower.endsWith(".mjs") -> "application/javascript"
            lower.endsWith(".css") -> "text/css"
            lower.endsWith(".json") -> "application/json"
            lower.endsWith(".svg") -> "image/svg+xml"
            lower.endsWith(".png") -> "image/png"
            lower.endsWith(".jpg") || lower.endsWith(".jpeg") -> "image/jpeg"
            lower.endsWith(".webp") -> "image/webp"
            lower.endsWith(".woff2") -> "font/woff2"
            lower.endsWith(".ico") -> "image/x-icon"
            else -> "application/octet-stream"
        }
    }

    fun isValidFetchedPayload(relPath: String, bytes: ByteArray): Boolean {
        if (bytes.isEmpty()) return false
        val lowerPath = relPath.lowercase(Locale.ROOT)
        if (lowerPath.endsWith(".html") || lowerPath.endsWith(".htm")) {
            val text = String(bytes, StandardCharsets.UTF_8).lowercase(Locale.ROOT)
            return text.contains("<html") && text.contains("</html>")
        }
        if (
            lowerPath.endsWith(".js") ||
            lowerPath.endsWith(".mjs") ||
            lowerPath.endsWith(".css") ||
            lowerPath.endsWith(".json")
        ) {
            val headLen = minOf(bytes.size, 256)
            val head = String(bytes, 0, headLen, StandardCharsets.UTF_8)
                .trimStart('\uFEFF', ' ', '\t', '\r', '\n')
                .lowercase(Locale.ROOT)
            if (head.startsWith("<!doctype html") || head.startsWith("<html")) {
                return false
            }
        }
        return true
    }

    fun buildRemoteUrl(
        relPath: String,
        versionParam: String?,
        cacheBustTs: Long? = null
    ): String {
        val cleanRel = relPath.trimStart('/')
        val ver = versionParam?.trim().orEmpty()
        val query = when {
            ver.isNotEmpty() -> "?v=${URLEncoder.encode(ver, "UTF-8")}"
            cacheBustTs != null -> "?_ota=$cacheBustTs"
            else -> ""
        }
        return "$REMOTE_BASE_URL$cleanRel$query"
    }
}

class WebOtaManager(context: Context) {

    private val appContext = context.applicationContext
    private val cacheRoot = File(appContext.filesDir, CACHE_DIR_NAME)
    private val prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun ensureCacheConsistentWithApk() {
        val apkUpdateTime = getApkLastUpdateTime()
        val apkVersionCode = BuildConfig.VERSION_CODE
        val savedVersionCode = prefs.getInt(KEY_APK_VERSION_CODE, -1)
        val lastOtaSyncAt = prefs.getLong(KEY_LAST_OTA_SYNC_AT, 0L)

        if (savedVersionCode != apkVersionCode || (apkUpdateTime > 0L && lastOtaSyncAt > 0L && apkUpdateTime > lastOtaSyncAt)) {
            deleteRecursive(cacheRoot)
            prefs.edit()
                .putInt(KEY_APK_VERSION_CODE, apkVersionCode)
                .putLong(KEY_LAST_OTA_SYNC_AT, 0L)
                .apply()
        }
    }

    fun interceptAssetRequest(uri: Uri, isOnline: Boolean): WebResourceResponse? {
        val relPath = WebOtaLogic.extractSafeWebRelativePath(uri.path) ?: return null
        val versionParam = uri.getQueryParameter("v")?.trim().orEmpty()
        val mime = WebOtaLogic.guessMimeType(relPath)
        val isHtml = relPath.equals("index.html", ignoreCase = true) ||
            relPath.endsWith(".html", ignoreCase = true)

        val cachedFile = File(cacheRoot, relPath)
        val verFile = File(cacheRoot, "$relPath.ver")

        if (!isHtml && versionParam.isNotEmpty()) {
            // Versioned asset (?v=N): cache hit is immediate (0ms)
            if (cachedFile.isFile && verFile.isFile) {
                val cachedVer = runCatching { verFile.readText(StandardCharsets.UTF_8).trim() }.getOrDefault("")
                if (cachedVer == versionParam) {
                    readFileBytes(cachedFile)?.let { bytes ->
                        if (WebOtaLogic.isValidFetchedPayload(relPath, bytes)) {
                            return buildResponse(mime, bytes)
                        }
                    }
                }
            }

            if (isOnline) {
                val remoteUrl = WebOtaLogic.buildRemoteUrl(relPath, versionParam)
                val fetched = fetchRemoteBytes(remoteUrl, CONNECT_TIMEOUT_MS, ASSET_READ_TIMEOUT_MS)
                if (fetched != null && WebOtaLogic.isValidFetchedPayload(relPath, fetched)) {
                    writeFileAtomic(cachedFile, fetched)
                    writeFileAtomic(verFile, versionParam.toByteArray(StandardCharsets.UTF_8))
                    prefs.edit().putLong(KEY_LAST_OTA_SYNC_AT, System.currentTimeMillis()).apply()
                    return buildResponse(mime, fetched)
                }
            }

            if (cachedFile.isFile) {
                readFileBytes(cachedFile)?.let { bytes ->
                    if (WebOtaLogic.isValidFetchedPayload(relPath, bytes)) {
                        return buildResponse(mime, bytes)
                    }
                }
            }
            return null
        }

        // index.html or unversioned asset: network-first with cache/APK fallback
        if (isOnline) {
            val remoteUrl = WebOtaLogic.buildRemoteUrl(relPath, null, System.currentTimeMillis())
            val fetched = fetchRemoteBytes(remoteUrl, CONNECT_TIMEOUT_MS, HTML_READ_TIMEOUT_MS)
            if (fetched != null && WebOtaLogic.isValidFetchedPayload(relPath, fetched)) {
                writeFileAtomic(cachedFile, fetched)
                if (isHtml) {
                    prefs.edit()
                        .putLong(KEY_LAST_OTA_SYNC_AT, System.currentTimeMillis())
                        .putInt(KEY_APK_VERSION_CODE, BuildConfig.VERSION_CODE)
                        .apply()
                }
                return buildResponse(mime, fetched)
            }
        }

        if (cachedFile.isFile) {
            readFileBytes(cachedFile)?.let { bytes ->
                if (WebOtaLogic.isValidFetchedPayload(relPath, bytes)) {
                    return buildResponse(mime, bytes)
                }
            }
        }
        return null
    }

    fun clearOtaCacheAndMarkReload() {
        deleteRecursive(cacheRoot)
        prefs.edit()
            .putLong(KEY_LAST_OTA_SYNC_AT, 0L)
            .putBoolean(KEY_FORCE_WEB_RELOAD, true)
            .apply()
    }

    fun consumeForceReloadFlag(): Boolean {
        val flag = prefs.getBoolean(KEY_FORCE_WEB_RELOAD, false)
        if (flag) {
            prefs.edit().putBoolean(KEY_FORCE_WEB_RELOAD, false).apply()
        }
        return flag
    }

    fun getLastOtaSyncAt(): Long = prefs.getLong(KEY_LAST_OTA_SYNC_AT, 0L)

    private fun buildResponse(mimeType: String, bytes: ByteArray): WebResourceResponse {
        val headers = mapOf(
            "Access-Control-Allow-Origin" to WebOtaLogic.ALLOWED_ORIGIN,
            "Cache-Control" to "no-store"
        )
        return WebResourceResponse(
            mimeType,
            "UTF-8",
            200,
            "OK",
            headers,
            ByteArrayInputStream(bytes)
        )
    }

    private fun fetchRemoteBytes(urlStr: String, connectTimeoutMs: Int, readTimeoutMs: Int): ByteArray? {
        var conn: HttpURLConnection? = null
        return try {
            conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = connectTimeoutMs
                readTimeout = readTimeoutMs
                useCaches = false
                setRequestProperty("Cache-Control", "no-cache")
                setRequestProperty("Pragma", "no-cache")
                setRequestProperty("User-Agent", "StudyOS-2027-Android-OTA/${BuildConfig.VERSION_NAME}")
            }
            if (conn.responseCode in 200..299) {
                conn.inputStream.use { it.readBytes() }
            } else {
                null
            }
        } catch (_: Exception) {
            null
        } finally {
            conn?.disconnect()
        }
    }

    private fun readFileBytes(file: File): ByteArray? {
        return try {
            file.readBytes()
        } catch (_: Exception) {
            null
        }
    }

    private fun writeFileAtomic(target: File, bytes: ByteArray) {
        try {
            target.parentFile?.mkdirs()
            val tmp = File(target.parentFile, "${target.name}.tmp")
            tmp.writeBytes(bytes)
            if (!tmp.renameTo(target)) {
                target.writeBytes(bytes)
                tmp.delete()
            }
        } catch (_: Exception) {
            // Keep running cleanly from existing cache/APK on IO failure
        }
    }

    private fun deleteRecursive(file: File) {
        if (!file.exists()) return
        if (file.isDirectory) {
            file.listFiles()?.forEach { child -> deleteRecursive(child) }
        }
        runCatching { file.delete() }
    }

    @Suppress("DEPRECATION")
    private fun getApkLastUpdateTime(): Long {
        return try {
            val pm = appContext.packageManager
            val info = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                pm.getPackageInfo(appContext.packageName, PackageManager.PackageInfoFlags.of(0))
            } else {
                pm.getPackageInfo(appContext.packageName, 0)
            }
            info.lastUpdateTime
        } catch (_: Exception) {
            0L
        }
    }

    companion object {
        private const val CACHE_DIR_NAME = "web_ota"
        private const val PREFS_NAME = "studyos_web_ota_prefs"
        private const val KEY_APK_VERSION_CODE = "apk_version_code"
        private const val KEY_LAST_OTA_SYNC_AT = "last_ota_sync_at"
        private const val KEY_FORCE_WEB_RELOAD = "force_web_reload"
        private const val CONNECT_TIMEOUT_MS = 3_500
        private const val HTML_READ_TIMEOUT_MS = 4_500
        private const val ASSET_READ_TIMEOUT_MS = 6_000
    }
}
