#!/usr/bin/env python3
"""AniMint — anime fan hub. Static pages generated here; charts render from a
build-time snapshot (fetch_data.py bakes AniList-shaped payloads from the
Kitsu catalogue into assets/data/) and refresh live in the browser from the
AniList API (GraphQL, free, no key); schedules, search, details, finder and
quiz run live on AniList. Data credit: AniList + Kitsu. (Migrated from
Jikan/MyAnimeList on 4 Dec 2026 — api.jikan.moe is unreachable from
Pakistan; AniList blocks datacenter IPs, which is why the snapshot source
is Kitsu.)
Legal line: AniMint never hosts episodes — information and tools only, with
official streaming links from the API and a link out to Dreamland for legal
public-domain watching."""
import datetime, json, os

BASE = "https://animint.pages.dev"
NAME = "AniMint"
COLOR = "#BF00FF"
LASTMOD = datetime.date.today().isoformat()
INDEXNOW_KEY = "e7a7d55e677216c5f05a5e1b66520ec0"
ROOT = os.path.dirname(os.path.abspath(__file__))

NAV = [
    ("/season/", "Season Chart"),
    ("/top/", "Top Anime"),
    ("/movies/", "Movies"),
    ("/trending/", "Trending"),
    ("/upcoming/", "Upcoming"),
    ("/scenes/", "Scenes"),
    ("/manga/", "Manga"),
    ("/characters/", "Characters"),
    ("/schedule/", "Schedule"),
    ("/finder/", "Finder"),
    ("/quiz/", "Quiz"),
    ("/mylist/", "My List"),
    ("/watchlist/", "Watchlist"),
    ("/guides/", "Guides"),
]

SISTERS = [
    ("Dreamland", "#FF6A00", "https://dreamlandhd.pages.dev",
     "Free legal movies and anime to watch and read about"),
    ("Anime Watch-Order Wire", "#4527A0", "https://anime-watch-order-wire.pages.dev",
     "Long anime in the right order: watch orders and filler skips"),
    ("Dreamland Audio", "#FF6A00", "https://dreamland-audio.pages.dev",
     "Free public-domain audiobooks with chapter players"),
    ("Playpocket", "#FF1744", "https://playpocket.pages.dev",
     "300 free browser games, no downloads"),
]

LOGO_SVG = ('<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">'
            '<path d="M12 1l2.4 7.2L22 9.3l-5.6 5 1.7 7.7L12 18l-6.1 4 1.7-7.7L2 9.3l7.6-1.1L12 1z" fill="#fff"/></svg>')


def esc(s):
    return (s or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")


def head(title, desc, path, ld=None, extra="", robots="index, follow", canonical=True):
    ld_html = ""
    if ld:
        blocks = ld if isinstance(ld, list) else [ld]
        ld_html = "".join('<script type="application/ld+json">\n' + json.dumps(b, indent=1) + "\n</script>\n" for b in blocks)
    canonical_html = ('<link rel="canonical" href="' + BASE + path + '">\n') if canonical else ""
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<meta name="robots" content="{robots}">
<meta name="google-site-verification" content="4cG-Xgdo_r61ClE7yeh8MrbAPYSqcxFUXi9z2Y-alfo">
<script async src="https://www.googletagmanager.com/gtag/js?id=G-H071KY7DSS"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){{dataLayer.push(arguments);}}gtag('js',new Date());gtag('config','G-H071KY7DSS');</script>
{canonical_html}
<meta property="og:site_name" content="{NAME}">
<meta property="og:type" content="website">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{BASE}{path}">
<meta property="og:image" content="{BASE}/og-image.png?v=20261208p2">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{esc(title)}">
<meta name="twitter:description" content="{esc(desc)}">
<meta name="twitter:image" content="{BASE}/og-image.png?v=20261208p2">
<meta name="theme-color" content="{COLOR}">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="icon" type="image/x-icon" href="/favicon.ico">
<link rel="icon" type="image/png" sizes="48x48" href="/assets/img/favicon-48.png?v=20261208p2">
<link rel="icon" type="image/png" sizes="32x32" href="/assets/img/favicon-32.png?v=20261208p2">
<link rel="icon" type="image/png" sizes="16x16" href="/assets/img/favicon-16.png?v=20261208p2">
<link rel="apple-touch-icon" sizes="180x180" href="/assets/img/apple-touch-icon.png?v=20261208p2">
<link rel="icon" type="image/png" sizes="192x192" href="/assets/img/icon-192.png?v=20261208p2">
<link rel="icon" type="image/png" sizes="512x512" href="/assets/img/icon-512.png?v=20261208p2">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preconnect" href="https://graphql.anilist.co">
<link rel="preconnect" href="https://s4.anilist.co">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/css/style.css?v=20261208p2">
{ld_html}{extra}</head>
"""


def header(current):
    links = "".join(
        f'<a href="{u}"{" aria-current=\"page\"" if u == current else ""}>{t}</a>' for u, t in NAV)
    return f"""<body>
<header class="site-header">
  <div class="wrap header-in">
    <a class="logo" href="/"><span class="logo-mark logo-art"><img src="/assets/img/logo.svg?v=20261208p2" alt="AniMint logo" width="96" height="96"></span>Ani<em>Mint</em></a>
    <nav class="main-nav" aria-label="Main">{links}</nav>
  </div>
</header>
"""


def adslot(slot):
    return f'<div class="ad-slot" data-slot="{slot}"></div>'



FLEET = [
    ("Study & Scholarships", [
        ("ScholarPath", "https://web.scholarpath.workers.dev", "Scholarships for Pakistani students"),
        ("Scholarship Deadline Wire", "https://scholarship-deadline-wire.pages.dev", "Verified scholarship deadlines, dated"),
        ("Meritwala", "https://meritwala.pages.dev", "MDCAT merit calculator"),
        ("GradeHisab", "https://gradehisab.pages.dev", "GPA & CGPA calculator"),
        ("Typing Test Hub", "https://typingtesthub.pages.dev", "Typing speed test & courses"),
        ("FundsProof", "https://fundsproof.pages.dev", "Proof-of-funds calculator for visas"),
    ]),
    ("Travel & Visas", [
        ("ETA Atlas", "https://eta-atlas.pages.dev", "ETA, ESTA & ETIAS checker"),
        ("Arrival Atlas", "https://arrival-atlas.pages.dev", "Digital arrival forms guide"),
        ("Travel Rules Wire", "https://travel-rules-wire.pages.dev", "Travel rules, dated changes"),
        ("Descent Atlas", "https://citizenship-atlas.pages.dev", "Citizenship by descent checker"),
        ("Work-Abroad Finder", "https://work-abroad-finder.pages.dev", "Work abroad by passport & age"),
        ("UAE Fines Hub", "https://uae-fines-hub.pages.dev", "UAE fines & overstay costs"),
        ("Gulf Settlement Wire", "https://gulf-settlement-wire.pages.dev", "Gulf gratuity & settlement rights"),
        ("PaperChain", "https://paperchain.pages.dev", "Apostille & attestation chain builder"),
        ("CanIPackIt", "https://canipackit.pages.dev", "Food & customs packing checker"),
        ("Family Rights Atlas", "https://family-rights-atlas.pages.dev", "Spouse & dependant rights abroad"),
        ("CertRoute", "https://certroute.pages.dev", "Vaccine certificate checker"),
    ]),
    ("Creator Tools", [
        ("CreatorFlow", "https://creatorsflow-ai.pages.dev", "Free tools for YouTubers"),
        ("SubtitleFlow", "https://subtitleflow-ai.pages.dev", "Subtitle tools & converters"),
        ("Creator Money Wire", "https://creator-money-wire.pages.dev", "YouTube pay & policy news"),
        ("YT Earnings", "https://yt-earnings.pages.dev", "YouTube money calculator"),
        ("PriceMyDeal", "https://pricemydeal.pages.dev", "Brand-deal price calculator"),
        ("CutMint", "https://cutmint.pages.dev", "Auto video editor in your browser"),
        ("SoundMint", "https://soundmint-b7t.pages.dev", "Beat maker & voice studio"),
        ("ToonMint", "https://toonmint.pages.dev", "Cartoon & animation maker"),
        ("PhotoMint", "https://photomint.pages.dev", "Photo editor & ID photos"),
        ("GuestMint", "https://guestmint.pages.dev", "Record podcast guests remotely"),
        ("ClipMint", "https://clipmint-580.pages.dev", "Shorts clipping & captions service"),
    ]),
    ("Money & Pakistan Tools", [
        ("PakCalc", "https://pakcalc.pages.dev", "Pakistan income tax calculator"),
        ("BijliHisab", "https://bijlihisab.pages.dev", "Electricity bill calculator"),
        ("PhoneHisab", "https://phonehisab.pages.dev", "Mobile PTA tax calculator"),
    ]),
    ("Everyday Tools", [
        ("Data File Workbench", "https://datafileworkbench.pages.dev", "Convert & clean data files"),
        ("PDF Tools Hub", "https://pdftoolshub.pages.dev", "PDF tools in your browser"),
        ("Image Tools Hub", "https://imagetoolshub-38j.pages.dev", "Image tools in your browser"),
        ("Text Tools Hub", "https://texttoolshub.pages.dev", "Word counter & text tools"),
        ("DraftMint", "https://draftmint.pages.dev", "Writing tools & word finder"),
        ("Datemint", "https://datemint.pages.dev", "Age & date calculators"),
        ("Qraftly", "https://qraftly.pages.dev", "QR code maker"),
        ("PehchanPhoto", "https://pehchanphoto.pages.dev", "ID photo maker"),
    ]),
    ("Fun & Entertainment", [
        ("Playpocket", "https://playpocket.pages.dev", "300 free browser games"),
        ("Dreamland", "https://dreamlandhd.pages.dev", "Free legal movies & anime"),
        ("Dreamland Audio", "https://dreamland-audio.pages.dev", "Free audiobooks read aloud"),
        ("AniMint", "https://animint.pages.dev", "Anime charts, seasons & manga"),
        ("Anime Watch-Order Wire", "https://anime-watch-order-wire.pages.dev", "Anime watch orders & filler skips"),
        ("Whirlpop", "https://whirlpop.pages.dev", "Spin wheel & name picker"),
        ("PartyMint", "https://partymint.pages.dev", "Multiplayer party games on phones"),
    ]),
    ("Hub", [
        ("WebMint", "https://webmintpk.pages.dev", "All our sites in one hub"),
    ]),
]


def fleet_directory():
    groups = ""
    for gname, sites in FLEET:
        items = "".join(
            f'<li><a href="{u}"><strong>{esc(n)}</strong></a> \u2014 {esc(d)}</li>'
            for n, u, d in sites if u != BASE)
        if items:
            groups += f'<div class="fleet-group"><h3>{esc(gname)}</h3><ul>{items}</ul></div>'
    return f"""
    <section data-reveal class="block fleetdir" id="all-our-websites">
      <h2>All our websites</h2>
      <p class="muted">Every free site we make \u2014 no sign-up anywhere.</p>
      <div class="fleet-grid">{groups}</div>
    </section>"""

def footer():
    cards = "".join(
        f'<a class="sister-card" style="--sc:{c}" href="{u}">'
        f'<span><strong>{n}</strong><span class="d">{d}</span></span></a>'
        for n, c, u, d in SISTERS)
    return f"""
<footer class="site">
  <div class="wrap">
    <h2>Related sites</h2>
    <div class="sisters">{cards}</div>
    <div class="foot-links">
      <a href="/about/">About AniMint</a>
      <a href="/privacy/">Privacy</a>
      <a href="/#all-our-websites">All our websites</a>
      <a href="https://araplhn.org/4/8af1c21f8e1f5c04996908ad0fb60765" target="_blank" rel="sponsored noopener">Sponsored</a>
      <a href="/trending/">Trending Now</a>
      <a href="/upcoming/">Upcoming</a>
      <a href="/mylist/">My List</a>
      <a href="/scenes/">Legendary Scenes</a>
      <a href="/top-episodes/">Legendary Episodes</a>
      <a href="/openings/">Legendary Openings</a>
      <a href="/manga/">Manga</a>
      <a href="/characters/">Characters</a>
      <a href="/archive/">Season Archive</a>
      <a href="/guides/">Guides</a>
      <a href="https://dreamlandhd.pages.dev" target="_blank" rel="noopener">Watch legally on Dreamland</a>
    </div>
    <p class="foot-note">AniMint is a fan-made discovery hub. It does not host, stream or offer downloads of any anime.
    Show data, scores and artwork come from AniList through its free API and from the site's build-time
    snapshot of the Kitsu catalogue, and belong to their respective owners.
    For legal free watching, see Dreamland. AniMint is not affiliated with AniList or Kitsu.</p>
  </div>
