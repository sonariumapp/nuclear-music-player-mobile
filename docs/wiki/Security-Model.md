# security model

this fork drops or hardens a few things from nuclear. here is the
honest list.

## removed

- telemetry. there is none in nuclear-mobile and none here either. no
  analytics or crash reporting libraries in the deps at all
- desktop servers. mpd and discord rich presence are compiled out of
  the android build. the library code is behind cfg gates and never
  initialized on android

## self updater

the foss flavor has no update flow at all: it opens the release page
in your browser and you install the apk yourself. the github flavor,
which is the release apk, self updates, hardened:

- https only, and the manual redirect loop refuses any non-https hop
- the apk sha256 is verified against the release metadata in constant
  time before anything else happens
- the apk magic bytes and a minimum size are sanity checked
- the downloaded apk must be signed by the same certificate as the
  installed app, so a different signing identity never reaches the
  installer
- install goes through the system package installer. no silent
  installs, android shows you the dialog

## scoped writes

the webview downloads things (music, plugin zips). the download
command resolves the target path and refuses anything outside the
app's private data directory. it canonicalizes the parent and checks
it starts with the app data dir. so a compromised ui cannot write into
shared storage or overwrite arbitrary files. exporting a finished
download to your public downloads folder goes through the one
android bridge method that uses MediaStore, not raw file writes.

## peer sync

phone to phone queue and playlist sync. off by default.

- the listener only binds a port while you have it enabled. disabled
  means no socket exists
- pairing token is required to enable. minimum 16 chars, the app
  generates a 32 hex char token from crypto.getRandomValues if you let
  it. compared in constant time
- rate limited per ip. 5 failed attempts in 10 minutes blocks that ip
  for 15 minutes
- request bodies capped at 256 kb
- the discovery ping answers with the app name only. no device info
  without the token

## sonarium jam

the http remote control server. see [[sonarium-jam]]. opt in, off by
default, no auth today. it filters callers by source ip and host
header: private, loopback and link local addresses only, and the host
header must be an ip or localhost. a public ip or a dns name gets a
403. that is a boundary, not a lock. do not assume it is auth.

## plugins

install plugins from the marketplace. each release is pinned with a
sha256 and the app refuses to extract a zip whose hash does not match.
themes work the same way and run as styles and limited react trees.

