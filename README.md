# AniMint — the free anime fan hub

Live: https://animint.pages.dev — seasonal charts, episode countdowns, watch orders,
and the [anime filler episodes guide + skip planner](https://animint.pages.dev/guides/anime-filler-episodes/).

Seasonal anime charts, a weekly airing schedule with live episode countdowns, top
anime charts with a TV / movies / OVA & specials split, franchise watch orders, a
recommendation finder and a guess-the-anime quiz — plus top manga charts (manga,
light novels and one-shots, filterable by genre) with full manga title pages,
character charts and character pages (voice actors, appearances), genre charts for
the whole AniList genre shelf, a seasonal archive back to 1970, and a hidden-gems
dig — plus an **Upcoming** tab with release dates and countdowns for announced
but unreleased anime and manga. Charts render instantly from a **build-time
snapshot** and refresh live in the browser from the **AniList API** (GraphQL,
free, no key; migrated from Jikan on 4 Dec 2026). The snapshot exists because
AniList blocks datacenter IPs and sometimes rate-limits visitors, which used
to leave charts on a "database is busy" state: `fetch_data.py` bakes
AniList-shaped chart payloads from the **Kitsu** catalogue (reachable from
the build machine, and carrying the AniList + MyAnimeList id mappings) into
`assets/data/*.json`, and the browser falls back to live AniList only as a
background refresh — a failed live call never blanks a chart that has a
snapshot. Schedules, details, finder and quiz run live on AniList; search
runs live first and falls back to the baked snapshot search index when
AniList is unreachable. Seasons follow AniList's own convention — December
counts as the following year's Winter (December 2026 is Winter 2027).
AniMint hosts no episodes and no database;
every anime and manga title page carries a "▶ Watch — Officially" /
"▶ Read — Officially" section built from AniList's own external links, and free
legal watching is pointed to Dreamland.

## Build

```bash
python3 fetch_data.py  # refreshes the chart snapshot in assets/data/ from Kitsu
python3 build.py       # regenerates every HTML page, sitemap.xml, robots.txt, _headers
python3 make_og.py     # regenerates og-image.png (only when the brand art changes)
```

Static output is committed alongside `build.py` (Cloudflare Pages serves the repo
root). Live sections live in `assets/js/app.js`; ads are served by
`assets/js/ads.js` — Adsterra, wired live on 4 Dec 2026 (site 6251374);
empty slots self-remove.

Brand: electric violet `#BF00FF` on near-black. Data credit: AniList (live) +
Kitsu (build-time snapshot).