</footer>
<script src="/assets/js/ads.js?v=20261208p2"></script>
<script src="/assets/js/app.js?v=20261208p2"></script>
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
        "description": "Seasonal anime charts, airing schedules with episode countdowns, top anime rankings, a recommendation finder and a guess-the-anime quiz — live data from AniList.",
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
      AniMint pulls live data from AniList so you stop scrolling and start watching.</p>
      {search_form()}
      <p class="muted small">Live data via the AniList API. AniMint never hosts episodes — title pages link to official streaming.</p>
      <nav class="quickbar" aria-label="Quick jumps">
        <a href="/trending/">Trending now</a>
        <a href="/schedule/">Episode countdowns</a>
        <a href="/mylist/">My List</a>
        <a href="/gems/">Hidden gems</a>
        <a href="/quiz/">Play the quiz</a>
      </nav>
      <img class="hero-art" src="/assets/img/hero.jpg?v=20261208p2" width="1600" height="900"
        alt="Original AniMint key visual: anime friends on a night rooftop above a violet neon city, watching glowing countdown clocks for the next episode">
      <div class="stats">
        <div class="stat"><span class="num">49</span><span class="lbl">pages of charts, tools and guides</span></div>
        <div class="stat"><span class="num">20</span><span class="lbl">legendary scenes, written up spoiler-light</span></div>
        <div class="stat"><span class="num">8</span><span class="lbl">rounds in the guess-the-anime quiz</span></div>
      </div>
      <p class="src">Show data, scores and artwork from <strong>AniList</strong> · build-time catalogue snapshot from <strong>Kitsu</strong>.</p>
    </div>

    <section data-reveal class="block">
      <div class="cotd" id="cotd"><p class="muted">Loading today's character…</p></div>
    </section>

    <section data-reveal class="block tint">
      <div class="section-head"><span class="eyebrow">Today</span><h2>Airing today</h2><a class="more" href="/schedule/">Full weekly schedule →</a></div>
      <p class="muted">The most-followed shows with an episode today, and a live countdown to each drop (Japan time).</p>
      <div id="airing-today"></div>
    </section>
    {adslot("page-top")}
    <section data-reveal class="block">
      <div class="section-head"><span class="eyebrow">Season chart</span><h2>This season's chart</h2><a class="more" href="/season/">Browse the whole season →</a></div>
      <div id="season-now"></div>
    </section>

    <section data-reveal class="block tint">
      <div class="section-head"><span class="eyebrow">Tools</span><h2>Find your next obsession</h2></div>
      <div class="features">
        <div class="fcard"><a href="/finder/"><div class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg></div><h3>Recommendation Finder</h3>
          <p>Pick genres and a mood — get the highest-rated matches instantly.</p></a></div>
        <div class="fcard"><a href="/quiz/"><div class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg></div><h3>Guess the Anime Quiz</h3>
          <p>A blurred poster, four options, eight rounds. How deep is your fandom?</p></a></div>
        <div class="fcard"><a href="/guides/watch-order-explained/"><div class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg></div><h3>Watch Orders</h3>
          <p>Long franchise? Open any title to see its story line in order — prequels, sequels, side stories.</p></a></div>
        <div class="fcard"><a href="/top/"><div class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 21h8"/><path d="M12 17v4"/><path d="M7 4h10v6a5 5 0 0 1-10 0V4z"/><path d="M7 6H4a1 1 0 0 0-1 1c0 2 1.5 3.5 4 3.5"/><path d="M17 6h3a1 1 0 0 1 1 1c0 2-1.5 3.5-4 3.5"/></svg></div><h3>Top Anime Charts</h3>
          <p>All-time greats, this season's hits and the most popular titles ever, ranked by fans.</p></a></div>
        <div class="fcard"><a href="/trending/"><div class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg></div><h3>Trending + Next Season</h3>
          <p>What everyone is watching this week — and the upcoming shows fans are already hyped for.</p></a></div>
        <div class="fcard"><a href="/mylist/"><div class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg></div><h3>My List — No Sign-Up</h3>
          <p>Save any anime to your personal list, stored only in your browser. No account, ever.</p></a></div>
        <div class="fcard"><a href="/manga/"><div class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg></div><h3>Top Manga Charts</h3>
          <p>The highest-rated manga ever — full title pages with chapters, authors, characters and reading orders.</p></a></div>
        <div class="fcard"><a href="/gems/"><div class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="6 3 18 3 22 9 12 22 2 9"/><path d="M2 9h20"/><path d="M12 22L8 9l2.5-6"/><path d="M12 22l4-13-2.5-6"/></svg></div><h3>Hidden Gems</h3>
          <p>Scored 8+ by the fans who found them, watched by almost nobody. Your next favourite is hiding here.</p></a></div>
        <div class="fcard"><a href="/scenes/"><div class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg></div><h3>Legendary Scenes</h3>
          <p>The most heroic stands and the most emotional goodbyes in anime history — the moments fans still argue about.</p></a></div>
        <div class="fcard"><a href="/top-episodes/"><div class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="2"/><polyline points="17 2 12 7 7 2"/></svg></div><h3>Legendary Episodes</h3>
          <p>The single episodes fans call perfect — the finales and turning points a whole fandom still talks about.</p></a></div>
        <div class="fcard"><a href="/openings/"><div class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg></div><h3>Legendary Openings</h3>
          <p>The opening songs that defined their series — the themes a whole generation can sing from the first bar.</p></a></div>
      </div>
    </section>

    <section data-reveal class="block">
      <div class="section-head"><span class="eyebrow">This week</span><h2>Trending now</h2><a class="more" href="/trending/">Trending + next-season hype →</a></div>
      <p class="muted">What the whole AniList community is watching and talking about this week — ranked by AniList's live trending score.</p>
      <div id="trending-strip"></div>
    </section>

    <section data-reveal class="block tint">
      <div class="section-head"><span class="eyebrow">All time</span><h2>Top anime of all time</h2><a class="more" href="/top/">Full chart →</a></div>
      <div id="top-strip"></div>
    </section>

    <section data-reveal class="block">
      <div class="section-head"><span class="eyebrow">Watch free</span><h2>Watch the classics free, on Dreamland</h2><a class="more" href="https://dreamlandhd.pages.dev/category/anime/" target="_blank" rel="noopener">All free legal anime →</a></div>
      <p class="muted">AniMint tracks anime; our sister site <strong>Dreamland</strong> actually <em>hosts</em> the classics — public-domain anime
      you can stream free and legally in its own player, no sign-up: the 1917 <em>Namakura Gatana</em> (the oldest surviving anime),
      the wartime Momotaro features, and the Creative Commons feature <em>Sita Sings the Blues</em>.</p>
      <p>
        <a class="btn ghost" href="https://dreamlandhd.pages.dev/titles/namakura-gatana/" target="_blank" rel="noopener">Namakura Gatana (1917)</a>
        <a class="btn ghost" href="https://dreamlandhd.pages.dev/titles/momotaro-sacred-sailors/" target="_blank" rel="noopener">Momotaro, Sacred Sailors (1945)</a>
        <a class="btn ghost" href="https://dreamlandhd.pages.dev/titles/sita-sings-the-blues/" target="_blank" rel="noopener">Sita Sings the Blues (2008)</a>
        <a class="btn ghost" href="https://dreamlandhd.pages.dev/category/anime/" target="_blank" rel="noopener">Dreamland Anime Hub</a>
      </p>
    </section>
    <section data-reveal class="block closing">
      <span class="eyebrow">Start here</span>
      <h2>Every anime season, one fresh hub.</h2>
      <p>Open this season's chart, set your countdowns, and find the show everyone
      will be talking about next week — before they are.</p>
      <p>
        <a class="btn" href="/season/">Browse this season</a>
        <a class="btn ghost2" href="/quiz/">Play the quiz</a>
      </p>
      <p class="fine">AniMint never hosts episodes — every title page links out to official streaming.</p>
    </section>
    {adslot("page-bottom")}
    {fleet_directory()}
  </div>
</main>"""
    PAGES.append(page("/", "/", "AniMint — Anime Charts, Schedules & Episode Countdowns",
                      "AniMint is the free anime fan hub: seasonal charts, airing schedules with episode countdowns, top rankings, a recommendation finder and a quiz.", body, ld))


def snapshot_itemlist_ld(list_name, filename):
    """ItemList JSON-LD built from a baked snapshot's first page
    (assets/data/<filename>): display title = english else romaji,
    detail URL = /anime/?id=<idMal if present else AniList id>."""
    try:
        with open(os.path.join(ROOT, "assets", "data", filename), encoding="utf-8") as f:
            media = json.load(f).get("Page", {}).get("media", [])
    except (OSError, ValueError):
        return None
    entries = []
    for m in media:
        t = m.get("title") or {}
        label = t.get("english") or t.get("romaji")
        cid = m.get("idMal") or m.get("id")
        if label and cid:
            entries.append((label, f"/anime/?id={cid}"))
    return itemlist_ld(list_name, entries) if entries else None


def season_page():
    body = f"""
<main data-page="season">
  <div class="wrap">
    <section data-reveal class="block">
      <h1 id="season-title">Seasonal Anime Chart</h1>
      <p class="muted" style="max-width:46em">Every anime airing in the selected season, straight from AniList.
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
    <section data-reveal class="block article">
      <h2>How anime seasons work</h2>
      <p>Anime runs in four seasons a year — Winter (January–March), Spring (April–June), Summer (July–September) and
      Fall (October–December) — and most shows air one episode a week for about three months (one “cour”).
      New to seasons? Read our plain-language explainer: <a href="/guides/anime-seasons-explained/">Anime Seasons, Explained</a>.</p>
    </section>
  </div>
</main>"""
    PAGES.append(page("/season/", "/season/", "Seasonal Anime Chart — What's Airing This Season | AniMint",
                      "Browse the full seasonal anime chart: every show airing this season with scores, episode counts and genres — plus past and future seasons. Live data on AniMint.", body,
                      snapshot_itemlist_ld("Fall 2026 Seasonal Anime Chart", "season-fall-2026-p1.json")))


def top_page():
    body = f"""
<main data-page="top">
  <div class="wrap">
    <section data-reveal class="block">
      <h1>Top Anime Charts</h1>
      <p class="muted" style="max-width:46em">Ranked by millions of AniList fans. Switch charts to see the
      all-time greats, what's hot while it airs, the most popular titles ever, or the most anticipated upcoming shows —
      then split any chart by format: TV series, movies, or OVA &amp; specials. Every chart starts instantly
      from a baked top-100 snapshot and pages through the full AniList catalogue when the live database answers.</p>
      <div class="chiptabs" role="group" aria-label="Chart">
        <button data-top-btn="" aria-pressed="true">All-time top</button>
        <button data-top-btn="airing" aria-pressed="false">Top airing</button>
        <button data-top-btn="bypopularity" aria-pressed="false">Most popular</button>
        <button data-top-btn="favorites" aria-pressed="false">Most favourited</button>
        <button data-top-btn="upcoming" aria-pressed="false">Most anticipated</button>
      </div>
      <div class="chiptabs" role="group" aria-label="Format">
        <button data-top-format="" aria-pressed="true">All formats</button>
        <button data-top-format="tv" aria-pressed="false">TV series</button>
        <button data-top-format="movie" aria-pressed="false">Movies</button>
        <button data-top-format="ova" aria-pressed="false">OVA &amp; specials</button>
      </div>
      <div id="top-grid"></div>
    </section>
    {adslot("page-bottom")}
  </div>
</main>"""
    PAGES.append(page("/top/", "/top/", "Top Anime of All Time — Ranked by Fans | AniMint",
                      "The top anime charts: all-time highest rated, top airing, most popular and most anticipated upcoming anime — ranked from AniList scores on AniMint.", body,
                      snapshot_itemlist_ld("Top Anime of All Time", "top-rated-all-p1.json")))


def movies_page():
    body = f"""
<main data-page="movies">
  <div class="wrap">
    <section data-reveal class="block">
      <h1>Top Anime Movies</h1>
      <p class="muted" style="max-width:46em">The greatest anime films ever made, ranked live from AniList fan scores —
      from Ghibli masterpieces to modern blockbusters. Switch to Most Popular for the films the most fans have actually watched.
      Looking for something you can watch free right now? The public-domain classics stream legally on
      <a href="https://dreamlandhd.pages.dev/category/anime/" target="_blank" rel="noopener">Dreamland</a>.</p>
      <div class="chiptabs" role="group" aria-label="Chart">
        <button data-movie-btn="" aria-pressed="true">Highest rated</button>
        <button data-movie-btn="bypopularity" aria-pressed="false">Most popular</button>
        <button data-movie-btn="favorite" aria-pressed="false">Most favourited</button>
      </div>
      <div id="movies-grid"></div>
    </section>
    {adslot("page-bottom")}
  </div>
