# roadmap

in order of intent, not in order of promises. this is a hobby scale
project and things move when they move.

## native app

the current app is a tauri webview ui over a rust core. the plan is a
fully native jetpack compose app that keeps the nuclear backend: same
streaming, same plugin ideas, same data model. the webview version is
not a detour, it is the working baseline that defines what the native
app has to beat.

keeping the nuclear backend also means the selective upstream sync
stays relevant. we take playback, resolver, plugin and security fixes
from nuclear and skip desktop only stuff. see
[docs/upstream-sync-policy.md](https://github.com/sonariumapp/sonarium/blob/main/docs/upstream-sync-policy.md).

## two distributions

the current single release apk will split into two:

- foss build. no self-update flow at all. updates happen through your
  app source, f-droid ideally, or manual apk installs. this is what we
  ship today in spirit
- github build. same app plus a verified self-updater: it checks the
  releases api, downloads the apk, verifies its sha256 against the
  release metadata, then hands the install to the system package
  installer. no silent installs, android shows you the dialog

what exists today is between those: the app checks the releases api
for a newer version and opens the release page in your browser. no
in-app install yet.

## beta releases

once the distribution split exists we want a beta channel: builds
published from the main branch more often than the stable releases,
labelled as beta, with the same signing key so a beta can be upgraded
in place to stable. this lets non-builders test fixes without
compiling.

## jam hardening

[[sonarium-jam]] works but has no auth. adding a pairing token like
peer sync has is on the list.

## not planned

- telemetry, ever
- ai features, llm integrations, chatbots
- app store distribution
- desktop support beyond what the fork inherited. android only
