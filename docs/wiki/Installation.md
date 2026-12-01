# installation

## apk from releases

get the apk from
[github releases](https://github.com/sonariumapp/sonarium/releases).

1. download the apk
2. open it. android will ask to allow installs from your browser or
   file manager. grant it once
3. install

universal apk, all four abis. arm64 phones use the arm64 slice, the
app is fat but installs fine either way.

if your file manager refuses, rename the download so it ends in .apk.
some browsers rename it.

verify it first if you want. see the
[[faq]].

## f-droid

not there yet. we want it on f-droid eventually. f-droid builds
everything from source which means the build has to be fully
reproducible from their infra first. no date promised.

## grapheneos

works. use the usual "install unknown apps" permission per app.
grapheneos users: nothing special beyond the sideload permission.
no accessibility service or exotic permissions needed.

## lineageos

works. nothing special required. microg is irrelevant here since we
use no google services.

## waydroid

expected to work, it is just an app in a container. treat it as
untested and unsupported until someone reports otherwise.

## what it needs at first run

internet, unless you only play local files. on first streaming use the
app fetches its yt-dlp helper binary into its private data dir. see
[[playback]].
