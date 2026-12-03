<div align="center">
  <img src="assets/sonarium.svg" width="120" alt="sonarium logo" />
  <h1>sonarium</h1>
  <p>a fork based on nuclear music player</p>
</div>

originally built from [nuclear-mobile](https://github.com/ivan-petrovich1/nuclear-mobile) by ivan and [nuclear](https://github.com/nukeop/nuclear) by nukeop.

## What It Is

Sonarium is an Android-only fork of Nuclear. It uses the Nuclear backend and API ecosystem, rebuilt as a mobile-first app.

- **Android-native playback:** A flat UI on top of a real Android media service (Media3). Lock screen, notifications, Bluetooth/headset buttons, and audio focus work like a normal Android player.
- **Lightweight:** Runs well on older and newer Android phones. It should also work on Waydroid.
- **Your music:** Local files, offline downloads, playlists, lyrics, and plugins.
- **Nuclear ecosystem:** Uses Nuclear-related backends and APIs. No unrelated third-party services.
- **Private by default:** No telemetry, no tracking, no accounts, no Google Play, no microtransactions.
- **Hardened:** No in-app APK sideloading, scoped file access, and rate-limited peer sync off by default.
- **Works with VPN/proxy:** Built to work well on restricted networks.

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
