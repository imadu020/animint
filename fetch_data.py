#!/usr/bin/env python3
"""AniMint — build-time chart data pipeline.

AniMint's pages were designed around LIVE AniList GraphQL calls from the
visitor's browser. That leaves every chart blank whenever AniList is slow,
rate-limited or unreachable (and AniList blocks datacenter IPs outright, so
the data can never be baked from AniList here). Kitsu's API mirrors the
same catalogue, IS reachable from the build machine, and carries the
AniList + MyAnimeList id mappings for nearly every title — so this script
bakes AniList-shaped chart payloads from Kitsu at build time and ships
them as static JSON under assets/data/. The browser renders the snapshot
instantly and refreshes from live AniList in the background (see
chartLoad() in assets/js/app.js); a failed live call can no longer blank
a page that has a snapshot.

Run before build.py whenever the snapshot should refresh:

    python3 fetch_data.py

Output payloads keep the exact shape the site's renderers already consume
(GraphQL `data` envelopes: {"Page": {"pageInfo": ..., "media": [RAW]}}),
with RAW in AniList's field shape (id = AniList id when Kitsu has the
mapping, idMal = MyAnimeList id), so normMedia() and every card renderer
work unchanged. Data credit: Kitsu (snapshot) + AniList (live refresh).
"""
import json, os, sys, time, urllib.request, urllib.parse, urllib.error
from datetime import date

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, "assets", "data")
API = "https://kitsu.io/api/edge"
TODAY = date.today()
UA = {"User-Agent": "AniMint snapshot builder (animint.pages.dev)", "Accept": "application/vnd.api+json"}

# AniList genre names the site displays; Kitsu category title -> AniList name.
GENRE_MAP = {
    "Action": "Action", "Adventure": "Adventure", "Comedy": "Comedy",
    "Drama": "Drama", "Fantasy": "Fantasy", "Horror": "Horror",
    "Mecha": "Mecha", "Music": "Music", "Mystery": "Mystery",
    "Psychological": "Psychological", "Romance": "Romance",
    "Science Fiction": "Sci-Fi", "Slice of Life": "Slice of Life",
    "Sports": "Sports", "Supernatural": "Supernatural",
    "Thriller": "Thriller", "Magical Girl": "Mahou Shoujo",
    "Ecchi": "Ecchi",
}
# Site genre slug -> Kitsu category slug.
GENRE_SLUGS = [
    ("action", "action"), ("adventure", "adventure"), ("comedy", "comedy"),
    ("drama", "drama"), ("fantasy", "fantasy"), ("horror", "horror"),
    ("mecha", "mecha"), ("music", "music"), ("mystery", "mystery"),
    ("psychological", "psychological"), ("romance", "romance"),
    ("sci-fi", "science-fiction"), ("slice-of-life", "slice-of-life"),
    ("sports", "sports"), ("supernatural", "supernatural"),
    ("thriller", "thriller"), ("mahou-shoujo", "magical-girl"),
]
# Manga genre select (build.py FINDER_GENRES) minus Avant Garde, which has
# no Kitsu category; that one selection keeps the live-only path.
MANGA_GENRES = [
    ("Action", "action"), ("Adventure", "adventure"), ("Comedy", "comedy"),
    ("Drama", "drama"), ("Fantasy", "fantasy"), ("Horror", "horror"),
    ("Mystery", "mystery"), ("Romance", "romance"), ("Sci-Fi", "science-fiction"),
    ("Slice of Life", "slice-of-life"), ("Sports", "sports"),
    ("Supernatural", "supernatural"), ("Thriller", "thriller"),
    ("Psychological", "psychological"),
]
ANIME_FMT = {"TV": "TV", "movie": "MOVIE", "OVA": "OVA", "ONA": "ONA",
             "special": "SPECIAL", "music": "MUSIC"}
MANGA_FMT = {"manga": "MANGA", "manhwa": "MANGA", "manhua": "MANGA",
             "doujin": "MANGA", "oel": "MANGA", "novel": "NOVEL",
             "one_shot": "ONE_SHOT", "oneshot": "ONE_SHOT"}
