# changelog

all notable changes to sonarium. format follows keep a changelog.

## [1.0.0-beta.2] - 2026-12-02

second fixed beta build: the post-beta.1 fixes, rebuilt into one binary.

this release introduces:

- desktop-only plugins are hidden on android; the registry now carries
  a platforms flag
- marketplace points at the sonarium-plugins registry
- theme registry points at sonariumapp/theme-registry
- android conventions pass: system theme mode, touch targets, back
  order, font scale clamp
- retry button on the artist bio header; artist test repointed to the
  sound store

bug fixes:

- sonarium labels restored in the android manifest and strings after a
  rebase dropped them
- launcher icons regenerated after a rebase dropped them
- local stream url matching is exact, not substring; closes the github
  codeql alert js/incomplete-url-substring-sanitization
- prettier import order in the playlists test (ci lint)

known issues:

- youtube resolution can fail and recover mid-track
- some desktop-era tests still need care; beta is about the device
  experience

thanks:

- thanks to the upstream nuclear contributors and to everyone who
  tested on device.

## [Unreleased]

(nothing yet)

## [1.0.0-beta.1] - 2026-12-02

first beta. the rebrand release.

### Added
- sonarium identity: new name, own logo, package com.sonarium.app
- playback moved to media3/exoplayer in a native
  mediasessionservice: lock screen, notification, bluetooth and
  headphone controls come from the system, audio focus is handled
  properly, playback survives the app going to background
- two distributions: foss (no self-update code at all) and github
  (verified updater planned)
- docs: wiki, security model, upstream sync policy
- beta release channel on github releases

### Changed
- peer sync is off by default and needs a 16+ char pairing token;
  it binds only while enabled, is rate limited and compares
  tokens in constant time
- nuclear jam (lan remote control) got rate limits and body size caps
- downloads and file writes are scoped to app data only
- csp tightened; ws and remote frames removed
- search to album flow no longer dead ends: falls back to
  streaming search, retry buttons everywhere
- queue errors show the real reason instead of a generic badge
- themes, plugins, jam, logs and store fully sonarium-branded
  in all locales

### Fixed
- local file playback, artwork and metadata extraction
- stream recovery for expired/403 urls, with retry and honest
  error states
- mobile ui scaling, artist header layout, download retries
- media3 1.8 api migration in the playback service

### Removed
- in-app apk installer removed entirely (foss direction)
- telemetry remnants, mpd and discord on android, onnx runtime
- fake bank modal, vinyl mode, desktop leftovers in the bundle

[Unreleased]: https://github.com/sonariumapp/sonarium/compare/v1.0.0-beta.2...HEAD
[1.0.0-beta.2]: https://github.com/sonariumapp/sonarium/releases/tag/v1.0.0-beta.2
[1.0.0-beta.1]: https://github.com/sonariumapp/sonarium/releases/tag/v1.0.0-beta.1
