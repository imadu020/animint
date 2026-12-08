# AniMint — Deep Review + Masterpiece Build (8 Dec 2026)

Programme #9 in the fleet masterpiece queue. Method: four parallel Phase 1 audits
(inventory/data truth, functional probes, competitor research, SEO/ads/mobile),
then three Phase 2 build workers (data, app.js, build/CSS/ads), then coordinator
re-verification (test suite, integrity scan, syntax, spot checks) before commit.

Environment fact that shapes everything below: **AniList GraphQL returns HTTP 403
("Your request was blocked") from this sandbox** (GET and POST, any user-agent) —
the known datacenter-IP block. The live site and Kitsu are reachable. Every claim
below is labelled VERIFIED HERE or OWNER-BROWSER-OWED; nothing in the second
category is presented as verified.

---

## Phase 1 — Deep review

### Verified inventory
- **50 HTML files = 49 content pages + 404.** Sitemap lists exactly the 49
  non-404 pages: 0 orphans, 0 missing. Homepage stat row is honest (49 pages ✓,
  20 scenes ✓, 8 quiz rounds ✓).
- **Data:** 193 baked JSON files, 5,303 entry instances, **1,315 distinct AniList
  IDs** (1,039 anime / 276 manga). Headline charts: top rated 100, by-popularity
  50, favourites 50, Fall 2026 season 72, manga rated 100, gems pool 500,
  upcoming 502 (439 anime + 63 manga).
- **Characters are live-only: 0 baked character entries.** Characters chart,
  character-of-the-day and character detail have no snapshot fallback — the
  site's most fragile surface.
- Architecture: charts render the baked snapshot first, then live AniList
  replaces it if it answers; search, finder, schedule, detail, characters and
  My List are live-only with no fallback.

### Own-result test (release-blocking standard)
VERIFIED HERE (offline replication of the site's own filter predicates over
4,217 baked entries + code inspection + repo test suite):
- Format / status / season-year / type / sort predicates: **100% correct**
  (top, movies, season, manga suites; Action+TV genre file 24/24).
- Genre membership: 99.3% anime / 97.6% manga — **47 mismatches**, one root
  cause: `fetch_data.py` truncated each record's genres to 6, so a title could
  sit in a genre chart without that genre in its own tag list.
- Hidden Gems logic replicated exactly: pool 500 → 442 qualify (score ≥ 8.0,
  popularity 1,500–500,000) → top 24 shown; 0 false inclusions.
