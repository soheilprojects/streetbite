// Breweries, taprooms and food truck pods publish which truck is there each day.
// We read two free, structured feeds: Squarespace event pages (?format=json)
// and public Google Calendars. An event whose title is one of our trucks becomes
// a stop for that truck at the venue. Venues live in data/venues.json.
import fs from "node:fs";
import { fetchCalendarStops } from "./calendar.js";

const VENUES_FILE = new URL("../data/venues.json", import.meta.url);
export const loadVenues = () => JSON.parse(fs.readFileSync(VENUES_FILE, "utf8"));
export const saveVenues = (v) => fs.writeFileSync(VENUES_FILE, JSON.stringify(v, null, 2) + "\n");

const UA = { headers: { "User-Agent": "Mozilla/5.0 StreetBite (food truck finder)" } };

export const norm = (s) => String(s || "").toLowerCase().replace(/\bbarbecue\b/g, "bbq").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/['\u2019]/g, "").replace(/\b(food truck|truck|the)\b/g, " ").replace(/[^a-z0-9]+/g, " ").trim();

/** The truck an event title names, or null. The title must be the truck's name, or start with it. */
export function matchTruck(title, trucks) {
  const t = norm(title);
  if (t.length < 3) return null;
  let best = null;
  for (const truck of trucks) {
    for (const name of truck.name.split("/").map(norm)) {
      if (name.length < 4) continue;
      if ((t === name || t.startsWith(name + " ")) && (!best || name.length > best.len)) best = { truck, len: name.length };
    }
  }
  return best?.truck || null;
}

export const decode = (s) => String(s || "").replace(/&amp;/g, "&").replace(/&mdash;/g, "—").replace(/&ndash;/g, "–")
  .replace(/&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, " ");

/** Squarespace event collection -> [{title, start, end, address}] */
export async function squarespaceEvents(url) {
  const res = await fetch(url.split("?")[0] + "?format=json", UA);
  if (!res.ok) return [];
  const data = await res.json().catch(() => null);
  // Calendar-view collections use items; stacked event lists use upcoming + past.
  return [...(data?.items || []), ...(data?.upcoming || []), ...(data?.past || [])].filter((x) => x.startDate).map((x) => {
    const l = x.location || {};
    return {
      title: decode(x.title),
      start: new Date(x.startDate).toISOString(),
      end: x.endDate ? new Date(x.endDate).toISOString() : null,
      address: [l.addressLine1, l.addressLine2].filter(Boolean).join(", "),
    };
  });
}

export async function calendarEvents(calendarId) {
  return (await fetchCalendarStops(calendarId)).map((s) => ({ title: s.place, start: s.start, end: s.end, address: s.address }));
}

// Plain HTML lineups need Claude to read; where there's no key (the GitHub refresh job) they're skipped.
export async function htmlLineupEvents(v) {
  const { claudeEnabled, extractLineup } = await import("./claude.js");
  if (!claudeEnabled()) return [];
  const html = await fetch(v.url, { headers: { "User-Agent": "Mozilla/5.0 StreetBite (food truck finder)" } }).then((r) => (r.ok ? r.text() : "")).catch(() => "");
  const text = decode(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").slice(0, 40000);
  if (!text) return [];
  const read = await extractLineup({ url: v.url, text }).catch(() => null);
  if (!read?.isLineup) return [];
  const at = (d, t) => new Date(`${d}T${t || "11:00"}:00-08:00`).toISOString();
  return read.entries.filter((e) => e.date).map((e) => ({ title: e.truck, start: at(e.date, e.startTime), end: e.endTime ? at(e.date, e.endTime) : null, address: v.address || read.venueAddress }));
}
export const venueEvents = (v) => (v.kind === "html" ? htmlLineupEvents(v) : v.calendarId ? calendarEvents(v.calendarId) : squarespaceEvents(v.url));

/** Add every venue's truck events as stops. Returns { added, byTruck: Set of changed truck ids }. */
export async function addVenueStops(venues, trucksById, log = () => {}) {
  const { mergeStops } = await import("./store.js"); // lazy: keeps matchTruck testable without a database
  const trucks = Object.values(trucksById);
  const changed = new Set();
  let added = 0;
  for (const v of venues) {
    let events = [];
    try { events = await venueEvents(v); } catch (e) { log(`${v.name}: failed (${e.message})`); continue; }
    let n = 0;
    for (const ev of events) {
      const truck = matchTruck(ev.title, trucks);
      if (!truck) continue;
      const got = mergeStops(truck, [{
        start: ev.start, end: ev.end, place: v.name, address: ev.address || v.address || v.name,
        source: v.name, sourceUrl: v.url,
      }]);
      if (got) changed.add(truck.id);
      n += got;
    }
    added += n;
    log(`${v.name}: ${n} new`);
  }
  return { added, changed };
}