STATUS_MAP = {"current": "RELEASING", "finished": "FINISHED",
              "tba": "NOT_YET_RELEASED", "upcoming": "NOT_YET_RELEASED",
              "unreleased": "NOT_YET_RELEASED"}
# AniList season convention: Dec–Feb WINTER, Mar–May SPRING, Jun–Aug
# SUMMER, Sep–Nov FALL — and a December start belongs to the FOLLOWING
# year's WINTER (Dec 2026 is WINTER 2027), so seasonYear is the start
# year + 1 in exactly that case. (Derived from the start month in
# convert(); the season-pool membership override in main() still wins
# for chart files.)
SEASON_OF_MONTH = {1: "WINTER", 2: "WINTER", 3: "SPRING", 4: "SPRING",
                   5: "SPRING", 6: "SUMMER", 7: "SUMMER", 8: "SUMMER",
                   9: "FALL", 10: "FALL", 11: "FALL", 12: "WINTER"}
# Kitsu records whose anilist/* mapping is known-bad (verified Dec 2026:
# Kitsu maps BOTH Natsume Yuujinchou Roku and Shichi to AniList 97983, and
# BOTH Mononoke (TV) and Mononoke: Karakasa to AniList 2246; 97983 belongs
# to Roku and 2246 to Mononoke TV). For these Kitsu ids the AniList mapping
# is ignored and convert() falls back to the Kitsu id, like any unmapped
# record, instead of baking a colliding AniList id.
BAD_ANILIST_MAPPING_KITSU_IDS = {47678, 46188}  # Natsume Shichi, Mononoke: Karakasa
JUNK_TITLES = {"deleted", "delete", ""}

stats = {"requests": 0, "files": {}}


def kitsu(endpoint, params):
    """One Kitsu JSON:API request with retries. Returns parsed dict."""
    qs = urllib.parse.urlencode(params, doseq=True)
    url = f"{API}/{endpoint}?{qs}"
    last = None
    for attempt in range(4):
        try:
            stats["requests"] += 1
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:  # HTTPError, URLError, timeouts
            last = e
            time.sleep(1.5 * (attempt + 1))
    raise RuntimeError(f"Kitsu request failed after retries: {url} ({last})")


def parse_date(s):
    """'2026-12-11' -> {year, month, day}; zero/missing parts -> None."""
    if not s:
        return {"year": None, "month": None, "day": None}
    parts = (s.split("-") + ["0", "0", "0"])[:3]
    def n(x):
        try:
            v = int(x)
            return v or None
        except ValueError:
            return None
    return {"year": n(parts[0]), "month": n(parts[1]), "day": n(parts[2])}


def required_genre_for(params, kind):
    """AniList genre name for a fetch's filter[categories] slug, or None.
    Genre-chart fetches must never lose their own genre to the 6-genre
    truncation in convert()."""
    slug = (params or {}).get("filter[categories]")
    if not slug:
        return None
    if kind == "manga":
        return {s: n for n, s in MANGA_GENRES}.get(slug)
    for title, name in GENRE_MAP.items():
        if title.lower().replace(" ", "-") == slug:
            return name
    return None


