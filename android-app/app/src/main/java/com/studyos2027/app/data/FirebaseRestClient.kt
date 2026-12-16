package com.studyos2027.app.data

import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.nio.charset.StandardCharsets

sealed class SnapshotFetchResult {
    data class Success(val data: JSONObject) : SnapshotFetchResult()
    object NotFound : SnapshotFetchResult()
    data class Error(val message: String, val code: Int = -1) : SnapshotFetchResult()
}

sealed class ActionsPushResult {
    object Success : ActionsPushResult()
    data class Error(val message: String, val code: Int = -1) : ActionsPushResult()
}

sealed class DocFetchResult {
    data class Success(val data: JSONObject, val updateTime: String = "") : DocFetchResult()
    object NotFound : DocFetchResult()
    data class Error(val message: String, val code: Int = -1) : DocFetchResult()
}

sealed class DocPushResult {
    object Success : DocPushResult()
    data class Error(val message: String, val code: Int = -1) : DocPushResult()
}

class FirebaseRestClient(private val tokenStore: SecureTokenStore) {

    fun refreshIdToken(creds: PairingCredentials, forceRefresh: Boolean = false): Result<PairingCredentials> {
        val now = System.currentTimeMillis()
        if (!forceRefresh && creds.idToken.isNotBlank() && creds.idTokenExpiresAt > now + 60_000L) {
            return Result.success(creds)
        }

        return try {
            val endpoint = "https://securetoken.googleapis.com/v1/token?key=${URLEncoder.encode(creds.apiKey, "UTF-8")}"
            val conn = (URL(endpoint).openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = TIMEOUT_MS
                readTimeout = TIMEOUT_MS
                doOutput = true
                setRequestProperty("Content-Type", "application/x-www-form-urlencoded")
                setRequestProperty("Referer", REFERER_ORIGIN)
                setRequestProperty("X-Client-Version", CLIENT_VERSION)
            }

            val body = "grant_type=refresh_token&refresh_token=${URLEncoder.encode(creds.refreshToken, "UTF-8")}"
            OutputStreamWriter(conn.outputStream, StandardCharsets.UTF_8).use { it.write(body) }

            val code = conn.responseCode
            val rawResp = readResponseBody(conn, code)
            if (code !in 200..299) {
                return Result.failure(IllegalStateException("Lỗi làm mới token ($code): ${extractErrorMessage(rawResp)}"))
            }

            val json = JSONObject(rawResp)
            val newIdToken = json.optString("id_token", json.optString("access_token", "")).trim()
            val expiresInSec = json.optString("expires_in", "3600").toLongOrNull() ?: 3600L
            val newRefreshToken = json.optString("refresh_token", "").trim()
            if (newIdToken.isEmpty()) {
                return Result.failure(IllegalStateException("Phản hồi token không hợp lệ"))
            }

            val expiresAt = System.currentTimeMillis() + (expiresInSec - 60L).coerceAtLeast(60L) * 1000L
            val effectiveRt = if (newRefreshToken.isNotEmpty()) newRefreshToken else creds.refreshToken
            tokenStore.updateIdToken(newIdToken, expiresAt, effectiveRt)

            Result.success(
                creds.copy(
                    refreshToken = effectiveRt,
                    idToken = newIdToken,
                    idTokenExpiresAt = expiresAt
                )
            )
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    fun fetchDoc(section: String): DocFetchResult {
        val cleanSection = section.trim()
        if (cleanSection.isEmpty()) {
            return DocFetchResult.Error("Tên document không hợp lệ")
        }
        val initialCreds = tokenStore.getCredentials()
            ?: return DocFetchResult.Error("Chưa kết nối tài khoản StudyOS")

        var authCreds = refreshIdToken(initialCreds, forceRefresh = false).getOrElse { err ->
            return DocFetchResult.Error(err.message ?: "Không thể làm mới phiên đăng nhập")
        }

        for (attempt in 0..1) {
            val urlStr = buildDocUrl(authCreds, cleanSection)
            try {
                val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = TIMEOUT_MS
                    readTimeout = TIMEOUT_MS
                    setRequestProperty("Authorization", "Bearer ${authCreds.idToken}")
                    setRequestProperty("Referer", REFERER_ORIGIN)
                    setRequestProperty("X-Client-Version", CLIENT_VERSION)
                }

                val code = conn.responseCode
                val body = readResponseBody(conn, code)

                if (code == 401 && attempt == 0) {
                    authCreds = refreshIdToken(authCreds, forceRefresh = true).getOrElse { err ->
                        return DocFetchResult.Error(err.message ?: "Hết hạn phiên đăng nhập", 401)
                    }
                    continue
                }

                if (code == 404) {
                    return DocFetchResult.NotFound
                }

                if (code !in 200..299) {
                    return DocFetchResult.Error("Lỗi tải $cleanSection ($code): ${extractErrorMessage(body)}", code)
                }

                val docJson = JSONObject(body)
                val updateTime = docJson.optString("updateTime", "").trim()
                val converted = FirestoreValueConverter.fromFirestoreDocument(docJson)
                return DocFetchResult.Success(converted, updateTime)
            } catch (e: Exception) {
                if (attempt == 1) {
                    return DocFetchResult.Error("Lỗi mạng khi tải $cleanSection: ${e.message ?: "Không thể kết nối"}")
                }
            }
        }
        return DocFetchResult.Error("Không thể tải document $cleanSection")
    }

    fun patchDoc(section: String, payload: JSONObject): DocPushResult {
        val cleanSection = section.trim()
        if (cleanSection.isEmpty()) {
            return DocPushResult.Error("Tên document không hợp lệ")
        }
        val initialCreds = tokenStore.getCredentials()
            ?: return DocPushResult.Error("Chưa kết nối tài khoản StudyOS")

        var authCreds = refreshIdToken(initialCreds, forceRefresh = false).getOrElse { err ->
            return DocPushResult.Error(err.message ?: "Không thể làm mới phiên đăng nhập")
        }

        val firestoreDoc = FirestoreValueConverter.toFirestoreFields(payload).toString()
        val byteSize = firestoreDoc.toByteArray(StandardCharsets.UTF_8).size
        if (byteSize > MAX_PATCH_BYTES) {
            safeLogWarn("Document $cleanSection kích thước ${byteSize / 1024} KB vượt ngưỡng an toàn ${MAX_PATCH_BYTES / 1024} KB")
        }

        for (attempt in 0..1) {
            val urlStr = buildDocUrl(authCreds, cleanSection)
            try {
                val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                    requestMethod = "PATCH"
                    connectTimeout = TIMEOUT_MS
                    readTimeout = TIMEOUT_MS
                    doOutput = true
                    setRequestProperty("Authorization", "Bearer ${authCreds.idToken}")
                    setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                    setRequestProperty("Referer", REFERER_ORIGIN)
                    setRequestProperty("X-Client-Version", CLIENT_VERSION)
                }

                OutputStreamWriter(conn.outputStream, StandardCharsets.UTF_8).use { it.write(firestoreDoc) }

                val code = conn.responseCode
                val body = readResponseBody(conn, code)

                if (code == 401 && attempt == 0) {
                    authCreds = refreshIdToken(authCreds, forceRefresh = true).getOrElse { err ->
                        return DocPushResult.Error(err.message ?: "Hết hạn phiên đăng nhập", 401)
                    }
                    continue
                }

                if (code !in 200..299) {
                    return DocPushResult.Error("Lỗi lưu $cleanSection ($code): ${extractErrorMessage(body)}", code)
                }
                return DocPushResult.Success
            } catch (e: Exception) {
                if (attempt == 1) {
                    return DocPushResult.Error("Lỗi mạng khi lưu $cleanSection: ${e.message ?: "Unknown"}")
                }
            }
        }
        return DocPushResult.Error("Không thể lưu document $cleanSection")
    }

