// Read each truck's own site more deeply: its menu, location, contact, gallery, about and truck pages.
// Fills the usual location(s), price, payment and catering facts, the menu (text or menu pictures),
// and full-size photos (labeled by Claude). Plain fetches and Claude only, no Tavily.
//   node scripts/enrich-sites.js              all trucks
//   node scripts/enrich-sites.js outsider-bbq one truck
//   node scripts/enrich-sites.js --stale      only trucks not read in 30 days (the 5-day refresh uses this)
//   node scripts/enrich-sites.js --socials    only social links (no Claude)
import { db } from "../lib/store.js";
import { imgTags, fullSize, SKIP, IMG } from "../lib/media.js";
import { labelPhotos, extractMenu, extractSiteInfo } from "../lib/claude.js";
import { factsToTruck } from "../lib/ingest.js";
import { geocode } from "../lib/geocode.js";
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";

const UA = { headers: { "User-Agent": "Mozilla/5.0 StreetBite (food truck finder)" } };
const fetchHtml = (u) => fetch(u, UA).then((r) => (r.ok ? r.text() : "")).catch(() => "");
// Site builders like GoDaddy and Wix draw their galleries with JavaScript, so a plain fetch sees only
// the logo. When a page shows fewer than 3 usable images, render it in local headless Chrome (free).
// shortcut: needs Chrome on this machine (CHROME env or the macOS default); skipped where it isn't.
const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const usable = (h, u) => imgTags(h, u).filter((i) => !i.small && !SKIP.test(i.src) && IMG.test(i.src)).length;
const render = (u) => new Promise((ok) => {
  if (!existsSync(CHROME)) return ok("");
  execFile(CHROME, ["--headless=new", "--disable-gpu", "--dump-dom", "--virtual-time-budget=15000", "--window-size=1400,6000", u],
    { timeout: 45000, maxBuffer: 20e6 }, (err, out) => ok(err ? "" : out));
});
const get = async (u) => {
  const h = await fetchHtml(u);
  return usable(h, u) >= 3 ? h : (await render(u)) || h;
};
const toText = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<nav[\s\S]*?<\/nav>|<footer[\s\S]*?<\/footer>/gi, " ")
  .replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const MENU = /menu|food|eat|dishes|order-?online/i;
const MORE = /locations?|find|where|visit|hours|contact|schedule|gallery|photos?|about|story|truck|catering|events?/i;
const bare = (h) => h.replace(/^www\./, ""); // a site at elkoreano.com links to www.elkoreano.com
const keyOf = (u) => { try { const x = new URL(u); return (x.host + x.pathname).toLowerCase(); } catch { return u; } };
const RANK = { food: 0, truck: 1, menu: 2, people: 3, place: 3, other: 4, logo: 5 };
const only = process.argv.slice(2).find((a) => !a.startsWith("--"));
const now = new Date().toISOString();

