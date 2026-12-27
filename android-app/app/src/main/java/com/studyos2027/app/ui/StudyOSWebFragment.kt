package com.studyos2027.app.ui

import android.annotation.SuppressLint
import android.appwidget.AppWidgetManager
import android.content.ActivityNotFoundException
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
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
import com.studyos2027.app.data.WebOtaManager
import com.studyos2027.app.widget.DashboardWidgetProvider
import com.studyos2027.app.widget.TodayGoalsWidgetProvider
import com.studyos2027.app.widget.TodayScheduleWidgetProvider
import com.studyos2027.app.widget.WeekScheduleWidgetProvider
import kotlinx.coroutines.launch
import java.io.ByteArrayInputStream
import java.net.HttpURLConnection
import java.net.URL
import java.nio.charset.StandardCharsets
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap

class StudyOSWebFragment : Fragment() {

    private lateinit var repo: SnapshotRepository
    private lateinit var tokenStore: SecureTokenStore
    private lateinit var assetLoader: WebViewAssetLoader
    private lateinit var webOtaManager: WebOtaManager
    private lateinit var bridge: NativeWebBridge

    private var webView: WebView? = null
    private lateinit var progressBar: ProgressBar

    private var pendingWebPath: String = ""
    private var initialRequestedPath: String = ""
    private var isPageLoaded: Boolean = false
    private var appliedDesktopMode: Boolean = false
    private var lastSyncedCalAt: Long = 0L
    private var lastResumePullAt: Long = 0L
    private var lastBackAt: Long = 0L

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

    private val backCallback = object : OnBackPressedCallback(true) {
        override fun handleOnBackPressed() {
            val wv = webView
            if (wv == null || !isPageLoaded) {
                handleExitBackPress()
                return
            }
            val handleBackJs = """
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
                  var openModal = document.querySelector('.modal-backdrop:not(.hidden)');
                  if (openModal) {
                    openModal.classList.add('hidden');
                    return 'closed_modal';
                  }
                  var musicPopover = document.querySelector('.pomo-music-popover:not(.hidden)');
                  if (musicPopover) {
                    var closeMusic = musicPopover.querySelector('[data-close]');
                    if (closeMusic) closeMusic.click(); else musicPopover.remove();
                    return 'closed_popover';
                  }
                  var drawerBackdrop = document.querySelector('.pomo-drawer-backdrop');
                  if (drawerBackdrop) {
                    drawerBackdrop.click();
                    return 'closed_drawer';
                  }
                  var openDrawer = document.querySelector('.pomo-drawer.open');
                  if (openDrawer) {
                    openDrawer.classList.remove('open');
                    return 'closed_drawer';
                  }
                  if (document.body && document.body.classList.contains('mobile-menu-open')) {
                    document.body.classList.remove('mobile-menu-open');
                    return 'closed_sidebar';
                  }
                  var activeView = document.querySelector('.view.active');
                  if (activeView && activeView.id && activeView.id !== 'view-today' && typeof window.switchTab === 'function') {
                    window.switchTab('today');
                    return 'switched_today';
                  }
                  return 'at_root';
                })();
            """.trimIndent()
            wv.evaluateJavascript(handleBackJs) { rawResult ->
                if (!isAdded) return@evaluateJavascript
                if (rawResult == null || rawResult.contains("at_root")) {
                    if (wv.canGoBack()) {
                        wv.goBack()
                    } else {
                        handleExitBackPress()
                    }
                }
            }
        }
    }

