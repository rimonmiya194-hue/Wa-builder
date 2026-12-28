package com.wabuilder.studio

import android.content.Context
import android.content.res.Configuration
import org.json.JSONObject

class SettingsManager(private val context: Context) {

  private val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

  var theme: String
    get() = prefs.getString(KEY_THEME, "light") ?: "light"
    set(value) {
      val normalized = when (value) {
        "dark", "system" -> value
        else -> "light"
      }
      prefs.edit().putString(KEY_THEME, normalized).apply()
    }

  var language: String
    get() = prefs.getString(KEY_LANGUAGE, "en") ?: "en"
    set(value) {
      val normalized = when (value) {
        "en", "bn", "es", "zh", "system" -> value
        else -> "en"
      }
      prefs.edit().putString(KEY_LANGUAGE, normalized).apply()
    }

  var hapticsEnabled: Boolean
    get() = prefs.getBoolean(KEY_HAPTICS, true)
    set(value) = prefs.edit().putBoolean(KEY_HAPTICS, value).apply()

  var animationsEnabled: Boolean
    get() = prefs.getBoolean(KEY_ANIMATIONS, true)
    set(value) = prefs.edit().putBoolean(KEY_ANIMATIONS, value).apply()

  var defaultTemplate: String
    get() = prefs.getString(KEY_DEFAULT_TEMPLATE, "base") ?: "base"
    set(value) = prefs.edit().putString(KEY_DEFAULT_TEMPLATE, value).apply()

  var listLayout: String
    get() = prefs.getString(KEY_LIST_LAYOUT, "comfortable") ?: "comfortable"
    set(value) {
      val normalized = if (value == "compact") "compact" else "comfortable"
      prefs.edit().putString(KEY_LIST_LAYOUT, normalized).apply()
    }

  var editorFontSize: Int
    get() = prefs.getInt(KEY_EDITOR_FONT_SIZE, 14)
    set(value) = prefs.edit().putInt(KEY_EDITOR_FONT_SIZE, value.coerceIn(11, 24)).apply()

  var editorFontFamily: String
    get() = prefs.getString(KEY_EDITOR_FONT_FAMILY, "system") ?: "system"
    set(value) {
      val v = if (value in setOf("system", "jetbrains", "firacode", "sourcecode", "classic")) value else "system"
      prefs.edit().putString(KEY_EDITOR_FONT_FAMILY, v).apply()
    }

  var editorLineHeight: Float
    get() = prefs.getFloat(KEY_EDITOR_LINE_HEIGHT, 1.55f)
    set(value) = prefs.edit().putFloat(KEY_EDITOR_LINE_HEIGHT, value.coerceIn(1.25f, 2.0f)).apply()

  var editorLineNumbers: Boolean
    get() = prefs.getBoolean(KEY_EDITOR_LINE_NUMBERS, true)
    set(value) = prefs.edit().putBoolean(KEY_EDITOR_LINE_NUMBERS, value).apply()

  var editorWordWrap: Boolean
    get() = prefs.getBoolean(KEY_EDITOR_WORD_WRAP, true)
    set(value) = prefs.edit().putBoolean(KEY_EDITOR_WORD_WRAP, value).apply()

  var editorAutoCloseBrackets: Boolean
    get() = prefs.getBoolean(KEY_EDITOR_AUTO_BRACKETS, true)
    set(value) = prefs.edit().putBoolean(KEY_EDITOR_AUTO_BRACKETS, value).apply()

  var editorAutoCloseTags: Boolean
    get() = prefs.getBoolean(KEY_EDITOR_AUTO_TAGS, true)
    set(value) = prefs.edit().putBoolean(KEY_EDITOR_AUTO_TAGS, value).apply()

  var editorAutoIndent: Boolean
    get() = prefs.getBoolean(KEY_EDITOR_AUTO_INDENT, true)
    set(value) = prefs.edit().putBoolean(KEY_EDITOR_AUTO_INDENT, value).apply()

  var editorSyntaxHighlighting: Boolean
    get() = prefs.getBoolean(KEY_EDITOR_SYNTAX_HL, true)
    set(value) = prefs.edit().putBoolean(KEY_EDITOR_SYNTAX_HL, value).apply()

  var editorTheme: String
    get() = prefs.getString(KEY_EDITOR_THEME, "auto") ?: "auto"
    set(value) {
      val v = if (value in setOf("auto", "light", "dark")) value else "auto"
      prefs.edit().putString(KEY_EDITOR_THEME, v).apply()
    }

  var editorTabSize: Int
    get() = prefs.getInt(KEY_EDITOR_TAB_SIZE, 2)
    set(value) = prefs.edit().putInt(KEY_EDITOR_TAB_SIZE, if (value == 4) 4 else 2).apply()