for (const t of Object.values(db.trucks)) {
  if (only && t.id !== only) continue;
  if (process.argv.includes("--stale") && t.factsCheckedAt && Date.now() - Date.parse(t.factsCheckedAt) < 30 * 864e5) continue;
  for (const p of t.photos || []) p.url = fullSize(p.url);
  if (!/^https?:\/\//.test(t.website || "") || /instagram|facebook|linktr|yelp/i.test(t.website)) continue;

  const site = new URL(t.website);
  const start = [...new Set([t.website, site.origin + "/"])];
  const pages = new Map();
  for (const u of start) pages.set(u, await get(u));
  const links = [...pages.values()].flatMap((h) => [...h.matchAll(/href=["']([^"'#]+)["']/gi)].map((m) => { try { return new URL(m[1], site.origin).href; } catch { return ""; } }))
    .filter((u) => u && bare(new URL(u).host) === bare(site.host) && !pages.has(u) && !/\.(pdf|jpe?g|png|webp|svg)$/i.test(u));
  const menuLinks = [...new Set(links.filter((u) => MENU.test(new URL(u).pathname)))].slice(0, 8);
  const moreLinks = [...new Set(links.filter((u) => MORE.test(new URL(u).pathname)))].filter((u) => !menuLinks.includes(u)).slice(0, 6);
  for (const u of [...menuLinks, ...moreLinks]) pages.set(u, await get(u));

  // Social links the site itself points to, for "Find them online".
  const SOCIAL = { instagram: /https?:\/\/(www\.)?instagram\.com\/[A-Za-z0-9_.]+\/?/, facebook: /https?:\/\/(www\.)?facebook\.com\/[A-Za-z0-9_.-]+\/?/, yelp: /https?:\/\/(www\.)?yelp\.com\/biz\/[A-Za-z0-9_-]+/ };
  const allHtml = [...pages.values()].join(" ");
  t.socials = { ...(t.socials || {}) };
  for (const [k, re] of Object.entries(SOCIAL)) {
    const hit = (allHtml.match(new RegExp(re.source, "g")) || []).find((u) => !/\/(sharer|share|plugins|tr|p|reel|explore|dialog)\b/.test(u));
    if (hit && !t.socials[k]) t.socials[k] = hit;
  }
  if (process.argv.includes("--socials")) { await db.saveTrucks(); console.log(`${t.name}: ${Object.keys(t.socials).join(", ")}`); continue; }

  // Usual location(s), price, payment and catering, read from all of those pages at once.
  let infoNote = "";
  const siteText = [...pages].map(([u, h]) => `--- ${u} ---\n${toText(h)}`).join("\n\n").slice(0, 60000);
  const info = siteText.length > 200 ? await extractSiteInfo({ name: t.name, text: siteText }).catch((e) => (console.log(`  site read failed: ${e.message}`), null)) : null;
  if (info) {
    Object.assign(t, factsToTruck(info, t), { factsCheckedAt: now });
    const spots = [];
    for (const u of info.usualSpots.filter((u) => u.address)) {
      const g = (await geocode(u.address)) || (u.place && (await geocode(u.place))); // "Inside LeMay museum, Tacoma" has no street
      spots.push({ ...u, ...(g ? { lat: g.lat, lon: g.lon } : {}) });
    }
    if (spots.length) t.usualSpots = spots;
    t.sources = [...(t.sources || []).filter((s) => !/price, payment, catering|usual location/.test(s.field)),
      { src: "Truck website", field: "usual location, price, payment, catering", url: t.website, when: now }];
    infoNote = `, ${spots.length} usual spot(s)`;
  }

  // Photos: every big image on those pages, full size, new ones labeled by Claude.
  const have = new Set((t.photos || []).map((p) => keyOf(p.url)));
  const fresh = [];
  for (const [u, html] of pages) {
    for (const img of imgTags(html, u)) {
      const src = fullSize(img.src);
      if (img.small || SKIP.test(src) || SKIP.test(img.alt) || !IMG.test(src) || have.has(keyOf(src))) continue;
      have.add(keyOf(src));
      fresh.push({ url: src, from: "Truck website", caption: img.alt.slice(0, 120) });
    }
  }
  const batch = fresh.slice(0, 16);
  for (let i = 0; i < batch.length; i += 8) {
    const part = batch.slice(i, i + 8);
    let labels = await labelPhotos(t.name, part.map((p) => p.url)).catch(() => null);
    if (!labels) labels = await Promise.all(part.map((p, j) => labelPhotos(t.name, [p.url]).then((l) => ({ index: j, kind: l[0]?.kind || "other" })).catch(() => ({ index: j, kind: "other" }))));
    for (const l of labels) if (part[l.index]) part[l.index].kind = l.kind;
  }
  t.photos = [...(t.photos || []), ...batch].sort((a, b) => (RANK[a.kind] ?? 4) - (RANK[b.kind] ?? 4)).slice(0, 20);

  // Menu and price: only when we don't have a real menu yet.
  let menuNote = "";
  const menuPages = menuLinks.filter((u) => pages.get(u));
  // Claude must be able to download each image, so keep only URLs that really serve an image.
  const isImage = (u) => fetch(u, UA).then((r) => r.ok && /^image\/(jpeg|png|webp|gif)/.test(r.headers.get("content-type") || "")).catch(() => false);
  const menuCandidates = [...new Set([
    ...(t.photos || []).filter((p) => p.kind === "menu").map((p) => p.url),
    ...menuPages.flatMap((u) => imgTags(pages.get(u), u).filter((i) => !i.small && !SKIP.test(i.src) && IMG.test(i.src)).map((i) => fullSize(i.src))),
  ])].slice(0, 12);
  const menuPics = [];
  for (const u of menuCandidates) if (menuPics.length < 6 && await isImage(u)) menuPics.push(u);
  if ((t.menu || []).length < 5 && (menuPages.length || menuPics.length)) {
    const text = menuPages.map((u) => `--- ${u} ---\n${toText(pages.get(u))}`).join("\n\n").slice(0, 40000);
    const imgs = menuPages.flatMap((u) => imgTags(pages.get(u), u).map((i) => `${fullSize(i.src)} ${i.alt}`));
    const read = await extractMenu({ name: t.name, text, imageUrls: imgs, images: menuPics }).catch((e) => (console.log(`  menu read failed: ${e.message}`), null));
    if (read?.menu?.length >= 3) {
      t.menu = read.menu.map((m) => ({ ...m, image: m.image ? fullSize(m.image) : "" }));
      t.sources = [...(t.sources || []).filter((s) => s.field !== "menu"), { src: "Menu page", field: "menu", url: menuPages[0] || t.website, when: now }];
      menuNote = `, menu ${t.menu.length} items`;
    }
    if (read?.priceRange && !t.priceRange) { t.priceRange = read.priceRange; menuNote += `, price ${t.priceRange}`; }
  }
  if (batch.length) t.sources = [...(t.sources || []).filter((s) => s.field !== "photos"), { src: "Truck website", field: "photos", url: t.website, when: now }];
  await db.saveTrucks();
  console.log(`${t.name}: ${pages.size} pages, +${batch.length} photos (${batch.filter((p) => p.kind === "food").length} food)${infoNote}${menuNote}`);
}
await db.saveTrucks();