</main>"""
    PAGES.append(page("/movies/", "/movies/", "Top Anime Movies of All Time — Ranked by Fans | AniMint",
                      "The top anime movies chart: the highest-rated and most popular anime films ever, ranked from AniList scores — plus where the free legal classics stream.", body,
                      snapshot_itemlist_ld("Top Anime Movies", "movies-rated-p1.json")))


def schedule_page():
    days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
    tabs = "".join(f'<button data-day-btn="{d}" aria-pressed="false">{d.capitalize()}</button>' for d in days)
    body = f"""
<main data-page="schedule">
  <div class="wrap">
    <section data-reveal class="block">
      <h1>Weekly Airing Schedule</h1>
      <p class="muted" style="max-width:46em">Anime airs on Japan time, but this schedule shows times in your own
      timezone first, with Japan time alongside — and every show carries a live countdown to its next
      episode so you never miss a drop.</p>
      <div class="daytabs" role="group" aria-label="Day of week">{tabs}</div>
      <div id="sched-list"></div>
    </section>
    {adslot("page-bottom")}
    <section data-reveal class="block article">
      <h2>Reading the countdowns</h2>
      <p>Most anime episodes air weekly in Japan between about 23:00 and 02:00 Japan time. The countdown on each show
      counts to the next Japanese broadcast; official streaming services usually publish the episode with subtitles
      within a few hours after that. Open any show for its official streaming links.</p>
    </section>
  </div>
</main>"""
    PAGES.append(page("/schedule/", "/schedule/", "Anime Airing Schedule & Episode Countdowns | AniMint",
                      "The weekly anime airing schedule by day, with live next-episode countdowns, Japan broadcast times, scores and episode counts. Never miss an episode.", body))


# AniList genre names (the finder and gems filters query genre_in by name).
FINDER_GENRES = [
    "Action", "Adventure", "Comedy", "Drama", "Fantasy",
    "Horror", "Mystery", "Romance", "Sci-Fi", "Slice of Life",
    "Sports", "Supernatural", "Thriller", "Psychological", "Avant Garde",
]


def finder_page():
    chips = "".join(f'<button class="chip" data-genre-chip="{n}" aria-pressed="false">{n}</button>' for n in FINDER_GENRES)
    body = f"""
<main data-page="finder">
  <div class="wrap">
    <section data-reveal class="block">
      <h1>What Should You Watch?</h1>
      <p class="muted" style="max-width:46em">The recommendation finder. Choose up to three genres, narrow by format
      and length of commitment, and AniMint returns the highest-rated matches from AniList.</p>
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
    <section data-reveal class="block">
      <h1>Guess the Anime Quiz</h1>
      <p class="muted" style="max-width:46em">Eight rounds. Each round hides a famous anime behind a blurred poster —
      guess from the artwork alone, or spend hints to make it clearer. The posters come from the all-time top anime chart,
      so every answer is a show worth watching.</p>
      <div class="quizbox" id="quiz-stage">
        <h3>Ready?</h3>
        <p class="muted">The quiz pool comes from the baked top chart snapshot. No sign-up, no timer — just you and your fandom.</p>
        <button class="btn" id="quiz-start">Start the quiz</button>
      </div>
    </section>
    {adslot("page-bottom")}
  </div>
</main>"""
    PAGES.append(page("/quiz/", "/quiz/", "Guess the Anime Quiz — Blurred Poster Challenge | AniMint",
                      "Play the guess-the-anime quiz on AniMint: identify famous anime from blurred posters, spend hints to reveal more, and score out of eight rounds.", body))


def search_page():
    body = f"""
<main data-page="search">
  <div class="wrap">
    <section data-reveal class="block">
      <h1 id="search-title">Search anime &amp; manga</h1>
      {search_form()}
      <div id="search-grid"></div>
    </section>
    <section data-reveal class="block">
      <h2 id="search-manga-title">Manga results</h2>
      <div id="search-manga-grid"></div>
    </section>
  </div>
</main>"""
    PAGES.append(page("/search/", "", "Search Anime & Manga — AniMint",
                      "Search the AniList database by title on AniMint: anime and manga with scores, episodes, genres and full title pages with watch orders and official links.", body))


def anime_page():
    body = f"""
<main data-page="anime">
  <div class="wrap">
    <div id="detail"></div>
    {adslot("page-bottom")}
    <section data-reveal class="block">
      <p class="muted small">Looking for where to watch? Title pages list official streaming links from AniList.
      For free legal classics and public-domain anime, visit <a href="https://dreamlandhd.pages.dev" target="_blank" rel="noopener">Dreamland</a>.</p>
    </section>
  </div>
</main>"""
    PAGES.append(page("/anime/", "", "Anime Details — AniMint",
                      "Full anime details on AniMint: synopsis, score, episodes, studio, main characters, franchise watch order and official streaming links, live from AniList.", body,
                      crumb3_ld("Top Anime", "/top/", "Anime Details", "/anime/")))


def trending_page():
    body = f"""
<main data-page="trending">
  <div class="wrap">
    <section data-reveal class="block">
      <h1>Trending Anime — What Everyone Is Watching Now</h1>
      <p class="muted" style="max-width:46em">Ranked by AniList's live trending score: the shows the whole
      community is watching, scoring and talking about this week. Trending is not the same as top-rated —
      it is the heat of the moment, and it moves fast.</p>
      <div id="trend-grid"></div>
    </section>
    {adslot("page-top")}
    <section data-reveal class="block">
      <div class="section-head"><h2>Next season — most anticipated</h2></div>
      <p class="muted" style="max-width:46em">The upcoming season's most-followed titles, straight from AniList.
      This is the hype chart: the sequels everyone is waiting for and the new premieres fans have already
      added to their lists. Browse the full line-up on the <a href="/season/">season chart</a> when it lands.</p>
      <div id="anticip-grid"></div>
    </section>
    {adslot("page-bottom")}
    <section data-reveal class="block article">
      <h2>Trending vs top rated</h2>
      <p>A classic from 2009 can sit at the top of the all-time chart forever — trending answers a different
      question: <strong>what is hot this week</strong>. A show trends when lots of fans start it, score it and
      talk about it at once, which is why a mid-season episode everyone argues about can out-trend a finale.
      Pair this page with the <a href="/schedule/">countdown schedule</a> and you have the full weekly picture:
      what is hot, and exactly when its next episode lands — in Japan time and in yours.</p>
    </section>
  </div>
</main>"""
    PAGES.append(page("/trending/", "/trending/", "Trending Anime Now + Next Season Most Anticipated | AniMint",
                      "Trending anime ranked live by AniList's trending score, plus next season's most anticipated upcoming anime — the hype chart fans check weekly. On AniMint.", body, crumb_ld("Trending Anime", "/trending/")))


def upcoming_page():
    body = f"""
<main data-page="upcoming">
  <div class="wrap">
    <section data-reveal class="block">
      <h1>Upcoming Anime &amp; Manga</h1>
      <p class="muted" style="max-width:46em">Everything that has been announced but not released yet —
      new seasons, films and manga launches — with <b>when</b> each one arrives. Where an exact release
      date has been announced, the card shows the date and a live countdown to it. Where only a season or
      a year has been announced, the card says exactly that — no guessed dates, ever. Dated titles come
      first, soonest at the top; the most-awaited undated announcements follow.</p>
      <p class="muted small" id="upcoming-updated"></p>
      <h2>Anime</h2>
      <div id="upcoming-anime"></div>
    </section>
    {adslot("page-bottom")}
    <section data-reveal class="block">
      <h2>Manga</h2>
      <p class="muted" style="max-width:46em">Announced manga, light novels and one-shots that have not
      started publishing yet. Manga announcements often carry no date at all — when the publishers set
      one, it will show here.</p>
      <div id="upcoming-manga"></div>
    </section>
    <section data-reveal class="block article">
      <h2>How the dates work</h2>
      <p>Release dates come from the Kitsu catalogue snapshot this site is built with, refreshed live
      from AniList when it answers. A countdown is a promise: it only appears when the source lists a
      full day, month and year. Announcements like “Winter 2027” are real information too — a studio has
      committed to a season but not a day — so those cards show the window and plainly say the exact
      date is not announced yet, instead of inventing one.</p>
      <p>Counting down to something already out? The <a href="/season/">season chart</a> has everything
      airing now, and the <a href="/schedule/">weekly schedule</a> counts down to the next episode of
      every running show.</p>
    </section>
  </div>
</main>"""
    PAGES.append(page("/upcoming/", "/upcoming/", "Upcoming Anime & Manga — Dates & Countdowns | AniMint",
                      "Announced, unreleased anime and manga with release dates and live countdowns — exact dates only where officially announced, seasons shown honestly where not.", body, crumb_ld("Upcoming", "/upcoming/")))


def mylist_page():
    body = f"""
<main data-page="mylist">
  <div class="wrap">
    <section data-reveal class="block">
      <h1>My Anime List — No Sign-Up</h1>
      <p class="muted" style="max-width:46em">Your personal watchlist, saved only in this browser — no account,
      no password, nothing sent anywhere. Open any anime's title page and tap <strong>＋ Add to My List</strong>
      to pin it here. Clear the list any time; it lives and dies with this browser's storage.</p>
      <div style="margin:10px 0"><button class="btn ghost" id="mylist-clear">Clear my list</button></div>
      <div id="mylist-grid"></div>
    </section>
    {adslot("page-bottom")}
    <section data-reveal class="block article">
      <h2>Why no account?</h2>
      <p>The big databases make you register before you can track a single show. AniMint's list is deliberately
      simpler: it is stored in your own browser (localStorage), works instantly, and AniMint never sees it.
      The trade-off is honest — the list does not follow you to another device or browser. For episode timing,
      pair your list with the <a href="/schedule/">weekly countdown schedule</a>.</p>
    </section>
  </div>
</main>"""
    PAGES.append(page("/mylist/", "/mylist/", "My Anime List — Track What to Watch, No Sign-Up | AniMint",
                      "Your personal AniMint watchlist with no account: save anime from any title page, stored only in your browser, with scores and episode counts. Free forever.", body, crumb_ld("My List", "/mylist/")))


def watchlist_page():
    body = f"""
<main data-page="watchlist">
  <div class="wrap">
    <section data-reveal class="block">
      <h1>My Watchlist &amp; Episode Tracker — No Sign-Up</h1>
      <p class="muted" style="max-width:46em">Save any anime with the <strong>🔖 Save to Watchlist</strong> button on its
      card or title page, then count the episodes you have watched with the tracker below. Your watchlist and
      progress are stored <strong>only in this browser, on this device</strong> — no account, nothing sent
      anywhere, and they do not follow you to another device or browser. Clear the watchlist any time.</p>
      <div style="margin:10px 0"><button class="btn ghost" id="watchlist-clear">Clear my watchlist</button></div>
      <div id="watchlist-list"></div>
    </section>
    {adslot("page-bottom")}
    <section data-reveal class="block article">
      <h2>How the episode totals stay honest</h2>
      <p>A progress bar only appears when the title's own card or title page stated an episode count at the
      moment you saved it — that is the count the tracker shows. A title whose page states no total (for
      example a show still airing with no announced count) gets a plain “episodes watched” counter and
      nothing else: AniMint never guesses or invents a total. The count itself is yours to keep — tap
      <strong>+</strong> after each episode, or type the number directly.</p>
    </section>
  </div>
</main>"""
    PAGES.append(page("/watchlist/", "/watchlist/", "My Watchlist & Episode Tracker — No Sign-Up | AniMint",
                      "Your AniMint watchlist and episode tracker: save anime and count episodes watched, stored only in your browser — totals only where a title page states them.", body, crumb_ld("Watchlist", "/watchlist/")))


def crumb_ld(name, path):
    return {
        "@context": "https://schema.org", "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "AniMint", "item": BASE + "/"},
            {"@type": "ListItem", "position": 2, "name": name, "item": BASE + path},
        ],
    }


def manga_page():
    gopts = "".join(f'<option value="{n}">{n}</option>' for n in FINDER_GENRES)
    body = f"""