    fun fetchWidgetSnapshot(): SnapshotFetchResult {
        return when (val res = fetchDoc("widget_snapshot")) {
            is DocFetchResult.Success -> SnapshotFetchResult.Success(res.data)
            is DocFetchResult.NotFound -> SnapshotFetchResult.NotFound
            is DocFetchResult.Error -> SnapshotFetchResult.Error(res.message, res.code)
        }
    }

    fun pushWidgetActions(actionsPayload: JSONObject): ActionsPushResult {
        return when (val res = patchDoc("widget_actions", actionsPayload)) {
            is DocPushResult.Success -> ActionsPushResult.Success
            is DocPushResult.Error -> ActionsPushResult.Error(res.message, res.code)
        }
    }

    private fun buildDocUrl(creds: PairingCredentials, docName: String): String {
        return "https://firestore.googleapis.com/v1/projects/${creds.projectId}/databases/(default)/documents/users/${creds.uid}/studyos/$docName"
    }

    private fun readResponseBody(conn: HttpURLConnection, code: Int): String {
        val stream = if (code in 200..299) conn.inputStream else (conn.errorStream ?: conn.inputStream)
        if (stream == null) return ""
        return BufferedReader(InputStreamReader(stream, StandardCharsets.UTF_8)).use { it.readText() }
    }

    private fun extractErrorMessage(raw: String): String {
        if (raw.isBlank()) return "Không rõ nguyên nhân"
        return try {
            val obj = JSONObject(raw)
            obj.optJSONObject("error")?.optString("message") ?: raw.take(120)
        } catch (_: Exception) {
            raw.take(120)
        }
    }

    private fun safeLogWarn(msg: String) {
        try {
            android.util.Log.w("FirebaseRestClient", msg)
        } catch (_: Throwable) {
        }
    }

    companion object {
        const val REFERER_ORIGIN = "https://baobaby0612-bot.github.io/"
        const val CLIENT_VERSION = "StudyOS-Android/1.1"
        const val MAX_PATCH_BYTES = 800 * 1024
        private const val TIMEOUT_MS = 15_000
    }
}
