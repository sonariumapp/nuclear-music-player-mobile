# changelog

all notable changes to sonarium. format loosely follows keep a changelog.

## [1.0.0-beta.1] - 2026-12-02

first beta. the rebrand release.

### added
- sonarium identity: new name, logo, package com.sonarium.app
- media3/exoplayer playback engine in a native mediasessionservice:
  audio focus, bluetooth/headset controls, lock screen + notification,
  playback survives backgrounding
- foss/github distribution split (foss ships with zero self-update code)
- desktop-only plugins hidden on android; android-ready plugins curated
  in the sonarium-plugins registry
- docs: wiki pages, security model, upstream sync policy
- beta release channel on github releases

### changed
- peer sync: off by default, 16+ char pairing token required, binds only
  while enabled, per-ip rate limiting, constant-time token compare
- nuclear jam (lan remote): rate limits, body size caps, renamed to
  sonarium jam
- downloads and file writes scoped to app data only
- csp tightened, remote frames and websockets dropped
- search to album flow falls back to streaming search with retry buttons
- queue errors show the real reason, not a generic badge
- dashboard cleaned up: greeting vibe banner removed
- themes, plugins, jam, logs and store fully sonarium-branded in all locales

### fixed
- local file playback, artwork and metadata extraction
- stream recovery for expired/403 urls with honest error states
- mobile ui scaling, artist header layout, download retries
- codeql: exact url scheme matching for local stream urls
- media3 1.8 api migration in the playback service

### removed
- in-app apk installer and self-update flow
- telemetry remnants (install counters, usage pings)
- mpd server and discord rich presence on android
- onnx runtime (ort) dependency
- fake bank modal, vinyl mode, desktop leftovers in the bundle

[1.0.0-beta.1]: https://github.com/sonariumapp/sonarium/releases/tag/v1.0.0-beta.1