  var editorEncoding: String
    get() = prefs.getString(KEY_EDITOR_ENCODING, "UTF-8") ?: "UTF-8"
    set(value) {
      val v = if (value in setOf("UTF-8", "ISO-8859-1", "US-ASCII")) value else "UTF-8"
      prefs.edit().putString(KEY_EDITOR_ENCODING, v).apply()
    }

  var editorAutosave: Boolean
    get() = prefs.getBoolean(KEY_EDITOR_AUTOSAVE, true)
    set(value) = prefs.edit().putBoolean(KEY_EDITOR_AUTOSAVE, value).apply()

  var symbolsBarPreset: String
    get() = prefs.getString(KEY_SYMBOLS_BAR, DEFAULT_SYMBOLS_BAR) ?: DEFAULT_SYMBOLS_BAR
    set(value) = prefs.edit().putString(KEY_SYMBOLS_BAR, value.ifBlank { DEFAULT_SYMBOLS_BAR }).apply()

  var debugConsoleMode: String
    get() = prefs.getString(KEY_DEBUG_CONSOLE, "eruda") ?: "eruda"
    set(value) {
      val normalized = when (value) {
        "eruda", "vconsole", "none" -> value
        else -> "eruda"
      }
      prefs.edit().putString(KEY_DEBUG_CONSOLE, normalized).apply()
    }

  var storageTreeUri: String?
    get() = prefs.getString(KEY_STORAGE_TREE_URI, null)
    set(value) = prefs.edit().putString(KEY_STORAGE_TREE_URI, value).apply()

  var storageRootDocId: String?
    get() = prefs.getString(KEY_STORAGE_ROOT_DOC_ID, null)
    set(value) = prefs.edit().putString(KEY_STORAGE_ROOT_DOC_ID, value).apply()

  var storageDisplayPath: String
    get() = prefs.getString(KEY_STORAGE_DISPLAY_PATH, "Not selected yet") ?: "Not selected yet"
    set(value) = prefs.edit().putString(KEY_STORAGE_DISPLAY_PATH, value).apply()

  var storageVolumeType: String
    get() = prefs.getString(KEY_STORAGE_VOLUME_TYPE, "unconfigured") ?: "unconfigured"
    set(value) = prefs.edit().putString(KEY_STORAGE_VOLUME_TYPE, value).apply()

  var storagePromptDismissed: Boolean
    get() = prefs.getBoolean(KEY_STORAGE_PROMPT_DISMISSED, false)
    set(value) = prefs.edit().putBoolean(KEY_STORAGE_PROMPT_DISMISSED, value).apply()

  var previewAutoRefresh: Boolean
    get() = prefs.getBoolean(KEY_PREVIEW_AUTO_REFRESH, true)
    set(value) = prefs.edit().putBoolean(KEY_PREVIEW_AUTO_REFRESH, value).apply()

  var previewPreferredPort: Int
    get() = prefs.getInt(KEY_PREVIEW_PORT, 45267)
    set(value) = prefs.edit().putInt(KEY_PREVIEW_PORT, if (value == 0 || value in 1024..65535) value else 45267).apply()

  var phpServerEnabled: Boolean
    get() = prefs.getBoolean(KEY_PHP_SERVER_ENABLED, true)
    set(value) = prefs.edit().putBoolean(KEY_PHP_SERVER_ENABLED, value).apply()

  var phpServerAutoRestart: Boolean
    get() = prefs.getBoolean(KEY_PHP_SERVER_AUTO_RESTART, true)
    set(value) = prefs.edit().putBoolean(KEY_PHP_SERVER_AUTO_RESTART, value).apply()

  var phpServerMaxMemory: Int
    get() = prefs.getInt(KEY_PHP_SERVER_MAX_MEMORY, 256)
    set(value) = prefs.edit().putInt(KEY_PHP_SERVER_MAX_MEMORY, value.coerceIn(64, 1024)).apply()

  var onboardingCompleted: Boolean
    get() = prefs.getBoolean(KEY_ONBOARDING_DONE, false)
    set(value) = prefs.edit().putBoolean(KEY_ONBOARDING_DONE, value).apply()

  var notifSound: Boolean
    get() = prefs.getBoolean(KEY_NOTIF_SOUND, true)
    set(value) = prefs.edit().putBoolean(KEY_NOTIF_SOUND, value).apply()

  var notifVibrate: Boolean
    get() = prefs.getBoolean(KEY_NOTIF_VIBRATE, true)
    set(value) = prefs.edit().putBoolean(KEY_NOTIF_VIBRATE, value).apply()

  var notifBuildAlerts: Boolean
    get() = prefs.getBoolean(KEY_NOTIF_BUILD_ALERTS, true)
    set(value) = prefs.edit().putBoolean(KEY_NOTIF_BUILD_ALERTS, value).apply()

