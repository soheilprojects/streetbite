// Find Seattle-area trucks we don't have yet and add them.
// Free source first: trucks named on the venue calendars we already read (breweries, pubs).
// Then a few Tavily searches (1 credit each). Each new truck's site is read with ingestTruck
// (about 3 credits). Prints what it added so a person can check the list.
//   node scripts/find-more-trucks.js
import { db } from "../lib/store.js";
import { loadVenues, venueEvents, matchTruck, norm } from "../lib/venues.js";
import { discoverTruckSites, isAggregator } from "../lib/tavily.js";
import { ingestTruck } from "../lib/ingest.js";
import { tavily } from "@tavily/core";

const tv = tavily({ apiKey: process.env.TAVILY_API_KEY });
const NOT_TRUCK = /night|club|hours|closed|trivia|santa|market|party|brunch|class|stories|tbd|merry|happy|jazz|gnome|songs|barre|book|popup|pop-up|theatre|tacos & beer|\?/i;
const SOCIAL = /instagram|facebook|tiktok|yelp|linktr|google\.|toasttab|square\.site|doordash|ubereats|grubhub/i;
const haveHost = new Set(Object.values(db.trucks).map((t) => { try { return new URL(t.website).host.replace(/^www\./, ""); } catch { return ""; } }));
const host = (u) => new URL(u).host.replace(/^www\./, "");

// 1. Names on venue calendars that match none of our trucks.
const names = new Map();
for (const v of loadVenues()) {
  for (const e of await venueEvents(v).catch(() => [])) {
    const title = e.title.replace(/^NEW!+\s*/i, "").trim();
    if (NOT_TRUCK.test(title) || matchTruck(title, Object.values(db.trucks))) continue;
    names.set(norm(title).replace(/^the /, ""), title);
  }
}
console.log(`Venue calendars name ${names.size} trucks we don't have: ${[...names.values()].join(", ")}`);

// 2. Each name's own website, from one search.
const jobs = [];
for (const name of names.values()) {
  const r = await tv.search(`"${name}" food truck Seattle`, { maxResults: 6, searchDepth: "basic" }).catch(() => ({ results: [] }));
  const words = norm(name).split(" ").filter((w) => w.length > 3);
  const site = (r.results || []).find((x) => !isAggregator(x.url) && !SOCIAL.test(x.url) && words.some((w) => norm(x.title + " " + host(x.url)).includes(w)));
  if (site && !haveHost.has(host(site.url))) { jobs.push({ url: site.url, known: { name } }); haveHost.add(host(site.url)); }
  else console.log(`  ${name}: no website of its own found`);
}

// 3. A few broader searches for truck sites.
const sites = await discoverTruckSites({ queries: [
  "Seattle food truck new 2026 menu schedule",
  "Eastside Bellevue Redmond Kirkland food truck schedule menu",
  "Tacoma Everett Lynnwood food truck weekly schedule menu",
  "Seattle brewery food truck lineup this week",
], maxResults: 10 }).catch(() => []);
for (const s of sites) if (!SOCIAL.test(s.url) && !haveHost.has(host(s.url))) { jobs.push({ url: s.url }); haveHost.add(host(s.url)); }

console.log(`\nReading ${jobs.length} sites`);
const before = new Set(Object.keys(db.trucks));
for (const { url, known } of jobs) {
  try {
    const t = await ingestTruck(url, { known });
    console.log(`  + ${t.name} (${url}): ${Object.keys(t.stops || {}).length} stops, ${(t.menu || []).length} menu items`);
  } catch (e) { console.log(`  !! ${url}: ${e.message}`); }
}
console.log(`\nAdded ${Object.keys(db.trucks).filter((id) => !before.has(id)).length} trucks.`);
