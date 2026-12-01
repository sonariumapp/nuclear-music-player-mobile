# Sonarium — F-Droid submission notes (maintainer-facing, NOT submitted)

## what this directory is

`metadata/` holds the fastlane-style metadata for the F-Droid package repo:

- `metadata/en-US/title.txt` — app name (30 char limit)
- `metadata/en-US/short_description.txt` — 80 char limit
- `metadata/en-US/full_description.txt` — plain text, no markdown headers
- `metadata/en-US/changelogs/<versionCode>.txt` — per-release changelogs
- `metadata/en-US/images/icon.png` — 512x512, exported from `assets/sonarium.svg`

`metadata/en-US/images/` currently contains only the icon. Screenshots are **not**
there yet — see "blockers" below.

## what F-Droid will check

### AGPL-3.0-only compliance
- LICENSE is AGPL-3.0-only; metadata full_description states it and links the repo.
- F-Droid policy requires the app metadata to link the source and the license — done in `full_description.txt`.
- Any bundled third-party code must be license-compatible; the tauri/rust/cargo tree
  will be scanned by the fdroidbot license checker. Watch for any non-AGPL-compatible
  artifacts that get vendored.

### no non-free dependencies
- Tauri + Rust + gradle build chain is fine (all free), but the **whole dependency tree**
  gets reviewed. Anything shipped as a prebuilt binary blob is a red flag.
- This directly affects the yt-dlp question — see below.

### no self-updater in the foss build
- Plan is two build flavors: `foss` (no self-update, no `REQUEST_INSTALL_PACKAGES`)
  and `github` (verified self-updater).
- F-Droid will grep the built APK's manifest for `REQUEST_INSTALL_PACKAGES` and will
  flag any update-check/download code. The foss flavor must strip both, not just the
  permission.
- README/AGENTS say "no in-app APK sideloading in the foss build" — make sure this is
  enforced at the flavor level, not just defaulted off at runtime.

### reproducible build
- This is the hardest item. Rust (with android NDK targets) + gradle + tauri's
  generated android project is a non-trivial reproducible-build surface:
  - rustc/cargo toolchain pinning (rust-toolchain file, cargo vendor)
  - NDK/SDK versions must be pinned in metadata (Build.srclib recipe)
  - gradle plugins/dependencies fetched at build time — fdroidserver handles this via
    gradle wrapper but expect iteration
  - tauri regenerates parts of `src-tauri/gen/android/` (icons, config patches —
    see commit 607d1453 "patch generated tauri config to avoid brownfield black screen");
    generated-code divergence is a classic reproducibility breaker, may need to commit
    the generated tree and patch it deterministically
- Expect the build recipe to take a few rounds with the fdroidbot.

### versionCode / appId
- current: `com.sonarium.app`, versionName 1.0.0, versionCode 1000000.
- appId is fine (owned domain-style naming, no conflict known at time of writing).
- versionCode 1000000 (1 * 1000000) implies a major*1000000 scheme — fine, but document
  the scheme now so future versionCodes stay monotonic vs. F-Droid's requirements.

## open questions / flags

### 1. runtime yt-dlp binary download — FLAG THIS
The app downloads the yt-dlp binary at runtime (confirmed: "Downloading yt-dlp…" strings
in `packages/i18n/src/locales/en_US.json`). This is a **known F-Droid discussion point**:

- downloading an unsigned, unverifiable binary at runtime from the network is generally
  **not acceptable** to F-Droid reviewers (anti-feature: non-free/undistributable binary,
  update-without-store, no source transparency at runtime).
- likely outcomes: (a) yt-dlp has to be built from source in the recipe, (b) bundled as a
  proper dependency, or (c) the foss build drops yt-dlp entirely and the github build
  keeps it (declared as an anti-feature or a "net" feature with an explicit disclosure).
- this needs a decision **before** submission, not after a review rejection.

### 2. screenshots
No real screenshots exist; `images/` has only the icon. F-Droid (and the client UI)
strongly expects at least a couple of phone screenshots (`images/phoneScreenshot/*.png`,
9:16, recommended 1080x1920+). **Take real screenshots on a device/emulator before
submission** — do not ship mockups.

### 3. versionName/versionCode acceptance
Assumption above; confirm the versionCode scheme is acceptable and that fdroiddata
metadata can express the two-flavor (foss/github) build without a fork of the recipe.

### 4. "nuclear-related APIs" claim
full_description says only nuclear-related backend/APIs are used. Verify no plugin
default config or fallback points at anything outside that set, or soften the wording —
reviewers do check.