- Quiz pool 25/25 usable; watchlist suite **30/30 PASS** (proves the tracker
  stores the card's own rendered id/title/total and makes no API calls).
- Baked corpus carries romaji + english + native titles for all 10 probe
  titles (Frieren, Attack on Titan/Shingeki no Kyojin, Steins;Gate, Your Name,
  native-script query, etc.) — if live search disappoints, the data is not why.
- Spot check of 10 well-known entries: titles/scores/episodes/formats/genres
  all correctly paired.

Defects found (all fixed in Phase 2 unless noted):
1. **Duplicate-ID collisions (wrong title ↔ wrong data):** ID 97983 = two
   different Natsume seasons in gems-pool; ID 2246 = Mononoke movie + Mononoke
   TV in genre-horror; ID 210157 duplicated in upcoming. Root cause proven via
   Kitsu's own mapping endpoint: Kitsu maps both titles to the same AniList ID.
2. **Genre truncation** (47 entries, above).
3. **Season labels used calendar quarters**, AniList uses Dec–Feb Winter etc.
   — Frieren (Sep 2023) was labelled SUMMER; AniList says FALL.
4. **Character links used `mal_id`** in two renderers while the detail page
   queries AniList ID space — could open the wrong character.
5. **Detail-page ID collision risk:** 832/5,303 baked rows (15.7%) have no
   `idMal`; the detail lookup tried MAL-id first and only fell back on null,
   so a numeric collision could silently render the **wrong anime**.
6. **Search had zero fallback** — blocked AniList = dead search.
7. **Schedule was Japan-time only** (verified on the live page).
8. Copy drift: gems "live-dug", quiz "posters load live", top-page "not just a
   fixed top 100" (the snapshot fallback is exactly 100), Playpocket sister
   card still said "200 games" (it is 300).

OWNER-BROWSER-OWED (cannot be proven from this sandbox; checklist for Imad's
Chrome): live search ranking for the 7 probe queries; detail pages for 3–4
cards lacking idMal (confirm each shows the clicked title — the Phase 2 title
verification now guards this); finder multi-genre AND/OR semantics; schedule
population + day switching; live refresh replacing (not duplicating) baked
cards; non-current season/archive selections; gems-by-genre dig; manga
"Avant Garde" filter; My List resolution; quiz end-to-end.

### Competitor comparison (web-grounded, pages opened 8 Dec)
Rivals: MyAnimeList, AniList+AniChart, Anime-Planet, LiveChart.me,
AnimeSchedule.net. (Senpai.moe is closed/unmaintained — excluded.)
AniMint wins on: no account for anything, snapshot reliability, archive to
1970, watch orders, quiz, gems finder, manga+characters breadth vs schedule
sites. Ranked gaps: 1) no local-timezone schedule (S–M) — **closed**;
2) no sub/dub split (M) — deferred, needs a second release-time source;
3) no notifications (M) — deferred (push plumbing vs no-account model);
4) recommendations lack a "why" (S–M) — **closed**; 5) thin title pages (M) —
partially inherent to live detail; 6) no popularity counts on cards (S) —
**closed**; 7) watchlist trapped on one device (M) — open (export/import is
the no-account-compatible path, not yet built); 8) no delay/special flags (M)
— deferred; 9) character birthday/VA loop (S–M) — deferred with the character
snapshot problem; 10) streaming-service filter (M) — deferred;
11) reviews (L) — deliberately not copied; 12) native app (L) — not copied.
Not copied on principle: account gates, forums/social, stacks sprawl, review
ecosystems, cosmetic paywalls, power-user filter walls, LiveChart's
new-anime-only catalogue, curated news rails, any competitor artwork/layout.

### SEO / ads / mobile audit headlines
- SEO plumbing clean: 0 missing core tags, 0 duplicate titles/descriptions,
  2,395 internal hrefs / 0 broken, 41/41 JSON-LD valid, og:image 100% the
  site's own art. Defects: 24 titles >60 chars, 13 descriptions >160, **404
  indexable**, 3 detail templates with no static H1 and no JSON-LD, sitemap
  lastmod hardcoded 2026-12-06, genre descriptions near-duplicate.
- Ads are **LIVE, not scaffold** (README was stale): Adsterra site 6251374,
  page-top 728×90 (3 pages) + page-bottom 300×250 + Native (40 pages).
  Defects: **zero CLS reserve**, 728×90 overflows a 360px phone, guide
  articles (the most shareable pages) carried no slot.
- Mobile (CSS-arithmetic level; no layout engine in this VM): foundations
  sound, but watchlist steppers were 32px, save buttons ~33px, nav/tabs/chips
  40px (below the 44px standard), and filter selects at 15.2px (iOS zoom).

---

## Phase 2 — Six-axis build

1. **Interface** — the hero already opens with the working product (live hero
   search + airing-today); this pass wired it into the new snapshot fallback
   and added the reveal system across all 62 static section blocks, finder
   "why" lines, and popularity counts on every card. Identity unchanged:
   #BF00FF on near-black, original art only.
2. **Animation** — one motion system: IntersectionObserver reveals on
   `[data-reveal]` (translateY 14px + fade, `--ease: cubic-bezier(.2,.7,.2,1)`,
   staggered, transform/opacity only), hover-lift on poster cards, fully
   disabled under `prefers-reduced-motion`, and no-JS leaves everything
   visible (hidden state exists only under `html.js-reveal`).
