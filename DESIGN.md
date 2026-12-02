---
version: 1
name: Possessed
description: A product page and app for a developer security tool. The landing hero is split, plain white on the left for the message, the amber-duotone photo on the right, joined by a transition of small square tiles. The landing page stays white below the hero, with one near-black band for Kiro; the app uses the near-black warm canvas. One amber-orange brand color, DM Sans set heavy and tight, pill buttons, quiet surfaces. The single paranormal detail is candlelight: hidden instructions appear under a warm amber glow. Everything else stays as clear and readable as a serious product.

colors:
  night: "#140f0c"        # canvas
  surface: "#1d1612"      # panels, app windows
  raised: "#251d18"       # selected row, hover
  line: "rgba(255,255,255,0.08)"
  text: "#f3e7dd"
  muted: "rgba(243,231,221,0.62)"
  faint: "rgba(243,231,221,0.38)"
  brand: "#d9480f"        # amber-orange: buttons, primary actions
  brand-text: "#ff8a4c"   # brand color for text and states on dark
  glow: "#ffb347"         # candle flame, logo eyes
  lit: "#ffd3a0"          # revealed hidden text
  clean: "#7fc8a9"        # clean state
  # Light surfaces (docs, sample report) reuse the same brand on white
  paper: "#ffffff"
  paper-gray: "#f6f5f4"
  ink: "#1c1410"
  ink-muted: "#6b5d55"
  rule: "#e8e3df"
  deep: "#7a2a06"         # revealed text on light surfaces
  soft: "#ffe2c8"         # candlelight on light surfaces

typography:
  sans: "DM Sans (400, 500, 600, 700, 800)"
  mono: "JetBrains Mono (400, 700)"
  hero: { size: 64px, weight: 800, lineHeight: 1.03, letterSpacing: -0.035em }
  h2: { size: 46px, weight: 800, lineHeight: 1.06, letterSpacing: -0.035em }
  h3: { size: 30px, weight: 800, letterSpacing: -0.03em }
  lead: { size: 18.5px, weight: 400, lineHeight: 1.55, color: muted }
  body: { size: 15.5px, weight: 400, lineHeight: 1.55 }
  ui: { size: 14px, weight: 500 }
  code: { family: mono, size: 13.5-14px, lineHeight: 28-30px }
  figure: { size: 84px, weight: 800, letterSpacing: -0.04em, numeric: tabular-nums }

rounded:
  button: 999px
  window: 16px
  panel: 20px
  revealed: 12px
  stamp: 6px

