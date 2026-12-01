# security policy

## supported versions

only the latest release gets security fixes. beta builds get fixes when the
fix lands in the next release.

## what this covers

- the sonarium android app and the rust backend inside it
- peer sync (the pairing token protocol)
- sonarium jam, the lan remote control http api
- the android kotlin bridge (media session, notifications, exports)
- the plugin system and its marketplace

## how it is kept safe

- no random shell-string execution. commands are argv/structured
- network access is limited to what the app actually needs: streaming, metadata, lyrics, plugins. works fine with vpn/proxy setups
- downloads and file writes are scoped to app data. exports go through android mediastore
- peer sync is off by default, needs a 16+ char pairing token, only binds while enabled, rate limited per ip
- plugins are powerful. only install plugins you trust, and report sketchy plugin behavior
- local files and downloads are treated as untrusted input. parsing fails safely
- no secrets in the repo, ever

## known tradeoffs, stated plainly

- nuclear jam has no authentication today. it is opt in, lan-only, and rate
  limited. it is a convenience feature, not a security boundary
- plugins run with the app's capabilities. the marketplace sha256 pinning
  protects the download, not the publisher. install plugins like browser
  extensions

## reporting a problem

if you find a security issue, don't post exploit details in a public issue
first. report it privately through github security advisories on this repo,
or contact the maintainer (visadaking) directly. include steps to reproduce,
affected version/device, and impact.

if it's not sensitive, a normal bug report is fine.