  var notifPushEnabled: Boolean
    get() = prefs.getBoolean(KEY_NOTIF_PUSH_ENABLED, false)
    set(value) = prefs.edit().putBoolean(KEY_NOTIF_PUSH_ENABLED, value).apply()

  fun resolveEffectiveDark(): Boolean {
    return when (theme) {
      "dark" -> true
      "system" -> {
        val uiMode = context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
        uiMode == Configuration.UI_MODE_NIGHT_YES
      }
      else -> false
    }
  }

  fun toJson(): JSONObject {
    return JSONObject().apply {
      put("theme", theme)
      put("effectiveDark", resolveEffectiveDark())
      put("language", language)
      put("hapticsEnabled", hapticsEnabled)
      put("animationsEnabled", animationsEnabled)
      put("defaultTemplate", defaultTemplate)
      put("listLayout", listLayout)
      put("editorFontSize", editorFontSize)
      put("editorFontFamily", editorFontFamily)
      put("editorLineHeight", editorLineHeight.toDouble())
      put("editorLineNumbers", editorLineNumbers)
      put("editorWordWrap", editorWordWrap)
      put("editorAutoCloseBrackets", editorAutoCloseBrackets)
      put("editorAutoCloseTags", editorAutoCloseTags)
      put("editorAutoIndent", editorAutoIndent)
      put("editorSyntaxHighlighting", editorSyntaxHighlighting)
      put("editorTheme", editorTheme)
      put("editorTabSize", editorTabSize)
      put("editorEncoding", editorEncoding)
      put("editorAutosave", editorAutosave)
      put("symbolsBarPreset", symbolsBarPreset)
      put("debugConsoleMode", debugConsoleMode)
      put("storagePromptDismissed", storagePromptDismissed)
      put("previewAutoRefresh", previewAutoRefresh)
      put("previewPreferredPort", previewPreferredPort)
      put("phpServerEnabled", phpServerEnabled)
      put("phpServerAutoRestart", phpServerAutoRestart)
      put("phpServerMaxMemory", phpServerMaxMemory)
      put("onboardingCompleted", onboardingCompleted)
      put("notifSound", notifSound)
      put("notifVibrate", notifVibrate)
      put("notifBuildAlerts", notifBuildAlerts)
      put("notifPushEnabled", notifPushEnabled)
    }
  }

  fun updateFromJson(json: JSONObject): JSONObject {
    if (json.has("theme")) theme = json.optString("theme", theme)
    if (json.has("language")) language = json.optString("language", language)
    if (json.has("hapticsEnabled")) hapticsEnabled = json.optBoolean("hapticsEnabled", hapticsEnabled)
    if (json.has("animationsEnabled")) animationsEnabled = json.optBoolean("animationsEnabled", animationsEnabled)
    if (json.has("defaultTemplate")) defaultTemplate = json.optString("defaultTemplate", defaultTemplate)
    if (json.has("listLayout")) listLayout = json.optString("listLayout", listLayout)
    if (json.has("editorFontSize")) editorFontSize = json.optInt("editorFontSize", editorFontSize)
    if (json.has("editorFontFamily")) editorFontFamily = json.optString("editorFontFamily", editorFontFamily)
    if (json.has("editorLineHeight")) editorLineHeight = json.optDouble("editorLineHeight", editorLineHeight.toDouble()).toFloat()
    if (json.has("editorLineNumbers")) editorLineNumbers = json.optBoolean("editorLineNumbers", editorLineNumbers)
    if (json.has("editorWordWrap")) editorWordWrap = json.optBoolean("editorWordWrap", editorWordWrap)
    if (json.has("editorAutoCloseBrackets")) editorAutoCloseBrackets = json.optBoolean("editorAutoCloseBrackets", editorAutoCloseBrackets)
    if (json.has("editorAutoCloseTags")) editorAutoCloseTags = json.optBoolean("editorAutoCloseTags", editorAutoCloseTags)
    if (json.has("editorAutoIndent")) editorAutoIndent = json.optBoolean("editorAutoIndent", editorAutoIndent)
    if (json.has("editorSyntaxHighlighting")) editorSyntaxHighlighting = json.optBoolean("editorSyntaxHighlighting", editorSyntaxHighlighting)
    if (json.has("editorTheme")) editorTheme = json.optString("editorTheme", editorTheme)
    if (json.has("editorTabSize")) editorTabSize = json.optInt("editorTabSize", editorTabSize)
    if (json.has("editorEncoding")) editorEncoding = json.optString("editorEncoding", editorEncoding)
    if (json.has("editorAutosave")) editorAutosave = json.optBoolean("editorAutosave", editorAutosave)
    if (json.has("symbolsBarPreset")) symbolsBarPreset = json.optString("symbolsBarPreset", symbolsBarPreset)
    if (json.has("debugConsoleMode")) debugConsoleMode = json.optString("debugConsoleMode", debugConsoleMode)
    if (json.has("storagePromptDismissed")) {
      storagePromptDismissed = json.optBoolean("storagePromptDismissed", storagePromptDismissed)
    }
    if (json.has("previewAutoRefresh")) previewAutoRefresh = json.optBoolean("previewAutoRefresh", previewAutoRefresh)
    if (json.has("previewPreferredPort")) previewPreferredPort = json.optInt("previewPreferredPort", previewPreferredPort)
    if (json.has("phpServerEnabled")) phpServerEnabled = json.optBoolean("phpServerEnabled", phpServerEnabled)
    if (json.has("phpServerAutoRestart")) phpServerAutoRestart = json.optBoolean("phpServerAutoRestart", phpServerAutoRestart)
    if (json.has("phpServerMaxMemory")) phpServerMaxMemory = json.optInt("phpServerMaxMemory", phpServerMaxMemory)
    if (json.has("onboardingCompleted")) onboardingCompleted = json.optBoolean("onboardingCompleted", onboardingCompleted)
    if (json.has("notifSound")) notifSound = json.optBoolean("notifSound", notifSound)
    if (json.has("notifVibrate")) notifVibrate = json.optBoolean("notifVibrate", notifVibrate)
    if (json.has("notifBuildAlerts")) notifBuildAlerts = json.optBoolean("notifBuildAlerts", notifBuildAlerts)
    if (json.has("notifPushEnabled")) notifPushEnabled = json.optBoolean("notifPushEnabled", notifPushEnabled)
    return toJson()
  }

