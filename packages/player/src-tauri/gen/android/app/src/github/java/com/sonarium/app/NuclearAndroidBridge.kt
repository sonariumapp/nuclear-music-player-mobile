package com.sonarium.app

import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.content.pm.Signature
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
import android.util.Log
import android.webkit.JavascriptInterface
import androidx.core.content.FileProvider
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/**
 * GITHUB flavor bridge. Same API as the foss flavor plus a minimal, hardened
 * APK self-updater: HTTPS-only, incremental SHA-256 verification, APK magic +
 * minimum-size sanity checks before handing the file to the package installer.
 * Fire and forget; failures are logged, no progress callback.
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

  // --- Hardened self-updater (github flavor only) ---

  /** Downloads @apkUrl over HTTPS, verifies SHA-256, then hands it to the installer. */
  @JavascriptInterface
  fun downloadAndInstallApk(apkUrl: String, expectedSha256: String) {
    // Reject early: non-HTTPS URLs and missing expected digest are never accepted.
    if (expectedSha256.isBlank()) {
      Log.e(TAG, "Update rejected: expectedSha256 is empty")
      return
    }
    if (Uri.parse(apkUrl).scheme?.lowercase() != "https") {
      Log.e(TAG, "Update rejected: APK URL is not HTTPS")
      return
    }

    Thread {
      val updatesDir = File(context.cacheDir, "updates").apply { mkdirs() }
      val partFile = File(updatesDir, "nuclear-update.apk.part")
      val finalFile = File(updatesDir, "nuclear-update.apk")
      try {
        // Manual redirect loop so every hop can be re-checked for HTTPS.
        var currentUrl = apkUrl
        var conn: HttpURLConnection? = null
        for (hop in 0..6) {
          val parsed = URL(currentUrl)
          if (parsed.protocol != "https") {
            throw SecurityException("Refusing non-HTTPS redirect to $currentUrl")
          }
          val candidate = (parsed.openConnection() as HttpURLConnection).apply {
            instanceFollowRedirects = false
            connectTimeout = 20_000
            readTimeout = 60_000
            setRequestProperty("User-Agent", "Sonarium-Android-Updater/1.0")
          }
          val code = candidate.responseCode
          if (code in setOf(301, 302, 303, 307, 308)) {
            val location = candidate.getHeaderField("Location")
            candidate.disconnect()
            if (location.isNullOrBlank()) {
              throw IllegalStateException("Redirect without Location header (HTTP $code)")
            }
            currentUrl = URL(URL(currentUrl), location).toString()
            continue
          }
          conn = candidate
          break
        }

        val activeConn = conn ?: throw IllegalStateException("Too many HTTP redirects")
        try {
          val status = activeConn.responseCode
          if (status !in 200..299) {
            throw IllegalStateException("Download failed (HTTP $status)")
          }

          val digest = MessageDigest.getInstance("SHA-256")
          val buffer = ByteArray(32 * 1024)
          val magic = ByteArray(4)
          var magicLen = 0
          var totalBytes = 0L

          activeConn.inputStream.use { input ->
            partFile.outputStream().use { out ->
              while (true) {
                val read = input.read(buffer)
                if (read <= 0) break
                digest.update(buffer, 0, read)
                if (magicLen < 4) {
                  val take = (4 - magicLen).coerceAtMost(read)
                  System.arraycopy(buffer, 0, magic, magicLen, take)
                  magicLen += take
                }
                out.write(buffer, 0, read)
                totalBytes += read
              }
            }
          }

          if (
            magicLen < 4 ||
            magic[0] != 0x50.toByte() ||
            magic[1] != 0x4B.toByte() ||
            magic[2] != 0x03.toByte() ||
            magic[3] != 0x04.toByte()
          ) {
            throw IllegalStateException("Downloaded file is not a valid APK")
          }
          if (totalBytes <= 5_000_000L) {
            throw IllegalStateException("Downloaded APK is unexpectedly small ($totalBytes bytes)")
          }

          val actualHex = digest.digest().joinToString("") { "%02x".format(it) }
          val expectedHex = expectedSha256
            .trim()
            .lowercase()
            .replace(":", "")
          // Constant-time comparison to avoid leaking the digest prefix.
          if (!MessageDigest.isEqual(actualHex.toByteArray(), expectedHex.toByteArray())) {
            throw SecurityException("SHA-256 mismatch: expected $expectedHex, got $actualHex")
          }

          if (finalFile.exists()) {
            finalFile.delete()
          }
          if (!partFile.renameTo(finalFile)) {
            partFile.copyTo(finalFile, overwrite = true)
            partFile.delete()
          }
        } finally {
          activeConn.disconnect()
        }

        verifySignerMatch(finalFile)
        installApk(finalFile)
      } catch (e: Throwable) {
        partFile.delete()
        finalFile.delete()
        Log.e(TAG, "APK update failed", e)
      }
    }.start()
  }

  /** Hands a verified APK to the package installer, requesting unknown-source
   *  permission first on API 26+. The user must retry after granting; there is
   *  intentionally no pending-install resume (no Activity hook lives here). */
  private fun installApk(apkFile: File) {
    try {
      val pm = context.packageManager
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !pm.canRequestPackageInstalls()) {
        val settingsIntent = Intent(
          Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
          Uri.parse("package:${context.packageName}"),
        ).apply {
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(settingsIntent)
        Log.w(TAG, "Install permission missing; opened settings. Retry the update after granting.")
        return
      }
      val contentUri = FileProvider.getUriForFile(
        context,
        "${context.packageName}.fileprovider",
        apkFile,
      )
      val installIntent = Intent(Intent.ACTION_VIEW).apply {
        setDataAndType(contentUri, "application/vnd.android.package-archive")
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      context.startActivity(installIntent)
    } catch (e: Throwable) {
      Log.e(TAG, "Failed to launch APK installer", e)
    }
  }

  /** Provenance: whoever controls the release controls both the APK and its
    *  digest, so a digest match proves nothing about the publisher. Refuse an
    *  update signed by a different identity than the running app. */
  @Suppress("DEPRECATION")
  private fun verifySignerMatch(apkFile: File) {
    val pm = context.packageManager
    // GET_SIGNATURES stays alongside the modern flag on P+: some API 28-29
    // and OEM builds only populate signer info when the legacy flag is set.
    val flags =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
        PackageManager.GET_SIGNING_CERTIFICATES or PackageManager.GET_SIGNATURES
      } else {
        PackageManager.GET_SIGNATURES
      }
    val archiveInfo = pm.getPackageArchiveInfo(apkFile.absolutePath, flags)
      ?: throw SecurityException("Downloaded APK cannot be parsed as a package")
    val installedSigners = signerFingerprints(pm.getPackageInfo(context.packageName, flags))
    val archiveSigners = signerFingerprints(archiveInfo)
    if (installedSigners.isEmpty() || archiveSigners.isEmpty()) {
      throw SecurityException("Signer info unavailable for update check")
    }
    if (installedSigners != archiveSigners) {
      throw SecurityException("Update APK signer does not match the installed app")
    }
  }

  /** SHA-256 fingerprints (lowercase hex, no separators) of a package's signers,
    *  or an empty set when signer info is unavailable. */
  @Suppress("DEPRECATION")
  private fun signerFingerprints(info: PackageInfo): Set<String> {
    val fromSigningInfo =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
        info.signingInfo?.apkContentsSigners
      } else {
        null
      }
    // Gating builds leave signingInfo null but fill the legacy signatures
    // array when GET_SIGNATURES is requested, so use it as the fallback.
    val signatures = fromSigningInfo ?: info.signatures
    if (signatures.isNullOrEmpty()) return emptySet()
    val digest = MessageDigest.getInstance("SHA-256")
    return signatures.map { signature ->
      digest.digest(signature.toByteArray()).joinToString("") { "%02x".format(it) }
    }.toSet()
  }

  private companion object {
    const val TAG = "SonariumUpdater"
  }
}
