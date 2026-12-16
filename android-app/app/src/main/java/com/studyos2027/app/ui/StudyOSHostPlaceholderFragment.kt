package com.studyos2027.app.ui

import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.TextView
import androidx.fragment.app.Fragment
import com.google.android.material.button.MaterialButton
import com.google.android.material.card.MaterialCardView
import com.studyos2027.app.R

/**
 * Tab chờ cho Phase 5 (StudyOSWebFragment chạy WebViewAssetLoader offline-first).
 * Trong Phase 4, các lối tắt mở StudyOS Web trực tiếp qua Chrome Custom Tabs.
 */
class StudyOSHostPlaceholderFragment : Fragment() {

    private var pendingTargetCard: MaterialCardView? = null
    private var pendingTargetLabel: TextView? = null
    private var pendingTargetBtn: MaterialButton? = null
    private var pendingWebPath: String = ""

    override fun onCreateView(
        inflater: LayoutInflater,
        container: ViewGroup?,
        savedInstanceState: Bundle?
    ): View {
        return inflater.inflate(R.layout.fragment_studyos_placeholder, container, false)
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)
        pendingTargetCard = view.findViewById(R.id.card_studyos_pending_target)
        pendingTargetLabel = view.findViewById(R.id.tv_studyos_pending_label)
        pendingTargetBtn = view.findViewById(R.id.btn_studyos_open_pending)

        view.findViewById<View>(R.id.card_mod_mastery).setOnClickListener {
            openModule("?tab=mastery")
        }
        view.findViewById<View>(R.id.card_mod_focus).setOnClickListener {
            openModule("?tab=pomodoro")
        }
        view.findViewById<View>(R.id.card_mod_analytics).setOnClickListener {
            openModule("?tab=analytics")
        }
        view.findViewById<View>(R.id.card_mod_journal).setOnClickListener {
            openModule("?tab=journal")
        }
        view.findViewById<View>(R.id.card_mod_finance).setOnClickListener {
            openModule("?tab=finance")
        }
        view.findViewById<View>(R.id.card_mod_tens).setOnClickListener {
            openModule("?tab=calendar")
        }
        view.findViewById<MaterialButton>(R.id.btn_open_studyos_web_full).setOnClickListener {
            openModule("")
        }
        pendingTargetBtn?.setOnClickListener {
            openModule(pendingWebPath)
        }

        refreshPendingBanner()
    }

    fun setPendingWebPath(path: String?) {
        pendingWebPath = path?.trim().orEmpty()
        if (isAdded) refreshPendingBanner()
    }

    private fun refreshPendingBanner() {
        val card = pendingTargetCard ?: return
        if (pendingWebPath.isEmpty()) {
            card.visibility = View.GONE
            return
        }
        card.visibility = View.VISIBLE
        val friendly = when {
            pendingWebPath.contains("journal") -> "📔 Nhật ký cuối ngày ($pendingWebPath)"
            pendingWebPath.contains("pomodoro") -> "⏱ Focus & Thi thật ($pendingWebPath)"
            pendingWebPath.contains("mastery") -> "🌳 Chuyên đề & Luyện đề"
            else -> "Lối tắt: $pendingWebPath"
        }
        pendingTargetLabel?.text = "Đích đến đã chọn: $friendly"
    }

    private fun openModule(path: String) {
        DeepLinkHelper.openWebInCustomTabs(requireContext(), path)
    }
}
