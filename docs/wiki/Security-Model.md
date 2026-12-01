# security model

this fork drops or hardens a few things from nuclear. here is the
honest list.

## removed

- telemetry. there is none in nuclear-mobile and none here either. no
  analytics or crash reporting libraries in the deps at all
- in app apk installs. the android build has no download and install
  apk path. when an update shows up the app opens the release page in
  your browser instead. you install it yourself
- desktop servers. mpd and discord rich presence are compiled out of
  the android build. the library code is behind cfg gates and never
  initialized on android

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

## nuclear jam

the http remote control server. see [[nuclear-jam]]. opt in, off by
default, no auth today. it filters callers by source ip and host
header: private, loopback and link local addresses only, and the host
header must be an ip or localhost. a public ip or a dns name gets a
403. that is a boundary, not a lock. do not assume it is auth.

## plugin system, the honest part

plugins are code. downloaded from the marketplace, compiled with
esbuild wasm in the app, then executed inside the webview with the
plugin api. that means a plugin runs with everything the ui can do.
there is no sandbox between plugin code and the app.

the marketplace pins each release with a sha256 and the app refuses to
extract a zip whose hash does not match. that protects integrity of
the download, not the trustworthiness of the publisher. if a registry
entry points at malicious code with a matching hash, the hash check
passes. so: install plugins like you install browser extensions.

themes are similar but run as styles and limited react trees. still
treat them as third party content.
