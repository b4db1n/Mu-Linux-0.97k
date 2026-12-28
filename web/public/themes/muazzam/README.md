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

## Art slots (`art/`)

Drop the 6 generated WebP artwork files at these exact paths; `home_portal.ejs`, `site_head.ejs` and `muazzam-portal.css` read them directly:

| File | Slot | Recommended size |
| --- | --- | --- |
| `art/hero-classic.webp` | Center hero banner + page backdrop | `1344×756` or larger |
| `art/card-news.webp` | 5-card quick strip: NEWS | `896×504` |
| `art/card-guides.webp` | 5-card quick strip: STARTER GUIDE | `896×504` |
| `art/card-downloads.webp` | 5-card quick strip: DOWNLOADS | `896×504` |
| `art/card-community.webp` | 5-card quick strip: COMMUNITY | `896×504` |
| `art/card-support.webp` | 5-card quick strip: SUPPORT | `896×504` |

The files currently in `art/` are temporary WebP copies of the v3 artwork so every slot renders real images with no dead links until the generated art is dropped in. Keep the left third of the hero relatively dark/quiet: the headline and buttons sit there over a gradient veil. No raster frame overlays are required — panel borders and corner filigree are CSS gradient borders plus `frame-corner.svg`.

## Bundled icons, fonts and legacy art

- `ev-blood.webp`, `ev-devil.webp` — event icons (`48×48` display)
- `crest.svg` — MUAZZAM emblem crest (brand mark)
- `frame-corner.svg` — ornate corner filigree used by panels and the hero
- `fonts/` — self-hosted Cinzel and Noto Sans WOFF2 subsets and OFL licenses
- Legacy v3 artwork (`hero-classic.webp`, `hero-rates.webp`, `hero-webgpu.webp`, `card-news.webp`, `card-guides.webp`, `card-community.webp`, `card-support.webp`, `card-fair.webp`) remains at the theme root for compatibility; Portal v4 uses the `art/` slots above.

## Portal v4 routes and layout

- `/` — 3-column hero (action rail / banner slot / real server status + events), 5-card quick strip, 3-column bento (latest news / PLAY NOW dial with real online count and live Asia/Baku GMT+4 clock / real top 5 players), rotating `DID YOU KNOW?` tips bar.
- `/players/search?q=...` — read-only player directory from MySQL: class, level, resets, guild and live online status, with clean empty states.
- `/guides` (and `/rates` → 301 `/guides#rates`) — Starter Guide + exact live rates/rules from `Common.dat` / `Command.dat`: `75x` base / `100x weekend`, `ItemDropRate=65`, `50x Zen`, `350 reset` / `5M Zen` / `DW 300, DK 350, FE 350, MG 400` / `Limit 20`.

Every number is live data or a documented 0.97.57 fact: online counts come from MySQL `MEMB_STAT`, top players from `Character`, events from `web/config/events.json`, and countdown clocks use Asia/Baku (GMT+4). Weekend 100x runs Friday 00:00 to Monday 00:00 Asia/Baku. Mobile below 768px stacks vertically with touch targets of at least 44px and no horizontal overflow.
