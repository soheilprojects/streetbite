// Find breweries, taprooms and pods whose public event feeds list our trucks, save them to
// data/venues.json, and add their stops. Uses Tavily search once per truck that has no
// upcoming stops (plus a few venue searches): about 50 credits a run. Feeds themselves are free.
//   node scripts/find-venues.js                all searches
//   node scripts/find-venues.js --venues-only  only the 6 venue searches (about 6 credits)
import { db } from "../lib/store.js";
import { isAggregator } from "../lib/tavily.js";
import { findCalendarIds } from "../lib/calendar.js";
import { geocodeStops } from "../lib/geocode.js";
import { decode, loadVenues, saveVenues, venueEvents, matchTruck, addVenueStops } from "../lib/venues.js";
import { tavily } from "@tavily/core";

const tv = tavily({ apiKey: process.env.TAVILY_API_KEY });
const trucks = Object.values(db.trucks);
const now = Date.now();
const hasUpcoming = (t) => Object.values(t.stops || {}).some((s) => new Date(s.start) > now);

const QUERIES = [
  "Seattle brewery food truck schedule this week",
  "Seattle taproom food truck calendar",
  "Ballard brewery food trucks schedule",
  "Fremont Georgetown brewery food truck lineup",
  "Bellevue Redmond Kirkland brewery food truck schedule",
  "Seattle food truck pod schedule",
  "Seattle farmers market food truck schedule",
  "South Lake Union Amazon campus food truck schedule",
  "Bellevue Redmond office park food truck schedule",
  "Capitol Hill Central District taproom food truck calendar",
  "West Seattle White Center brewery food trucks",
  "Lynnwood Everett Bothell brewery food truck schedule",
  "Tacoma Kent Renton brewery food truck calendar",
  ...trucks.filter((t) => !process.argv.includes("--venues-only") && !hasUpcoming(t)).map((t) => `"${t.name.split("/")[0].trim()}" food truck Seattle schedule brewery`),
];
// Venue pages already known to publish truck lineups.
const SEEDS = [
  "https://www.ravennabrewing.com/food-truck-calendar", "https://www.fremontbrewing.com/food",
  "https://www.bbycballard.com/events-one", "https://www.ounceswestseattle.com/events",
  "http://www.fremontstreeteats.com", "https://vinoandtap.com/events", "https://ballardfoodtrucks.com",
];

const ownSites = new Set(trucks.map((t) => { try { return new URL(t.website).hostname.replace(/^www\./, ""); } catch { return ""; } }));
const urls = new Set(SEEDS);
for (const q of QUERIES) {
  const res = await tv.search(q, { maxResults: 8, searchDepth: "basic" }).catch((e) => (console.log(`search failed: ${e.message}`), { results: [] }));
  for (const r of res.results || []) {
    const host = new URL(r.url).hostname.replace(/^www\./, "");
    if (!isAggregator(r.url) && !ownSites.has(host)) urls.add(r.url.split("#")[0]);
  }
}
console.log(`${QUERIES.length} searches, ${urls.size} pages to check`);

const venues = loadVenues();
const known = new Set(venues.map((v) => v.calendarId || v.url));
const mostCommon = (xs) => Object.entries(xs.reduce((m, x) => (x && (m[x] = (m[x] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1])[0]?.[0] || "";

for (const url of urls) {
  if (/wafoodtrucks\.org/i.test(url)) continue; // their terms allow personal, non-commercial use only
  const html = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 StreetBite (food truck finder)" } })
    .then((r) => (r.ok ? r.text() : "")).catch(() => "");
  if (!html) continue;
  const title = decode(html.match(/<title[^>]*>([^<]*)/i)?.[1] || new URL(url).hostname).split(/[|\-–—]/).pop().trim()
    || new URL(url).hostname;
  const feeds = [
    ...(/squarespace/i.test(html) ? [{ url: url.split("?")[0] }] : []),
    ...findCalendarIds(html).map((calendarId) => ({ url, calendarId })),
  ];
  // No feed: a lineup written in the page itself, read by Claude (Sonnet).
  if (!feeds.length && !known.has(url) && /food ?truck/i.test(html)) feeds.push({ url, kind: "html" });
  for (const f of feeds) {
    if (known.has(f.calendarId || f.url)) continue;
    const events = await venueEvents({ ...f, address: "" }).catch(() => []);
    const matched = events.filter((e) => new Date(e.start) > now && matchTruck(e.title, trucks));
    if (!matched.length) continue;
    const v = { name: title, url: f.url, ...(f.calendarId && { calendarId: f.calendarId }), ...(f.kind && { kind: f.kind }), address: mostCommon(events.map((e) => e.address)) };
    venues.push(v);
    known.add(f.calendarId || f.url);
    console.log(`+ ${v.name}: ${matched.length} upcoming truck dates (${[...new Set(matched.map((e) => matchTruck(e.title, trucks).name))].join(", ")})`);
  }
}
saveVenues(venues);

const { added, changed } = await addVenueStops(venues, db.trucks, console.log);
for (const id of changed) await geocodeStops(db.trucks[id]);
await db.saveTrucks();
await db.saveGeocache();
console.log(`Done: ${venues.length} venues, ${added} new stops for ${changed.size} trucks`);
