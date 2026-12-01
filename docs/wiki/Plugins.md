# plugins

the plugin system is nuclear's, mostly unchanged. it is one of the
reasons to keep the nuclear backend instead of starting from zero.

## how it works

a plugin is a zip with a manifest and source. when you install one

1. the zip is downloaded into the app's private data dir, under
   `plugins/.downloads`
2. its sha256 is computed and compared against the sha256 pinned in
   the marketplace registry entry. mismatch means the install is
   refused
3. it is extracted, registered in your local plugin registry, and
   compiled with esbuild wasm inside the webview
4. the compiled module is evaluated with the plugin api injected:
   settings, queue, ui components, metadata, lyrics providers and so
   on

plugins can register views, panels and navigation entries, provide
streaming and metadata and lyrics providers, and react to playback.
the sdk types live in the `@nuclearplayer/plugin-sdk` package.

be aware this executes downloaded code inside the app. no sandbox.
see [[security-model]].

## marketplace

the store reads `plugins.json` from the nuclear plugin registry,
served over jsdelivr from the NuclearPlayer/plugin-registry repo.
same registry upstream nuclear uses. entries carry id, name, repo,
version, download url and sha256.

install happens only through the store flow above. an entry without a
version, download url and sha256 cannot be installed from the store.

## updating

auto update of installed plugins is a setting, on by default. updates
go through the same download and hash check.

## writing your own

load a plugin from a local path instead of the store if you are
developing. the docs for plugin surface live in the repo under
`packages/docs/plugins/`. read nuclear's plugin docs too, the manifest
format is the same.

if you write a streaming provider you are writing the interesting
part of the app. see [[playback]] for how resolution consumes it.
