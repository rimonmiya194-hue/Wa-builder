package com.wabuilder.studio

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.net.Uri
import android.view.View
import android.webkit.ConsoleMessage
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import org.json.JSONObject

class PreviewOverlayController(
  private val context: Context,
  private val rootContainer: FrameLayout,
  private val emitEvent: (String, JSONObject) -> Unit
) {

  private var previewView: WebView? = null
  private var lastLoadedUrl: String = ""

  @SuppressLint("SetJavaScriptEnabled")
  private fun ensureView(): WebView {
    previewView?.let { return it }

    val wv = WebView(context).apply {
      visibility = View.GONE
      setBackgroundColor(Color.WHITE)
      elevation = 12f
      settings.apply {
        javaScriptEnabled = true
        domStorageEnabled = true
        databaseEnabled = false
        allowFileAccess = false
        allowContentAccess = false
        @Suppress("DEPRECATION")
        allowFileAccessFromFileURLs = false
        @Suppress("DEPRECATION")
        allowUniversalAccessFromFileURLs = false
        setSupportZoom(true)
        builtInZoomControls = true
        displayZoomControls = false
        useWideViewPort = true
        loadWithOverviewMode = true
        cacheMode = WebSettings.LOAD_NO_CACHE
        mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        mediaPlaybackRequiresUserGesture = true
      }
      // Deliberately NO addJavascriptInterface("WABridge") here so user JS is 100% isolated.

      webChromeClient = object : WebChromeClient() {
        override fun onConsoleMessage(msg: ConsoleMessage?): Boolean {
          if (msg != null) {
            val level = when (msg.messageLevel()) {
              ConsoleMessage.MessageLevel.ERROR -> "error"
              ConsoleMessage.MessageLevel.WARNING -> "warn"
              ConsoleMessage.MessageLevel.LOG -> "log"
              ConsoleMessage.MessageLevel.TIP -> "info"
              else -> "info"
            }
            emitEvent(
              "previewConsole",
              JSONObject().apply {
                put("level", level)
                put("message", msg.message() ?: "")
                put("source", sanitizeSource(msg.sourceId() ?: ""))
                put("line", msg.lineNumber())
                put("timestamp", System.currentTimeMillis())
              }
            )
          }
          return true
        }
      }

      webViewClient = object : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
          val u = request?.url ?: return true
          // Allow loopback navigation only inside preview WebView
          return !(u.host == "127.0.0.1" || u.host == "localhost")
        }

        override fun onPageStarted(view: WebView?, url: String?, favicon: android.graphics.Bitmap?) {
          emitEvent(
            "previewState",
            JSONObject()
              .put("loading", true)
              .put("url", url ?: "")
              .put("canBack", view?.canGoBack() == true)
              .put("canForward", view?.canGoForward() == true)
          )
        }

        override fun onPageFinished(view: WebView?, url: String?) {
          emitEvent(
            "previewState",
            JSONObject()
              .put("loading", false)
              .put("url", url ?: "")
              .put("title", view?.title ?: "")
              .put("canBack", view?.canGoBack() == true)
              .put("canForward", view?.canGoForward() == true)
          )
        }

        override fun onReceivedError(
          view: WebView?,
          request: WebResourceRequest?,
          error: WebResourceError?
        ) {
          val failedUrl = request?.url?.toString() ?: ""
          emitEvent(
            "previewConsole",
            JSONObject().apply {
              put("level", "error")
              put("message", "Resource error: ${error?.description ?: "Failed to load"} ($failedUrl)")
              put("source", sanitizeSource(failedUrl))
              put("line", 0)
              put("timestamp", System.currentTimeMillis())
            }
          )
        }

        override fun onReceivedHttpError(
          view: WebView?,
          request: WebResourceRequest?,
          errorResponse: WebResourceResponse?
        ) {
          val failedUrl = request?.url?.toString() ?: ""
          val code = errorResponse?.statusCode ?: 0
          if (code >= 400) {
            emitEvent(
              "previewConsole",
              JSONObject().apply {
                put("level", "error")
                put("message", "HTTP $code ${errorResponse?.reasonPhrase ?: ""}: ${sanitizeSource(failedUrl)}")
                put("source", sanitizeSource(failedUrl))
                put("line", 0)
                put("timestamp", System.currentTimeMillis())
              }
            )
          }
        }
      }
    }

    rootContainer.addView(wv, FrameLayout.LayoutParams(1, 1))
    previewView = wv
    return wv
  }

  private fun sanitizeSource(raw: String): String {
    if (raw.isBlank()) return ""
    return runCatching {
      val uri = Uri.parse(raw)
      if (uri.host == "127.0.0.1" || uri.host == "localhost") {
        uri.path?.removePrefix("/") ?: raw
      } else {
        raw
      }
    }.getOrDefault(raw)
  }

  fun updateBounds(leftDp: Double, topDp: Double, widthDp: Double, heightDp: Double, visible: Boolean, zoomPercent: Int) {
    rootContainer.post {
      val wv = if (visible) ensureView() else previewView ?: return@post
      if (!visible || widthDp < 24 || heightDp < 24) {
        wv.visibility = View.GONE
        return@post
      }
      val density = context.resources.displayMetrics.density
      val lp = (wv.layoutParams as? FrameLayout.LayoutParams) ?: FrameLayout.LayoutParams(1, 1)
      lp.width = (widthDp * density).toInt().coerceAtLeast(1)
      lp.height = (heightDp * density).toInt().coerceAtLeast(1)
      lp.leftMargin = (leftDp * density).toInt().coerceAtLeast(0)
      lp.topMargin = (topDp * density).toInt().coerceAtLeast(0)
      wv.layoutParams = lp
      wv.settings.textZoom = zoomPercent.coerceIn(50, 200)
      wv.setInitialScale(zoomPercent.coerceIn(50, 200))
      wv.visibility = View.VISIBLE
      wv.bringToFront()
    }
  }

  fun loadUrl(url: String) {
    val parsed = runCatching { Uri.parse(url) }.getOrNull() ?: return
    if (parsed.scheme != "http" || (parsed.host != "127.0.0.1" && parsed.host != "localhost")) return
    lastLoadedUrl = url
    rootContainer.post {
      val wv = ensureView()
      wv.loadUrl(url)
    }
  }

  fun reload() {
    rootContainer.post {
      val wv = previewView ?: return@post
      if (wv.url.isNullOrBlank() && lastLoadedUrl.isNotBlank()) wv.loadUrl(lastLoadedUrl)
      else wv.reload()
    }
  }

  fun goBack() {
    rootContainer.post {
      previewView?.let { if (it.canGoBack()) it.goBack() }
    }
  }

  fun goForward() {
    rootContainer.post {
      previewView?.let { if (it.canGoForward()) it.goForward() }
    }
  }

  fun hide() {
    rootContainer.post {
      previewView?.visibility = View.GONE
    }
  }

  fun setDesktopMode(enabled: Boolean) {
    rootContainer.post {
      val wv = previewView ?: return@post
      val s = wv.settings
      if (enabled) {
        s.userAgentString = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
        s.useWideViewPort = true
        s.loadWithOverviewMode = true
      } else {
        s.userAgentString = null
        s.useWideViewPort = true
        s.loadWithOverviewMode = true
      }
      if (wv.url.isNullOrBlank() && lastLoadedUrl.isNotBlank()) wv.loadUrl(lastLoadedUrl)
      else wv.reload()
    }
  }

  fun destroy() {
    previewView?.let { wv ->
      rootContainer.removeView(wv)
      wv.stopLoading()
      wv.destroy()
    }
    previewView = null
  }
}
