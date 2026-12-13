// Look for schedules on each truck's own site beyond the home page: schedule, calendar and
// locations pages. Reads Google Calendars and "add to calendar" links for free, then asks
// Claude to read dated text and schedule images. No Tavily credits.
//   node scripts/find-truck-schedules.js
import { db, mergeStops } from "../lib/store.js";
import { findCalendarIds, fetchCalendarStops, parseCalendarTemplateLinks } from "../lib/calendar.js";
import { extractStops, readScheduleImage } from "../lib/claude.js";
import { stopFromParsed } from "../lib/ingest.js";
import { geocodeStops } from "../lib/geocode.js";

const UA = { headers: { "User-Agent": "Mozilla/5.0 StreetBite (food truck finder)" } };
const SCHEDULE = /schedule|calendar|locations?\b|find-?us|where|upcoming|events?\b/i;
const now = Date.now();
const get = (u) => fetch(u, UA).then((r) => (r.ok ? r.text() : "")).catch(() => "");
const toText = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ")
  .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const DATED = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}\b|\b\d{1,2}\/\d{1,2}\b/i;

let total = 0;
for (const t of Object.values(db.trucks)) {
  if (Object.values(t.stops || {}).some((s) => new Date(s.start) > now)) continue;
  if (!/^https?:\/\//.test(t.website || "") || /instagram|facebook|linktr|yelp/i.test(t.website)) continue;
  const home = await get(t.website);
  if (!home) { console.log(`${t.name}: site unreachable`); continue; }
  const host = new URL(t.website).host;
  const links = [...home.matchAll(/<a[^>]+href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)]
    .map(([, href, label]) => { try { return { u: new URL(href, t.website).href, label: toText(label) }; } catch { return null; } })
    .filter((l) => l && new URL(l.u).host === host && (SCHEDULE.test(l.u) || SCHEDULE.test(l.label)));
  const pages = [...new Set(links.map((l) => l.u))].filter((u) => u !== t.website).slice(0, 3);
  let added = 0;
  for (const url of pages) {
    const html = await get(url);
    if (!html) continue;
    for (const cal of findCalendarIds(html)) {
      if ((t.calendarIds ||= []).includes(cal)) continue;
      const stops = await fetchCalendarStops(cal).catch(() => []);
      if (stops.length) { t.calendarIds.push(cal); added += mergeStops(t, stops); }
    }
    added += mergeStops(t, parseCalendarTemplateLinks(html, url));
    const text = toText(html);
    if (!added && DATED.test(text)) {
      const stops = await extractStops({ name: t.name, url, text: text.slice(0, 30000) }).catch(() => []);
      added += mergeStops(t, stops.map((s) => stopFromParsed(s, "Website schedule page", url)).filter(Boolean));
    }
    const img = [...html.matchAll(/<img[^>]+src=["']([^"']+)["'][^>]*>/gi)].map((m) => m[0])
      .find((tag) => /schedule|calendar/i.test(tag));
    const src = img && new URL(img.match(/src=["']([^"']+)/i)[1], url).href;
    if (!added && src && src !== t.scheduleImage) {
      const read = await readScheduleImage(src, t.name).catch(() => ({ stops: [] }));
      added += mergeStops(t, read.stops.map((s) => stopFromParsed(s, "Schedule image", src)).filter(Boolean));
    }
  }
  if (added) {
    await geocodeStops(t);
    t.sources = [...(t.sources || []), { src: "Website schedule page", field: `${added} stops`, url: pages[0], when: new Date().toISOString() }];
  }
  total += added;
  console.log(`${t.name}: ${pages.length} schedule pages, ${added} new stops`);
}
await db.saveTrucks();
await db.saveGeocache();
console.log(`Done: ${total} new stops`);
