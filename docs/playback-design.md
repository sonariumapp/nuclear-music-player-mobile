# playback design

android playback architecture in `sonarium-app`. this document separates what
the current tree actually does from the target the maintainer decided on.

scope: android. the desktop app also uses hifi's `<audio>`, but the service,
media session and notification work described here are android-only.

baseline: `packages/player` at `1.0.0-beta.6`. line numbers refer to the
current tree. links point at the file and line they cite, for example
[SonariumMediaService.kt:296](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L296).

> **target vs current.** today the webview plays audible audio. media3 owns the
> notification, lock screen, widget and session, but its exoplayer instance has
> no source and does not render sound. the target decision is media3/exoplayer
> as the authoritative player. that target is **not implemented** in this tree.
> every target statement below is explicitly marked.

## current path at a glance

```
react ui
  queueStore + soundStore
        |
        v
  hifi <Sound>  ->  hidden <audio>  ->  webview decoder  ->  android output
        |
        +-> androidMediaBridge -> SonariumAndroid.updateMediaSession
                                      |
                                      v
                          SonariumMediaService
                          MediaSession + notification + widget
                                      |
                    next / previous -> actionListener -> JS
                    play / pause    -> ExoPlayer (idle today)
```

the audible path and the control path are separate. that split is the main
thing the target migration has to remove.

## android service lifecycle

### activity