def convert(rec, included, kind, required_genre=None):
    """Kitsu JSON:API record -> AniList-shaped raw media dict (or None to drop)."""
    a = rec.get("attributes") or {}
    title = (a.get("canonicalTitle") or "").strip()
    if title.lower() in JUNK_TITLES or a.get("nsfw"):
        return None
    rels = rec.get("relationships") or {}
    def linked(rtype):
        out = []
        for ref in (rels.get(rtype) or {}).get("data") or []:
            item = included.get((ref.get("type"), ref.get("id")))
            if item:
                out.append(item.get("attributes") or {})
        return out
    mal_id = anilist_id = None
    for m in linked("mappings"):
        site, ext = m.get("externalSite") or "", m.get("externalId")
        try:
            ext = int(ext)
        except (TypeError, ValueError):
            continue
        if site == f"myanimelist/{kind}":
            mal_id = ext
        elif site == f"anilist/{kind}":
            if int(rec["id"]) not in BAD_ANILIST_MAPPING_KITSU_IDS:
                anilist_id = ext
    genres, seen = [], set()
    for c in linked("categories"):
        name = GENRE_MAP.get(c.get("title") or "")
        if name and name not in seen:
            seen.add(name)
            genres.append(name)
    titles = a.get("titles") or {}
    poster = a.get("posterImage") or {}
    sd = parse_date(a.get("startDate"))
    season = SEASON_OF_MONTH.get(sd["month"]) if sd["month"] else None
    season_year = sd["year"]
    if season == "WINTER" and sd["month"] == 12 and season_year is not None:
        season_year += 1  # AniList: December premieres are next year's Winter
    rating = a.get("averageRating")
    try:
        score = int(round(float(rating))) if rating is not None else None
    except (TypeError, ValueError):
        score = None
    fmt = (ANIME_FMT if kind == "anime" else MANGA_FMT).get(a.get("subtype") or "")
    out = {
        "id": anilist_id if anilist_id is not None else int(rec["id"]),
        "type": "ANIME" if kind == "anime" else "MANGA",
        "format": fmt,
        "episodes": a.get("episodeCount"),
        "chapters": a.get("chapterCount"),
        "volumes": a.get("volumeCount"),
        "status": STATUS_MAP.get(a.get("status") or "", "FINISHED"),
        "season": season,
        "seasonYear": season_year,
        "averageScore": score,
        "popularity": a.get("userCount") or 0,
        "favourites": a.get("favoritesCount") or 0,
        "genres": _cap_genres(genres, required_genre),
        "startDate": sd,
        "title": {
            "english": titles.get("en") or None,
            "romaji": titles.get("en_jp") or title,
            "native": titles.get("ja_jp") or None,
        },
        "coverImage": {
            # Kitsu sometimes returns pre-signed S3 poster URLs that expire
            # in 15 minutes; store the unsigned media.kitsu.app equivalent.
            "large": _clean_cover(poster.get("large") or poster.get("medium") or poster.get("original") or ""),
            "medium": _clean_cover(poster.get("medium") or poster.get("small") or poster.get("large") or ""),
        },
        "description": a.get("synopsis") or "",
    }
    if mal_id is not None:
        out["idMal"] = mal_id
    out["_kitsu"] = {"id": int(rec["id"]), "slug": a.get("slug"),
                     "tba": a.get("tba"), "startRaw": a.get("startDate")}
    return out



def _clean_cover(url):
    u = url or ""
    if "X-Amz-Signature" in u:
        u = u.split("?")[0].replace(
            "kitsu-production-media.s3.us-west-002.backblazeb2.com",
            "media.kitsu.app")
    return u


def _cap_genres(genres, required_genre):
    """Cap the genre list at 6 without ever truncating away the genre the
    entry was fetched for (a genre-chart entry must list its own genre)."""
    genres = list(genres)
    if required_genre and required_genre not in genres:
        genres.append(required_genre)
    if len(genres) <= 6:
        return genres
    if required_genre:
        others = [g for g in genres if g != required_genre]
        return others[:5] + [required_genre]
    return genres[:6]


def fetch_pool(endpoint, params, want, kind):
    """Fetch up to `want` converted records (server-sorted by params' sort),
    paging 20 at a time and fetching extra pages to cover dropped records."""
    got, seen, offset = [], set(), 0
    while len(got) < want:
        p = dict(params)
        p["page[limit]"] = 20
        p["page[offset]"] = offset
        d = kitsu(endpoint, p)
        rows = d.get("data") or []
        if not rows:
            break
        included = {(i.get("type"), i.get("id")): i for i in d.get("included") or []}
        req_genre = required_genre_for(params, kind)
        for rec in rows:
            conv = convert(rec, included, kind, required_genre=req_genre)
            if conv and conv["_kitsu"]["id"] not in seen:
                seen.add(conv["_kitsu"]["id"])
                got.append(conv)
        offset += len(rows)
        total = (d.get("meta") or {}).get("count")
        if total is not None and offset >= total:
            break
        time.sleep(0.25)
    return got[:want]


