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

## one distribution

there is no in-app updater. updates happen through your app source,
f-droid ideally, or a manual apk install. the app never downloads and
installs an apk by itself.

## beta releases

the beta channel exists now. beta builds are tagged from master,
signed with the same release key as the future stable releases, so an
installed beta upgrades in place to stable. beta.1 was the exception:
it was signed with a debug key, so it has to be uninstalled once.

## hifi audio

the current webview path is honest about its limits: replaygain comes
from local tags, bit-perfect / external eq mode bypasses sonarium dsp,
and the dsp tab shows the active output device and sample rate.

native usb dac output is the next step. it needs the native rust audio
engine, not the webview: direct `AudioTrack` output, Android 14
`BIT_PERFECT` mixer attributes, sample-rate matching and DSD over PCM
or native DSD for `.dsf` / `.dff` files. DSD is not claimable until
that path exists, so the app does not pretend to decode it today.

## jam hardening

[[sonarium-jam]] works but has no auth. adding a pairing token is on
the list. it is opt-in, never starts while disabled, and the ui now
states that anyone who can reach the device can control playback while
it is on.

## not planned

- telemetry, ever
- ai features, llm integrations, chatbots
- app store distribution
- desktop support beyond what the fork inherited. android only
