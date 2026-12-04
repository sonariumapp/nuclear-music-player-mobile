# sonarium

sonarium is an android music player based on nuclear by nukeop,
through ivan's nuclear-mobile fork. same idea, rebuilt for phones.

- android first. tauri webview ui, media3 media session for the
  notification, lock screen and widget. audio itself runs in the
  webview, see [[playback]]
- local files, downloads, playlists, lyrics
- plugins still work, nuclear marketplace included
- nuclear related apis only. no random apis, no llm stuff
- no telemetry, no tracking
- agpl 3.0 only. package is com.sonarium.app

pages

- [[installation]] get the apk
- [[building]] build it yourself
- [[security-model]] what we removed and why
- [[sonarium-jam]] control the player from a browser
- [[api]] the jam http api and pairing
- [[plugins]] how the plugin system works
- [[playback]] stream resolution and native audio
- [[roadmap]] where this goes next
- [[faq]]

upstream

we track nuclear selectively. see
[docs/upstream-sync-policy.md](https://github.com/sonariumapp/sonarium/blob/master/docs/upstream-sync-policy.md)
in the repo.

status

early reshape in progress. expect rough edges. apk releases on
[github releases](https://github.com/sonariumapp/sonarium/releases).
no f-droid yet.