<main data-page="manga">
  <div class="wrap">
    <section data-reveal class="block">
      <h1>Top Manga Charts</h1>
      <p class="muted" style="max-width:46em">The manga fans rate highest — the source material behind half the anime
      on this site, ranked live from AniList. Open any title for its full page: synopsis, chapters, volumes,
      authors, characters, the reading order for its series and official reading links. Split the chart by
      format — manga, light novels or one-shots — or narrow it to a single genre.</p>
      <div class="chiptabs" role="group" aria-label="Chart">
        <button data-manga-btn="" aria-pressed="true">All-time top</button>
        <button data-manga-btn="bypopularity" aria-pressed="false">Most popular</button>
        <button data-manga-btn="favorite" aria-pressed="false">Most favourited</button>
      </div>
      <div class="chiptabs" role="group" aria-label="Format">
        <button data-manga-format="" aria-pressed="true">All formats</button>
        <button data-manga-format="manga" aria-pressed="false">Manga</button>
        <button data-manga-format="novel" aria-pressed="false">Light novels</button>
        <button data-manga-format="oneshot" aria-pressed="false">One-shots</button>
        <select class="sel" id="manga-genre" aria-label="Genre" style="margin:0">
          <option value="">All genres</option>{gopts}
        </select>
      </div>
      <div id="manga-grid"></div>
    </section>
    <section data-reveal class="block">
      <h2>✦ Dreamland Originals — a manga our own team made</h2>
      <p class="muted" style="max-width:46em">AniMint charts everyone else's manga — but our sister site Dreamland now
      publishes an original of its own. <b>Cindervow</b> is a dark-fantasy manga: three hundred years after the sun died,
      a scavenger boy finds its last living ember, and the ember chooses him. Chapter 1 is free to read in full,
      in a mobile scroll reader.</p>
      <p><a href="https://dreamlandhd.pages.dev/originals/cindervow/"><b>Read Cindervow free on Dreamland →</b></a></p>
    </section>
    {adslot("page-bottom")}
    <section data-reveal class="block article">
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
                      "The top manga charts: all-time highest rated, most popular and most favourited manga with chapters, volumes and authors. Live AniList data on AniMint.", body, crumb_ld("Top Manga", "/manga/")))


def manga_title_page():
    body = f"""
<main data-page="manga-title">
  <div class="wrap">
    <div id="manga-detail"></div>
    {adslot("page-bottom")}
    <section data-reveal class="block">
      <p class="muted small">AniMint never hosts manga chapters or scans — title pages show facts, characters,
      reading order and recommendations. Read manga through official publishers and apps, or your local library.</p>
    </section>
  </div>
</main>"""
    PAGES.append(page("/manga/title/", "/manga/", "Manga Details — AniMint",
                      "Full manga details on AniMint: synopsis, score, chapters, volumes, authors, characters, reading order and official reading links, live from AniList.", body,
                      crumb3_ld("Top Manga", "/manga/", "Manga Details", "/manga/title/")))


def characters_page():
    body = f"""
<main data-page="characters">
  <div class="wrap">
    <section data-reveal class="block">
      <h1>Top Anime Characters</h1>
      <p class="muted" style="max-width:46em">The characters fans love most, ranked by how many AniList users
      call them a favourite. Open any character for their full page — biography, voice actors in every language,
      and every anime and manga they appear in.</p>
      <div id="characters-grid"></div>
    </section>
    {adslot("page-bottom")}
  </div>
</main>"""
    PAGES.append(page("/characters/", "/characters/", "Top Anime Characters — Most Loved by Fans | AniMint",
                      "The most favourited anime characters of all time, ranked by AniList fans — with full character pages: voice actors, appearances and stories. On AniMint.", body, crumb_ld("Top Characters", "/characters/")))


def character_page():
    body = f"""
<main data-page="character">
  <div class="wrap">
    <div id="character-detail"></div>
    {adslot("page-bottom")}
    <section data-reveal class="block">
      <p class="muted small">Character data, artwork and voice credits come from AniList.
      AniMint hosts no episodes — open any appearance to reach that title's page with official streaming links.</p>
    </section>
  </div>
</main>"""
    PAGES.append(page("/character/", "/characters/", "Character Details — AniMint",
                      "Full anime character pages on AniMint: biography, Japanese and English voice actors, every anime and manga appearance, and fan favourite counts from AniList.", body,
                      crumb3_ld("Top Characters", "/characters/", "Character Details", "/character/")))


def archive_page():
    body = f"""
<main data-page="archive">
  <div class="wrap">
    <section data-reveal class="block">
      <h1 id="archive-title">Seasonal Archive</h1>
      <p class="muted" style="max-width:46em">Anime history, one season at a time. Pick any season back to 1970 and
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
    <section data-reveal class="block article">
      <h2>Digging through the archive</h2>
      <p>Old seasons are where the classics hide: the further back you go, the more the chart is pure reputation —
      shows that survived decades of rewatches. Scores on older titles come from fans who sought them out, so compare
      within a season rather than across eras. For how the season system itself works, read
      <a href="/guides/anime-seasons-explained/">Anime Seasons, Explained</a>.</p>
    </section>
  </div>
</main>"""
    PAGES.append(page("/archive/", "/season/", "Seasonal Anime Archive — Every Season Since 1970 | AniMint",
                      "Browse the seasonal anime archive on AniMint: jump to any season back to 1970 and see what aired, what scored, and what fans still rewatch today.", body, crumb_ld("Seasonal Archive", "/archive/")))


def gems_page():
    opts = "".join(f'<option value="{n}">{n}</option>' for n in FINDER_GENRES)
    body = f"""
<main data-page="gems">
  <div class="wrap">
    <section data-reveal class="block">
      <h1>Hidden Gem Anime</h1>
      <p class="muted" style="max-width:46em">Great anime is not always famous anime. AniMint digs for titles the
      fans who found them scored <strong>8 or higher</strong> — but that only a small crowd has ever watched.
      Every gem below starts from AniMint's baked snapshot and refreshes live when AniList answers: high score, small audience, sorted by score.</p>
      <div class="pickbox">
        <h3>Narrow the dig</h3>
        <div>
          <select class="sel" id="g-genre" aria-label="Genre">
            <option value="">Any genre</option>{opts}
          </select>
          <button class="btn" id="gems-go">Dig for hidden gems</button>
        </div>
        <p class="muted small" style="margin:0">A “gem” here means: fan score 8+, a real crowd of trackers behind it
        (at least 1,500 AniList users), and a fraction of the audience of a chart-topper. Obscure, not unproven.</p>
      </div>
      <div id="gems-results"></div>
    </section>
    {adslot("page-bottom")}
    <section data-reveal class="block article">
      <h2>Why gems stay hidden</h2>
      <p>Some shows aired before streaming existed, some never got marketed outside Japan, and some were simply
      unlucky enough to share a season with a giant. Their scores survived because the small audience that found
      them loved them. If a gem hooks you, its title page lines up the watch order and the official streaming
      links — and the <a href="/finder/">Recommendation Finder</a> can bend the same trick by genre.</p>
    </section>
  </div>
</main>"""
    PAGES.append(page("/gems/", "/finder/", "Hidden Gem Anime — Great Shows Nobody Watched | AniMint",
                      "Hidden gem anime on AniMint: series and movies scored 8+ by fans but watched by few — from the baked snapshot, refreshed live. Find the classic you missed.", body, crumb_ld("Hidden Gem Anime", "/gems/")))


def crumb3_ld(mid_name, mid_path, name, path):
    return {
        "@context": "https://schema.org", "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "AniMint", "item": BASE + "/"},
            {"@type": "ListItem", "position": 2, "name": mid_name, "item": BASE + mid_path},
            {"@type": "ListItem", "position": 3, "name": name, "item": BASE + path},
        ],
    }


def itemlist_ld(name, entries):
    """entries: list of (label, internal path) — an ItemList of AniMint pages."""
    return {
        "@context": "https://schema.org", "@type": "ItemList", "name": name,
        "itemListElement": [
            {"@type": "ListItem", "position": i + 1, "name": label, "url": BASE + path}
            for i, (label, path) in enumerate(entries)
        ],
    }


# Legendary scenes — original AniMint editorial. Spoiler-light by design: each
# entry sets the moment up and says why it lands, without narrating twists or
# endings; entries that still touch late-story ground carry spoiler=True and
# get a visible warning tag. Episode numbers/titles included only where they
# are well established.
SCENES_HEROIC = [
    {"moment": "The Legend Stands Up", "anime": "Dragon Ball Z", "id": 813,
     "ep": "Episode 95, “Transformed at Last”", "cat": "Transformation", "spoiler": False,
     "text": "Frieza has done everything designed to break him — destroyed his best friend in front of him and "
             "promised the same for his son. What rises out of the crater is not a new technique but a legend the "
             "whole series kept calling impossible, and the scream that comes with it rewired what a transformation "
             "scene could be. Every golden power-up since lives in its shadow."},
    {"moment": "The Hero of the Leaf Arrives", "anime": "Naruto: Shippuden", "id": 1735,
     "ep": "Episode 163, “Explosion! Sage Mode”", "cat": "The Arrival", "spoiler": False,
     "text": "Konoha is a crater, its defenders beaten, its hope pinned on one name. Then the smoke clears on a "
             "summoning formation and Naruto is standing in it — sage cloak, scroll, and a calm the village has "
             "never seen from him. It is the moment the show's loudest underdog becomes its undeniable hero, and "
             "the crowd's silence says it before anyone cheers."},
    {"moment": "United States of Smash", "anime": "My Hero Academia (Season 3)", "id": 36456,
     "ep": "Season 3, Episode 49, “One For All”", "cat": "Last Stand", "spoiler": False,
     "text": "Running on fumes and borrowed time, All Might pours everything left of his power — and the hopes of "
             "everyone watching, hero and civilian alike — into one final punch. It plays as a victory and lands "
             "as a farewell: the Symbol of Peace spending the last of himself in public, still smiling, because "
             "that is what the symbol is for."},
    {"moment": "The Punch Heard Round the World", "anime": "One Piece", "id": 21,
     "ep": "Episode 396, “The Exploding Fist! Destroy the Auction”", "cat": "Defiance", "spoiler": False,
     "text": "Everyone in One Piece's world knows the rule: lay a hand on a Celestial Dragon and an Admiral comes "
             "for you. Luffy knows it too — and when one of them shoots his friend anyway, the punch lands before "
             "anyone can finish explaining the consequences. It is the purest statement of who Luffy is: some "
             "lines, once crossed, end the conversation."},
    {"moment": "Hinokami", "anime": "Demon Slayer: Kimetsu no Yaiba", "id": 38000,
     "ep": "Episode 19, “Hinokami”", "cat": "Breakthrough", "spoiler": False,
     "text": "Outmatched and out of breath, Tanjiro remembers his father's dance — a breathing pattern performed "
             "as a ritual, never as combat — and pours his whole memory of home into one burning arc while his "
             "sister's blood ignites beside him. This is the episode that turned Demon Slayer from popular into "
             "a phenomenon, and its final minute is still the franchise's calling card."},
    {"moment": "Rage, My Soldiers", "anime": "Attack on Titan (Season 3, Part 2)", "id": 38524,
     "ep": "Season 3, Episodes 16–17, “Perfect Game” / “Hero”", "cat": "Sacrifice", "spoiler": True,
     "text": "Pinned down, out of options, and honest about it: Erwin tells his recruits exactly what the charge "
             "he is asking of them will cost, lays his own guilt on the table beside theirs — and then rides at "
             "the front of it. The heroism is not that he hides the price. It is that he names it, and goes first."},
    {"moment": "The Final Transmutation", "anime": "Fullmetal Alchemist: Brotherhood", "id": 5114,
     "ep": "Episode 64, “Journey's End” (the finale)", "cat": "The Price Paid", "spoiler": True,
     "text": "At the end of everything, Edward Elric is offered the thing he has chased since childhood — and "
             "gives up the power that defined him to pay for what matters more. No explosion, no power-up: the "
             "most heroic act in Brotherhood is a boy quietly closing the door on being special, and a series "
             "trusting you to feel the size of it."},
    {"moment": "The Poor Man's Rose", "anime": "Hunter x Hunter (2011)", "id": 11061,
     "ep": "Episode 126, “Zero × and × Rose”", "cat": "Sacrifice", "spoiler": True,
     "text": "A hundred-year-old man walks into a fight he cannot win with fists, having already decided what his "
             "last move will be. Netero's heroism is terrifying rather than warm — gratitude, malice and "
             "humanity's darkest answer folded into one final gesture. It is the Chimera Ant arc's bleakest "
             "moment, and somehow its most human one too."},
    {"moment": "All the Lights in the Sky", "anime": "Tengen Toppa Gurren Lagann", "id": 2001,
     "ep": "Episode 27, “All the Lights in the Sky Are Stars” (the finale)", "cat": "Final Stand", "spoiler": True,
     "text": "A boy who started the series digging holes in the dark ends it duelling the enemy of all spiral "
             "life at a scale where galaxies are ammunition. Gurren Lagann's finale is heroic escalation "
             "perfected — every impossible size-up earned by the grief and stubbornness underneath it. The drill "
             "goes through the heavens, yes, but the show makes it earn the tears first."},
    {"moment": "I Have No Enemies", "anime": "Vinland Saga (Season 2)", "id": 49387,
     "ep": "Season 2, Episode 24, “Home” (the finale)", "cat": "The Harder Courage", "spoiler": True,
     "text": "After a life of revenge and a second life of atonement, Thorfinn stands unarmed before a hundred "
             "armed men and refuses the only language he used to speak. No punch, no power-up — a man choosing "
             "to take blows rather than deal them, and meaning every word of it. The bravest scene on this list "
             "is the one with no fighting in it."},
]

