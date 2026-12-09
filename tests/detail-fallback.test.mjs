/* AniMint W2 — detail id-space resolution + snapshot fallback + search
   dedupe/fuzzy tests. Runs the real built pages + the real
   assets/js/app.js under jsdom. fetch is stubbed: AniList GraphQL calls
   are answered (or refused with 403) by a per-test handler that records
   the order of Media(id:) vs Media(idMal:) queries, and the generated
   data files (id-map.json / title-fallback.json / search-index.json)
   are served from in-test fixtures — the generator owns the real files
   under assets/data/, so none are created there by these tests.
   Requires jsdom (dev-only):  npm i --no-save jsdom  then
   node tests/detail-fallback.test.mjs                              */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(path.join(ROOT, "tests", "noop.js"));
let JSDOM;
try { ({ JSDOM } = require("jsdom")); }
catch (e) {
  try { ({ JSDOM } = createRequire("/tmp/wltest/noop.js")("jsdom")); }
  catch (e2) { console.error("jsdom not installed — run: npm i --no-save jsdom"); process.exit(2); }
}

const APP = readFileSync(path.join(ROOT, "assets/js/app.js"), "utf8");
let failures = 0;
function ok(cond, name) {
  console.log((cond ? "PASS" : "FAIL") + "  " + name);
  if (!cond) failures++;
}
function readPage(rel) { return readFileSync(path.join(ROOT, rel), "utf8"); }
function jsonRes(status, data) {
  return Promise.resolve({
    ok: status >= 200 && status < 300, status,
    headers: { get: () => null },
    json: () => Promise.resolve(data),
  });
}

/* opts: { data: {"/assets/data/<file>": fixtureObject | null(404) },
         graphql: (parsedBody, callNumber) => {status, data} }      */
