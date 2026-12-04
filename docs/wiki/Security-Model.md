# security model

this fork drops or hardens a few things from nuclear. here is the
honest list.

## removed

- telemetry. there is none here. no analytics or crash reporting
  libraries in the deps at all
- desktop servers. mpd and discord rich presence are never initialized
  on android
- p2p sync and spotify account sync. the lan sync server, its pairing
  flow and the spotify handoff are gone
- stream verification. no artist, title or generated author id is sent
  to a third-party mapping service
- sponsorblock. the external segment lookup is gone
- the android self-updater and its apk installer bridge. android builds
  update through the store or the release page, never by downloading an
  apk inside the app

## built-in adblocker

the native http layer and the local stream proxy refuse a short list of
known ad and tracker hosts (doubleclick, googlesyndication,
googleadservices, adservice.google.com, twitter ads/analytics and
scorecardresearch). matching is exact or dot-delimited, so
`evil-doubleclick.net` is not treated as doubleclick. blocked requests
never leave the device. the AI widget hosts come from Stevo's AI
Blocklist, network rules only, not the whole-site list.

## scoped writes

the webview downloads things (music, plugin zips). the download
command resolves the target path and refuses anything outside the
app's private data directory. it canonicalizes the parent and checks
it starts with the app data dir. so a compromised ui cannot write into
shared storage or overwrite arbitrary files. exporting a finished
download to your public downloads folder goes through the one
android bridge method that uses MediaStore, not raw file writes.

## sonarium jam

the http remote control server. see [[sonarium-jam]]. opt in, off by
default, no auth today. it filters callers by source ip and host
header: private, loopback and link local addresses only, and the host
header must be an ip, localhost, or a private dns name such as .lan,
.local, .home, .internal or .localdomain. a public domain gets a 403.
that is a boundary, not a lock. do not assume it is auth.

## plugins

install plugins from the marketplace. each release is pinned with a
sha256 and the app refuses to extract a zip whose hash does not match.
themes work the same way and run as styles and limited react trees.

