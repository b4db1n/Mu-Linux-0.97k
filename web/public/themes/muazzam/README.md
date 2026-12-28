# muazzam-portal theme assets (Portal v4)

Flagship dark-fantasy portal theme for **MUAZZAM Online: Classic** (0.97.57 Vanilla+).

## Theme tokens

- `tokens.css` — single source of truth for the Portal v4 palette, typography stacks, gradient border and surface tokens, plus the self-hosted Cinzel and Noto Sans `@font-face` rules. Loaded before `/css/muazzam-portal.css`.

| Token | Value | Use |
| --- | --- | --- |
| Obsidian | `#090a0d` | Page background |
| Card | `#111318` | Panel and card surfaces |
| Burnished gold | `#8f6f35` → `#d9b466` | CSS/SVG ornate borders, headings, primary accents |
| Parchment | `#e8dec8` | Body text |
| Muted | `#9e9585` | Secondary text and labels |
| Arcane blue | `#3fa9ff` | Sparing accent on the hero CTA, play dial and focus glow |
| Online green | `#48d17c` | Online count and live weekend state |

Typography: **Cinzel** for display headings, navigation, labels and buttons; **Noto Sans** for UI and body copy. Both are self-hosted under `fonts/` (SIL Open Font License: `OFL-Cinzel.txt`, `OFL-NotoSans.txt`).

## Hero asset drop-in

The center hero banner reads `/themes/muazzam/hero-classic.webp` (currently 1344×756). To drop in new artwork, replace that file at the same path (or update `home_portal.ejs`) and keep the focal subject in the right two-thirds: the left side carries the gold headline and buttons over a dark gradient veil. No raster frame overlays are required — panel borders and corner filigree are CSS gradient borders plus `frame-corner.svg`.

## Bundled artwork (optimized WebP)

- `hero-classic.webp` — Center hero banner slot and page backdrop (`1344×756`)
- `hero-rates.webp` — Legacy rates slide art (`1344×756`)
- `hero-webgpu.webp` — DOWNLOADS quick card (`1344×756`)
- `card-news.webp` — NEWS quick card (`896×504`)
- `card-guides.webp` — STARTER GUIDE quick card (`896×504`)
- `card-community.webp` — COMMUNITY quick card (`896×504`)
- `card-support.webp` — SUPPORT quick card (`896×504`)
- `card-fair.webp` — Retained from v3, not referenced by the v4 home view (`896×504`)
- `ev-blood.webp`, `ev-devil.webp` — Event icons (`48×48` display)
- `crest.svg` — MUAZZAM emblem crest (brand mark)
- `frame-corner.svg` — Ornate corner filigree used by panels and the hero

## Layout notes

- `home_portal.ejs` renders the Portal v4 home: top bar, 3-column hero (action rail / banner slot / server status + events), 5-card quick strip, 3-column bento (latest news / circular PLAY NOW dial / top 5 players) and the rotating DID YOU KNOW? tips bar.
- Every number is live data or a documented 0.97.57 fact: online counts come from MySQL `MEMB_STAT`, top players from `Character`, events from `web/config/events.json`, and countdown clocks use Asia/Baku (GMT+4).
- Mobile below 768px stacks vertically with touch targets of at least 44px and no horizontal overflow.
