# playback

how a track goes from a search result to sound on android.

## stream resolution

when a queue item needs to play:

1. if the track was downloaded already, it plays from the local stream
   server over loopback. no network involved
2. local file, blob and data urls play directly
3. otherwise the active streaming provider plugin is asked for
   candidates for the track
4. candidates are tried in order. one that fails to resolve is dropped
   and the next is tried. all fail means the item errors out
5. only one resolution runs at a time. picking a new track aborts the
   old resolution and cleans up the abandoned item's state

## expiry

stream urls from youtube and friends are temporary. two checks decide
if a candidate is stale:

- if the url has an `expire` parameter, it is expired once now passes
  that timestamp minus a 60 second margin
- otherwise, resolution time plus the stream expiry setting, default
  30 minutes

expired candidates are re-resolved instead of replayed.

## recovery

if playback dies with something like a 403 or a media element error,
the queue item is re-resolved with fresh candidates. the stale
candidate list is thrown away entirely so recovery does not keep
hitting the same dead url.

## native audio on android

audio does not play in the webview. the webview owns the ui and the
queue and hands the resolved url to `NuclearMediaService` through the
android bridge. that service runs Media3/ExoPlayer, so you get real
android background playback, media session, notification controls and
audio focus handled natively. the ui keeps the queue and state in sync
with the service.

## yt-dlp

provider plugins can resolve through the yt-dlp host the app exposes.
the binary is not shipped inside the apk. on first need it is
downloaded from the yt-dlp nightly releases into the app's private
data dir and verified against yt-dlp's published checksums and signing
key before use. it re-checks on later launches and updates when
needed.

this is why the app needs internet even for things you might expect to
be local, and why it works fine over a vpn or proxy.