SCENES_EMOTIONAL = [
    {"moment": "The Field of Flowers", "anime": "Clannad: After Story", "id": 4181,
     "ep": "Episode 18, “The Ends of the Earth”", "cat": "Family", "spoiler": True,
     "text": "A father who has been absent in every way that matters takes his little girl on a train trip, and "
             "in a field of flowers she finally asks about the toy he never bought her — and repeats what her "
             "grandmother told her about him. It is the scene that turned Clannad from a sad show into the "
             "standard every tearjerker since is measured against."},
    {"moment": "The Letter", "anime": "Your Lie in April", "id": 23273,
     "ep": "Episode 22, “Spring Wind” (the finale)", "cat": "The Letter", "spoiler": True,
     "text": "The whole series builds toward a performance, but its most devastating scene is quieter: a letter, "
             "read after everything, that reframes every episode before it. Fans plan rewatches around steeling "
             "themselves for it. Bring tissues — the show warned you fairly, and it will not help."},
    {"moment": "The Bridge", "anime": "A Silent Voice", "id": 28851,
     "ep": "The film (2016)", "cat": "Forgiveness", "spoiler": False,
     "text": "Two people who hurt each other in childhood meet again as teenagers carrying the damage in opposite "
             "directions. The film's emotional peak is not a confession but a conversation — halting, honest, "
             "years overdue — and the moment a boy who taught himself to look at the floor finally hears what "
             "everyone has been trying to say to him."},
    {"moment": "We Found You", "anime": "Anohana: The Flower We Saw That Day", "id": 9989,
     "ep": "Episode 11 (the finale)", "cat": "Goodbye", "spoiler": True,
     "text": "Six friends, one summer, and a wish nobody could say out loud for ten years. The finale gathers "
             "the whole group in the place their childhood ended and lets them finally do the one thing grief "
             "had made impossible — say it together, out loud, to her face. The last game of hide-and-seek in "
             "anime history; nobody has ever finished it dry-eyed."},
    {"moment": "A Terrible Day for Rain", "anime": "Fullmetal Alchemist: Brotherhood", "id": 5114,
     "ep": "The funeral, early in the series (after Episode 10)", "cat": "Grief", "spoiler": False,
     "text": "A little girl at her father's funeral keeps asking why everyone is putting dirt on him, because he "
             "has work to do, and besides, napping makes him grumpy. Beside her, the toughest officer in the "
             "military stands in the rain insisting that it is raining. Brotherhood spends sixty more episodes "
             "earning its hope; this early scene is where it sets the price."},
    {"moment": "Thank You", "anime": "Naruto: Shippuden", "id": 1735,
     "ep": "Episode 249, “Thank You”", "cat": "Parents", "spoiler": True,
     "text": "Sealed inside him since the night he was born, the truth about his parents finally reaches Naruto — "
             "not as a history lesson but as a meeting, with a time limit. What his mother asks of him is "
             "heartbreakingly ordinary. Sixteen years of loneliness answered in a single conversation: this is "
             "the emotional core the whole long series was quietly built around."},
    {"moment": "I Want to Live", "anime": "One Piece", "id": 21,
     "ep": "Episode 278, “Say You Want to Live! We Are Friends!!”", "cat": "The Declaration", "spoiler": False,
     "text": "Robin has spent the whole story believing her existence is a burden the world would be better "
             "without — and says so, ready to be taken away. The answer she gets, shouted across a chasm with a "
             "burning flag behind it, is the thesis of One Piece in four words. Twenty years on, fans still cite "
             "this scene first when asked why the series matters."},
    {"moment": "Fifty Years of Letters", "anime": "Violet Evergarden", "id": 33352,
     "ep": "Episode 10, “A Loved One Will Always Watch Over You”", "cat": "Letters Across Time", "spoiler": False,
     "text": "A little girl resents the strange, doll-like woman her mother has hired to write letters — fifty "
             "of them, one for every birthday to come. The episode saves its arithmetic for the final minutes, "
             "and when it lands, it lands on everyone at once. Routinely voted the single most tear-jerking "
             "episode of any anime, full stop."},
    {"moment": "The Requiem", "anime": "Code Geass: Lelouch of the Rebellion R2", "id": 2904,
     "ep": "R2, Episode 25, “Re;” (the finale)", "cat": "The Requiem", "spoiler": True,
     "text": "Whatever you think Lelouch deserved, the final movement of Code Geass is engineered to make you "
             "feel all of it at once: the plan completed, the mask understood a moment too late, and a sister's "
             "hands shaking. It remains the ending fans argue about with wet eyes — a villain's exit staged as "
             "a martyr's, and somehow both readings are true."},
    {"moment": "The Funeral", "anime": "Frieren: Beyond Journey's End", "id": 52991,
     "ep": "Episode 1, “The Journey's End”", "cat": "Time", "spoiler": False,
     "text": "Fifty years after the adventure ended, an elf who experienced the whole quest as one pleasant "
             "decade attends her old friend's funeral and is ambushed by a simple fact: she never actually knew "
             "him. The tears that surprise her in the rain open the entire series — a legendary emotional moment "
             "hiding in plain sight in a first episode."},
]

# Legendary openings — song titles and artists are facts; no lyrics, no audio.
OPENINGS = [
    {"song": "Tank!", "artist": "The Seatbelts", "anime": "Cowboy Bebop", "id": 1, "year": 1998,
     "text": "“3, 2, 1 — let's jam.” A big-band explosion that announced anime could be cool in a completely new "
             "accent. Thirty years of openings later, this is still the gold standard for a theme as a mission "
             "statement: before a single line of dialogue, you know exactly what show you are in."},
    {"song": "A Cruel Angel's Thesis", "artist": "Yoko Takahashi", "anime": "Neon Genesis Evangelion", "id": 30, "year": 1995,
     "text": "Euphoric J-pop wrapped around a series about depression and the end of the world — the contrast is "
             "the point. It became one of the most sung karaoke songs in Japanese history, and its bright "
             "confidence against the show's darkness is now inseparable from Evangelion itself."},
    {"song": "Cha-La Head-Cha-La", "artist": "Hironobu Kageyama", "anime": "Dragon Ball Z", "id": 813, "year": 1989,
     "text": "The sound of a generation's Saturday mornings across three continents. Kageyama's full-throttle "
             "delivery is the energy of shounen itself, bottled — and for millions of fans outside Japan, this "
             "was quite literally the first anime song they ever learned by heart."},
    {"song": "We Are!", "artist": "Hiroshi Kitadani", "anime": "One Piece", "id": 21, "year": 1999,
     "text": "A pirate roll-call so inseparable from the voyage that the series keeps re-recording it for new "
             "eras of the story. Hearing the first bars is boarding the ship: the crew, the dream and the open "
             "sea, all promised before the episode even starts."},
    {"song": "Guren no Yumiya", "artist": "Linked Horizon", "anime": "Attack on Titan", "id": 16498, "year": 2013,
     "text": "German chanting, war drums, and a nation standing up inside ninety seconds. This is the opening "
             "that turned a premiere into an event — fans learned the salute in a week — and it set the template "
             "for the modern era of openings as stadium anthems."},
    {"song": "The World", "artist": "Nightmare", "anime": "Death Note", "id": 1535, "year": 2006,
     "text": "Gothic metal for a gothic cat-and-mouse game. The rare opening that sounds like the villain's theme "
             "and the hero's at the same time — which, for a series built on that exact blur, could not be more "
             "fitting."},
    {"song": "Again", "artist": "YUI", "anime": "Fullmetal Alchemist: Brotherhood", "id": 5114, "year": 2009,
     "text": "Wistful pop-rock laid over the Elric brothers' whole tragedy in miniature. Brotherhood cycled "
             "through several beloved openings, but fans treat this first one's chorus like a family "
             "photograph — the sound of two brothers walking away from a burning house, toward the story."},
    {"song": "Haruka Kanata", "artist": "Asian Kung-Fu Generation", "anime": "Naruto", "id": 20, "year": 2002,
     "text": "The second Naruto opening, and the one that defined the original show's sound: scrappy, yearning "
             "garage rock for a kid running at the horizon. It taught a worldwide audience that the ninety "
             "seconds before the episode were part of the ritual, never an interruption."},
    {"song": "Silhouette", "artist": "KANA-BOON", "anime": "Naruto: Shippuden", "id": 1735, "year": 2014,
     "text": "Shippuden's sixteenth opening, and its most beloved: the cast rendered as silhouettes, growing from "
             "children to adults across the song's run. The whole series' coming-of-age in ninety seconds — "
             "fans who skip every other opening let this one play."},
    {"song": "Sorairo Days", "artist": "Shoko Nakagawa", "anime": "Tengen Toppa Gurren Lagann", "id": 2001, "year": 2007,
     "text": "Sky-blue optimism as a battle cry. The opening quietly evolves as the story's scale explodes — new "
             "shots, new horizons — rewarding everyone who never skipped it, right up to a finale the song had "
             "been promising from the first episode."},
    {"song": "Gurenge", "artist": "LiSA", "anime": "Demon Slayer: Kimetsu no Yaiba", "id": 38000, "year": 2019,
     "text": "A rock anthem that escaped anime entirely, topping Japanese year-end charts and award-show stages. "
             "LiSA's belt over Tanjiro's silhouette is the sound of the franchise's explosion — the moment an "
             "opening song became a mainstream hit in its own right."},
    {"song": "Idol", "artist": "YOASOBI", "anime": "Oshi no Ko", "id": 150672, "year": 2023,
     "text": "A glittering pop song with real darkness baked into the arrangement — the perfect mask for a series "
             "about the idol industry. It shattered streaming records worldwide within weeks and proved the "
             "opening-as-phenomenon era is alive and well."},
]


def scene_entry_html(e):
    spoil = '<span class="tag warn">Light spoilers</span>' if e["spoiler"] else ""
    return f"""<article class="scene">
      <div class="scene-poster" data-poster-for="{e['id']}"></div>
      <div class="scene-body">
        <h3>{esc(e['moment'])}</h3>
        <div class="scene-meta"><span class="tag on">{esc(e['cat'])}</span>{spoil}
          <span class="muted small"><a href="/anime/?id={e['id']}">{esc(e['anime'])}</a> · {esc(e['ep'])}</span></div>
        <p>{esc(e['text'])}</p>
        <p style="margin:0"><a href="/anime/?id={e['id']}">Open the {esc(e['anime'])} title page →</a></p>
      </div>
    </article>"""


def scenes_hub():
    heroic_names = "".join(f"<li><strong>{esc(e['moment'])}</strong> — {esc(e['anime'])}</li>" for e in SCENES_HEROIC)
    emotional_names = "".join(f"<li><strong>{esc(e['moment'])}</strong> — {esc(e['anime'])}</li>" for e in SCENES_EMOTIONAL)
    ld_items = itemlist_ld("Legendary Anime Scenes", [
        ("Most Heroic Moments", "/scenes/heroic/"),
        ("Most Emotional Moments", "/scenes/emotional/"),
        ("Legendary Episodes", "/top-episodes/"),
        ("Legendary Openings", "/openings/"),
    ])
    ld_crumb = crumb_ld("Legendary Scenes", "/scenes/")
    body = f"""
<main>
  <div class="wrap">
    <section data-reveal class="block">
      <h1>Legendary Anime Scenes</h1>
      <p class="muted" style="max-width:46em">Every fan carries a shortlist of scenes they would show a sceptic to
      explain why anime matters. This is ours — twenty moments across four decades, written up spoiler-light:
      what the moment is, where to find it, and why it still lands. Two collections to start; the argument in the
      comments of your heart is part of the fun.</p>
      <div class="guide-grid">
        <div class="fcard"><a href="/scenes/heroic/"><img class="card-art" src="/assets/img/genre-action.jpg?v=20261208p2" width="1600" height="700" loading="lazy" alt="Original anime-style illustration of a heroic sword clash, made for AniMint"><div class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg></div><h3>Most Heroic Moments</h3>
          <p>Last stands, impossible arrivals and sacrifices that redefined their series — ten scenes where a
          character becomes a legend.</p></a></div>
        <div class="fcard"><a href="/scenes/emotional/"><img class="card-art" src="/assets/img/genre-drama.jpg?v=20261208p2" width="1600" height="700" loading="lazy" alt="Original anime-style illustration of a rainy station farewell, made for AniMint"><div class="ic">💧</div><h3>Most Emotional Moments</h3>
          <p>Goodbyes, letters and funerals that emptied tissue boxes worldwide — ten scenes fans still cannot
          watch with dry eyes.</p></a></div>
      </div>
    </section>
    {adslot("page-top")}
    <section data-reveal class="block article">
      <h2>Most Heroic Moments — the ten</h2>
      <ul>{heroic_names}</ul>
      <p><a href="/scenes/heroic/">Read the heroic collection →</a></p>
      <h2>Most Emotional Moments — the ten</h2>
      <ul>{emotional_names}</ul>
      <p><a href="/scenes/emotional/">Read the emotional collection →</a></p>
    </section>
    <section data-reveal class="block">
      <div class="section-head"><h2>More legendary lists</h2></div>
      <div class="features">
        <div class="fcard"><a href="/top-episodes/"><div class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="2"/><polyline points="17 2 12 7 7 2"/></svg></div><h3>Legendary Episodes</h3>
          <p>Not scenes but whole episodes: the single episodes fans call perfect, from first minute to last.</p></a></div>
        <div class="fcard"><a href="/openings/"><div class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg></div><h3>Legendary Openings</h3>
          <p>The opening songs that defined their series — the ninety seconds nobody skips.</p></a></div>
        <div class="fcard"><a href="/characters/"><div class="ic">⭐</div><h3>Top Characters</h3>
          <p>The people inside the moments: the most favourited characters of all time, ranked by fans.</p></a></div>
      </div>
    </section>
    {adslot("page-bottom")}
  </div>
</main>"""
    PAGES.append(page("/scenes/", "/scenes/", "Legendary Anime Scenes — Heroic & Emotional | AniMint",
                      "AniMint's legendary scenes: the most heroic moments and the most emotional moments in anime history, written up spoiler-light with the episodes to find them in.", body, [ld_crumb, ld_items]))


