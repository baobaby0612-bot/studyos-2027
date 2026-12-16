package com.studyos2027.app.ui

import android.annotation.SuppressLint
import android.appwidget.AppWidgetManager
import android.content.ActivityNotFoundException
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.fragment.app.Fragment
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import androidx.webkit.WebViewAssetLoader
import com.studyos2027.app.R
import com.studyos2027.app.data.AppSyncBus
import com.studyos2027.app.data.SecureTokenStore
import com.studyos2027.app.data.SnapshotRepository
import com.studyos2027.app.widget.DashboardWidgetProvider
import com.studyos2027.app.widget.TodayGoalsWidgetProvider
import com.studyos2027.app.widget.TodayScheduleWidgetProvider
import com.studyos2027.app.widget.WeekScheduleWidgetProvider
import kotlinx.coroutines.launch
import java.io.ByteArrayInputStream
import java.net.HttpURLConnection
import java.net.URL
import java.nio.charset.StandardCharsets
import java.util.concurrent.ConcurrentHashMap

class StudyOSWebFragment : Fragment() {

    private lateinit var repo: SnapshotRepository
    private lateinit var tokenStore: SecureTokenStore
    private lateinit var assetLoader: WebViewAssetLoader
    private lateinit var bridge: NativeWebBridge

    private var webView: WebView? = null
    private lateinit var progressBar: ProgressBar
    private lateinit var chipMastery: TextView
    private lateinit var chipFocus: TextView
    private lateinit var chipAnalytics: TextView
    private lateinit var chipJournal: TextView
    private lateinit var chipFinance: TextView
    private lateinit var chipTens: TextView
    private lateinit var btnReload: TextView

    private var pendingWebPath: String = ""
    private var initialRequestedPath: String = ""
    private var isPageLoaded: Boolean = false
    private var activeModuleKey: String = "mastery"
    private var lastSyncedCalAt: Long = 0L

    private var pendingFileCallback: ValueCallback<Array<Uri>>? = null
    private val googleFontsCssCache = ConcurrentHashMap<String, ByteArray>()

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val callback = pendingFileCallback
        pendingFileCallback = null
        if (callback == null) return@registerForActivityResult

