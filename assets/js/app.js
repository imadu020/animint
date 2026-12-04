/* AniMint — live anime data from the Jikan API (unofficial MyAnimeList API).
   Free, no key. Limits: 3 req/sec, 60/min per IP — so every request goes
   through a queue (>=380ms apart) and results are cached in sessionStorage
   for 30 minutes. Data credit: MyAnimeList via the Jikan API. */
(function () {
  "use strict";
  var API = "https://api.jikan.moe/v4";
  var queue = [], running = false, lastRun = 0;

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
    var wait = Math.max(0, 380 - (Date.now() - lastRun));
    setTimeout(function () {
      var job = queue.shift();
      lastRun = Date.now();
      job().then(function () { running = false; pump(); },
                 function () { running = false; pump(); });
    }, wait);
  }
  function fetchOnce(url) {
    return fetch(url).then(function (r) {
      if (r.status === 429 || r.status >= 500) {
        var err = new Error("busy"); err.retry = true; throw err;
      }
      if (!r.ok) throw new Error("http " + r.status);
      return r.json();
    });
  }
  function jikan(path) {
    var hit = cacheGet(path);
    if (hit) return Promise.resolve(hit);
    return new Promise(function (resolve, reject) {
      queue.push(function () {
        return fetchOnce(API + path).catch(function (e) {
          if (!e.retry) throw e;
          return new Promise(function (res) { setTimeout(res, 1400); }).then(function () {
            return fetchOnce(API + path);
          });
        }).then(function (json) { cacheSet(path, json); resolve(json); },
                function (e) { reject(e); });
      });
      pump();
    });
  }

  /* ---------- DOM helpers ---------- */
  function h(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function img(src, alt, cls, eager) {
    var n = h("img", cls || "");
    n.loading = eager ? "eager" : "lazy";
    if (eager) n.setAttribute("fetchpriority", "high");
    n.decoding = "async";
    n.alt = alt || ""; n.src = src || "";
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
  function card(a, rank) {
    var c = h("article", "acard");
    var link = h("a");
    link.href = "/anime/?id=" + a.mal_id;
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
    body.appendChild(h("div", "meta", meta.join(" · ")));
    var tags = h("div", "tags");
    (a.genres || []).slice(0, 3).forEach(function (g) { tags.appendChild(h("span", "tag", g.name)); });
    body.appendChild(tags);
    link.appendChild(body);
    c.appendChild(link);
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
    link.href = "/character/?id=" + c.mal_id;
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
  function nextAiringMs(broadcast) {
    if (!broadcast || !broadcast.day || !broadcast.time) return null;
    var dayName = broadcast.day.toLowerCase().replace(/s$/, "");
    var target = DAYS.indexOf(dayName);
    if (target < 0) return null;
    var parts = broadcast.time.split(":");
    var now = jstNow();
    var next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(),
      parseInt(parts[0], 10) || 0, parseInt(parts[1], 10) || 0, 0));
    var add = (target - now.getUTCDay() + 7) % 7;
    next.setUTCDate(next.getUTCDate() + add);
    if (next.getTime() <= now.getTime()) next.setUTCDate(next.getUTCDate() + 7);
    return next.getTime() - now.getTime(); // JST wall clock shares the same epoch math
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
  /* One shared ticker for every [data-cd] countdown on the page: recomputes
     from the broadcast data each second, so a visible countdown never drifts
     and the final hour ticks live instead of jumping in 30s steps. */
  function startCdTicker() {
    function tick() {
      document.querySelectorAll("[data-cd]").forEach(function (n) {
        try {
          var v = fmtCd(nextAiringMs(JSON.parse(n.getAttribute("data-cd"))));
          if (n.textContent !== v) n.textContent = v;
        } catch (e) {}
      });
    }
    tick();
    setInterval(tick, 1000);
  }

  /* ---------- shared: header search ---------- */
  document.querySelectorAll("form[data-search]").forEach(function (f) {
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var q = f.querySelector("input").value.trim();
      if (q) location.href = "/search/?q=" + encodeURIComponent(q);
    });
  });

  /* ---------- shared: poster fill for static editorial pages ----------
     Scenes and openings entries are static HTML (SEO + no-JS safe); any
     [data-poster-for="<mal_id>"] slot gets its API poster filled in here,
     through the same queue + cache as everything else. A failed fetch just
     leaves the slot empty — the writing carries the page on its own. */
  document.querySelectorAll("[data-poster-for]").forEach(function (slot) {
    var id = slot.getAttribute("data-poster-for");
    if (!id) return;
    jikan("/anime/" + id).then(function (j) {
      if (j && j.data) slot.appendChild(img(posterOf(j.data), titleOf(j.data) + " poster"));
    }).catch(function () {});
  });

  var main = document.querySelector("main[data-page]");
  if (!main) return;
  var page = main.getAttribute("data-page");

  /* ================= HOME ================= */
  if (page === "home") {
    var seasonBox = document.getElementById("season-now");
    var todayBox = document.getElementById("airing-today");
    var topBox = document.getElementById("top-strip");
    var cotdBox = document.getElementById("cotd");

    function loadSeason() {
      skeleton(seasonBox, 12);
      jikan("/seasons/now?sfw=true&limit=18").then(function (j) {
        fillGrid(seasonBox, (j.data || []).filter(function (a) { return a.type !== "CM" && a.type !== "PV"; }).slice(0, 18));
      }).catch(function () { errorState(seasonBox, loadSeason); });
    }
    function loadToday() {
      var day = DAYS[jstNow().getUTCDay()];
      skeleton(todayBox, 6);
      jikan("/schedules/" + day + "?sfw=true").then(function (j) {
        var list = (j.data || []).filter(function (a) { return a.score; })
          .sort(function (x, y) { return (y.members || 0) - (x.members || 0); }).slice(0, 6);
        todayBox.innerHTML = "";
        if (!list.length) { todayBox.appendChild(h("div", "state", "No scored shows on today's schedule — see the full week on the Schedule page.")); return; }
        list.forEach(function (a) {
          var row = h("div", "sched-row");
          row.appendChild(img(posterOf(a), titleOf(a) + " poster"));
          var info = h("div", "info");
          var t = h("a", null, titleOf(a)); t.href = "/anime/?id=" + a.mal_id; t.style.fontWeight = "700"; t.style.color = "inherit";
          info.appendChild(t);
          info.appendChild(h("div", "meta muted small",
            (a.broadcast && a.broadcast.string ? a.broadcast.string + " (Japan) · " : "") + (a.episodes ? a.episodes + " episodes so far" : "now airing")));
          row.appendChild(info);
          var cd = h("div", "cd");
          var num = h("div", "num", fmtCd(nextAiringMs(a.broadcast)));
          num.setAttribute("data-cd", JSON.stringify(a.broadcast || {}));
          cd.appendChild(num);
          cd.appendChild(h("div", "lbl", "next episode"));
          row.appendChild(cd);
          todayBox.appendChild(row);
        });
      }).catch(function () { errorState(todayBox, loadToday); });
    }
    function loadTop() {
      skeleton(topBox, 12);
      jikan("/top/anime?sfw=true&limit=12").then(function (j) {
        fillGrid(topBox, j.data || [], true);
      }).catch(function () { errorState(topBox, loadTop); });
    }
    function loadCotd() {
      jikan("/top/characters?limit=25").then(function (j) {
        var list = j.data || [];
        if (!list.length) { cotdBox.style.display = "none"; return; }
        var now = new Date();
        var start = new Date(now.getFullYear(), 0, 0);
        var doy = Math.floor((now - start) / 86400000);
        var c = list[doy % list.length];
        cotdBox.innerHTML = "";
        var im = img(c.images && c.images.jpg ? c.images.jpg.image_url : "", c.name + " portrait");
        cotdBox.appendChild(im);
        var who = h("div", "who");
        who.appendChild(h("div", "count-chip", "Character of the day"));
        who.appendChild(h("h3", null, c.name));
        if (c.name_kanji) who.appendChild(h("p", "muted", c.name_kanji));
        if (c.favorites) who.appendChild(h("p", null, "★ " + c.favorites.toLocaleString() + " fans on MyAnimeList call this character a favourite."));
        if (c.about) who.appendChild(h("p", "muted small", c.about.replace(/\s+/g, " ").slice(0, 260) + "…"));
        var a = h("a", "btn ghost", "Meet this character"); a.href = "/character/?id=" + c.mal_id;
        who.appendChild(a);
        cotdBox.appendChild(who);
      }).catch(function () { cotdBox.style.display = "none"; });
    }
    loadSeason(); loadToday(); loadTop(); loadCotd();
    startCdTicker();
  }

  /* ================= SEASON ================= */
  if (page === "season") {
    var box = document.getElementById("season-grid");
    var title = document.getElementById("season-title");
    var SEASONS = ["winter", "spring", "summer", "fall"];
    function currentSeason() {
      var n = new Date(), m = n.getMonth(); // anime seasons: Winter Jan-Mar ... Fall Oct-Dec
      return { year: n.getFullYear(), season: SEASONS[Math.floor(m / 3)] };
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
    function load(reset) {
      if (reset) { pageNo = 1; skeleton(box, 12); }
      title.textContent = cur.season[0].toUpperCase() + cur.season.slice(1) + " " + cur.year;
      jikan("/seasons/" + cur.year + "/" + cur.season + "?sfw=true&limit=24&page=" + pageNo).then(function (j) {
        var list = (j.data || []).filter(function (a) { return a.type !== "CM" && a.type !== "PV"; });
        if (reset) fillGrid(box, list);
        else {
          var old = box.querySelector(".btn"); if (old) old.remove();
          var g = box.querySelector(".grid");
          list.forEach(function (a) { g.appendChild(card(a)); });
        }
        if (j.pagination && j.pagination.has_next_page) {
          loadMoreBtn(box, function (btn) {
            pageNo++; load(false); btn.remove();
          });
        }
      }).catch(function () { if (reset) errorState(box, function () { load(true); }); });
    }
    load(true);
  }

  /* ================= TOP ================= */
  if (page === "top") {
    var tbox = document.getElementById("top-grid");
    var filter = "", tpage = 1;
    document.querySelectorAll("[data-top-btn]").forEach(function (b) {
      b.addEventListener("click", function () {
        document.querySelectorAll("[data-top-btn]").forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        b.setAttribute("aria-pressed", "true");
        filter = b.getAttribute("data-top-btn");
        tpage = 1; loadTopPage(true);
      });
    });
    function loadTopPage(reset) {
      if (reset) skeleton(tbox, 12);
      var q = "/top/anime?sfw=true&limit=25&page=" + tpage + (filter ? "&filter=" + filter : "");
      jikan(q).then(function (j) {
        var list = j.data || [];
        if (reset) fillGrid(tbox, list, true);
        else {
          var g = tbox.querySelector(".grid");
          list.forEach(function (a, i) { g.appendChild(card(a, (tpage - 1) * 25 + i + 1)); });
        }
        if (j.pagination && j.pagination.has_next_page) {
          loadMoreBtn(tbox, function (btn) { tpage++; loadTopPage(false); btn.remove(); });
        }
      }).catch(function () { if (reset) errorState(tbox, function () { loadTopPage(true); }); });
    }
    loadTopPage(true);
  }

  /* ================= SCHEDULE ================= */
  if (page === "schedule") {
    var sbox = document.getElementById("sched-list");
    var todayName = DAYS[jstNow().getUTCDay()];
    document.querySelectorAll("[data-day-btn]").forEach(function (b) {
      if (b.getAttribute("data-day-btn") === todayName) b.setAttribute("aria-pressed", "true");
      b.addEventListener("click", function () {
        document.querySelectorAll("[data-day-btn]").forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        b.setAttribute("aria-pressed", "true");
        loadDay(b.getAttribute("data-day-btn"));
      });
    });
    function loadDay(day) {
      sbox.innerHTML = "";
      var sk = h("div", "skel"); sk.appendChild(h("div")); sk.appendChild(h("div")); sbox.appendChild(sk);
      jikan("/schedules/" + day + "?sfw=true").then(function (j) {
        var list = (j.data || []).slice().sort(function (x, y) {
          var tx = x.broadcast && x.broadcast.time ? x.broadcast.time : "99:99";
          var ty = y.broadcast && y.broadcast.time ? y.broadcast.time : "99:99";
          return tx < ty ? -1 : 1;
        });
        sbox.innerHTML = "";
        if (!list.length) { sbox.appendChild(h("div", "state", "No shows listed for this day.")); return; }
        list.forEach(function (a) {
          var row = h("div", "sched-row");
          row.appendChild(img(posterOf(a), titleOf(a) + " poster"));
          var info = h("div", "info");
          var t = h("a", null, titleOf(a)); t.href = "/anime/?id=" + a.mal_id; t.style.fontWeight = "700"; t.style.color = "inherit";
          info.appendChild(t);
          var bits = [];
          if (a.broadcast && a.broadcast.time) bits.push(a.broadcast.time + " Japan time");
          if (a.score) bits.push("★ " + a.score.toFixed(2));
          if (a.episodes) bits.push(a.episodes + " episodes so far");
          info.appendChild(h("div", "muted small", bits.join(" · ")));
          row.appendChild(info);
          var cd = h("div", "cd");
          var num = h("div", "num", fmtCd(nextAiringMs(a.broadcast)));
          num.setAttribute("data-cd", JSON.stringify(a.broadcast || {}));
          cd.appendChild(num);
          cd.appendChild(h("div", "lbl", "next episode"));
          row.appendChild(cd);
          sbox.appendChild(row);
        });
      }).catch(function () { errorState(sbox, function () { loadDay(day); }); });
    }
    loadDay(todayName);
    startCdTicker();
  }

  /* ================= GENRE + SEARCH (shared list loader) ================= */
  function simpleList(boxId, path) {
    var box = document.getElementById(boxId);
    var pg = 1;
    function load(reset) {
      if (reset) { pg = 1; skeleton(box, 12); }
      var sep = path.indexOf("?") >= 0 ? "&" : "?";
      jikan(path + sep + "page=" + pg).then(function (j) {
        var list = j.data || [];
        if (reset) fillGrid(box, list);
        else {
          var g = box.querySelector(".grid");
          list.forEach(function (a) { g.appendChild(card(a)); });
        }
        if (j.pagination && j.pagination.has_next_page) {
          loadMoreBtn(box, function (btn) { pg++; load(false); btn.remove(); });
        }
      }).catch(function () { if (reset) errorState(box, function () { load(true); }); });
    }
    load(true);
  }
  if (page === "genre") {
    simpleList("genre-grid", "/anime?genres=" + main.getAttribute("data-genre-id") + "&order_by=score&sort=desc&sfw=true&limit=24");
  }
  if (page === "search") {
    var q = new URLSearchParams(location.search).get("q") || "";
    document.getElementById("search-title").textContent = q ? "Results for “" + q + "”" : "Search anime";
    var inp = document.querySelector("form[data-search] input");
    if (inp && q) inp.value = q;
    if (q) simpleList("search-grid", "/anime?q=" + encodeURIComponent(q) + "&order_by=members&sort=desc&sfw=true&limit=24");
    else document.getElementById("search-grid").appendChild(h("div", "state", "Type a title above to search the whole MyAnimeList database."));
  }

  /* ================= FINDER ================= */
  if (page === "finder") {
    var chosen = {};
    document.querySelectorAll("[data-genre-chip]").forEach(function (chip) {
      chip.addEventListener("click", function () {
        var id = chip.getAttribute("data-genre-chip");
        if (chosen[id]) { delete chosen[id]; chip.setAttribute("aria-pressed", "false"); }
        else {
          if (Object.keys(chosen).length >= 3) return;
          chosen[id] = true; chip.setAttribute("aria-pressed", "true");
        }
      });
    });
    var fbox = document.getElementById("finder-results");
    document.getElementById("finder-go").addEventListener("click", function () {
      var ids = Object.keys(chosen);
      var type = document.getElementById("f-type").value;
      var status = document.getElementById("f-status").value;
      var score = document.getElementById("f-score").value;
      var q = "/anime?order_by=score&sort=desc&sfw=true&limit=18";
      if (ids.length) q += "&genres=" + ids.join(",");
      if (type) q += "&type=" + type;
      if (status) q += "&status=" + status;
      if (score) q += "&min_score=" + score;
      skeleton(fbox, 9);
      jikan(q).then(function (j) { fillGrid(fbox, j.data || []); })
        .catch(function () { errorState(fbox, function () { document.getElementById("finder-go").click(); }); });
    });
    document.getElementById("finder-random").addEventListener("click", function () {
      var btn = this; btn.disabled = true; btn.textContent = "Rolling…";
      fetch(API + "/random/anime").then(function (r) { return r.json(); }).then(function (j) {
        if (j.data && j.data.mal_id) location.href = "/anime/?id=" + j.data.mal_id;
        else { btn.disabled = false; btn.textContent = "Surprise me — random anime"; }
      }).catch(function () { btn.disabled = false; btn.textContent = "Surprise me — random anime"; });
    });
  }

  /* ================= ANIME DETAIL ================= */
  if (page === "anime") {
    var id = new URLSearchParams(location.search).get("id");
    var box = document.getElementById("detail");
    if (!id || !/^\d+$/.test(id)) {
      box.appendChild(h("div", "state", "No anime selected — pick one from the charts or search."));
    } else {
      skeleton(box, 4);
      jikan("/anime/" + id + "/full").then(function (j) {
        var a = j.data; if (!a) throw new Error("empty");
        document.title = titleOf(a) + " — Episodes, Score, Watch Order | AniMint";
        box.innerHTML = "";
        var hero = h("div", "detail-hero");
        hero.appendChild(img(posterOf(a), titleOf(a) + " poster", "poster"));
        var info = h("div", "info");
        info.appendChild(h("h1", null, titleOf(a)));
        if (a.title_japanese) info.appendChild(h("p", "muted", a.title_japanese));
        if (a.synopsis) info.appendChild(h("p", null, a.synopsis));
        var stream = (a.streaming || []).filter(function (s) { return s.url; });
        if (stream.length) {
          info.appendChild(h("h3", null, "Watch it legally"));
          var sl = h("div", "stream-links");
          stream.slice(0, 6).forEach(function (s) {
            var lnk = h("a", null, s.name); lnk.href = s.url; lnk.target = "_blank"; lnk.rel = "noopener";
            sl.appendChild(lnk);
          });
          info.appendChild(sl);
          info.appendChild(h("p", "muted small", "Official streaming links from MyAnimeList. Availability changes by country. AniMint never hosts episodes."));
        }
        hero.appendChild(info);
        box.appendChild(hero);

        var facts = h("div", "facts");
        function fact(k, v) { if (v == null || v === "") return; var f = h("div", "fact"); f.appendChild(h("div", "k", k)); f.appendChild(h("div", "v", String(v))); facts.appendChild(f); }
        fact("Score", a.score ? "★ " + a.score.toFixed(2) : null);
        fact("Rank", a.rank ? "#" + a.rank : null);
        fact("Episodes", a.episodes || (a.status === "Currently Airing" ? "Still airing" : null));
        fact("Status", a.status);
        fact("Type", a.type);
        fact("Season", a.season ? a.season[0].toUpperCase() + a.season.slice(1) + " " + (a.year || "") : null);
        fact("Studio", (a.studios || []).map(function (s) { return s.name; }).join(", ") || null);
        fact("Source", a.source);
        fact("Rating", a.rating);
        fact("Fans", a.members ? a.members.toLocaleString() + " on MAL" : null);
        box.appendChild(facts);
        var gt = h("div", "tags");
        (a.genres || []).concat(a.themes || []).forEach(function (g) { gt.appendChild(h("span", "tag", g.name)); });
        box.appendChild(gt);

        /* watch order from relations */
        var rels = a.relations || [];
        function entries(name) {
          var r = rels.filter(function (x) { return x.relation === name; })[0];
          return r ? r.entry.filter(function (e) { return e.type === "anime"; }) : [];
        }
        var pre = entries("Prequel"), seq = entries("Sequel");
        var others = rels.filter(function (x) { return ["Prequel", "Sequel"].indexOf(x.relation) < 0; });
        if (pre.length || seq.length || others.length) {
          box.appendChild(h("h2", null, "Watch order"));
          box.appendChild(h("p", "muted", "The main story line for this franchise, built from MyAnimeList relation data. Start at the top. Side stories and spin-offs are listed after the main line."));
          var chain = h("div", "chain");
          pre.slice().reverse().forEach(function (e) {
            var lnk = h("a"); lnk.href = "/anime/?id=" + e.mal_id;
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
            lnk.appendChild(h("span", "rel", "Next"));
            lnk.appendChild(h("span", null, e.name));
            chain.appendChild(lnk);
          });
          box.appendChild(chain);
          others.forEach(function (r) {
            r.entry.filter(function (e) { return e.type === "anime"; }).forEach(function (e) {
              var lnk = h("a"); lnk.href = "/anime/?id=" + e.mal_id;
              lnk.appendChild(h("span", "rel", r.relation));
              lnk.appendChild(h("span", null, e.name));
              chain.appendChild(lnk);
            });
          });
        }

        /* characters */
        var chBox = h("div"); chBox.appendChild(h("h2", null, "Main characters"));
        var chRow = h("div", "char-row"); chBox.appendChild(chRow);
        box.appendChild(chBox);
        jikan("/anime/" + id + "/characters").then(function (cj) {
          var mains = (cj.data || []).filter(function (c) { return c.role === "Main"; }).slice(0, 10);
          if (!mains.length) mains = (cj.data || []).slice(0, 10);
          mains.forEach(function (c) {
            var d = h("a", "char");
            d.href = "/character/?id=" + c.character.mal_id;
            d.setAttribute("aria-label", c.character.name + " — character page");
            d.appendChild(img(c.character.images && c.character.images.jpg ? c.character.images.jpg.image_url : "", c.character.name + " portrait"));
            d.appendChild(h("div", "n", c.character.name));
            chRow.appendChild(d);
          });
          if (!mains.length) chBox.style.display = "none";
        }).catch(function () { chBox.style.display = "none"; });

        /* recommendations */
        var recTitle = h("h2", null, "Fans also recommend");
        var recBox = h("div");
        box.appendChild(recTitle); box.appendChild(recBox);
        jikan("/anime/" + id + "/recommendations").then(function (rj) {
          var list = (rj.data || []).slice(0, 12).map(function (r) {
            return { mal_id: r.entry.mal_id, title: r.entry.title, title_english: r.entry.title,
              images: r.entry.images, score: null, genres: [] };
          });
          if (!list.length) { recTitle.style.display = "none"; return; }
          fillGrid(recBox, list);
        }).catch(function () { recTitle.style.display = "none"; });
      }).catch(function () { errorState(box, function () { location.reload(); }); });
    }
  }

  /* ================= MANGA CHART ================= */
  if (page === "manga") {
    var mbox = document.getElementById("manga-grid");
    var mfilter = "", mpg = 1;
    document.querySelectorAll("[data-manga-btn]").forEach(function (b) {
      b.addEventListener("click", function () {
        document.querySelectorAll("[data-manga-btn]").forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        b.setAttribute("aria-pressed", "true");
        mfilter = b.getAttribute("data-manga-btn");
        mpg = 1; loadManga(true);
      });
    });
    function loadManga(reset) {
      if (reset) skeleton(mbox, 12);
      var q = "/top/manga?limit=25&page=" + mpg + (mfilter ? "&filter=" + mfilter : "");
      jikan(q).then(function (j) {
        var list = j.data || [];
        if (reset) fillGridM(mbox, list, true);
        else {
          var g = mbox.querySelector(".grid");
          list.forEach(function (m, i) { g.appendChild(mangaCard(m, (mpg - 1) * 25 + i + 1)); });
        }
        if (j.pagination && j.pagination.has_next_page) {
          loadMoreBtn(mbox, function (btn) { mpg++; loadManga(false); btn.remove(); });
        }
      }).catch(function () { if (reset) errorState(mbox, function () { loadManga(true); }); });
    }
    loadManga(true);
  }

  /* ================= MANGA DETAIL ================= */
  if (page === "manga-title") {
    var mid = new URLSearchParams(location.search).get("id");
    var mbox2 = document.getElementById("manga-detail");
    if (!mid || !/^\d+$/.test(mid)) {
      mbox2.appendChild(h("div", "state", "No manga selected — pick one from the manga charts."));
    } else {
      skeleton(mbox2, 4);
      jikan("/manga/" + mid + "/full").then(function (j) {
        var m = j.data; if (!m) throw new Error("empty");
        document.title = titleOf(m) + " — Chapters, Score, Reading Order | AniMint";
        mbox2.innerHTML = "";
        var hero = h("div", "detail-hero");
        hero.appendChild(img(posterOf(m), titleOf(m) + " cover", "poster", true));
        var info = h("div", "info");
        info.appendChild(h("h1", null, titleOf(m)));
        if (m.title_japanese) info.appendChild(h("p", "muted", m.title_japanese));
        if (m.synopsis) info.appendChild(h("p", null, m.synopsis));
        if (m.background) {
          info.appendChild(h("h3", null, "Background"));
          info.appendChild(h("p", "muted", m.background));
        }
        hero.appendChild(info);
        mbox2.appendChild(hero);

        var facts = h("div", "facts");
        function fact(k, v) { if (v == null || v === "") return; var f = h("div", "fact"); f.appendChild(h("div", "k", k)); f.appendChild(h("div", "v", String(v))); facts.appendChild(f); }
        fact("Score", m.score ? "★ " + m.score.toFixed(2) : null);
        fact("Rank", m.rank ? "#" + m.rank : null);
        fact("Popularity", m.popularity ? "#" + m.popularity : null);
        fact("Chapters", m.chapters || (m.status === "Publishing" ? "Still publishing" : null));
        fact("Volumes", m.volumes);
        fact("Status", m.status);
        fact("Type", m.type);
        fact("Published", m.published && m.published.string ? m.published.string : null);
        fact("Author", (m.authors || []).map(function (x) { return x.name; }).join(", ") || null);
        fact("Serialised in", (m.serializations || []).map(function (x) { return x.name; }).join(", ") || null);
        fact("Fans", m.members ? m.members.toLocaleString() + " on MAL" : null);
        mbox2.appendChild(facts);
        var gt = h("div", "tags");
        (m.genres || []).concat(m.themes || []).concat(m.demographics || []).forEach(function (g) { gt.appendChild(h("span", "tag", g.name)); });
        mbox2.appendChild(gt);

        /* reading order from relations (manga entries only) */
        var rels = m.relations || [];
        function mEntries(name) {
          var r = rels.filter(function (x) { return x.relation === name; })[0];
          return r ? r.entry.filter(function (e) { return e.type === "manga"; }) : [];
        }
        var pre = mEntries("Prequel"), seq = mEntries("Sequel");
        var others = rels.filter(function (x) { return ["Prequel", "Sequel"].indexOf(x.relation) < 0; });
        var hasOthers = others.some(function (r) { return r.entry.some(function (e) { return e.type === "manga"; }); });
        if (pre.length || seq.length || hasOthers) {
          mbox2.appendChild(h("h2", null, "Reading order"));
          mbox2.appendChild(h("p", "muted", "The main line of this manga series, built from MyAnimeList relation data. Start at the top. Side stories and spin-offs are listed after the main line."));
          var chain = h("div", "chain");
          function chainLink(e, rel) {
            var lnk = h("a"); lnk.href = "/manga/title/?id=" + e.mal_id;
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
          others.forEach(function (r) {
            r.entry.filter(function (e) { return e.type === "manga"; }).forEach(function (e) { chainLink(e, r.relation); });
          });
        }

        /* characters */
        var chBox = h("div"); chBox.appendChild(h("h2", null, "Main characters"));
        var chRow = h("div", "char-row"); chBox.appendChild(chRow);
        mbox2.appendChild(chBox);
        jikan("/manga/" + mid + "/characters").then(function (cj) {
          var mains = (cj.data || []).filter(function (c) { return c.role === "Main"; }).slice(0, 10);
          if (!mains.length) mains = (cj.data || []).slice(0, 10);
          mains.forEach(function (c) {
            var d = h("a", "char");
            d.href = "/character/?id=" + c.character.mal_id;
            d.setAttribute("aria-label", c.character.name + " — character page");
            d.appendChild(img(c.character.images && c.character.images.jpg ? c.character.images.jpg.image_url : "", c.character.name + " portrait"));
            d.appendChild(h("div", "n", c.character.name));
            chRow.appendChild(d);
          });
          if (!mains.length) chBox.style.display = "none";
        }).catch(function () { chBox.style.display = "none"; });

        /* recommendations */
        var recTitle = h("h2", null, "Readers also recommend");
        var recBox = h("div");
        mbox2.appendChild(recTitle); mbox2.appendChild(recBox);
        jikan("/manga/" + mid + "/recommendations").then(function (rj) {
          var list = (rj.data || []).slice(0, 12).map(function (r) {
            return { mal_id: r.entry.mal_id, title: r.entry.title, title_english: r.entry.title,
              images: r.entry.images, score: null, genres: [] };
          });
          if (!list.length) { recTitle.style.display = "none"; return; }
          fillGridM(recBox, list);
        }).catch(function () { recTitle.style.display = "none"; });
      }).catch(function () { errorState(mbox2, function () { location.reload(); }); });
    }
  }

  /* ================= CHARACTERS CHART ================= */
  if (page === "characters") {
    var cbox = document.getElementById("characters-grid");
    var cpg = 1;
    function loadChars(reset) {
      if (reset) { cpg = 1; skeleton(cbox, 12); }
      jikan("/top/characters?limit=25&page=" + cpg).then(function (j) {
        var list = j.data || [];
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
        if (j.pagination && j.pagination.has_next_page) {
          loadMoreBtn(cbox, function (btn) { cpg++; loadChars(false); btn.remove(); });
        }
      }).catch(function () { if (reset) errorState(cbox, function () { loadChars(true); }); });
    }
    loadChars(true);
  }

  /* ================= CHARACTER DETAIL ================= */
  if (page === "character") {
    var cid = new URLSearchParams(location.search).get("id");
    var cdbox = document.getElementById("character-detail");
    if (!cid || !/^\d+$/.test(cid)) {
      cdbox.appendChild(h("div", "state", "No character selected — pick one from the characters chart."));
    } else {
      skeleton(cdbox, 4);
      jikan("/characters/" + cid + "/full").then(function (j) {
        var c = j.data; if (!c) throw new Error("empty");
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
        if (c.favorites) info.appendChild(h("p", null, "♥ " + c.favorites.toLocaleString() + " MyAnimeList fans call this character a favourite."));
        if (c.about) {
          var about = c.about.replace(/\[Written by MAL Rewrite\]/g, "").trim();
          about.split(/\n\s*\n/).forEach(function (para) {
            var t = para.replace(/\s*\n\s*/g, " ").trim();
            if (t) info.appendChild(h("p", null, t));
          });
        }
        hero.appendChild(info);
        cdbox.appendChild(hero);

        /* voice actors */
        var voices = c.voices || [];
        if (voices.length) {
          cdbox.appendChild(h("h2", null, "Voice actors"));
          var vRow = h("div", "char-row");
          voices.slice(0, 12).forEach(function (v) {
            var person = v.person || {};
            var d = h("a", "char");
            d.href = person.url || "#"; d.target = "_blank"; d.rel = "noopener";
            d.setAttribute("aria-label", (person.title || person.name || "Voice actor") + " on MyAnimeList");
            d.appendChild(img(person.images && person.images.jpg ? person.images.jpg.image_url : "", (person.title || person.name || "") + " photo"));
            d.appendChild(h("div", "n", person.title || person.name || "Unknown"));
            d.appendChild(h("div", "lang", v.language || ""));
            vRow.appendChild(d);
          });
          cdbox.appendChild(vRow);
        }

        /* appearances */
        function appearances(list, kind) {
          if (!list || !list.length) return;
          var mains = list.filter(function (x) { return x.position === "Main"; });
          var sups = list.filter(function (x) { return x.position !== "Main"; });
          function group(entries, label) {
            if (!entries.length) return;
            cdbox.appendChild(h("h3", null, label));
            var g = h("div", "grid");
            entries.slice(0, 18).forEach(function (x) {
              var e = kind === "anime" ? x.anime : x.manga;
              if (!e) return;
              g.appendChild(kind === "anime" ? card(e) : mangaCard(e));
            });
            cdbox.appendChild(g);
          }
          cdbox.appendChild(h("h2", null, kind === "anime" ? "Anime appearances" : "Manga appearances"));
          group(mains, "Main roles");
          group(sups, "Supporting roles");
        }
        appearances(c.anime, "anime");
        appearances(c.manga, "manga");
        if (!(c.anime || []).length && !(c.manga || []).length && !voices.length) {
          cdbox.appendChild(h("div", "state", "MyAnimeList has no appearances listed for this character yet."));
        }
      }).catch(function () { errorState(cdbox, function () { location.reload(); }); });
    }
  }

  /* ================= SEASONAL ARCHIVE ================= */
  if (page === "archive") {
    var abox = document.getElementById("archive-grid");
    var atitle = document.getElementById("archive-title");
    var ASEASONS = ["winter", "spring", "summer", "fall"];
    function seasonOf(date) { return { year: date.getFullYear(), season: ASEASONS[Math.floor(date.getMonth() / 3)] }; }
    var acur = seasonOf(new Date()), apg = 1;
    var ayearSel = document.getElementById("archive-year");
    for (var ay = acur.year + 1; ay >= 1980; ay--) {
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
    function loadArchive(reset) {
      if (reset) { apg = 1; skeleton(abox, 12); }
      atitle.textContent = "Seasonal Archive — " + acur.season[0].toUpperCase() + acur.season.slice(1) + " " + acur.year;
      jikan("/seasons/" + acur.year + "/" + acur.season + "?sfw=true&limit=24&page=" + apg).then(function (j) {
        var list = (j.data || []).filter(function (a) { return a.type !== "CM" && a.type !== "PV"; });
        if (reset) fillGrid(abox, list);
        else {
          var g = abox.querySelector(".grid");
          list.forEach(function (a) { g.appendChild(card(a)); });
        }
        if (j.pagination && j.pagination.has_next_page) {
          loadMoreBtn(abox, function (btn) { apg++; loadArchive(false); btn.remove(); });
        }
      }).catch(function () { if (reset) errorState(abox, function () { loadArchive(true); }); });
    }
    markSeasonBtns();
    loadArchive(true);
  }

  /* ================= HIDDEN GEMS ================= */
  if (page === "gems") {
    var gbox = document.getElementById("gems-results");
    function loadGems() {
      var genre = document.getElementById("g-genre").value;
      skeleton(gbox, 12);
      var collected = [], seen = {}, pg = 1;
      function step() {
        var q = "/anime?min_score=8&order_by=members&sort=asc&sfw=true&limit=25&page=" + pg;
        if (genre) q += "&genres=" + genre;
        jikan(q).then(function (j) {
          (j.data || []).forEach(function (a) {
            if (seen[a.mal_id]) return;
            seen[a.mal_id] = 1;
            if (a.score >= 8 && a.members >= 1500 && a.members <= 500000 && (a.scored_by || 0) >= 400)
              collected.push(a);
          });
          var hasNext = j.pagination && j.pagination.has_next_page;
          if (collected.length < 24 && hasNext && pg < 6) { pg++; step(); return; }
          collected.sort(function (x, y) { return y.score - x.score; });
          var top = collected.slice(0, 24);
          if (!top.length) {
            gbox.innerHTML = "";
            gbox.appendChild(h("div", "state", "The dig came up empty this time — try another genre, or no genre at all."));
            return;
          }
          fillGrid(gbox, top);
          var note = h("p", "muted small", "Dug from " + (pg * 25) + " low-audience, high-score candidates — every gem above has a fan score of 8+ and at most half a million watchers.");
          gbox.appendChild(note);
        }).catch(function () { errorState(gbox, loadGems); });
      }
      step();
    }
    document.getElementById("gems-go").addEventListener("click", loadGems);
    loadGems();
  }

  /* ================= TOP EPISODES =================
     Scan the episode lists of the top series and surface the highest-scored
     single episodes. Queue-friendly by design: the top chart (1 request) plus
     one episode-list request per series — two for series over 100 episodes
     (first + last block) — all cached for 30 min. Rows render progressively
     as each series lands, re-sorted every time. */
  if (page === "top-episodes") {
    var epBox = document.getElementById("episodes-list");
    var epStatus = document.getElementById("episodes-status");
    var found = [], scanned = 0, scanTotal = 0;
    skeleton(epBox, 8);

    function renderEp(finished) {
      epBox.innerHTML = "";
      if (!found.length) {
        epBox.appendChild(h("div", "state", finished
          ? "No scored episodes came back this time — the database may be busy. Reload to scan again."
          : "Scanning the top series' episode lists…"));
        return;
      }
      found.slice(0, 30).forEach(function (e, i) {
        var row = h("div", "sched-row");
        row.appendChild(h("span", "ep-rank", "#" + (i + 1)));
        row.appendChild(img(e.poster, e.anime + " poster"));
        var info = h("div", "info");
        var t = h("div", "t", e.title);
        t.style.fontWeight = "700";
        info.appendChild(t);
        var meta = h("div", "meta muted small");
        var link = h("a", null, e.anime);
        link.href = "/anime/?id=" + e.animeId;
        meta.appendChild(link);
        meta.appendChild(document.createTextNode(" · Episode " + e.ep));
        if (e.filler) meta.appendChild(document.createTextNode(" · filler"));
        if (e.recap) meta.appendChild(document.createTextNode(" · recap"));
        info.appendChild(meta);
        row.appendChild(info);
        var cd = h("div", "cd");
        cd.appendChild(h("div", "num", "★ " + e.score.toFixed(2)));
        cd.appendChild(h("div", "lbl", "fan score"));
        row.appendChild(cd);
        epBox.appendChild(row);
      });
    }
    function scanDone() {
      scanned++;
      var finished = scanned >= scanTotal;
      renderEp(finished);
      if (epStatus) epStatus.textContent = finished
        ? "Scan complete — " + found.length + " scored episodes found across " + scanTotal +
          " top series. Scores from MyAnimeList users via the Jikan API."
        : "Scanning… " + scanned + " of " + scanTotal + " top series checked so far.";
    }
    function scanSeries(a) {
      var pages = [1];
      var lastPage = a.episodes ? Math.ceil(a.episodes / 100) : 1;
      if (lastPage > 1) pages.push(lastPage);
      Promise.all(pages.map(function (p) {
        return jikan("/anime/" + a.mal_id + "/episodes?page=" + p);
      })).then(function (results) {
        results.forEach(function (r) {
          (r.data || []).forEach(function (ep) {
            if (ep.score) found.push({
              score: ep.score, title: ep.title || ("Episode " + ep.mal_id), ep: ep.mal_id,
              anime: titleOf(a), animeId: a.mal_id, poster: posterOf(a),
              members: a.members || 0, filler: !!ep.filler, recap: !!ep.recap
            });
          });
        });
        found.sort(function (x, y) { return (y.score - x.score) || (y.members - x.members); });
      }).catch(function () {}).then(scanDone);
    }
    jikan("/top/anime?sfw=true&limit=25&type=tv").then(function (j) {
      var series = (j.data || []).filter(function (a) {
        return a.episodes == null || a.episodes >= 6;
      }).slice(0, 16);
      scanTotal = series.length;
      if (!scanTotal) { renderEp(true); if (epStatus) epStatus.textContent = ""; return; }
      series.forEach(scanSeries);
    }).catch(function () { errorState(epBox, function () { location.reload(); }); if (epStatus) epStatus.textContent = ""; });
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
      return jikan("/top/anime?sfw=true&limit=25").then(function (j) {
        pool = (j.data || []).filter(function (a) { return a.score && posterOf(a); });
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
