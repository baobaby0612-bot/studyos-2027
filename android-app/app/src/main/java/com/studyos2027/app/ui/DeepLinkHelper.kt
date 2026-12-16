package com.studyos2027.app.ui

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import androidx.browser.customtabs.CustomTabColorSchemeParams
import androidx.browser.customtabs.CustomTabsIntent

object DeepLinkHelper {
    const val BASE_WEB_URL = "https://baobaby0612-bot.github.io/studyos-2027/"
    const val EXTRA_WEB_PATH = "extra_web_path"

    fun buildWebUrl(relativePath: String = ""): String {
        val clean = relativePath.trim().trimStart('/')
        return if (clean.isEmpty()) BASE_WEB_URL else BASE_WEB_URL + clean
    }

    fun openWebInCustomTabs(context: Context, relativePath: String = "") {
        openExternalUrlInCustomTabs(context, buildWebUrl(relativePath))
    }

    fun openExternalUrlInCustomTabs(context: Context, fullUrl: String) {
        val trimmed = fullUrl.trim()
        if (!trimmed.startsWith("http://", ignoreCase = true) &&
            !trimmed.startsWith("https://", ignoreCase = true)
        ) {
            return
        }
        val uri = Uri.parse(trimmed)
        val darkColors = CustomTabColorSchemeParams.Builder()
            .setToolbarColor(Color.parseColor("#16171D"))
            .setSecondaryToolbarColor(Color.parseColor("#1C1D24"))
            .setNavigationBarColor(Color.parseColor("#111216"))
            .build()

        val customTabsIntent = CustomTabsIntent.Builder()
            .setDefaultColorSchemeParams(darkColors)
            .setColorScheme(CustomTabsIntent.COLOR_SCHEME_DARK)
            .setShowTitle(true)
            .setUrlBarHidingEnabled(true)
            .build()

        if (context !is android.app.Activity) {
            customTabsIntent.intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }

        try {
            customTabsIntent.launchUrl(context, uri)
        } catch (_: Exception) {
            val fallback = Intent(Intent.ACTION_VIEW, uri).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            try {
                context.startActivity(fallback)
            } catch (_: Exception) {
            }
        }
    }

    fun createWebPendingIntent(context: Context, requestCode: Int, relativePath: String): PendingIntent {
        val intent = Intent(context, MainActivity::class.java).apply {
            putExtra(EXTRA_WEB_PATH, relativePath)
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        return PendingIntent.getActivity(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    fun createFillInWebIntent(relativePath: String): Intent {
        return Intent().apply {
            putExtra(EXTRA_WEB_PATH, relativePath)
        }
    }
}
