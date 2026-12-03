<div align="center">
  <img src="assets/sonarium.svg" width="120" alt="sonarium logo" />
  <h1>sonarium</h1>
  <p>a fork based on nuclear music player</p>
</div>

originally built from [nuclear-mobile](https://github.com/ivan-petrovich1/nuclear-mobile) by ivan and [nuclear](https://github.com/nukeop/nuclear) by nukeop.

## what it is

Sonarium is an Android-only, rebranded fork of Nuclear. It keeps the Nuclear backend/API ecosystem, but the app itself is rebuilt to be mobile-first, fast, and plain.

- **Android-native playback:** flat UI on top of a real Android media service (Media3) — lock screen, notifications, Bluetooth/headset buttons, and audio focus behave like a normal Android player.
- **Runs light:** works on older and newer Android phones, and should be fine on Waydroid too (hopefully, i swear i'll do it someday).
- **Your music:** local files, downloads for offline listening, playlists, lyrics, and plugins still work.
- **Nuclear ecosystem, no random APIs:** uses Nuclear-related backends/APIs; no unrelated third-party services bolted on.
- **Private by default:** no telemetry, no tracking, no weird pings, no accounts, no Google Play, no microtransactions. free, entirely.
- **Hardened:** no in-app APK sideloading, scoped file access, and rate-limited peer sync off by default.
- **Better sound, better security:** works well with VPN/proxy and keeps the playback path solid.

## screenshots

<p align="center">
  <img src="assets/screenshots/search.png" width="180" alt="search" />
  <img src="assets/screenshots/album.png" width="180" alt="album" />
  <img src="assets/screenshots/now-playing.png" width="180" alt="now playing" />
  <img src="assets/screenshots/lyrics-view.png" width="180" alt="lyrics" />
  <img src="assets/screenshots/queue.png" width="180" alt="queue" />
</p>

## downloads

get apk from [github releases](https://github.com/sonariumapp/sonarium/releases).

## build it yourself

you'll need: node 24+, pnpm, rust (android targets), jdk 21, android sdk/ndk.

```bash
# deps
corepack pnpm install

# build apk
export ANDROID_HOME=/path/to/android-sdk
export ANDROID_SDK_ROOT=$ANDROID_HOME
export NDK_HOME=$ANDROID_HOME/ndk-bundle
corepack pnpm --filter @nuclearplayer/player tauri android build --apk
```

apk ends up in `packages/player/src-tauri/gen/android/app/build/outputs/apk/`.

## credits

- [nuclear](https://github.com/nukeop/nuclear) by nukeop and contributors
- [nuclear-mobile](https://github.com/ivan-petrovich1/nuclear-mobile) by ivan

## license

AGPL-3.0-only. see [LICENSE](LICENSE).
