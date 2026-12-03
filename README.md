<div align="center">
  <img src="assets/sonarium.svg" width="120" alt="sonarium logo" />
  <h1>sonarium</h1>
  <p>a fork based on nuclear music player</p>
</div>

## what is it?

sonarium is an Android only fork of Nuclear. it uses the Nuclear backend and API ecosystem, rebuilt as a mobile first app.

- **android native playback:** a flat UI on top of a real Android media service (Media3). Lock screen, notifications, bluetooth/headset buttons, and audio focus.
- **lightweight:** runs well on older and newer Android phones. It should also work on Waydroid.
- **your music:** local files, offline downloads, playlists, lyrics, and plugins.
- **nuclear ecosystem:** uses Nuclear related backends and APIs. no unrelated third-party services.
- **private by default:** No telemetry, no tracking, no accounts, no google play, no microtransactions.
- **hardened:** no in app APK sideloading, scoped file access, and rate-limited peer sync off by default.
- **works with VPN/proxy:** nuilt to work well on restricted networks.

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
