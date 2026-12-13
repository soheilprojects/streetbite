// Drives the real app and saves screenshots for each scene into public/cap/.
// Usage: node capture.mjs [baseUrl]   (default http://localhost:3100, a copy of web/ so demo
// follows don't touch the real data files)
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const BASE = process.argv[2] || "http://localhost:3100";
const OUT = new URL("./public/cap/", import.meta.url);
fs.mkdirSync(OUT, { recursive: true });
const only = process.argv[3]; // optional: run one step by name

const browser = await puppeteer.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 2 },
  args: ["--hide-scrollbars"],
});
const page = await browser.newPage();
// Keep a handle on Leaflet maps (the app keeps them module-private) so shots can frame central Seattle.
await page.evaluateOnNewDocument(() => {
  let L;
  Object.defineProperty(window, "L", { configurable: true, get: () => L, set(v) { L = v; v.Map?.addInitHook(function () { (window.__maps ||= []).push(this); }); } });
});
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const settle = async (ms = 900) => { await page.waitForNetworkIdle({ idleTime: 400, timeout: 15000 }).catch(() => {}); await wait(ms); };
const frame = async (center = [47.628, -122.345], zoom = 12) => {
  await page.evaluate((c, z) => window.__maps?.[0]?.setView(c, z, { animate: false }), center, zoom);
  await settle(1000);
};
const shot = async (name, framed = false) => { if (framed) await frame(); await snap(name); };
const snap = async (name) => { await page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, OUT)) }); console.log("saved", name); };
const click = (sel) => page.$eval(sel, (el) => el.click());
const post = (path, body) => fetch(BASE + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

// Demo followers spread over Seattle neighborhoods, so the vendor dashboard has something to show.
async function seedFollowers() {
  const spots = [[47.6253, -122.3222, 9], [47.6235, -122.3366, 8], [47.6687, -122.3847, 7], [47.6510, -122.35, 6], [47.6062, -122.3321, 6], [47.5650, -122.387, 4], [47.6614, -122.3131, 4], [47.637, -122.357, 3]];
  let n = 0;
  for (const [lat, lon, count] of spots) for (let i = 0; i < count; i++) {
    const j = () => (Math.random() - 0.5) * 0.01;
    const home = { lat: lat + j(), lon: lon + j() }, work = { lat: 47.6235 + j(), lon: -122.3366 + j() };
    for (const truckId of ["where-ya-at-matt", "tats-truck", "hawk-dogs"]) await post("/api/follow", { clientId: `demo-${n}`, truckId, on: true, home, work: i % 2 ? work : null });
    n++;
  }
  console.log("seeded", n, "demo followers");
}

const steps = {
  async map() {
    await page.goto(BASE + "/#map", { waitUntil: "networkidle0" });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: "networkidle0" });
    await settle(1500);
    await shot("map_all", true);
    await click('[data-when="now"]'); await settle(); await shot("map_now", true);
    await click('[data-when="today"]'); await settle(); await shot("map_today", true);
    await click("#vegan-chip"); await settle(); await shot("map_today_vegan", true);
    await click("#vegan-chip"); await click('[data-when="any"]'); await settle();
  },
  async detail() {
    await page.goto(BASE + "/#map", { waitUntil: "networkidle0" }); await settle();
    await click('.truck-row[data-id="hawk-dogs"]'); await settle(1500); await shot("detail_rating");
    await click('.truck-row[data-id="where-ya-at-matt"]'); await settle(1500); await shot("detail");
    await page.$$eval("#detail details", (ds) => ds.forEach((d) => (d.open = true))); await settle(400); await shot("detail_hours");
    await page.$eval("#detail", (el) => el.scrollTo(0, el.scrollHeight / 2)); await settle(); await shot("detail_menu");
    await page.$eval("#detail", (el) => el.scrollTo(0, el.scrollHeight)); await settle(); await shot("detail_sources");
    await page.$eval("#detail", (el) => el.scrollTo(0, 0));
    await page.$$eval("#detail details", (ds) => ds.forEach((d) => (d.open = false)));
    await click("#follow-btn"); await settle(400); await shot("detail_followed");
  },
  async profile() {
    await page.goto(BASE + "/#profile", { waitUntil: "networkidle0" }); await settle();
    for (const id of ["where-ya-at-matt", "tats-truck", "thai-u-up", "paparepas", "five-hooks-seafood"]) {
      await page.evaluate((id) => { const f = JSON.parse(localStorage.getItem("ftf:follows") || "{}"); f[id] = true; localStorage.setItem("ftf:follows", JSON.stringify(f)); }, id);
    }
    await page.reload({ waitUntil: "networkidle0" }); await settle();
    await page.type('#profile-form [name="name"]', "Sam", { delay: 40 });
    await page.type('#profile-form [name="home"]', "1500 E Pine St, Seattle", { delay: 25 });
    await page.type('#profile-form [name="work"]', "400 Fairview Ave N, Seattle", { delay: 25 });
    await page.type('#profile-form [name="company"]', "Lakeview Labs", { delay: 25 });
    await shot("profile_filled");
    await click('#profile-form [type="submit"]');
    await page.waitForFunction(() => /Saved/.test(document.querySelector("#profile-msg").textContent), { timeout: 30000 });
    await settle(); await shot("profile_saved");
    await page.goto(BASE + "/#following", { waitUntil: "networkidle0" }); await settle(1500);
    let k = 0;
    for (let r = 0.5; r <= 2.5; r += 0.25) {
      await page.$eval("#radius-fav", (el, r) => { el.value = r; el.dispatchEvent(new Event("input")); }, r);
      await settle(700); await shot(`radius_${String(k++).padStart(2, "0")}`);
    }
    await page.goto(BASE + "/#map", { waitUntil: "networkidle0" }); await settle(1500); await shot("map_profile", true);
  },
  async owners() {
    await page.goto(BASE + "/#owners", { waitUntil: "networkidle0" }); await settle();
    await page.type('#intake-form [name="url"]', "https://www.whereyaatmatt.com/", { delay: 45 });
    await click('#intake-form [name="owner"]');
    await shot("owners_filled");
    await click('#intake-form [type="submit"]');
    let last = "", k = 0;
    const t0 = Date.now();
    while (Date.now() - t0 < 240000) {
      await wait(300);
      const txt = await page.$eval("#intake-log", (el) => (el.hidden ? "" : el.innerText));
      if (txt && txt !== last) { last = txt; await shot(`ingest_${String(k++).padStart(2, "0")}`); }
      if (/Done|added|on the map|failed|error/i.test(txt) && Date.now() - t0 > 3000) { await settle(1200); await shot("ingest_done"); break; }
    }
    console.log("ingest took", Math.round((Date.now() - t0) / 1000), "s");
  },
  async dashboard() {
    await seedFollowers();
    await page.goto(BASE + "/#owners", { waitUntil: "networkidle0" }); await settle();
    await page.select("#dash-truck", "where-ya-at-matt");
    await settle(1200);
    await page.$eval("#dashboard", (el) => el.scrollIntoView());
    await shot("dashboard");
  },
  // Pin images and click targets (CSS px in the 1600x900 viewport) for the animations.
  async extras() {
    const box = (sel) => page.$eval(sel, (el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
    const boxes = {};
    await page.goto(BASE + "/#map", { waitUntil: "networkidle0" });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: "networkidle0" }); await settle(1500); await frame();
    for (const k of ["now", "today"]) boxes[k] = await box(`[data-when="${k}"]`);
    boxes.vegan = await box("#vegan-chip");
    boxes.row_wyam = await box('.truck-row[data-id="where-ya-at-matt"]');
    fs.mkdirSync(new URL("./pins/", OUT), { recursive: true });
    const pins = await page.$$(".leaflet-marker-pane > *");
    boxes.pins = [];
    for (const [i, el] of pins.entries()) {
      const b = await el.boundingBox();
      if (!b || b.x < 0 || b.y < 0 || b.x > 1600 || b.y > 900) continue;
      await el.screenshot({ path: fileURLToPath(new URL(`pins/p${i}.png`, OUT)), omitBackground: true });
      boxes.pins.push({ file: `p${i}.png`, ...b });
    }
    await page.addStyleTag({ content: ".leaflet-marker-pane{display:none!important}" }); await wait(300);
    await snap("map_nopins");
    await click('.truck-row[data-id="where-ya-at-matt"]'); await settle(1200);
    boxes.follow = await box("#follow-btn");
    boxes.hours = await box("#detail details summary");
    await page.goto(BASE + "/#owners", { waitUntil: "networkidle0" }); await page.reload({ waitUntil: "networkidle0" }); await settle();
    boxes.url = await box('#intake-form [name="url"]');
    boxes.owner = await box('#intake-form [name="owner"]');
    boxes.submit = await box('#intake-form [type="submit"]');
    await snap("owners_empty");
    await page.goto(BASE + "/#following", { waitUntil: "networkidle0" }); await settle();
    boxes.radius = await box("#radius-fav");
    boxes.radiusMap = await box("#radius-map");
    fs.writeFileSync(new URL("boxes.json", OUT), JSON.stringify(boxes, null, 1));
    // Real truck pages for the opening montage.
    for (const [name, url] of [["site_wyam", "https://www.whereyaatmatt.com/truckschedule"], ["site_thaiuup", "https://thaiuup.com/"], ["site_tats", "https://www.tatsdeli.com/tats-truck"]]) {
      await page.goto(url, { waitUntil: "networkidle2", timeout: 45000 }).catch(() => {});
      await wait(2500); await snap(name);
    }
  },
};

for (const [name, fn] of Object.entries(steps)) if (!only || only === name) await fn();
await browser.close();
