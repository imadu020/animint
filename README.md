# AniMint — the free anime fan hub

Seasonal anime charts, a weekly airing schedule with live episode countdowns, top
anime charts with a TV / movies / OVA & specials split, franchise watch orders, a
recommendation finder and a guess-the-anime quiz — plus top manga charts (manga,
light novels and one-shots, filterable by genre) with full manga title pages,
character charts and character pages (voice actors, appearances), genre charts for
the whole AniList genre shelf, a seasonal archive back to 1970, and a hidden-gems
dig — all powered live in the browser by the **AniList API** (GraphQL, free, no
key; migrated from Jikan on 4 Dec 2026). AniMint hosts no episodes and no database;
every anime and manga title page carries a "▶ Watch — Officially" /
"▶ Read — Officially" section built from AniList's own external links, and free
legal watching is pointed to Dreamland.

## Build

```bash
python3 build.py   # regenerates every HTML page, sitemap.xml, robots.txt, _headers
python3 make_og.py # regenerates og-image.png (only when the brand art changes)
```

Static output is committed alongside `build.py` (Cloudflare Pages serves the repo
root). Live sections live in `assets/js/app.js`; the Adsterra scaffold is
`assets/js/ads.js` (empty config until the site is registered — slots self-remove).

Brand: electric violet `#BF00FF` on near-black. Data credit: AniList.
