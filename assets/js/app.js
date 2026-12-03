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
  function img(src, alt, cls) {
    var n = h("img", cls || "");
    n.loading = "lazy"; n.alt = alt || ""; n.src = src || "";
    n.addEventListener("error", function () { n.style.visibility = "hidden"; });
    return n;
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
    var s = Math.floor(ms / 1000), d = Math.floor(s / 86400);
    var hh = Math.floor((s % 86400) / 3600), mm = Math.floor((s % 3600) / 60);
    if (d > 0) return d + "d " + hh + "h";
    if (hh > 0) return hh + "h " + mm + "m";
    return mm + "m";
  }

  /* ---------- shared: header search ---------- */
  document.querySelectorAll("form[data-search]").forEach(function (f) {
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var q = f.querySelector("input").value.trim();
      if (q) location.href = "/search/?q=" + encodeURIComponent(q);
    });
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
        var a = h("a", "btn ghost", "See on MyAnimeList"); a.href = c.url; a.target = "_blank"; a.rel = "noopener";
        who.appendChild(a);
        cotdBox.appendChild(who);
      }).catch(function () { cotdBox.style.display = "none"; });
    }
    loadSeason(); loadToday(); loadTop(); loadCotd();
    setInterval(function () {
      document.querySelectorAll("[data-cd]").forEach(function (n) {
        try { n.textContent = fmtCd(nextAiringMs(JSON.parse(n.getAttribute("data-cd")))); } catch (e) {}
      });
    }, 30000);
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
    setInterval(function () {
      document.querySelectorAll("[data-cd]").forEach(function (n) {
        try { n.textContent = fmtCd(nextAiringMs(JSON.parse(n.getAttribute("data-cd")))); } catch (e) {}
      });
    }, 30000);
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
            var d = h("div", "char");
            d.appendChild(img(c.character.images && c.character.images.jpg ? c.character.images.jpg.image_url : "", c.character.name));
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
