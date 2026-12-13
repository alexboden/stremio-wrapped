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

## How to Export Your Full Stremio History
1. Sign in at `web.stremio.com` and open DevTools Console (`Cmd+Opt+J` on Mac, `Ctrl+Shift+J` on Windows).
2. Click **Copy Command** on the Stremio Wrapped landing page, paste it into the Console, and press Enter — this downloads `stremio-full-history.json` with your complete Stremio library and strips private keys/emails automatically.
3. Drag and drop `stremio-full-history.json` into Stremio Wrapped (or paste its contents).

## Tests
```bash
node --test tests/analytics.test.mjs
```
