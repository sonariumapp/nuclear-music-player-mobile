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

the split exists today in the build flavors:

- foss build. no self-update flow at all. updates happen through your
  app source, f-droid ideally, or manual apk installs
- github build. the release apk. same app plus the hardened
  self-updater described in [[security-model]]. no silent installs,
  android shows you the dialog

## beta releases

the beta channel exists now. beta builds are tagged from master,
signed with the same release key as the future stable releases, so an
installed beta upgrades in place to stable. beta.1 was the exception:
it was signed with a debug key, so it has to be uninstalled once.

## jam hardening

[[sonarium-jam]] works but has no auth. adding a pairing token like
peer sync has is on the list.

## not planned

- telemetry, ever
- ai features, llm integrations, chatbots
- app store distribution
- desktop support beyond what the fork inherited. android only
