# building

build it yourself if you want. you need linux or mac or windows with
wsl not required, any of them works.

## prerequisites

- node 24+
- corepack (ships with node) for pnpm
- rust with the android targets
- jdk 21
- android sdk and ndk

rust android targets:

```bash
rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android
```

jdk 21 must be the active java for gradle. sdk manager and ndk install
through android studio or the command line tools.

## build

```bash
# deps
corepack pnpm install

# build apk
export ANDROID_HOME=/path/to/android-sdk
export ANDROID_SDK_ROOT=$ANDROID_HOME
export NDK_HOME=$ANDROID_HOME/ndk-bundle
corepack pnpm --filter @nuclearplayer/player tauri android build --apk
```

the apk lands in
`packages/player/src-tauri/gen/android/app/build/outputs/apk/`.

debug builds (default) are signed with the debug keystore
automatically. they install fine and behave the same.

## signing release builds

`tauri android build --apk` with a release profile produces unsigned
apks. sign them with the wrapper script `generate-release` in the repo
root. it runs apksigner over every unsigned apk in a directory:

```bash
export KEYSTORE=/path/to/your.keystore
export KEY_ALIAS=nuclear
./generate-release <apk-output-dir>
```

it looks for apksigner under `$ANDROID_HOME/build-tools/36.0.0` or
searches for it, override with `APKSIGNER` if needed. the keystore
passphrase is read from stdin, never from argv.

keep your release keystore private and backed up. the debug keystore is
for development only, never ship a debug signed apk as a release.

## notes

- first build is slow. gradle and cargo caches make the next ones fast
- if gradle complains about java, check `JAVA_HOME` points at jdk 21
- the webview bundles are built by turbo before the android build, the
  pnpm filter handles that
