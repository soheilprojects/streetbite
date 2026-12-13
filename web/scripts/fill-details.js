// Fill missing ratings and payment types from free sources.
// - Payments: a truck that takes orders through Square, Toast, Clover or SpotOn runs that system at
//   the window too, so it takes cards. No API calls.
// - Ratings: one Tavily search per truck without a rating (about 1 credit each); Claude reads the
//   snippets and only a rating stated for this truck by a listing site counts.
//   node scripts/fill-details.js
import { db } from "../lib/store.js";
import { pickRating } from "../lib/claude.js";
import { tavily } from "@tavily/core";

const tv = tavily({ apiKey: process.env.TAVILY_API_KEY });
const POS = { "square.site": "Square", "squareup.com": "Square", "toasttab.com": "Toast", "clover.com": "Clover", "spoton.com": "SpotOn" };
const LISTING = /yelp\.com|google\.|tripadvisor\.|seattlefoodtruck\.com|restaurantji\.com|bestfoodtrucks\.com/i;
const now = new Date().toISOString();
let pay = 0, rated = 0;

for (const t of Object.values(db.trucks)) {
  let host = "";
  try { host = new URL(t.orderUrl).hostname; } catch { /* no order link */ }
  const pos = Object.entries(POS).find(([d]) => host === d || host.endsWith("." + d))?.[1];
  if (pos && !(t.payments || []).length) {
    t.payments = ["Card"];
    t.sources = [...(t.sources || []), { src: `Ordering page (${pos})`, field: "payment", url: t.orderUrl, when: now }];
    pay++;
  }

  if (t.rating) continue;
  const res = await tv.search(`"${t.name.split("/")[0].trim()}" food truck Seattle reviews rating`, { maxResults: 8, searchDepth: "basic" })
    .catch(() => ({ results: [] }));
  // A listing page for one business only: not a Yelp search or Q&A page.
  const results = (res.results || []).filter((r) => LISTING.test(r.url) && !/yelp\.com\/(search|questions)/i.test(r.url)).map((r) => ({ url: r.url, title: r.title, content: (r.content || "").slice(0, 600) }));
  if (!results.length) { console.log(`${t.name}: no listing results`); continue; }
  const pick = await pickRating({ name: t.name, results }).catch(() => null);
  // Trust only what the snippets back up: a real rating, enough reviews, and a URL we were shown.
  if (pick?.found && pick.rating >= 1 && pick.rating <= 5 && pick.reviews >= 5 && results.some((r) => r.url === pick.url)) {
    Object.assign(t, { rating: Math.round(pick.rating * 10) / 10, reviews: pick.reviews, ratingSource: pick.url });
    t.sources = [...(t.sources || []), { src: "Review listing (Tavily search)", field: "rating", url: pick.url, when: now }];
    rated++;
    console.log(`${t.name}: ${t.rating} (${t.reviews}) ${pick.url}`);
  } else console.log(`${t.name}: no rating found`);
}
await db.saveTrucks();
console.log(`Done: ${pay} payment types, ${rated} ratings`);
