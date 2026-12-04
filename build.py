#!/usr/bin/env python3
"""AniMint — anime fan hub. Static pages generated here; live charts, schedules,
search, details, finder and quiz run in the browser on the Jikan API
(unofficial MyAnimeList API, free, no key). Data credit: MyAnimeList via Jikan.
Legal line: AniMint never hosts episodes — information and tools only, with
official streaming links from the API and a link out to Dreamland for legal
public-domain watching."""
import json, os

BASE = "https://animint.pages.dev"
NAME = "AniMint"
COLOR = "#BF00FF"
LASTMOD = "2026-12-04"
ROOT = os.path.dirname(os.path.abspath(__file__))

NAV = [
    ("/season/", "Season Chart"),
    ("/top/", "Top Anime"),
    ("/manga/", "Manga"),
    ("/characters/", "Characters"),
    ("/schedule/", "Schedule"),
    ("/finder/", "Finder"),
    ("/quiz/", "Quiz"),
    ("/guides/", "Guides"),
]

SISTERS = [
    ("Dreamland", "#FF6A00", "https://dreamlandhd.pages.dev",
     "Watch free legal classics and public-domain anime"),
    ("Playpocket", "#FF1744", "https://playpocket.pages.dev",
     "100 free browser games, no downloads"),
    ("WebMint", "#25FB8E", "https://webmintpk.pages.dev",
     "Every free tool and website in one hub"),
]

LOGO_SVG = ('<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">'
            '<path d="M12 1l2.4 7.2L22 9.3l-5.6 5 1.7 7.7L12 18l-6.1 4 1.7-7.7L2 9.3l7.6-1.1L12 1z" fill="#fff"/></svg>')