def scenes_collection(slug, title, entries, other_slug, other_title, intro, cross_text):
    items = itemlist_ld(title, [(f"{e['moment']} — {e['anime']}", f"/anime/?id={e['id']}") for e in entries])
    crumb = crumb3_ld("Legendary Scenes", "/scenes/", title, f"/scenes/{slug}/")
    entries_html = "\n".join(scene_entry_html(e) for e in entries)
    body = f"""
<main>
  <div class="wrap">
    <section data-reveal class="block">
      <p class="muted small"><a href="/scenes/">← All legendary scenes</a></p>
      <h1>{esc(title)}</h1>
      <p class="muted" style="max-width:46em">{intro}</p>
      <p class="muted small">Written spoiler-light: each entry sets the moment up and says why it lands, without
      narrating twists. Entries that still touch late-story ground carry a <span class="tag warn">Light spoilers</span> tag —
      skip those until you have seen the series.</p>
      <div class="scene-list">
{entries_html}
      </div>
    </section>
    {adslot("page-bottom")}
    <section data-reveal class="block article">
      <h2>Keep going</h2>
      <p>{cross_text}</p>
      <p>Disagree with the list? That is the correct response — every fan's ten is different. The
      <a href="/top/">all-time top chart</a> shows what the fanbase rates highest overall, and the
      <a href="/top-episodes/">legendary episodes</a> page collects the single episodes fans call perfect.</p>
    </section>
  </div>
</main>"""
    PAGES.append(page(f"/scenes/{slug}/", "/scenes/", f"{title} in Anime — Legendary Scenes | AniMint",
                      f"AniMint's {title.lower()} in anime: ten legendary scenes with the anime, the episode, and why each moment still lands — written spoiler-light.", body, [crumb, items]))


def scenes_pages():
    scenes_hub()
    scenes_collection(
        "heroic", "Most Heroic Moments", SCENES_HEROIC, "emotional", "Most Emotional Moments",
        "Ten scenes where a character becomes a legend: the impossible arrival, the defiant punch, the last stand "
        "everyone saw coming and nobody was ready for. Shounen giants, seinen sacrifices and one hero whose "
        "greatest act of courage involves no fighting at all.",
        'Heroism is only half the story — the other half is what it costs. Continue with the '
        '<a href="/scenes/emotional/">Most Emotional Moments</a>, where several of these same series return '
        'to collect the bill.')
    scenes_collection(
        "emotional", "Most Emotional Moments", SCENES_EMOTIONAL, "heroic", "Most Heroic Moments",
        "Ten scenes that emptied tissue boxes across four decades: goodbyes said too late, letters read after "
        "everything, and one funeral hiding in a first episode. These are the moments fans mean when they say "
        "anime made them feel something no other medium has.",
        'Dried your eyes? The <a href="/scenes/heroic/">Most Heroic Moments</a> collection is the other half of '
        'the legend — the stands and sacrifices that made these goodbyes matter.')


# Legendary episodes — AniMint editorial picks, in the spirit of the scenes
# lists. AniList (the site's data source since 4 Dec 2026) publishes no
# per-episode fan scores, so this page is honestly editorial: no numbers
# dressed up as fan data, just the episodes fans keep naming as perfect,
# with the episode number/title (facts) and why each one lands.
EPISODES = [
    {"ep": "Episode 19, “Hinokami”", "anime": "Demon Slayer: Kimetsu no Yaiba", "id": 38000, "cat": "The Breakthrough",
     "text": "The episode that turned a popular series into a phenomenon. A remembered family ritual becomes a "
             "burning sword form in the same minute a sister's blood ignites — and the final sequence, scored and "
             "animated like a film, is still the franchise's calling card years later."},
    {"ep": "Episode 54 (Season 3, Episode 17), “Hero”", "anime": "Attack on Titan", "id": 38524, "cat": "The Sacrifice",
     "text": "Two impossible stands interlock: a commander leading a suicide charge he has honestly priced, and a "
             "boy crawling out of the smoke of his own defeat to finish a fight nobody else could. Fans still "
             "argue about which half is greater; the episode refuses to choose."},
    {"ep": "Episode 131, “Anger × and × Light”", "anime": "Hunter x Hunter (2011)", "id": 11061, "cat": "The Transformation",
     "text": "A child's grief curdles into the most frightening power-up in shounen history — one that costs him "
             "everything the power was for. The animation drops its colour and its mercy at the same time. It is "
             "the Chimera Ant arc's darkest hour, and its most unforgettable."},
    {"ep": "Episode 23, “Open the Steins Gate”", "anime": "Steins;Gate", "id": 9253, "cat": "The Payoff",
     "text": "Twenty-two episodes of timelines, failures and one man remembering every loop alone — all of it "
             "cashed in a single episode where the plan, the confession and the phone call finally line up. Time-"
             "travel stories live or die on their payoff; this is the one they are all measured against."},
    {"ep": "Episode 64, “Journey's End”", "anime": "Fullmetal Alchemist: Brotherhood", "id": 5114, "cat": "The Finale",
     "text": "A finale that chooses a quiet exchange over a final explosion: the hero gives up the power that "
             "defined him to pay for what matters more, and the series ends by trusting you to feel the size of "
             "it. The gold standard for sticking a landing."},
    {"ep": "Episode 22, “Spring Wind”", "anime": "Your Lie in April", "id": 23273, "cat": "The Letter",
     "text": "The performance the whole series built toward — and then a letter, read after everything, that "
             "reframes every episode before it. Fans plan rewatches around steeling themselves for this one. The "
             "show warned you fairly; it will not help."},
    {"ep": "Episode 18, “The Ends of the Earth”", "anime": "Clannad: After Story", "id": 4181, "cat": "The Reconciliation",
     "text": "A train trip, a field of flowers, and a little girl repeating what her grandmother told her about "
             "the father who was never there. The scene at its centre turned Clannad from a sad show into the "
             "standard every tearjerker since is measured against."},
    {"ep": "Episode 25 (R2 Finale), “Re;”", "anime": "Code Geass: Lelouch of the Rebellion R2", "id": 2904, "cat": "The Requiem",
     "text": "The plan completes, the mask is understood a moment too late, and a sister's hands shake. Whatever "
             "you think its anti-hero deserved, the final movement is engineered to make you feel all of it at "
             "once — a villain's exit staged as a martyr's, with both readings true."},
    {"ep": "Episode 24 (Season 2 Finale), “Home”", "anime": "Vinland Saga (Season 2)", "id": 49387, "cat": "The Harder Courage",
     "text": "After a life of revenge and a second life of atonement, the hero stands unarmed before a hundred "
             "armed men and refuses the only language he used to speak. No punch, no power-up — the bravest "
             "finale on this list is the one with no fighting in it."},
    {"ep": "Episode 26, “The Real Folk Blues (Part 2)”", "anime": "Cowboy Bebop", "id": 1, "cat": "The Goodbye",
     "text": "A bounty hunter walks up the stairs of his past one last time, and the show that defined cool "
             "ends on a star going out. 'You're gonna carry that weight' — twenty-five years later, the whole "
             "medium is still carrying this finale."},
]


def legendary_episodes_page():
    ld = crumb_ld("Legendary Episodes", "/top-episodes/")
    items = itemlist_ld("Legendary Anime Episodes",
                        [(f"{e['ep']} — {e['anime']}", f"/anime/?id={e['id']}") for e in EPISODES])
    entries = ""
    for e in EPISODES:
        entries += f"""<article class="scene">
      <div class="scene-poster" data-poster-for="{e['id']}"></div>
      <div class="scene-body">
        <h3>{esc(e['ep'])}</h3>
        <div class="scene-meta"><span class="tag on">{esc(e['cat'])}</span>
          <span class="muted small"><a href="/anime/?id={e['id']}">{esc(e['anime'])}</a></span></div>
        <p>{esc(e['text'])}</p>
        <p style="margin:0"><a href="/anime/?id={e['id']}">Open the {esc(e['anime'])} title page →</a></p>
      </div>
    </article>\n"""
    body = f"""
<main>
  <div class="wrap">
    <section data-reveal class="block">
      <h1>Legendary Anime Episodes</h1>
      <p class="muted" style="max-width:46em">Whole series get ranked everywhere — but every fan also carries a
      shortlist of single episodes they would call perfect: the finales, the turning points, the twenty-four
      minutes a whole fandom still talks about. These are AniMint's editorial picks — chosen by us, argued
      about by everyone. No scores, no scanner: just the episodes, where to find them, and why they land.</p>
      <p class="muted small">An honesty note: this list used to be a live scan of per-episode fan scores.
      AniMint's data now comes from AniList, which does not publish episode scores — so rather than invent
      numbers, the page is now a curated list, labelled as what it is.</p>
      <div class="scene-list">
{entries}      </div>
    </section>
    {adslot("page-bottom")}
    <section data-reveal class="block article">
      <h2>Why single episodes spike</h2>
      <p>A series score is an average of everything; a legendary episode is a spike of feeling. The episodes on
      this list are almost never the quiet ones — they are the payoff episodes: the fight the season promised,
      the confession ten episodes earned, the finale that stuck the landing. If one catches your eye, its
      series is on the <a href="/top/">all-time chart</a> — and its biggest single scene is probably in our
      <a href="/scenes/">legendary scenes</a> lists.</p>
    </section>
  </div>
</main>"""
    PAGES.append(page("/top-episodes/", "/top/", "Legendary Anime Episodes Fans Call Perfect | AniMint",
                      "AniMint's legendary episodes: the single anime episodes fans call perfect — finales, turning points and payoffs a whole fandom still talks about.", body, [ld, items]))


def openings_page():
    items = itemlist_ld("Legendary Anime Openings",
                        [(f"{o['song']} — {o['anime']}", f"/anime/?id={o['id']}") for o in OPENINGS])
    crumb = crumb_ld("Legendary Openings", "/openings/")
    entries = ""
    for o in OPENINGS:
        entries += f"""<article class="scene">
      <div class="scene-poster" data-poster-for="{o['id']}"></div>
      <div class="scene-body">
        <h3>“{esc(o['song'])}” — {esc(o['artist'])}</h3>
        <div class="scene-meta"><span class="tag on">{o['year']}</span>
          <span class="muted small">Opening theme of <a href="/anime/?id={o['id']}">{esc(o['anime'])}</a></span></div>
        <p>{esc(o['text'])}</p>
        <p style="margin:0"><a href="/anime/?id={o['id']}">Open the {esc(o['anime'])} title page →</a></p>
      </div>
    </article>\n"""
    body = f"""
<main>
  <div class="wrap">
    <section data-reveal class="block">
      <h1>Legendary Anime Openings</h1>
      <p class="muted" style="max-width:46em">Ninety seconds, once a week, for years — the opening theme is the
      part of an anime fans hear more than any scene in it. These twelve defined their series: the songs a whole
      generation can sing from the first bar. Song titles and artists only — the music itself lives with its
      creators and your streaming service of choice.</p>
      <div class="scene-list">
{entries}      </div>
    </section>
    {adslot("page-bottom")}
    <section data-reveal class="block article">
      <h2>The other ninety seconds</h2>
      <p>Openings get the glory, but plenty of endings are just as beloved — and the scenes between them matter
      most of all. Continue with the <a href="/scenes/">legendary scenes</a> collections: the
      <a href="/scenes/heroic/">most heroic</a> and <a href="/scenes/emotional/">most emotional</a> moments in
      the medium, or see the whole episodes fans call perfect on the
      <a href="/top-episodes/">legendary episodes</a> page.</p>
    </section>
  </div>
</main>"""
    PAGES.append(page("/openings/", "/scenes/", "Legendary Anime Openings — Iconic Theme Songs | AniMint",
                      "The legendary anime opening songs: Tank!, Gurenge, A Cruel Angel's Thesis and more — the artists behind them and why each theme defined its series. AniMint.", body, [crumb, items]))


