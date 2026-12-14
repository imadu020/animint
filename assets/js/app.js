/* AniMint — anime data from the AniList API (GraphQL, free, no key), with a
   baked snapshot underneath every chart.
   Migrated from Jikan/MyAnimeList on 4 Dec 2026: api.jikan.moe is
   unreachable from Pakistan (connection timeouts), while AniList answers.
   AniList asks clients to stay under ~30 requests/minute when degraded, so
   every request goes through a queue (>=1.25s apart), homepage sections are
   batched into a single GraphQL POST, and results are cached in
   sessionStorage for 30 minutes.
   SNAPSHOT (6 Dec 2026): AniList also blocks datacenter IPs and sometimes
   rate-limits visitors, which left charts showing the "database is busy"
   state. So fetch_data.py now bakes AniList-shaped chart payloads from
   Kitsu (a reachable mirror of the same catalogue, carrying the AniList +
   MAL id mappings) into /assets/data/*.json at build time. Chart pages
   render the snapshot instantly via chartLoad() below, then refresh from
   live AniList in the background; live data replaces the snapshot only
   when it actually arrives, and a failed live call never blanks a page
   that has a snapshot. Data credit: AniList (live) + Kitsu (snapshot).
   Media are keyed by their MyAnimeList id (AniList's idMal) so links and
   poster slots across the site keep one stable id space. */
