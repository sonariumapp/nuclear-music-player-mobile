# nuclear music player mobile

nuclear music player, but actually made for mobile.

built from [nuclear-mobile](https://github.com/ivan-petrovich1/nuclear-mobile) by ivan, and based on [nuclear](https://github.com/nukeop/nuclear) by nukeop and contributors.

this fork is what i want from a mobile music player: fast, clean, native-feeling, and not full of useless bloat. it should just play music well, feel good on android, and stay out of your way.

## what it should be

- mobile-first, android only
- clean and native ui, not oversized
- better performance, less ram
- works on older and newer androids
- local files, downloads, playlists, lyrics
- plugins stay
- better sound, better security, works fine with vpn/proxy
- no useless bloat

## downloads

get apk from [github releases](https://github.com/visadaking/nuclear-music-player-mobile/releases). releases only - no random apk mirrors.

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
