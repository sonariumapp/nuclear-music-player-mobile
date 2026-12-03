# DESIGN.md

sonarium design direction. everything here is a decision the maintainer
made, live in session or through tester feedback. edit by hand, this
file is the source ui agents read before touching anything.

## positioning

- a power user player that is approachable by default. poweramp-style
  depth exists (eq, dsp, queue, plugins, offline) but nothing demands
  it. the simple path must always be the default path
- the blessing and the curse, per the maintainer: depth is a blessing,
  a wall of options is a curse and it gets overwhelming. every setting
  stays optional and tucked away until wanted: calm defaults,
  progressive disclosure, no option walls. if a feature makes the main
  screens noisier, it lives in a submenu or ships off by default
- free, entirely. no accounts, no google play, no microtransactions.
  the degoodled music player crowd is the core audience
- android first. desktop is the inherited baseline, not the target

## identity

- neo-brutalist: hard 2px borders, 0-blur offset shadows (2px 2px 0),
  press-in interaction, uppercase mono accents, DM Sans + Bricolage
- the identity lives in structure and type, not in decoration. swap
  the logo and it must still read as sonarium
- themes change the palette through tokens (sonarium-themes registry),
  never the structure

## rules

- blur economy: blur is not part of the identity. no backdrop-filter on
  chrome, cards, sheets, or navigation. wallpaper frost is desktop-only
  and opt-in. if a surface needs separation, use tint or a border
- touch targets: 44px minimum on phones, extended hit fields instead of
  oversized visuals. visual size and hit size are independent
- every interactive element presses in on touch (active: mirrors the
  hover press-in). touch must never feel dead
- contrast: text passes WCAG AA against its surface in every shipped
  theme, light and dark palettes both
- mobile layout is a first-class layout, not a squeezed desktop one.
  album/artist/detail screens get mobile-mold layouts (spotify-mold
  structure, sonarium identity)
- empty, loading and error states exist for every data view
- icons are functional glyphs, not decoration. no emoji in chrome

## product rules

- speaks directly to the nuclear backend api and its ecosystem. no
  random third-party services
- upstream nuclear features are translated into the sonarium api,
  never adopted as platform apis (no windows/linux/macos surfaces)
- plugins are store-only on mobile: registry pinned, sha256 verified,
  compiled in the webview. no user-supplied code
- offline first where it can be: local files, downloads, lyrics cache
  work without network
- no telemetry. ever.

## dials

- ENERGY 2, RHYTHM 1, MOTION 1: confident and calm. motion is
  transition-only (fade/slide), no parallax, no spring everything