(function () {
  "use strict";
  var API = "https://graphql.anilist.co";
  var queue = [], running = false, lastRun = 0;
  var GAP = 1250;

  function cacheGet(key) {
    try {
      var raw = sessionStorage.getItem("am:" + key);
      if (!raw) return null;
      var obj = JSON.parse(raw);
      if (Date.now() - obj.t > 30 * 60 * 1000) return null;
      return obj.v;
    } catch (e) { return null; }
  }
  function cacheSet(key, val) {
    try { sessionStorage.setItem("am:" + key, JSON.stringify({ t: Date.now(), v: val })); } catch (e) {}
  }
  function pump() {
    if (running || !queue.length) return;
    running = true;
    var wait = Math.max(0, GAP - (Date.now() - lastRun));
    setTimeout(function () {
      var job = queue.shift();
      lastRun = Date.now();
      job().then(function () { running = false; pump(); },
                 function () { running = false; pump(); });
    }, wait);
  }
  function fetchOnce(query, vars) {
    return fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({ query: query, variables: vars || {} })
    }).then(function (r) {
      if (r.status === 429 || r.status >= 500) {
        var err = new Error("busy"); err.retry = true;
        var ra = parseInt(r.headers.get("Retry-After") || "", 10);
        err.wait = isNaN(ra) ? 2500 : Math.min(15000, Math.max(2000, ra * 1000));
        throw err;
      }
      if (!r.ok) { var e2 = new Error("http " + r.status); e2.retry = false; throw e2; }
      return r.json();
    }).then(function (j) {
      if (!j || !j.data) throw new Error("gql");
      return j.data;
    });
  }
  function anilist(key, query, vars) {
    var hit = cacheGet(key);
    if (hit) return Promise.resolve(hit);
    return new Promise(function (resolve, reject) {
      queue.push(function () {
        return fetchOnce(query, vars).catch(function (e) {
          if (e && e.retry === false) throw e;
          var wait = (e && e.wait) || 2500;
          return new Promise(function (res) { setTimeout(res, wait); }).then(function () {
            return fetchOnce(query, vars);
          });
        }).then(function (data) { cacheSet(key, data); resolve(data); },
                function (e) { reject(e); });
      });
      pump();
    });
  }

  /* ---------- baked snapshot layer ----------
     bakedJson(url) fetches one static snapshot file (same origin, so it
     cannot be blocked by the API's IP rules) and caches the promise.
     chartLoad({url, live, render, fail, once}) is the chart loader
     contract: render(d, isBaked) fires with the snapshot first and again
     with live data when AniList answers; fail() fires ONLY when neither
     source produced data, so the honest error state survives for views
     with no snapshot. With once:true (paginated appends) only the first
     successful source renders, so a late refresh can't duplicate cards. */
  var bakedCache = {};
  function bakedJson(url) {
    if (!url) return Promise.resolve(null);
    if (!bakedCache[url]) {
      bakedCache[url] = fetch(url, { headers: { "Accept": "application/json" } })
        .then(function (r) { return r.ok ? r.json() : null; })
        .catch(function () { return null; });
    }
    return bakedCache[url];
  }
  function chartLoad(opts) {
    var rendered = false, liveFailed = false, bakedFailed = !opts.url, failed = false;
    function doRender(d, isBaked) {
      if (opts.once && rendered) return;
      rendered = true;
      opts.render(d, isBaked);
    }
    function maybeFail() {
      if (!failed && !rendered && liveFailed && bakedFailed) { failed = true; opts.fail(); }
    }
    if (opts.url) {
      bakedJson(opts.url).then(function (d) {
        if (d) doRender(d, true);
        else { bakedFailed = true; maybeFail(); }
      });
    }
    opts.live().then(function (d) { doRender(d, false); },
                     function () { liveFailed = true; maybeFail(); });
  }

  /* ---------- GraphQL field sets ---------- */
  var CARD = "id idMal type format episodes chapters volumes status season seasonYear " +
    "averageScore popularity favourites genres startDate { year } " +
    "title { english romaji native } coverImage { large medium }";
  var CHAR = "id name { full native } image { large medium } favourites description";
  var DETAIL = CARD + " description source isAdult duration bannerImage meanScore " +
    "nextAiringEpisode { episode airingAt } trailer { id site } " +
    "tags { name rank isMediaSpoiler isGeneralSpoiler } " +
    "studios { edges { isMain node { name } } } " +
    "externalLinks { site url type language isDisabled } " +
    "relations { edges { relationType node { idMal id type format title { english romaji } } } } " +
    "characters(sort: [ROLE, ID], page: 1, perPage: 25) { edges { role node { id name { full } image { medium large } } } } " +
    "recommendations(page: 1, perPage: 12) { nodes { mediaRecommendation { " + CARD + " } } }";

  /* ---------- normalisers: AniList shape -> the shape renderers use ---------- */
  function stripHtml(s) {
    if (!s) return "";
    var d = document.createElement("div");
    d.innerHTML = String(s).replace(/<br\s*\/?>/gi, " ");
    return (d.textContent || "").replace(/\s+/g, " ").trim();
  }
  function cleanText(s) {
    if (!s) return "";
    return String(s).replace(/~!/g, "").replace(/!~/g, "")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/\*\*([^*]+)\*\*/g, "$1").replace(/__([^_]+)__/g, "$1");
  }
  function fmtLabel(f) {
    return { TV: "TV", TV_SHORT: "TV Short", MOVIE: "Movie", SPECIAL: "Special", OVA: "OVA",
      ONA: "ONA", MUSIC: "Music", CM: "CM", PV: "PV", MANGA: "Manga", NOVEL: "Novel",
      ONE_SHOT: "One-shot" }[f] || f || "";
  }
  function statusLabel(s, manga) {
    if (manga) return { RELEASING: "Publishing", FINISHED: "Finished", NOT_YET_RELEASED: "Not yet published", CANCELLED: "Discontinued" }[s] || s || "";
    return { RELEASING: "Currently Airing", FINISHED: "Finished Airing", NOT_YET_RELEASED: "Not yet aired", CANCELLED: "Cancelled" }[s] || s || "";
  }
  function sourceLabel(s) {
    return { MANGA: "Manga", LIGHT_NOVEL: "Light novel", VISUAL_NOVEL: "Visual novel", VIDEO_GAME: "Video game",
      ORIGINAL: "Original", NOVEL: "Novel", DOUJINSHI: "Doujinshi", ANIME: "Anime", WEB_NOVEL: "Web novel",
      LIVE_ACTION: "Live action", GAME: "Game", COMIC: "Comic", MULTIMEDIA_PROJECT: "Multimedia project",
      PICTURE_BOOK: "Picture book", OTHER: "Other" }[s] || s || "";
  }
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function dateStr(d) {
    if (!d || !d.year) return "";
    return (d.month ? MONTHS[d.month - 1] + " " : "") + d.year;
  }
  /* The AniList season for a date — AniList's convention, NOT calendar
     quarters: Dec–Feb = WINTER, Mar–May = SPRING, Jun–Aug = SUMMER,
     Sep–Nov = FALL, and December belongs to the FOLLOWING year's Winter
     (Dec 2026 is WINTER 2027). Every month->season derivation in this
     file goes through here so live queries agree with AniList and with
     the baked snapshots (fetch_data.py uses the same convention). */
  function anilistSeasonOf(date) {
    var m = date.getMonth(), y = date.getFullYear();
    if (m === 11) return { season: "WINTER", year: y + 1 };
    if (m <= 1) return { season: "WINTER", year: y };
    if (m <= 4) return { season: "SPRING", year: y };
    if (m <= 7) return { season: "SUMMER", year: y };
    return { season: "FALL", year: y };
  }
  function normMedia(m, manga) {
    if (!m) return m;
    var t = m.title || {};
    var isManga = !!manga || m.type === "MANGA";
    var out = {
      mal_id: m.idMal || m.id, anilist_id: m.id,
      title: t.romaji || t.english || "Untitled",
      title_english: t.english || t.romaji || "Untitled",
      title_japanese: t.native || "",
      images: { jpg: {
        image_url: (m.coverImage && (m.coverImage.medium || m.coverImage.large)) || "",
        large_image_url: (m.coverImage && (m.coverImage.large || m.coverImage.medium)) || "" } },
      score: m.averageScore ? m.averageScore / 10 : null,
      type: fmtLabel(m.format), format: m.format,
      episodes: m.episodes, chapters: m.chapters, volumes: m.volumes,
      status: statusLabel(m.status, isManga), rawStatus: m.status,
      season: m.season ? m.season.toLowerCase() : null,
      year: m.seasonYear || (m.startDate && m.startDate.year) || null,
      genres: (m.genres || []).map(function (g) { return { name: g }; }),
      members: m.popularity, favorites: m.favourites,
      synopsis: stripHtml(m.description),
      banner: m.bannerImage || "",
      trailer: (m.trailer && m.trailer.site === "youtube" && m.trailer.id) ? m.trailer.id : "",
      nextEp: m.nextAiringEpisode || null,
      tagsList: (m.tags || []).filter(function (t) { return !t.isMediaSpoiler && !t.isGeneralSpoiler && t.rank >= 40; })
        .sort(function (x, y) { return y.rank - x.rank; }).slice(0, 10).map(function (t) { return t.name; }),
      source: sourceLabel(m.source), isAdult: m.isAdult, duration: m.duration,
      published: null
    };
    if (isManga) {
      var from = dateStr(m.startDate), to = m.endDate ? dateStr(m.endDate) : "";
      out.published = {
        string: from ? (from + (to ? " – " + to : (m.status === "RELEASING" ? " – ongoing" : ""))) : "",
        prop: { from: { year: (m.startDate && m.startDate.year) || null } }
      };
    }
    return out;
  }
  function normChar(c) {
    if (!c) return c;
    return {
      mal_id: c.id, anilist_id: c.id,
      name: (c.name && c.name.full) || "Unknown",
      name_kanji: (c.name && c.name.native) || "",
      nicknames: (c.name && c.name.alternative) || [],
      favorites: c.favourites,
      images: { jpg: {
        image_url: (c.image && (c.image.medium || c.image.large)) || "",
        large_image_url: (c.image && (c.image.large || c.image.medium)) || "" } },
      about: cleanText(c.description || "")
    };
  }

  /* ---------- DOM helpers ---------- */
  function h(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  /* Some baked Kitsu posters are pre-signed S3 URLs that expired
     15 minutes after the bake; the same path serves unsigned from
     media.kitsu.app, so normalise before loading. */
  function cleanCover(src) {
    var u = String(src || "");
    if (u.indexOf("X-Amz-Signature") !== -1) {
      u = u.split("?")[0].replace(
        "kitsu-production-media.s3.us-west-002.backblazeb2.com",
        "media.kitsu.app");
    }
    return u;
  }
  function img(src, alt, cls, eager) {
    var n = h("img", cls || "");
    n.loading = eager ? "eager" : "lazy";
    if (eager) n.setAttribute("fetchpriority", "high");
    n.decoding = "async";
    n.alt = alt || ""; n.src = cleanCover(src);
    n.addEventListener("error", function () { n.style.visibility = "hidden"; });
    return n;
  }
  function compactNum(n) {
    if (n == null) return "";
    if (n >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, "") + "M";
    if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "k";
    return String(n);
  }
  function skeleton(container, n) {
    container.innerHTML = "";
    var s = h("div", "skel");
    for (var i = 0; i < (n || 12); i++) s.appendChild(h("div"));
    container.appendChild(s);
  }
  function errorState(container, retry) {
    container.innerHTML = "";
    var box = h("div", "state");
    box.setAttribute("role", "alert");
    box.appendChild(h("p", null, "The anime database is busy right now — it is a free service and sometimes needs a breath."));
    var b = h("button", "btn", "Try again");
    b.addEventListener("click", retry);
    box.appendChild(b);
    container.appendChild(box);
  }
  function titleOf(a) { return a.title_english || a.title || "Untitled"; }
  function posterOf(a) {
    return (a.images && a.images.jpg && (a.images.jpg.large_image_url || a.images.jpg.image_url)) || "";
  }

  /* ---------- detail-link title hints (Phase 2, risk R2) ----------
     Anime/manga detail links pass a MAL-space id, and a number that is
     one title's MAL id can be another title's AniList id (or collide
     with a third title's MAL id), so the detail page can silently render
     the WRONG title. Card renderers therefore remember the title they
     displayed for each id: (a) in a sessionStorage map the detail page
     consults, and (b) as a &t=<title> param the card link gains when it
     is actually clicked (the DOM href itself stays the plain canonical
     /anime/?id=N). The detail page verifies the fetched media's titles
     against the hint before rendering — see detailQuery(). A link with
     no hint (old/bookmarked/shared) keeps the historic behaviour. */
  function normTitleText(s) {
    return String(s || "").toLowerCase()
      .replace(/[^a-z0-9\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]+/g, " ")
      .replace(/\s+/g, " ").trim();
  }
  function titlesMatchHint(titles, hint) {
    var nh = normTitleText(hint);
    if (!nh) return true; /* no hint: nothing to verify against */
    if (!titles) return false;
    var cands = [titles.romaji, titles.english, titles.native];
    for (var i = 0; i < cands.length; i++) {
      var nt = normTitleText(cands[i]);
      if (!nt) continue;
      if (nt === nh) return true;
      var shorter = nt.length < nh.length ? nt : nh;
      var longer = nt.length < nh.length ? nh : nt;
      /* prefix containment covers a display title that differs only by a
         trailing suffix (season/part markers) between data sources */
      if (shorter.length >= 4 && longer.indexOf(shorter) === 0) return true;
    }
    return false;
  }
  var HINT_KEY = "am:titlehints";
  function storeTitleHint(kind, id, title) {
    if (id == null || !title) return;
    try {
      var map = JSON.parse(sessionStorage.getItem(HINT_KEY) || "{}");
      if (Object.keys(map).length > 300) map = {};
      map[kind + ":" + id] = title;
      sessionStorage.setItem(HINT_KEY, JSON.stringify(map));
    } catch (e) {}
  }
  function readTitleHint(kind, id) {
    try {
      var map = JSON.parse(sessionStorage.getItem(HINT_KEY) || "{}");
      return map[kind + ":" + id] || "";
    } catch (e) { return ""; }
  }
  function pageTitleHint(kind, id) {
    var t = new URLSearchParams(location.search).get("t");
    if (t) return t;
    return readTitleHint(kind, id);
  }
  /* Arms a detail link with its expected title: remembers it for the
     detail page and adds &t= at click time (keyboard Enter included —
     it dispatches click). Middle-click/copy-link keep the plain href
     and fall back to the sessionStorage hint or historic behaviour. */
  function armHint(link, kind, id, title) {
    if (!link || !title) return;
    storeTitleHint(kind, id, title);
    link.setAttribute("data-title-hint", title);
    link.addEventListener("click", function () {
      if (link.href.indexOf("t=") < 0) link.href = link.href + "&t=" + encodeURIComponent(title);
    });
  }
  /* Character links live in AniList id space (the character page queries
     Character(id:)) — always the AniList id, never a MAL id. */
  function charHref(c) {
    var id = (c && (c.anilist_id != null ? c.anilist_id : (c.id != null ? c.id : c.mal_id)));
    return "/character/?id=" + id;
  }

  /* ================= WATCHLIST + EPISODE TRACKER (Wave F) =================
     Device-only personal tracking that sits beside My List. Everything is
     read from what a card or title page has ALREADY rendered (the baked
     snapshot / live payload normalised into `a`): the stored id is the
     title's own rendered id (the id in its /anime/?id= link), the stored
     total is that render's own episode count. No new API calls, no baked
     file reads, and a title whose render states no episode count is
     stored with total:null and NEVER gets an invented total or progress
     bar anywhere. The gems finder, the finder and the quiz render their
     own cards and stay untouched — they get no buttons. */
  var WL_KEY = "am:watchlist:v1";
  var WL_NO_BTN = { gems: 1, finder: 1, quiz: 1 };
  function wlLoad() {
    try {
      var v = JSON.parse(localStorage.getItem(WL_KEY) || "[]");
      if (!Array.isArray(v)) return [];
      return v.filter(function (e) { return e && e.id != null && e.title; });
    } catch (e) { return []; }
  }
  function wlStore(list) { try { localStorage.setItem(WL_KEY, JSON.stringify(list)); } catch (e) {} }
  function wlIndex(list, id) {
    for (var i = 0; i < list.length; i++) if (String(list[i].id) === String(id)) return i;
    return -1;
  }
  function wlIsSaved(id) { return wlIndex(wlLoad(), id) >= 0; }
  function wlToggle(entry) {
    var list = wlLoad(), i = wlIndex(list, entry.id);
    if (i >= 0) { list.splice(i, 1); wlStore(list); return false; }
    list.push({ id: entry.id, title: entry.title, url: entry.url, img: entry.img || "",
                total: (typeof entry.total === "number" && entry.total > 0) ? entry.total : null,
                watched: 0 });
    wlStore(list);
    return true;
  }
  function wlSetWatched(id, n) {
    var list = wlLoad(), i = wlIndex(list, id);
    if (i < 0) return;
    n = Math.floor(Number(n));
    if (isNaN(n) || n < 0) n = 0;
    list[i].watched = n;
    wlStore(list);
  }
  function wlPaintOne(b) {
    var on = wlIsSaved(b.getAttribute("data-wl-btn"));
    b.textContent = on ? "🔖 In Watchlist — tap to remove" : "🔖 Save to Watchlist";
    b.setAttribute("aria-pressed", on ? "true" : "false");
    b.classList.toggle("on", on);
  }
  function wlPaint() {
    document.querySelectorAll("[data-wl-btn]").forEach(wlPaintOne);
  }
  function wlButton(entry) {
    var b = h("button", "wl-btn", "");
    b.type = "button";
    b.setAttribute("data-wl-btn", String(entry.id));
    b.addEventListener("click", function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      wlToggle(entry);
      wlPaint();
    });
    wlPaintOne(b);
    return b;
  }
  function wlEntryOf(a) {
    return { id: a.mal_id, title: titleOf(a), url: "/anime/?id=" + a.mal_id,
             img: posterOf(a), total: a.episodes };
  }
  function card(a, rank) {
    var c = h("article", "acard");
    var link = h("a");
    link.href = "/anime/?id=" + a.mal_id;
    armHint(link, "anime", a.mal_id, titleOf(a));
    var p = h("div", "poster");
    p.appendChild(img(posterOf(a), titleOf(a) + " poster"));
    if (a.score) p.appendChild(h("span", "score", "★ " + a.score.toFixed(2)));
    if (rank) p.appendChild(h("span", "rank", "#" + rank));
    link.appendChild(p);
    var body = h("div", "body");
    body.appendChild(h("div", "t", titleOf(a)));
    var meta = [];
    if (a.type) meta.push(a.type);
    if (a.episodes) meta.push(a.episodes + " ep");
    else if (a.status === "Currently Airing") meta.push("airing now");
    if (a.year) meta.push(a.year);
    if (a.members) meta.push(compactNum(a.members) + " fans");
    body.appendChild(h("div", "meta", meta.join(" · ")));
    var tags = h("div", "tags");
    (a.genres || []).slice(0, 3).forEach(function (g) { tags.appendChild(h("span", "tag", g.name)); });
    body.appendChild(tags);
    link.appendChild(body);
    c.appendChild(link);
    if (!WL_NO_BTN[page] && a.mal_id != null) c.appendChild(wlButton(wlEntryOf(a)));
    return c;
  }
  function fillGrid(container, list, ranked) {
    container.innerHTML = "";
    if (!list || !list.length) {
      container.appendChild(h("div", "state", "Nothing found for this selection — try widening it."));
      return;
    }
    var g = h("div", "grid");
    list.forEach(function (a, i) { g.appendChild(card(a, ranked ? i + 1 : 0)); });
    container.appendChild(g);
  }
  function mangaCard(m, rank) {
    var c = h("article", "acard");
    var link = h("a");
    link.href = "/manga/title/?id=" + m.mal_id;
    armHint(link, "manga", m.mal_id, titleOf(m));
    var p = h("div", "poster");
    p.appendChild(img(posterOf(m), titleOf(m) + " cover"));
    if (m.score) p.appendChild(h("span", "score", "★ " + m.score.toFixed(2)));
    if (rank) p.appendChild(h("span", "rank", "#" + rank));
    link.appendChild(p);
    var body = h("div", "body");
    body.appendChild(h("div", "t", titleOf(m)));
    var meta = [];
    if (m.type) meta.push(m.type);
    if (m.chapters) meta.push(m.chapters + " ch");
    else if (m.volumes) meta.push(m.volumes + " vol");
    else if (m.status) meta.push(m.status === "Publishing" ? "publishing" : m.status.toLowerCase());
    if (m.published && m.published.prop && m.published.prop.from && m.published.prop.from.year)
      meta.push(m.published.prop.from.year);
    if (m.members) meta.push(compactNum(m.members) + " fans");
    body.appendChild(h("div", "meta", meta.join(" · ")));
    var tags = h("div", "tags");
    (m.genres || []).slice(0, 3).forEach(function (g) { tags.appendChild(h("span", "tag", g.name)); });
    body.appendChild(tags);
    link.appendChild(body);
    c.appendChild(link);
    return c;
  }
  function fillGridM(container, list, ranked) {
    container.innerHTML = "";
    if (!list || !list.length) {
      container.appendChild(h("div", "state", "Nothing found for this selection — try widening it."));
      return;
    }
    var g = h("div", "grid");
    list.forEach(function (m, i) { g.appendChild(mangaCard(m, ranked ? i + 1 : 0)); });
    container.appendChild(g);
  }
  function charImgOf(c) {
    return (c.images && c.images.jpg && (c.images.jpg.large_image_url || c.images.jpg.image_url)) || "";
  }
  function charCard(c, rank) {
    var el = h("article", "acard");
    var link = h("a");
    link.href = charHref(c);
    link.setAttribute("aria-label", c.name + " — character page");
    var p = h("div", "poster");
    p.appendChild(img(charImgOf(c), c.name + " portrait"));
    if (c.favorites) p.appendChild(h("span", "score", "♥ " + compactNum(c.favorites)));
    if (rank) p.appendChild(h("span", "rank", "#" + rank));
    link.appendChild(p);
    var body = h("div", "body");
    body.appendChild(h("div", "t", c.name));
    var meta = [];
    if (c.name_kanji) meta.push(c.name_kanji);
    if (c.favorites) meta.push(c.favorites.toLocaleString() + " favourites");
    body.appendChild(h("div", "meta", meta.join(" · ")));
    link.appendChild(body);
    el.appendChild(link);
    return el;
  }
  function loadMoreBtn(container, onClick) {
    var b = h("button", "btn ghost", "Load more");
    b.style.margin = "6px 0 14px";
    b.addEventListener("click", function () { b.disabled = true; b.textContent = "Loading…"; onClick(b); });
    container.appendChild(b);
    return b;
  }

  /* ---------- countdowns (broadcast is Japan time) ---------- */
  var DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  function jstNow() { return new Date(Date.now() + 9 * 3600 * 1000); } // wall-clock JST as UTC fields
  /* Epoch window [start, end) of a JST calendar day: today's when addDays=0
     and dayName is null, else the next occurrence of the named weekday. */
  function jstDayWindow(dayName) {
    var now = jstNow();
    var add = 0;
    if (dayName) add = (DAYS.indexOf(dayName) - now.getUTCDay() + 7) % 7;
    var startMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) + add * 86400000 - 9 * 3600 * 1000;
    return { start: Math.floor(startMs / 1000), end: Math.floor(startMs / 1000) + 86400 };
  }
  function jstTime(sec) {
    try {
      return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(sec * 1000));
    } catch (e) { return ""; }
  }
  function localTime(sec) {
    try {
      return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(sec * 1000));
    } catch (e) { return ""; }
  }
  /* Visitor-local time WITH its timezone abbreviation (e.g. "23:30 GMT+5"
     or "18:30 PKT", depending on the browser's locale data). */
  function localTimeTz(sec) {
    try {
      return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZoneName: "short" }).format(new Date(sec * 1000));
    } catch (e) { return localTime(sec); }
  }
  function localTzName() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { return ""; }
  }
  function fmtCd(ms) {
    if (ms == null) return "—";
    var s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400);
    var hh = Math.floor((s % 86400) / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
    if (d > 0) return d + "d " + hh + "h";
    if (hh > 0) return hh + "h " + mm + "m";
    if (mm > 0) return mm + "m " + ss + "s";
    return ss + "s";
  }
  /* One shared ticker for every [data-cd] countdown on the page: data-cd
     holds the episode's airing time as epoch seconds (AniList airingAt), so
     the countdown is exact in every timezone and ticks live each second. */
  function startCdTicker() {
    function tick() {
      document.querySelectorAll("[data-cd]").forEach(function (n) {
        var at = parseInt(n.getAttribute("data-cd"), 10);
        if (isNaN(at)) return;
        var diff = at * 1000 - Date.now();
        var v = diff > 0 ? fmtCd(diff) : "aired";
        if (n.textContent !== v) n.textContent = v;
      });
    }
    tick();
    setInterval(tick, 1000);
  }
  function schedRow(entry, withCd) {
    var a = entry.media;
    var row = h("div", "sched-row");
    row.appendChild(img(posterOf(a), titleOf(a) + " poster"));
    var info = h("div", "info");
    var t = h("a", null, titleOf(a)); t.href = "/anime/?id=" + a.mal_id; t.style.fontWeight = "700"; t.style.color = "inherit";
    armHint(t, "anime", a.mal_id, titleOf(a));
    info.appendChild(t);
    var bits = [];
    bits.push("Episode " + entry.episode);
    /* dual time: the visitor's own timezone is PRIMARY (with its
       abbreviation), Japan time (JST) secondary */
    if (entry.airingAt) { var lt = localTimeTz(entry.airingAt); if (lt) bits.push(lt + " your time"); bits.push(jstTime(entry.airingAt) + " JST"); }
    if (a.score) bits.push("★ " + a.score.toFixed(2));
    info.appendChild(h("div", "meta muted small", bits.join(" · ")));
    row.appendChild(info);
    if (withCd) {
      var cd = h("div", "cd");
      var future = entry.airingAt * 1000 > Date.now();
      var num = h("div", "num", future ? fmtCd(entry.airingAt * 1000 - Date.now()) : "aired");
      if (future) num.setAttribute("data-cd", String(entry.airingAt));
      cd.appendChild(num);
      cd.appendChild(h("div", "lbl", future ? "next episode" : "already aired"));
      row.appendChild(cd);
    }
    return row;
  }

  /* ---------- shared: header search ---------- */
  document.querySelectorAll("form[data-search]").forEach(function (f) {
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var q = f.querySelector("input").value.trim();
      if (q) location.href = "/search/?q=" + encodeURIComponent(q);
    });
  });

  /* ---------- motion: scroll reveal (Phase 2) ----------
     CSS contract for the style.css worker:
       - [data-reveal] elements are VISIBLE by default (no-JS safe).
       - JS adds the class "js-reveal" to <html> at init; only under
         html.js-reveal may CSS start [data-reveal] hidden/translated.
       - JS adds the class "in" to a [data-reveal] element when it enters
         the viewport (once); html.js-reveal [data-reveal].in is the
         revealed state CSS should transition to.
       - Stagger: JS sets inline style.transitionDelay — from the
         element's data-reveal-delay="<ms>" attribute when present,
         otherwise 70ms × its index among [data-reveal] siblings
         (capped at 8 steps).
       - prefers-reduced-motion: no observer; every [data-reveal] gets
         "in" immediately (CSS should also kill the transition there).
     Elements added later (live renders) are armed via a MutationObserver
     that only wakes when a [data-reveal] node actually appears. */
  (function initReveal() {
    var rootEl = document.documentElement;
    rootEl.classList.add("js-reveal");
    var reduce = false;
    try { reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) {}
    if (reduce || !("IntersectionObserver" in window)) {
      document.querySelectorAll("[data-reveal]").forEach(function (el) { el.classList.add("in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });
    function arm(el) {
      if (el.classList.contains("in") || el.getAttribute("data-reveal-armed")) return;
      el.setAttribute("data-reveal-armed", "1");
      var d = parseInt(el.getAttribute("data-reveal-delay") || "", 10);
      if (isNaN(d)) {
        var idx = 0;
        if (el.parentNode) {
          var sibs = Array.prototype.filter.call(el.parentNode.children, function (s) {
            return s.hasAttribute && s.hasAttribute("data-reveal");
          });
          idx = Math.max(0, sibs.indexOf(el));
        }
        d = Math.min(8, idx) * 70;
      }
      el.style.transitionDelay = d + "ms";
      io.observe(el); /* already-in-viewport elements fire immediately */
    }
    document.querySelectorAll("[data-reveal]").forEach(arm);
    if ("MutationObserver" in window && document.body) {
      var pending = false;
      new MutationObserver(function (muts) {
        var hit = muts.some(function (m) {
          return Array.prototype.some.call(m.addedNodes, function (n) {
            return n.nodeType === 1 && (n.hasAttribute("data-reveal") ||
              (n.querySelector && n.querySelector("[data-reveal]")));
          });
        });
        if (!hit || pending) return;
        pending = true;
        requestAnimationFrame(function () {
          pending = false;
          document.querySelectorAll("[data-reveal]:not(.in)").forEach(arm);
        });
      }).observe(document.body, { childList: true, subtree: true });
    }
  })();

  /* ---------- shared: poster fill for static editorial pages ----------
     Scenes, openings and legendary-episode entries are static HTML (SEO +
     no-JS safe); any [data-poster-for="<mal id>"] slot gets its AniList
     poster filled in here, through the same queue + cache as everything
     else. A failed fetch just leaves the slot empty — the writing carries
     the page on its own. */
  document.querySelectorAll("[data-poster-for]").forEach(function (slot) {
    var id = parseInt(slot.getAttribute("data-poster-for"), 10);
    if (!id) return;
    anilist("poster:" + id,
      "query ($id: Int) { Media(idMal: $id, type: ANIME) { coverImage { large medium } title { english romaji } } }",
      { id: id }).then(function (d) {
        var m = d && d.Media; if (!m) return;
        var src = (m.coverImage && (m.coverImage.large || m.coverImage.medium)) || "";
        if (src) slot.appendChild(img(src, ((m.title && (m.title.english || m.title.romaji)) || "") + " poster"));
      }).catch(function () {});
  });

  var main = document.querySelector("main[data-page]");
  if (!main) return;
  var page = main.getAttribute("data-page");

  /* ================= HOME =================
     One batched GraphQL POST feeds all four live sections: the season
     chart, the top chart, today's airing schedule and the character pool. */
  if (page === "home") {
    var seasonBox = document.getElementById("season-now");
    var todayBox = document.getElementById("airing-today");
    var topBox = document.getElementById("top-strip");
    var cotdBox = document.getElementById("cotd");
    var trendBox = document.getElementById("trending-strip");
    function seasonOf(date) { return anilistSeasonOf(date); }
    var HOME_Q = "query ($season: MediaSeason, $year: Int, $start: Int, $end: Int) {" +
      " seasonChart: Page(page: 1, perPage: 24) { media(season: $season, seasonYear: $year, type: ANIME, isAdult: false, sort: [POPULARITY_DESC]) { " + CARD + " } }" +
      " topChart: Page(page: 1, perPage: 12) { media(type: ANIME, isAdult: false, sort: [SCORE_DESC]) { " + CARD + " } }" +
      " today: Page(page: 1, perPage: 50) { airingSchedules(airingAt_greater: $start, airingAt_lesser: $end, sort: [TIME]) { episode airingAt media { " + CARD + " } } }" +
      " chars: Page(page: 1, perPage: 25) { characters(sort: [FAVOURITES_DESC]) { " + CHAR + " } }" +
      " trendingChart: Page(page: 1, perPage: 12) { media(type: ANIME, isAdult: false, sort: [TRENDING_DESC]) { " + CARD + " } }" +
      " }";
    /* Renders whichever sections the payload carries. The baked snapshot
       (home.json) carries the three charts; today's airing list and the
       character of the day exist only in the live payload, so those two
       sections render when AniList answers and degrade on their own. */
    function renderHome(d) {
      /* season chart */
      var season = ((d.seasonChart && d.seasonChart.media) || [])
        .map(function (m) { return normMedia(m); })
        .filter(function (a) { return a.format !== "CM" && a.format !== "PV"; }).slice(0, 18);
      if (season.length) fillGrid(seasonBox, season);
      /* trending now */
      if (trendBox && d.trendingChart) fillGrid(trendBox, ((d.trendingChart && d.trendingChart.media) || []).map(function (m) { return normMedia(m); }), true);
      /* top chart */
      if (d.topChart) fillGrid(topBox, ((d.topChart && d.topChart.media) || []).map(function (m) { return normMedia(m); }), true);
      /* airing today: one row per show (earliest episode), most-followed first */
      if (d.today) {
        var seen = {}, entries = [];
        ((d.today && d.today.airingSchedules) || []).forEach(function (e) {
          if (!e.media || seen[e.media.id]) return;
          seen[e.media.id] = 1;
          entries.push({ episode: e.episode, airingAt: e.airingAt, media: normMedia(e.media) });
        });
        entries = entries.filter(function (e) { return e.media.score; })
          .sort(function (x, y) { return (y.media.members || 0) - (x.media.members || 0); }).slice(0, 6);
        todayBox.innerHTML = "";
        if (!entries.length) {
          todayBox.appendChild(h("div", "state", "No scored shows on today's schedule — see the full week on the Schedule page."));
        } else {
          entries.forEach(function (e) { todayBox.appendChild(schedRow(e, true)); });
        }
      }
      /* character of the day */
      if (d.chars) {
        var list = ((d.chars && d.chars.characters) || []).map(normChar);
        if (!list.length) { cotdBox.style.display = "none"; return; }
        cotdBox.style.display = "";
        var now = new Date();
        var start = new Date(now.getFullYear(), 0, 0);
        var doy = Math.floor((now - start) / 86400000);
        var c = list[doy % list.length];
        cotdBox.innerHTML = "";
        cotdBox.appendChild(img(charImgOf(c), c.name + " portrait"));
        var who = h("div", "who");
        who.appendChild(h("div", "count-chip", "Character of the day"));
        who.appendChild(h("h3", null, c.name));
        if (c.name_kanji) who.appendChild(h("p", "muted", c.name_kanji));
        if (c.favorites) who.appendChild(h("p", null, "★ " + c.favorites.toLocaleString() + " fans on AniList call this character a favourite."));
        if (c.about) who.appendChild(h("p", "muted small", c.about.replace(/\s+/g, " ").slice(0, 260) + "…"));
        var a = h("a", "btn ghost", "Meet this character"); a.href = charHref(c);
        who.appendChild(a);
        cotdBox.appendChild(who);
      }
    }
    function loadHome() {
      skeleton(seasonBox, 12); skeleton(todayBox, 6); skeleton(topBox, 12); if (trendBox) skeleton(trendBox, 6);
      var cur = seasonOf(new Date());
      var win = jstDayWindow(null);
      var gotBaked = false, gotLive = false;
      bakedJson("/assets/data/home.json").then(function (d) {
        if (d && !gotLive) { gotBaked = true; renderHome(d); }
      });
      anilist("home:" + cur.season + ":" + cur.year + ":" + win.start, HOME_Q,
        { season: cur.season, year: cur.year, start: win.start, end: win.end }).then(function (d) {
          gotLive = true; renderHome(d);
        }).catch(function () {
          if (!gotBaked) {
            errorState(seasonBox, loadHome); errorState(todayBox, loadHome); errorState(topBox, loadHome);
            cotdBox.style.display = "none";
          } else {
            /* snapshot carried the charts; only the live-only sections
               degrade, and they do it quietly */
            todayBox.innerHTML = "";
            todayBox.appendChild(h("div", "state", "Today's airing list needs the live database — see the full week on the Schedule page."));
            cotdBox.style.display = "none";
          }
        });
    }
    loadHome();
    startCdTicker();
  }

  /* ================= SEASON ================= */
  if (page === "season") {
    var box = document.getElementById("season-grid");
    var title = document.getElementById("season-title");
    function currentSeason() {
      var s = anilistSeasonOf(new Date()); /* AniList convention: Dec 2026 = winter 2027 */
      return { year: s.year, season: s.season.toLowerCase() };
    }
    var cur = currentSeason(), pageNo = 1;
    var yearSel = document.getElementById("season-year");
    for (var y = cur.year + 1; y >= 1990; y--) {
      var o = document.createElement("option"); o.value = y; o.textContent = y;
      if (y === cur.year) o.selected = true;
      yearSel.appendChild(o);
    }
    document.querySelectorAll("[data-season-btn]").forEach(function (b) {
      if (b.getAttribute("data-season-btn") === cur.season) b.setAttribute("aria-pressed", "true");
      b.addEventListener("click", function () {
        document.querySelectorAll("[data-season-btn]").forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        b.setAttribute("aria-pressed", "true");
        cur.season = b.getAttribute("data-season-btn");
        load(true);
      });
    });
    yearSel.addEventListener("change", function () { cur.year = parseInt(yearSel.value, 10); load(true); });
    var SEASON_Q = "query ($page: Int, $season: MediaSeason, $year: Int) { Page(page: $page, perPage: 24) { pageInfo { hasNextPage } " +
      "media(season: $season, seasonYear: $year, type: ANIME, isAdult: false, sort: [POPULARITY_DESC]) { " + CARD + " } } }";
    var seasonGen = 0;
    function load(reset) {
      if (reset) { pageNo = 1; skeleton(box, 12); }
      var gen = ++seasonGen, pgNo = pageNo;
      title.textContent = "Anime Season Chart — " + cur.season[0].toUpperCase() + cur.season.slice(1) + " " + cur.year;
      chartLoad({
        url: "/assets/data/season-" + cur.season + "-" + cur.year + "-p" + pgNo + ".json",
        once: !reset,
        live: function () {
          return anilist("season:" + cur.year + ":" + cur.season + ":" + pgNo, SEASON_Q,
            { page: pgNo, season: cur.season.toUpperCase(), year: cur.year });
        },
        render: function (d) {
          if (gen !== seasonGen) return;
          var pg = d.Page || {};
          var list = (pg.media || []).map(function (m) { return normMedia(m); })
            .filter(function (a) { return a.format !== "CM" && a.format !== "PV"; });
          if (reset) fillGrid(box, list);
          else {
            var old = box.querySelector(".btn"); if (old) old.remove();
            var g = box.querySelector(".grid");
            if (!g) { fillGrid(box, list); return; }
            list.forEach(function (a) { g.appendChild(card(a)); });
          }
          if (pg.pageInfo && pg.pageInfo.hasNextPage) {
            loadMoreBtn(box, function (btn) { pageNo++; load(false); btn.remove(); });
          }
        },
        fail: function () { if (gen === seasonGen && reset) errorState(box, function () { load(true); }); }
      });
    }
    load(true);
  }

  /* ================= TOP ================= */
  if (page === "top") {
    var tbox = document.getElementById("top-grid");
    var filter = "", tformat = "", tpage = 1;
    document.querySelectorAll("[data-top-btn]").forEach(function (b) {
      b.addEventListener("click", function () {
        document.querySelectorAll("[data-top-btn]").forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        b.setAttribute("aria-pressed", "true");
        filter = b.getAttribute("data-top-btn");
        tpage = 1; loadTopPage(true);
      });
    });
    document.querySelectorAll("[data-top-format]").forEach(function (b) {
      b.addEventListener("click", function () {
        document.querySelectorAll("[data-top-format]").forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        b.setAttribute("aria-pressed", "true");
        tformat = b.getAttribute("data-top-format");
        tpage = 1; loadTopPage(true);
      });
    });
    var TOP_Q = "query ($page: Int, $sort: [MediaSort], $status: [MediaStatus], $formats: [MediaFormat]) { Page(page: $page, perPage: 25) { pageInfo { hasNextPage } " +
      "media(type: ANIME, isAdult: false, sort: $sort, status_in: $status, format_in: $formats) { " + CARD + " } } }";
    var topGen = 0;
    function loadTopPage(reset) {
      if (reset) { skeleton(tbox, 12); }
      var gen = ++topGen, pgNo = tpage;
      var sort = ["SCORE_DESC"], status = null;
      if (filter === "airing") { sort = ["SCORE_DESC"]; status = ["RELEASING"]; }
      else if (filter === "bypopularity") { sort = ["POPULARITY_DESC"]; }
      else if (filter === "favorites") { sort = ["FAVOURITES_DESC"]; }
      else if (filter === "upcoming") { sort = ["POPULARITY_DESC"]; status = ["NOT_YET_RELEASED"]; }
      chartLoad({
        url: "/assets/data/top-" + (filter || "rated") + "-" + (tformat || "all") + "-p" + pgNo + ".json",
        once: !reset,
        live: function () {
          return anilist("top:" + filter + ":" + tformat + ":" + pgNo, TOP_Q,
            { page: pgNo, sort: sort, status: status, formats: formatBucket(tformat) });
        },
        render: function (d) {
          if (gen !== topGen) return;
          var pg = d.Page || {};
          var list = (pg.media || []).map(function (m) { return normMedia(m); });
          if (reset) fillGrid(tbox, list, true);
          else {
            var g = tbox.querySelector(".grid");
            if (!g) { fillGrid(tbox, list, true); return; }
            list.forEach(function (a, i) { g.appendChild(card(a, (pgNo - 1) * 25 + i + 1)); });
          }
          if (pg.pageInfo && pg.pageInfo.hasNextPage) {
            loadMoreBtn(tbox, function (btn) { tpage++; loadTopPage(false); btn.remove(); });
          }
        },
        fail: function () { if (gen === topGen && reset) errorState(tbox, function () { loadTopPage(true); }); }
      });
    }
    loadTopPage(true);
  }

  /* ================= MOVIES ================= */
  if (page === "movies") {
    var mbox = document.getElementById("movies-grid");
    var mfilter = "", mpage = 1;
    document.querySelectorAll("[data-movie-btn]").forEach(function (b) {
      b.addEventListener("click", function () {
        document.querySelectorAll("[data-movie-btn]").forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        b.setAttribute("aria-pressed", "true");
        mfilter = b.getAttribute("data-movie-btn");
        mpage = 1; loadMoviePage(true);
      });
    });
    var MOV_Q = "query ($page: Int, $sort: [MediaSort]) { Page(page: $page, perPage: 25) { pageInfo { hasNextPage } " +
      "media(type: ANIME, isAdult: false, format: MOVIE, sort: $sort) { " + CARD + " } } }";
    var moviesGen = 0;
    function loadMoviePage(reset) {
      if (reset) skeleton(mbox, 12);
      var gen = ++moviesGen, pgNo = mpage;
      var sort = ["SCORE_DESC"];
      if (mfilter === "bypopularity") sort = ["POPULARITY_DESC"];
      else if (mfilter === "favorite") sort = ["FAVOURITES_DESC"];
      chartLoad({
        url: "/assets/data/movies-" + (mfilter || "rated") + "-p" + pgNo + ".json",
        once: !reset,
        live: function () {
          return anilist("movies:" + mfilter + ":" + pgNo, MOV_Q, { page: pgNo, sort: sort });
        },
        render: function (d) {
          if (gen !== moviesGen) return;
          var pg = d.Page || {};
          var list = (pg.media || []).map(function (m) { return normMedia(m); });
          if (reset) fillGrid(mbox, list, true);
          else {
            var g = mbox.querySelector(".grid");
            if (!g) { fillGrid(mbox, list, true); return; }
            list.forEach(function (a, i) { g.appendChild(card(a, (pgNo - 1) * 25 + i + 1)); });
          }
          if (pg.pageInfo && pg.pageInfo.hasNextPage) {
            loadMoreBtn(mbox, function (btn) { mpage++; loadMoviePage(false); btn.remove(); });
          }
        },
        fail: function () { if (gen === moviesGen && reset) errorState(mbox, function () { loadMoviePage(true); }); }
      });
    }
    loadMoviePage(true);
  }

  /* ================= SCHEDULE ================= */
  if (page === "schedule") {
    var sbox = document.getElementById("sched-list");
    /* JS-rendered timezone note (the static intro copy is build.py's):
       every row below shows the visitor's local time first, JST second. */
    if (sbox && sbox.parentNode) {
      var tzName = localTzName();
      var tzNote = h("p", "muted small",
        "Times are shown in your timezone" + (tzName ? " (" + tzName + ")" : "") +
        " first, with Japan time (JST) alongside each show.");
      tzNote.id = "sched-tz-note";
      sbox.parentNode.insertBefore(tzNote, sbox);
    }
    var todayName = DAYS[jstNow().getUTCDay()];
    document.querySelectorAll("[data-day-btn]").forEach(function (b) {
      if (b.getAttribute("data-day-btn") === todayName) b.setAttribute("aria-pressed", "true");
      b.addEventListener("click", function () {
        document.querySelectorAll("[data-day-btn]").forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        b.setAttribute("aria-pressed", "true");
        loadDay(b.getAttribute("data-day-btn"));
      });
    });
    var SCHED_Q = "query ($page: Int, $start: Int, $end: Int) { Page(page: $page, perPage: 50) { pageInfo { hasNextPage } " +
      "airingSchedules(airingAt_greater: $start, airingAt_lesser: $end, sort: [TIME]) { episode airingAt media { " + CARD + " } } } }";
    function loadDay(day) {
      sbox.innerHTML = "";
      var sk = h("div", "skel"); sk.appendChild(h("div")); sk.appendChild(h("div")); sbox.appendChild(sk);
      var win = jstDayWindow(day);
      var entries = [];
      function fetchPage(p) {
        return anilist("sched:" + win.start + ":" + p, SCHED_Q, { page: p, start: win.start, end: win.end })
          .then(function (d) {
            var pg = d.Page || {};
            (pg.airingSchedules || []).forEach(function (e) {
              if (e.media) entries.push({ episode: e.episode, airingAt: e.airingAt, media: normMedia(e.media) });
            });
            if (pg.pageInfo && pg.pageInfo.hasNextPage && p < 4) return fetchPage(p + 1);
          });
      }
      fetchPage(1).then(function () {
        sbox.innerHTML = "";
        if (!entries.length) { sbox.appendChild(h("div", "state", "No shows listed for this day.")); return; }
        entries.forEach(function (e) { sbox.appendChild(schedRow(e, true)); });
      }).catch(function () { errorState(sbox, function () { loadDay(day); }); });
    }
    loadDay(todayName);
    startCdTicker();
  }

  /* ================= GENRE + SEARCH (shared list loader) ================= */
  var LIST_Q = "query ($page: Int, $genre: String, $search: String) { Page(page: $page, perPage: 24) { pageInfo { hasNextPage } " +
    "media(type: ANIME, isAdult: false, genre_in: $genre, search: $search, sort: $sort) { " + CARD + " } } }";
  function simpleList(boxId, vars, cachePrefix, hooks) {
    var box = document.getElementById(boxId);
    var pg = 1;
    function load(reset) {
      if (reset) { pg = 1; skeleton(box, 12); }
      var v = { page: pg, genre: vars.genre || null, search: vars.search || null };
      var q = LIST_Q.replace("$sort", vars.sort || "[SCORE_DESC]");
      anilist(cachePrefix + ":" + pg, q, v).then(function (d) {
        var p = d.Page || {};
        var list = (p.media || []).map(function (m) { return normMedia(m); });
        if (reset) fillGrid(box, list);
        else {
          var g = box.querySelector(".grid");
          list.forEach(function (a) { g.appendChild(card(a)); });
        }
        if (p.pageInfo && p.pageInfo.hasNextPage) {
          loadMoreBtn(box, function (btn) { pg++; load(false); btn.remove(); });
        }
        if (hooks && hooks.onOk) hooks.onOk();
      }).catch(function () {
        if (!reset) return;
        if (hooks && hooks.onFail) hooks.onFail();
        else errorState(box, function () { load(true); });
      });
    }
    load(true);
  }
  if (page === "genre") {
    var gname = main.getAttribute("data-genre-name");
    var gbox = document.getElementById("genre-grid");
    var gformat = "", gpg = 1;
    document.querySelectorAll("[data-genre-format]").forEach(function (b) {
      b.addEventListener("click", function () {
        document.querySelectorAll("[data-genre-format]").forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        b.setAttribute("aria-pressed", "true");
        gformat = b.getAttribute("data-genre-format");
        loadGenre(true);
      });
    });
    var GENRE_Q = "query ($page: Int, $genre: String, $formats: [MediaFormat]) { Page(page: $page, perPage: 24) { pageInfo { hasNextPage } " +
      "media(type: ANIME, isAdult: false, genre_in: $genre, format_in: $formats, sort: [SCORE_DESC]) { " + CARD + " } } }";
    var genreGen = 0;
    function loadGenre(reset) {
      if (reset) { gpg = 1; skeleton(gbox, 12); }
      var gen = ++genreGen, pgNo = gpg;
      var gslug = (gname || "").toLowerCase().replace(/\s+/g, "-");
      chartLoad({
        url: "/assets/data/genre-" + gslug + "-" + (gformat || "all") + "-p" + pgNo + ".json",
        once: !reset,
        live: function () {
          return anilist("genre:" + gname + ":" + gformat + ":" + pgNo, GENRE_Q,
            { page: pgNo, genre: gname, formats: formatBucket(gformat) });
        },
        render: function (d) {
          if (gen !== genreGen) return;
          var p = d.Page || {};
          var list = (p.media || []).map(function (m) { return normMedia(m); })
            .filter(function (a) { return a.format !== "CM" && a.format !== "PV"; });
          if (reset) fillGrid(gbox, list);
          else {
            var g = gbox.querySelector(".grid");
            if (!g) { fillGrid(gbox, list); return; }
            list.forEach(function (a) { g.appendChild(card(a)); });
          }
          if (p.pageInfo && p.pageInfo.hasNextPage) {
            loadMoreBtn(gbox, function (btn) { gpg++; loadGenre(false); btn.remove(); });
          }
        },
        fail: function () { if (gen === genreGen && reset) errorState(gbox, function () { loadGenre(true); }); }
      });
    }
    loadGenre(true);
  }
  /* Manga twin of LIST_Q for search results. */
  var LIST_Q_M = "query ($page: Int, $search: String) { Page(page: $page, perPage: 24) { pageInfo { hasNextPage } " +
    "media(type: MANGA, isAdult: false, search: $search, sort: [SEARCH_MATCH]) { " + CARD + " } } }";
  function simpleMangaList(boxId, search, cachePrefix, hooks) {
    var box = document.getElementById(boxId);
    if (!box) return;
    var pg = 1;
    function load(reset) {
      if (reset) { pg = 1; skeleton(box, 12); }
      anilist(cachePrefix + ":" + pg, LIST_Q_M, { page: pg, search: search }).then(function (d) {
        var p = d.Page || {};
        var list = (p.media || []).map(function (m) { return normMedia(m, true); });
        if (reset) fillGridM(box, list);
        else {
          var g = box.querySelector(".grid");
          list.forEach(function (m) { g.appendChild(mangaCard(m)); });
        }
        if (p.pageInfo && p.pageInfo.hasNextPage) {
          loadMoreBtn(box, function (btn) { pg++; load(false); btn.remove(); });
        }
        if (hooks && hooks.onOk) hooks.onOk();
      }).catch(function () {
        if (!reset) return;
        if (hooks && hooks.onFail) hooks.onFail();
        else errorState(box, function () { load(true); });
      });
    }
    load(true);
  }

  /* ---------- search snapshot fallback (Phase 2) ----------
     /search/ is live-only by design, so a blocked AniList used to mean a
     dead search page. When the live search fails (or stalls in the
     request queue), the baked catalogue index at
     /assets/data/search-index.json is matched locally instead and the
     results render through the same card renderers, honestly labelled
     as snapshot results. Live results stay primary: a live success
     re-renders its grid (replacing any snapshot cards) and removes the
     snapshot label for that section.
     Index record contract: {id, anilistId, malId, type, format, score,
     popularity, cover, titles:{romaji, english, native}}. The file may
     be a bare array or an object carrying the array under
     records/results/items. score is read defensively: >10 is taken as
     AniList's 0–100 averageScore, otherwise as a 0–10 score. */
  function indexRecordToRaw(r) {
    if (!r) return null;
    var avg = null;
    if (r.score != null && !isNaN(Number(r.score))) {
      var s = Number(r.score);
      avg = s > 10 ? s : Math.round(s * 10);
    }
    return {
      id: r.anilistId != null ? r.anilistId : r.id,
      idMal: r.malId != null ? r.malId : null,
      type: r.type, format: r.format,
      averageScore: avg, popularity: r.popularity,
      title: r.titles || {},
      coverImage: r.cover ? { large: r.cover, medium: r.cover } : {}
    };
  }
  function indexMatchRank(titles, nq) {
    var best = -1;
    ["romaji", "english", "native"].forEach(function (k) {
      var nt = normTitleText(titles && titles[k]);
      if (!nt) return;
      var r = nt === nq ? 0 : (nt.indexOf(nq) === 0 ? 1 : (nt.indexOf(nq) >= 0 ? 2 : -1));
      if (r >= 0 && (best < 0 || r < best)) best = r;
    });
    return best;
  }
  /* The index is loaded once and processed once: records are deduped by
     anilistId (keep first — search-index.json double-lists the 4 known
     Kitsu shared-ID pairs, which otherwise surface one AniList id under
     two names) and each record's normalised titles + title tokens are
     precomputed so the fuzzy pass below stays cheap. Resolves null when
     the index file itself could not be loaded. */
  var searchIndexProcessed = null;
  function loadSearchIndex() {
    if (searchIndexProcessed) return searchIndexProcessed;
    searchIndexProcessed = bakedJson("/assets/data/search-index.json").then(function (data) {
      if (!data) return null;
      var records = Array.isArray(data) ? data : (data.records || data.results || data.items || []);
      var seen = {}, out = [];
      records.forEach(function (r) {
        if (!r) return;
        var key = r.anilistId != null ? r.anilistId : (r.id != null ? r.id : null);
        if (key != null) {
          if (seen[String(key)]) return;
          seen[String(key)] = 1;
        }
        var normTitles = ["romaji", "english", "native"]
          .map(function (k) { return normTitleText(r.titles && r.titles[k]); })
          .filter(function (t) { return !!t; });
        var tokens = [], tseen = {};
        normTitles.forEach(function (t) {
          t.split(" ").forEach(function (tok) {
            if (tok && !tseen[tok]) { tseen[tok] = 1; tokens.push(tok); }
          });
        });
        out.push({ r: r, tokens: tokens,
                   fullFuzzy: normTitles.map(function (t) { return t.replace(/ /g, ""); }) });
      });
      return out;
    });
    return searchIndexProcessed;
  }
  /* Fuzzy normalisation: lowercase, punctuation and spaces stripped
     entirely, so "friern" compares directly against "frieren". */
  function fuzzyStrip(s) {
    return String(s || "").toLowerCase()
      .replace(/[^a-z0-9\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]+/g, "");
  }
  /* Levenshtein distance, but only exact when it is <= 2 (anything
     larger returns 3 without finishing the matrix work that matters). */
  function editDistanceLe2(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 3;
    if (a === b) return 0;
    var prev = [], cur = [], i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur[0] = i;
      var rowMin = cur[0];
      for (j = 1; j <= b.length; j++) {
        var cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
        if (cur[j] < rowMin) rowMin = cur[j];
      }
      if (rowMin > 2) return 3;
      var tmp = prev; prev = cur; cur = tmp;
    }
    return prev[b.length];
  }
  /* Resolves {anime:[normMedia], manga:[normMedia]} ranked exact >
     prefix > substring with popularity as tiebreak — or null when the
     index file itself could not be loaded. When the normal ranking finds
     nothing at all, a fuzzy pass compares the stripped query against
     each record's title tokens and full titles at edit distance <= 2
     and returns the best <= 8 matches through the same rendering path,
     so a misspelling like "friern" still finds Frieren. */
  function searchIndexLocal(query) {
    var nq = normTitleText(query);
    if (!nq) return Promise.resolve({ anime: [], manga: [] });
    return loadSearchIndex().then(function (entries) {
      if (!entries) return null;
      var anime = [], manga = [];
      entries.forEach(function (e) {
        var rank = indexMatchRank(e.r.titles, nq);
        if (rank < 0) return;
        var raw = indexRecordToRaw(e.r);
        if (!raw) return;
        var item = { rank: rank, pop: Number(e.r.popularity) || 0, raw: raw };
        if (e.r.type === "MANGA") manga.push(item); else anime.push(item);
      });
      function byRank(x, y) { return (x.rank - y.rank) || (y.pop - x.pop); }
      anime.sort(byRank); manga.sort(byRank);
      if (!anime.length && !manga.length) {
        var fq = fuzzyStrip(query);
        if (!fq) return { anime: [], manga: [] };
        var cand = [];
        entries.forEach(function (e) {
          var best = 3;
          e.tokens.concat(e.fullFuzzy).forEach(function (t) {
            if (!t) return;
            var d = editDistanceLe2(fq, t);
            if (d < best) best = d;
          });
          if (best > 2) return;
          var raw = indexRecordToRaw(e.r);
          if (!raw) return;
          cand.push({ dist: best, pop: Number(e.r.popularity) || 0, raw: raw, manga: e.r.type === "MANGA" });
        });
        cand.sort(function (x, y) { return (x.dist - y.dist) || (y.pop - x.pop); });
        var fanime = [], fmanga = [];
        cand.slice(0, 8).forEach(function (c) {
          (c.manga ? fmanga : fanime).push(normMedia(c.raw, c.manga));
        });
        return { anime: fanime, manga: fmanga };
      }
      return {
        anime: anime.slice(0, 48).map(function (i) { return normMedia(i.raw); }),
        manga: manga.slice(0, 48).map(function (i) { return normMedia(i.raw, true); })
      };
    });
  }
  if (page === "search") {
    var q = new URLSearchParams(location.search).get("q") || "";
    document.getElementById("search-title").textContent = q ? "Results for “" + q + "”" : "Search anime & manga";
    var inp = document.querySelector("form[data-search] input");
    if (inp && q) inp.value = q;
    if (q) {
      /* Live search is primary. If it fails (AniList blocked) or stalls,
         the baked snapshot index answers instead, labelled as such; a
         late live success replaces the snapshot cards in its section
         and drops that section's label. The header search lands here
         too (it routes to /search/?q=), so it shares this fallback. */
      var liveA = false, liveM = false, snapShown = false;
      var noteA = null, noteM = null;
      var gridA = document.getElementById("search-grid");
      var gridM = document.getElementById("search-manga-grid");
      function snapNote() {
        return h("p", "muted small snapshot-note",
          "Showing the AniMint snapshot — live database unreachable. These results come from the site's baked catalogue snapshot and may not include every title.");
      }
      function showSnapshot() {
        if (snapShown) return;
        snapShown = true;
        searchIndexLocal(q).then(function (res) {
          if (!res) { /* no live data AND no snapshot: the honest busy state */
            if (!liveA) errorState(gridA, function () { location.reload(); });
            if (!liveM && gridM) errorState(gridM, function () { location.reload(); });
            return;
          }
          if (!liveA && gridA) {
            noteA = snapNote();
            gridA.parentNode.insertBefore(noteA, gridA);
            fillGrid(gridA, res.anime);
          }
          if (!liveM && gridM) {
            noteM = snapNote();
            gridM.parentNode.insertBefore(noteM, gridM);
            fillGridM(gridM, res.manga);
          }
        });
      }
      simpleList("search-grid", { search: q, sort: "[SEARCH_MATCH]" }, "search:" + q.toLowerCase(), {
        onOk: function () { liveA = true; if (noteA) { noteA.remove(); noteA = null; } },
        onFail: showSnapshot
      });
      simpleMangaList("search-manga-grid", q, "searchm:" + q.toLowerCase(), {
        onOk: function () { liveM = true; if (noteM) { noteM.remove(); noteM = null; } },
        onFail: showSnapshot
      });
      /* a live call stuck behind the rate-limit queue shouldn't leave
         skeletons up forever — the snapshot answers after a few seconds
         and live data still replaces it if it ever lands */
      setTimeout(function () { if (!liveA || !liveM) showSnapshot(); }, 4000);
    } else {
      document.getElementById("search-grid").appendChild(h("div", "state", "Type a title above to search the whole AniList database — anime and manga."));
      var smg = document.getElementById("search-manga-grid");
      if (smg) smg.style.display = "none";
      var smt = document.getElementById("search-manga-title");
      if (smt) smt.style.display = "none";
    }
  }

  /* ================= TRENDING ================= */
  if (page === "trending") {
    var trBox = document.getElementById("trend-grid");
    var anBox = document.getElementById("anticip-grid");
    skeleton(trBox, 12); if (anBox) skeleton(anBox, 6);
    chartLoad({
      url: "/assets/data/trending-now.json",
      live: function () {
        return anilist("trending:now",
          "query { Page(page: 1, perPage: 24) { media(type: ANIME, isAdult: false, sort: [TRENDING_DESC]) { " + CARD + " } } }",
          {});
      },
      render: function (d) {
        fillGrid(trBox, ((d.Page && d.Page.media) || []).map(function (m) { return normMedia(m); }), true);
      },
      fail: function () { errorState(trBox, function () { location.reload(); }); }
    });
    var nd = new Date(); nd.setMonth(nd.getMonth() + 3);
    var nS = anilistSeasonOf(nd);
    var nSeason = nS.season, nYear = nS.year;
    if (anBox) chartLoad({
      url: "/assets/data/trending-next.json",
      live: function () {
        return anilist("trending:next:" + nSeason + ":" + nYear,
          "query ($season: MediaSeason, $year: Int) { Page(page: 1, perPage: 12) { media(season: $season, seasonYear: $year, type: ANIME, isAdult: false, status: NOT_YET_RELEASED, sort: [POPULARITY_DESC]) { " + CARD + " } } }",
          { season: nSeason, year: nYear });
      },
      render: function (d) {
        fillGrid(anBox, ((d.Page && d.Page.media) || []).map(function (m) { return normMedia(m); }), true);
      },
      fail: function () { errorState(anBox, function () { location.reload(); }); }
    });
  }

  /* ================= UPCOMING =================
     Not-yet-released anime & manga with honest release timing. The baked
     snapshot (upcoming.json, built from Kitsu) renders first; live AniList
     data replaces it when it answers. A ticking countdown exists ONLY for
     a title with a full announced date. Season/year announcements show
     their window plus "exact date not announced yet" and no countdown —
     no title is ever given a date the source didn't announce. */
  if (page === "upcoming") {
    var uaBox = document.getElementById("upcoming-anime");
    var umBox = document.getElementById("upcoming-manga");
    var updBox = document.getElementById("upcoming-updated");
    var MONTHS_FULL = ["January", "February", "March", "April", "May", "June", "July",
      "August", "September", "October", "November", "December"];
    function dateEpoch(rel) { /* start of the release day in Japan */
      return Math.floor((Date.UTC(rel.y, rel.m - 1, rel.d) - 9 * 3600 * 1000) / 1000);
    }
    function relOfRaw(m) {
      var sd = m.startDate || {};
      if (sd.year && sd.month && sd.day) return { kind: "date", y: sd.year, m: sd.month, d: sd.day };
      if (m.season && m.seasonYear) {
        return { kind: "window", label: m.season[0].toUpperCase() + m.season.slice(1).toLowerCase() + " " + m.seasonYear };
      }
      if (sd.year && sd.month) return { kind: "window", label: MONTHS_FULL[sd.month - 1] + " " + sd.year };
      if (sd.year) return { kind: "window", label: String(sd.year) };
      return { kind: "announced" };
    }
    function winKey(label) {
      var year = 9999, idx = 13;
      var ym = /(\d{4})/.exec(label || "");
      if (ym) year = parseInt(ym[1], 10);
      var low = (label || "").toLowerCase();
      if (low.indexOf("winter") >= 0) idx = 1;
      else if (low.indexOf("spring") >= 0) idx = 4;
      else if (low.indexOf("summer") >= 0) idx = 7;
      else if (low.indexOf("fall") >= 0 || low.indexOf("autumn") >= 0) idx = 10;
      else for (var i = 0; i < 12; i++) {
        if (low.indexOf(MONTHS_FULL[i].toLowerCase()) >= 0) { idx = i + 1; break; }
      }
      return [year, idx];
    }
    function upCmp(x, y) {
      var rx = x._rel.kind === "date" ? 0 : x._rel.kind === "window" ? 1 : 2;
      var ry = y._rel.kind === "date" ? 0 : y._rel.kind === "window" ? 1 : 2;
      if (rx !== ry) return rx - ry;
      if (rx === 0) return (x._epoch - y._epoch) || ((y.members || 0) - (x.members || 0));
      if (rx === 1) {
        var kx = winKey(x._rel.label), ky = winKey(y._rel.label);
        if (kx[0] !== ky[0]) return kx[0] - ky[0];
        if (kx[1] !== ky[1]) return kx[1] - ky[1];
      }
      return (y.members || 0) - (x.members || 0);
    }
    function fmtUp(ms) {
      var s = Math.max(0, Math.floor(ms / 1000));
      var d = Math.floor(s / 86400), hh = Math.floor((s % 86400) / 3600),
          mm = Math.floor((s % 3600) / 60), ss = s % 60;
      if (d > 0) return d + "d " + hh + "h " + mm + "m";
      if (hh > 0) return hh + "h " + mm + "m " + ss + "s";
      return mm + "m " + ss + "s";
    }
    function startUpTicker() {
      function tick() {
        document.querySelectorAll("[data-cd-date]").forEach(function (n) {
          var at = parseInt(n.getAttribute("data-cd-date"), 10);
          if (isNaN(at)) return;
          var diff = at * 1000 - Date.now();
          var v = diff > 0 ? fmtUp(diff) : "Out now";
          if (n.textContent !== v) n.textContent = v;
        });
      }
      tick();
      setInterval(tick, 1000);
    }
    function upCard(a, manga) {
      var c = h("article", "acard");
      var link = h("a");
      link.href = manga ? "/manga/title/?id=" + a.mal_id : "/anime/?id=" + a.mal_id;
      armHint(link, manga ? "manga" : "anime", a.mal_id, titleOf(a));
      var p = h("div", "poster");
      p.appendChild(img(posterOf(a), titleOf(a) + " poster"));
      if (a.score) p.appendChild(h("span", "score", "★ " + a.score.toFixed(2)));
      link.appendChild(p);
      var body = h("div", "body");
      body.appendChild(h("div", "t", titleOf(a)));
      var meta = [];
      if (a.type) meta.push(a.type);
      if (a.members) meta.push(compactNum(a.members) + " waiting");
      body.appendChild(h("div", "meta", meta.join(" · ")));
      var rel = a._rel || { kind: "announced" };
      var relBox = h("div", "up-rel");
      if (rel.kind === "date") {
        var dstr = new Date(Date.UTC(rel.y, rel.m - 1, rel.d)).toLocaleDateString("en-GB",
          { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
        relBox.appendChild(h("div", "up-date", "📅 " + dstr));
        var cd = h("div", "up-cd");
        if (a._epoch * 1000 > Date.now()) {
          cd.setAttribute("data-cd-date", String(a._epoch));
          cd.textContent = fmtUp(a._epoch * 1000 - Date.now());
        } else cd.textContent = "Out now";
        relBox.appendChild(cd);
      } else if (rel.kind === "window") {
        relBox.appendChild(h("div", "up-date", "📅 " + rel.label));
        relBox.appendChild(h("div", "up-note", "Exact date not announced yet"));
      } else {
        relBox.appendChild(h("div", "up-date", "📅 Announced"));
        relBox.appendChild(h("div", "up-note", "Exact date not announced yet"));
      }
      body.appendChild(relBox);
      var tags = h("div", "tags");
      (a.genres || []).slice(0, 3).forEach(function (g) { tags.appendChild(h("span", "tag", g.name)); });
      body.appendChild(tags);
      link.appendChild(body);
      c.appendChild(link);
      return c;
    }
    function prepList(list, manga) {
      var items = (list || []).map(function (m) {
        var n = normMedia(m, manga);
        n._rel = m.release || relOfRaw(m);
        n._epoch = n._rel.kind === "date" ? dateEpoch(n._rel) : null;
        return n;
      }).filter(function (a) { return !!a.title; });
      items.sort(upCmp);
      return items;
    }
    function renderUpcoming(data) {
      function fill(box, list, manga) {
        if (!box) return;
        box.innerHTML = "";
        if (!list.length) {
          box.appendChild(h("div", "state", "No upcoming titles in the data right now — check back soon."));
          return;
        }
        var g = h("div", "grid");
        list.forEach(function (a) { g.appendChild(upCard(a, manga)); });
        box.appendChild(g);
      }
      fill(uaBox, prepList(data.anime, false), false);
      fill(umBox, prepList(data.manga, true), true);
      if (updBox) {
        updBox.textContent = data.generated
          ? "Snapshot built " + data.generated + " from Kitsu's catalogue; this list also refreshes live from AniList when it answers. Countdowns appear only where an exact release date has been announced."
          : "Live from AniList. Countdowns appear only where an exact release date has been announced.";
      }
      startUpTicker();
    }
    skeleton(uaBox, 12); if (umBox) skeleton(umBox, 6);
    var upRendered = false;
    bakedJson("/assets/data/upcoming.json").then(function (d) {
      if (d && (d.anime || d.manga)) { upRendered = true; renderUpcoming(d); }
    });
    var UP_CARD = CARD.replace("startDate { year }", "startDate { year month day }");
    function upLive(type, pages) {
      var all = [], pg = 1;
      function step() {
        return anilist("upcoming:" + type + ":" + pg,
          "query ($page: Int, $type: MediaType) { Page(page: $page, perPage: 50) { pageInfo { hasNextPage } " +
          "media(type: $type, isAdult: false, status: NOT_YET_RELEASED, sort: [POPULARITY_DESC]) { " + UP_CARD + " } } }",
          { page: pg, type: type }).then(function (d) {
            var p = d.Page || {};
            (p.media || []).forEach(function (m) { all.push(m); });
            if (p.pageInfo && p.pageInfo.hasNextPage && pg < pages) { pg++; return step(); }
            return all;
          });
      }
      return step();
    }
    Promise.all([upLive("ANIME", 4), upLive("MANGA", 2)]).then(function (res) {
      if (res[0].length || res[1].length) {
        upRendered = true;
        renderUpcoming({ anime: res[0], manga: res[1], generated: null });
      } else if (!upRendered) {
        errorState(uaBox, function () { location.reload(); });
      }
    }).catch(function () {
      if (!upRendered) {
        bakedJson("/assets/data/upcoming.json").then(function (d) {
          if (!d && !upRendered) errorState(uaBox, function () { location.reload(); });
        });
      }
    });
  }

  /* ================= MY LIST ================= */
  if (page === "mylist") {
    var mlBox = document.getElementById("mylist-grid");
    function mlIds() { try { return JSON.parse(localStorage.getItem("am:mylist") || "[]"); } catch (e) { return []; } }
    var clearBtn = document.getElementById("mylist-clear");
    if (clearBtn) clearBtn.addEventListener("click", function () {
      try { localStorage.removeItem("am:mylist"); } catch (e) {}
      location.reload();
    });
    var ids = mlIds();
    if (!ids.length) {
      mlBox.appendChild(h("div", "state", "Your list is empty. Open any anime and tap \u201c＋ Add to My List\u201d to pin it here."));
    } else {
      skeleton(mlBox, Math.min(12, ids.length));
      anilist("mylist:" + ids.join(","),
        "query ($ids: [Int]) { Page(page: 1, perPage: 50) { media(id_in: $ids, isAdult: false) { " + CARD + " } } }",
        { ids: ids }).then(function (d) {
          var byId = {};
          ((d.Page && d.Page.media) || []).forEach(function (m) { byId[m.id] = normMedia(m); });
          var ordered = ids.map(function (i) { return byId[i]; }).filter(Boolean);
          mlBox.innerHTML = "";
          if (!ordered.length) { mlBox.appendChild(h("div", "state", "Those titles could not be loaded — try again in a moment.")); return; }
          var g = h("div", "grid");
          ordered.forEach(function (a) { g.appendChild(card(a)); });
          mlBox.appendChild(g);
        }).catch(function () { errorState(mlBox, function () { location.reload(); }); });
    }
  }

  /* ================= WATCHLIST (Wave F) =================
     Renders ONLY from the local store — no API calls and no baked-file
     fetches, so it works even where the live database is unreachable.
     The total + progress bar exist solely for entries whose own card /
     title-page render stated an episode count when they were saved
     (total != null); every other entry shows a bare "watched: N"
     counter with no total text and no progress element in the DOM. */
  if (page === "watchlist") {
    var wBox = document.getElementById("watchlist-list");
    var wClear = document.getElementById("watchlist-clear");
    if (wClear) wClear.addEventListener("click", function () {
      try { localStorage.removeItem(WL_KEY); } catch (e) {}
      renderWatchlist();
    });
    function renderWatchlist() {
      var list = wlLoad();
      wBox.innerHTML = "";
      if (!list.length) {
        wBox.appendChild(h("div", "state", "Your watchlist is empty. Tap “🔖 Save to Watchlist” on any anime card or title page and it will wait for you here — on this device only."));
        return;
      }
      list.forEach(function (e) { wBox.appendChild(wlRow(e)); });
    }
    function wlRow(e) {
      var row = h("div", "wl-row");
      row.setAttribute("data-wl-row", String(e.id));
      if (e.img) {
        var il = h("a"); il.href = e.url;
        il.appendChild(img(e.img, e.title + " poster", "wl-thumb"));
        row.appendChild(il);
      }
      var mid = h("div", "wl-mid");
      var tl = h("a", "wl-title", e.title); tl.href = e.url; mid.appendChild(tl);
      var track = h("div", "wl-track");
      track.appendChild(h("span", "wl-lab", "Episodes watched"));
      var dec = h("button", "wl-step", "−"); dec.type = "button";
      dec.setAttribute("data-wl-dec", ""); dec.setAttribute("aria-label", "One fewer episode watched of " + e.title);
      var inp = h("input", "wl-num"); inp.type = "number"; inp.min = "0"; inp.step = "1";
      inp.value = String(e.watched || 0);
      inp.setAttribute("data-wl-input", ""); inp.setAttribute("aria-label", "Episodes of " + e.title + " you have watched");
      var inc = h("button", "wl-step", "+"); inc.type = "button";
      inc.setAttribute("data-wl-inc", ""); inc.setAttribute("aria-label", "One more episode watched of " + e.title);
      track.appendChild(dec); track.appendChild(inp); track.appendChild(inc);
      var fill = null;
      if (e.total != null) {
        track.appendChild(h("span", "wl-total", "of " + e.total + " episodes"));
        var bar = h("div", "wl-bar");
        fill = h("div", "wl-fill"); fill.setAttribute("data-wl-fill", "");
        fill.style.width = Math.min(100, ((e.watched || 0) / e.total) * 100) + "%";
        bar.appendChild(fill);
        mid.appendChild(track); mid.appendChild(bar);
      } else {
        mid.appendChild(track);
      }
      row.appendChild(mid);
      var rm = h("button", "btn ghost wl-rm", "Remove"); rm.type = "button";
      rm.setAttribute("data-wl-remove", "");
      rm.addEventListener("click", function () { wlToggle(e); renderWatchlist(); wlPaint(); });
      row.appendChild(rm);
      function sync(n) {
        wlSetWatched(e.id, n);
        var cur = wlLoad(), i = wlIndex(cur, e.id);
        var w = i >= 0 ? (cur[i].watched || 0) : 0;
        inp.value = String(w);
        if (fill) fill.style.width = Math.min(100, (w / e.total) * 100) + "%";
      }
      dec.addEventListener("click", function () { sync((parseInt(inp.value, 10) || 0) - 1); });
      inc.addEventListener("click", function () { sync((parseInt(inp.value, 10) || 0) + 1); });
      inp.addEventListener("change", function () { sync(parseInt(inp.value, 10) || 0); });
      return row;
    }
    renderWatchlist();
  }

  /* ================= FINDER ================= */
  if (page === "finder") {
    var chosen = {};
    document.querySelectorAll("[data-genre-chip]").forEach(function (chip) {
      chip.addEventListener("click", function () {
        var name = chip.getAttribute("data-genre-chip");
        if (chosen[name]) { delete chosen[name]; chip.setAttribute("aria-pressed", "false"); }
        else {
          if (Object.keys(chosen).length >= 3) return;
          chosen[name] = true; chip.setAttribute("aria-pressed", "true");
        }
      });
    });
    var fbox = document.getElementById("finder-results");
    /* One-line "why this pick" built ONLY from fields the record itself
       carries: the genres it shares with the selected chips (or its own
       first genres when no chips were picked), its score, its status,
       its episode count and its format. Rendered as <p class="finder-why">
       appended to the card — the CSS worker styles .finder-why. */
    function finderWhy(a, selected) {
      var mine = (a.genres || []).map(function (g) { return g.name; });
      var shared = mine.filter(function (name) { return selected.indexOf(name) >= 0; });
      var head = (shared.length ? shared : mine).slice(0, 3).join(" · ");
      var tail = [];
      if (a.score) tail.push("scored " + a.score.toFixed(1));
      var run = [];
      if (a.rawStatus === "FINISHED") run.push("finished");
      else if (a.rawStatus === "RELEASING") run.push("airing");
      if (a.episodes) run.push(a.episodes + "-episode");
      if (a.type) run.push(a.type);
      if (run.length) tail.push(run.join(" "));
      if (!head) return tail.join(", ");
      return tail.length ? head + " — " + tail.join(", ") : head;
    }
    function fillGridFinder(list, selected) {
      fbox.innerHTML = "";
      if (!list.length) {
        fbox.appendChild(h("div", "state", "Nothing found for this selection — try widening it."));
        return;
      }
      var g = h("div", "grid");
      list.forEach(function (a) {
        var c = card(a);
        var why = finderWhy(a, selected);
        if (why) c.appendChild(h("p", "finder-why", why));
        g.appendChild(c);
      });
      fbox.appendChild(g);
    }
    var FINDER_Q = "query ($genres: [String], $formats: [MediaFormat], $status: [MediaStatus], $score: Int) { Page(page: 1, perPage: 18) { " +
      "media(type: ANIME, isAdult: false, genre_in: $genres, format_in: $formats, status_in: $status, averageScore_greater: $score, sort: [SCORE_DESC]) { " + CARD + " } } }";
    document.getElementById("finder-go").addEventListener("click", function () {
      var names = Object.keys(chosen);
      var type = document.getElementById("f-type").value;
      var status = document.getElementById("f-status").value;
      var score = document.getElementById("f-score").value;
      var formats = null;
      if (type === "tv") formats = ["TV", "TV_SHORT"];
      else if (type === "movie") formats = ["MOVIE"];
      else if (type === "ova") formats = ["OVA"];
      else if (type === "ona") formats = ["ONA"];
      var statuses = null;
      if (status === "complete") statuses = ["FINISHED"];
      else if (status === "airing") statuses = ["RELEASING"];
      skeleton(fbox, 9);
      anilist("finder:" + names.join(",") + ":" + type + ":" + status + ":" + score, FINDER_Q,
        { genres: names.length ? names : null, formats: formats, status: statuses,
          score: score ? Math.round(parseFloat(score) * 10) - 1 : null })
        .then(function (d) { fillGridFinder(((d.Page && d.Page.media) || []).map(function (m) { return normMedia(m); }), names); })
        .catch(function () { errorState(fbox, function () { document.getElementById("finder-go").click(); }); });
    });
    document.getElementById("finder-random").addEventListener("click", function () {
      var btn = this; btn.disabled = true; btn.textContent = "Rolling…";
      anilist("pool:popular",
        "query { Page(page: 1, perPage: 50) { media(type: ANIME, isAdult: false, sort: [POPULARITY_DESC]) { id idMal } } }",
        {}).then(function (d) {
          var pool = (d.Page && d.Page.media) || [];
          if (!pool.length) throw new Error("empty");
          var pick = pool[Math.floor(Math.random() * pool.length)];
          location.href = "/anime/?id=" + (pick.idMal || pick.id);
        }).catch(function () { btn.disabled = false; btn.textContent = "Surprise me — random anime"; });
    });
  }

  /* ================= ANIME DETAIL ================= */
  var REL_LABEL = { PREQUEL: "Prequel", SEQUEL: "Sequel", SIDE_STORY: "Side Story", SPIN_OFF: "Spin-off",
    ALTERNATIVE: "Alternative", PARENT: "Parent story", ADAPTATION: "Adaptation", SOURCE: "Source",
    CHARACTER: "Character", SUMMARY: "Summary", COMPILATION: "Compilation", CONTAINS: "Contains", OTHER: "Related" };
  function relEntries(rels, typeName, relType) {
    var out = [];
    (rels || []).forEach(function (e) {
      if (e.relationType !== relType || !e.node || e.node.type !== typeName) return;
      out.push({ mal_id: e.node.idMal || e.node.id, name: (e.node.title && (e.node.title.english || e.node.title.romaji)) || "Untitled" });
    });
    return out;
  }
  function relOthers(rels, typeName) {
    var out = [];
    (rels || []).forEach(function (e) {
      if (e.relationType === "PREQUEL" || e.relationType === "SEQUEL" || !e.node || e.node.type !== typeName) return;
      out.push({ rel: REL_LABEL[e.relationType] || e.relationType, mal_id: e.node.idMal || e.node.id,
        name: (e.node.title && (e.node.title.english || e.node.title.romaji)) || "Untitled" });
    });
    return out;
  }
  function renderCharacters(box, rawEdges, headingText) {
    var chBox = h("div"); chBox.appendChild(h("h2", null, headingText));
    var chRow = h("div", "char-row"); chBox.appendChild(chRow);
    box.appendChild(chBox);
    var edges = (rawEdges || []).slice().sort(function (x, y) {
      return (x.role === "MAIN" ? 0 : 1) - (y.role === "MAIN" ? 0 : 1);
    });
    var mains = edges.filter(function (e) { return e.role === "MAIN"; }).slice(0, 10);
    if (!mains.length) mains = edges.slice(0, 10);
    mains.forEach(function (e) {
      var c = e.node || {};
      var d = h("a", "char");
      d.href = "/character/?id=" + c.id;
      d.setAttribute("aria-label", ((c.name && c.name.full) || "") + " — character page");
      d.appendChild(img((c.image && (c.image.medium || c.image.large)) || "", ((c.name && c.name.full) || "") + " portrait"));
      d.appendChild(h("div", "n", (c.name && c.name.full) || ""));
      chRow.appendChild(d);
    });
    if (!mains.length) chBox.style.display = "none";
    return chBox;
  }
  /* ---------- official links (AniList externalLinks) ----------
     "▶ Watch — Officially" / "▶ Read — Officially": STREAMING entries are
     AniList's official watch/read destinations; INFO entries carry the
     official site and official info pages. SOCIAL entries are not watch
     links and never appear here. Labels are the platform names exactly as
     AniList returns them. Nothing is fabricated: a title whose record has
     no usable link renders no section at all. */
  function officialLinks(info, raw, kind) {
    var links = ((raw && raw.externalLinks) || []).filter(function (s) {
      return s && s.url && !s.isDisabled && (s.type === "STREAMING" || s.type === "INFO");
    });
    if (!links.length) return;
    var seen = {}, stream = [], infos = [];
    links.forEach(function (s) {
      if (seen[s.url]) return;
      seen[s.url] = 1;
      (s.type === "STREAMING" ? stream : infos).push(s);
    });
    var isManga = kind === "manga";
    info.appendChild(h("h3", null, isManga ? "▶ Read — Officially" : "▶ Watch — Officially"));
    function chips(list) {
      var sl = h("div", "stream-links");
      list.forEach(function (s) {
        var lnk = h("a", null, s.site);
        lnk.href = s.url; lnk.target = "_blank"; lnk.rel = "noopener";
        sl.appendChild(lnk);
      });
      info.appendChild(sl);
    }
    if (stream.length) chips(stream);
    if (infos.length) {
      if (stream.length) info.appendChild(h("p", "muted small", "Official site & info:"));
      chips(infos);
    }
    info.appendChild(h("p", "muted small", isManga
      ? "Official reading links from AniList. Availability changes by country. AniMint never hosts chapters or scans."
      : "Official streaming links from AniList. Availability changes by country. AniMint never hosts episodes."));
  }
  /* Format buckets for the TV / Movies / OVA & specials browsing split. */
  function formatBucket(key) {
    if (key === "tv") return ["TV", "TV_SHORT"];
    if (key === "movie") return ["MOVIE"];
    if (key === "ova") return ["OVA", "SPECIAL", "ONA"];
    return null;
  }
  /* ---------- detail id-space map + snapshot fallback (W2) ----------
     External sites (Dreamland) link /anime/?id=<AniList id> with no
     title hint, and some AniList ids numerically equal a DIFFERENT
     title's MAL id — the historic MAL-first lookup could then silently
     render the wrong anime. /assets/data/id-map.json (generated) lists
     which numeric ids exist in which space: {anilist:[ids], mal:[ids]}.
     It is fetched lazily, once (the promise is cached); when it cannot
     be loaded the historic behaviour below is kept exactly. */
  var idMapPromise = null;
  function loadIdMap() {
    if (idMapPromise) return idMapPromise;
    idMapPromise = bakedJson("/assets/data/id-map.json").then(function (d) {
      if (!d) return null;
      var out = { anilist: {}, mal: {} };
      function fill(dst, list) {
        (Array.isArray(list) ? list : []).forEach(function (v) {
          if (v != null && !isNaN(Number(v))) dst[String(Number(v))] = 1;
        });
      }
      fill(out.anilist, d.anilist || d.anilistIds);
      fill(out.mal, d.mal || d.malIds);
      return out;
    }).catch(function () { return null; });
    return idMapPromise;
  }
  /* /assets/data/title-fallback.json (generated) holds rich baked
     records keyed by AniList id, each with a "staticUrl" to its full
     AniMint page. Fetched lazily, once (the promise is cached); a
     missing/unloadable file simply means no snapshot is available. */
  var titleFallbackPromise = null;
  function loadTitleFallback() {
    if (titleFallbackPromise) return titleFallbackPromise;
    titleFallbackPromise = bakedJson("/assets/data/title-fallback.json")
      .catch(function () { return null; });
    return titleFallbackPromise;
  }
  function fallbackTypeOk(rec, typeName) {
    if (!rec || !rec.type) return true;
    return String(rec.type).toUpperCase() === typeName;
  }
  /* Finds the snapshot record for a detail-page arrival: direct hit by
     AniList id first (the file is keyed by it), else a reverse match on
     the record's own idMal (arrivals from AniMint's own cards carry a
     MAL-space id). Returns null when nothing honestly matches. */
  function fallbackRecordFor(data, id, typeName) {
    if (!data) return null;
    var entries = [];
    if (Array.isArray(data)) {
      entries = data.map(function (r) { return { key: null, rec: r }; });
    } else {
      var src = (data.records && typeof data.records === "object") ? data.records
        : (data.items && typeof data.items === "object") ? data.items : data;
      if (Array.isArray(src)) {
        entries = src.map(function (r) { return { key: null, rec: r }; });
      } else if (src && typeof src === "object") {
        Object.keys(src).forEach(function (k) {
          if (src[k] && typeof src[k] === "object") entries.push({ key: k, rec: src[k] });
        });
      }
    }
    var i, e;
    for (i = 0; i < entries.length; i++) {
      e = entries[i];
      var aid = e.rec.anilistId != null ? e.rec.anilistId : (e.rec.id != null ? e.rec.id : (e.key != null ? Number(e.key) : null));
      if (aid != null && Number(aid) === Number(id) && fallbackTypeOk(e.rec, typeName)) return e.rec;
    }
    for (i = 0; i < entries.length; i++) {
      e = entries[i];
      var mal = e.rec.idMal != null ? e.rec.idMal : e.rec.malId;
      if (mal != null && Number(mal) === Number(id) && fallbackTypeOk(e.rec, typeName)) return e.rec;
    }
    return null;
  }
  function snapshotTitlesOf(rec) {
    if (rec.title && typeof rec.title === "object") return rec.title;
    if (rec.titles && typeof rec.titles === "object") return rec.titles;
    if (typeof rec.title === "string" && rec.title) return { english: rec.title, romaji: rec.title, native: "" };
    return {};
  }
  /* Renders the baked snapshot of a title into a detail page when live
     AniList details are unavailable. Only fields the record actually
     carries are shown — nothing is fabricated — and the view is
     clearly labelled as a snapshot with a link to the title's full
     static AniMint page when the record provides one. */
  function renderSnapshotDetail(box, rec, kind) {
    var isManga = kind === "manga";
    var titles = snapshotTitlesOf(rec);
    var titleText = titles.english || titles.romaji || titles.native || rec.name || "Untitled";
    box.innerHTML = "";
    document.title = titleText + " | AniMint";
    var hero = h("div", "detail-hero");
    var cover = (rec.coverImage && (rec.coverImage.large || rec.coverImage.medium)) || rec.cover || rec.poster || rec.image || "";
    hero.appendChild(img(cover, titleText + (isManga ? " cover" : " poster"), "poster"));
    var info = h("div", "info");
    info.appendChild(h("h1", null, titleText));
    var alts = [];
    [titles.romaji, titles.native, titles.english].forEach(function (t) {
      if (t && t !== titleText && alts.indexOf(t) < 0) alts.push(t);
    });
    if (alts.length) info.appendChild(h("p", "muted", alts.join(" · ")));
    info.appendChild(h("p", "muted small snapshot-note",
      "Live details are unavailable right now — showing AniMint's saved snapshot."));
    var syn = stripHtml(rec.description || rec.synopsis || "");
    if (syn) info.appendChild(h("p", null, syn));
    if (rec.staticUrl) {
      var btnWrap = h("p"); btnWrap.style.margin = "10px 0";
      var btn = h("a", "btn", "Full AniMint page for this title");
      btn.href = rec.staticUrl;
      btnWrap.appendChild(btn);
      info.appendChild(btnWrap);
    }
    hero.appendChild(info);
    box.appendChild(hero);
    var score = null;
    if (rec.averageScore != null && !isNaN(Number(rec.averageScore))) score = Number(rec.averageScore) / 10;
    else if (rec.score != null && !isNaN(Number(rec.score))) score = Number(rec.score) > 10 ? Number(rec.score) / 10 : Number(rec.score);
    var seasonYear = rec.seasonYear || (rec.startDate && rec.startDate.year) || null;
    var facts = h("div", "facts");
    function fact(k, v) { if (v == null || v === "") return; var f = h("div", "fact"); f.appendChild(h("div", "k", k)); f.appendChild(h("div", "v", String(v))); facts.appendChild(f); }
    fact("Format", fmtLabel(rec.format) || null);
    if (!isManga) fact("Episodes", rec.episodes != null ? rec.episodes : null);
    if (isManga || rec.chapters != null) fact("Chapters", rec.chapters != null ? rec.chapters : null);
    if (isManga || rec.volumes != null) fact("Volumes", rec.volumes != null ? rec.volumes : null);
    fact("Status", rec.status ? statusLabel(rec.status, isManga) : null);
    fact("Season", rec.season ? rec.season.charAt(0).toUpperCase() + rec.season.slice(1).toLowerCase() + (seasonYear ? " " + seasonYear : "") : (seasonYear ? String(seasonYear) : null));
    fact("Score", score ? "★ " + score.toFixed(2) : null);
    fact("Popularity", rec.popularity != null ? Number(rec.popularity).toLocaleString() + " tracking on AniList" : null);
    fact("Favourites", rec.favourites != null ? Number(rec.favourites).toLocaleString() : null);
    box.appendChild(facts);
    var genres = (rec.genres || []).map(function (g) { return (g && typeof g === "object") ? (g.name || "") : String(g || ""); }).filter(function (g) { return !!g; });
    if (genres.length) {
      var gt = h("div", "tags");
      genres.forEach(function (g) { gt.appendChild(h("span", "tag", g)); });
      box.appendChild(gt);
    }
  }
  /* Detail-page failure path: try the baked snapshot first; only when
     no record honestly matches does the page keep its honest error
     state. A present title hint is still honoured — a snapshot whose
     titles do not match the hint is never rendered. */
  function detailFallbackOrError(box, id, typeName, kind, hint) {
    return loadTitleFallback().then(function (data) {
      var rec = fallbackRecordFor(data, id, typeName);
      if (rec && hint && !titlesMatchHint(snapshotTitlesOf(rec), hint)) rec = null;
      if (rec) { renderSnapshotDetail(box, rec, kind); return; }
      errorState(box, function () { location.reload(); });
    }).catch(function () { errorState(box, function () { location.reload(); }); });
  }

  /* Detail fetch with title verification (Phase 2, risk R2).
     Without a hint the historic behaviour is Media(idMal:) first,
     Media(id:) when that returns null — EXCEPT when the generated
     id-map proves the number lives in AniList space (alone or in both
     spaces): then Media(id:) goes first, because external arrivals
     carry AniList ids and AniMint's own hinted arrivals are verified
     anyway. When the id-map is unavailable, historic order is kept.
     WITH a hint (the title the card that linked here displayed) every
     candidate is checked with titlesMatchHint() before it may render:
     idMal candidate -> AniList-id candidate -> title search
     (Media(search: hint)) — and if none of them matches the hint, this
     resolves null so the page shows its honest error state instead of
     a silently wrong title. */
  function detailQuery(id, typeName, extraFields, hint) {
    var fields = DETAIL + (extraFields || "");
    function byField(field, keyPrefix, keySuffix) {
      var q = "query ($id: Int) { Media(" + field + ": $id, type: " + typeName + ") { " + fields + " } }";
      return anilist(keyPrefix + ":" + typeName + ":" + id + (keySuffix || ""), q, { id: id })
        .then(function (d) { return d.Media || null; });
    }
    if (!hint) {
      return loadIdMap().then(function (map) {
        if (map && map.anilist[String(id)]) {
          return byField("id", "detailById").then(function (m) {
            return m || byField("idMal", "detail");
          });
        }
        return byField("idMal", "detail").then(function (m) {
          return m || byField("id", "detailById");
        });
      });
    }
    var suffix = ":" + normTitleText(hint).slice(0, 48);
    function searchByTitle() {
      var q = "query ($s: String) { Media(search: $s, type: " + typeName + ") { " + fields + " } }";
      return anilist("detailSearch:" + typeName + suffix, q, { s: hint }).then(function (d) {
        return (d.Media && titlesMatchHint(d.Media.title, hint)) ? d.Media : null;
      });
    }
    return byField("idMal", "detail", suffix).then(function (m) {
      if (m && titlesMatchHint(m.title, hint)) return m;
      return byField("id", "detailById", suffix).then(function (m2) {
        if (m2 && titlesMatchHint(m2.title, hint)) return m2;
        return searchByTitle();
      });
    });
  }

  if (page === "anime") {
    var id = parseInt(new URLSearchParams(location.search).get("id") || "", 10);
    var box = document.getElementById("detail");
    if (!id) {
      box.appendChild(h("div", "state", "No anime selected — pick one from the charts or search."));
    } else {
      skeleton(box, 4);
      var animeHint = pageTitleHint("anime", id);
      detailQuery(id, "ANIME", null, animeHint).then(function (raw) {
        if (!raw) throw new Error("empty");
        var a = normMedia(raw);
        document.title = titleOf(a) + " — Episodes, Score, Watch Order | AniMint";
        box.innerHTML = "";
        if (a.banner) {
          var bn = h("div", "banner-hero");
          bn.appendChild(img(a.banner, titleOf(a) + " banner art", "", true));
          box.appendChild(bn);
        }
        var hero = h("div", "detail-hero");
        hero.appendChild(img(posterOf(a), titleOf(a) + " poster", "poster"));
        var info = h("div", "info");
        info.appendChild(h("h1", null, titleOf(a)));
        if (a.nextEp && a.nextEp.airingAt) {
          var ne = h("div", "nextep");
          var neTxt = h("span", null, "Episode " + a.nextEp.episode + " airs in ");
          var neCd = h("span", "num", fmtCd(a.nextEp.airingAt * 1000 - Date.now()));
          neCd.setAttribute("data-cd", String(a.nextEp.airingAt));
          ne.appendChild(neTxt); ne.appendChild(neCd);
          ne.appendChild(h("span", "muted small", " · " + jstTime(a.nextEp.airingAt) + " Japan · " + localTime(a.nextEp.airingAt) + " your time"));
          info.appendChild(ne);
          startCdTicker();
        }
        (function () {
          var myBtn = h("button", "btn ghost", "");
          function myIds() { try { return JSON.parse(localStorage.getItem("am:mylist") || "[]"); } catch (e) { return []; } }
          function paint() { myBtn.textContent = myIds().indexOf(raw.id) >= 0 ? "🔖 In My List — tap to remove" : "＋ Add to My List"; }
          myBtn.addEventListener("click", function () {
            var ids = myIds(), i = ids.indexOf(raw.id);
            if (i >= 0) ids.splice(i, 1); else ids.push(raw.id);
            try { localStorage.setItem("am:mylist", JSON.stringify(ids)); } catch (e) {}
            paint();
          });
          paint();
          var myWrap = h("p"); myWrap.style.margin = "10px 0"; myWrap.appendChild(myBtn);
          var myNote = h("a", "muted small", "Open My List →"); myNote.href = "/mylist/"; myWrap.appendChild(document.createTextNode("  ")); myWrap.appendChild(myNote);
          info.appendChild(myWrap);
          var wlWrap = h("p"); wlWrap.style.margin = "10px 0";
          wlWrap.appendChild(wlButton(wlEntryOf(a)));
          var wlNote = h("a", "muted small", "Open Watchlist →"); wlNote.href = "/watchlist/";
          wlWrap.appendChild(document.createTextNode("  ")); wlWrap.appendChild(wlNote);
          info.appendChild(wlWrap);
        })();
        if (a.trailer) {
          var trWrap = h("p"); trWrap.style.margin = "6px 0";
          var tr = h("a", "btn ghost", "▶ Watch the official trailer");
          tr.href = "https://www.youtube.com/watch?v=" + a.trailer; tr.target = "_blank"; tr.rel = "noopener";
          trWrap.appendChild(tr); info.appendChild(trWrap);
        }
        if (a.title_japanese) info.appendChild(h("p", "muted", a.title_japanese));
        if (a.synopsis) info.appendChild(h("p", null, a.synopsis));
        officialLinks(info, raw, "anime");
        hero.appendChild(info);
        box.appendChild(hero);

        var facts = h("div", "facts");
        function fact(k, v) { if (v == null || v === "") return; var f = h("div", "fact"); f.appendChild(h("div", "k", k)); f.appendChild(h("div", "v", String(v))); facts.appendChild(f); }
        fact("Score", a.score ? "★ " + a.score.toFixed(2) : null);
        fact("Episodes", a.episodes || (a.status === "Currently Airing" ? "Still airing" : null));
        fact("Status", a.status);
        fact("Type", a.type);
        fact("Season", a.season ? a.season[0].toUpperCase() + a.season.slice(1) + " " + (a.year || "") : null);
        fact("Studio", ((raw.studios && raw.studios.edges) || []).filter(function (e) { return e.isMain; }).map(function (e) { return e.node.name; }).join(", ") || null);
        fact("Source", a.source || null);
        fact("Audience", a.isAdult ? "Adults (18+)" : null);
        fact("Fans", a.members ? a.members.toLocaleString() + " tracking on AniList" : null);
        fact("Favourites", a.favorites ? a.favorites.toLocaleString() : null);
        box.appendChild(facts);
        var gt = h("div", "tags");
        (a.genres || []).forEach(function (g) { gt.appendChild(h("span", "tag", g.name)); });
        box.appendChild(gt);
        if (a.tagsList && a.tagsList.length) {
          box.appendChild(h("h3", null, "Themes & tropes"));
          var tt = h("div", "tags");
          a.tagsList.forEach(function (t) { tt.appendChild(h("span", "tag", t)); });
          box.appendChild(tt);
        }

        /* watch order from relations */
        var rels = (raw.relations && raw.relations.edges) || [];
        var pre = relEntries(rels, "ANIME", "PREQUEL"), seq = relEntries(rels, "ANIME", "SEQUEL");
        var others = relOthers(rels, "ANIME");
        if (pre.length || seq.length || others.length) {
          box.appendChild(h("h2", null, "Watch order"));
          box.appendChild(h("p", "muted", "The main story line for this franchise, built from AniList relation data. Start at the top. Side stories and spin-offs are listed after the main line."));
          var chain = h("div", "chain");
          pre.slice().reverse().forEach(function (e) {
            var lnk = h("a"); lnk.href = "/anime/?id=" + e.mal_id;
            armHint(lnk, "anime", e.mal_id, e.name);
            lnk.appendChild(h("span", "rel", "Before"));
            lnk.appendChild(h("span", null, e.name));
            chain.appendChild(lnk);
          });
          var here = h("a", "here"); here.href = "/anime/?id=" + a.mal_id;
          here.appendChild(h("span", "rel", "You are here"));
          here.appendChild(h("span", null, titleOf(a)));
          chain.appendChild(here);
          seq.forEach(function (e) {
            var lnk = h("a"); lnk.href = "/anime/?id=" + e.mal_id;
            armHint(lnk, "anime", e.mal_id, e.name);
            lnk.appendChild(h("span", "rel", "Next"));
            lnk.appendChild(h("span", null, e.name));
            chain.appendChild(lnk);
          });
          box.appendChild(chain);
          others.forEach(function (e) {
            var lnk = h("a"); lnk.href = "/anime/?id=" + e.mal_id;
            armHint(lnk, "anime", e.mal_id, e.name);
            lnk.appendChild(h("span", "rel", e.rel));
            lnk.appendChild(h("span", null, e.name));
            chain.appendChild(lnk);
          });
        }

        /* characters (already inside the detail response) */
        renderCharacters(box, (raw.characters && raw.characters.edges) || [], "Main characters");

        /* recommendations (already inside the detail response) */
        var recs = ((raw.recommendations && raw.recommendations.nodes) || [])
          .map(function (n) { return n.mediaRecommendation; }).filter(Boolean)
          .map(function (m) { return normMedia(m); });
        if (recs.length) {
          box.appendChild(h("h2", null, "Fans also recommend"));
          var recBox = h("div");
          box.appendChild(recBox);
          fillGrid(recBox, recs);
        }
      }).catch(function () { detailFallbackOrError(box, id, "ANIME", "anime", animeHint); });
    }
  }

  /* ================= MANGA CHART ================= */
  if (page === "manga") {
    var mbox = document.getElementById("manga-grid");
    var mfilter = "", mformat = "", mgenre = "", mpg = 1;
    document.querySelectorAll("[data-manga-btn]").forEach(function (b) {
      b.addEventListener("click", function () {
        document.querySelectorAll("[data-manga-btn]").forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        b.setAttribute("aria-pressed", "true");
        mfilter = b.getAttribute("data-manga-btn");
        mpg = 1; loadManga(true);
      });
    });
    document.querySelectorAll("[data-manga-format]").forEach(function (b) {
      b.addEventListener("click", function () {
        document.querySelectorAll("[data-manga-format]").forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        b.setAttribute("aria-pressed", "true");
        mformat = b.getAttribute("data-manga-format");
        mpg = 1; loadManga(true);
      });
    });
    var mgenreSel = document.getElementById("manga-genre");
    if (mgenreSel) mgenreSel.addEventListener("change", function () {
      mgenre = mgenreSel.value; mpg = 1; loadManga(true);
    });
    var MANGA_Q = "query ($page: Int, $sort: [MediaSort], $formats: [MediaFormat], $genre: String) { Page(page: $page, perPage: 25) { pageInfo { hasNextPage } " +
      "media(type: MANGA, isAdult: false, sort: $sort, format_in: $formats, genre_in: $genre) { " + CARD + " } } }";
    var mangaGen = 0;
    function loadManga(reset) {
      if (reset) skeleton(mbox, 12);
      var gen = ++mangaGen, pgNo = mpg;
      var sort = ["SCORE_DESC"];
      if (mfilter === "bypopularity") sort = ["POPULARITY_DESC"];
      else if (mfilter === "favorite") sort = ["FAVOURITES_DESC"];
      var formats = null;
      if (mformat === "manga") formats = ["MANGA"];
      else if (mformat === "novel") formats = ["NOVEL"];
      else if (mformat === "oneshot") formats = ["ONE_SHOT"];
      var gslug = (mgenre || "").toLowerCase().replace(/\s+/g, "-");
      chartLoad({
        url: "/assets/data/manga-" + (mfilter || "rated") + "-" + (mformat || "all") + "-" +
             (gslug || "all") + "-p" + pgNo + ".json",
        once: !reset,
        live: function () {
          return anilist("manga:" + mfilter + ":" + mformat + ":" + mgenre + ":" + pgNo, MANGA_Q,
            { page: pgNo, sort: sort, formats: formats, genre: mgenre || null });
        },
        render: function (d) {
          if (gen !== mangaGen) return;
          var pg = d.Page || {};
          var list = (pg.media || []).map(function (m) { return normMedia(m, true); });
          if (reset) fillGridM(mbox, list, true);
          else {
            var g = mbox.querySelector(".grid");
            if (!g) { fillGridM(mbox, list, true); return; }
            list.forEach(function (m, i) { g.appendChild(mangaCard(m, (pgNo - 1) * 25 + i + 1)); });
          }
          if (pg.pageInfo && pg.pageInfo.hasNextPage) {
            loadMoreBtn(mbox, function (btn) { mpg++; loadManga(false); btn.remove(); });
          }
        },
        fail: function () { if (gen === mangaGen && reset) errorState(mbox, function () { loadManga(true); }); }
      });
    }
    loadManga(true);
  }

  /* ================= MANGA DETAIL ================= */
  if (page === "manga-title") {
    var mid = parseInt(new URLSearchParams(location.search).get("id") || "", 10);
    var mbox2 = document.getElementById("manga-detail");
    if (!mid) {
      mbox2.appendChild(h("div", "state", "No manga selected — pick one from the manga charts."));
    } else {
      skeleton(mbox2, 4);
      var MANGA_EXTRA = " endDate { year month day } staff(page: 1, perPage: 12) { edges { role node { name { full } } } }";
      var mangaHint = pageTitleHint("manga", mid);
      detailQuery(mid, "MANGA", MANGA_EXTRA, mangaHint).then(function (raw) {
        if (!raw) throw new Error("empty");
        var m = normMedia(raw, true);
        document.title = titleOf(m) + " — Chapters, Score, Reading Order | AniMint";
        mbox2.innerHTML = "";
        if (m.banner) {
          var mbn = h("div", "banner-hero");
          mbn.appendChild(img(m.banner, titleOf(m) + " banner art", "", true));
          mbox2.appendChild(mbn);
        }
        var hero = h("div", "detail-hero");
        hero.appendChild(img(posterOf(m), titleOf(m) + " cover", "poster", true));
        var info = h("div", "info");
        info.appendChild(h("h1", null, titleOf(m)));
        if (m.title_japanese) info.appendChild(h("p", "muted", m.title_japanese));
        if (m.synopsis) info.appendChild(h("p", null, m.synopsis));
        officialLinks(info, raw, "manga");
        hero.appendChild(info);
        mbox2.appendChild(hero);

        var authors = ((raw.staff && raw.staff.edges) || [])
          .filter(function (e) { return /story|art/i.test(e.role || ""); })
          .map(function (e) { return e.node.name.full; });
        var facts = h("div", "facts");
        function fact(k, v) { if (v == null || v === "") return; var f = h("div", "fact"); f.appendChild(h("div", "k", k)); f.appendChild(h("div", "v", String(v))); facts.appendChild(f); }
        fact("Score", m.score ? "★ " + m.score.toFixed(2) : null);
        fact("Chapters", m.chapters || (m.status === "Publishing" ? "Still publishing" : null));
        fact("Volumes", m.volumes);
        fact("Status", m.status);
        fact("Type", m.type);
        fact("Published", m.published && m.published.string ? m.published.string : null);
        fact("Author", authors.join(", ") || null);
        fact("Fans", m.members ? m.members.toLocaleString() + " tracking on AniList" : null);
        fact("Favourites", m.favorites ? m.favorites.toLocaleString() : null);
        mbox2.appendChild(facts);
        var gt = h("div", "tags");
        (m.genres || []).forEach(function (g) { gt.appendChild(h("span", "tag", g.name)); });
        mbox2.appendChild(gt);

        /* reading order from relations (manga entries only) */
        var rels = (raw.relations && raw.relations.edges) || [];
        var pre = relEntries(rels, "MANGA", "PREQUEL"), seq = relEntries(rels, "MANGA", "SEQUEL");
        var others = relOthers(rels, "MANGA");
        if (pre.length || seq.length || others.length) {
          mbox2.appendChild(h("h2", null, "Reading order"));
          mbox2.appendChild(h("p", "muted", "The main line of this manga series, built from AniList relation data. Start at the top. Side stories and spin-offs are listed after the main line."));
          var chain = h("div", "chain");
          function chainLink(e, rel) {
            var lnk = h("a"); lnk.href = "/manga/title/?id=" + e.mal_id;
            armHint(lnk, "manga", e.mal_id, e.name);
            lnk.appendChild(h("span", "rel", rel));
            lnk.appendChild(h("span", null, e.name));
            chain.appendChild(lnk);
          }
          pre.slice().reverse().forEach(function (e) { chainLink(e, "Before"); });
          var here = h("a", "here"); here.href = "/manga/title/?id=" + m.mal_id;
          here.appendChild(h("span", "rel", "You are here"));
          here.appendChild(h("span", null, titleOf(m)));
          chain.appendChild(here);
          seq.forEach(function (e) { chainLink(e, "Next"); });
          mbox2.appendChild(chain);
          others.forEach(function (e) { chainLink(e, e.rel); });
        }

        /* characters (already inside the detail response) */
        renderCharacters(mbox2, (raw.characters && raw.characters.edges) || [], "Main characters");

        /* recommendations (already inside the detail response) */
        var recs = ((raw.recommendations && raw.recommendations.nodes) || [])
          .map(function (n) { return n.mediaRecommendation; }).filter(Boolean)
          .map(function (mm) { return normMedia(mm, true); });
        if (recs.length) {
          mbox2.appendChild(h("h2", null, "Readers also recommend"));
          var recBox = h("div");
          mbox2.appendChild(recBox);
          fillGridM(recBox, recs);
        }
      }).catch(function () { detailFallbackOrError(mbox2, mid, "MANGA", "manga", mangaHint); });
    }
  }

  /* ================= CHARACTERS CHART ================= */
  if (page === "characters") {
    var cbox = document.getElementById("characters-grid");
    var cpg = 1;
    var CHARS_Q = "query ($page: Int) { Page(page: $page, perPage: 25) { pageInfo { hasNextPage } " +
      "characters(sort: [FAVOURITES_DESC]) { " + CHAR + " } } }";
    function loadChars(reset) {
      if (reset) { cpg = 1; skeleton(cbox, 12); }
      anilist("chars:" + cpg, CHARS_Q, { page: cpg }).then(function (d) {
        var pg = d.Page || {};
        var list = (pg.characters || []).map(normChar);
        if (reset) {
          cbox.innerHTML = "";
          if (!list.length) { cbox.appendChild(h("div", "state", "No characters returned — try again in a moment.")); return; }
          var g = h("div", "grid");
          list.forEach(function (c, i) { g.appendChild(charCard(c, i + 1)); });
          cbox.appendChild(g);
        } else {
          var g2 = cbox.querySelector(".grid");
          list.forEach(function (c, i) { g2.appendChild(charCard(c, (cpg - 1) * 25 + i + 1)); });
        }
        if (pg.pageInfo && pg.pageInfo.hasNextPage) {
          loadMoreBtn(cbox, function (btn) { cpg++; loadChars(false); btn.remove(); });
        }
      }).catch(function () { if (reset) errorState(cbox, function () { loadChars(true); }); });
    }
    loadChars(true);
  }

  /* ================= CHARACTER DETAIL ================= */
  if (page === "character") {
    var cid = parseInt(new URLSearchParams(location.search).get("id") || "", 10);
    var cdbox = document.getElementById("character-detail");
    if (!cid) {
      cdbox.appendChild(h("div", "state", "No character selected — pick one from the characters chart."));
    } else {
      skeleton(cdbox, 4);
      var CHAR_Q = "query ($id: Int) { Character(id: $id) { " + CHAR + " name { alternative } " +
        "media(page: 1, perPage: 40, sort: [POPULARITY_DESC]) { edges { characterRole node { " + CARD + " } } } } }";
      anilist("character:" + cid, CHAR_Q, { id: cid }).then(function (d) {
        var raw = d.Character; if (!raw) throw new Error("empty");
        var c = normChar(raw);
        document.title = c.name + " — Voice Actors & Appearances | AniMint";
        cdbox.innerHTML = "";
        var hero = h("div", "detail-hero");
        hero.appendChild(img(charImgOf(c), c.name + " portrait", "poster", true));
        var info = h("div", "info");
        info.appendChild(h("h1", null, c.name));
        var sub = [];
        if (c.name_kanji) sub.push(c.name_kanji);
        if (c.nicknames && c.nicknames.length) sub.push("“" + c.nicknames.join("”, “") + "”");
        if (sub.length) info.appendChild(h("p", "muted", sub.join(" · ")));
        if (c.favorites) info.appendChild(h("p", null, "♥ " + c.favorites.toLocaleString() + " AniList fans call this character a favourite."));
        if (c.about) {
          c.about.split(/\n\s*\n/).forEach(function (para) {
            var t = para.replace(/\s*\n\s*/g, " ").trim();
            if (t) info.appendChild(h("p", null, t));
          });
        }
        hero.appendChild(info);
        cdbox.appendChild(hero);

        var edges = ((raw.media && raw.media.edges) || []).filter(function (e) { return e.node; });

        /* voice actors: pulled from this character's biggest anime
           appearance (AniList hangs voice credits on the title's cast list) */
        var animeEdges = edges.filter(function (e) { return e.node.type === "ANIME"; });
        var vaHost = animeEdges.filter(function (e) { return e.characterRole === "MAIN"; })[0] || animeEdges[0];
        if (vaHost) {
          var VA_Q = "query ($mid: Int) { Media(id: $mid) { characters(page: 1, perPage: 50) { edges { node { id } " +
            "ja: voiceActors(language: JAPANESE) { id name { full } image { medium } } " +
            "en: voiceActors(language: ENGLISH) { id name { full } image { medium } } } } } }";
          anilist("va:" + vaHost.node.id + ":" + cid, VA_Q, { mid: vaHost.node.id }).then(function (vd) {
            var cast = ((vd.Media && vd.Media.characters && vd.Media.characters.edges) || [])
              .filter(function (e) { return e.node && e.node.id === cid; })[0];
            if (!cast) return;
            var people = [];
            (cast.ja || []).forEach(function (s) { people.push({ s: s, lang: "Japanese" }); });
            (cast.en || []).forEach(function (s) { people.push({ s: s, lang: "English" }); });
            if (!people.length) return;
            var h2 = h("h2", null, "Voice actors");
            var vRow = h("div", "char-row");
            people.slice(0, 12).forEach(function (p) {
              var dd = h("a", "char");
              dd.href = "https://anilist.co/staff/" + p.s.id; dd.target = "_blank"; dd.rel = "noopener";
              dd.setAttribute("aria-label", (p.s.name.full || "Voice actor") + " on AniList");
              dd.appendChild(img((p.s.image && p.s.image.medium) || "", (p.s.name.full || "") + " photo"));
              dd.appendChild(h("div", "n", p.s.name.full || "Unknown"));
              dd.appendChild(h("div", "lang", p.lang));
              vRow.appendChild(dd);
            });
            cdbox.appendChild(h2); cdbox.appendChild(vRow);
          }).catch(function () {});
        }

        /* appearances */
        function appearances(list, kind) {
          if (!list.length) return;
          var mains = list.filter(function (x) { return x.characterRole === "MAIN"; });
          var sups = list.filter(function (x) { return x.characterRole !== "MAIN"; });
          function group(entries, label) {
            if (!entries.length) return;
            cdbox.appendChild(h("h3", null, label));
            var g = h("div", "grid");
            entries.slice(0, 18).forEach(function (x) {
              g.appendChild(kind === "anime" ? card(normMedia(x.node)) : mangaCard(normMedia(x.node, true)));
            });
            cdbox.appendChild(g);
          }
          cdbox.appendChild(h("h2", null, kind === "anime" ? "Anime appearances" : "Manga appearances"));
          group(mains, "Main roles");
          group(sups, "Supporting roles");
        }
        appearances(animeEdges, "anime");
        appearances(edges.filter(function (e) { return e.node.type === "MANGA"; }), "manga");
        if (!edges.length) {
          cdbox.appendChild(h("div", "state", "AniList has no appearances listed for this character yet."));
        }
      }).catch(function () { errorState(cdbox, function () { location.reload(); }); });
    }
  }

  /* ================= SEASONAL ARCHIVE ================= */
  if (page === "archive") {
    var abox = document.getElementById("archive-grid");
    var atitle = document.getElementById("archive-title");
    function seasonOf(date) { var s = anilistSeasonOf(date); return { year: s.year, season: s.season.toLowerCase() }; }
    var acur = seasonOf(new Date()), apg = 1;
    var ayearSel = document.getElementById("archive-year");
    for (var ay = acur.year + 1; ay >= 1970; ay--) {
      var ao = document.createElement("option"); ao.value = ay; ao.textContent = ay;
      if (ay === acur.year) ao.selected = true;
      ayearSel.appendChild(ao);
    }
    function markSeasonBtns() {
      document.querySelectorAll("[data-season-btn]").forEach(function (x) {
        x.setAttribute("aria-pressed", x.getAttribute("data-season-btn") === acur.season ? "true" : "false");
      });
    }
    document.querySelectorAll("[data-season-btn]").forEach(function (b) {
      b.addEventListener("click", function () {
        acur.season = b.getAttribute("data-season-btn");
        markSeasonBtns(); loadArchive(true);
      });
    });
    ayearSel.addEventListener("change", function () { acur.year = parseInt(ayearSel.value, 10); loadArchive(true); });
    document.querySelectorAll("[data-archive-jump]").forEach(function (b) {
      b.addEventListener("click", function () {
        var back = parseInt(b.getAttribute("data-archive-jump"), 10) || 0;
        var d = new Date(); d.setFullYear(d.getFullYear() - back);
        acur = seasonOf(d);
        ayearSel.value = acur.year;
        markSeasonBtns(); loadArchive(true);
      });
    });
    var ARCHIVE_Q = "query ($page: Int, $season: MediaSeason, $year: Int) { Page(page: $page, perPage: 24) { pageInfo { hasNextPage } " +
      "media(season: $season, seasonYear: $year, type: ANIME, isAdult: false, sort: [POPULARITY_DESC]) { " + CARD + " } } }";
    var archiveGen = 0;
    function loadArchive(reset) {
      if (reset) { apg = 1; skeleton(abox, 12); }
      var gen = ++archiveGen, pgNo = apg;
      atitle.textContent = "Seasonal Archive — " + acur.season[0].toUpperCase() + acur.season.slice(1) + " " + acur.year;
      chartLoad({
        /* the archive's default view IS the current season, so it shares
           the season chart's snapshot files */
        url: "/assets/data/season-" + acur.season + "-" + acur.year + "-p" + pgNo + ".json",
        once: !reset,
        live: function () {
          return anilist("archive:" + acur.year + ":" + acur.season + ":" + pgNo, ARCHIVE_Q,
            { page: pgNo, season: acur.season.toUpperCase(), year: acur.year });
        },
        render: function (d) {
          if (gen !== archiveGen) return;
          var pg = d.Page || {};
          var list = (pg.media || []).map(function (m) { return normMedia(m); })
            .filter(function (a) { return a.format !== "CM" && a.format !== "PV"; });
          if (reset) fillGrid(abox, list);
          else {
            var g = abox.querySelector(".grid");
            if (!g) { fillGrid(abox, list); return; }
            list.forEach(function (a) { g.appendChild(card(a)); });
          }
          if (pg.pageInfo && pg.pageInfo.hasNextPage) {
            loadMoreBtn(abox, function (btn) { apg++; loadArchive(false); btn.remove(); });
          }
        },
        fail: function () { if (gen === archiveGen && reset) errorState(abox, function () { loadArchive(true); }); }
      });
    }
    markSeasonBtns();
    loadArchive(true);
  }

  /* ================= HIDDEN GEMS =================
     AniList equivalent of the old MAL dig: averageScore 80+ with a small
     tracking audience. AniList "popularity" (users tracking the title) is
     the members analogue; there is no public rater count, so the floor is
     popularity alone: at least 1,500 trackers (proven, not invisible) and
     at most 500,000 (a fraction of a chart-topper's crowd). Pages walk up
     the least-tracked qualifying titles first (POPULARITY ascending). */
  if (page === "gems") {
    var gbox = document.getElementById("gems-results");
    var GEMS_Q = "query ($page: Int, $genre: String) { Page(page: $page, perPage: 25) { pageInfo { hasNextPage } " +
      "media(type: ANIME, isAdult: false, averageScore_greater: 79, genre_in: $genre, sort: [POPULARITY]) { " + CARD + " } } }";
    function processGems(list, note) {
      var seen = {}, collected = [];
      (list || []).forEach(function (a) {
        if (!a || seen[a.anilist_id]) return;
        seen[a.anilist_id] = 1;
        if (a.score >= 8 && a.members >= 1500 && a.members <= 500000) collected.push(a);
      });
      collected.sort(function (x, y) { return y.score - x.score; });
      var top = collected.slice(0, 24);
      if (!top.length) {
        gbox.innerHTML = "";
        gbox.appendChild(h("div", "state", "The dig came up empty this time — try another genre, or no genre at all."));
        return;
      }
      fillGrid(gbox, top);
      gbox.appendChild(h("p", "muted small", note));
    }
    function loadGems() {
      var genre = document.getElementById("g-genre").value;
      skeleton(gbox, 12);
      var rendered = false;
      /* the no-genre dig has a baked pool; genre digs stay live-only */
      if (!genre) {
        bakedJson("/assets/data/gems-pool.json").then(function (d) {
          var raw = (d && d.Page && d.Page.media) || [];
          if (raw.length && !rendered) {
            rendered = true;
            processGems(raw.map(function (m) { return normMedia(m); }),
              "Dug from the site's build-time snapshot of the catalogue (Kitsu data) — every gem above has a fan score of 8+ and a small but proven audience.");
          }
        });
      }
      var collected = [], seen = {}, pg = 1;
      function step() {
        anilist("gems:" + genre + ":" + pg, GEMS_Q, { page: pg, genre: genre || null }).then(function (d) {
          var p = d.Page || {};
          (p.media || []).map(function (m) { return normMedia(m); }).forEach(function (a) {
            if (seen[a.anilist_id]) return;
            seen[a.anilist_id] = 1;
            if (a.score >= 8 && a.members >= 1500 && a.members <= 500000) collected.push(a);
          });
          var hasNext = p.pageInfo && p.pageInfo.hasNextPage;
          if (collected.length < 24 && hasNext && pg < 6) { pg++; step(); return; }
          if (!collected.length && rendered) return; /* snapshot already served */
          rendered = true;
          processGems(collected,
            "Dug from " + (pg * 25) + " low-audience, high-score candidates on AniList — every gem above has a fan score of 8+ and at most half a million trackers.");
        }).catch(function () { if (!rendered) errorState(gbox, loadGems); });
      }
      step();
    }
    document.getElementById("gems-go").addEventListener("click", loadGems);
    loadGems();
  }

  /* ================= QUIZ ================= */
  if (page === "quiz") {
    var pool = null, round = 0, score = 0, current = null;
    var ROUNDS = 8;
    var stage = document.getElementById("quiz-stage");
    var startBtn = document.getElementById("quiz-start");
    function shuffle(arr) {
      var a = arr.slice();
      for (var i = a.length - 1; i > 0; i--) { var k = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[k]; a[k] = t; }
      return a;
    }
    function loadPool() {
      /* the baked top chart doubles as the quiz pool when AniList is busy */
      return bakedJson("/assets/data/top-rated-all-p1.json").then(function (d) {
        var raw = (d && d.Page && d.Page.media) || [];
        if (raw.length >= 6) {
          pool = raw.map(function (m) { return normMedia(m); })
            .filter(function (a) { return a.score && posterOf(a); });
          return;
        }
        return anilist("quiz:pool",
          "query { Page(page: 1, perPage: 25) { media(type: ANIME, isAdult: false, sort: [SCORE_DESC]) { " + CARD + " } } }",
          {}).then(function (d2) {
            pool = ((d2.Page && d2.Page.media) || []).map(function (m) { return normMedia(m); })
              .filter(function (a) { return a.score && posterOf(a); });
          });
      });
    }
    function renderRound() {
      stage.innerHTML = "";
      var target = pool[Math.floor(Math.random() * pool.length)];
      if (current && target.mal_id === current.mal_id) target = pool[(pool.indexOf(target) + 3) % pool.length];
      current = target;
      var distract = shuffle(pool.filter(function (a) { return a.mal_id !== target.mal_id; })).slice(0, 3);
      var options = shuffle(distract.concat([target]));
      var head = h("div");
      head.appendChild(h("p", "muted small", "Round " + (round + 1) + " of " + ROUNDS + " · Score: " + score));
      var prog = h("div", "progress"); var bar = h("i"); bar.style.width = (round / ROUNDS * 100) + "%"; prog.appendChild(bar);
      head.appendChild(prog);
      stage.appendChild(head);
      var flex = h("div", "quiz-flex");
      var pw = h("div", "quiz-poster");
      var im = img(posterOf(target), "Mystery anime poster");
      var blur = 20; im.style.filter = "blur(" + blur + "px) saturate(.4)";
      pw.appendChild(im);
      flex.appendChild(pw);
      var right = h("div"); right.style.flex = "1"; right.style.minWidth = "240px";
      right.appendChild(h("h3", null, "Which anime is this?"));
      var hintBox = h("p", "muted");
      right.appendChild(hintBox);
      var hints = [
        "Premiered: " + (target.season ? target.season + " " : "") + (target.year || "year unknown"),
        "Genres: " + (target.genres || []).map(function (g) { return g.name; }).join(", "),
        "Score: between " + Math.floor(target.score) + " and " + Math.min(10, Math.floor(target.score) + 1) + " · " + (target.episodes ? target.episodes + " episodes" : "still airing"),
        "The title starts with “" + titleOf(target).charAt(0) + "”"
      ];
      var hintIdx = 0;
      var hintBtn = h("button", "btn ghost", "Reveal a hint (poster gets clearer)");
      hintBtn.addEventListener("click", function () {
        if (hintIdx >= hints.length) return;
        hintBox.textContent = hints.slice(0, ++hintIdx).join(" · ");
        blur = Math.max(0, blur - 6);
        im.style.filter = "blur(" + blur + "px) saturate(" + (1 - blur / 26) + ")";
        if (hintIdx >= hints.length) hintBtn.disabled = true;
      });
      right.appendChild(hintBtn);
      var opts = h("div", "quiz-opts");
      options.forEach(function (o) {
        var b = h("button", null, titleOf(o));
        b.addEventListener("click", function () {
          opts.querySelectorAll("button").forEach(function (x) {
            x.disabled = true;
            if (x.textContent === titleOf(target)) x.className = "right";
          });
          if (o.mal_id === target.mal_id) { score++; }
          else b.className = "wrong";
          im.style.filter = "none";
          var next = h("button", "btn", round + 1 >= ROUNDS ? "See my score" : "Next round");
          next.style.marginTop = "12px";
          next.addEventListener("click", function () {
            round++;
            if (round >= ROUNDS) renderEnd(); else renderRound();
          });
          right.appendChild(next);
        });
        opts.appendChild(b);
      });
      right.appendChild(opts);
      flex.appendChild(right);
      stage.appendChild(flex);
    }
    function renderEnd() {
      stage.innerHTML = "";
      stage.appendChild(h("h3", null, "You scored " + score + " out of " + ROUNDS));
      stage.appendChild(h("p", "muted",
        score >= 7 ? "Elite fan territory. The seasonal chart is your natural habitat." :
        score >= 4 ? "Solid fan knowledge — a few more seasons and you will be unstoppable." :
                     "Every expert started somewhere. Browse this season's chart and come back for revenge."));
      var again = h("button", "btn", "Play again");
      again.addEventListener("click", function () { round = 0; score = 0; current = null; renderRound(); });
      stage.appendChild(again);
    }
    startBtn.addEventListener("click", function () {
      startBtn.disabled = true; startBtn.textContent = "Loading the poster vault…";
      loadPool().then(function () {
        if (!pool || pool.length < 6) throw new Error("pool");
        startBtn.style.display = "none";
        renderRound();
      }).catch(function () {
        startBtn.disabled = false; startBtn.textContent = "Try again — the database was busy";
      });
    });
  }
})();
