<div align="center">
  <img src="assets/sonarium.svg" width="120" alt="sonarium logo" />
  <h1>sonarium</h1>
  <p>a fork based on nuclear music player</p>
</div>

built on the [Nuclear](https://github.com/nukeop/nuclear) backend and API ecosystem.

## What It Is

Sonarium is an Android-only fork of Nuclear. It uses the Nuclear backend and API ecosystem, rebuilt as a mobile-first app.

- **Android-first playback:** a flat UI with a foreground media service for lock screen, notification, Bluetooth/headset buttons and audio focus. Audio itself plays through the WebView so local EQ and ReplayGain stay available.
- **Lightweight:** Runs well on older and newer Android phones. It should also work on Waydroid.
- **Your music:** Local files, offline downloads, playlists, lyrics, and plugins.
- **Nuclear ecosystem:** Uses Nuclear-related backends and APIs. No unrelated third-party services.
- **Private by default:** no telemetry, no tracking, no accounts, no Google Play, no microtransactions. a small built in host blocklist drops known ad and tracker requests.
- **Hardened:** no in app APK sideloading, no p2p or spotify sync server, scoped file access, and stream verification removed.
- **HiFi aware:** replaygain for local files, a bit perfect/external EQ mode, and output device info for USB DACs. native DSD is on the roadmap.
- **Works with VPN/proxy:** built to work well on restricted networks.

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

apk ends up in `packages/player/src-tauri/gen/android/app/build/outputs/apk/`
as `Sonarium-<version>-<abi>-<distribution>-<build>.apk`.

## credits

- [nuclear](https://github.com/nukeop/nuclear) backend and API by nukeop and contributors

## license

AGPL-3.0-only. see [LICENSE](LICENSE).
