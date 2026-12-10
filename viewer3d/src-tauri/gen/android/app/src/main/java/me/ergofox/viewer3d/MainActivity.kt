package me.ergofox.viewer3d

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.OpenableColumns
import android.util.Log
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import org.json.JSONObject
import java.io.File

class MainActivity : TauriActivity() {
  companion object {
    private const val TAG = "Viewer3D"

    /** Window event the frontend listens to (see `ANDROID_OPEN_MODEL_EVENT`). */
    private const val OPEN_MODEL_EVENT = "viewer3d://open-model"

    private val SUPPORTED_EXTENSIONS = listOf(".glb", ".gltf", ".fbx")
  }

  /** Imported model waiting for the webview, cleared by `takePendingPath`. */
  @Volatile
  private var pendingPath: String? = null

  private var webView: WebView? = null

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)

    // Keep the app content clear of the system bars. The WebView does not
    // expose env(safe-area-inset-*), so edge-to-edge insets have to be
    // applied natively — otherwise the panel is hidden under the Android
    // navigation bar. The keyboard (ime) shifts the content up as well.
    ViewCompat.setOnApplyWindowInsetsListener(
      findViewById<View>(android.R.id.content),
    ) { view, insets ->
      val bars = insets.getInsets(
        WindowInsetsCompat.Type.systemBars() or
          WindowInsetsCompat.Type.displayCutout() or
          WindowInsetsCompat.Type.ime(),
      )
      view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
      WindowInsetsCompat.CONSUMED
    }

    // Cold start: "Open with" delivers the model here.
    handleIntent(intent)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    // Warm start: `singleTask` reuses the running activity.
    handleIntent(intent)
  }

  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    this.webView = webView
    webView.addJavascriptInterface(ModelFileBridge(), "ModelFileBridge")
  }

  /**
   * Copies the model behind an `ACTION_VIEW` intent into the app cache and
   * hands its absolute path to the frontend. `content://` URIs cannot be
   * served by the asset protocol, so a real file is required.
   */
  private fun handleIntent(intent: Intent?) {
    if (intent?.action != Intent.ACTION_VIEW) return
    val uri = intent.data ?: return
    val mime = intent.type ?: contentResolver.getType(uri)

    Thread {
      try {
        val path = importModel(uri, mime).absolutePath
        pendingPath = path
        dispatch(path)
      } catch (error: Exception) {
        Log.e(TAG, "Failed to open $uri", error)
      }
    }.apply { isDaemon = true }.start()
  }

  private fun importModel(uri: Uri, mime: String?): File {
    val name = fileName(uri, mime)
    val dir = File(cacheDir, "opened-models").apply { mkdirs() }
    // Only the model that is currently open is needed.
    dir.listFiles()?.forEach { it.deleteRecursively() }

    val target = File(dir, name)
    val input = contentResolver.openInputStream(uri)
      ?: throw IllegalStateException("Cannot read $uri")
    input.use { source -> target.outputStream().use { source.copyTo(it) } }
    return target
  }

  /** Display name from the provider, with an extension matching the intent. */
  private fun fileName(uri: Uri, mime: String?): String {
    val provided = queryDisplayName(uri) ?: uri.lastPathSegment ?: "model"
    val base = provided.substringAfterLast('/').ifBlank { "model" }
    if (SUPPORTED_EXTENSIONS.any { base.lowercase().endsWith(it) }) return base

    val extension = when (mime) {
      "model/gltf-binary" -> ".glb"
      "model/gltf+json" -> ".gltf"
      "application/x-fbx", "application/fbx", "application/vnd.autodesk.fbx" -> ".fbx"
      else -> SUPPORTED_EXTENSIONS.firstOrNull { uri.toString().lowercase().contains(it) }
    }
    return if (extension != null) base + extension else base
  }

  private fun queryDisplayName(uri: Uri): String? {
    if (uri.scheme != "content") return null
    return try {
      contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)
        ?.use { cursor ->
          if (!cursor.moveToFirst()) return null
          val column = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
          if (column < 0) null else cursor.getString(column)
        }
    } catch (error: Exception) {
      Log.w(TAG, "Cannot query display name for $uri", error)
      null
    }
  }

  /** Pushes the path to a running webview; a cold start reads it lazily. */
  private fun dispatch(path: String) {
    val view = webView ?: return
    val detail = JSONObject.quote(path)
    view.post {
      view.evaluateJavascript(
        "window.dispatchEvent(new CustomEvent('$OPEN_MODEL_EVENT', { detail: $detail }))",
        null,
      )
    }
  }

  /** Exposed to the frontend as `window.ModelFileBridge`. */
  inner class ModelFileBridge {
    /** Absolute path of the last opened model, or null. Clears it. */
    @JavascriptInterface
    fun takePendingPath(): String? {
      val path = pendingPath
      pendingPath = null
      return path
    }
  }
}
