package com.wabuilder.studio

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.example.R
import org.json.JSONObject

/**
 * Manages real Android notification channels, API 33+ POST_NOTIFICATIONS permission status,
 * build-completion system notifications with deep-link tap routing, and honest FCM
 * configuration detection (no fake remote push tokens or fabricated credentials).
 */
class NotificationManagerHelper(
  private val context: Context,
  private val settings: SettingsManager
) {

  private val sysManager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

  init {
    ensureChannels()
  }

  fun ensureChannels() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return

    val buildChannel = NotificationChannel(
      CHANNEL_BUILDS,
      "APK Builds",
      NotificationManager.IMPORTANCE_DEFAULT
    ).apply {
      description = "Notifications when an Android APK build finishes or fails."
      enableVibration(settings.notifVibrate)
      if (!settings.notifSound) {
        setSound(null, null)
      } else {
        setSound(
          RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION),
          AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()
        )
      }
    }

    val pushChannel = NotificationChannel(
      CHANNEL_PUSH,
      "Push Updates",
      NotificationManager.IMPORTANCE_HIGH
    ).apply {
      description = "Remote push notifications delivered via Firebase Cloud Messaging (requires google-services.json)."
      enableVibration(settings.notifVibrate)
      if (!settings.notifSound) {
        setSound(null, null)
      }
    }

    sysManager.createNotificationChannel(buildChannel)
    sysManager.createNotificationChannel(pushChannel)
  }

  fun isPermissionGranted(): Boolean {
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      ContextCompat.checkSelfPermission(
        context,
        Manifest.permission.POST_NOTIFICATIONS
      ) == PackageManager.PERMISSION_GRANTED
    } else {
      NotificationManagerCompat.from(context).areNotificationsEnabled()
    }
  }

  fun isFcmConfigured(): Boolean {
    val resId = context.resources.getIdentifier("google_app_id", "string", context.packageName)
    if (resId == 0) return false
    val appId = runCatching { context.getString(resId) }.getOrDefault("")
    return appId.isNotBlank() && !appId.contains("placeholder", ignoreCase = true)
  }

  fun isFcmSdkPresent(): Boolean {
    return runCatching {
      Class.forName("com.google.firebase.messaging.FirebaseMessaging")
      true
    }.getOrDefault(false)
  }

  fun getStatusJson(): JSONObject {
    val fcmConfigured = isFcmConfigured()
    val fcmSdkPresent = isFcmSdkPresent()
    return JSONObject().apply {
      put("ok", true)
      put("permissionGranted", isPermissionGranted())
      put("systemEnabled", NotificationManagerCompat.from(context).areNotificationsEnabled())
      put("requiresRuntimePermission", Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU)
      put("soundEnabled", settings.notifSound)
      put("vibrateEnabled", settings.notifVibrate)
      put("buildAlertsEnabled", settings.notifBuildAlerts)
      put("pushEnabled", settings.notifPushEnabled)
      put("fcmConfigured", fcmConfigured)
      put("fcmSdkPresent", fcmSdkPresent)
      put(
        "fcmStatusMessage",
        when {
          !fcmConfigured && !fcmSdkPresent ->
            "Remote push (FCM) requires your Firebase google-services.json and enabling firebase-messaging."
          !fcmConfigured ->
            "Add your project's google-services.json from Firebase Console to activate remote push notifications."
          !fcmSdkPresent ->
            "google-services.json detected, awaiting firebase-messaging dependency."
          else ->
            "Firebase Cloud Messaging is configured."
        }
      )
      put("channels", JSONObject().apply {
        put("builds", CHANNEL_BUILDS)
        put("push", CHANNEL_PUSH)
      })
    }
  }

  /**
   * Posts a real local Android notification when an APK build completes or fails.
   * Tapping the notification opens WA Builder Studio directly to the APK Builder screen.
   */
  fun notifyApkBuildResult(
    appName: String,
    success: Boolean,
    apkFileName: String = "",
    errorMessage: String = ""
  ) {
    if (!settings.notifBuildAlerts || !isPermissionGranted()) return
    ensureChannels()

    val intent = Intent(context, MainActivity::class.java).apply {
      flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
      putExtra(EXTRA_ROUTE, "apkbuilder")
      if (apkFileName.isNotBlank()) putExtra(EXTRA_APK_FILE, apkFileName)
    }

    val pendingIntent = PendingIntent.getActivity(
      context,
      NOTIF_ID_APK_BUILD,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    val title = if (success) "APK Ready: $appName" else "APK Build Failed: $appName"
    val body = if (success) {
      "Signed (v1 + v2) and verified: $apkFileName. Tap to install or save."
    } else {
      errorMessage.ifBlank { "Open WA Builder Studio to inspect build details." }
    }

    val builder = NotificationCompat.Builder(context, CHANNEL_BUILDS)
      .setSmallIcon(R.drawable.ic_stat_wa)
      .setContentTitle(title)
      .setContentText(body)
      .setStyle(NotificationCompat.BigTextStyle().bigText(body))
      .setAutoCancel(true)
      .setContentIntent(pendingIntent)
      .setPriority(NotificationCompat.PRIORITY_DEFAULT)

    if (!settings.notifSound) {
      builder.setSilent(true)
    }
    if (settings.notifVibrate) {
      builder.setVibrate(longArrayOf(0, 140, 80, 140))
    }

    runCatching {
      NotificationManagerCompat.from(context).notify(NOTIF_ID_APK_BUILD, builder.build())
    }
  }

  companion object {
    const val CHANNEL_BUILDS = "wa_builds"
    const val CHANNEL_PUSH = "wa_push"
    const val EXTRA_ROUTE = "extra_route"
    const val EXTRA_APK_FILE = "extra_apk_file"
    private const val NOTIF_ID_APK_BUILD = 4102
  }
}
