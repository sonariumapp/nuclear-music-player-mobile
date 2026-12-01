# security

Nuclear Music Player Mobile is a mobile music player. how it is kept safe:

- no random shell-string execution. commands should be argv/structured where possible.
- network access is limited to what the app actually needs (streaming, metadata, lyrics, plugins, updates) and should work fine with VPN/proxy setups.
- plugins are powerful. only install plugins you trust, and report sketchy plugin behavior.
- local files/downloads are treated as untrusted input. parsing should fail safely.
- no secrets should be committed to the repo.

## reporting a problem

if you find a security issue, don't post exploit details in a public issue first. report it privately to the maintainers through GitHub security reporting if available, or contact the repo owner directly. include steps to reproduce, affected version/device, and impact.

if it's not sensitive, a normal bug report is fine.