    private fun handleExitBackPress() {
        val now = System.currentTimeMillis()
        if (now - lastBackAt < 2_000L) {
            activity?.finish()
        } else {
            lastBackAt = now
            context?.let {
                Toast.makeText(it, "Nhấn Back lần nữa để thoát StudyOS", Toast.LENGTH_SHORT).show()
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
        webOtaManager = WebOtaManager(appCtx)
        webOtaManager.ensureCacheConsistentWithApk()
        assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(appCtx))
            .build()

        progressBar = view.findViewById(R.id.pb_web_loading)
        webView = view.findViewById(R.id.studyos_webview)

        setupWebView(appCtx)
        requireActivity().onBackPressedDispatcher.addCallback(viewLifecycleOwner, backCallback)
        observeNativeSyncBus()

        val initialTarget = if (pendingWebPath.isNotEmpty()) pendingWebPath else "?tab=today"
        initialRequestedPath = initialTarget
        loadAssetUrl(initialTarget)
    }

    override fun onResume() {
        super.onResume()
        if (!isAdded || !isPageLoaded) return

        if (webOtaManager.consumeForceReloadFlag()) {
            webView?.reload()
            return
        }

        val desiredDesktop = repo.isWebDesktopMode()
        if (desiredDesktop != appliedDesktopMode) {
            applyDesktopModeToWebView(desiredDesktop, showToast = false)
        }
        pushLatestAuthAndCalendarToWeb()

        val now = System.currentTimeMillis()
        if (repo.isPaired() && now - lastResumePullAt > 10_000L) {
            lastResumePullAt = now
            webView?.evaluateJavascript(
                "window.__onStudyOSNativeResumeSync && window.__onStudyOSNativeResumeSync();",
                null
            )
        }
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        if (isAdded && isPageLoaded && appliedDesktopMode) {
            webView?.post {
                if (isAdded && isPageLoaded) {
                    applyDesktopModeToWebView(true, showToast = false)
                }
            }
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

    @SuppressLint("SetJavaScriptEnabled")
    private fun setupWebView(appCtx: Context) {
        val wv = webView ?: return
        wv.setBackgroundColor(ContextCompat.getColor(appCtx, R.color.studyos_bg_root))

        val desktop = repo.isWebDesktopMode()
        appliedDesktopMode = desktop

        wv.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = false
            allowContentAccess = true
            mediaPlaybackRequiresUserGesture = false
            useWideViewPort = true
            loadWithOverviewMode = true
            setSupportZoom(desktop)
            builtInZoomControls = desktop
            displayZoomControls = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            userAgentString = "$userAgentString StudyOSAndroidApp/2.2"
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
                when (tab.lowercase()) {
                    "settings" -> (activity as? MainActivity)?.openSettingsScreen()
                    "calendar" -> applyRouteInWebView("?tab=calendar")
                    else -> applyRouteInWebView("?tab=today")
                }
            },
            onPinWidget = { type ->
                pinWidgetByType(type)
            },
            onOpenExternalUrl = { url ->
                if (isAdded) {
                    DeepLinkHelper.openExternalUrlInCustomTabs(requireContext(), url)
                }
            },
            onOpenNativeSettings = {
                (activity as? MainActivity)?.openSettingsScreen()
            },
            onStartGooglePairing = {
                if (isAdded) {
                    DeepLinkHelper.openWebInCustomTabs(requireContext(), "?androidAuth=1")
                }
            },
            onSetDesktopMode = { enabled ->
                if (isAdded) {
                    applyDesktopModeToWebView(enabled, showToast = true)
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
                    val otaResp = webOtaManager.interceptAssetRequest(uri, isNetworkAvailable(appCtx))
                    if (otaResp != null) return otaResp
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
                lastResumePullAt = System.currentTimeMillis()

                applyDesktopModeToWebView(repo.isWebDesktopMode(), showToast = false)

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

    private fun applyDesktopModeToWebView(enabled: Boolean, showToast: Boolean) {
        appliedDesktopMode = enabled
        val wv = webView ?: return
        wv.settings.apply {
            setSupportZoom(enabled)
            builtInZoomControls = enabled
            displayZoomControls = false
            useWideViewPort = true
            loadWithOverviewMode = true
        }
        if (!isPageLoaded) return

        val dm = resources.displayMetrics
        val dpWidth = (dm.widthPixels / dm.density).coerceAtLeast(320f)
        val (desktopWidth, initScale) = NativeWebBridgeCodec.computeDesktopViewportSpec(dpWidth)
        val scaleStr = String.format(Locale.US, "%.3f", initScale)

        wv.evaluateJavascript(
            "window.__applyStudyOSViewportMode && window.__applyStudyOSViewportMode($enabled, $desktopWidth, $scaleStr, $showToast);",
            null
        )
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

    private fun applyRouteInWebView(rawPath: String) {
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
