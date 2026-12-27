# AGENTS.md — MUAZZAM Online: Classic

Development and operations harness for **MUAZZAM Online: Classic** (`0.97k` Vanilla+, single realm, no P2W).

## Isolation
- Work only in `/Users/badbin/muazzam-classic`.
- Keep this repository strictly isolated from the legacy `~/mu-mobile` and `~/muazzam.online` projects. Do not import their files, paths, services, or secrets.

## Branches
- `muazzam-0.97.57` — active development and theme work.
- `release/0.97.57-muazzam` — CI client build branch carrying `classic.muazzam.online` and the live `ServerPublicKey`; do not touch or push it during normal theme work.

## Live test VPS (verified 2026-12-27)
- Provider: Oracle Cloud Infrastructure, Frankfurt (`eu-frankfurt-1`), `130.61.226.146`.
- App directory: `/opt/muazzam-classic` (root-owned; use `sudo` for edits and Docker Compose).
- Services: `mu-server` image `0.97.57`, `mu-editor` enabled, MySQL database `MuOnline97`.
- Credentials/state: `DB_PASS` rotated, `ServerIdentity.key` backed up.
- SSH key `~/.ssh/muazzam_oci` lives in Oracle Cloud Shell, not on the Mac.
- Network safety: NEVER enable `ufw` or flush `iptables` on Oracle Ubuntu images; append ACCEPT rules and persist with `netfilter-persistent save`.
- Trial note: runs on Oracle Free Trial credits; do not upgrade to Pay-As-You-Go without owner approval.

## Security warning
- This repository is **Public**. NEVER commit live secrets, passwords, tokens, private keys, or `.env` values.
- `.env` and `web/node_modules/` must remain unmodified/unstaged.

## Theme: `muazzam-portal`
The `mu-web` portal theme is implemented in:
- `web/lib/site-settings.js` — theme registration (`muazzam-portal`)
- `web/views/home_portal.ejs` — dedicated home portal view
- `web/views/partials/portal_header.ejs`, `portal_footer.ejs`
- `web/public/css/muazzam-portal.css`
- `web/public/js/muazzam-portal.js`
- `web/public/themes/muazzam/` — crest SVG, self-hosted Cinzel/Noto Sans fonts and licenses

Keep the existing `classic` and `daedalus-*` themes intact.

## Pending items
- Replace the placeholder Discord invite URL (`portalDiscordUrl`) in `web/views/home_portal.ejs` with the real invite.
- Optional hero artwork drop-ins: `hero-classic.webp`, `hero-rates.webp`, `hero-webgpu.webp` under `web/public/themes/muazzam/` (see its `README.md`).
- Configure Caddy HTTPS for `https://classic.muazzam.online` (required for the WebGPU browser client).
- Plan and execute post-trial EU VPS migration before the 30-day Oracle trial expires.
