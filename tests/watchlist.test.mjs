/* AniMint Wave F — watchlist + episode tracker tests.
   Runs the real built pages + the real assets/js/app.js under jsdom.
   fetch is stubbed: baked snapshot files are served from this repo on
   disk (exactly what the pages render client-side), and every live
   AniList call rejects — proving the new features need no API and make
   none. Requires jsdom (dev-only):  npm i --no-save jsdom  then
   node tests/watchlist.test.mjs                                   */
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
const WL_KEY = "am:watchlist:v1";
let failures = 0;
function ok(cond, name) {
  console.log((cond ? "PASS" : "FAIL") + "  " + name);
  if (!cond) failures++;
}
function readPage(rel) { return readFileSync(path.join(ROOT, rel), "utf8"); }

function makeWindow(rel, urlPath, seed, apiPayload) {
  const dom = new JSDOM(readPage(rel), {
    url: "https://animint.pages.dev" + urlPath,
    runScripts: "outside-only",
    pretendToBeVisual: true,
  });
  const w = dom.window;
  w.fetch = function (url) {
    const u = String(url);
    if (apiPayload && u === "https://graphql.anilist.co") {
      return Promise.resolve({ ok: true, status: 200, headers: { get: () => null }, json: () => Promise.resolve({ data: apiPayload }) });
    }
    if (u.startsWith("/assets/data/")) {
      try {
        const data = JSON.parse(readFileSync(path.join(ROOT, u.replace(/^\//, "")), "utf8"));
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => null }, json: () => Promise.resolve(data) });
      } catch (e) { return Promise.resolve({ ok: false, status: 404, headers: { get: () => null }, json: () => Promise.resolve(null) }); }
    }
    return Promise.reject(new Error("live API unreachable in tests"));
  };
  if (seed) w.localStorage.setItem(WL_KEY, JSON.stringify(seed));
  w.eval(APP);
  return w;
}
function until(fn, ms) {
  return new Promise((resolve, reject) => {
    const t0 = Date.now();
    (function tick() {
      let v; try { v = fn(); } catch (e) { v = false; }
      if (v) return resolve(v);
      if (Date.now() - t0 > (ms || 4000)) return reject(new Error("timeout"));
      setTimeout(tick, 25);
    })();
  });
}
const store = (w) => JSON.parse(w.localStorage.getItem(WL_KEY) || "[]");

/* ---- 1. card save/remove round-trip on a baked-data page (/top/) ---- */
{
  const w = makeWindow("top/index.html", "/top/");
  const btn = await until(() => w.document.querySelector(".acard [data-wl-btn]"));
  const cardEl = btn.closest(".acard");
  const link = cardEl.querySelector("a");
  ok(link.getAttribute("href") === "/anime/?id=52991", "card link id is the rendered id (52991)");
  btn.click();
  let list = store(w);
  ok(list.length === 1, "save: one entry stored");
  ok(list[0] && list[0].id === 52991, "save: stored id matches the card's rendered id");
  ok(list[0] && list[0].title === "Frieren: Beyond Journey’s End", "save: stored title matches the card's rendered title");
  ok(list[0] && list[0].total === 28, "save: stored total is the card's stated episode count (28)");
  ok(list[0] && list[0].watched === 0, "save: watched starts at 0");
  ok(btn.getAttribute("aria-pressed") === "true", "save: button paints as saved");
  btn.click();
  list = store(w);
  ok(list.length === 0, "remove: second tap removes the entry (round-trip)");
  ok(btn.getAttribute("aria-pressed") === "false", "remove: button paints as unsaved");
  w.close();
}

/* ---- 2. watchlist view: totals honesty + counter persistence ---- */
const SEED = [
  { id: 111, title: "Has A Total", url: "/anime/?id=111", img: "", total: 12, watched: 3 },
  { id: 222, title: "No Stated Total", url: "/anime/?id=222", img: "", total: null, watched: 5 },
];
{
  const w = makeWindow("watchlist/index.html", "/watchlist/", SEED);
  const rows = w.document.querySelectorAll("[data-wl-row]");
  ok(rows.length === 2, "watchlist renders both saved titles");
  const rowT = w.document.querySelector('[data-wl-row="111"]');
  const rowN = w.document.querySelector('[data-wl-row="222"]');
  ok(rowT.querySelector(".wl-total") && rowT.querySelector(".wl-total").textContent === "of 12 episodes",
     "title WITH stated total shows 'of 12 episodes'");
  ok(rowT.querySelector(".wl-bar") && rowT.querySelector("[data-wl-fill]"), "title WITH stated total has a progress bar");
  ok(Math.abs(parseFloat(rowT.querySelector("[data-wl-fill]").style.width) - 25) < 0.01, "progress bar at 3/12 = 25%");
  ok(rowT.querySelector(".wl-title").getAttribute("href") === "/anime/?id=111", "row title links back to the title page");
  /* the honesty core: a title with no stated total must render NO total UI */
  ok(!rowN.querySelector(".wl-total"), "no-total title: no total element in the DOM");
  ok(!rowN.querySelector(".wl-bar") && !rowN.querySelector("[data-wl-fill]"), "no-total title: no progress bar in the DOM");
  ok(!/of \d+ episodes/.test(rowN.textContent), "no-total title: no 'of N episodes' text anywhere in the row");
  ok(rowN.querySelector("[data-wl-input]").value === "5", "no-total title still shows its watched count (5)");

  /* counter increments persist to localStorage */
  const inc = rowN.querySelector("[data-wl-inc]");
  inc.click(); inc.click(); inc.click();
  ok(rowN.querySelector("[data-wl-input]").value === "8", "counter: + x3 -> 8");
  ok(store(w).find((e) => e.id === 222).watched === 8, "counter: 8 persisted to localStorage");
  const dec = rowN.querySelector("[data-wl-dec]");
  for (let i = 0; i < 12; i++) dec.click();
  ok(store(w).find((e) => e.id === 222).watched === 0, "counter: never goes below 0");

  /* number input path + progress follows */
  const inpT = rowT.querySelector("[data-wl-input]");
  inpT.value = "12";
  inpT.dispatchEvent(new w.Event("change", { bubbles: true }));
  ok(store(w).find((e) => e.id === 111).watched === 12, "input: typing 12 persists");
  ok(rowT.querySelector("[data-wl-fill]").style.width === "100%", "input: progress bar follows to 100%");

  /* persistence across a fresh page load (new window, same stored value) */
  const savedRaw = w.localStorage.getItem(WL_KEY);
  const w2 = makeWindow("watchlist/index.html", "/watchlist/", JSON.parse(savedRaw));
  ok(w2.document.querySelector('[data-wl-row="111"] [data-wl-input]').value === "12",
     "persistence: watched count survives a fresh page load");
  w2.close();

  /* per-row remove */
  rowN.querySelector("[data-wl-remove]").click();
  ok(store(w).length === 1 && store(w)[0].id === 111, "remove: row remove deletes only that entry");
  ok(!w.document.querySelector('[data-wl-row="222"]'), "remove: row leaves the DOM");
  w.close();
}

/* ---- 3. empty state ---- */
{
  const w = makeWindow("watchlist/index.html", "/watchlist/");
  ok(/watchlist is empty/i.test(w.document.getElementById("watchlist-list").textContent),
     "empty watchlist shows the empty state");
  w.close();
}

/* ---- 4. gems finder stays untouched: no watchlist buttons in its results ---- */
{
  const w = makeWindow("gems/index.html", "/gems/");
  await until(() => w.document.querySelector("#gems-results .acard"));
  ok(w.document.querySelectorAll("#gems-results [data-wl-btn]").length === 0,
     "gems: results render from the baked pool with NO watchlist buttons (untouched)");
  w.close();
}

/* ---- 5. detail page: bookmark stores the page's own rendered id + stated total ---- */
{
  const payload = { Media: {
    id: 999001, idMal: 4242, type: "ANIME", format: "TV", episodes: 24, status: "FINISHED",
    season: "SPRING", seasonYear: 2024, averageScore: 85, popularity: 1000, favourites: 10,
    genres: ["Drama"], title: { english: "Detail Test Show", romaji: "DTS", native: "" },
    coverImage: { large: "", medium: "" }, description: "A test synopsis.",
    studios: { edges: [] }, externalLinks: [], relations: { edges: [] },
    characters: { edges: [] }, recommendations: { nodes: [] }, tags: [],
  } };
  const w = makeWindow("anime/index.html", "/anime/?id=4242", null, payload);
  const btn = await until(() => w.document.querySelector("#detail [data-wl-btn]"));
  ok(btn.getAttribute("data-wl-btn") === "4242", "detail: button carries the page's rendered id (4242)");
  btn.click();
  const list = store(w);
  ok(list.length === 1 && list[0].id === 4242 && list[0].title === "Detail Test Show" && list[0].total === 24,
     "detail: save stores rendered id, title and the page's stated total (24)");
  w.close();
}

console.log(failures ? `\n${failures} FAILURE(S)` : "\nALL TESTS PASSED");
process.exit(failures ? 1 : 0);
