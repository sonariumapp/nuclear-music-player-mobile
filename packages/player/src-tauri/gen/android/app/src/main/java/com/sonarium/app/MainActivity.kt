package com.sonarium.app

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.os.SystemClock
import android.view.View
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import kotlin.math.sqrt

class MainActivity : TauriActivity() {
  private var appWebView: WebView? = null
  private var wakeLock: PowerManager.WakeLock? = null
  private var sensorManager: SensorManager? = null
  private var shakeEnabled = false
  private var shakeThresholdG = 2.6f
  private var lastShakeAtMs = 0L

  private val shakeListener = object : SensorEventListener {
    override fun onSensorChanged(event: SensorEvent) {
      if (!shakeEnabled || event.sensor.type != Sensor.TYPE_ACCELEROMETER) return
      val gx = event.values[0] / SensorManager.GRAVITY_EARTH
      val gy = event.values[1] / SensorManager.GRAVITY_EARTH
      val gz = event.values[2] / SensorManager.GRAVITY_EARTH
      val gForce = sqrt((gx * gx + gy * gy + gz * gz).toDouble()).toFloat()
      val now = SystemClock.elapsedRealtime()
      if (gForce > shakeThresholdG && now - lastShakeAtMs > 1400L) {
        lastShakeAtMs = now
        runOnUiThread {
          appWebView?.evaluateJavascript(
            "window.__NUCLEAR_SHAKE_SKIP__ && window.__NUCLEAR_SHAKE_SKIP__()",
            null,
          )
        }
      }
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {}
  }

  private fun updateShakeSensor(enabled: Boolean, sensitivity: String) {
    shakeThresholdG = when (sensitivity) {
      "high" -> 2.1f
      "low" -> 3.3f
      else -> 2.6f
    }
    if (shakeEnabled == enabled) return
    shakeEnabled = enabled
    runOnUiThread {
      val sm = sensorManager ?: (getSystemService(Context.SENSOR_SERVICE) as? SensorManager).also {
        sensorManager = it
      }
      if (sm == null) return@runOnUiThread
      if (enabled) {
        val accel = sm.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
        if (accel != null) {
          sm.registerListener(shakeListener, accel, SensorManager.SENSOR_DELAY_UI)
        }
      } else {
        sm.unregisterListener(shakeListener)
      }
    }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
        requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1001)
      }
    }
    val pm = getSystemService(Context.POWER_SERVICE) as? PowerManager
    wakeLock = pm?.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Nuclear::AudioPlaybackWakeLock")?.apply {
      setReferenceCounted(false)
      acquire()
    }

    onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() {
        val wv = appWebView
        if (wv == null) {
          moveTaskToBack(true)
          return
        }
        wv.evaluateJavascript(
          "(function(){ try { if (window.__NUCLEAR_BACK__) { return Boolean(window.__NUCLEAR_BACK__()); } if (window.history.length > 1) { window.history.back(); return true; } } catch(e) {} return false; })()"
        ) { result ->
          if (result != "true") {
            moveTaskToBack(true)
          }
        }
      }
    })
  }

  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    appWebView = webView
    webView.settings.mediaPlaybackRequiresUserGesture = false
    webView.addJavascriptInterface(
      NuclearAndroidBridge(
        applicationContext,
        onShakeConfig = { enabled, sensitivity ->
          updateShakeSensor(enabled, sensitivity)
        },
      ),
      "NuclearAndroid",
    )
    NuclearMediaService.actionListener = { action, positionMs ->
      runOnUiThread {
        appWebView?.evaluateJavascript(
          "window.__NUCLEAR_MEDIA_ACTION__ && window.__NUCLEAR_MEDIA_ACTION__('$action', $positionMs)",
          null,
        )
      }
    }
    NuclearMediaService.eventListener = { json ->
      runOnUiThread {
        appWebView?.evaluateJavascript(
          "window.__NUCLEAR_NATIVE_PLAYBACK__ && window.__NUCLEAR_NATIVE_PLAYBACK__($json)",
          null,
        )
      }
    }
  }

  override fun onResume() {
    super.onResume()
  }

  override fun onPause() {
    super.onPause()
    // Keep WebView audio and JS timers alive for background music playback and queue transitions
    appWebView?.onResume()
    appWebView?.resumeTimers()
  }

  override fun onStop() {
    super.onStop()
    // Prevent Android from suspending WebView audio decoding / JS timers when screen locks or app is backgrounded
    appWebView?.onResume()
    appWebView?.resumeTimers()
    appWebView?.dispatchWindowVisibilityChanged(View.VISIBLE)
  }

  override fun onDestroy() {
    if (shakeEnabled) {
      sensorManager?.unregisterListener(shakeListener)
      shakeEnabled = false
    }
    NuclearMediaService.actionListener = null
    NuclearMediaService.eventListener = null
    NuclearMediaService.stop(applicationContext)
    wakeLock?.let {
      if (it.isHeld) {
        it.release()
      }
    }
    super.onDestroy()
  }
}