  companion object {
    private const val PREFS_NAME = "wa_builder_studio_prefs"
    private const val KEY_THEME = "theme"
    private const val KEY_LANGUAGE = "language"
    private const val KEY_HAPTICS = "haptics_enabled"
    private const val KEY_ANIMATIONS = "animations_enabled"
    private const val KEY_DEFAULT_TEMPLATE = "default_template"
    private const val KEY_LIST_LAYOUT = "list_layout"
    private const val KEY_EDITOR_FONT_SIZE = "editor_font_size"
    private const val KEY_EDITOR_FONT_FAMILY = "editor_font_family"
    private const val KEY_EDITOR_LINE_HEIGHT = "editor_line_height"
    private const val KEY_EDITOR_LINE_NUMBERS = "editor_line_numbers"
    private const val KEY_EDITOR_WORD_WRAP = "editor_word_wrap"
    private const val KEY_EDITOR_AUTO_BRACKETS = "editor_auto_brackets"
    private const val KEY_EDITOR_AUTO_TAGS = "editor_auto_tags"
    private const val KEY_EDITOR_AUTO_INDENT = "editor_auto_indent"
    private const val KEY_EDITOR_SYNTAX_HL = "editor_syntax_hl"
    private const val KEY_EDITOR_THEME = "editor_theme"
    private const val KEY_EDITOR_TAB_SIZE = "editor_tab_size"
    private const val KEY_EDITOR_ENCODING = "editor_encoding"
    private const val KEY_EDITOR_AUTOSAVE = "editor_autosave"
    private const val KEY_SYMBOLS_BAR = "symbols_bar_preset"
    private const val KEY_DEBUG_CONSOLE = "debug_console_mode"
    private const val KEY_STORAGE_TREE_URI = "storage_tree_uri"
    private const val KEY_STORAGE_ROOT_DOC_ID = "storage_root_doc_id"
    private const val KEY_STORAGE_DISPLAY_PATH = "storage_display_path"
    private const val KEY_STORAGE_VOLUME_TYPE = "storage_volume_type"
    private const val KEY_STORAGE_PROMPT_DISMISSED = "storage_prompt_dismissed"
    private const val KEY_PREVIEW_AUTO_REFRESH = "preview_auto_refresh"
    private const val KEY_PREVIEW_PORT = "preview_preferred_port"
    private const val KEY_PHP_SERVER_ENABLED = "php_server_enabled"
    private const val KEY_PHP_SERVER_AUTO_RESTART = "php_server_auto_restart"
    private const val KEY_PHP_SERVER_MAX_MEMORY = "php_server_max_memory"
    private const val KEY_ONBOARDING_DONE = "onboarding_completed"
    private const val KEY_NOTIF_SOUND = "notif_sound"
    private const val KEY_NOTIF_VIBRATE = "notif_vibrate"
    private const val KEY_NOTIF_BUILD_ALERTS = "notif_build_alerts"
    private const val KEY_NOTIF_PUSH_ENABLED = "notif_push_enabled"
    const val DEFAULT_SYMBOLS_BAR = "< > { } [ ] ( ) ; , . : ' & = + # \" ! ? % * - _ / | \$ @ ~ \\"
  }
}