        var uris = WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data)
        if (uris == null && result.resultCode == android.app.Activity.RESULT_OK) {
            result.data?.data?.let { single -> uris = arrayOf(single) }
        }
        callback.onReceiveValue(uris)
    }

    private val backCallback = object : OnBackPressedCallback(false) {
        override fun handleOnBackPressed() {
            val wv = webView
            if (wv == null || !isPageLoaded) {
                (activity as? MainActivity)?.openTodayTab()
                return
            }
            val closeModalJs = """
                (function() {
                  var c = document.getElementById('modal-confirm');
                  if (c && !c.classList.contains('hidden')) {
                    var cancelBtn = document.getElementById('btn-confirm-cancel');
                    if (cancelBtn) cancelBtn.click(); else c.classList.add('hidden');
                    return 'closed_confirm';
                  }
                  if (window.StudyOSModalStack && typeof window.StudyOSModalStack.getTopModal === 'function') {
                    var top = window.StudyOSModalStack.getTopModal();
                    if (top) {
                      window.StudyOSModalStack.closeModalElement(top);
                      return 'closed_modal';
                    }
                  }
                  if (document.body && document.body.classList.contains('mobile-menu-open')) {
                    document.body.classList.remove('mobile-menu-open');
                    return 'closed_drawer';
                  }
                  return 'none';
                })();
            """.trimIndent()
            wv.evaluateJavascript(closeModalJs) { rawResult ->
                if (!isAdded) return@evaluateJavascript
                if (rawResult == null || rawResult.contains("none")) {
                    if (wv.canGoBack()) {
                        wv.goBack()
                    } else {
                        (activity as? MainActivity)?.openTodayTab()
                    }
                }
            }
        }
    }

    override fun onCreateView(
        inflater: LayoutInflater,
        container: ViewGroup?,
        savedInstanceState: Bundle?
    ): View {
        return inflater.inflate(R.layout.fragment_studyos_web, container, false)
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)
        val ctx = requireContext()
        val appCtx = ctx.applicationContext
        repo = SnapshotRepository(appCtx)
        tokenStore = SecureTokenStore(appCtx)
        assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(appCtx))
            .build()

        bindViews(view)
        setupToolbarListeners()
        setupWebView(appCtx)
        requireActivity().onBackPressedDispatcher.addCallback(viewLifecycleOwner, backCallback)
        backCallback.isEnabled = !isHidden
        observeNativeSyncBus()

        val initialTarget = if (pendingWebPath.isNotEmpty()) pendingWebPath else "?tab=mastery"
        initialRequestedPath = initialTarget
        updateChipSelectionFromPath(initialTarget)
        loadAssetUrl(initialTarget)
    }

    override fun onResume() {
        super.onResume()
        backCallback.isEnabled = isAdded && !isHidden
        if (isAdded && !isHidden && isPageLoaded) {
            pushLatestAuthAndCalendarToWeb()
        }
    }

    override fun onHiddenChanged(hidden: Boolean) {
        super.onHiddenChanged(hidden)
        backCallback.isEnabled = isAdded && !hidden
        if (!hidden && isAdded && isPageLoaded) {
            pushLatestAuthAndCalendarToWeb()
        }
    }

    override fun onDestroyView() {
        pendingFileCallback?.onReceiveValue(null)
        pendingFileCallback = null
        webView?.let { wv ->
            wv.stopLoading()
            wv.removeJavascriptInterface("StudyOSNativeBridge")
            (wv.parent as? ViewGroup)?.removeView(wv)
            wv.destroy()
        }
        webView = null
        isPageLoaded = false
        super.onDestroyView()
    }

    fun setPendingWebPath(path: String?) {
        val clean = path?.trim().orEmpty()
        pendingWebPath = clean
        if (!isAdded || !isPageLoaded || clean.isEmpty()) return
        applyRouteInWebView(clean)
        pendingWebPath = ""
    }

    private fun bindViews(root: View) {
        progressBar = root.findViewById(R.id.pb_web_loading)
        chipMastery = root.findViewById(R.id.chip_web_mastery)
        chipFocus = root.findViewById(R.id.chip_web_focus)
        chipAnalytics = root.findViewById(R.id.chip_web_analytics)
        chipJournal = root.findViewById(R.id.chip_web_journal)
        chipFinance = root.findViewById(R.id.chip_web_finance)
        chipTens = root.findViewById(R.id.chip_web_tens)
        btnReload = root.findViewById(R.id.btn_web_reload)
        webView = root.findViewById(R.id.studyos_webview)
    }

    private fun setupToolbarListeners() {
        chipMastery.setOnClickListener { openModuleTab("mastery") }
        chipFocus.setOnClickListener { openModuleTab("pomodoro") }
        chipAnalytics.setOnClickListener { openModuleTab("analytics") }
        chipJournal.setOnClickListener { openModuleTab("journal") }
        chipFinance.setOnClickListener { openModuleTab("finance") }
        chipTens.setOnClickListener { openTenschoolModal() }
        btnReload.setOnClickListener {
            isPageLoaded = false
            val target = if (activeModuleKey == "tens") "?tab=calendar" else "?tab=$activeModuleKey"
            initialRequestedPath = target
            loadAssetUrl(target)
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun setupWebView(appCtx: Context) {
        val wv = webView ?: return
        wv.setBackgroundColor(ContextCompat.getColor(appCtx, R.color.studyos_bg_root))

        wv.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = false
            allowContentAccess = true
            mediaPlaybackRequiresUserGesture = false
            useWideViewPort = true
            loadWithOverviewMode = true
            builtInZoomControls = false
            displayZoomControls = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            userAgentString = "$userAgentString StudyOSAndroidApp/2.0"
        }

        bridge = NativeWebBridge(
            context = appCtx,
            scope = viewLifecycleOwner.lifecycleScope,
            onEvaluateJs = { script ->
                if (isAdded && webView != null) {
                    webView?.evaluateJavascript(script, null)
                }
            },
            onOpenNativeTab = { tab ->
                val act = activity as? MainActivity ?: return@NativeWebBridge
                when (tab.lowercase()) {
                    "calendar" -> act.openCalendarTab()
                    "settings" -> act.openSettingsTab()
                    else -> act.openTodayTab()
                }
            },
            onPinWidget = { type ->
                pinWidgetByType(type)
            },
            onOpenExternalUrl = { url ->
                if (isAdded) {
                    DeepLinkHelper.openExternalUrlInCustomTabs(requireContext(), url)
                }
            }
        )
        wv.addJavascriptInterface(bridge, "StudyOSNativeBridge")

        wv.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView?,
                request: WebResourceRequest?
            ): WebResourceResponse? {
                val uri = request?.url ?: return null
                val urlStr = uri.toString()
                val host = uri.host.orEmpty().lowercase()

                if (host == ASSET_HOST) {
                    return assetLoader.shouldInterceptRequest(uri)
                }

                if (urlStr.contains("cdn.jsdelivr.net/npm/chart.js", ignoreCase = true)) {
                    return try {
                        val stream = appCtx.assets.open("vendor/chart.umd.min.js")
                        WebResourceResponse("application/javascript", "UTF-8", stream)
                    } catch (_: Exception) {
                        emptyResponse("application/javascript", "")
                    }
                }

                if (host == "fonts.googleapis.com") {
                    return fetchGoogleFontsCssFailSoft(appCtx, urlStr)
                }

                if (host == "fonts.gstatic.com" && !isNetworkAvailable(appCtx)) {
                    return emptyResponse("font/woff2", "")
                }

                if (host == "www.gstatic.com" && urlStr.contains("/firebasejs/", ignoreCase = true)) {
                    return emptyResponse("application/javascript", "")
                }

                return super.shouldInterceptRequest(view, request)
            }

            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val req = request ?: return false
                if (!req.isForMainFrame) return false
                val uri = req.url ?: return false
                val host = uri.host.orEmpty().lowercase()
                if (host == ASSET_HOST) return false

                val scheme = uri.scheme.orEmpty().lowercase()
                if (scheme == "studyos") {
                    try {
                        startActivity(Intent(Intent.ACTION_VIEW, uri))
                    } catch (_: Exception) {
                    }
                    return true
                }

                if (scheme == "http" || scheme == "https") {
                    if (isAdded) {
                        DeepLinkHelper.openExternalUrlInCustomTabs(requireContext(), uri.toString())
                    }
                    return true
                }
                return true
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                if (!isAdded) return
                isPageLoaded = true
                progressBar.visibility = View.GONE
                lastSyncedCalAt = repo.getCalendarDocumentStore().getCalendarUpdatedAt()

                if (pendingWebPath.isNotEmpty() && pendingWebPath != initialRequestedPath) {
                    applyRouteInWebView(pendingWebPath)
                }
                pendingWebPath = ""
            }
        }

        wv.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                if (!isAdded) return
                if (newProgress in 1..99) {
                    progressBar.visibility = View.VISIBLE
                    progressBar.progress = newProgress
                } else {
                    progressBar.visibility = View.GONE
                }
            }

            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                pendingFileCallback?.onReceiveValue(null)
                pendingFileCallback = filePathCallback
                if (filePathCallback == null) return false

                val intent = try {
                    fileChooserParams?.createIntent() ?: createFallbackChooserIntent()
                } catch (_: Exception) {
                    createFallbackChooserIntent()
                }
                return try {
                    fileChooserLauncher.launch(intent)
                    true
                } catch (_: ActivityNotFoundException) {
                    try {
                        fileChooserLauncher.launch(createFallbackChooserIntent())
                        true
                    } catch (_: Exception) {
                        pendingFileCallback = null
                        filePathCallback.onReceiveValue(null)
                        false
                    }
                }
            }
        }
    }

    private fun createFallbackChooserIntent(): Intent {
        return Intent(Intent.ACTION_GET_CONTENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "*/*"
        }
    }

    private fun loadAssetUrl(pathOrQuery: String) {
        val clean = pathOrQuery.trim()
        val query = when {
            clean.isEmpty() -> ""
            clean.startsWith("?") -> clean
            else -> "?${clean.trimStart('/')}"
        }
        webView?.loadUrl("$BASE_ASSET_URL$query")
    }

    private fun openModuleTab(tabKey: String) {
        updateChipSelection(tabKey)
        if (!isPageLoaded) {
            pendingWebPath = "?tab=$tabKey"
            return
        }
        val quotedTab = NativeWebBridgeCodec.quoteJsString(tabKey)
        webView?.evaluateJavascript(
            "window.switchTab && window.switchTab($quotedTab);",
            null
        )
    }

    private fun openTenschoolModal() {
        updateChipSelection("tens")
        if (!isPageLoaded) {
            pendingWebPath = "?tab=calendar"
            return
        }
        val script = """
            (function() {
              if (window.StudyOSTenschool && typeof window.StudyOSTenschool.openModal === 'function') {
                window.StudyOSTenschool.openModal();
                return;
              }
              var btn = document.getElementById('btn-open-tenschool-timetable');
              if (btn) btn.click();
            })();
        """.trimIndent()
        webView?.evaluateJavascript(script, null)
    }

    private fun applyRouteInWebView(rawPath: String) {
        updateChipSelectionFromPath(rawPath)
        val quoted = NativeWebBridgeCodec.quoteJsString(rawPath)
        val script = """
            (function() {
              if (typeof window.__applyStudyOSRoute === 'function') {
                window.__applyStudyOSRoute($quoted);
                return;
              }
              var q = String($quoted || '').replace(/^\?/, '');
              var params = new URLSearchParams(q);
              var tab = (params.get('tab') || '').trim().toLowerCase();
              if (tab && typeof window.switchTab === 'function') {
                window.switchTab(tab);
              }
            })();
        """.trimIndent()
        webView?.evaluateJavascript(script, null)
    }

    private fun updateChipSelectionFromPath(rawPath: String) {
        val lower = rawPath.lowercase()
        val key = when {
            lower.contains("tab=pomodoro") -> "pomodoro"
            lower.contains("tab=analytics") -> "analytics"
            lower.contains("tab=journal") -> "journal"
            lower.contains("tab=finance") -> "finance"
            else -> "mastery"
        }
        updateChipSelection(key)
    }

    private fun updateChipSelection(key: String) {
        activeModuleKey = key
        val ctx = context ?: return
        val selectedTextColor = ContextCompat.getColor(ctx, R.color.studyos_accent)
        val normalTextColor = ContextCompat.getColor(ctx, R.color.studyos_text_primary)
        val mapping = listOf(
            "mastery" to chipMastery,
            "pomodoro" to chipFocus,
            "analytics" to chipAnalytics,
            "journal" to chipJournal,
            "finance" to chipFinance,
            "tens" to chipTens
        )
        for ((chipKey, view) in mapping) {
            val active = chipKey == key
            view.setBackgroundResource(if (active) R.drawable.popup_pill_selected else R.drawable.popup_pill_outline)
            view.setTextColor(if (active) selectedTextColor else normalTextColor)
        }
    }

    private fun observeNativeSyncBus() {
        viewLifecycleOwner.lifecycleScope.launch {
            viewLifecycleOwner.repeatOnLifecycle(Lifecycle.State.STARTED) {
                AppSyncBus.nativeOriginEvents.collect {
                    if (isAdded && isPageLoaded) {
                        pushLatestAuthAndCalendarToWeb()
                    }
                }
            }
        }
    }

    private fun pushLatestAuthAndCalendarToWeb() {
        val wv = webView ?: return
        val authJson = NativeWebBridgeCodec.buildAuthInfoJson(tokenStore.getCredentials())
        val quotedAuth = NativeWebBridgeCodec.quoteJsString(authJson)
        wv.evaluateJavascript(
            "window.__onStudyOSNativeAuthChanged && window.__onStudyOSNativeAuthChanged($quotedAuth);",
            null
        )

        val calStore = repo.getCalendarDocumentStore()
        val calAt = calStore.getCalendarUpdatedAt()
        val calJson = calStore.loadCalendarJson()
        if (calJson != null && calAt > lastSyncedCalAt) {
            lastSyncedCalAt = calAt
            val quotedCal = NativeWebBridgeCodec.quoteJsString(calJson.toString())
            wv.evaluateJavascript(
                "window.__onStudyOSNativeCalendarUpdated && window.__onStudyOSNativeCalendarUpdated($quotedCal);",
                null
            )
        }
    }

    private fun pinWidgetByType(type: String) {
        val ctx = context ?: return
        val (providerClass, label) = when (type.lowercase()) {
            "goals" -> TodayGoalsWidgetProvider::class.java to "Mục tiêu ngày"
            "schedule" -> TodayScheduleWidgetProvider::class.java to "Lịch hôm nay"
            "dashboard" -> DashboardWidgetProvider::class.java to "StudyOS Tổng hợp"
            else -> WeekScheduleWidgetProvider::class.java to "Lịch Tuần 7 Cột"
        }
        val mgr = AppWidgetManager.getInstance(ctx)
        if (!mgr.isRequestPinAppWidgetSupported) {
            Toast.makeText(
                ctx,
                "Launcher hiện tại chưa hỗ trợ ghim tự động — nhấn giữ màn hình chính → Widget → StudyOS ($label).",
                Toast.LENGTH_LONG
            ).show()
            return
        }
        val ok = mgr.requestPinAppWidget(ComponentName(ctx, providerClass), null, null)
        if (!ok) {
            Toast.makeText(ctx, "Không thể mở hộp thoại ghim Widget $label.", Toast.LENGTH_SHORT).show()
        }
    }

    private fun fetchGoogleFontsCssFailSoft(appCtx: Context, urlStr: String): WebResourceResponse {
        googleFontsCssCache[urlStr]?.let { cached ->
            return WebResourceResponse("text/css", "UTF-8", ByteArrayInputStream(cached))
        }
        if (!isNetworkAvailable(appCtx)) {
            return emptyResponse("text/css", "")
        }
        return try {
            val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 1_500
                readTimeout = 1_500
                setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36")
            }
            val code = conn.responseCode
            val bytes = if (code in 200..299) conn.inputStream.readBytes() else ByteArray(0)
            conn.disconnect()
            if (bytes.isNotEmpty()) {
                googleFontsCssCache[urlStr] = bytes
            }
            WebResourceResponse("text/css", "UTF-8", ByteArrayInputStream(bytes))
        } catch (_: Exception) {
            emptyResponse("text/css", "")
        }
    }

    private fun emptyResponse(mimeType: String, body: String): WebResourceResponse {
        return WebResourceResponse(
            mimeType,
            "UTF-8",
            200,
            "OK",
            emptyMap(),
            ByteArrayInputStream(body.toByteArray(StandardCharsets.UTF_8))
        )
    }

    private fun isNetworkAvailable(appCtx: Context): Boolean {
        val cm = appCtx.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return false
        val network = cm.activeNetwork ?: return false
        val caps = cm.getNetworkCapabilities(network) ?: return false
        return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }

    companion object {
        private const val ASSET_HOST = "appassets.androidplatform.net"
        private const val BASE_ASSET_URL = "https://appassets.androidplatform.net/assets/web/index.html"
    }
}
