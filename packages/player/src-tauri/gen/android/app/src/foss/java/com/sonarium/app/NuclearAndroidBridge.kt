package com.sonarium.app

import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.provider.MediaStore
import android.provider.Settings
import android.util.Base64
import android.webkit.JavascriptInterface
import androidx.core.content.FileProvider
import java.io.File

/**
 * FOSS flavor bridge. Deliberately contains no APK self-update code and the
 * foss build declares no REQUEST_INSTALL_PACKAGES permission (F-Droid safe).
 */
class NuclearAndroidBridge(
  private val context: Context,
  private val onShakeConfig: (Boolean, String) -> Unit,
) {
  @JavascriptInterface
  fun isIgnoringBatteryOptimizations(): Boolean {
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      val pm = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
      pm?.isIgnoringBatteryOptimizations(context.packageName) ?: true
    } else {
      true
    }
  }

  @JavascriptInterface
  fun requestIgnoreBatteryOptimizations() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      try {
        val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
          data = Uri.parse("package:${context.packageName}")
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
      } catch (_: Exception) {
        try {
          val fallback = Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          }
          context.startActivity(fallback)
        } catch (_: Exception) {}
      }
    }
  }

  @JavascriptInterface
  fun setShakeToSkip(enabled: Boolean, sensitivity: String) {
    onShakeConfig(enabled, sensitivity)
  }

  /** Decodes a PNG data URL, saves to cache + Pictures/Sonarium, and opens Android Share Sheet. */
  @JavascriptInterface
  fun shareImageBase64(dataUrl: String, fileName: String, caption: String): String {
    return try {
      val base64Part = dataUrl.substringAfter("base64,", dataUrl)
      val bytes = Base64.decode(base64Part, Base64.DEFAULT)
      val safeName = fileName
        .replace(Regex("[/\\\\:*?\"<>|]"), "_")
        .trim()
        .ifEmpty { "nuclear-card.png" }

      // Write to cache for FileProvider sharing
      val cacheDir = File(context.cacheDir, "cards").apply { mkdirs() }
      val shareFile = File(cacheDir, safeName)
      shareFile.writeBytes(bytes)

      // Also save a copy to Pictures/Sonarium so user can find it in Gallery
      try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
          val values = ContentValues().apply {
            put(MediaStore.Images.Media.DISPLAY_NAME, safeName)
            put(MediaStore.Images.Media.MIME_TYPE, "image/png")
            put(MediaStore.Images.Media.RELATIVE_PATH, "${Environment.DIRECTORY_PICTURES}/Nuclear")
            put(MediaStore.Images.Media.IS_PENDING, 1)
          }
          val uri = context.contentResolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values)
          if (uri != null) {
            context.contentResolver.openOutputStream(uri)?.use { it.write(bytes) }
            val done = ContentValues().apply { put(MediaStore.Images.Media.IS_PENDING, 0) }
            context.contentResolver.update(uri, done, null, null)
          }
        }
      } catch (_: Exception) {
        // Gallery copy is best-effort
      }

      val contentUri = FileProvider.getUriForFile(
        context,
        "${context.packageName}.fileprovider",
        shareFile,
      )
      val shareIntent = Intent(Intent.ACTION_SEND).apply {
        type = "image/png"
        putExtra(Intent.EXTRA_STREAM, contentUri)
        if (caption.isNotBlank()) {
          putExtra(Intent.EXTRA_TEXT, caption)
        }
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      val chooser = Intent.createChooser(shareIntent, "Share Nuclear Vibe Card").apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      context.startActivity(chooser)
      "OK"
    } catch (e: Exception) {
      "ERROR:${e.message ?: e.toString()}"
    }
  }

  /** Opens the native Android Share Sheet for sharing a song or playlist link/text. */
  @JavascriptInterface
  fun shareText(title: String, text: String): String {
    return try {
      val shareIntent = Intent(Intent.ACTION_SEND).apply {
        type = "text/plain"
        if (title.isNotBlank()) {
          putExtra(Intent.EXTRA_SUBJECT, title)
          putExtra(Intent.EXTRA_TITLE, title)
        }
        putExtra(Intent.EXTRA_TEXT, text)
      }
      val chooser = Intent.createChooser(
        shareIntent,
        title.ifBlank { "Share from Nuclear" },
      ).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      context.startActivity(chooser)
      "OK"
    } catch (e: Exception) {
      "ERROR:${e.message ?: e.toString()}"
    }
  }

  @JavascriptInterface
  fun updateMediaSession(
    title: String,
    artist: String,
    album: String,
    artworkUrl: String,
    isPlaying: Boolean,
    positionMs: Double,
    durationMs: Double,
    hasPrevious: Boolean,
    hasNext: Boolean,
  ) {
    NuclearMediaService.update(
      context,
      NuclearMediaService.NowPlaying(
        title = title.ifBlank { "Unknown track" },
        artist = artist,
        album = album,
        artworkUrl = artworkUrl,
        isPlaying = isPlaying,
        positionMs = positionMs.toLong().coerceAtLeast(0),
        durationMs = durationMs.toLong().coerceAtLeast(0),
        hasPrevious = hasPrevious,
        hasNext = hasNext,
      ),
    )
  }

  @JavascriptInterface
  fun openExternalUrl(url: String) {
    // Only allow web links out of the bridge; never intent schemes.
    val uri = Uri.parse(url)
    if (uri.scheme?.lowercase() !in setOf("http", "https")) return
    try {
      val intent = Intent(Intent.ACTION_VIEW, uri).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      context.startActivity(intent)
    } catch (_: Throwable) {}
  }

  @JavascriptInterface
  fun clearMediaSession() {
    NuclearMediaService.stop(context)
  }

  // Native playback (Media3/ExoPlayer). The WebView stays the UI + queue owner;
  // audio itself is played by NuclearMediaService.
  @JavascriptInterface
  fun playbackSetSource(url: String, startPositionMs: Double) {
    try {
      NuclearMediaService.setSource(context, url, startPositionMs.toLong())
    } catch (_: Throwable) {}
  }

  @JavascriptInterface
  fun playbackPlay() {
    try { NuclearMediaService.play(context) } catch (_: Throwable) {}
  }

  @JavascriptInterface
  fun playbackPause() {
    try { NuclearMediaService.pause(context) } catch (_: Throwable) {}
  }

  @JavascriptInterface
  fun playbackSeek(positionMs: Double) {
    try { NuclearMediaService.seekTo(context, positionMs.toLong()) } catch (_: Throwable) {}
  }

  @JavascriptInterface
  fun playbackStop() {
    try { NuclearMediaService.stopPlayback(context) } catch (_: Throwable) {}
  }

  @JavascriptInterface
  fun playbackSetVolume(volume: Double) {
    try { NuclearMediaService.setVolume(context, volume.toFloat()) } catch (_: Throwable) {}
  }

  @JavascriptInterface
  fun playbackPosition(): Double = try {
    NuclearMediaService.positionMs().toDouble()
  } catch (_: Throwable) {
    0.0
  }

  @JavascriptInterface
  fun playbackDuration(): Double = try {
    NuclearMediaService.durationMs().toDouble()
  } catch (_: Throwable) {
    0.0
  }

  /** Short haptic tick. kind: "light" | "medium" | "heavy" */
  @JavascriptInterface
  fun haptic(kind: String) {
    try {
      val vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        (context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager).defaultVibrator
      } else {
        @Suppress("DEPRECATION") context.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
      }
      if (!vibrator.hasVibrator()) return
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        val effect = when (kind) {
          "heavy" -> VibrationEffect.EFFECT_HEAVY_CLICK
          "medium" -> VibrationEffect.EFFECT_CLICK
          else -> VibrationEffect.EFFECT_TICK
        }
        vibrator.vibrate(VibrationEffect.createPredefined(effect))
      } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        val ms = when (kind) { "heavy" -> 30L; "medium" -> 18L; else -> 8L }
        vibrator.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE))
      } else {
        @Suppress("DEPRECATION") vibrator.vibrate(10L)
      }
    } catch (_: Exception) {
    }
  }

  @JavascriptInterface
  fun exportToPublicDownloads(sourcePath: String, displayName: String, mimeType: String): String {
    return try {
      val srcFile = File(sourcePath)
      if (!srcFile.exists() || !srcFile.isFile) {
        return "ERROR: source file not found"
      }
      val safeName = displayName
        .replace(Regex("[/\\\\:*?\"<>|]"), "_")
        .trim()
        .ifEmpty { srcFile.name }

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        val resolver = context.contentResolver
        val values = ContentValues().apply {
          put(MediaStore.Downloads.DISPLAY_NAME, safeName)
          put(MediaStore.Downloads.MIME_TYPE, mimeType)
          put(MediaStore.Downloads.RELATIVE_PATH, "${Environment.DIRECTORY_DOWNLOADS}/Nuclear")
          put(MediaStore.Downloads.IS_PENDING, 1)
        }
        val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
          ?: return "ERROR: MediaStore insert returned null"
        resolver.openOutputStream(uri)?.use { out ->
          srcFile.inputStream().use { input ->
            input.copyTo(out)
          }
        } ?: return "ERROR: failed to open MediaStore output stream"
        val doneValues = ContentValues().apply {
          put(MediaStore.Downloads.IS_PENDING, 0)
        }
        resolver.update(uri, doneValues, null, null)
        "OK:$uri"
      } else {
        @Suppress("DEPRECATION")
        val pubDir = File(
          Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS),
          "Nuclear",
        )
        pubDir.mkdirs()
        val destFile = File(pubDir, safeName)
        srcFile.copyTo(destFile, overwrite = true)
        "OK:${destFile.absolutePath}"
      }
    } catch (e: Exception) {
      "ERROR:${e.message ?: e.toString()}"
    }
  }
}
