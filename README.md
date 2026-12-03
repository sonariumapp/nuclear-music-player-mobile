<div align="center">
  <img src="assets/sonarium.svg" width="120" alt="sonarium logo" />
  <h1>sonarium</h1>
  <p>a fork based on nuclear music player</p>
</div>

originally built from [nuclear-mobile](https://github.com/ivan-petrovich1/nuclear-mobile) by ivan and [nuclear](https://github.com/nukeop/nuclear) by nukeop.

## what it is?

- android only, rebranded fork of Nuclear
- flat native UI with a real Android media service (Media3)
- faster and lighter
- works on old and new android phones
- should be fine on Waydroid too (hopefully, i swear i'll do it someday)
- local files, downloads, playlists, lyrics
- plugins still work
- uses nuclear related backend/APIs, no random APIs
- no telemetry, no tracking, no weird pings
- no accounts, no google play, no microtransactions. free, entirely
- hardened: no in-app APK sideloading, scoped file access, rate-limited peer sync off by default
- better sound, better security, works with VPN/proxy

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