function makeWindow(rel, urlPath, opts) {
  opts = opts || {};
  const dom = new JSDOM(readPage(rel), {
    url: "https://animint.pages.dev" + urlPath,
    runScripts: "outside-only",
    pretendToBeVisual: true,
  });
  const w = dom.window;
  const calls = [];
  w.fetch = function (url, options) {
    const u = String(url);
    if (u === "https://graphql.anilist.co") {
      let body = {};
      try { body = JSON.parse((options && options.body) || "{}"); } catch (e) {}
      calls.push(body);
      if (opts.graphql) {
        const r = opts.graphql(body, calls.length);
        return jsonRes(r.status, r.data);
      }
      return jsonRes(403, null);
    }
    if (u.startsWith("/assets/data/")) {
      if (opts.data && Object.prototype.hasOwnProperty.call(opts.data, u)) {
        const v = opts.data[u];
        return v === null ? jsonRes(404, null) : jsonRes(200, v);
      }
      try {
        const data = JSON.parse(readFileSync(path.join(ROOT, u.replace(/^\//, "")), "utf8"));
        return jsonRes(200, data);
      } catch (e) { return jsonRes(404, null); }
    }
    return Promise.reject(new Error("unreachable in tests: " + u));
  };
  w.eval(APP);
  return { w, calls };
}
function until(fn, ms) {
  return new Promise((resolve, reject) => {
    const t0 = Date.now();
    (function tick() {
      let v; try { v = fn(); } catch (e) { v = false; }
      if (v) return resolve(v);
      if (Date.now() - t0 > (ms || 10000)) return reject(new Error("timeout"));
      setTimeout(tick, 25);
    })();
  });
}
function fieldOf(body) {
  const q = (body && body.query) || "";
  if (q.indexOf("Media(idMal: $id") >= 0) return "idMal";
  if (q.indexOf("Media(id: $id") >= 0) return "id";
  return "?";
}
function mediaPayload(id, idMal, title) {
  return { Media: {
    id, idMal, type: "ANIME", format: "TV", episodes: 12, status: "FINISHED",
    season: "SPRING", seasonYear: 2024, averageScore: 85, popularity: 1000, favourites: 10,
    genres: ["Drama"], title: { english: title, romaji: title, native: "" },
    coverImage: { large: "", medium: "" }, description: "A test synopsis.",
    studios: { edges: [] }, externalLinks: [], relations: { edges: [] },
    characters: { edges: [] }, recommendations: { nodes: [] }, tags: [],
  } };
}
const nullThenMedia = (title) => (body, n) =>
  n === 1 ? { status: 200, data: { data: { Media: null } } }
          : { status: 200, data: { data: mediaPayload(1, 1, title) } };

/* ---- (a) no-hint AniList-space id queries Media(id:) FIRST ---- */
{
  const { w, calls } = makeWindow("anime/index.html", "/anime/?id=11111", {
    data: { "/assets/data/id-map.json": { anilist: [11111], mal: [99999] } },
    graphql: nullThenMedia("Id Space Show"),
  });
  await until(() => w.document.querySelector("#detail h1"));
  ok(calls.length >= 2, "a: two detail queries were made");
  ok(fieldOf(calls[0]) === "id", "a: AniList-space id -> Media(id:) queried first");
  ok(fieldOf(calls[1]) === "idMal", "a: Media(idMal:) is the fallback when Media(id:) is null");
  ok(w.document.querySelector("#detail h1").textContent === "Id Space Show", "a: the resolved title renders");
  w.close();
}

/* ---- (b) no-hint MAL-only id keeps the historic order ---- */
{
  const { w, calls } = makeWindow("anime/index.html", "/anime/?id=22222", {
    data: { "/assets/data/id-map.json": { anilist: [88888], mal: [22222] } },
    graphql: nullThenMedia("Mal Space Show"),
  });
  await until(() => w.document.querySelector("#detail h1"));
  ok(calls.length >= 2, "b: two detail queries were made");
  ok(fieldOf(calls[0]) === "idMal", "b: MAL-only id -> historic Media(idMal:) first");
  ok(fieldOf(calls[1]) === "id", "b: Media(id:) is the fallback when Media(idMal:) is null");
  w.close();
}

/* ---- (c) detail failure + fallback record -> snapshot view ---- */
const FALLBACK = {
  "154587": {
    id: 154587, anilistId: 154587, idMal: 52991, type: "ANIME", format: "TV",
    episodes: 28, chapters: null, volumes: null, status: "FINISHED",
    season: "FALL", seasonYear: 2023, averageScore: 89, popularity: 21623,
    favourites: 1234, genres: ["Adventure", "Fantasy"],
    title: { english: "Frieren: Beyond Journey's End", romaji: "Sousou no Frieren", native: "葬送のフリーレン" },
    coverImage: { large: "https://example.invalid/frieren.jpg", medium: "" },
    description: "A snapshot synopsis of an elf mage and her party.",
    staticUrl: "/anime/154587-frieren/",
  },
};
{
  const { w } = makeWindow("anime/index.html", "/anime/?id=154587", {
    data: {
      "/assets/data/id-map.json": { anilist: [154587], mal: [52991] },
      "/assets/data/title-fallback.json": FALLBACK,
    },
    graphql: () => ({ status: 403, data: null }),
  });
  const h1 = await until(() => w.document.querySelector("#detail h1"));
  const box = w.document.getElementById("detail");
  ok(h1.textContent === "Frieren: Beyond Journey's End", "c: snapshot renders the record's H1 title");
  ok(box.textContent.includes("Live details are unavailable right now — showing AniMint's saved snapshot."),
     "c: snapshot view carries the saved-snapshot note");
  ok(box.textContent.includes("A snapshot synopsis of an elf mage and her party."), "c: snapshot synopsis renders");
  ok(box.textContent.includes("Sousou no Frieren"), "c: snapshot alt titles render");
  ok(box.textContent.includes("28") && box.textContent.includes("TV"), "c: snapshot fact rows render (episodes, format)");
  const btn = [...box.querySelectorAll("a")].find((a) => a.textContent === "Full AniMint page for this title");
  ok(!!btn && btn.getAttribute("href") === "/anime/154587-frieren/", "c: button links to the record's staticUrl");
  w.close();
}

/* ---- (c2) snapshot lookup also resolves by reverse idMal match ---- */
{
  const { w } = makeWindow("anime/index.html", "/anime/?id=52991", {
    data: {
      "/assets/data/id-map.json": { anilist: [154587], mal: [52991] },
      "/assets/data/title-fallback.json": FALLBACK,
    },
    graphql: () => ({ status: 403, data: null }),
  });
  const h1 = await until(() => w.document.querySelector("#detail h1"));
  ok(h1.textContent === "Frieren: Beyond Journey's End", "c2: MAL-space arrival resolves the snapshot by reverse idMal match");
  w.close();
}

/* ---- (d) detail failure + no fallback record -> honest error state ---- */
{
  const { w } = makeWindow("anime/index.html", "/anime/?id=424242", {
    data: {
      "/assets/data/id-map.json": { anilist: [], mal: [] },
      "/assets/data/title-fallback.json": FALLBACK,
    },
    graphql: () => ({ status: 403, data: null }),
  });
  const state = await until(() => w.document.querySelector("#detail .state"));
  ok(/database is busy/i.test(state.textContent), "d: no record -> the existing honest error state");
  ok(!w.document.querySelector("#detail h1"), "d: no snapshot H1 is fabricated");
  w.close();
}

/* ---- (e) search snapshot: dedupe by anilistId + fuzzy misspelling ---- */
const SEARCH_INDEX = [
  { id: 52991, anilistId: 154587, malId: 52991, type: "ANIME", format: "TV", score: 89,
    popularity: 21623, cover: "",
    titles: { romaji: "Sousou no Frieren", english: "Frieren: Beyond Journey's End", native: "葬送のフリーレン" } },
  { id: 11111, anilistId: 154587, malId: 11111, type: "ANIME", format: "TV", score: 80,
    popularity: 999999, cover: "",
    titles: { romaji: "Frieren Duplicate Entry", english: "Frieren Duplicate Entry", native: "" } },
  { id: 1, anilistId: 1, malId: 1, type: "ANIME", format: "TV", score: 82,
    popularity: 162652, cover: "",
    titles: { romaji: "Cowboy Bebop", english: "Cowboy Bebop", native: "カウボーイビバップ" } },
];
{
  const { w } = makeWindow("search/index.html", "/search/?q=frieren", {
    data: { "/assets/data/search-index.json": SEARCH_INDEX },
    graphql: () => ({ status: 403, data: null }),
  });
  await until(() => w.document.querySelectorAll("#search-grid .acard").length >= 1);
  /* let any duplicate render settle before counting */
  await new Promise((r) => setTimeout(r, 300));
  const cards = w.document.querySelectorAll("#search-grid .acard");
  ok(cards.length === 1, "e: dedupe — double-listed anilistId renders exactly one card");
  ok(cards[0].querySelector("a").getAttribute("href") === "/anime/?id=52991",
     "e: dedupe keeps the FIRST record (malId 52991)");
  w.close();
}
{
  const { w } = makeWindow("search/index.html", "/search/?q=friern", {
    data: { "/assets/data/search-index.json": SEARCH_INDEX },
    graphql: () => ({ status: 403, data: null }),
  });
  const card = await until(() => w.document.querySelector("#search-grid .acard"));
  ok(/Frieren: Beyond/.test(card.textContent), "e: misspelled 'friern' finds Frieren via the fuzzy pass");
  w.close();
}

/* ---- (f) manga detail failure + fallback record -> snapshot view ---- */
{
  const MANGA_FALLBACK = {
    "30002": {
      id: 30002, anilistId: 30002, idMal: 2, type: "MANGA", format: "MANGA",
      episodes: null, chapters: 364, volumes: 42, status: "FINISHED",
      season: null, seasonYear: 1989, averageScore: 94, popularity: 80000,
      favourites: 5000, genres: ["Action", "Adventure"],
      title: { english: "Berserk", romaji: "Berserk", native: "ベルセルク" },
      coverImage: { large: "https://example.invalid/berserk.jpg", medium: "" },
      description: "A snapshot synopsis of a swordsman.",
      staticUrl: "/manga/30002-berserk/",
    },
  };
  const { w } = makeWindow("manga/title/index.html", "/manga/title/?id=30002", {
    data: {
      "/assets/data/id-map.json": { anilist: [30002], mal: [2] },
      "/assets/data/title-fallback.json": MANGA_FALLBACK,
    },
    graphql: () => ({ status: 403, data: null }),
  });
  const h1 = await until(() => w.document.querySelector("#manga-detail h1"));
  const box = w.document.getElementById("manga-detail");
  ok(h1.textContent === "Berserk", "f: manga snapshot renders the record's H1 title");
  ok(box.textContent.includes("Live details are unavailable right now — showing AniMint's saved snapshot."),
     "f: manga snapshot carries the saved-snapshot note");
  ok(box.textContent.includes("364") && box.textContent.includes("42"), "f: manga fact rows render (chapters, volumes)");
  const btn = [...box.querySelectorAll("a")].find((a) => a.textContent === "Full AniMint page for this title");
  ok(!!btn && btn.getAttribute("href") === "/manga/30002-berserk/", "f: manga button links to the record's staticUrl");
  w.close();
}

console.log(failures ? `\n${failures} FAILURE(S)` : "\nALL TESTS PASSED");
process.exit(failures ? 1 : 0);
