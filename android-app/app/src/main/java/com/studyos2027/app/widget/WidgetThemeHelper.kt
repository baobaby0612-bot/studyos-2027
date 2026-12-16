package com.studyos2027.app.widget

import android.content.Context
import android.graphics.Color
import androidx.core.content.ContextCompat
import com.studyos2027.app.R
import com.studyos2027.app.data.WidgetThemeId

data class ResolvedWidgetTheme(
    val themeId: WidgetThemeId,
    val bgDrawableRes: Int,
    val accentCircleDrawableRes: Int,
    val navBtnDrawableRes: Int,
    val chipActiveDrawableRes: Int,
    val chipInactiveDrawableRes: Int,
    val dividerColor: Int,
    val textPrimaryColor: Int,
    val textMutedColor: Int,
    val accentColor: Int,
    val onAccentColor: Int,
    val overflowPillColor: Int
)

object WidgetThemeHelper {

    fun resolve(context: Context, themeId: WidgetThemeId): ResolvedWidgetTheme {
        return when (themeId) {
            WidgetThemeId.DARK_PASTEL -> ResolvedWidgetTheme(
                themeId = themeId,
                bgDrawableRes = R.drawable.widget_bg_theme_dark_pastel,
                accentCircleDrawableRes = R.drawable.widget_accent_circle_dark_pastel,
                navBtnDrawableRes = R.drawable.widget_nav_btn_dark_pastel,
                chipActiveDrawableRes = R.drawable.widget_chip_active_dark_pastel,
                chipInactiveDrawableRes = R.drawable.widget_chip_inactive_dark_pastel,
                dividerColor = Color.parseColor("#2A2D3A"),
                textPrimaryColor = Color.parseColor("#F3F4F8"),
                textMutedColor = Color.parseColor("#9CA3B4"),
                accentColor = Color.parseColor("#9F85F7"),
                onAccentColor = Color.parseColor("#111216"),
                overflowPillColor = Color.parseColor("#2B2F3E")
            )
            WidgetThemeId.FOREST_DARK -> ResolvedWidgetTheme(
                themeId = themeId,
                bgDrawableRes = R.drawable.widget_bg_theme_forest_dark,
                accentCircleDrawableRes = R.drawable.widget_accent_circle_forest_dark,
                navBtnDrawableRes = R.drawable.widget_nav_btn_forest_dark,
                chipActiveDrawableRes = R.drawable.widget_chip_active_forest_dark,
                chipInactiveDrawableRes = R.drawable.widget_chip_inactive_forest_dark,
                dividerColor = Color.parseColor("#2D4A31"),
                textPrimaryColor = Color.parseColor("#EDF5EE"),
                textMutedColor = Color.parseColor("#9BB8A0"),
                accentColor = Color.parseColor("#F7A9BC"),
                onAccentColor = Color.parseColor("#1B2A1E"),
                overflowPillColor = Color.parseColor("#26432B")
            )
            WidgetThemeId.MATERIAL_YOU -> ResolvedWidgetTheme(
                themeId = themeId,
                bgDrawableRes = R.drawable.widget_bg_theme_material_you,
                accentCircleDrawableRes = R.drawable.widget_accent_circle_material_you,
                navBtnDrawableRes = R.drawable.widget_nav_btn_material_you,
                chipActiveDrawableRes = R.drawable.widget_chip_active_material_you,
                chipInactiveDrawableRes = R.drawable.widget_chip_inactive_material_you,
                dividerColor = resolveColorSafe(context, R.color.widget_you_divider, "#2A2D3A"),
                textPrimaryColor = resolveColorSafe(context, R.color.widget_you_text_primary, "#F3F4F8"),
                textMutedColor = resolveColorSafe(context, R.color.widget_you_text_muted, "#9CA3B4"),
                accentColor = resolveColorSafe(context, R.color.widget_you_accent, "#9F85F7"),
                onAccentColor = resolveColorSafe(context, R.color.widget_you_on_accent, "#111216"),
                overflowPillColor = resolveColorSafe(context, R.color.widget_you_surface_elevated, "#22242E")
            )
        }
    }

    private fun resolveColorSafe(context: Context, resId: Int, fallbackHex: String): Int {
        return try {
            ContextCompat.getColor(context, resId)
        } catch (_: Exception) {
            Color.parseColor(fallbackHex)
        }
    }
}
