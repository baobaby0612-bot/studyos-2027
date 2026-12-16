package com.studyos2027.app.data

import android.content.Context
import android.content.SharedPreferences
import android.net.Uri
import android.util.Base64
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import org.json.JSONObject
import java.nio.charset.StandardCharsets

data class PairingCredentials(
    val uid: String,
    val email: String,
    val refreshToken: String,
    val apiKey: String,
    val projectId: String,
    val idToken: String = "",
    val idTokenExpiresAt: Long = 0L
) {
    val isValid: Boolean
        get() = uid.isNotBlank() && refreshToken.isNotBlank() && apiKey.isNotBlank() && projectId.isNotBlank()
}

object PairingPayloadParser {
    const val DEFAULT_PROJECT_ID = "studyos-2027-9e79b"

    fun parse(rawInput: String): PairingCredentials? {
        val trimmed = rawInput.trim()
        if (trimmed.isEmpty()) return null

        val candidatePayload = when {
            trimmed.startsWith("studyos://", ignoreCase = true) -> {
                try {
                    val uri = Uri.parse(trimmed)
                    uri.getQueryParameter("payload") ?: ""
                } catch (_: Exception) {
                    extractPayloadFromQuery(trimmed)
                }
            }
            trimmed.startsWith("{") -> trimmed
            else -> trimmed
        }.trim()

        if (candidatePayload.isEmpty()) return null

        val jsonStr = if (candidatePayload.startsWith("{")) {
            candidatePayload
        } else {
            decodeBase64UrlUtf8(candidatePayload) ?: return null
        }

        return try {
            val obj = JSONObject(jsonStr)
            val uid = obj.optString("uid", "").trim()
            val email = obj.optString("email", "").trim()
            val rt = obj.optString("rt", obj.optString("refreshToken", "")).trim()
            val apiKey = obj.optString("apiKey", "").trim()
            val projectId = obj.optString("projectId", DEFAULT_PROJECT_ID).trim().ifEmpty { DEFAULT_PROJECT_ID }
            if (uid.isEmpty() || rt.isEmpty() || apiKey.isEmpty()) return null
            PairingCredentials(
                uid = uid,
                email = email,
                refreshToken = rt,
                apiKey = apiKey,
                projectId = projectId
            )
        } catch (_: Exception) {
            null
        }
    }

    private fun extractPayloadFromQuery(raw: String): String {
        val idx = raw.indexOf("payload=")
        if (idx < 0) return ""
        val after = raw.substring(idx + 8)
        val end = after.indexOf('&').let { if (it < 0) after.length else it }
        return java.net.URLDecoder.decode(after.substring(0, end), "UTF-8")
    }

    private fun decodeBase64UrlUtf8(encoded: String): String? {
        return try {
            var normalized = encoded.replace('-', '+').replace('_', '/')
            val rem = normalized.length % 4
            if (rem != 0) normalized += "=".repeat(4 - rem)
            val bytes = Base64.decode(normalized, Base64.DEFAULT)
            String(bytes, StandardCharsets.UTF_8)
        } catch (_: Exception) {
            try {
                // Pure JVM fallback for unit tests if Base64 android stub isn't mocked
                val decoder = java.util.Base64.getUrlDecoder()
                String(decoder.decode(encoded), StandardCharsets.UTF_8)
            } catch (_: Exception) {
                null
            }
        }
    }
}

class SecureTokenStore(context: Context) {

    private val appContext = context.applicationContext

    private val prefs: SharedPreferences by lazy {
        try {
            val masterKey = MasterKey.Builder(appContext)
                .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
                .build()
            EncryptedSharedPreferences.create(
                appContext,
                PREFS_NAME,
                masterKey,
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
            )
        } catch (_: Exception) {
            // Emergency fallback only if device Keystore is broken
            appContext.getSharedPreferences("${PREFS_NAME}_fallback", Context.MODE_PRIVATE)
        }
    }

    fun getCredentials(): PairingCredentials? {
        val uid = prefs.getString(KEY_UID, "")?.trim().orEmpty()
        val rt = prefs.getString(KEY_REFRESH_TOKEN, "")?.trim().orEmpty()
        val apiKey = prefs.getString(KEY_API_KEY, "")?.trim().orEmpty()
        val projectId = prefs.getString(KEY_PROJECT_ID, "")?.trim().orEmpty()
        if (uid.isEmpty() || rt.isEmpty() || apiKey.isEmpty() || projectId.isEmpty()) return null
        return PairingCredentials(
            uid = uid,
            email = prefs.getString(KEY_EMAIL, "").orEmpty(),
            refreshToken = rt,
            apiKey = apiKey,
            projectId = projectId,
            idToken = prefs.getString(KEY_ID_TOKEN, "").orEmpty(),
            idTokenExpiresAt = prefs.getLong(KEY_ID_TOKEN_EXPIRES_AT, 0L)
        )
    }

    fun savePairing(creds: PairingCredentials) {
        prefs.edit()
            .putString(KEY_UID, creds.uid)
            .putString(KEY_EMAIL, creds.email)
            .putString(KEY_REFRESH_TOKEN, creds.refreshToken)
            .putString(KEY_API_KEY, creds.apiKey)
            .putString(KEY_PROJECT_ID, creds.projectId)
            .putString(KEY_ID_TOKEN, creds.idToken)
            .putLong(KEY_ID_TOKEN_EXPIRES_AT, creds.idTokenExpiresAt)
            .apply()
    }

    fun updateIdToken(idToken: String, expiresAtMillis: Long, rotatedRefreshToken: String? = null) {
        val editor = prefs.edit()
            .putString(KEY_ID_TOKEN, idToken)
            .putLong(KEY_ID_TOKEN_EXPIRES_AT, expiresAtMillis)
        if (!rotatedRefreshToken.isNullOrBlank()) {
            editor.putString(KEY_REFRESH_TOKEN, rotatedRefreshToken.trim())
        }
        editor.apply()
    }

    fun clear() {
        prefs.edit().clear().apply()
    }

    fun parsePairingPayload(rawUriOrBase64: String): PairingCredentials? {
        return PairingPayloadParser.parse(rawUriOrBase64)
    }

    companion object {
        private const val PREFS_NAME = "studyos_secure_tokens_v1"
        private const val KEY_UID = "uid"
        private const val KEY_EMAIL = "email"
        private const val KEY_REFRESH_TOKEN = "refresh_token"
        private const val KEY_API_KEY = "api_key"
        private const val KEY_PROJECT_ID = "project_id"
        private const val KEY_ID_TOKEN = "id_token"
        private const val KEY_ID_TOKEN_EXPIRES_AT = "id_token_expires_at"
    }
}
