# AniMint — Enhancement Pass: Deep Review + SEO/Ranking Programme (9 Dec 2026)

Queue #73, on the owner's order of 9 Dec ~20:45 PKT ("make AniMint more better…
especially excellent SEO, keywords and ranking in Google"). Method: three
parallel Phase 1 audits (data/SEO inventory, functional own-result, competitor +
keyword research — full texts in ~/workspace/animint-review-enhance/), then three
Phase 2/3 build workers (generator, app.js, watch-order data) and coordinator
integration + re-verification before commit.

Environment fact, unchanged from 8 Dec: **AniList GraphQL returns HTTP 403 from
this sandbox** (datacenter-IP block). Live-API behaviour remains
OWNER-BROWSER-OWED; everything below that depends on the baked snapshot or on
code was verified here. Kitsu IS reachable and was used for watch-order chains.

---

## Phase 1 — Deep review (findings)

### The headline problem
The site's entire crawlable surface for a 1,740-title catalogue was **49 URLs**.
Every title lived behind one shared SPA template (`/anime/?id=`) whose static
HTML is an empty shell: generic title "Anime Details — AniMint", no H1, ~23
words, and a canonical pointing at the bare `/anime/`. Per-title search demand —
the highest-volume query class in the niche ("<title> episodes / score / watch
order", "anime like <title>", "best anime of <year>") — had **nothing to land
on**. Dreamland's 1,027 inbound links to `/anime/?id=` therefore bought zero
indexable equity.

### Data truth (Audit A)
- Union of all 194 baked JSON files: **1,740 distinct AniList IDs** (1,401
  anime / 339 manga); **RICH records** (synopsis + genres + score + format +
  season/year): **1,144** (873 anime / 271 manga); 908 with synopses ≥200 chars.
- The 4 cross-file Kitsu-mapping ID collisions from 8 Dec persist in the raw
  files (97983, 2246, 100815, 11061) — the generator now resolves each to one
  canonical record (see Phase 2).
- **Dreamland ID hazard (real bug):** 17 AniList IDs numerically collide with a
  *different* title's MAL ID. Hint-less `/anime/?id=` lookups tried `idMal`
  first, so those arrivals could silently render the wrong anime.
- December seasonYear defect: 347 records / 85 titles — December-starting
  titles carry `seasonYear` = start year; AniList convention is the following
  year (Dec 2020 → WINTER 2021). Season *names* were 100% correct.
- Characters/studios: 0 baked records — no honest static character pages exist
  to build (deferred, as on 8 Dec).

### Own-result test (Audit B, offline replication of the site's own logic)
| Probe | Expected | Got |
|---|---|---|
| Repo test suite | pass | **30/30 PASS** |
| Snapshot search, 18 correctly-spelled queries (EN/romaji/native/partial/punctuation) | right title #1 | **18/18** |
| Snapshot search, misspellings ("friern", "attak on titan") | graceful results | **empty** — no fuzzy matching (fixed in Phase 2) |
| Hidden Gems predicate (pool 499) | score ≥8, pop 1.5k–500k | **443 qualify, 0 false inclusions** |
| Genre membership vs records' own genre lists | 0 mismatches | **0 / 3,022** (8 Dec truncation fix held) |
| Season names vs AniList convention | 100% | **100%** (year defect above is separate) |
| Guides' franchise orders | none wrong | **none stated** — but the watch-order guide falsely claimed detail chains follow *release* order (they are built from prequel/sequel relations = story order) — copy fixed |
| Stranger walk: find a series | ≤2 steps | PASS (hero search → card); friction: no Search in nav |
| Stranger walk: reach a watch order | works | CONDITIONAL — dies when AniList is unreachable (no detail fallback) — mitigated in Phase 2 |
| Stranger walk: find a hidden gem | works offline | PASS; friction: Gems absent from nav and footer |
| Mobile CSS arithmetic 360/390px | no overflow, ≥44px targets | PASS, unchanged since 8 Dec |

No new unconditional release-blockers. Conditional blockers (dead when AniList
is unreachable for that visitor): detail pages had no snapshot fallback;
characters live-only by design.

### Competitor + keyword research (Audit C, live SERPs 9 Dec)
- Incumbent title formulas captured (MAL romaji-first, Anime-Planet's
  "{N} Anime Like {Title}" count-in-title, press watch-order pattern).
  AniMint adopted original formulas in the same conventions (Phase 3).
- Watch-order SERPs are owned by niche sites (AnimeFillerList, OrderOfAnime),
  not the databases. Pattern: quick-answer box → order tables → FAQ.
  **Filler ranges are NOT honestly buildable** (no source in the bake) —
  excluded by design.
- "Best of year/season" intent splits: press owns "best anime of 2025";
  score-sorted data pages (AniMint's archive-to-1970 moat) are the winnable
  version.
- Evidence on `?id=`: no ranking title page in the entire run used a bare
  parameter template; clean slug URLs are the universal pattern.

---

## Phase 2 — Six-axis build

1. **Interface** — 1,286 new pages generated in the site's own design system
   (violet identity, reveal system, card furniture); watch-order pages get a
   quick-answer box, order tables and FAQ in the incumbent pattern (original
   furniture, no copied layout). Homepage stat row now computes its number
   from the corpus ("1,144 full title pages") instead of the stale "49".
2. **Animation** — new pages use the existing `[data-reveal]` system; no new
   motion code; reduced-motion behaviour inherited.
3. **Working** —
   - **ID-space fix (app.js):** hint-less detail lookups now consult the
     generated `id-map.json` (1,740 AniList / 1,302 MAL ids): AniList-space
     ids resolve in AniList space first, MAL-only ids keep the historic
     order, ambiguous ids prefer AniList space (the external-link contract;
     AniMint's own arrivals carry title hints and are verified, so they are
     unaffected). Hint path byte-for-byte unchanged.
   - **Snapshot fallback (app.js):** when live detail fails, the page now
     renders the baked record from `title-fallback.json` (poster, facts,
     synopsis, honest "showing AniMint's saved snapshot" note, link to the
     static title page) instead of a dead error — for all 1,144 RICH titles.
   - **Search:** fallback index deduplicated by AniList id (the 4 double-
     listed pairs), plus a fuzzy pass (edit distance ≤2) when exact ranking
     returns nothing — "friern" now finds Frieren.
   - **December rule:** the generator derives the AniList year (WINTER +
     December start → year+1) for all new pages, and `fetch_data.py` was
     patched at the same two spots (not re-run — next bake inherits it).
   - **Copy truth:** watch-order guide now says chains follow story order;
     seasons wording aligned to Dec–Feb Winter everywhere (guide + homepage);
     ratings guide's adult-filter claim scoped to live search; gems copy no
     longer claims genre digs start from the snapshot.
   - **Discoverability:** Search added to the main nav; Hidden Gems added to
     the footer; `/gems/` no longer claims the Finder's nav state.
4. **Mobile** — new pages reuse the audited fluid grids/tables; the
   watch-order table drops its Format column ≤640px instead of overflowing.
   Rendered-device pass remains owner-owed (no layout engine in this VM).
5. **SEO** — see Phase 3.
6. **Ads** — untouched. `assets/js/ads.js` is byte-identical (git-clean);
   new pages carry the same in-flow page-bottom slot furniture as the
   existing content pages.

## Phase 3 — SEO / keywords / ranking programme

**Before → after (measured on the built output):**
- Indexable URLs: **49 → 1,335** (27×).
- Per-title pages: **0 → 1,144** at clean URLs `/anime/<id>-<slug>/` and
  `/manga/<id>-<slug>/`, each with a unique intent title
  ("{Title} ({Romaji}) — Episodes, Score & Similar Anime | AniMint"),
  a generated meta description from true fields, full synopsis, fact table,
  corpus stat chips ("#N by score on AniMint"), genre/season/year links, an
  8-title "Anime like X" rail with why-lines from shared genres, a 3-question
  FAQ from true fields, and TVSeries/Movie/Book + BreadcrumbList + FAQPage
  schema. **Title/description length violations: 0 / 1,144** (fitted on the
  escaped bytes as served).
- "Best anime of <year>": **0 → 24 pages** (`/year/<year>/`, ItemList,
  prev/next-year links). Per-season charts: **0 → 39 pages**
  (`/season/<season>-<year>/`, December-corrected years).
- Genre surface: 17 genre hubs (titles now carry true counts, e.g.
  "Best Action Anime — Top 429…") **+ 51 genre×format pages**
  (`/genre/<slug>/tv|movies|ova/`) **+ 15 manga genre pages**
  (`/manga/genre/<slug>/`).
- Watch orders: **0 → 12 franchise pages + hub** (`/watch-order/`) from
  W3's verified data (83 entries; story order published for 7 franchises
  where Kitsu prequel/sequel chains verified ≥80–100% coverage, withheld
  with a printed reason for 5 — Evangelion's two timelines, Fate's split
  routes, Monogatari's fragments, JoJo's missing Stone Ocean parts in the
  bake, Steins;Gate's branching). No filler ranges, no canon claims.
- Internal-link mesh: title ↔ genre ↔ season ↔ year ↔ similar ↔ watch-order
  (2,900 links checked on samples pre-watch-order, 0 broken; full sitemap
  re-verified 1,335/1,335 on disk after integration).
- JSON-LD: **3,690 blocks on new pages, 0 parse failures.**
- Sitemap: 1,335 URLs, real build-date lastmod; IndexNow resubmission of the
  full sitemap follows live verification.
- The Ecchi genre page was deliberately NOT built (46 RICH titles; ad-policy
  flag from Audit A — not assumed safe).

Honest framing, as always: everything controllable is optimised to the
ranking standard; the rank itself is Google's decision and will be reported
as measured, never promised.

## Verification (coordinator, post-build)
- `python3 build.py`: 1,335 pages + 404; union 1,740; RICH 1,144; collision
  canonicals logged (97983 → Natsume Season 6; 2246 → Mononoke TV;
  100815 → Monogatari OFF & MONSTER Season; 11061 → Hunter x Hunter 2011).
- Tests: `tests/watchlist.test.mjs` ALL PASSED (30/30);
  `tests/detail-fallback.test.mjs` ALL PASSED (23/23 — id-space order,
  snapshot render incl. reverse-MAL lookup and manga variant, error state,
  dedupe, fuzzy) — re-run by the coordinator against the REAL generated
  id-map/title-fallback files. `node --check` clean on app.js.
- Spot checks: Frieren title page (#1 by score chip, TVSeries + FAQPage
  schema, CTA into live detail), Berserk manga page, Best Anime of 2023
  (54 titles), Fall 2023 chart, Action TV (188), Drama manga (132), AoT
  watch order (8 rows + story section), Fate watch order (honest no-story
  section), homepage stat computes 1,144.

## Honest deferrals
- **Live AniList behaviour is still owner-browser-owed** (the 8 Dec
  checklist, plus: confirm a Dreamland arrival on an ambiguous id now lands
  on the right title, and the snapshot fallback renders on a blocked
  connection). AniList 403s this sandbox; nothing here fakes that check.
- **Characters per title** ("<title> characters" demand) — blocked on a
  character snapshot, which needs an AniList-reachable data pass; Kitsu
  cannot source AniList character IDs truthfully (8 Dec finding stands).
- **Filler lists** — no honest source; not built, not claimed.
- Watch-order coverage is the bake's coverage: JoJo lacks Stone Ocean
  Parts 1–2, My Hero Academia lacks Season 4, Naruto/Dragon Ball/Gundam
  were rejected as too fragmentary or multi-timeline for an honest single
  list (full reasons in the W3 report). A future data pass can extend all
  of these.
- Synopsis originality ceiling: 687/1,144 RICH synopses carry third-party
  source attributions (stripped to a credit line on the pages). The facts,
  rails and FAQs are AniMint's own; a rewrite programme for top titles is
  future work, not claimed here.
- Rendered-device mobile pass on the new page families is owner-owed, as
  with sibling sites in this programme.
