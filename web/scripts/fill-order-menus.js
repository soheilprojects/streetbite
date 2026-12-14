// Menus and prices from trucks' online ordering pages (Toast, Clover, Square, ChowNow...).
// Those pages are built with JavaScript or sit behind bot checks, so Tavily extract reads them
// (advanced: 2 credits per 5 pages), then Claude pulls the items and prices.
//   node scripts/fill-order-menus.js
import { db } from "../lib/store.js";
import { extractMenu } from "../lib/claude.js";
import { tavily } from "@tavily/core";

const tv = tavily({ apiKey: process.env.TAVILY_API_KEY });
const ORDER = /https?:\/\/[^"'\s<>)]*(toasttab\.com|square\.site|clover\.com\/online-ordering|ordering\.chownow\.com\/order\/\d+|order\.online\/business|menufy\.com|order\.spoton\.com)[^"'\s<>)]*/g;
const UA = { headers: { "User-Agent": "Mozilla/5.0 StreetBite (food truck finder)" } };
const get = (u) => fetch(u, UA).then((r) => (r.ok ? r.text() : "")).catch(() => "");
const priced = (menu) => (menu || []).filter((m) => /\d/.test(m.price || "")).length;
const now = new Date().toISOString();

// 1. Find each truck's ordering page: its saved link, or one on its home or /order page.
const jobs = [];
for (const t of Object.values(db.trucks)) {
  const found = ORDER.test(t.orderUrl || "") ? [t.orderUrl] : [];
  ORDER.lastIndex = 0;
  if (!found.length && /^https?:/.test(t.website || "")) {
    const origin = new URL(t.website).origin;
    for (const u of [t.website, origin + "/order/", origin + "/order-online/"]) {
      found.push(...((await get(u)).match(ORDER) || []));
      if (found.length) break;
    }
  }
  const url = found.map((u) => u.replace(/&amp;/g, "&")).find((u) => !/\/(static|assets)\//.test(u));
  if (url && priced(t.menu) < 8) jobs.push({ t, url });
}
console.log(`${jobs.length} trucks with an ordering page and a thin menu`);

// 2. Read them five at a time, then keep a menu only if it has more priced items than we had.
for (let i = 0; i < jobs.length; i += 5) {
  const part = jobs.slice(i, i + 5);
  const r = await tv.extract(part.map((j) => j.url), { extractDepth: "advanced" }).catch(() => ({ results: [] }));
  for (const j of part) {
    const page = (r.results || []).find((x) => x.url === j.url);
    const { t } = j;
    if (!page?.rawContent) { console.log(`${t.name}: couldn't read ${j.url}`); continue; }
    const read = await extractMenu({ name: t.name, text: page.rawContent.slice(0, 40000) }).catch(() => null);
    if (read && priced(read.menu) > priced(t.menu)) {
      t.menu = read.menu;
      t.orderUrl = t.orderUrl || j.url;
      t.sources = [...(t.sources || []).filter((s) => s.field !== "menu"), { src: "Ordering page", field: "menu", url: j.url, when: now }];
    }
    if (read?.priceRange && !t.priceRange) t.priceRange = read.priceRange;
    console.log(`${t.name}: ${priced(t.menu)} priced items, price ${t.priceRange || "-"}`);
  }
  await db.saveTrucks();
}
