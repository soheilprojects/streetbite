// Tag popular menu items from two free sources:
//   1. the truck's online ordering page (Square, Toast, ChowNow...) when it marks items as popular
//   2. reviews and blog posts found with Tavily, where Claude counts which dishes people praise most
// Items the truck's own website marks popular keep that label.
//   node scripts/find-popular.js            all trucks with a menu
//   node scripts/find-popular.js paparepas  one truck
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(here, "..", "..", ".env"), quiet: true });
const { db } = await import("../lib/store.js");
const { extractPages } = await import("../lib/tavily.js");
const { pickPopular } = await import("../lib/claude.js");
const { tavily } = await import("@tavily/core");
const tv = tavily({ apiKey: process.env.TAVILY_API_KEY });

const host = (u) => { try { return new URL(u).host.replace(/^www\./, ""); } catch { return ""; } };

async function fromOrdering(t) {
  if (!/^https?:\/\//.test(t.orderUrl || "")) return [];
  const pages = await extractPages([t.orderUrl]).catch(() => []);
  const text = (pages[0]?.text || "").slice(0, 30000);
  if (text.length < 200) return [];
  return pickPopular({ name: t.name, menu: t.menu, text, kind: "ordering" });
}

async function fromReviews(t) {
  const own = new Set([host(t.website), host(t.orderUrl)]);
  const res = await tv.search(`"${t.name}" food truck Seattle review best dish`, { maxResults: 10, searchDepth: "advanced", includeRawContent: false });
  const results = (res.results || []).filter((r) => !own.has(host(r.url)));
  if (results.length < 2) return { picks: [], urls: [] };
  const text = results.map((r) => `--- ${r.url} ---\n${(r.content || "").slice(0, 1500)}`).join("\n\n");
  return { picks: await pickPopular({ name: t.name, menu: t.menu, text, kind: "reviews" }), urls: results.map((r) => r.url) };
}

async function run(t) {
  const now = new Date().toISOString();
  for (const m of t.menu) {
    if (m.popular && !m.popularFrom) m.popularFrom = "Their website";
    if (m.popularFrom && m.popularFrom !== "Their website") { m.popular = false; delete m.popularFrom; } // redo our own picks
  }
  const notes = [];
  const ord = await fromOrdering(t).catch((e) => (notes.push(`ordering failed: ${e.message}`), []));
  for (const p of ord) { const m = t.menu[p.index]; if (!m.popular) Object.assign(m, { popular: true, popularFrom: "Their ordering page" }); }
  const rev = await fromReviews(t).catch((e) => (notes.push(`reviews failed: ${e.message}`), { picks: [], urls: [] }));
  for (const p of rev.picks) { const m = t.menu[p.index]; if (!m.popular) Object.assign(m, { popular: true, popularFrom: "Most mentioned in reviews" }); }
  t.sources = (t.sources || []).filter((s) => s.field !== "popular items");
  if (ord.length) t.sources.push({ src: "Ordering page", field: "popular items", url: t.orderUrl, when: now });
  if (rev.picks.length) t.sources.push({ src: "Reviews and blogs (Tavily search)", field: "popular items", url: rev.urls[0], when: now });
  await db.saveTrucks();
  const tagged = t.menu.filter((m) => m.popular).map((m) => `${m.item} [${m.popularFrom}]`);
  return `${tagged.length ? tagged.join("; ") : "none"}${notes.length ? " | " + notes.join("; ") : ""}`;
}

const only = process.argv[2];
const list = Object.values(db.trucks).filter((t) => (t.menu || []).length && (!only || t.id === only));
let i = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (i < list.length) { const t = list[i++]; console.log(`${t.name}: ${await run(t).catch((e) => `failed: ${e.message}`)}`); }
}));