GENRES = [
    (1, "action", "Action", "Fights with consequences, heroes with everything on the line.",
     "Action is anime's loudest genre — hand-to-hand duels, military campaigns, superpowered showdowns. The best action anime pairs spectacle with stakes: a fight matters because of what the characters stand to lose. This chart ranks action anime by fan score, live from AniList."),
    (2, "adventure", "Adventure", "Journeys, quests and worlds bigger than the map.",
     "Adventure anime is about the road: a crew, a goal on the horizon, and a world that keeps getting stranger. Long-running adventure series are the backbone of anime fandom. This chart ranks adventure anime by fan score, live from AniList."),
    (4, "comedy", "Comedy", "School chaos, deadpan aliens and jokes per minute.",
     "Comedy anime ranges from gentle schoolyard slice-of-life humour to full absurdism. It is the genre fans reach for after a heavy day — and the hardest to dub well, which is why subbed comedy has such a devoted following. Ranked by fan score, live."),
    (8, "drama", "Drama", "Stories that stay with you long after the credits.",
     "Drama anime deals in grief, ambition, family and second chances. These are the shows that make 'anime made me cry' lists year after year. This chart ranks drama anime by fan score, live from AniList."),
    (10, "fantasy", "Fantasy", "Magic systems, ancient worlds and slow-burn quests.",
     "Fantasy anime builds whole worlds — magic with rules, histories with weight. From cozy travelling mages to dark dungeon crawls, it is the genre of the moment. Ranked by fan score, live from AniList."),
    (22, "romance", "Romance", "Slow burns, first loves and earned confessions.",
     "Romance anime does the slow burn better than any medium: seasons of glances before a single confession. Whether schoolyard or adult workplace, these are the highest-rated love stories in anime, ranked live by fan score."),
    (24, "sci-fi", "Sci-Fi", "Time travel, mecha and questions about what makes us human.",
     "Sci-fi anime asks the big questions — time loops, artificial minds, humanity among the stars — and dresses them in mecha and neon. This chart ranks sci-fi anime by fan score, live from AniList."),
    (36, "slice-of-life", "Slice of Life", "Quiet days, warm friendships, zero world-ending stakes.",
     "Slice of life is anime at its gentlest: club activities, part-time jobs, small towns and smaller worries. Fans call it 'healing anime' for a reason. Ranked by fan score, live from AniList."),
]

# The rest of AniList's genre shelf: same page shape, no dedicated art yet.
MORE_GENRES = [
    (0, "horror", "Horror", "Dread, curses and things that should stay buried.",
     "Horror anime trades cheap jump scares for slow dread: cursed villages, haunted schools, monsters wearing human faces. It is a small genre with an outsized cult following. This chart ranks horror anime by fan score, live from AniList."),
    (0, "mecha", "Mecha", "Giant robots, heavier questions.",
     "Mecha is where anime keeps its biggest machines and some of its biggest ideas — war, evolution, what a pilot owes the cockpit. From 1979's Gundam onward, the genre keeps reinventing itself. Ranked by fan score, live from AniList."),
    (0, "music", "Music", "Bands, idols and the long road to the stage.",
     "Music anime follows the practice-room grind behind the performance: school bands, idol hopefuls, classical prodigies. The concerts are animated, the calluses are real. This chart ranks music anime by fan score, live from AniList."),
    (0, "mystery", "Mystery", "Locked rooms, unreliable witnesses, one careful detective.",
     "Mystery anime is built on the fair-play clue: everything you need is on screen before the reveal. Detectives, cold cases and small-town secrets dominate the shelf. Ranked by fan score, live from AniList."),
    (0, "psychological", "Psychological", "Mind games where the battlefield is the self.",
     "Psychological anime turns inward: identity, memory, obsession and the stories people tell themselves to survive. Expect unreliable narrators and endings you will argue about. Ranked by fan score, live from AniList."),
    (0, "sports", "Sports", "Training arcs, rivalries and one last match point.",
     "Sports anime is shonen structure in a jersey: the underdog team, the genius rival, the tournament that takes a whole season. Even fans who skip real sport get hooked. This chart ranks sports anime by fan score, live from AniList."),
    (0, "supernatural", "Supernatural", "Ghosts, gods and bargains with fine print.",
     "Supernatural anime puts the unexplainable inside everyday life — a spirit at the bus stop, a god running a convenience store, a curse with paperwork. Ranked by fan score, live from AniList."),
    (0, "thriller", "Thriller", "Cat-and-mouse stories that refuse to blink.",
     "Thriller anime runs on tension: killers with notebooks, heists inside dreams, detectives one step behind. It overlaps mystery and psychological, but the pulse is faster here. Ranked by fan score, live from AniList."),
    (0, "mahou-shoujo", "Mahou Shoujo", "Magical girls, real costs.",
     "Mahou shoujo — magical girl anime — runs from sunny 90s classics to modern series that ask what the transformation really costs. Frills on the surface, some of the medium's bravest writing underneath. Ranked by fan score, live from AniList."),
]

ALL_GENRES = GENRES + MORE_GENRES
ART_GENRE_SLUGS = {s for _, s, _, _, _ in GENRES}


# One truthful appeal phrase per genre, woven into each genre page's meta
# description so the 17 genre descriptions read distinctly (not template
# duplicates that differ only by the genre word).
GENRE_DESCRIPTORS = {
    "action": "high-energy battles and heroic showdowns",
    "adventure": "epic journeys and worlds bigger than the map",
    "comedy": "school chaos, deadpan gags and jokes per minute",
    "drama": "grief, ambition and stories that stay with you",
    "fantasy": "magic systems, ancient worlds and slow-burn quests",
    "horror": "slow dread, curses and things that stay buried",
    "mahou-shoujo": "magical girls facing the real cost of power",
    "mecha": "giant robots carrying even bigger questions",
    "music": "bands, idols and the grind behind the stage",
    "mystery": "locked rooms, fair-play clues and careful detectives",
    "psychological": "mind games where the battlefield is the self",
    "romance": "slow burns, first loves and earned confessions",
    "sci-fi": "time travel, mecha and what makes us human",
    "slice-of-life": "quiet days and warm, low-stakes friendships",
    "sports": "training arcs, rivalries and one last match point",
    "supernatural": "ghosts, gods and bargains with fine print",
    "thriller": "cat-and-mouse tension that refuses to blink",
}


def genre_pages():
    glinks = " · ".join(f'<a href="/genre/{s}/">{n}</a>' for _, s, n, _, _ in ALL_GENRES)
    for gid, slug, name, tagline, blurb in ALL_GENRES:
        ld = {
            "@context": "https://schema.org", "@type": "BreadcrumbList",
            "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": "AniMint", "item": BASE + "/"},
                {"@type": "ListItem", "position": 2, "name": f"Best {name} Anime", "item": f"{BASE}/genre/{slug}/"},
            ],
        }
        art = (f'<img class="genre-art" src="/assets/img/genre-{slug}.jpg?v=20261208p2" width="1600" height="700" loading="lazy" '
               f'alt="Original {name} anime-style illustration, made for AniMint">') if slug in ART_GENRE_SLUGS else ""
        body = f"""
<main data-page="genre" data-genre-name="{name}">
  <div class="wrap">
    <section data-reveal class="block">
      <h1>Best {name} Anime</h1>
      <p class="muted" style="max-width:46em">{esc(tagline)}</p>
      {art}
      <div class="chiptabs" role="group" aria-label="Format">
        <button data-genre-format="" aria-pressed="true">All formats</button>
        <button data-genre-format="tv" aria-pressed="false">TV series</button>
        <button data-genre-format="movie" aria-pressed="false">Movies</button>
        <button data-genre-format="ova" aria-pressed="false">OVA &amp; specials</button>
      </div>
      <div id="genre-grid"></div>
    </section>
    {adslot("page-bottom")}
    <section data-reveal class="block article">
      <h2>About {name} anime</h2>
      <p>{esc(blurb)}</p>
      <p>Want the chart to bend to your taste instead? Combine {name} with up to two more genres in the
      <a href="/finder/">Recommendation Finder</a>, or check what {name} fans are watching this week on the
      <a href="/season/">seasonal chart</a>.</p>
      <h2>Browse other genres</h2>
      <p>{glinks}</p>
    </section>
  </div>
</main>"""
        PAGES.append(page(f"/genre/{slug}/", "", f"Best {name} Anime — Top Rated | AniMint",
                          f"Best {name} anime ranked by fan score — {GENRE_DESCRIPTORS[slug]}. Top series and movies with full title pages, live from AniList.", body, ld))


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
    <section data-reveal class="block">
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
          <p>What an AniList score really means, why 7 is average, how a score differs from popularity, and what age ratings actually allow.</p></a></div>
      </div>
    </section>
    <section data-reveal class="block">
      <h2>Lists &amp; legends</h2>
      <p class="muted" style="max-width:46em">Not guides, exactly — the hall-of-fame lists fans come back to:
      the scenes that defined heroism and heartbreak, the single episodes rated above all others, and the opening
      songs nobody skips.</p>
      <div class="guide-grid">
        <div class="fcard"><a href="/scenes/"><h3>Legendary Scenes</h3>
          <p>The most heroic moments and the most emotional moments in anime — twenty scenes, written up spoiler-light.</p></a></div>
        <div class="fcard"><a href="/top-episodes/"><h3>Legendary Episodes</h3>
          <p>The single episodes fans call perfect — finales, turning points and payoffs, picked by our editors.</p></a></div>
        <div class="fcard"><a href="/openings/"><h3>Legendary Openings</h3>
          <p>Twelve opening themes that defined their series — song, artist and the story behind each one.</p></a></div>
      </div>
    </section>
    {adslot("page-bottom")}
    <section data-reveal class="block">
      <h2>Browse by genre</h2>
      <div class="guide-grid">
        {''.join(f'<div class="fcard"><a href="/genre/{s}/"><img class="card-art" src="/assets/img/genre-{s}.jpg?v=20261208p2" width="1600" height="700" loading="lazy" alt="Original {n} anime-style illustration, made for AniMint"><h3>Best {n} Anime</h3><p>{esc(t)}</p></a></div>' for _, s, n, t, _ in GENRES)}
      </div>
      <p>More genres: {''.join(f'<a href="/genre/{s}/">Best {n} Anime</a> · ' for _, s, n, _, _ in MORE_GENRES)[:-3]}</p>
    </section>
  </div>
</main>"""
    PAGES.append(page("/guides/", "/guides/", "Anime Guides — Seasons, Watch Orders & Starters | AniMint",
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
    <section data-reveal class="block">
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
    {adslot("page-bottom")}
  </div>
</main>"""
    PAGES.append(page("/guides/anime-seasons-explained/", "/guides/", "Anime Seasons, Explained — What Is a Cour? | AniMint",
                      "How anime seasons work: the four Japanese broadcast seasons, what a cour is, why shows have 12 episodes, and how to follow a season without drowning.", body, faq_ld(faqs)))


def guide_watch_order():
    faqs = [
        ("What is the difference between release order and story order?",
         "Release order is the order the shows and movies actually came out. Story (chronological) order rearranges them by when events happen inside the fiction. For almost every franchise, release order is the safer first watch: it is the order the creators revealed information in."),
        ("What is filler, and can I skip it?",
         "Filler is anime-original material made while the manga was still being written — episodes that do not adapt the source. Long-running shows can be 20–40% filler. Skipping pure filler arcs is safe for the main story, though some fans love the breathing room it gives the cast."),
        ("How does AniMint build a watch order?",
         "Every AniMint title page reads the franchise's relation data from AniList — prequels, sequels, side stories and spin-offs — and lines the main story up in order, with you-are-here marked, so you always know what comes before and after the title you are looking at."),
        ("Do movies count in the watch order?",
         "Sometimes. Some films are side stories you can watch any time; others (especially recent ones) are canon sequels that continue the TV story. AniMint's chains show movies in the main line when AniList lists them as prequel or sequel, and as side stories otherwise."),
    ]
    body = f"""
<main>
  <div class="wrap article">
    <section data-reveal class="block">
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
      section built from AniList's relation data: prequels above, the title you are viewing marked in the middle,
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
    {adslot("page-bottom")}
  </div>
</main>"""
    PAGES.append(page("/guides/watch-order-explained/", "/guides/", "Watch Orders Explained — Release vs Story Order | AniMint",
                      "How anime watch orders work: release order vs story order, what filler is, and how AniMint builds franchise watch-order chains from AniList data.", body, faq_ld(faqs)))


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
    <section data-reveal class="block">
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
    {adslot("page-bottom")}
  </div>
