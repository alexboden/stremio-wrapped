# Stremio Wrapped

A Spotify Wrapped-style interactive report for Stremio streaming history. Paste or drop your `stremioExport.json` to get an animated Story experience, full analytical dashboard, and a downloadable 1080×1920 PNG share card.

## Features
- **100% Local & Private**: All parsing, bitfield decoding, analytics, and PNG rendering run entirely in your browser. Addon `transportUrl` secrets (e.g., RealDebrid/TorBox keys), emails, and user IDs are stripped immediately.
- **Interactive Wrapped Story**: Auto-advancing slides with progress bars, keyboard shortcuts (`←`, `→`, `Space`, `Esc`), touch swipe, and dynamic color themes.
- **Episode Bitfield Decoder**: Decompresses Stremio's zlib `state.watched` bitfields to count exact watched episodes.
- **Auto-Deduplication**: Cleans repeated entries commonly found in Stremio GDPR exports.
- **Multi-Year Switcher**: Filter by `All Time` or any individual year in your watch history.
- **Optional Cinemeta Enrichment**: Opt-in lookup against Stremio's public Cinemeta API (`v3-cinemeta.strem.io`) using only public IMDb IDs to unlock Top Genres and average IMDb ratings.
- **Shareable 1080×1920 PNG Card & Text Summary**: Export a high-res story image or copy a formatted summary.

## Quick Start
Open `index.html` directly in your browser (no build step or dependencies required).

## How to Load Your Full Stremio History
1. **Option 1 — Direct Sign in with Stremio (no DevTools):** Enter your Stremio email & password on the landing card. Your browser calls `api.strem.io/api/login` → fetches your full library (`datastoreGet`) & addons (`addonCollectionGet`) → and immediately revokes the temporary session via `api.strem.io/api/logout`.
2. **Option 2 — Inspectable Export Script (zero password):** Switch to the **Export / Paste JSON** tab, expand **Inspect every line before running** to review the formatted 34-line script, run it on `web.stremio.com` to download `stremio-full-history.json` (with debrid keys & email already stripped), and drop the file onto the card.

## Tests
```bash
node --test tests/analytics.test.mjs
```
