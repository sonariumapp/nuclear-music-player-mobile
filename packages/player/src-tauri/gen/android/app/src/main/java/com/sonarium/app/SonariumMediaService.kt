package com.sonarium.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.content.IntentFilter
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.drawable.Icon
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.session.MediaNotification
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService
import androidx.media3.session.MediaStyleNotificationHelper
import androidx.media3.session.SessionResult
import com.google.common.collect.ImmutableList
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.UUID
import kotlin.concurrent.thread

/**
 * Media3 (ExoPlayer + MediaSessionService) playback service.
 *
 * ExoPlayer owns actual audio playback: background survival, audio focus,
 * wake/wifi locks, headphone-unplug pause. The web UI mirrors track metadata
 * into [update] and receives transport actions + playback events back through
 * [actionListener] / [eventListener] (wired to the WebView by MainActivity).
 */
class SonariumMediaService : MediaSessionService() {

  data class NowPlaying(
    val title: String,
    val artist: String,
    val album: String,
    val artworkUrl: String,
    val isPlaying: Boolean,
    val positionMs: Long,
    val durationMs: Long,
    val hasPrevious: Boolean,
    val hasNext: Boolean,
  )

  companion object {
    private const val CHANNEL_ID = "sonarium_playback"
    private const val NOTIFICATION_ID = 4242
    private const val POSITION_TICK_MS = 250L
    private const val ARTWORK_MAX_DIMENSION = 512
    // Refuse anything above this: real covers compress far smaller, so hitting
    // the cap means the body is not a cover we should spend memory on.
    private const val ARTWORK_MAX_BYTES = 20 * 1024 * 1024
    const val ACTION_PLAY = "com.sonarium.app.media.PLAY"
    const val ACTION_PAUSE = "com.sonarium.app.media.PAUSE"
    const val ACTION_NEXT = "com.sonarium.app.media.NEXT"
    const val ACTION_PREVIOUS = "com.sonarium.app.media.PREVIOUS"
    const val ACTION_STOP = "com.sonarium.app.media.STOP"

    /** (action, positionMs) -> forwarded to the WebView by MainActivity. */
    @Volatile var actionListener: ((String, Long) -> Unit)? = null

    /** JSON playback events (ready/ended/error/position) -> WebView. */
    @Volatile var eventListener: ((String) -> Unit)? = null

    @Volatile private var instance: SonariumMediaService? = null
    @Volatile private var pending: NowPlaying? = null

    private fun start(context: Context, forPlayback: Boolean) {
      if (instance != null) return
      if (!forPlayback) return
      val intent = Intent(context, SonariumMediaService::class.java)
      try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
          context.startForegroundService(intent)
        } else {
          context.startService(intent)
        }
      } catch (_: Exception) {
        // Background-start restrictions: will retry on next update from foreground.
      }
    }

    fun update(context: Context, state: NowPlaying) {
      val svc = instance
      if (svc != null) {
        svc.mainHandler.post { svc.apply(state) }
        return
      }
      pending = state
      start(context, state.isPlaying)
    }

    fun setSource(context: Context, url: String, startPositionMs: Long) {
      val svc = ensureStarted(context)
      svc?.mainHandler?.post { svc.applySource(url, startPositionMs) }
    }

    fun play(context: Context) {
      instance?.mainHandler?.post { instance?.player?.play() } ?: start(context, true)
    }

    fun pause(context: Context) {
      instance?.mainHandler?.post { instance?.player?.pause() }
    }

    fun seekTo(context: Context, positionMs: Long) {
      instance?.mainHandler?.post { instance?.player?.seekTo(positionMs) }
    }

    fun setVolume(context: Context, volume: Float) {
      instance?.mainHandler?.post { instance?.player?.volume = volume.coerceIn(0f, 1f) }
    }

    fun stopPlayback(context: Context) {
      val svc = instance ?: return
      svc.mainHandler.post { svc.stopPlaybackInternal() }
    }

    fun positionMs(): Long = instance?.player?.currentPosition ?: 0L

    fun durationMs(): Long = instance?.player?.duration?.takeIf { it != C.TIME_UNSET } ?: 0L

    fun stop(context: Context) {
      instance?.let { svc -> svc.mainHandler.post { svc.shutdown() } }
        ?: context.stopService(Intent(context, SonariumMediaService::class.java))
    }

    private fun ensureStarted(context: Context): SonariumMediaService? {
      instance?.let { return it }
      start(context, true)
      return instance
    }
  }

  private val mainHandler = Handler(Looper.getMainLooper())
  private lateinit var session: MediaSession
  private lateinit var player: ExoPlayer
  private var current: NowPlaying? = null
  private var artworkUrl: String? = null
  private var artwork: Bitmap? = null
  private var widgetHasNext = true
  private var widgetHasPrevious = true
  private var ticking = false
  private var awaitingReady = false
  private var isForeground = false
  private var metadataState: MediaMetadata? = null
  private val detachForegroundRunnable = Runnable {
    if (player.isPlaying.not() && isForeground) {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
        stopForeground(STOP_FOREGROUND_DETACH)
      } else {
        @Suppress("DEPRECATION") stopForeground(false)
      }
      isForeground = false
    }
  }

  private val noisyReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context?, intent: Intent?) {
      // Belt and braces: ExoPlayer already handles this via
      // setHandleAudioBecomingNoisy(true); this catches any gap.
      if (intent?.action == AudioManager.ACTION_AUDIO_BECOMING_NOISY) {
        player.pause()
      }
    }
  }
  private var noisyRegistered = false

  private val positionTicker = object : Runnable {
    override fun run() {
      if (!ticking) return
      val p = player
      if (p.isPlaying) {
        emit(
          "position",
          "positionMs" to p.currentPosition,
          "durationMs" to (p.duration.takeIf { it != C.TIME_UNSET } ?: 0L),
        )
        mainHandler.postDelayed(this, POSITION_TICK_MS)
      } else {
        ticking = false
      }
    }
  }

  private val playerListener = object : Player.Listener {
    override fun onPlaybackStateChanged(playbackState: Int) {
      when (playbackState) {
        Player.STATE_READY -> {
          awaitingReady = false
          emit("ready")
        }
        Player.STATE_ENDED -> {
          ticking = false
          emit("ended")
        }
        else -> {}
      }
    }

    override fun onIsPlayingChanged(isPlaying: Boolean) {
      if (isPlaying) {
        startTicking()
        registerNoisy()
        goForeground(buildNotification(nowPlayingFromPlayer()))
      } else {
        emit("position", "positionMs" to player.currentPosition, "durationMs" to durationMsSafe())
        stopTicking()
        unregisterNoisy()
        // Keep foreground protection for 60s on pause so brief track
        // transitions (next stream resolution) never let Android freeze us.
        notificationManager().notify(
          NOTIFICATION_ID,
          buildNotification(nowPlayingFromPlayer()),
        )
        mainHandler.removeCallbacks(detachForegroundRunnable)
        mainHandler.postDelayed(detachForegroundRunnable, 60_000L)
      }
    }

    override fun onPlayerError(error: androidx.media3.common.PlaybackException) {
      ticking = false
      emit(
        "error",
        "code" to (error.errorCodeName ?: "PLAYBACK_FAILED"),
        "message" to (error.message ?: "Playback error"),
      )
    }
  }

  private val sessionCallback = object : MediaSession.Callback {
    // Play/pause/seek go straight to the player. The queue lives in the web
    // UI, so next/previous are intercepted and handed over to it instead.
    override fun onPlayerCommandRequest(
      session: MediaSession,
      controller: MediaSession.ControllerInfo,
      command: Int,
    ): Int = when (command) {
      Player.COMMAND_SEEK_TO_NEXT, Player.COMMAND_SEEK_TO_NEXT_MEDIA_ITEM -> {
        dispatch("next")
        SessionResult.RESULT_SUCCESS
      }
      Player.COMMAND_SEEK_TO_PREVIOUS, Player.COMMAND_SEEK_TO_PREVIOUS_MEDIA_ITEM -> {
        dispatch("previous")
        SessionResult.RESULT_SUCCESS
      }
      Player.COMMAND_STOP -> {
        dispatch("pause")
        SessionResult.RESULT_INFO_SKIPPED
      }
      else -> SessionResult.RESULT_SUCCESS
    }
  }

  private val notificationProvider = object : MediaNotification.Provider {
    override fun createNotification(
      mediaSession: MediaSession,
      customLayout: ImmutableList<androidx.media3.session.CommandButton>,
      actionFactory: MediaNotification.ActionFactory,
      onNotificationChangedCallback: MediaNotification.Provider.Callback,
    ): MediaNotification {
      return MediaNotification(
        NOTIFICATION_ID,
        buildNotification(nowPlayingFromPlayer(), mediaSession, actionFactory),
      )
    }

    override fun handleCustomCommand(
      session: MediaSession,
      action: String,
      extras: android.os.Bundle,
    ): Boolean = false
  }

  override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaSession = session

  override fun onCreate() {
    super.onCreate()
    instance = this
    createChannel()

    player = ExoPlayer.Builder(this)
      .setAudioAttributes(
        AudioAttributes.Builder()
          .setUsage(C.USAGE_MEDIA)
          .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
          .build(),
        /* handleAudioFocus = */ true,
      )
      .setHandleAudioBecomingNoisy(true)
      // ExoPlayer acquires its own wake/wifi locks while playing.
      .setWakeMode(C.WAKE_MODE_LOCAL)
      .build()
    player.addListener(playerListener)

    session = MediaSession.Builder(this, player)
      // media3 1.8 requires unique session ids; a per-instance uuid keeps
      // restarts from colliding with a session that was not yet released.
      .setId(UUID.randomUUID().toString())
      .setSessionActivity(contentIntent())
      .setCallback(sessionCallback)
      .build()
    setMediaNotificationProvider(notificationProvider)
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    when (intent?.action) {
      ACTION_PLAY -> {
        dispatch("play")
        goForeground(buildNotification(nowPlayingFromPlayer()))
        return START_NOT_STICKY
      }
      ACTION_PAUSE -> {
        dispatch("pause")
        goForeground(buildNotification(nowPlayingFromPlayer()))
        return START_NOT_STICKY
      }
      ACTION_NEXT -> {
        dispatch("next")
        goForeground(buildNotification(nowPlayingFromPlayer()))
        return START_NOT_STICKY
      }
      ACTION_PREVIOUS -> {
        dispatch("previous")
        goForeground(buildNotification(nowPlayingFromPlayer()))
        return START_NOT_STICKY
      }
      ACTION_STOP -> {
        dispatch("pause")
        shutdown()
        return START_NOT_STICKY
      }
      else -> {
        // Started via startForegroundService (metadata update) or a media
        // button press: call startForeground promptly, then let Media3 handle
        // media button routing.
        val state = pending ?: current
        pending = null
        goForeground(buildNotification(state ?: defaultNowPlaying()))
        return super.onStartCommand(intent, flags, startId)
      }
    }
  }

  override fun onDestroy() {
    instance = null
    mainHandler.removeCallbacks(detachForegroundRunnable)
    stopTicking()
    unregisterNoisy()
    player.removeListener(playerListener)
    // release the session so media3's unique-id registry frees it; without
    // this the next onCreate throws "Session ID must be unique" and kills
    // the whole app.
    session.release()
    player.release()
    super.onDestroy()
  }

  // ---- Playback source ---------------------------------------------------

  private fun applySource(url: String, startPositionMs: Long) {
    val item = MediaItem.fromUri(url)
    if (startPositionMs > 0) {
      player.setMediaItem(item, startPositionMs)
    } else {
      player.setMediaItem(item)
    }
    awaitingReady = true
    player.prepare()
    syncSessionMetadata()
  }

  private fun stopPlaybackInternal() {
    stopTicking()
    player.stop()
    player.clearMediaItems()
  }

  // ---- Metadata / notification mirror ------------------------------------

  private fun apply(state: NowPlaying) {
    current = state
    widgetHasNext = state.hasNext
    widgetHasPrevious = state.hasPrevious

    if (state.artworkUrl != artworkUrl) {
      artworkUrl = state.artworkUrl
      artwork = null
      if (state.artworkUrl.isNotBlank()) loadArtwork(state.artworkUrl)
    }

    metadataState = mediaMetadataFrom(state)
    syncSessionMetadata()

    try {
      SonariumWidgetProvider.updateAll(this, state.title, state.artist, state.isPlaying, artwork)
    } catch (_: Exception) {}
    if (state.isPlaying) {
      mainHandler.removeCallbacks(detachForegroundRunnable)
      goForeground(buildNotification(nowPlayingFromPlayer()))
    } else {
      notificationManager().notify(NOTIFICATION_ID, buildNotification(nowPlayingFromPlayer()))
      mainHandler.removeCallbacks(detachForegroundRunnable)
      mainHandler.postDelayed(detachForegroundRunnable, 60_000L)
    }
  }

  private fun syncSessionMetadata() {
    val md = metadataState ?: return
    if (player.mediaItemCount == 0) return
    val index = player.currentMediaItemIndex
    val item = player.getMediaItemAt(index)
    val updated = item.buildUpon().setMediaMetadata(md).build()
    player.replaceMediaItem(index, updated)
  }

  private fun mediaMetadataFrom(state: NowPlaying): MediaMetadata =
    MediaMetadata.Builder()
      .setTitle(state.title)
      .setArtist(state.artist)
      .setAlbumTitle(state.album)
      .setMediaType(MediaMetadata.MEDIA_TYPE_MUSIC)
      .apply { if (state.artworkUrl.isNotBlank()) setArtworkUri(android.net.Uri.parse(state.artworkUrl)) }
      .build()

  private fun nowPlayingFromPlayer(): NowPlaying {
    val current = current
    val p = player
    return NowPlaying(
      title = current?.title ?: "Sonarium",
      artist = current?.artist ?: "",
      album = current?.album ?: "",
      artworkUrl = current?.artworkUrl ?: "",
      isPlaying = current?.isPlaying ?: p.isPlaying,
      positionMs = p.currentPosition,
      durationMs = durationMsSafe(),
      hasPrevious = widgetHasPrevious,
      hasNext = widgetHasNext,
    )
  }

  private fun defaultNowPlaying() =
    NowPlaying("Sonarium", "", "", "", true, 0, 0, false, false)

  private fun durationMsSafe(): Long =
    player.duration.takeIf { it != C.TIME_UNSET } ?: (current?.durationMs ?: 0L)

  // ---- JS event pump ------------------------------------------------------

  private fun emit(vararg pairs: Any) {
    // emit("ready") | emit("position", "positionMs" to x, "durationMs" to y) | emit("error", "code" to c, "message" to m)
    val json = buildString {
      append('{')
      append("\"type\":")
      val type = pairs[0] as String
      append('"').append(type).append('"')
      var i = 1
      while (i < pairs.size) {
        append(',')
        append('"').append(pairs[i] as String).append("\":")
        append(jsonValue(pairs[i + 1]))
        i += 2
      }
      append('}')
    }
    eventListener?.invoke(json)
  }

  private fun jsonValue(v: Any): String = when (v) {
    is Long, is Int -> v.toString()
    is Double -> v.toString()
    is Boolean -> v.toString()
    else -> "\"" + v.toString()
      .replace("\\", "\\\\")
      .replace("\"", "\\\"")
      .replace("\n", " ")
      .replace("\r", " ") + "\""
  }

  private fun startTicking() {
    if (ticking) return
    ticking = true
    mainHandler.post(positionTicker)
  }

  private fun stopTicking() {
    ticking = false
    mainHandler.removeCallbacks(positionTicker)
  }

  // ---- Service plumbing ---------------------------------------------------

  private fun goForeground(notification: Notification) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
    } else {
      startForeground(NOTIFICATION_ID, notification)
    }
    isForeground = true
  }

  private fun dispatch(action: String, positionMs: Long = 0) {
    actionListener?.invoke(action, positionMs)
  }

  private fun shutdown() {
    stopTicking()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
      stopForeground(STOP_FOREGROUND_REMOVE)
    } else {
      @Suppress("DEPRECATION") stopForeground(true)
    }
    stopPlaybackInternal()
    stopSelf()
  }

  private fun registerNoisy() {
    if (noisyRegistered) return
    val filter = IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      registerReceiver(noisyReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
    } else {
      registerReceiver(noisyReceiver, filter)
    }
    noisyRegistered = true
  }

  private fun unregisterNoisy() {
    if (!noisyRegistered) return
    try { unregisterReceiver(noisyReceiver) } catch (_: Exception) {}
    noisyRegistered = false
  }

  private fun loadArtwork(url: String) {
    thread(name = "sonarium-artwork") {
      val bmp = try {
        val conn = URL(url).openConnection() as HttpURLConnection
        conn.connectTimeout = 8000
        conn.readTimeout = 8000
        conn.setRequestProperty("User-Agent", "Mozilla/5.0 Sonarium")
        conn.inputStream.use { decodeBounded(it) }
      } catch (_: Throwable) {
        // Throwable, not Exception: OutOfMemoryError is an Error, and one
        // escaping this thread kills the whole process.
        null
      }
      if (bmp != null) {
        mainHandler.post {
          if (artworkUrl == url) {
            artwork = bmp
            current?.let {
              SonariumWidgetProvider.updateAll(this, it.title, it.artist, it.isPlaying, bmp)
            }
          }
        }
      }
    }
  }

  /**
   * Artwork URLs are untrusted sizes: a 3000x3000 cover decodes to ~36MB and
   * an 8000x8000 one to ~250MB, enough to OOM the process under memory
   * pressure. Read a capped buffer, decode bounds first, then sample down so
   * the full bitmap never materializes.
   */
  private fun decodeBounded(input: InputStream): Bitmap? {
    var bytes = ByteArray(1 shl 20)
    var read = 0
    while (read < ARTWORK_MAX_BYTES) {
      if (read == bytes.size) {
        bytes = bytes.copyOf(minOf(bytes.size * 2, ARTWORK_MAX_BYTES))
      }
      val n = input.read(bytes, read, bytes.size - read)
      if (n < 0) break
      read += n
    }
    // Hit the cap (or beyond): not a cover, refuse.
    if (read == ARTWORK_MAX_BYTES) return null

    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeByteArray(bytes, 0, read, bounds)
    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null

    val opts = BitmapFactory.Options().apply {
      inSampleSize = sampleSizeFor(bounds.outWidth, bounds.outHeight, ARTWORK_MAX_DIMENSION)
    }
    val decoded = BitmapFactory.decodeByteArray(bytes, 0, read, opts) ?: return null
    val scaled = scale(decoded)
    if (scaled !== decoded) decoded.recycle()
    return scaled
  }

  /** Largest power of two keeping the shorter side at or above [target]. */
  private fun sampleSizeFor(width: Int, height: Int, target: Int): Int {
    var sample = 1
    while (minOf(width, height) / (sample * 2) >= target) {
      sample *= 2
    }
    return sample
  }

  private fun scale(src: Bitmap): Bitmap {
    val max = ARTWORK_MAX_DIMENSION
    if (src.width <= max && src.height <= max) return src
    val ratio = minOf(max.toFloat() / src.width, max.toFloat() / src.height)
    val scaled = Bitmap.createScaledBitmap(src, (src.width * ratio).toInt(), (src.height * ratio).toInt(), true)
    if (scaled !== src) src.recycle()
    return scaled
  }

  private fun notificationManager() =
    getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

  private fun createChannel() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val channel = NotificationChannel(CHANNEL_ID, "Now playing", NotificationManager.IMPORTANCE_LOW).apply {
        description = "Media controls for the current track"
        setShowBadge(false)
        lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      }
      notificationManager().createNotificationChannel(channel)
    }
  }

  private fun contentIntent(): PendingIntent {
    val launch = packageManager.getLaunchIntentForPackage(packageName)
      ?: Intent(this, MainActivity::class.java)
    launch.flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT
    return PendingIntent.getActivity(this, 0, launch, pendingFlags())
  }

  private fun pendingFlags() =
    PendingIntent.FLAG_UPDATE_CURRENT or
      (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0)

  private fun buildNotification(
    state: NowPlaying,
    mediaSession: MediaSession? = null,
    actionFactory: MediaNotification.ActionFactory? = null,
  ): Notification {
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Notification.Builder(this, CHANNEL_ID)
    } else {
      @Suppress("DEPRECATION") Notification.Builder(this)
    }

    val playPause = if (actionFactory != null && mediaSession != null) {
      Notification.Action.Builder(
        Icon.createWithResource(this, if (state.isPlaying) android.R.drawable.ic_media_pause else android.R.drawable.ic_media_play),
        if (state.isPlaying) "Pause" else "Play",
        actionFactory.createMediaActionPendingIntent(
          mediaSession,
          Player.COMMAND_PLAY_PAUSE.toLong(),
        ),
      ).build()
    } else {
      serviceAction(
        if (state.isPlaying) android.R.drawable.ic_media_pause else android.R.drawable.ic_media_play,
        if (state.isPlaying) "Pause" else "Play",
        serviceIntent(if (state.isPlaying) ACTION_PAUSE else ACTION_PLAY, if (state.isPlaying) 2 else 1),
      )
    }

    val style: Notification.Style = mediaSession?.let {
      MediaStyleNotificationHelper.MediaStyle(it).setShowActionsInCompactView(0, 1, 2) as Notification.Style
    } ?: Notification.MediaStyle()

    return builder
      .setSmallIcon(R.drawable.ic_stat_sonarium)
      .setContentTitle(state.title)
      .setContentText(state.artist)
      .setSubText(state.album.ifBlank { null })
      .setLargeIcon(artwork)
      .setContentIntent(contentIntent())
      .setDeleteIntent(serviceIntent(ACTION_STOP, 5))
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setCategory(Notification.CATEGORY_TRANSPORT)
      .setOnlyAlertOnce(true)
      .setShowWhen(false)
      .setOngoing(state.isPlaying)
      .apply {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
          setColorized(true)
        }
      }
      .addAction(previousAction(actionFactory, mediaSession))
      .addAction(playPause)
      .addAction(nextAction(actionFactory, mediaSession))
      .setStyle(style)
      .build()
  }

  private fun previousAction(
    actionFactory: MediaNotification.ActionFactory?,
    mediaSession: MediaSession?,
  ): Notification.Action = if (actionFactory != null && mediaSession != null) {
    Notification.Action.Builder(
      Icon.createWithResource(this, android.R.drawable.ic_media_previous),
      "Previous",
            actionFactory.createMediaActionPendingIntent(mediaSession, Player.COMMAND_SEEK_TO_PREVIOUS.toLong()),
    ).build()
  } else {
    serviceAction(
      android.R.drawable.ic_media_previous,
      "Previous",
      serviceIntent(ACTION_PREVIOUS, 3),
    )
  }

  private fun nextAction(
    actionFactory: MediaNotification.ActionFactory?,
    mediaSession: MediaSession?,
  ): Notification.Action = if (actionFactory != null && mediaSession != null) {
    Notification.Action.Builder(
      Icon.createWithResource(this, android.R.drawable.ic_media_next),
      "Next",
            actionFactory.createMediaActionPendingIntent(mediaSession, Player.COMMAND_SEEK_TO_NEXT.toLong()),
    ).build()
  } else {
    serviceAction(
      android.R.drawable.ic_media_next,
      "Next",
      serviceIntent(ACTION_NEXT, 4),
    )
  }

  private fun serviceAction(iconRes: Int, title: String, intent: PendingIntent): Notification.Action =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      Notification.Action.Builder(Icon.createWithResource(this, iconRes), title, intent).build()
    } else {
      @Suppress("DEPRECATION") Notification.Action.Builder(iconRes, title, intent).build()
    }

  private fun serviceIntent(action: String, requestCode: Int): PendingIntent {
    val i = Intent(this, SonariumMediaService::class.java).setAction(action)
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      PendingIntent.getForegroundService(this, requestCode, i, pendingFlags())
    } else {
      PendingIntent.getService(this, requestCode, i, pendingFlags())
    }
  }
}