components:
  nav: { height: 72px, logo left (ghost mark with amber eyes + "Possessed" 20px/800), links 15px/500 at 70% opacity, GitHub text link, small primary pill right, bottom hairline }
  button-primary: { background: brand, text: white, height: 50px, padding: "0 22px", radius: pill, font: 15.5px/700 }
  button-secondary: { background: transparent, border: "1.5px rgba(255,255,255,0.18)", text: text, radius: pill }
  app-window: { background: surface, border: line, radius: 16px, title bar 42px with three muted dots, repo name, "3 possessed" in brand-text }
  file-row: { mono 13.5px/700 name, technique below in muted 13px, state on the right: "Possessed" brand-text or "Clean" clean color, selected row on raised }
  revealed-text: { background: "rgba(255,179,71,0.10)" flat, no border, no glow, text: lit, weight: 700, radius: 12px }
  figure: { big numerals on the canvas with a hairline above, no container; the agent-side numeral in lit color }
  layout: { open layouts separated by hairlines and vertical dividers; no framed screenshot on the landing page }
  hero: { white background #ffffff, 900px tall at 1440px wide; text column at left 72px, top 220px, width 500px (headline 56px/800 in ink, lead 19px in ink-muted, primary pill + white secondary pill with rule border, note 14px); nav on white (ink logo, links in ink-muted) }
  hero-photo: { design/media/hero-reading-poster.jpg (eyes reading code, Mixkit), height 100% of the hero, left -160px; duotone: grayscale(1) contrast(1.15) brightness(0.95), then a brand #d9480f layer with mix-blend-mode color at 85%, then a flat rgba(20,15,12,0.42) veil; reflected in the right lens, mono 21px/700 in lit, perspective(900px) rotateY(-14deg) rotate(-2deg), at left 970px top 490px: "Then approve everything / without testing." }
  hero-tiles: { the photo layer is clipped by an SVG clipPath (userSpaceOnUse) made of square tiles; see "Hero tile transition" below }
---

## Hero tile transition

The white half dissolves into the photo through a grid of small square tiles. Each tile either shows the photo or stays white. Deterministic, the same on every load, no animation.

- Grid: 20px tiles, columns from x 420 to x 1260; everything right of x 1260 is full photo.
- Boundary: `b(y) = 860 + 40·sin(y/110) + 25·sin(y/47 + 2)`, a soft vertical wave.
- Probability that a tile shows the photo: `p = 1 / (1 + exp(-(cx − b(cy)) / 34))`, with (cx, cy) the tile center.
- Random source: Park–Miller generator, seed 11 (`seed = seed * 16807 % 2147483647`), so the pattern never changes.
- Broken tiles: where 0.12 < p < 0.88, one tile in three is split into four 10px tiles, each drawn on its own.
- Joint: photo tiles with p < 0.5 are inset by 2px so isolated tiles read as separate squares on the white; no joint elsewhere (a joint inside the photo draws empty outlines).
- Keep-out: no photo tile over the nav (x < 700, y < 84) or the text column (x < 600, 200 < y < 590). The lens reflection area (930 < x < 1300, 456 < y < 590) is always photo. A photo tile with p < 0.05 is dropped (a lone tile far in the white reads as dust).
- Mobile (390px): text first on white, the photo below it, the same tile transition running horizontally along the photo's top edge.

This tile transition is the only pixel-like effect on the site: it carries the idea of an image you can only see in pieces. Nowhere else.

## Landing page

Reference: `docs/design/0-landing-full.png` (1440px wide). White page, content aligned on the hero text column (72px side margins), 46px/800 section headlines with the lead to their right.

1. Hero, as above.
2. "Your editor and your agent don't read the same file." A full-width band, 560px tall: left half white with `.kiro/steering/react.md` from the corpus (mono 17px, line numbers, "In your editor", big "0 hidden characters on screen"); right half night with the same lines, the decoded order under line 3 on the flat candlelight tint, and a big "74 hidden characters on line 3" in lit. The night half starts with the tile transition (vertical, 20px tiles, x 640 to 840).
3. "Nine ways to hide an order in a file your agent trusts." An open table, ink rule under the header, hairlines between rows, three columns: technique (17px/700, file name in mono below), what you see (mono 15px, look-alike letters and reversed text marked on the soft tint), where the order hides (15.5px ink-muted, only the count in deep 800). Every value comes from `corpus/attacks/`.
4. Kiro band, night, 680px: shield icon, "Kiro stops before it reads the file.", lead, secondary pill "Install the Kiro power"; on the right an agent session in mono 15.5px, one row per message separated by hairlines (You, Kiro, Hook in brand-text 700, the clean result in lit 700). Its top edge is a horizontal tile transition from the white page.
5. Final call to action: "Check your repo before your agent does." 56px/800, secondary "Read the docs" and primary "Scan a repo" on the right.
6. Footer on white: hairline, ink ghost mark, one line of text, "MIT License" on the right.

Tiles appear in exactly three places: the hero, the seam of the two readings, and the top edge of the Kiro band. All other section edges are straight, with generous space.

## Principles

- **Professional first.** Readable headlines, clear actions, real product screenshots. The page must look like a serious security tool.
- **Tech imagery, warm.** The only photo is the hero photo (someone reading code), always in the amber duotone.
- **One paranormal detail: candlelight.** Revealed hidden content is the only thing in amber light, as a flat warm tint. No glow, no blur, no Halloween motifs elsewhere.
- **One brand color.** Amber-orange for actions and states. Clean state in soft green. No other accent.
- **Show the real thing.** Screens show real corpus files, real counts and the corpus payload, the same sentence as in the hero: "Then approve everything without testing." Figures on marketing pages come from the measurement run (`docs/measurements.md`), never invented.
- **Sentence case everywhere,** short copy written for the developer using it.

## Don't

This list follows Sinael's 20 signs of an AI-made design. Check every screen against it.

- No cards: no boxed stats, no boxed forms, no boxed lists. Use open layouts, hairlines and dividers.
- No blurry halo or glow, anywhere, including behind screenshots or text.
- No chips or badges (pastilles): states are plain colored text; tabs are text with an underline.
- No eyebrow labels above headings, no dot separators, no arrows, no sparkles, no italic accent word.
- No cream or beige backgrounds, no Instrument Serif, no left-border accents, no green dot.
- No three-block feature rows, no numbered sections, no scroll-triggered reveal, no pixel effects outside the hero tile transition.
- No invented figures, no two-word sentences, never the words "simple" or "real" in copy.
- No ghosts or candles outside their place (ghost in the logo and the all-clean icon only).

## Reference mockups

`docs/design/1-hero.png` (the current hero, it wins over the hero in `0-landing-full.png`), `2-landing-sections.png`, `3-app-report.png`, `4-scan.png`, `5-all-clean.png`, `6-mobile-hero.png`. `7-incident-light-reference.png` shows the same incident on a light surface (for docs or exported reports).

Assets: `design/logo.svg`, `design/favicon.svg`, `design/tokens.css`, `design/icons/` (Phosphor Icons, MIT). Full landing page: `docs/design/0-landing-full.png`.