def sort_key(name):
    if name == "rated":
        return lambda m: (-(m["averageScore"] or 0), -(m["popularity"] or 0))
    if name == "bypopularity":
        return lambda m: (-(m["popularity"] or 0), -(m["averageScore"] or 0))
    return lambda m: (-(m["favourites"] or 0), -(m["popularity"] or 0))  # favorites / favorite


def write(name, payload):
    path = os.path.join(OUT, name)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
    stats["files"][name] = os.path.getsize(path)
    print(f"  wrote {name} ({os.path.getsize(path)//1024} KB)")


def page_file(name, items, per_page, page_no, total_hint=None):
    """Write one chart page payload in GraphQL Page shape."""
    start = (page_no - 1) * per_page
    chunk = items[start:start + per_page]
    has_next = (start + per_page < len(items)) or (
        total_hint is not None and start + per_page < total_hint)
    clean = [{k: v for k, v in m.items() if not k.startswith("_")} for m in chunk]
    write(name, {"Page": {"pageInfo": {"hasNextPage": bool(has_next),
                                       "currentPage": page_no},
                          "media": clean}})
    return len(chunk)


def bucket(items, fmtkey):
    if fmtkey == "all":
        return items
    if fmtkey == "tv":
        return [m for m in items if m["format"] in ("TV", "TV_SHORT")]
    if fmtkey == "movie":
        return [m for m in items if m["format"] == "MOVIE"]
    return [m for m in items if m["format"] in ("OVA", "SPECIAL", "ONA")]


def current_season():
    m = TODAY.month
    # AniList convention: December is the FOLLOWING year's Winter.
    y = TODAY.year + 1 if m == 12 else TODAY.year
    return SEASON_OF_MONTH[m], y


def next_season():
    s, y = current_season()
    order = ["WINTER", "SPRING", "SUMMER", "FALL"]
    i = order.index(s)
    return (order[(i + 1) % 4], y + (1 if i == 3 else 0))


INC = "mappings,categories"


def build_search_index(out_dir=OUT):
    """Build assets/data/search-index.json: the union of distinct titles
    across every baked chart file, one record per distinct media id.
    The record `id` is the card-link id the site uses (idMal when present,
    else the AniList id). Reads the files just written, so it always
    reflects the current bake. Returns the record count."""
    records = {}

    def visit(node):
        if isinstance(node, dict):
            title = node.get("title")
            if isinstance(title, dict) and "id" in node and "coverImage" in node:
                anilist_id = node.get("id")
                mal_id = node.get("idMal")
                card_id = mal_id if mal_id is not None else anilist_id
                if card_id is not None and card_id not in records:
                    cover = (node.get("coverImage") or {}).get("large") or ""
                    records[card_id] = {
                        "id": card_id,
                        "anilistId": anilist_id,
                        "malId": mal_id,
                        "type": node.get("type"),
                        "format": node.get("format"),
                        "score": node.get("averageScore"),
                        "popularity": node.get("popularity"),
                        "cover": cover,
                        "titles": {
                            "romaji": title.get("romaji"),
                            "english": title.get("english"),
                            "native": title.get("native"),
                        },
                    }
                return
            for v in node.values():
                visit(v)
        elif isinstance(node, list):
            for v in node:
                visit(v)

    for name in sorted(os.listdir(out_dir)):
        if not name.endswith(".json") or name in ("search-index.json", "manifest.json"):
            continue
        with open(os.path.join(out_dir, name), encoding="utf-8") as f:
            visit(json.load(f))
    out = [records[k] for k in sorted(records)]
    if out_dir == OUT:
        write("search-index.json", out)
    else:
        with open(os.path.join(out_dir, "search-index.json"), "w", encoding="utf-8") as f:
            json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print(f"  search index: {len(out)} records")
    return len(out)


