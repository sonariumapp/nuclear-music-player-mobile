# nuclear music player mobile

nuclear music player, but actually made for mobile.

built from [nuclear-mobile](https://github.com/ivan-petrovich1/nuclear-mobile) by ivan, and based on [nuclear](https://github.com/nukeop/nuclear) by nukeop and contributors.

## what it is?

- android only fork
- clean and native ui
- better performance
- works on older and newer androids
- should run fine on waydroid
- local files, downloads, playlists, lyrics
- plugins stay
- better sound, better security, works fine with vpn/proxy

## downloads

get apk from [github releases](https://github.com/visadaking/nuclear-music-player-mobile/releases).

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

## status

early reshape in progress.

## credits

- [nuclear](https://github.com/nukeop/nuclear) by nukeop and contributors
- [nuclear-mobile](https://github.com/ivan-petrovich1/nuclear-mobile) by ivan

## license

AGPL-3.0-only. see [LICENSE](LICENSE).
