# AniMint — Enhancement + SEO/Query Pass (11 Dec 2026)

Live: https://animint.pages.dev · Repo: ~/workspace/animint (branch `main`)
Method: live SERP research (11 Dec 2026) → full on-page audit of all 1,335
built pages → fixes + new snapshot-only pages → rebuild, re-audit, tests,
local snapshot rendering check. Ads untouched (`assets/js/ads.js`
byte-identical). Ecchi genre page still deliberately not built; Ecchi-genre
titles are also omitted from every new curated list. AniList blocks
datacenter IPs, so live-API behaviour remains owner-browser-owed; everything
below was verified in snapshot mode.

## 1. Keyword / query research (evidence)

Four query families were checked against live results:

- **Anime recommendations / what to watch next.** Press listicles own the
  head term ("best anime of 2026", ranked top-10/15 with FAQ) —
  https://collider.com/best-anime-2026-ranked/ ·
  https://www.animerankers.com/action/best-anime-2026/ ·
  https://www.cbr.com/best-anime-of-2026-so-far-ranked/
  The winnable data version is commitment/mood-sliced lists backed by real
  scores and episode counts, which no press listicle can match for depth.
- **"Anime like X" / similar anime.** A whole listicle industry
  (https://www.cbr.com/anime-like-attack-on-titan/ ·
  https://www.cbr.com/anime-watchlist-if-you-miss-attack-on-titan/).
  AniMint already answers this on every title page ("Anime like …" rail,
  shared-genre why-lines); the hub page now routes that intent explicitly.
- **Watch order.** Niche sites, not databases, own these SERPs
  (https://orderofanime.com/guide/attack-on-titan ·
  https://thefoxclick.com/ultimate-anime-watching-order-cheat-sheet/):
  quick-answer box → order table → FAQ. AniMint's 12 franchise pages already
  follow that pattern; this pass only fixed their title/description lengths.
  Filler ranges remain unbuilt — no honest source in the snapshot.
- **Seasonal anime (Winter 2027).** Chart sites list 42–80 titles with
  premiere dates/studios (https://anichart.net/Winter-2027 ·
  https://cv.cm/en/anime/2027-winter/ ·
  https://www.anime.digital/anime/seasons/2027/winter ·
  https://egw.news/gaming/news/38806/winter-2027-anime-season-the-biggest-releases-to-w-0HVRAnGds).
  AniMint's snapshot holds 102 Winter-2027-tagged announcements but only 41
  with exact dates (61 are season/year windows) — so the new page lists the
  39 dated, non-Ecchi premieres and says exactly that, instead of dressing
  window titles up as dated.
- **Top anime movies.** Editorial canon lists (Spirited Away / Princess
  Mononoke / Your Name…) own "best anime movies of all time"
  (https://nerdsnack.com/best-anime-movies/ ·
  https://www.cbr.com/best-anime-movies-of-all-time-ranked/ ·
  https://www.empireonline.com/shopping/movies/best-anime-movies/).
  AniMint's /movies/ chart is score-ranked data; it now also carries a
  server-rendered snapshot top-24 so the list is crawlable without JS/live API.
- **Short / one-season / beginner anime.** A distinct, high-intent family:
  "single season anime you can binge in one day", "best short anime for
  beginners" (https://screenrant.com/near-perfect-single-season-anime/ ·
  https://comicbook.com/anime/news/best-short-anime-series-for-beginners/ ·
  https://animehunch.com/15-best-short-anime-with-just-a-single-season/).
  AniMint had no page for it — the snapshot can answer it exactly
  (finished + episode count + score), so two pages were built.
- **Competitors.** MyAnimeList = largest legacy catalogue + community;
  AniList = modern tracking/stats; Anime-Planet = recommendation pairings +
  legal streaming links; LiveChart/AniChart = seasonal scheduling
  (https://recoverit.wondershare.com/video-tips/anilist-alternatives.html ·
  https://animedives.com/myanimelist-alternative ·
  https://www.achriom.com/blog/best-anime-planet-alternative/).
  AniMint's gap-closing angle stays: no-account discovery, honest snapshot
  lists that render when the live database is unreachable, watch orders with
  verified story order, and exact-coverage counts instead of padded lists.

## 2. On-page audit — findings and fixes

Audit of all 1,335 pre-pass pages (titles, descriptions, H1, canonical, OG,
schema, alt, sitemap-vs-disk, internal links):

| Finding | Before | Fix |
|---|---|---|
| Duplicate title tags from prefix truncation (franchise tails cut off) | 45 duplicate groups | `fit_title` now keeps head…tail (+year when it fits); identical display names disambiguated by format. **0 duplicates, 0 titles >60 chars** |
| Title tags >60 chars (genre×format, watch-order, guides, upcoming) | 34 pages | Shortened formulas with fallbacks; **0 remain** |
| Meta descriptions >160 chars (watch-order) | 3 pages | Fitted fallback; **0 remain** |
| No JSON-LD schema | 7 pages (finder, schedule, quiz, search, guides, about, privacy) | Breadcrumb / WebApplication / ItemList / AboutPage schema added; **0 remain, all blocks parse** |
| Query-param detail shells indexable with canonical to bare shell (`/anime/`, `/manga/title/`, `/character/`, no H1) | 3 pages competing with static title pages | `noindex, follow`, canonical removed, removed from sitemap; title-page breadcrumbs now point to /top/ |
| Expired pre-signed poster URLs (`X-Amz-Expires=900`, baked 6 Dec) | 55 HTML files with broken posters (incl. Spirited Away, A Silent Voice) | `clean_cover()` in build.py + app.js + fetch_data.py strips the signature and swaps to the unsigned `media.kitsu.app` host; `onerror` guards on static posters. **0 signed URLs in output** |
| Live-only charts with no crawlable list (top, movies, 17 genre hubs) | Empty grid in static HTML | Server-rendered snapshot lists (top/movies top-24, genre top-12) with internal title-page links |
| ItemList schema linking to `?id=` shells | top/movies/season | Now links to static title pages where they exist |
| Speed/mobile | — | Hero + title poster `fetchpriority=high`, card images get width/height + `decoding=async` (already lazy), `media.kitsu.app` preconnect, app.js cache-bust. Alt text was already complete (0 missing) |

Sitemap after pass: **1,336 URLs** (1,335 + 4 new − 3 noindex shells),
0 duplicates, 0 missing on disk, every indexable page present, no noindex
page present. Internal-link crawl: **0 broken**. Robots unchanged
(allow-all + sitemap). Canonical/OG/Twitter complete on every indexable page.

## 3. New pages (snapshot data only, exact coverage stated on-page)

- **/anime-recommendations/** — "what to watch next" hub: commitment routes
  (weekend/week/evening/gems/finder/beginner), snapshot top-12, best picks
  by mood (Action/Comedy/Drama/Fantasy/Romance/Sci-Fi top-4 each, linked to
  full genre charts), FAQ + ItemList schema.
- **/best-short-anime/** — finished TV/ONA ≤13 episodes: **263 fit** in the
  snapshot (Ecchi omitted), top 60 shown ranked by score, episode counts and
  "part of a longer franchise" flags on cards, FAQ + ItemList.
- **/completed-anime/** — finished TV/ONA ≤26 episodes scored 8.0+:
  **368 fit**, top 60 shown, same honesty furniture.
- **/season/winter-2027/** — **39 dated premieres** in date order +
  most-anticipated by snapshot tracker counts; 61 window-only announcements
  explicitly excluded and routed to /upcoming/; FAQ + ItemList.

Internal linking: homepage quickbar, footer, guides index, finder, season
page, top/movies static sections and genre hubs all link the new surfaces;
new pages link back to finder/gems/movies/watch-orders/season chart.

## 4. Verification

- `python3 build.py`: 1,339 pages + 404, sitemap 1,336 URLs; title/desc
  violations 0/1,144; recommendations short 60/263, completed 60/368;
  winter-2027 39 dated, 61 window-only excluded.
- Re-audit: 0 duplicate titles, 0 titles >60, 0 descriptions >160,
  0 missing schema/canonical/OG/alt, 0 signed cover URLs, 0 broken
  internal links, all JSON-LD parses.
- Tests: `tests/detail-fallback.test.mjs` ALL PASSED (id-space order,
  snapshot fallback render, dedupe, fuzzy search);
  `tests/watchlist.test.mjs` ALL PASSED (30/30). `node --check` clean.
- Snapshot-mode rendering: local static server returned 200 + clean
  (unsigned-cover) HTML for home, all 4 new pages, /movies/, /top/,
  /genre/action/, a title page, sitemap, robots and title-fallback.json.
- Ads: `assets/js/ads.js` byte-identical to HEAD; ad slots unchanged.

## 5. Deferrals (honest)

- **Live AniList behaviour owner-browser-owed** (datacenter-IP block):
  live chart refresh, detail/schedule/finder/quiz, and whether the
  unsigned `media.kitsu.app` poster swap resolves for every formerly-signed
  poster in a real browser (onerror guards hide any that don't).
- **Characters per title** — still blocked on an AniList-reachable data pass.
- **Filler lists** — no honest source; not built, not claimed.
- **Winter 2027 completeness** — snapshot-dated subset only (39 of the
  42–80 competitors list); a fresh bake (`fetch_data.py`) is the way to
  widen it, and dates can move before premiere.
- Synopsis originality ceiling and rendered-device mobile pass: unchanged
  from the 9 Dec report.
- Ranking itself is Google's decision — reported as measured, never promised.