def esc(s):
    return (s or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")


def head(title, desc, path, ld=None, extra=""):
    ld_html = ""
    if ld:
        ld_html = '<script type="application/ld+json">\n' + json.dumps(ld, indent=1) + "\n</script>\n"
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<meta name="robots" content="index, follow">
<link rel="canonical" href="{BASE}{path}">
<meta property="og:site_name" content="{NAME}">
<meta property="og:type" content="website">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{BASE}{path}">
<meta property="og:image" content="{BASE}/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{esc(title)}">
<meta name="twitter:description" content="{esc(desc)}">
<meta name="twitter:image" content="{BASE}/og-image.png">
<meta name="theme-color" content="{COLOR}">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="apple-touch-icon" href="/favicon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preconnect" href="https://api.jikan.moe">
<link rel="preconnect" href="https://cdn.myanimelist.net">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/css/style.css">
{ld_html}{extra}</head>
"""


def header(current):
    links = "".join(
        f'<a href="{u}"{" aria-current=\"page\"" if u == current else ""}>{t}</a>' for u, t in NAV)
    return f"""<body>
<header class="site-header">
  <div class="wrap header-in">
    <a class="logo" href="/"><span class="logo-mark">{LOGO_SVG}</span>Ani<em>Mint</em></a>
    <nav class="main-nav" aria-label="Main">{links}</nav>
  </div>
</header>
"""


def adslot(slot):
    return f'<div class="ad-slot" data-slot="{slot}"></div>'


def footer():
    cards = "".join(
        f'<a class="sister-card" style="--sc:{c}" href="{u}" target="_blank" rel="noopener">'
        f'<span><strong>{n}</strong><span class="d">{d}</span></span></a>'
        for n, c, u, d in SISTERS)
    return f"""
<footer class="site">
  <div class="wrap">
    <h2>More from the same maker</h2>
    <div class="sisters">{cards}</div>
    <div class="foot-links">
      <a href="/about/">About AniMint</a>
      <a href="/privacy/">Privacy</a>
      <a href="/manga/">Manga</a>
      <a href="/characters/">Characters</a>
      <a href="/archive/">Season Archive</a>
      <a href="/guides/">Guides</a>
      <a href="https://dreamlandhd.pages.dev" target="_blank" rel="noopener">Watch legally on Dreamland</a>
    </div>
    <p class="foot-note">AniMint is a fan-made discovery hub. It does not host, stream or offer downloads of any anime.
    Show data, scores and artwork come from MyAnimeList through the free Jikan API and belong to their respective owners.
    For legal free watching, see Dreamland. AniMint is not affiliated with MyAnimeList or Jikan.</p>
  </div>
</footer>
<script src="/assets/js/ads.js"></script>
<script src="/assets/js/app.js"></script>
</body>
</html>"""


def page(path, current, title, desc, body, ld=None, extra=""):
    html = head(title, desc, path, ld, extra) + header(current) + body + footer()
    out = os.path.join(ROOT, path.strip("/"), "index.html") if path != "/" else os.path.join(ROOT, "index.html")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w", encoding="utf-8") as f:
        f.write(html)
    return path


def search_form(placeholder="Search any anime — try “Frieren”…"):
    return (f'<form class="searchbar" data-search role="search">'
            f'<input type="search" name="q" placeholder="{placeholder}" aria-label="Search anime" autocomplete="off">'
            f'<button class="btn" type="submit">Search</button></form>')


PAGES = []


def home():
    ld = {
        "@context": "https://schema.org",
        "@type": "WebSite",
        "name": NAME,
        "url": BASE + "/",
        "description": "Seasonal anime charts, airing schedules with episode countdowns, top anime rankings, a recommendation finder and a guess-the-anime quiz — live data from MyAnimeList.",
        "potentialAction": {
            "@type": "SearchAction",
            "target": BASE + "/search/?q={search_term_string}",
            "query-input": "required name=search_term_string",
        },
    }
    body = f"""
<main data-page="home">
  <div class="wrap">
    <div class="hero">
      <span class="kicker">For anime fans · Free · No sign-up</span>
      <h1>Every anime season, <span class="hl">one fresh hub.</span></h1>
      <p class="lede">What is airing this season, when the next episode lands, what to watch next —
      AniMint pulls live data from MyAnimeList so you stop scrolling and start watching.</p>
      {search_form()}
      <p class="muted small">Live data via the Jikan API (MyAnimeList). AniMint never hosts episodes — title pages link to official streaming.</p>
    </div>

    <section class="block">
      <div class="cotd" id="cotd"><p class="muted">Loading today's character…</p></div>
    </section>

    <section class="block">
      <div class="section-head"><h2>Airing today</h2><a class="more" href="/schedule/">Full weekly schedule →</a></div>
      <p class="muted">The most-followed shows with an episode today, and a live countdown to the next one (Japan time).</p>
      <div id="airing-today"></div>
    </section>
    {adslot("page-top")}
    <section class="block">
      <div class="section-head"><h2>This season's chart</h2><a class="more" href="/season/">Browse the whole season →</a></div>
      <div id="season-now"></div>
    </section>

    <section class="block">
      <div class="section-head"><h2>Find your next obsession</h2></div>
      <div class="features">
        <div class="fcard"><a href="/finder/"><div class="ic">🎯</div><h3>Recommendation Finder</h3>
          <p>Pick genres and a mood — get the highest-rated matches instantly.</p></a></div>
        <div class="fcard"><a href="/quiz/"><div class="ic">🕵️</div><h3>Guess the Anime Quiz</h3>
          <p>A blurred poster, four options, eight rounds. How deep is your fandom?</p></a></div>
        <div class="fcard"><a href="/guides/watch-order-explained/"><div class="ic">🧭</div><h3>Watch Orders</h3>
          <p>Long franchise? Open any title to see its story line in order — prequels, sequels, side stories.</p></a></div>
        <div class="fcard"><a href="/top/"><div class="ic">🏆</div><h3>Top Anime Charts</h3>
          <p>All-time greats, this season's hits and the most popular titles ever, ranked by fans.</p></a></div>
        <div class="fcard"><a href="/manga/"><div class="ic">📚</div><h3>Top Manga Charts</h3>
          <p>The highest-rated manga ever — full title pages with chapters, authors, characters and reading orders.</p></a></div>
        <div class="fcard"><a href="/gems/"><div class="ic">💎</div><h3>Hidden Gems</h3>
          <p>Scored 8+ by the fans who found them, watched by almost nobody. Your next favourite is hiding here.</p></a></div>
      </div>
    </section>

    <section class="block">
      <div class="section-head"><h2>Top anime of all time</h2><a class="more" href="/top/">Full chart →</a></div>
      <div id="top-strip"></div>
    </section>
    {adslot("page-bottom")}
  </div>
</main>"""
    PAGES.append(page("/", "/", "AniMint — Seasonal Anime Charts, Schedules, Episode Countdowns & Quiz",
                      "AniMint is the free anime fan hub: seasonal charts, airing schedules with episode countdowns, top anime rankings, a recommendation finder and a quiz. Live MyAnimeList data.", body, ld))


def season_page():
    body = f"""
<main data-page="season">
  <div class="wrap">
    <section class="block">
      <h1 id="season-title">Seasonal Anime Chart</h1>
      <p class="muted" style="max-width:46em">Every anime airing in the selected season, straight from MyAnimeList.
      Pick a season and year to time-travel — or plan ahead with next season's announcements.</p>
      <div class="chiptabs" role="group" aria-label="Season">
        <button data-season-btn="winter" aria-pressed="false">❄️ Winter</button>
        <button data-season-btn="spring" aria-pressed="false">🌸 Spring</button>
        <button data-season-btn="summer" aria-pressed="false">☀️ Summer</button>
        <button data-season-btn="fall" aria-pressed="false">🍂 Fall</button>
        <select class="sel" id="season-year" aria-label="Year" style="margin:0"></select>
      </div>
      <div id="season-grid"></div>
    </section>
    {adslot("page-bottom")}
    <section class="block article">
      <h2>How anime seasons work</h2>
      <p>Anime runs in four seasons a year — Winter (January–March), Spring (April–June), Summer (July–September) and
      Fall (October–December) — and most shows air one episode a week for about three months (one “cour”).
      New to seasons? Read our plain-language explainer: <a href="/guides/anime-seasons-explained/">Anime Seasons, Explained</a>.</p>
    </section>
  </div>
</main>"""
    PAGES.append(page("/season/", "/season/", "Seasonal Anime Chart — What's Airing This Season | AniMint",
                      "Browse the full seasonal anime chart: every show airing this season with scores, episode counts and genres — plus past and future seasons. Live data on AniMint.", body))


def top_page():
    body = f"""
<main data-page="top">
  <div class="wrap">
    <section class="block">
      <h1>Top Anime Charts</h1>
      <p class="muted" style="max-width:46em">Ranked by millions of MyAnimeList fans. Switch charts to see the
      all-time greats, what's hot while it airs, the most popular titles ever, or the most anticipated upcoming shows.</p>
      <div class="chiptabs" role="group" aria-label="Chart">
        <button data-top-btn="" aria-pressed="true">All-time top</button>
        <button data-top-btn="airing" aria-pressed="false">Top airing</button>
        <button data-top-btn="bypopularity" aria-pressed="false">Most popular</button>
        <button data-top-btn="upcoming" aria-pressed="false">Most anticipated</button>
      </div>
      <div id="top-grid"></div>
    </section>
    {adslot("page-bottom")}
  </div>
</main>"""
    PAGES.append(page("/top/", "/top/", "Top Anime of All Time — Ranked by Fans | AniMint",
                      "The top anime charts: all-time highest rated, top airing right now, most popular and most anticipated upcoming anime — ranked live from MyAnimeList scores on AniMint.", body))


def schedule_page():
    days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
    tabs = "".join(f'<button data-day-btn="{d}" aria-pressed="false">{d.capitalize()}</button>' for d in days)
    body = f"""
<main data-page="schedule">
  <div class="wrap">
    <section class="block">
      <h1>Weekly Airing Schedule</h1>
      <p class="muted" style="max-width:46em">Anime airs on Japan time — this schedule follows the Japanese broadcast week,
      and every show carries a live countdown to its next episode so you never miss a drop.</p>
      <div class="daytabs" role="group" aria-label="Day of week">{tabs}</div>
      <div id="sched-list"></div>
    </section>
    {adslot("page-bottom")}
    <section class="block article">
      <h2>Reading the countdowns</h2>
      <p>Most anime episodes air weekly in Japan between about 23:00 and 02:00 Japan time. The countdown on each show
      counts to the next Japanese broadcast; official streaming services usually publish the episode with subtitles
      within a few hours after that. Open any show for its official streaming links.</p>
    </section>
  </div>
</main>"""
    PAGES.append(page("/schedule/", "/schedule/", "Anime Airing Schedule — Weekly Calendar & Episode Countdowns | AniMint",
                      "The weekly anime airing schedule by day with live next-episode countdowns for every show, Japan broadcast times, scores and episode counts. Never miss an episode — AniMint.", body))


FINDER_GENRES = [
    (1, "Action"), (2, "Adventure"), (4, "Comedy"), (8, "Drama"), (10, "Fantasy"),
    (14, "Horror"), (7, "Mystery"), (22, "Romance"), (24, "Sci-Fi"), (36, "Slice of Life"),
    (30, "Sports"), (37, "Supernatural"), (41, "Suspense"), (5, "Avant Garde"), (46, "Award Winning"),
]


def finder_page():
    chips = "".join(f'<button class="chip" data-genre-chip="{i}" aria-pressed="false">{n}</button>' for i, n in FINDER_GENRES)
    body = f"""
<main data-page="finder">
  <div class="wrap">
    <section class="block">
      <h1>What Should You Watch?</h1>
      <p class="muted" style="max-width:46em">The recommendation finder. Choose up to three genres, narrow by format
      and length of commitment, and AniMint returns the highest-rated matches from MyAnimeList.</p>
      <div class="pickbox">
        <h3>1 · Pick your genres</h3>
        <div class="chips">{chips}</div>
        <h3>2 · Format &amp; commitment</h3>
        <div>
          <select class="sel" id="f-type" aria-label="Format">
            <option value="">Any format</option><option value="tv">TV series</option>
            <option value="movie">Movie</option><option value="ova">OVA</option><option value="ona">ONA (web)</option>
          </select>
          <select class="sel" id="f-status" aria-label="Status">
            <option value="">Any status</option><option value="complete">Finished (binge it all)</option>
            <option value="airing">Currently airing</option>
          </select>
          <select class="sel" id="f-score" aria-label="Minimum score">
            <option value="">Any score</option><option value="7">Score 7+</option>
            <option value="8">Score 8+</option><option value="8.5">Score 8.5+ (elite)</option>
          </select>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px">
          <button class="btn" id="finder-go">Find my anime</button>
          <button class="btn ghost" id="finder-random">Surprise me — random anime</button>
        </div>
      </div>
      <div id="finder-results"><div class="state">Your picks will appear here. No genres chosen means “the best of everything”.</div></div>
    </section>
    {adslot("page-bottom")}
  </div>
</main>"""
    PAGES.append(page("/finder/", "/finder/", "Anime Recommendation Finder — What Should I Watch? | AniMint",
                      "Tell AniMint your genres and mood and get the highest-rated anime matches instantly — filter by genre, format, finished or airing, and minimum score.", body))


def quiz_page():
    body = f"""
<main data-page="quiz">
  <div class="wrap">
    <section class="block">
      <h1>Guess the Anime Quiz</h1>
      <p class="muted" style="max-width:46em">Eight rounds. Each round hides a famous anime behind a blurred poster —
      guess from the artwork alone, or spend hints to make it clearer. The posters come from the all-time top anime chart,
      so every answer is a show worth watching.</p>
      <div class="quizbox" id="quiz-stage">
        <h3>Ready?</h3>
        <p class="muted">Posters load live from MyAnimeList. No sign-up, no timer — just you and your fandom.</p>
        <button class="btn" id="quiz-start">Start the quiz</button>
      </div>
    </section>
    {adslot("page-bottom")}
  </div>
</main>"""
    PAGES.append(page("/quiz/", "/quiz/", "Guess the Anime Quiz — Blurred Poster Challenge | AniMint",
                      "Play the guess-the-anime quiz on AniMint: identify famous anime from blurred posters, spend hints to reveal more, and score out of eight. Posters from the all-time top chart.", body))


def search_page():
    body = f"""
<main data-page="search">
  <div class="wrap">
    <section class="block">
      <h1 id="search-title">Search anime</h1>
      {search_form()}
      <div id="search-grid"></div>
    </section>
  </div>
</main>"""
    PAGES.append(page("/search/", "", "Search Anime — AniMint",
                      "Search the whole MyAnimeList anime database by title on AniMint: scores, episodes, genres and full title pages with watch orders and official streaming links.", body))


def anime_page():
    body = f"""
<main data-page="anime">
  <div class="wrap">
    <div id="detail"></div>
    {adslot("page-bottom")}
    <section class="block">
      <p class="muted small">Looking for where to watch? Title pages list official streaming links from MyAnimeList.
      For free legal classics and public-domain anime, visit <a href="https://dreamlandhd.pages.dev" target="_blank" rel="noopener">Dreamland</a>.</p>
    </section>
  </div>
</main>"""
    PAGES.append(page("/anime/", "", "Anime Details — AniMint",
                      "Full anime details on AniMint: synopsis, score, episodes, studio, main characters, franchise watch order and official streaming links, live from MyAnimeList.", body))


def crumb_ld(name, path):
    return {
        "@context": "https://schema.org", "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "AniMint", "item": BASE + "/"},
            {"@type": "ListItem", "position": 2, "name": name, "item": BASE + path},
        ],
    }


def manga_page():
    body = f"""
<main data-page="manga">
  <div class="wrap">
    <section class="block">
      <h1>Top Manga Charts</h1>
      <p class="muted" style="max-width:46em">The manga fans rate highest — the source material behind half the anime
      on this site, ranked live from MyAnimeList. Open any title for its full page: synopsis, chapters, volumes,
      authors, characters and the reading order for its series.</p>
      <div class="chiptabs" role="group" aria-label="Chart">
        <button data-manga-btn="" aria-pressed="true">All-time top</button>
        <button data-manga-btn="bypopularity" aria-pressed="false">Most popular</button>
        <button data-manga-btn="favorite" aria-pressed="false">Most favourited</button>
      </div>
      <div id="manga-grid"></div>
    </section>
    {adslot("page-bottom")}
    <section class="block article">
      <h2>Why read the manga?</h2>
      <p>Most anime adapts a manga — and most adaptations cover only part of the story. The manga is usually years
      ahead, drawn by the original creator, and finished long before the anime catches up (if it ever does).
      New to manga entirely? Our guide <a href="/guides/anime-movies-vs-series/">Movies vs Series</a> covers the
      commitment maths for screen stories, and the same logic applies on paper: one volume is an evening,
      a finished series is a shelf you will keep.</p>
    </section>
  </div>
</main>"""
    PAGES.append(page("/manga/", "/manga/", "Top Manga of All Time — Ranked by Fans | AniMint",
                      "The top manga charts: all-time highest rated, most popular and most favourited manga with chapters, volumes and authors. Live MyAnimeList data on AniMint.", body, crumb_ld("Top Manga", "/manga/")))


def manga_title_page():
    body = f"""
<main data-page="manga-title">
  <div class="wrap">
    <div id="manga-detail"></div>
    {adslot("page-bottom")}
    <section class="block">
      <p class="muted small">AniMint never hosts manga chapters or scans — title pages show facts, characters,
      reading order and recommendations. Read manga through official publishers and apps, or your local library.</p>
    </section>
  </div>
</main>"""
    PAGES.append(page("/manga/title/", "/manga/", "Manga Details — AniMint",
                      "Full manga details on AniMint: synopsis, score, chapters, volumes, authors, characters, reading order and fan recommendations, live from MyAnimeList.", body))


def characters_page():
    body = f"""
<main data-page="characters">
  <div class="wrap">
    <section class="block">
      <h1>Top Anime Characters</h1>
      <p class="muted" style="max-width:46em">The characters fans love most, ranked by how many MyAnimeList members
      call them a favourite. Open any character for their full page — biography, voice actors in every language,
      and every anime and manga they appear in.</p>
      <div id="characters-grid"></div>
    </section>
    {adslot("page-bottom")}
  </div>
</main>"""
    PAGES.append(page("/characters/", "/characters/", "Top Anime Characters — Most Loved by Fans | AniMint",
                      "The most favourited anime characters of all time, ranked by MyAnimeList fans — with full character pages: voice actors, appearances and stories. On AniMint.", body, crumb_ld("Top Characters", "/characters/")))


def character_page():
    body = f"""
<main data-page="character">
  <div class="wrap">
    <div id="character-detail"></div>
    {adslot("page-bottom")}
    <section class="block">
      <p class="muted small">Character data, artwork and voice credits come from MyAnimeList via the Jikan API.
      AniMint hosts no episodes — open any appearance to reach that title's page with official streaming links.</p>
    </section>
  </div>
</main>"""
    PAGES.append(page("/character/", "/characters/", "Character Details — AniMint",
                      "Full anime character pages on AniMint: biography, Japanese and English voice actors, every anime and manga appearance, and fan favourite counts from MyAnimeList.", body))


def archive_page():
    body = f"""
<main data-page="archive">
  <div class="wrap">
    <section class="block">
      <h1 id="archive-title">Seasonal Archive</h1>
      <p class="muted" style="max-width:46em">Anime history, one season at a time. Pick any season back to 1980 and
      see what aired, what scored, and what fans still rewatch today — or use the quick jumps to land on the season
      from five, ten or twenty years ago.</p>
      <div class="chiptabs" role="group" aria-label="Quick jump">
        <button data-archive-jump="0">This season</button>
        <button data-archive-jump="5">5 years ago</button>
        <button data-archive-jump="10">10 years ago</button>
        <button data-archive-jump="20">20 years ago</button>
      </div>
      <div class="chiptabs" role="group" aria-label="Season">
        <button data-season-btn="winter" aria-pressed="false">❄️ Winter</button>
        <button data-season-btn="spring" aria-pressed="false">🌸 Spring</button>
        <button data-season-btn="summer" aria-pressed="false">☀️ Summer</button>
        <button data-season-btn="fall" aria-pressed="false">🍂 Fall</button>
        <select class="sel" id="archive-year" aria-label="Year" style="margin:0"></select>
      </div>
      <div id="archive-grid"></div>
    </section>
    {adslot("page-bottom")}
    <section class="block article">
      <h2>Digging through the archive</h2>
      <p>Old seasons are where the classics hide: the further back you go, the more the chart is pure reputation —
      shows that survived decades of rewatches. Scores on older titles come from fans who sought them out, so compare
      within a season rather than across eras. For how the season system itself works, read
      <a href="/guides/anime-seasons-explained/">Anime Seasons, Explained</a>.</p>
    </section>
  </div>
</main>"""
    PAGES.append(page("/archive/", "/season/", "Seasonal Anime Archive — Every Season Since 1980 | AniMint",
                      "Browse the seasonal anime archive on AniMint: jump to any season back to 1980 and see what aired, what scored, and what fans still rewatch today.", body, crumb_ld("Seasonal Archive", "/archive/")))


def gems_page():
    opts = "".join(f'<option value="{i}">{n}</option>' for i, n in FINDER_GENRES)
    body = f"""
<main data-page="gems">
  <div class="wrap">
    <section class="block">
      <h1>Hidden Gem Anime</h1>
      <p class="muted" style="max-width:46em">Great anime is not always famous anime. AniMint digs for titles the
      fans who found them scored <strong>8 or higher</strong> — but that only a small crowd has ever watched.
      Every gem below is live-dug from MyAnimeList: high score, small audience, sorted by score.</p>
      <div class="pickbox">
        <h3>Narrow the dig</h3>
        <div>
          <select class="sel" id="g-genre" aria-label="Genre">
            <option value="">Any genre</option>{opts}
          </select>
          <button class="btn" id="gems-go">Dig for hidden gems</button>
        </div>
        <p class="muted small" style="margin:0">A “gem” here means: fan score 8+, at least a few hundred ratings behind it,
        and a fraction of the audience of a chart-topper. Obscure, not unproven.</p>
      </div>
      <div id="gems-results"></div>
    </section>
    {adslot("page-bottom")}
    <section class="block article">
      <h2>Why gems stay hidden</h2>
      <p>Some shows aired before streaming existed, some never got marketed outside Japan, and some were simply
      unlucky enough to share a season with a giant. Their scores survived because the small audience that found
      them loved them. If a gem hooks you, its title page lines up the watch order and the official streaming
      links — and the <a href="/finder/">Recommendation Finder</a> can bend the same trick by genre.</p>
    </section>
  </div>
</main>"""
    PAGES.append(page("/gems/", "/finder/", "Hidden Gem Anime — Great Shows Nobody Watched | AniMint",
                      "Hidden gem anime on AniMint: series and movies scored 8+ by fans but watched by few — dug up live from MyAnimeList. Find the classic you missed.", body, crumb_ld("Hidden Gem Anime", "/gems/")))


GENRES = [
    (1, "action", "Action", "Fights with consequences, heroes with everything on the line.",
     "Action is anime's loudest genre — hand-to-hand duels, military campaigns, superpowered showdowns. The best action anime pairs spectacle with stakes: a fight matters because of what the characters stand to lose. This chart ranks action anime by fan score, live from MyAnimeList."),
    (2, "adventure", "Adventure", "Journeys, quests and worlds bigger than the map.",
     "Adventure anime is about the road: a crew, a goal on the horizon, and a world that keeps getting stranger. Long-running adventure series are the backbone of anime fandom. This chart ranks adventure anime by fan score, live from MyAnimeList."),
    (4, "comedy", "Comedy", "School chaos, deadpan aliens and jokes per minute.",
     "Comedy anime ranges from gentle schoolyard slice-of-life humour to full absurdism. It is the genre fans reach for after a heavy day — and the hardest to dub well, which is why subbed comedy has such a devoted following. Ranked by fan score, live."),
    (8, "drama", "Drama", "Stories that stay with you long after the credits.",
     "Drama anime deals in grief, ambition, family and second chances. These are the shows that make 'anime made me cry' lists year after year. This chart ranks drama anime by fan score, live from MyAnimeList."),
    (10, "fantasy", "Fantasy", "Magic systems, ancient worlds and slow-burn quests.",
     "Fantasy anime builds whole worlds — magic with rules, histories with weight. From cozy travelling mages to dark dungeon crawls, it is the genre of the moment. Ranked by fan score, live from MyAnimeList."),
    (22, "romance", "Romance", "Slow burns, first loves and earned confessions.",
     "Romance anime does the slow burn better than any medium: seasons of glances before a single confession. Whether schoolyard or adult workplace, these are the highest-rated love stories in anime, ranked live by fan score."),
    (24, "sci-fi", "Sci-Fi", "Time travel, mecha and questions about what makes us human.",
     "Sci-fi anime asks the big questions — time loops, artificial minds, humanity among the stars — and dresses them in mecha and neon. This chart ranks sci-fi anime by fan score, live from MyAnimeList."),
    (36, "slice-of-life", "Slice of Life", "Quiet days, warm friendships, zero world-ending stakes.",
     "Slice of life is anime at its gentlest: club activities, part-time jobs, small towns and smaller worries. Fans call it 'healing anime' for a reason. Ranked by fan score, live from MyAnimeList."),
]


def genre_pages():
    for gid, slug, name, tagline, blurb in GENRES:
        ld = {
            "@context": "https://schema.org", "@type": "BreadcrumbList",
            "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": "AniMint", "item": BASE + "/"},
                {"@type": "ListItem", "position": 2, "name": f"Best {name} Anime", "item": f"{BASE}/genre/{slug}/"},
            ],
        }
        body = f"""
<main data-page="genre" data-genre-id="{gid}">
  <div class="wrap">
    <section class="block">
      <h1>Best {name} Anime</h1>
      <p class="muted" style="max-width:46em">{esc(tagline)}</p>
      <div id="genre-grid"></div>
    </section>
    {adslot("page-bottom")}
    <section class="block article">
      <h2>About {name} anime</h2>
      <p>{esc(blurb)}</p>
      <p>Want the chart to bend to your taste instead? Combine {name} with up to two more genres in the
      <a href="/finder/">Recommendation Finder</a>, or check what {name} fans are watching this week on the
      <a href="/season/">seasonal chart</a>.</p>
    </section>
  </div>
</main>"""
        PAGES.append(page(f"/genre/{slug}/", "", f"Best {name} Anime — Top Rated {name} Series & Movies | AniMint",
                          f"The best {name.lower()} anime ranked by fan score: top-rated series and movies with episode counts and full title pages. Live MyAnimeList data on AniMint.", body, ld))


def faq_ld(pairs):
    return {
        "@context": "https://schema.org", "@type": "FAQPage",
        "mainEntity": [{"@type": "Question", "name": q,
                        "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in pairs],
    }


def faq_html(pairs):
    return "".join(f'<details class="faq"><summary>{esc(q)}</summary><p>{esc(a)}</p></details>' for q, a in pairs)


def guides_index():
    body = f"""
<main>
  <div class="wrap">
    <section class="block">
      <h1>Anime Guides</h1>
      <p class="muted" style="max-width:46em">Plain-language guides for the questions every fan asks —
      how seasons work, how to watch long franchises in order, and where to start if you are brand new.</p>
      <div class="guide-grid">
        <div class="fcard"><a href="/guides/anime-seasons-explained/"><h3>Anime Seasons, Explained</h3>
          <p>Winter, Spring, Summer, Fall — what a “cour” is, why most shows run 12 episodes, and how to follow a season without drowning.</p></a></div>
        <div class="fcard"><a href="/guides/watch-order-explained/"><h3>Watch Orders, Explained</h3>
          <p>Release order vs story order, what counts as filler, and how AniMint builds a franchise's watch order automatically.</p></a></div>
        <div class="fcard"><a href="/guides/new-to-anime/"><h3>New to Anime? Start Here</h3>
          <p>A starter list matched to taste — thrillers, adventures, tearjerkers and comedies that hook people in three episodes or less.</p></a></div>
        <div class="fcard"><a href="/guides/anime-movies-vs-series/"><h3>Anime Movies vs Series — Where to Start</h3>
          <p>One perfect evening or a twelve-episode commitment? The honest maths of both, the canon trap, and a starter path that works.</p></a></div>
        <div class="fcard"><a href="/guides/understanding-ratings-scores/"><h3>Understanding Ratings &amp; Scores</h3>
          <p>What a MyAnimeList score really means, why 7 is average, how rank differs from popularity, and what PG-13 and R-17+ actually allow.</p></a></div>
      </div>
    </section>
    <section class="block">
      <h2>Browse by genre</h2>
      <div class="guide-grid">
        {''.join(f'<div class="fcard"><a href="/genre/{s}/"><h3>Best {n} Anime</h3><p>{esc(t)}</p></a></div>' for _, s, n, t, _ in GENRES)}
      </div>
    </section>
  </div>
</main>"""
    PAGES.append(page("/guides/", "/guides/", "Anime Guides — Seasons, Watch Orders & Where to Start | AniMint",
                      "AniMint's plain-language anime guides: how anime seasons work, how to watch long franchises in the right order, and the best starter anime for new fans.", body))


def guide_seasons():
    faqs = [
        ("What are the four anime seasons?",
         "Winter (January to March), Spring (April to June), Summer (July to September) and Fall (October to December). New shows start in the first weeks of each season, following the Japanese TV calendar."),
        ("What is a cour?",
         "A cour is one broadcast block of roughly three months — usually 11 to 13 weekly episodes. A 'two-cour' show runs about six months, sometimes split into two parts with a break between them."),
        ("Why do so many anime have exactly 12 or 13 episodes?",
         "Because one cour holds about 13 weekly slots. Studios plan most series to fill exactly one cour, and longer stories are announced as multiple cours or separate seasons."),
        ("When is the next season announced?",
         "Studios usually announce the next season's line-up in the final weeks of the current one. AniMint's seasonal chart includes an 'upcoming' view through the Top page, and the chart for a future season fills in as announcements land."),
    ]
    body = f"""
<main>
  <div class="wrap article">
    <section class="block">
      <h1>Anime Seasons, Explained</h1>
      <p>Open any anime site in January, April, July or October and you will see the same ritual: a flood of new shows,
      all starting within a few weeks of each other. That is the anime season system — the heartbeat of the whole medium —
      and once you understand it, following anime gets much easier.</p>
      <h2>The four seasons</h2>
      <p>Japanese television runs in four blocks a year, and anime follows them: <strong>Winter</strong> (January–March),
      <strong>Spring</strong> (April–June), <strong>Summer</strong> (July–September) and <strong>Fall</strong> (October–December).
      Fall and Spring are traditionally the biggest seasons, when the highest-profile adaptations launch; Winter and Summer
      are a little quieter and often where sleeper hits hide. You can browse any of them — past or upcoming — on the
      <a href="/season/">seasonal chart</a>.</p>
      <h2>What a “cour” means</h2>
      <p>One season of broadcast is called a <em>cour</em> (from the French “cours”). A cour holds about 13 weekly slots,
      which is why so many anime are 12 or 13 episodes long. A story that needs more room becomes a two-cour show
      (around 24–26 episodes), either back-to-back or split into “Part 1” and “Part 2” with a season's break between them.
      When a show you love ends at episode 12 with the story unfinished, it usually means the next cour simply has not aired yet.</p>
      <h2>Simulcasts and your schedule</h2>
      <p>Most new episodes air in Japan late at night — often between 23:00 and 02:00 — and official streaming services
      publish subtitled versions within hours. AniMint's <a href="/schedule/">weekly schedule</a> follows the Japanese
      broadcast week and counts down to each show's next episode, so you always know when a drop is coming.</p>
      <h2>How to follow a season without drowning</h2>
      <ul>
        <li><strong>Pick three, not thirty.</strong> Even dedicated fans only keep up with a handful of weekly shows. Start with the top of the seasonal chart by score.</li>
        <li><strong>Give every show the three-episode test.</strong> Anime convention says a series shows its true face by episode three.</li>
        <li><strong>Let finished shows wait.</strong> Anything from a past season can be binged later — the chart keeps them all, and finished series never spoil themselves.</li>
        <li><strong>Use the countdowns.</strong> Weekly watching is a rhythm; the schedule page turns it into a calendar.</li>
      </ul>
      <h2>Common questions</h2>
      {faq_html(faqs)}
    </section>
  </div>
</main>"""
    PAGES.append(page("/guides/anime-seasons-explained/", "/guides/", "Anime Seasons, Explained — Winter, Spring, Summer, Fall & Cours | AniMint",
                      "How anime seasons work: the four Japanese broadcast seasons, what a cour is, why shows have 12 episodes, simulcast timing, and how to follow a season without drowning.", body, faq_ld(faqs)))


def guide_watch_order():
    faqs = [
        ("What is the difference between release order and story order?",
         "Release order is the order the shows and movies actually came out. Story (chronological) order rearranges them by when events happen inside the fiction. For almost every franchise, release order is the safer first watch: it is the order the creators revealed information in."),
        ("What is filler, and can I skip it?",
         "Filler is anime-original material made while the manga was still being written — episodes that do not adapt the source. Long-running shows can be 20–40% filler. Skipping pure filler arcs is safe for the main story, though some fans love the breathing room it gives the cast."),
        ("How does AniMint build a watch order?",
         "Every AniMint title page reads the franchise's relation data from MyAnimeList — prequels, sequels, side stories and spin-offs — and lines the main story up in order, with you-are-here marked, so you always know what comes before and after the title you are looking at."),
        ("Do movies count in the watch order?",
         "Sometimes. Some films are side stories you can watch any time; others (especially recent ones) are canon sequels that continue the TV story. AniMint's chains show movies in the main line when MyAnimeList lists them as prequel or sequel, and as side stories otherwise."),
    ]
    body = f"""
<main>
  <div class="wrap article">
    <section class="block">
      <h1>Watch Orders, Explained</h1>
      <p>Some franchises are a straight line: season one, season two, done. Others sprawl across decades, prequels,
      alternate timelines and movies that may or may not count. “Just watch it in order” stops being useful advice —
      so here is how watch orders actually work, and how to read them.</p>
      <h2>The two orders that matter</h2>
      <p><strong>Release order</strong> is simply the order things came out. It is almost always the right choice for a
      first watch, because creators reveal twists, characters and world rules in that sequence — a prequel made later
      assumes you already know the original.</p>
      <p><strong>Story order</strong> (chronological) rearranges entries by when their events happen. It is a fun
      <em>rewatch</em> order for fans who already know the story, and occasionally the order a franchise's own creators
      recommend — but going in cold, it can spoil reveals that were designed to land later.</p>
      <h2>Filler: the skippable middle</h2>
      <p>When a weekly anime catches up to its manga, studios invent anime-only episodes — filler — to buy time.
      In long-running series, filler can swallow whole seasons. Filler arcs are written to leave the main story
      untouched, so skipping them is safe; AniMint title pages show episode counts and status so you can see how big
      a commitment each entry really is before you start.</p>
      <h2>How AniMint's watch-order chains work</h2>
      <p>Open any title on AniMint and, when the franchise has related entries, you will find a <strong>Watch order</strong>
      section built from MyAnimeList's relation data: prequels above, the title you are viewing marked in the middle,
      sequels below, and side stories, spin-offs and alternate versions listed after the main line. Follow the chain
      from the top and you are watching the franchise the way it was released — no spreadsheets, no forum archaeology.</p>
      <h2>A practical rule of thumb</h2>
      <ul>
        <li>First time with a franchise? <strong>Release order.</strong></li>
        <li>A prequel was made years later? It still goes after the original for a first watch.</li>
        <li>Movies labelled side stories are optional; movies in the main chain are not.</li>
        <li>Rewatching an old favourite? Try story order and see the puzzle assemble differently.</li>
      </ul>
      <h2>Common questions</h2>
      {faq_html(faqs)}
    </section>
  </div>
</main>"""
    PAGES.append(page("/guides/watch-order-explained/", "/guides/", "Watch Orders, Explained — Release Order, Story Order & Filler | AniMint",
                      "How anime watch orders work: release order vs story order, what filler is, and how AniMint builds franchise watch-order chains from MyAnimeList data.", body, faq_ld(faqs)))


def guide_new():
    faqs = [
        ("Should I watch subtitled or dubbed anime?",
         "Both are fine. Modern dubs are well produced, and subtitles keep the original performances. Pick whichever keeps you watching — you can always switch later. Many fans start dubbed and drift to subs as they go deeper."),
        ("How many episodes should I give a show?",
         "The fan rule of thumb is three episodes. Most series establish their premise, tone and main cast by then. If a show has not hooked you by episode three, move on — there are thousands of anime and life is short."),
        ("Is anime only for kids?",
         "No. Anime is a medium, not a genre: it includes crime thrillers, workplace dramas, war stories, romance for adults and horror alongside the family and teen titles. AniMint's genre charts are a good map of the range."),
    ]
    body = f"""
<main>
  <div class="wrap article">
    <section class="block">
      <h1>New to Anime? Start Here</h1>
      <p>Thousands of series, decades of history, and every fan you ask gives you a different list. The trick is not
      finding “the best anime” — it is finding the anime that matches the stories you already love. Pick your taste
      below; every pick is famous for hooking newcomers fast.</p>
      <h2>If you love thrillers and mind games</h2>
      <p><strong>Death Note</strong> — a student finds a notebook that kills anyone whose name is written in it, and a
      detective duel begins. Short, tense, and almost impossible to stop mid-season. Fans of crime and cat-and-mouse
      stories usually finish it in a week.</p>
      <h2>If you love big adventures</h2>
      <p><strong>Fullmetal Alchemist: Brotherhood</strong> — two brothers pay a terrible price for forbidden alchemy and
      cross a country to undo it. It is the perennial number one on fan charts for a reason: a complete story, perfectly
      paced, with an ending that lands. Start here if you want “the definitive anime” first.</p>
      <h2>If you love dark, cinematic action</h2>
      <p><strong>Attack on Titan</strong> — humanity cowers behind walls from giant predators, until the walls fail.
      Relentless pacing and twists that recontextualise everything before them. Best gone into blind.</p>
      <h2>If you want to feel something</h2>
      <p><strong>Frieren: Beyond Journey's End</strong> — an elf mage outlives her hero party and slowly learns what their
      brief years together meant. Quiet, beautiful, and the defining anime of the current decade for many fans.
      For a film-length cry, <strong>Your Name</strong> is the most beloved anime movie ever made.</p>
      <h2>If you want something warm and funny</h2>
      <p><strong>Spy x Family</strong> — a spy, an assassin and a telepath child form a fake family where nobody knows
      anyone else's secret. Light, charming, and the easiest first anime to hand to a sceptical friend.</p>
      <h2>Then let the site take over</h2>
      <p>Finished a starter and hungry for more? Open its title page here and read the “Fans also recommend” row, or run
      the <a href="/finder/">Recommendation Finder</a> with the genres you liked. And when a series becomes a franchise,
      its AniMint page lines up the <a href="/guides/watch-order-explained/">watch order</a> for you.</p>
      <h2>Common questions</h2>
      {faq_html(faqs)}
    </section>
  </div>
</main>"""
    PAGES.append(page("/guides/new-to-anime/", "/guides/", "New to Anime? The Best Starter Anime for Every Taste | AniMint",
                      "The best anime for beginners, matched to your taste: thrillers, adventures, dark action, emotional stories and warm comedies that hook new fans in three episodes or less.", body, faq_ld(faqs)))


def guide_movies_vs_series():
    faqs = [
        ("Are anime movies usually canon?",
         "It depends on the kind. Standalone films like Your Name are complete original stories — canon is the whole film. Franchise films split two ways: side stories you can watch any time, and canon sequels that continue the TV plot directly. AniMint title pages place canon films inside the watch-order chain and side stories after the main line, so you can see which kind you are holding."),
        ("How long is a typical anime movie?",
         "Most anime films run 90 to 120 minutes. Compare a single TV cour: 12 episodes at about 24 minutes is nearly five hours. One movie night is roughly five episodes of commitment — with a complete ending included."),
        ("Do I need to watch the series before its movie?",
         "For a standalone film, no — that is their whole appeal. For a franchise sequel film, yes: it assumes the series. Check the film's AniMint page: if earlier entries sit above it in the watch-order chain, those come first."),
        ("What is a recap movie?",
         "A compilation film that compresses a TV season into feature length, sometimes with a few minutes of new scenes. Recaps are fine as a refresher before a new season, but they are rarely the best first watch — the series has the room to breathe that the story was paced for."),
        ("Which is better for a total beginner: a movie or a series?",
         "Start with one standalone movie this week — zero commitment, a complete story, and a fair test of whether anime is for you. If it lands, follow with a finished 12-episode series in a genre you liked. That two-step path converts more sceptics than opening with a 500-episode epic ever will."),
    ]
    body = f"""
<main>
  <div class="wrap article">
    <section class="block">
      <h1>Anime Movies vs Series — Where to Start</h1>
      <p>Every newcomer hits the same fork: a famous two-hour film, or a series everyone says will “change their life”
      that runs twelve, fifty or nine hundred episodes. Both are right answers — for different evenings. Here is the
      honest maths of each, and the starter path that actually works.</p>
      <h2>The commitment, in numbers</h2>
      <p>A typical anime movie is 90–120 minutes: one evening, one complete story, credits roll and it is done.
      A single-cour series is 12 episodes — about five hours. A two-cour series is ten. A long-running giant is a
      hobby, not a watch. Neither is “better”; they are different shapes of free time. Movies are a meal; series are
      a garden you tend a little every week.</p>
      <h2>When a movie wins</h2>
      <ul>
        <li><strong>You want a complete story tonight.</strong> Standalone films — <em>Your Name</em>, <em>A Silent Voice</em>,
        <em>Wolf Children</em> — were built to land in one sitting, and they do.</li>
        <li><strong>You are testing the water.</strong> Two hours is a fair trial of a whole medium.</li>
        <li><strong>The animation budget shows.</strong> Films concentrate a series' worth of money into a tenth of the
        runtime; the best-looking anime ever made is mostly films.</li>
        <li><strong>You are watching with a sceptic.</strong> Nobody agrees to 200 episodes. Everybody agrees to one film.</li>
      </ul>
      <h2>When a series wins</h2>
      <ul>
        <li><strong>Character arcs need runway.</strong> The slow transformation of a hero across 26 episodes is a pleasure
        no film can compress.</li>
        <li><strong>The weekly ritual is the point.</strong> Following a season as it airs — countdowns, episode drops,
        Monday-morning theories — is a social sport. AniMint's <a href="/schedule/">schedule page</a> exists for exactly this.</li>
        <li><strong>Worlds get deeper.</strong> Long series build places you effectively live in for months.</li>
      </ul>
      <h2>The one trap: franchise movies</h2>
      <p>Not every anime movie is standalone. Big series increasingly continue their story in cinemas: the film is
      season three in everything but name, and walking in cold means two hours of beautiful confusion. The rule is
      simple — check the title's <a href="/guides/watch-order-explained/">watch order</a> first. If the chain shows
      earlier entries above the movie, it is a sequel; if the movie stands alone or sits in the side-story list,
      it is safe for tonight.</p>
      <h2>A starter path that works</h2>
      <ol>
        <li><strong>Week one:</strong> one standalone film in a genre you already love in live action.</li>
        <li><strong>Week two:</strong> one finished 12-episode series — finished matters; no waiting, no cliffhanger debt.
        The <a href="/finder/">Recommendation Finder</a> set to “Finished” and a score of 8+ is built for this step.</li>
        <li><strong>Then:</strong> follow your taste, not the charts. Chase the studio, the director or the genre that
        hooked you — the <a href="/gems/">hidden gems</a> page is where the interesting detours live.</li>
      </ol>
      <h2>Common questions</h2>
      {faq_html(faqs)}
    </section>
  </div>
</main>"""
    PAGES.append(page("/guides/anime-movies-vs-series/", "/guides/", "Anime Movies vs Series — Where Should You Start? | AniMint",
                      "Anime movies or series first? AniMint compares commitment, story payoff and canon — plus the standalone films and short series that make the perfect first watch.", body, faq_ld(faqs)))


def guide_ratings_scores():
    faqs = [
        ("What is a good MyAnimeList score?",
         "Roughly: 8.5 and up is elite, 8.0–8.4 is strong, 7.5–7.9 is solid, 7.0–7.4 is decent with caveats, and below 7 is niche or flawed. Because the people scoring a show are mostly fans who chose to watch it, scores skew generous — on MyAnimeList a 7 is closer to 'average' than to 'bad'."),
        ("Why do sequels score higher than first seasons?",
         "Audience filtering. Viewers who disliked season one rarely watch — or score — season two, so later seasons are rated almost entirely by surviving fans. A sequel's higher score does not necessarily mean it is better; compare first seasons against first seasons for a fair fight."),
        ("What is the difference between rank and popularity?",
         "Rank is ordered by score: how highly raters scored it. Popularity is ordered by members: how many people list the show at all. A title can sit near the top of popularity and far down the score rank — watched by everyone, argued about by everyone. The two numbers answer different questions."),
        ("What do content ratings like PG-13 and R-17+ mean?",
         "They describe content, not quality. G is all ages, PG suggests parental guidance, PG-13 targets teens, R-17+ means violence or profanity suited to older teens and adults, and Rx is explicit adult material. AniMint shows each title's rating on its page so you can judge for yourself and your household."),
        ("Can I trust the score of a brand-new show?",
         "Carefully. Early scores rest on few voters — check the 'scored by' count where you can — and they swing as episodes land and hype settles. For airing shows, treat the score as a weather report, not a verdict; AniMint's seasonal chart re-ranks live as the numbers move."),
    ]
    body = f"""
<main>
  <div class="wrap article">
    <section class="block">
      <h1>Understanding Ratings &amp; Scores</h1>
      <p>Every anime page on the internet waves a number at you — 8.71, rank #42, popularity #6 — and treats it as
      self-explanatory. It is not. Scores are genuinely useful once you know how they are built, where they bend,
      and which of the four different numbers on a page is actually answering your question.</p>
      <h2>How the MyAnimeList score is built</h2>
      <p>The score is a weighted average of the 1–10 ratings given by members who watched the show, weighted so that
      votes from active, established accounts count more than drive-by votes. Two consequences follow. First, the
      score measures the opinion of people who chose this show — a self-selected fan audience, not the general public.
      Second, sample size matters: a score built on 2,000 ratings is a rumour; one built on 200,000 is a census.</p>
      <h2>Why everything scores between 6.5 and 8.5</h2>
      <p>Because fans rate what they finished, and people rarely finish shows they hate, the practical scale is
      compressed. Read the number like this: <strong>8.5+</strong> elite · <strong>8.0–8.4</strong> strong ·
      <strong>7.5–7.9</strong> solid · <strong>7.0–7.4</strong> decent, with caveats · <strong>below 7</strong> —
      loved by a niche or genuinely flawed. A 7.2 is not a failing grade; it is the middle of the pack wearing a
      scary costume. This is also why AniMint's <a href="/finder/">finder</a> treats 8+ as its “elite” filter.</p>
      <h2>Four numbers, four questions</h2>
      <ul>
        <li><strong>Score</strong> — “How good did its watchers think it was?”</li>
        <li><strong>Rank</strong> — “Where does that score sit against every other show?” (rank #50 with an 8.6 can outscore rank #1 from a decade ago — scores inflate over time).</li>
        <li><strong>Popularity</strong> — “How many people have it on their list at all?” Cultural footprint, not quality.</li>
        <li><strong>Members / favourites</strong> — “How big, and how devoted, is the fandom?” Favourites are the stronger devotion signal: listing is free, favouriting is rationed.</li>
      </ul>
      <p>Read score and popularity together and a title's story emerges: high score + low popularity is the definition
      of a <a href="/gems/">hidden gem</a>; high popularity + middling score is a phenomenon everyone watched and
      argued about; high everything is a classic.</p>
      <h2>The three biases to correct for</h2>
      <ul>
        <li><strong>Sequel bias</strong> — later seasons are scored by surviving fans only, so they drift upward (see the FAQ below).</li>
        <li><strong>Genre bias</strong> — some genres (long adventures, mecha) have devoted scorer bases; gentle slice-of-life is chronically under-scored relative to how loved it is.</li>
        <li><strong>Recency swing</strong> — a new hit's score peaks on premiere hype and settles over the season; classics have survived a decade of re-scoring. Comparing a three-week-old 8.9 with a fifteen-year-old 8.9 is not comparing like with like.</li>
      </ul>
      <h2>Content ratings are a different thing entirely</h2>
      <p>The letter rating on a title page — G, PG, PG-13, R-17+, Rx — describes content suitability, never quality.
      R-17+ covers a huge range from gritty war stories to crude comedies; PG covers both toddlers' fare and gentle
      masterpieces. AniMint prints the rating in every title's facts so the choice stays yours.</p>
      <h2>Common questions</h2>
      {faq_html(faqs)}
    </section>
  </div>
</main>"""
    PAGES.append(page("/guides/understanding-ratings-scores/", "/guides/", "Understanding Anime Ratings & Scores — AniMint",
                      "What a MyAnimeList score really means, why 7 is average, how rank differs from popularity, and what content ratings like PG-13 and R-17+ actually allow. AniMint guide.", body, faq_ld(faqs)))


def about_page():
    body = f"""
<main>
  <div class="wrap article">
    <section class="block">
      <h1>About AniMint</h1>
      <p>AniMint is a free fan hub built for one job: helping anime fans decide what to watch and keep track of the
      season — without accounts, clutter or piracy. It brings together the things fans actually look up every week:
      the seasonal chart, the weekly airing schedule with episode countdowns, all-time top charts, franchise watch
      orders, a recommendation finder and a just-for-fun quiz. It also charts the top manga, profiles the most-loved
      characters with their voice actors and appearances, keeps a seasonal archive back to 1980, and digs up
      hidden-gem anime that scored highly with almost nobody watching.</p>
      <h2>Where the data comes from</h2>
      <p>All show data — titles, scores, episode counts, schedules, artwork and relations — is loaded live in your
      browser from MyAnimeList through the free <a href="https://jikan.moe" target="_blank" rel="noopener">Jikan API</a>.
      AniMint stores no anime database of its own, which is why the charts are always current. Because Jikan is a free
      community service, a section may occasionally ask you to retry — that is the honest trade for data that is never stale.</p>
      <h2>The legal line</h2>
      <p>AniMint does not host, stream, or link to pirated episodes or downloads — full stop. Title pages show the
      official streaming services listed by MyAnimeList, and for completely free legal watching we point you to
      <a href="https://dreamlandhd.pages.dev" target="_blank" rel="noopener">Dreamland</a>, a sister site of public-domain
      and Creative Commons titles.</p>
      <h2>Part of a small fleet</h2>
      <p>AniMint is made by the same person behind ScholarPath, Playpocket, Dreamland and the WebMint tool hub —
      free websites, no sign-ups, supported by light advertising.</p>
    </section>
  </div>
</main>"""
    PAGES.append(page("/about/", "", "About AniMint — The Free Anime Fan Hub",
                      "About AniMint: a free fan-made anime hub for seasonal charts, airing schedules, countdowns, watch orders and recommendations, with live MyAnimeList data.", body))


def privacy_page():
    body = f"""
<main>
  <div class="wrap article">
    <section class="block">
      <h1>Privacy Policy</h1>
      <p><strong>The short version:</strong> AniMint has no accounts and collects no personal data. We cannot see what
      you search for or watch.</p>
      <h2>What happens in your browser</h2>
      <p>Anime data is fetched directly from the Jikan API (api.jikan.moe) by your browser. To keep the site fast and
      stay within that free API's limits, results are cached briefly in your browser's session storage and cleared when
      you close the tab. Nothing about your browsing on AniMint is sent to us — there is no AniMint server receiving it.</p>
      <h2>Advertising</h2>
      <p>AniMint is supported by advertising served by Adsterra. Ad networks may use cookies to measure and personalise
      ads, governed by their own privacy policies. Ad slots on AniMint are clearly labelled “Advertisement”.</p>
      <h2>External links</h2>
      <p>Title pages link to MyAnimeList and to official streaming services; those sites have their own privacy policies.</p>
      <h2>Changes</h2>
      <p>If this policy changes, the new version will be published on this page. Last updated: 4 December 2026.</p>
    </section>
  </div>
</main>"""
    PAGES.append(page("/privacy/", "", "Privacy Policy — AniMint",
                      "AniMint privacy policy: no accounts, no personal data collected, browser-side caching only, and how advertising cookies work on the site.", body))


def not_found():
    html = head("Page Not Found — AniMint", "That page wandered off. Head back to the seasonal chart.", "/404.html")
    html += header("")
    html += f"""
<main>
  <div class="wrap">
    <section class="block" style="text-align:center;padding:70px 0">
      <h1>Lost in another world?</h1>
      <p class="muted">This page got isekai'd. Let's get you back.</p>
      <p><a class="btn" href="/">Go to the homepage</a></p>
    </section>
  </div>
</main>"""
    html += footer()
    with open(os.path.join(ROOT, "404.html"), "w", encoding="utf-8") as f:
        f.write(html)


def static_files():
    favicon = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
<rect width="64" height="64" rx="14" fill="{COLOR}"/>
<path d="M32 8l3.9 11.8L48 21l-9.2 8.2 2.8 12.3L32 34.6l-9.6 6.9 2.8-12.3L16 21l12.1-1.2L32 8z" fill="#fff"/>
</svg>
'''
    with open(os.path.join(ROOT, "favicon.svg"), "w", encoding="utf-8") as f:
        f.write(favicon)
    with open(os.path.join(ROOT, "robots.txt"), "w", encoding="utf-8") as f:
        f.write(f"User-agent: *\nAllow: /\n\nSitemap: {BASE}/sitemap.xml\n")
    with open(os.path.join(ROOT, "_headers"), "w", encoding="utf-8") as f:
        f.write("/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: SAMEORIGIN\n\n/assets/*\n  Cache-Control: public, max-age=86400\n")
    urls = ["/", "/season/", "/top/", "/schedule/", "/finder/", "/quiz/", "/search/", "/anime/",
            "/manga/", "/manga/title/", "/characters/", "/character/", "/archive/", "/gems/",
            "/guides/", "/guides/anime-seasons-explained/", "/guides/watch-order-explained/", "/guides/new-to-anime/",
            "/guides/anime-movies-vs-series/", "/guides/understanding-ratings-scores/",
            "/about/", "/privacy/"] + [f"/genre/{s}/" for _, s, _, _, _ in GENRES]
    items = "".join(
        f"  <url><loc>{BASE}{u}</loc><lastmod>{LASTMOD}</lastmod></url>\n" for u in urls)
    with open(os.path.join(ROOT, "sitemap.xml"), "w", encoding="utf-8") as f:
        f.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + items + "</urlset>\n")
    return urls


def main():
    home(); season_page(); top_page(); schedule_page(); finder_page(); quiz_page()
    search_page(); anime_page(); manga_page(); manga_title_page(); characters_page()
    character_page(); archive_page(); gems_page(); genre_pages(); guides_index()
    guide_seasons(); guide_watch_order(); guide_new(); guide_movies_vs_series()
    guide_ratings_scores(); about_page(); privacy_page()
    not_found()
    urls = static_files()
    print(f"AniMint built: {len(PAGES)} pages + 404, sitemap {len(urls)} URLs")


if __name__ == "__main__":
    main()