`MainActivity` extends `TauriActivity` and is declared `singleTask` with
`configChanges` for rotation and ui mode
([MainActivity.kt:26](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/MainActivity.kt#L26),
[AndroidManifest.xml:22](../packages/player/src-tauri/gen/android/app/src/main/AndroidManifest.xml#L22)).
configuration changes do not recreate the activity, so the webview and its
audio element normally survive rotation.

| stage | what happens | evidence |
| --- | --- | --- |
| `onCreate` | edge-to-edge setup, notification permission request on api 33+, partial wake lock acquired | [MainActivity.kt:115](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/MainActivity.kt#L115) |
| `onWebViewCreate` | registers the `SonariumAndroid` javascript interface, installs the service action and event listeners, allows media without a user gesture | [MainActivity.kt:163](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/MainActivity.kt#L163) |
| `onPause` | calls `webView.onResume()` and `resumeTimers()` to keep webview audio and js timers alive | [MainActivity.kt:194](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/MainActivity.kt#L194) |
| `onStop` | repeats the same resume calls and dispatches a visible window state | [MainActivity.kt:201](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/MainActivity.kt#L201) |
| `onDestroy` | clears the native listeners, stops the service, releases the wake lock | [MainActivity.kt:209](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/MainActivity.kt#L209) |

the `onPause` and `onStop` overrides are load-bearing for background playback
today. they keep the webview alive instead of handing playback to a native
player.

### service

the service is declared `exported=false` with
`foregroundServiceType="mediaPlayback"`
([AndroidManifest.xml:36](../packages/player/src-tauri/gen/android/app/src/main/AndroidManifest.xml#L36)).
it is a `MediaSessionService`
([SonariumMediaService.kt:45](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L45)).

| stage | what happens | evidence |
| --- | --- | --- |
| start | `start()` only starts for playback, uses `startForegroundService` on api 26+, and swallows background-start failures | [SonariumMediaService.kt:82](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L82) |
| metadata update before service exists | stores one `pending` snapshot in a static field and starts only if `state.isPlaying` | [SonariumMediaService.kt:97](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L97) |
| `onCreate` | creates the notification channel, builds exoplayer, builds the media session, installs the custom notification provider | [SonariumMediaService.kt:291](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L291) |
| `onStartCommand` | play, pause, next and previous are dispatched back to js; stop dispatches pause and shuts down; media-button starts fall through to `MediaSessionService` | [SonariumMediaService.kt:320](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L320) |
| foreground | calls `startForeground` with `FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK` on api 29+ | [SonariumMediaService.kt:507](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L507) |
| pause | updates the notification, keeps foreground protection for 60 seconds, then detaches | [SonariumMediaService.kt:215](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L215) |
| `onDestroy` | clears the static instance, removes callbacks, unregisters the noisy receiver, releases the session and player | [SonariumMediaService.kt:359](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L359) |

the notification channel is `sonarium_playback`, named `Now playing`, importance
`IMPORTANCE_LOW`, no badge, public lock-screen visibility
([SonariumMediaService.kt:628](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L628)).
the notification id is `4242`
([SonariumMediaService.kt:61](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L61)).
the notification uses `MediaStyle`, previous, play/pause and next actions, an
ongoing flag while playing, and `ACTION_STOP` as the delete intent
([SonariumMediaService.kt:650](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L650)).

### process death and service recreation

no `android:process` attribute is set, so the activity and service run in the
default process and process death takes both. there is no `onTaskRemoved`
override in `SonariumMediaService.kt`, and the service does not persist its
source, queue, position or `NowPlaying` state.
`instance` and `pending` are in-memory companion fields
([SonariumMediaService.kt:79](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L79)).
the explicit `onStartCommand` action branches return `START_NOT_STICKY`
([SonariumMediaService.kt:325](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L325));
the metadata path defers to `MediaSessionService`'s own return value.

if the process is recreated, `onCreate` builds an empty exoplayer and an empty
media session. nothing restores the last track, position or queue. the js side
does restore the queue from `queue.json`, but the restored items are reset to
`idle`, their resolved stream state is stripped, and nothing calls `startTrack`
or `play`
([persistence.ts:74](../packages/player/src/stores/queue/persistence.ts#L74)).
a test asserts the restored queue is stopped and `startTrack` was not called
([queueStore.test.ts:441](../packages/player/src/stores/queue/queueStore.test.ts#L441)).

in practice: cold start restores the queue paused. pressing play resolves a
fresh stream through the js resolver. the native session is recreated only when
playback starts again.

## media3 version and dependencies

media3 is declared in gradle only:

- `androidx.media3:media3-exoplayer:1.8.0`
- `androidx.media3:media3-exoplayer-hls:1.8.0`
- `androidx.media3:media3-session:1.8.0`
- `androidx.media3:media3-common:1.8.0`

evidence: [app/build.gradle.kts:120](../packages/player/src-tauri/gen/android/app/build.gradle.kts#L120).
the app uses `compileSdk = 36`, `minSdk = 24`, `targetSdk = 36`
([app/build.gradle.kts:36](../packages/player/src-tauri/gen/android/app/build.gradle.kts#L36)).
the hls extension is included, but the current webview path also has its own hls
and fmp4 handling.

`src-tauri/Cargo.toml` declares tauri `2.7.0` and no media3 crate
([Cargo.toml:23](../packages/player/src-tauri/Cargo.toml#L23)). there is no
cargo-side android audio engine. media3 1.8.0 is the whole native audio stack.

the session id is a random uuid per service instance, with a comment that media3
1.8 requires unique session ids so a restart cannot collide with a session that
was not released
([SonariumMediaService.kt:310](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L310)).

## current ownership

| concern | current owner | evidence |
| --- | --- | --- |
| audible decode and output | webview `<audio>` | [SoundProvider.tsx:111](../packages/player/src/components/SoundProvider.tsx#L111), [Sound.tsx:123](../packages/hifi/src/Sound.tsx#L123) |
| queue | zustand `queueStore` | [queueStore.ts:15](../packages/player/src/stores/queue/queueStore.ts#L15) |
| playback status, position, duration | zustand `soundStore`, fed by html audio time updates | [SoundProvider.tsx:78](../packages/player/src/components/SoundProvider.tsx#L78), [soundStore.ts:35](../packages/player/src/stores/soundStore.ts#L35) |
| notification, lock screen, widget, session metadata | `SonariumMediaService` | [SonariumMediaService.kt:395](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L395) |
| native player | idle exoplayer, no source | [SonariumMediaService.kt:296](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L296), [SonariumMediaService.kt:375](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L375) |
| dsp and replaygain | web audio graph attached to `<audio>` | [mobileEnhancements.ts:513](../packages/player/src/services/mobileEnhancements.ts#L513) |

the audible owner is the webview. `SoundProvider` renders hifi's `Sound`, which
renders one hidden `<audio>` element. time updates from that element write into
`soundStore` through `updatePlayback`.

the control-surface owner is the service. `androidMediaBridge` subscribes to
`queueStore` and `soundStore` and sends a snapshot through
`SonariumAndroid.updateMediaSession`
([androidMediaBridge.ts:92](../packages/player/src/services/androidMediaBridge.ts#L92)).
the bridge sends title, artist, album, artwork, playing state, position,
duration, has-previous and has-next
([androidMediaBridge.ts:141](../packages/player/src/services/androidMediaBridge.ts#L141)).
the java bridge forwards that to `SonariumMediaService.update`
([SonariumAndroidBridge.kt:127](../packages/player/src-tauri/gen/android/app/src/github/java/com/sonarium/app/SonariumAndroidBridge.kt#L127)).
line numbers cite the github flavor; the foss flavor contains the same bridge
method.

native output plumbing exists but is not mounted:

- the bridge exposes `playbackSetSource`, `playbackPlay`, `playbackPause`,
  `playbackSeek`, `playbackStop`, `playbackSetVolume`, `playbackPosition` and
  `playbackDuration`
  ([SonariumAndroidBridge.kt:175](../packages/player/src-tauri/gen/android/app/src/github/java/com/sonarium/app/SonariumAndroidBridge.kt#L175)).
- `NativeSound` implements the hifi `Sound` prop contract on top of those calls
  ([NativeSound.tsx:17](../packages/player/src/components/NativeSound.tsx#L17)).
- no module imports `NativeSound`. `SoundProvider` renders hifi `Sound`, and the
  only call to `playbackSetSource` is inside `NativeSound.tsx` itself.

so the native player is built, configured and exposed, but never receives a
source in this tree.

## target ownership

maintainer decision: **media3/exoplayer should be authoritative**. the webview
becomes the ui and persistence client. it should not own the audio clock or the
audible stream.

target shape:

```
react ui
  queueStore (persisted ui model)
        |
        v
  bridge -> media3 playlist + exoplayer + media session
        |                         |
        |                         +-> notification / lock screen / keys
        v
  player state events -> soundStore (view state only)
```

nothing below is current behavior. it is the list of ownership moves required to
reach the target.

| concern | current | target |
| --- | --- | --- |
| queue | js `queueStore` is authoritative; native sees one media item at a time | media3 playlist is authoritative for playback order, repeat and shuffle; js persists and renders the queue |
| playback state | `soundStore` drives the ui and the notification snapshot | exoplayer player events drive both; js mirrors them for the ui |
| position and seek | html audio `currentTime` feeds `soundStore.seek`; bridge pushes that into the session | `player.currentPosition` is authoritative; seek commands go to `player.seekTo` |
| dsp | web audio graph on `<audio>` | a media3 audio processor or sink-level stage, or an explicit decision to drop dsp for native playback |
| replaygain | web audio gain node before preamp | applied inside the native audio pipeline, not in the webview |
| metadata | js snapshot through the bridge | media items carry metadata and artwork; the session derives the notification from the player |
| transport | play/pause hits the session player; next/previous dispatch to js | all transport commands operate the same media3 player and playlist |
| error recovery | js sees html audio errors and re-resolves | media3 playback errors trigger the same resolver, then replace the media item and restore position |
| persistence | queue store only | queue plus current item and position, enough to restore paused |

the hard constraint: web audio cannot process exoplayer output. once exoplayer
is the audible owner, the existing web audio chain no longer sees the samples.
dsp and replaygain either move into the native pipeline or stop applying. that
decision has to be explicit before the switch.

## audio focus and noisy routes

exoplayer is configured with media usage, music content type, audio focus
handling and becoming-noisy handling:

- `AudioAttributes` usage `C.USAGE_MEDIA`, content type
  `C.AUDIO_CONTENT_TYPE_MUSIC`, `handleAudioFocus = true`
  ([SonariumMediaService.kt:296](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L296)).
- `setHandleAudioBecomingNoisy(true)`
  ([SonariumMediaService.kt:304](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L304)).
- wake mode `C.WAKE_MODE_LOCAL`, so exoplayer acquires wake and wifi locks while
  playing
  ([SonariumMediaService.kt:305](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L305)).

there is also a manual `ACTION_AUDIO_BECOMING_NOISY` receiver. it is registered
when exoplayer reports `isPlaying == true`, unregistered when it stops, and its
`onReceive` pauses the exoplayer instance
([SonariumMediaService.kt:172](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L172),
[SonariumMediaService.kt:531](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L531)).
the comment calls it belt and braces because exoplayer already handles noisy
routes.

there is no direct `AudioManager.requestAudioFocus` call in the android source.
focus is delegated to exoplayer's `handleAudioFocus` setting.

current-state caveat: because exoplayer has no source and never reports playing
in normal use, neither the exoplayer focus handling nor the manual noisy
receiver currently guards the audible webview stream. the receiver is only
registered from exoplayer's `onIsPlayingChanged(true)`. audio focus for the html
audio element is whatever the webview does internally; this tree does not
control it. treat that as unverified until measured on a device.

## queue ownership

the js queue is the only real queue today:

- queue items and `currentIndex` live in `queueStore`
  ([queueStore.ts:15](../packages/player/src/stores/queue/queueStore.ts#L15)).
- `goToNext` and `goToPrevious` move the index, emit a skip, stop the sound
  store and persist the queue
  ([navigation.ts:73](../packages/player/src/stores/queue/actions/navigation.ts#L73)).
- persistence writes `queue.items`, `queue.currentIndex`, `queue.playOrder` and
  `queue.playCursor` to `queue.json`
  ([persistence.ts:41](../packages/player/src/stores/queue/persistence.ts#L41)).

the native service only mirrors one item. `applySource` calls
`player.setMediaItem` followed by `prepare`, and metadata updates call
`replaceMediaItem` on the current index
([SonariumMediaService.kt:375](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L375),
[SonariumMediaService.kt:422](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L422)).
there is no native playlist, repeat mode or shuffle state.

the session callback deliberately intercepts next and previous and hands them to
js, because the queue lives in the webview. play, pause and seek are left to the
player:

- next commands dispatch `"next"`
- previous commands dispatch `"previous"`
- stop dispatches `"pause"` and returns `RESULT_INFO_SKIPPED`

evidence: [SonariumMediaService.kt:245](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L245).

the bridge snapshot has two small mismatches worth knowing:

- `hasPrevious` is hardcoded `true`
  ([androidMediaBridge.ts:110](../packages/player/src/services/androidMediaBridge.ts#L110)).
- `hasNext` is `currentIndex < items.length - 1` or repeat-all
  ([androidMediaBridge.ts:105](../packages/player/src/services/androidMediaBridge.ts#L105)).

transport routing as currently wired:

| trigger | current route | reaches audible audio? |
| --- | --- | --- |
| notification or lock screen next/previous | media session callback -> `dispatch` -> `actionListener` -> `__NUCLEAR_MEDIA_ACTION__` -> js queue | yes, js changes the item and the webview resolves/plays it |
| notification or lock screen play/pause | notification action factory -> media session -> exoplayer `play()` / `pause()` | no in the current wiring; exoplayer has no source |
| service intent `ACTION_PLAY` / `ACTION_PAUSE` | `onStartCommand` -> `dispatch` -> js | only the fallback notification path uses these intents; the custom provider uses the session action factory |
| lock-screen seek | media session -> exoplayer `seekTo` | no in the current wiring; exoplayer has no source |
| physical keyboard media keys | `KeypadNavigation` -> `playbackManager` / queue | yes, when the webview receives keydown |
| notification dismiss | delete intent `ACTION_STOP` -> dispatch pause and shutdown | pauses js audio and removes the service |

evidence for the notification action factory:
[SonariumMediaService.kt:661](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L661).
the fallback service-intent actions only run when `actionFactory` or
`mediaSession` is null, which the custom provider does not do
([SonariumMediaService.kt:269](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L269)).
this is why play/pause from system surfaces is a known gap, not a working path.

## recovery behavior

### stream expiry

a candidate is expired when:

- its url has an `expire` parameter and now is past that timestamp minus 60
  seconds, or
- its recorded resolution time is older than the stream expiry setting, default
  30 minutes.

evidence: [streamingHost.ts:108](../packages/player/src/services/streamingHost.ts#L108).
`hasFreshStream` combines a present stream, a resolution timestamp and the
expiry check
([streamingHost.ts:133](../packages/player/src/services/streamingHost.ts#L133)).

### resolution and candidate fallback

resolution order:

1. a finished download, served from the local loopback stream server, with its
   replaygain tags merged into the track if present
   ([streamResolution.ts:37](../packages/player/src/services/streamResolution/streamResolution.ts#L37)).
2. a local, blob, data, file, tauri or asset url
   ([streamResolution.ts:123](../packages/player/src/services/streamResolution/streamResolution.ts#L123)).
3. provider candidates in order. a failed candidate is removed and the next is
   tried recursively
   ([streamResolution.ts:184](../packages/player/src/services/streamResolution/streamResolution.ts#L184)).
4. no provider, no candidates or all candidates failed marks the item as error
   ([streamResolution.ts:150](../packages/player/src/services/streamResolution/streamResolution.ts#L150)).

on a playback error, `playbackManager.sourceFailed`:

- treats 403, forbidden, format error, media element error, network and
  unsupported src as stale-stream signals, then emits `streamSourceInvalid`
  ([playbackManager.ts:218](../packages/player/src/services/playback/playbackManager.ts#L218)).
- if more than one candidate exists, removes the failed head candidate and keeps
  the pending play request
  ([playbackManager.ts:231](../packages/player/src/services/playback/playbackManager.ts#L231)).
- otherwise stops playback and marks the item as error
  ([playbackManager.ts:240](../packages/player/src/services/playback/playbackManager.ts#L240)).

`useStreamRecovery` listens for `streamSourceInvalid`, allows two attempts per
item, throws away the candidate list and resolves fresh streams, and carries the
current position into the retry
([useStreamRecovery.ts:10](../packages/player/src/hooks/useStreamRecovery.ts#L10),
[streamResolution.ts:170](../packages/player/src/services/streamResolution/streamResolution.ts#L170)).
auto-play is preserved only when the sound store was playing or a play request
was pending.

there is also a premature-eof guard: if playback ends well before the reported
duration, it retries the same item once before advancing
([playbackManager.ts:160](../packages/player/src/services/playback/playbackManager.ts#L160)).

### native errors are not connected today

exoplayer emits `ready`, `ended`, `position` and `error` json through
`eventListener`
([SonariumMediaService.kt:200](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L200)).
`MainActivity` forwards that to `window.__NUCLEAR_NATIVE_PLAYBACK__`
([MainActivity.kt:184](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/MainActivity.kt#L184)).
the only code that defines that handler is `NativeSound`, which is not mounted.
so in the current tree native errors are emitted to a handler that does not
exist, and the js recovery path above only sees html audio errors.

## known gaps

| id | gap | impact | evidence |
| --- | --- | --- | --- |
| g1 | two playback owners: audible webview audio and an idle exoplayer | state can disagree, and native controls cannot trust the player | [SoundProvider.tsx:111](../packages/player/src/components/SoundProvider.tsx#L111), [SonariumMediaService.kt:296](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L296) |
| g2 | notification and lock-screen play/pause go to the session player, not js | on the current wiring they do not control the audible stream | [SonariumMediaService.kt:661](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L661) |
| g3 | native service has no playlist | next/previous cannot be handled natively; they must round-trip through js | [SonariumMediaService.kt:422](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L422) |
| g4 | `hasPrevious` is always true | previous control can be shown when there is no previous item | [androidMediaBridge.ts:110](../packages/player/src/services/androidMediaBridge.ts#L110) |
| g5 | service starts only when the snapshot says playing | a paused metadata update does not create a session or notification | [SonariumMediaService.kt:97](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L97) |
| g6 | focus and noisy config protects the idle exoplayer, not the webview stream | headphone unplug and focus loss are not app-controlled today | [SonariumMediaService.kt:304](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L304), [SonariumMediaService.kt:215](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L215) |
| g7 | native position and duration are never authoritative | the session has no real playback clock; notification progress and lock-screen seek are weak | [SonariumMediaService.kt:133](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L133) |
| g8 | dsp and replaygain are attached to the web audio graph | they cannot process exoplayer output | [mobileEnhancements.ts:513](../packages/player/src/services/mobileEnhancements.ts#L513) |
| g9 | native playback plumbing is dead code | `NativeSound` and the `playback*` bridge calls are unused, so they can rot | [NativeSound.tsx:13](../packages/player/src/components/NativeSound.tsx#L13) |
| g10 | native events are emitted to an unhandled window function | native errors never reach the js recovery path | [MainActivity.kt:184](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/MainActivity.kt#L184) |
| g11 | no service state persistence and no resume | process death loses the source and position; the restored queue is paused | [SonariumMediaService.kt:79](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt#L79), [persistence.ts:82](../packages/player/src/stores/queue/persistence.ts#L82) |
| g12 | background audio relies on forcing the webview resumed | nonstandard lifecycle workaround, device behavior varies by oem | [MainActivity.kt:194](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/MainActivity.kt#L194) |
| g13 | no android instrumentation tests | service, notification, media session and usb paths are untested in ci | [ci.yml:40](../.github/workflows/ci.yml#L40) |

## migration checklist

the order matters. each phase should be shippable behind a flag until the last
one.

### phase 0: freeze and measure

- [ ] add unit tests for the bridge snapshot: item id, playing state,
      has-previous, has-next, duration and artwork selection.
- [ ] add unit tests for queue-to-media-item translation before any native queue
      exists.
- [ ] record baseline device behavior: notification play/pause, lock-screen
      seek, headphone unplug, bluetooth avrcp, process death, restored queue.
- [ ] decide the dsp answer: native audio processor, sink-level gain, or an
      explicit feature loss for native playback.

### phase 1: make exoplayer audible

- [ ] wire `NativeSound` into `SoundProvider` behind a setting or build flag, or
      replace it with a new adapter that keeps the same `SoundProps` contract.
- [ ] send `playbackSetSource` for every resolved source, including local
      loopback urls, hls and blob urls.
- [ ] verify exoplayer handles the same source set as the webview path: m4a,
      webm/opus, hls, fmp4 and local http.
- [ ] keep the webview `<audio>` path intact as the rollback until phase 5.

### phase 2: move the queue

- [ ] build media3 `MediaItem`s from `queueStore` items, with a stable
      `mediaId` that maps back to the js queue item id.
- [ ] load the whole playlist into exoplayer instead of one item.
- [ ] move repeat and shuffle to media3, or keep js as the order authority and
      rebuild the playlist on every order change. pick one and document it.
- [ ] remove the next/previous interception in `sessionCallback` once the
      native playlist is authoritative.
- [ ] make `hasPrevious` and `hasNext` derive from the native playlist.

### phase 3: move playback state and position

- [ ] make `player.currentPosition` the only playback clock. js may interpolate
      for rendering, but must resync on player events.
- [ ] send `playbackState`, `isPlaying`, `positionMs`, `durationMs`,
      `mediaItemId` and `playbackError` from the service to js.
- [ ] make seek a single path: ui -> bridge -> `player.seekTo`; native session
      seek -> js mirror.
- [ ] delete the bridge's wall-clock seek-drift heuristic once the player owns
      the clock
      ([androidMediaBridge.ts:118](../packages/player/src/services/androidMediaBridge.ts#L118)).

### phase 4: decide dsp and replaygain

- [ ] if native dsp is required, port the chain to a media3 audio processor:
      replaygain, preamp, bass shelf, five-band eq, loudness, limiter.
- [ ] if native dsp is not required, gate the dsp panel off for native playback
      and state the loss in the ui and in `docs/audio-support.md`.
- [ ] keep replaygain tag reading in js, but apply the linear gain in the native
      pipeline or hand the computed gain to the service.
- [ ] do not claim bit-perfect output. native media3 output still goes through
      android mixing unless a separate exclusive output path is built.

### phase 5: recovery and persistence

- [ ] map `PlaybackException` to the existing js candidate fallback instead of
      only emitting an event.
- [ ] persist current item id and position. on cold start, rebuild the playlist
      and restore paused at that position.
- [ ] define service restart behavior. if playback should survive process death,
      persist enough state and return a sticky start result; if not, document
      that playback stops with the process.
- [ ] keep the two-attempt recovery limit and the fresh-candidate rule.

### phase 6: system surfaces

- [ ] notification play/pause, previous and next must all target the same
      player. verify with the notification, lock screen, bluetooth headset and
      android auto/watch if available.
- [ ] add notification progress from the player clock, or explicitly omit it.
- [ ] verify `POST_NOTIFICATIONS` denial still leaves a working foreground
      service and an in-app fallback.
- [ ] verify noisy-route pause reaches the audible player, not an idle one.

### phase 7: remove the old path

- [ ] remove the webview `<audio>` playback path once native playback has
      covered local files, downloads, hls, fmp4, bluetooth and background.
- [ ] remove or repurpose `NativeSound` and the unused bridge methods.
- [ ] update `docs/wiki/Playback.md`, which still correctly describes the old
      webview-owned design.
- [ ] add instrumentation coverage for the service, media session and
      notification before calling the migration done.

definition of done: one audible player, one playback clock, one queue authority,
and system transport controls that cannot drift from the in-app controls.

## key files

- [SonariumMediaService.kt](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/SonariumMediaService.kt)
- [MainActivity.kt](../packages/player/src-tauri/gen/android/app/src/main/java/com/sonarium/app/MainActivity.kt)
- [SonariumAndroidBridge.kt](../packages/player/src-tauri/gen/android/app/src/github/java/com/sonarium/app/SonariumAndroidBridge.kt)
- [androidMediaBridge.ts](../packages/player/src/services/androidMediaBridge.ts)
- [NativeSound.tsx](../packages/player/src/components/NativeSound.tsx)
- [SoundProvider.tsx](../packages/player/src/components/SoundProvider.tsx)
- [playbackManager.ts](../packages/player/src/services/playback/playbackManager.ts)
- [streamResolution.ts](../packages/player/src/services/streamResolution/streamResolution.ts)
- [queue persistence](../packages/player/src/stores/queue/persistence.ts)