def main():
    os.makedirs(OUT, exist_ok=True)
    for old in os.listdir(OUT):
        if old.endswith(".json"):
            os.remove(os.path.join(OUT, old))
    cur_s, cur_y = current_season()
    nxt_s, nxt_y = next_season()
    print(f"Today {TODAY} — current season {cur_s} {cur_y}, next {nxt_s} {nxt_y}")

    # ---------- shared pools ----------
    print("Pools…")
    top_rated = fetch_pool("anime", {"sort": "-averageRating", "include": INC}, 200, "anime")
    top_pop = fetch_pool("anime", {"sort": "-userCount", "include": INC}, 100, "anime")
    top_fav = fetch_pool("anime", {"sort": "-favoritesCount", "include": INC}, 100, "anime")
    airing = fetch_pool("anime", {"sort": "-averageRating", "filter[status]": "current",
                                  "include": INC}, 100, "anime")
    season_pool = fetch_pool("anime", {"sort": "-userCount", "filter[season]": cur_s.lower(),
                                       "filter[seasonYear]": cur_y, "include": INC}, 72, "anime")
    for m in season_pool:  # Kitsu's season filter is authoritative for membership
        m["season"], m["seasonYear"] = cur_s, cur_y
    trending_pool = fetch_pool("anime", {"sort": "-userCount", "filter[status]": "current",
                                         "include": INC}, 24, "anime")
    next_pool_raw = fetch_pool("anime", {"sort": "-userCount", "filter[season]": nxt_s.lower(),
                                         "filter[seasonYear]": nxt_y, "include": INC}, 60, "anime")
    next_pool = [m for m in next_pool_raw if m["status"] == "NOT_YET_RELEASED"][:12]
    for m in next_pool:
        m["season"], m["seasonYear"] = nxt_s, nxt_y
    movies_rated = fetch_pool("anime", {"sort": "-averageRating", "filter[subtype]": "movie",
                                        "include": INC}, 75, "anime")
    movies_pop = fetch_pool("anime", {"sort": "-userCount", "filter[subtype]": "movie",
                                      "include": INC}, 50, "anime")
    movies_fav = fetch_pool("anime", {"sort": "-favoritesCount", "filter[subtype]": "movie",
                                      "include": INC}, 50, "anime")
    manga_rated = fetch_pool("manga", {"sort": "-averageRating", "include": INC}, 100, "manga")
    manga_pop = fetch_pool("manga", {"sort": "-userCount", "include": INC}, 50, "manga")
    manga_fav = fetch_pool("manga", {"sort": "-favoritesCount", "include": INC}, 50, "manga")

    # Upcoming pool: every not-yet-released anime Kitsu knows, all 3 statuses.
    upcoming_pool = []
    seen_up = set()
    for st in ("upcoming", "unreleased", "tba"):
        part = fetch_pool("anime", {"sort": "-userCount", "filter[status]": st,
                                    "include": INC}, 600, "anime")
        for m in part:
            if m["_kitsu"]["id"] not in seen_up:
                seen_up.add(m["_kitsu"]["id"])
                upcoming_pool.append(m)
    upcoming_pool.sort(key=lambda m: -(m["popularity"] or 0))

    # ---------- home ----------
    print("Home…")
    clean = lambda ms: [{k: v for k, v in m.items() if not k.startswith("_")} for m in ms]
    write("home.json", {
        "seasonChart": {"media": clean(season_pool[:24])},
        "topChart": {"media": clean(top_rated[:12])},
        "trendingChart": {"media": clean(trending_pool[:12])},
    })

    # ---------- season + archive (same files) ----------
    print("Season…")
    for p in (1, 2, 3):
        page_file(f"season-{cur_s.lower()}-{cur_y}-p{p}.json", season_pool, 24, p)

    # ---------- top ----------
    print("Top…")
    pools = {"rated": top_rated, "bypopularity": top_pop, "favorites": top_fav,
             "airing": airing, "upcoming": upcoming_pool}
    quotas = {"rated": {"all": 4, "tv": 2, "movie": 2, "ova": 2},
              "bypopularity": {"all": 2, "tv": 1, "movie": 1, "ova": 1},
              "favorites": {"all": 2, "tv": 1, "movie": 1, "ova": 1},
              "airing": {"all": 2, "tv": 1, "movie": 1, "ova": 1},
              "upcoming": {"all": 2, "tv": 1, "movie": 1, "ova": 1}}
    for fname, pool in pools.items():
        pool = sorted(pool, key=sort_key("rated" if fname in ("rated", "airing") else fname))
        for fmtkey, pages in quotas[fname].items():
            items = bucket(pool, fmtkey)
            for p in range(1, pages + 1):
                page_file(f"top-{fname}-{fmtkey}-p{p}.json", items, 25, p,
                          total_hint=len(items) if p == pages else None)

    # ---------- movies ----------
    print("Movies…")
    for fname, pool, pages in (("rated", movies_rated, 3), ("bypopularity", movies_pop, 2),
                               ("favorite", movies_fav, 2)):
        pool = sorted(pool, key=sort_key("rated" if fname == "rated" else fname))
        for p in range(1, pages + 1):
            page_file(f"movies-{fname}-p{p}.json", pool, 25, p,
                      total_hint=len(pool) if p == pages else None)

    # ---------- trending ----------
    print("Trending…")
    write("trending-now.json", {"Page": {"media": clean(trending_pool[:24])}})
    write("trending-next.json", {"Page": {"media": clean(next_pool[:12])}})

    # ---------- manga ----------
    print("Manga…")
    def manga_fmt(items, fmtkey):
        if fmtkey == "all":
            return items
        if fmtkey == "manga":
            return [m for m in items if m["format"] == "MANGA"]
        if fmtkey == "novel":
            return [m for m in items if m["format"] == "NOVEL"]
        return [m for m in items if m["format"] == "ONE_SHOT"]
    for p in (1, 2, 3, 4):
        page_file(f"manga-rated-all-all-p{p}.json", manga_rated, 25, p,
                  total_hint=len(manga_rated) if p == 4 else None)
    for fmtkey in ("manga", "novel", "oneshot"):
        items = manga_fmt(manga_rated, fmtkey)
        for p in (1, 2):
            page_file(f"manga-rated-{fmtkey}-all-p{p}.json", items, 25, p,
                      total_hint=len(items) if p == 2 else None)
    for p in (1, 2):
        page_file(f"manga-bypopularity-all-all-p{p}.json", manga_pop, 25, p,
                  total_hint=len(manga_pop) if p == 2 else None)
        page_file(f"manga-favorite-all-all-p{p}.json", manga_fav, 25, p,
                  total_hint=len(manga_fav) if p == 2 else None)
    for fmtkey in ("manga", "novel", "oneshot"):
        page_file(f"manga-bypopularity-{fmtkey}-all-p1.json", manga_fmt(manga_pop, fmtkey), 25, 1)
        page_file(f"manga-favorite-{fmtkey}-all-p1.json", manga_fmt(manga_fav, fmtkey), 25, 1)
    for gname, gslug in MANGA_GENRES:
        gkey = gname.lower().replace(' ', '-')
        for fname, ksort in (("rated", "-averageRating"), ("bypopularity", "-userCount"),
                             ("favorite", "-favoritesCount")):
            pool = fetch_pool("manga", {"sort": ksort,
                                        "filter[categories]": gslug, "include": INC}, 25, "manga")
            page_file(f"manga-{fname}-all-{gkey}-p1.json", pool, 25, 1, total_hint=len(pool))

    # ---------- genre pages ----------
    print("Genres…")
    for slug, kslug in GENRE_SLUGS:
        pool = fetch_pool("anime", {"sort": "-averageRating",
                                    "filter[categories]": kslug, "include": INC}, 120, "anime")
        for fmtkey, pages in (("all", 2), ("tv", 1), ("movie", 1), ("ova", 1)):
            items = bucket(pool, fmtkey)
            for p in range(1, pages + 1):
                page_file(f"genre-{slug}-{fmtkey}-p{p}.json", items, 24, p,
                          total_hint=len(items) if p == pages else None)

    # ---------- gems pool ----------
    print("Gems…")
    gems = fetch_pool("anime", {"sort": "-averageRating", "include": INC}, 500, "anime")
    gems = [m for m in gems if (m["averageScore"] or 0) >= 80]
    write("gems-pool.json", {"Page": {"media": clean(gems)}})

    # ---------- upcoming ----------
    print("Upcoming…")
    def release_of(m):
        """Honest release info from Kitsu's own fields. Kitsu sets the `tba`
        text precisely when the date is NOT exact (a season/year window or
        nothing announced); a full startDate with no tba text is the
        source's exact date. Cancelled titles are dropped by the caller."""
        tba = (m["_kitsu"].get("tba") or "").strip()
        sd = m["startDate"]
        if tba:
            if tba.lower() in ("tbc", "unreleased", "tba"):
                return {"kind": "announced"}
            return {"kind": "window", "label": tba}
        if sd["year"] and sd["month"] and sd["day"]:
            return {"kind": "date", "y": sd["year"], "m": sd["month"], "d": sd["day"]}
        if sd["year"] and sd["month"]:
            mon = ["January", "February", "March", "April", "May", "June", "July",
                   "August", "September", "October", "November", "December"][sd["month"] - 1]
            return {"kind": "window", "label": f"{mon} {sd['year']}"}
        if sd["year"]:
            return {"kind": "window", "label": str(sd["year"])}
        return {"kind": "announced"}

    SEASON_IDX = {"winter": 0, "spring": 1, "summer": 2, "fall": 3, "autumn": 3}
    def up_sort_key(m):
        rel = m["release"]
        if rel["kind"] == "date":
            return (0, rel["y"], rel["m"], rel["d"], -(m["popularity"] or 0))
        if rel["kind"] == "window":
            label = rel["label"].lower()
            year = next((int(w) for w in label.replace(",", " ").split() if w.isdigit() and len(w) == 4), 9999)
            sidx = next((v for k, v in SEASON_IDX.items() if k in label), 4)
            return (1, year, sidx, 0, -(m["popularity"] or 0))
        return (2, 9999, 9, 0, -(m["popularity"] or 0))

    def upcoming_records(pool):
        out = []
        for m in pool:
            tba = (m["_kitsu"].get("tba") or "").strip().lower()
            if tba == "cancelled":
                continue
            rel = release_of(m)
            if rel["kind"] == "date" and date(rel["y"], rel["m"], rel["d"]) < TODAY:
                continue  # already out — Kitsu status lagging
            if rel["kind"] == "window":
                yrs = [int(w) for w in rel["label"].replace(",", " ").split()
                       if w.isdigit() and len(w) == 4]
                if yrs and yrs[0] < TODAY.year:
                    continue
            rec = {k: v for k, v in m.items() if not k.startswith("_")}
            rec["release"] = rel
            out.append(rec)
        out.sort(key=up_sort_key)
        return out

    up_anime = upcoming_records(upcoming_pool)
    manga_up_pool = []
    seen_mu = set()
    for st in ("tba", "upcoming", "unreleased"):
        part = fetch_pool("manga", {"sort": "-userCount", "filter[status]": st,
                                    "include": INC}, 200, "manga")
        for m in part:
            if m["_kitsu"]["id"] not in seen_mu:
                seen_mu.add(m["_kitsu"]["id"])
                manga_up_pool.append(m)
    up_manga = upcoming_records(manga_up_pool)
    write("upcoming.json", {"generated": TODAY.isoformat(),
                            "anime": up_anime, "manga": up_manga})
    print(f"  upcoming: {len(up_anime)} anime, {len(up_manga)} manga")

    build_search_index()

    write("manifest.json", {"generated": TODAY.isoformat(),
                            "requests": stats["requests"],
                            "files": {k: v for k, v in sorted(stats["files"].items())}})
    print(f"Done: {stats['requests']} Kitsu requests, {len(stats['files'])} files, "
          f"{sum(stats['files'].values())//1024} KB total")


if __name__ == "__main__":
    sys.exit(main())
