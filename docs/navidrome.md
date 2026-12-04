# navidrome and subsonic servers

sonarium does not bundle a Navidrome client in the app core. the plugin
registry ships a Subsonic/OpenSubsonic plugin, which covers Navidrome,
Gonic, Airsonic and similar servers:

`nuclear-plugin-subsonic` in `sonarium-plugins/plugins.json`

install it from the plugin store. the app checks the registry pin and the
release sha256 before extracting it.

## secure setup

- use an HTTPS server URL. sonarium's native HTTP layer rejects cleartext
  HTTP outside loopback, so a plain `http://navidrome.lan` URL will fail
  by design.
- if the server is LAN-only, put it behind a TLS reverse proxy or reach it
  through a VPN. do not expose the Subsonic port directly to the internet.
- use a dedicated Subsonic user for Sonarium, not the Navidrome admin
  account, so revoking access does not touch other clients.
- prefer a long unique password. the plugin handles the Subsonic login;
  the app does not log credentials.
- keep the server certificate valid. the native client uses the system
  root store and does not offer an insecure skip-verify switch.

## what works

- search and stream from the server
- album and artist metadata exposed by the plugin
- favorites and playlists where the plugin implements them
- offline playback for tracks downloaded through Sonarium

## current limits

- the plugin, not the app core, owns the server credentials
- there is no OAuth flow for Navidrome; Subsonic auth is username/password
- local DNS names are fine for Sonarium Jam, but a Navidrome URL should
  still be HTTPS even on the LAN