</main>"""
    PAGES.append(page("/guides/new-to-anime/", "/guides/", "New to Anime? Best Starter Anime by Taste | AniMint",
                      "The best anime for beginners, matched to your taste: thrillers, adventures, dark action, emotional stories and comedies that hook new fans fast.", body, faq_ld(faqs)))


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
    <section data-reveal class="block">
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
    {adslot("page-bottom")}
  </div>
</main>"""
    PAGES.append(page("/guides/anime-movies-vs-series/", "/guides/", "Anime Movies vs Series — Where Should You Start? | AniMint",
                      "Anime movies or series first? AniMint compares commitment, story payoff and canon — plus the standalone films and short series that make a perfect first watch.", body, faq_ld(faqs)))


def guide_ratings_scores():
    faqs = [
        ("What is a good AniList score?",
         "AniList scores run from 0 to 100; AniMint shows them divided by 10, so read them like this: 8.5 and up is elite, 8.0–8.4 is strong, 7.5–7.9 is solid, 7.0–7.4 is decent with caveats, and below 7 is niche or flawed. Because the people scoring a show are mostly fans who chose to watch it, scores skew generous — a 7 is closer to 'average' than to 'bad'."),
        ("Why do sequels score higher than first seasons?",
         "Audience filtering. Viewers who disliked season one rarely watch — or score — season two, so later seasons are rated almost entirely by surviving fans. A sequel's higher score does not necessarily mean it is better; compare first seasons against first seasons for a fair fight."),
        ("What is the difference between score and popularity?",
         "Score is how highly the people who rated a show rated it. Popularity is how many AniList users track the show at all — its cultural footprint. A title can sit near the top of popularity with a middling score: watched by everyone, argued about by everyone. The two numbers answer different questions."),
        ("How does AniMint handle adult titles?",
         "AniList flags titles with adult (18+) content. AniMint keeps flagged titles out of every chart, search result and finder result, and if you land on one's title page directly, its facts carry an 'Adults (18+)' audience note so you can judge for yourself and your household. The flag describes content, never quality."),
        ("Can I trust the score of a brand-new show?",
         "Carefully. Early scores rest on few voters, and they swing as episodes land and hype settles. Use the tracker count as a sample-size clue: a score backed by a few hundred trackers is a rumour, one backed by a few hundred thousand is a census. For airing shows, treat the score as a weather report, not a verdict; AniMint's seasonal chart re-ranks live as the numbers move."),
    ]
    body = f"""
<main>
  <div class="wrap article">
    <section data-reveal class="block">
      <h1>Understanding Ratings &amp; Scores</h1>
      <p>Every anime page on the internet waves a number at you — 8.71, 45,000 trackers, 3,200 favourites — and
      treats it as self-explanatory. It is not. Scores are genuinely useful once you know how they are built, where
      they bend, and which of the different numbers on a page is actually answering your question.</p>
      <h2>How the AniList score is built</h2>
      <p>AniList users score shows on a 0–100 scale (many use a 10-point scale that AniList converts), and the
      number AniMint shows is the average of those scores, divided by 10 — so an AniList 87 appears here as 8.7.
      Two consequences follow. First, the score measures the opinion of people who chose this show — a self-selected
      fan audience, not the general public. Second, sample size matters: a score backed by a few hundred trackers
      is a rumour; one backed by a few hundred thousand is a census.</p>
      <h2>Why everything scores between 6.5 and 8.5</h2>
      <p>Because fans rate what they finished, and people rarely finish shows they hate, the practical scale is
      compressed. Read the number like this: <strong>8.5+</strong> elite · <strong>8.0–8.4</strong> strong ·
      <strong>7.5–7.9</strong> solid · <strong>7.0–7.4</strong> decent, with caveats · <strong>below 7</strong> —
      loved by a niche or genuinely flawed. A 7.2 is not a failing grade; it is the middle of the pack wearing a
      scary costume. This is also why AniMint's <a href="/finder/">finder</a> treats 8+ as its “elite” filter.</p>
      <h2>Three numbers, three questions</h2>
      <ul>
        <li><strong>Score</strong> — “How good did its watchers think it was?”</li>
        <li><strong>Popularity (trackers)</strong> — “How many AniList users have it on their list at all?” Cultural footprint, not quality.</li>
        <li><strong>Favourites</strong> — “How devoted is the fandom?” Tracking a show is one click; calling it a personal favourite is a statement. Favourites are the stronger devotion signal.</li>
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
      <h2>Content flags are a different thing entirely</h2>
      <p>Separately from scores, AniList flags titles whose content is aimed at adults (18+). The flag describes
      content suitability, never quality — it covers a huge range from gritty war stories to crude comedies.
      AniMint keeps flagged titles out of its charts and search results, and marks the flag in a title's facts
      when you land on its page directly, so the choice stays yours.</p>
      <h2>Common questions</h2>
      {faq_html(faqs)}
    </section>
    {adslot("page-bottom")}
  </div>
</main>"""
    PAGES.append(page("/guides/understanding-ratings-scores/", "/guides/", "Understanding Anime Ratings & Scores — AniMint",
                      "What an AniList score really means, why 7 is average, how score differs from popularity, and how adult-content flags work. AniMint guide.", body, faq_ld(faqs)))


def about_page():
    body = f"""
<main>
  <div class="wrap article">
    <section data-reveal class="block">
      <h1>About AniMint</h1>
      <p>AniMint is a free fan hub built for one job: helping anime fans decide what to watch and keep track of the
      season — without accounts, clutter or piracy. It brings together the things fans actually look up every week:
      the seasonal chart, the weekly airing schedule with episode countdowns, all-time top charts, franchise watch
      orders, a recommendation finder and a just-for-fun quiz. It also charts the top manga, profiles the most-loved
      characters with their voice actors and appearances, keeps a seasonal archive back to 1970, and digs up
      hidden-gem anime that scored highly with almost nobody watching. It now also tracks what is trending
      this week and next season's most anticipated shows, and lets you keep a personal watchlist with no
      sign-up at all — your list is stored only in your own browser. It also keeps the legendary-scenes lists
      fans argue about — the most heroic and most emotional moments in the medium — a hall-of-fame list of
      legendary single episodes, and a hall of fame for the greatest opening songs.</p>
      <h2>Where the data comes from</h2>
      <p>All show data — titles, scores, episode counts, schedules, artwork and relations — is loaded live in your
      browser from <a href="https://anilist.co" target="_blank" rel="noopener">AniList</a> through its free API.
      AniMint stores no anime database of its own, which is why the charts are always current. Because AniList is a free
      service, a section may occasionally ask you to retry — that is the honest trade for data that is never stale.
      (AniMint launched on the Jikan/MyAnimeList API; it moved to AniList in December 2026 because the old API
      is unreachable from parts of the world, including Pakistan.)</p>
      <h2>The legal line</h2>
      <p>AniMint does not host, stream, or link to pirated episodes or downloads — full stop. Title pages show the
      official streaming services listed by AniList, and for completely free legal watching we point you to
      <a href="https://dreamlandhd.pages.dev" target="_blank" rel="noopener">Dreamland</a>, a sister site of public-domain
      and Creative Commons titles.</p>
      <h2>Part of a small fleet</h2>
      <p>AniMint is made by the same person behind ScholarPath, Playpocket, Dreamland and the WebMint tool hub —
      free websites, no sign-ups, supported by light advertising.</p>
    </section>
  </div>
</main>"""
    PAGES.append(page("/about/", "", "About AniMint — The Free Anime Fan Hub",
                      "About AniMint: a free fan-made anime hub for seasonal charts, airing schedules, countdowns, watch orders and recommendations, with live AniList data.", body))


def privacy_page():
    body = f"""
<main>
  <div class="wrap article">
    <section data-reveal class="block">
      <h1>Privacy Policy</h1>
      <p><strong>The short version:</strong> AniMint has no accounts and collects no personal data. We cannot see what
      you search for or watch.</p>
      <h2>What happens in your browser</h2>
      <p>Anime data is fetched directly from the AniList API (graphql.anilist.co) by your browser. To keep the site fast and
      stay within that free API's limits, results are cached briefly in your browser's session storage and cleared when
      you close the tab. Nothing about your browsing on AniMint is sent to us — there is no AniMint server receiving it.</p>
      <h2>Advertising</h2>
      <p>AniMint is supported by advertising served by Adsterra. Ad networks may use cookies to measure and personalise
      ads, governed by their own privacy policies. Ad slots on AniMint are clearly labelled “Advertisement”.</p>
      <h2>External links</h2>
      <p>Title pages link to AniList and to official streaming services; those sites have their own privacy policies.</p>
      <h2>Changes</h2>
      <p>If this policy changes, the new version will be published on this page. Last updated: 4 December 2026.</p>
    </section>
  </div>
</main>"""
    PAGES.append(page("/privacy/", "", "Privacy Policy — AniMint",
                      "AniMint privacy policy: no accounts, no personal data collected, browser-side caching only, and how advertising cookies work on the site.", body))


def not_found():
    html = head("Page Not Found — AniMint", "That page wandered off. Head back to the seasonal chart.", "/404.html", robots="noindex, follow", canonical=False)
    html += header("")
    html += f"""
<main>
  <div class="wrap">
    <section data-reveal class="block" style="text-align:center;padding:70px 0">
      <img class="mascot-404" src="/assets/img/mascot.png?v=20261208p2" width="512" height="512" alt="AniMint mascot — original anime girl with violet hair and mint-green eyes">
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
<path d="M32 11 L52 53 L42 53 L32 30.5 L22 53 L12 53 Z" fill="#ffffff"/>
<rect x="24" y="41" width="16" height="5.5" rx="1" fill="#3DFF9C"/>
</svg>
'''
    with open(os.path.join(ROOT, "favicon.svg"), "w", encoding="utf-8") as f:
        f.write(favicon)
    with open(os.path.join(ROOT, "robots.txt"), "w", encoding="utf-8") as f:
        f.write(f"User-agent: *\nAllow: /\n\nSitemap: {BASE}/sitemap.xml\n")
    with open(os.path.join(ROOT, INDEXNOW_KEY + ".txt"), "w", encoding="utf-8") as f:
        f.write(INDEXNOW_KEY)
    with open(os.path.join(ROOT, "_headers"), "w", encoding="utf-8") as f:
        f.write("/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: SAMEORIGIN\n\n/assets/*\n  Cache-Control: public, max-age=86400\n")
    urls = ["/", "/season/", "/top/", "/movies/", "/schedule/", "/finder/", "/quiz/", "/search/", "/anime/",
            "/scenes/", "/scenes/heroic/", "/scenes/emotional/", "/top-episodes/", "/openings/",
            "/manga/", "/manga/title/", "/characters/", "/character/", "/archive/", "/gems/",
            "/trending/", "/upcoming/", "/mylist/", "/watchlist/",
            "/guides/", "/guides/anime-seasons-explained/", "/guides/watch-order-explained/", "/guides/new-to-anime/",
            "/guides/anime-movies-vs-series/", "/guides/understanding-ratings-scores/",
            "/about/", "/privacy/"] + [f"/genre/{s}/" for _, s, _, _, _ in ALL_GENRES]
    items = "".join(
        f"  <url><loc>{BASE}{u}</loc><lastmod>{LASTMOD}</lastmod></url>\n" for u in urls)
    with open(os.path.join(ROOT, "sitemap.xml"), "w", encoding="utf-8") as f:
        f.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + items + "</urlset>\n")
    return urls


def main():
    home(); season_page(); top_page(); movies_page(); schedule_page(); finder_page(); quiz_page()
    search_page(); anime_page(); manga_page(); manga_title_page(); characters_page()
    character_page(); archive_page(); gems_page(); trending_page(); upcoming_page(); mylist_page(); watchlist_page()
    scenes_pages(); legendary_episodes_page()
    openings_page(); genre_pages(); guides_index()
    guide_seasons(); guide_watch_order(); guide_new(); guide_movies_vs_series()
    guide_ratings_scores(); about_page(); privacy_page()
    not_found()
    urls = static_files()
    print(f"AniMint built: {len(PAGES)} pages + 404, sitemap {len(urls)} URLs")


if __name__ == "__main__":
    main()
