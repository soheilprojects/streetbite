// Turn stop addresses into map coordinates with OpenStreetMap's Nominatim.
// Results are cached on disk, and requests are spaced 1.1 s apart to respect
// Nominatim's usage policy.
import { db } from "./store.js";

let last = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function geocode(query) {
  const q = String(query || "").replace(/,?\s*\.\.\.$/, "").trim();
  if (!q) return null;
  if (q in db.geocache) return db.geocache[q];

  const wait = last + 1100 - Date.now();
  if (wait > 0) await sleep(wait);
  last = Date.now();

  const url = "https://nominatim.openstreetmap.org/search?" + new URLSearchParams({
    // Append only the state: forcing "Seattle" moved out-of-town stops (Black Diamond) into the city.
    q: /\bwa\b|washington/i.test(q) ? q : `${q}, WA`,
    viewbox: "-122.55,47.85,-121.9,47.3", // prefer the Seattle metro for ambiguous names
    format: "jsonv2",
    limit: "1",
    countrycodes: "us",
  });
  let hit = null;
  try {
    const res = await fetch(url, { headers: { "User-Agent": "food-truck-finder-hackathon/0.1" } });
    if (res.ok) {
      const rows = await res.json();
      if (rows[0]) hit = { lat: Number(rows[0].lat), lon: Number(rows[0].lon), name: rows[0].name || "" };
    }
  } catch {
    hit = null;
  }
  db.geocache[q] = hit;
  await db.saveGeocache();
  return hit;
}

// Inside the greater Seattle area: guards the looser name lookups below.
const nearSeattle = (h) => h && h.lat > 46.8 && h.lat < 48.3 && h.lon > -123 && h.lon < -121.4;

// OpenStreetMap place search (Photon) finds businesses by name better than Nominatim.
// The result must share more than half the name's words, so "Seattle Marathon" can't land on a Marathon gas station.
const words = (t) => (String(t).toLowerCase().match(/[a-z0-9]+/g) || []).filter((w) => (w.length > 2 || /\d/.test(w)) && !["the", "and", "from", "with"].includes(w));
const matches = (name, hit) => {
  const want = words(name), got = words(hit?.name).join(" ");
  return nearSeattle(hit) && want.length > 0 && want.filter((w) => got.includes(w)).length / want.length > 0.5;
};
let lastPhoton = 0;
async function findPlace(name) {
  if (db.geocache[name] && !("name" in db.geocache[name])) delete db.geocache[name]; // older entries lack the place name
  const osm = await geocode(name);
  if (matches(name, osm)) return { lat: osm.lat, lon: osm.lon };
  const key = `photon:${name}`;
  if (!(key in db.geocache)) {
    const wait = lastPhoton + 1100 - Date.now(); // Photon's fair use: about one request a second
    if (wait > 0) await sleep(wait);
    lastPhoton = Date.now();
    let hit = null;
    try {
      const url = "https://photon.komoot.io/api/?" + new URLSearchParams({ q: name, lat: "47.61", lon: "-122.33", limit: "1" });
      const f = (await fetch(url, { headers: { "User-Agent": "streetbite/0.1" } }).then((r) => r.json())).features?.[0];
      if (f) hit = { lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], name: f.properties.name || "" };
    } catch {
      return null; // network trouble: don't cache, try again next run
    }
    db.geocache[key] = hit;
    await db.saveGeocache();
  }
  const hit = db.geocache[key];
  return matches(name, hit) ? { lat: hit.lat, lon: hit.lon } : null;
}

let venues = null;
const venueAddress = async (text) => {
  venues ||= (await import("./venues.js")).loadVenues();
  const { norm } = await import("./venues.js");
  const t = norm(text);
  return venues.find((v) => t && (t.includes(norm(v.name)) || norm(v.name).includes(t)))?.address;
};

export async function geocodeStops(truck) {
  for (const s of Object.values(truck.stops || {})) {
    if (s.lat != null) continue;
    const address = (s.address || "").replace(/,?\s*\b(suite|ste|unit|#)\s*[\w-]+/gi, "");
    let hit = await geocode(address);
    // Some calendars put the business name first; retry with just the street part.
    if (!hit && address.includes(",")) hit = await geocode(address.split(",").slice(1).join(","));
    // A venue we know ("DRUMLIN x RIDGECREST PUBLIC HOUSE" -> Ridgecrest's address), then a place by name.
    // Longest parts first: "Pier 66 Bell Harbor" is more specific than "Seattle Marathon".
    const place = (s.place || "").trim();
    const parts = [...new Set([place, ...place.split(/\s+(?:x|@|at|-|–|\|)\s+|[/|]/i), place.split(/\s+/).slice(0, 2).join(" ")])]
      .map((p) => p.trim()).filter((p) => p.length > 3).sort((x, y) => y.length - x.length);
    for (const p of parts) {
      if (hit) break;
      const va = await venueAddress(p);
      if (va) hit = await geocode(va);
    }
    for (const p of parts) {
      if (hit) break;
      hit = await findPlace(p);
    }
    if (hit) { s.lat = hit.lat; s.lon = hit.lon; }
  }
}
