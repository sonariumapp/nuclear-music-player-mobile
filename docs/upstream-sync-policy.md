# upstream sync policy

we track upstream nuclear (nukeop/nuclear) selectively. no blind merges, ever.

what we take
- playback / stream resolution / yt-dlp fixes
- plugin system and security fixes
- core store and queue logic fixes
- bug fixes that affect mobile

what we skip by default
- desktop-only servers (mpd, http remote control extras, discord rpc)
- desktop ui (title bar, window management, keyboard shortcuts)
- ai/ml dependencies (onnx, ort, that stuff)
- telemetry of any kind
- features that add maintenance without making listening better on mobile

how it works
1. review every upstream change one by one. never blind-merge.
2. ask: does it touch playback, resolver, plugins or security on android?
3. adapt it to mobile. no desktop-only paths, minimal deps.
4. run mobile lint, type-check, tests and the android build before merging.
