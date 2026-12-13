// Fill price range, payment types, catering contact and diet flags for every truck,
// without touching stops or menus. Reads each truck's site (plus its catering,
// contact and FAQ pages) with Tavily, then asks Claude for just those facts.
//   node scripts/enrich-facts.js            all trucks
//   node scripts/enrich-facts.js marination one truck
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(here, "..", "..", ".env"), quiet: true });
const { db } = await import("../lib/store.js");
const { extractPages } = await import("../lib/tavily.js");
const { extractFacts } = await import("../lib/claude.js");
const { factsToTruck } = await import("../lib/ingest.js");

const EXTRA = /catering|cater|book|private|event|contact|faq|about|hire/i;

async function extraLinks(site) {
  try {
    const html = await fetch(site, { headers: { "User-Agent": "Mozilla/5.0 StreetBite" } }).then((r) => (r.ok ? r.text() : ""));
    const host = new URL(site).host;
    const links = [...html.matchAll(/href=["']([^"'#]+)["']/gi)].map((m) => { try { return new URL(m[1], site).href; } catch { return ""; } });
    return [...new Set(links.filter((u) => u && new URL(u).host === host && EXTRA.test(u) && u !== site))].slice(0, 3);
  } catch {
    return [];
  }
}

async function enrich(t) {
  const site = t.website;
  if (!/^https?:\/\//.test(site || "") || /instagram|facebook|yelp|linktr/i.test(site)) return "skipped (no own website)";
  const urls = [site, ...(await extraLinks(site))];
  const pages = await extractPages(urls).catch(() => []);
  const text = pages.map((p) => `--- ${p.url} ---\n${p.text}`).join("\n\n").slice(0, 40000);
  if (!text.trim()) return "no text";
  const facts = await extractFacts({ name: t.name, text });
  Object.assign(t, factsToTruck(facts, t), { factsCheckedAt: new Date().toISOString() });
  t.sources = (t.sources || []).filter((s) => s.field !== "price, payment, catering");
  t.sources.push({ src: "Truck website", field: "price, payment, catering", url: site, when: t.factsCheckedAt });
  await db.saveTrucks();
  return `${t.priceRange || "-"} | ${t.payments.join(", ") || "-"} | catering ${t.catering.offered ? "yes" : "no"}${t.catering.email || t.catering.phone || t.catering.url ? " (contact)" : ""}`;
}

const only = process.argv[2];
const list = Object.values(db.trucks).filter((t) => !only || t.id === only);
let i = 0;
async function worker() {
  while (i < list.length) {
    const t = list[i++];
    const res = await enrich(t).catch((e) => `failed: ${e.message}`);
    console.log(`${t.name}: ${res}`);
  }
}
await Promise.all(Array.from({ length: 4 }, worker));