3. **Working** — data fixes at source: the 3 ID collisions resolved (wrong-ID
   duplicates removed rather than guessed — Kitsu's mappings are the proven
   root cause; a blocklist in `fetch_data.py` prevents re-baking them);
   47 genre-truncation entries patched + generator fixed; **1,190 season
   labels corrected** to the AniList convention in baked data, `fetch_data.py`
   and `app.js seasonOf()` (December now = next year's Winter everywhere);
   character links unified to AniList IDs; **detail pages now verify the
   fetched title against the clicked card's title** and fall back through the
   other ID space and title search before ever rendering — a known-mismatched
   title can no longer render; **search gained a snapshot fallback**
   (new `assets/data/search-index.json`, 1,732 records / 564 KB, regenerated
   by `fetch_data.py`) with an honest "snapshot" label; **schedule now shows
   the visitor's local time first, JST alongside** (competitor gap #1);
   finder cards carry generated "why" lines from real fields only; stale
   copy corrected (gems/quiz/top/Playpocket-300).
   Post-fix integrity scan: 194 JSON files, 0 parse failures, 0 within-file
   ID collisions, 0 missing ids/titles, 0 out-of-range scores; gems pool
   499 entries → 443 qualify cleanly.
4. **Mobile** (release-blocking section; CSS-arithmetic + code level — no
   layout engine in this VM, rendered-device pass remains owner-owed):
   all interactive targets now ≥44px (nav/tabs/chips 40→44, watchlist
   steppers 32→44×44, save/episode controls and stream/quick links to 44px
   min-height); filter selects at 16px (iOS zoom killed); the 728×90 slot
   is display:none ≤640px and the loader skips it on narrow viewports, so
   no ad can overflow a phone; grids/tables verified arithmetically at
   360/390/412 (fluid minmax grids, no fixed page widths, no tables).
5. **SEO** — all 50 titles ≤60 chars and unique (genre template 76→≤46),
   all descriptions ≤160, 17 genre descriptions made genuinely distinct,
   404 is `noindex` with no self-canonical, sitemap lastmod is now the real
   build date (49 URLs, all stamped 2026-12-08), ItemList JSON-LD added to
   /top/ (25), /season/ (24) and /movies/ (25) from the baked snapshot,
   BreadcrumbList added to the 3 detail templates; 47 JSON-LD blocks total,
   0 parse failures; internal links still 0 broken.
6. **Ads** — formats and invoke keys untouched (settled). Placements
   optimised: CLS reserves added (page-top 112px, page-bottom 280px incl.
   label), page-top suppressed on mobile instead of overflowing, and the
   page-bottom slot added to the guides index + all 5 guide articles.
   Slots remain in-flow only — nothing overlays posters or controls.
   README corrected (ads have been live since 4 Dec).

## Verification (coordinator, post-build)
- Repo test suite `tests/watchlist.test.mjs`: **ALL TESTS PASSED** (30/30).
- `node --check` on app.js + ads.js: clean. app.js worker's jsdom smoke
  suite for the new behaviours: 15/15; season-convention checks 5/5.
- Independent integrity scan (this file's Phase 2 §3 numbers) re-run by the
  coordinator after all workers finished: 0 collisions, 0 parse failures.
- Spot checks on generated HTML: Frieren reads FALL 2023; 404 noindex;
  guide ad slots present; cache-buster bumped to `?v=20261208p2`.

## Honest deferrals
- **Live AniList behaviour is owner-browser-owed** (checklist in Phase 1) —
  AniList 403s this sandbox; the live half can only be proven from Imad's
  Chrome. The title-verification and snapshot fallbacks were verified
  against faithful stubs, not the real API.
- **Characters still have no baked snapshot** — AniList character IDs cannot
  be sourced truthfully from Kitsu, so characters remain live-only by
  design; the ID-space link bug is fixed.
- Residual wrong AniList IDs on two *solo* entries (Natsume S7, Mononoke:
  Karakasa) inside some genre files: their card links use the correct MAL
  id, so detail pages resolve correctly; the AniList-id field itself awaits
  a future AniList-reachable data pass. Two further shared-ID pairs
  (100815, 11061) never collide within a file — noted for that same pass.
- Deferred competitor gaps: sub/dub split, notifications, delay flags,
  streaming filter, watchlist export/import, character birthday loop.
- Season-chart nuance: a December-starting title inside the Fall 2026 chart
  files now truthfully reads WINTER on its card (AniList convention) while
  remaining in the Fall chart's snapshot file — membership is the
  snapshot's, the label is the title's own.
- Mobile verification is CSS/code-level (no headless layout engine in this
  VM); a rendered pass on a real phone remains owner-owed, as with sibling
  sites in this programme.
