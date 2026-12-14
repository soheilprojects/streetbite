// Data store: trucks and the geocode cache live in Neon Postgres (DATABASE_URL).
// They are loaded into memory at startup and written back on save, so callers
// keep using db.trucks / db.saveTrucks() as before.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import pg from "pg";

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(here, "..", "..", ".env"), quiet: true });
dotenv.config({ path: path.join(here, "..", ".env"), quiet: true });
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set (see .env.example)");

const DATA_DIR = path.join(here, "..", "data");

export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, allowExitOnIdle: true });

// Follows stay a local file (read-only on Vercel): saves now live in the browser, this is legacy.
function loadJson(name, fallback) {
  try { return JSON.parse(fs.readFileSync(path.join(DATA_DIR, name), "utf8")); } catch { return fallback; }
}
function saveJson(name, value) {
  const file = path.join(DATA_DIR, name);
  fs.writeFileSync(file + ".tmp", JSON.stringify(value, null, 2));
  fs.renameSync(file + ".tmp", file);
}

const TRUCK_COLS = {
  id: "id", name: "name", website: "website", description: "description", cuisines: "cuisines",
  phone: "phone", email: "email", order_url: "orderUrl", socials: "socials", calendar_ids: "calendarIds",
  schedule_image: "scheduleImage", price_range: "priceRange", payments: "payments", catering: "catering",
  vegan: "vegan", gluten_free: "glutenFree", facts_checked_at: "factsCheckedAt", rating: "rating",
  review_count: "reviews", rating_source: "ratingSource", google_place_id: "googlePlaceId", usual_spots: "usualSpots", submitted_by: "submittedBy",
  created_at: "createdAt", updated_at: "updatedAt",
};
const iso = (d) => (d ? new Date(d).toISOString() : d);
const TIME_KEYS = new Set(["createdAt", "updatedAt", "factsCheckedAt"]);

export async function loadTrucks() {
  const [t, s, m, p, src] = await Promise.all(
    ["trucks", "stops ORDER BY id", "menu_items ORDER BY position", "photos ORDER BY position", "sources ORDER BY position"]
      .map((q) => pool.query(`SELECT * FROM ${q}`).then((r) => r.rows)),
  );
  const trucks = {};
  for (const row of t) {
    const truck = { id: row.id, stops: {}, menu: [], photos: [], sources: [] };
    for (const [col, key] of Object.entries(TRUCK_COLS)) {
      if (row[col] === null) continue;
      truck[key] = TIME_KEYS.has(key) ? iso(row[col]) : col === "rating" ? Number(row[col]) : row[col];
    }
    trucks[row.id] = truck;
  }
  for (const r of s) {
    trucks[r.truck_id].stops[r.stop_key] = drop({
      start: iso(r.starts_at), end: iso(r.ends_at), place: r.place, address: r.address,
      source: r.source, sourceUrl: r.source_url, lat: r.lat, lon: r.lon,
    });
  }
  for (const r of m) {
    trucks[r.truck_id].menu.push(drop({
      item: r.item, price: r.price, section: r.section, vegan: r.vegan, glutenFree: r.gluten_free,
      popular: r.popular, image: r.image, popularFrom: r.popular_from,
    }));
  }
  for (const r of p) trucks[r.truck_id].photos.push(drop({ url: r.url, from: r.from_label, caption: r.caption, kind: r.kind }));
  for (const r of src) trucks[r.truck_id].sources.push(drop({ src: r.label, field: r.field, url: r.url, when: iso(r.checked_at) }));
  return trucks;
}
const drop = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined));
const ts = (v) => (v ? v : null); // "" is not a valid timestamp

/** Write every truck back in one transaction. Stops are upserted, never deleted. */
async function writeTrucks(trucks) {
  const list = Object.values(trucks);
  const rows = list.map((t) => Object.fromEntries(Object.entries(TRUCK_COLS).map(([col, key]) =>
    [col, TIME_KEYS.has(key) ? ts(t[key]) : t[key] ?? null])));
  for (const r of rows) {
    r.name ??= r.id;
    for (const c of ["cuisines", "payments", "calendar_ids"]) r[c] ??= [];
    r.socials ??= {};
  }
  const stops = list.flatMap((t) => Object.entries(t.stops || {}).filter(([, s]) => s.start).map(([k, s]) => ({
    truck_id: t.id, stop_key: k, starts_at: s.start, ends_at: ts(s.end), place: s.place, address: s.address,
    lat: s.lat, lon: s.lon, source: s.source, source_url: s.sourceUrl,
  })));
  const menu = list.flatMap((t) => (t.menu || []).map((m, i) => ({
    truck_id: t.id, position: i, section: m.section, item: m.item || "", price: m.price, vegan: m.vegan,
    gluten_free: m.glutenFree, image: m.image, popular: Boolean(m.popular), popular_from: m.popularFrom,
  })));
  const photos = list.flatMap((t) => (t.photos || []).filter((p) => p.url).map((p, i) => ({
    truck_id: t.id, position: i, url: p.url, from_label: p.from, caption: p.caption, kind: p.kind,
  })));
  const sources = list.flatMap((t) => (t.sources || []).map((s, i) => ({
    truck_id: t.id, position: i, label: s.src, field: s.field, url: s.url, checked_at: ts(s.when),
  })));

  const cols = Object.keys(TRUCK_COLS);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO trucks (${cols}) SELECT ${cols} FROM jsonb_populate_recordset(null::trucks, $1)
       ON CONFLICT (id) DO UPDATE SET ${cols.filter((c) => c !== "id").map((c) => `${c} = EXCLUDED.${c}`)}`,
      [JSON.stringify(rows)]);
    await client.query("DELETE FROM trucks WHERE id <> ALL($1::text[])", [list.map((t) => t.id)]);
    const stopCols = Object.keys(stops[0] || { truck_id: 0 });
    if (stops.length) await client.query(
      `INSERT INTO stops (${stopCols}) SELECT ${stopCols} FROM jsonb_populate_recordset(null::stops, $1)
       ON CONFLICT (truck_id, stop_key) DO UPDATE SET ${stopCols.slice(2).map((c) => `${c} = EXCLUDED.${c}`)}`,
      [JSON.stringify(stops)]);
    for (const [table, data] of [["menu_items", menu], ["photos", photos], ["sources", sources]]) {
      await client.query(`DELETE FROM ${table}`);
      if (!data.length) continue;
      const c = Object.keys(data[0]);
      await client.query(`INSERT INTO ${table} (${c}) SELECT ${c} FROM jsonb_populate_recordset(null::${table}, $1)`,
        [JSON.stringify(data)]);
    }
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

async function writeGeocache(cache) {
  const rows = Object.entries(cache).map(([query, value]) => ({ query, value }));
  if (!rows.length) return;
  await pool.query(
    `INSERT INTO geocache SELECT * FROM jsonb_populate_recordset(null::geocache, $1)
     ON CONFLICT (query) DO UPDATE SET value = EXCLUDED.value`, [JSON.stringify(rows)]);
}

// Saves run one at a time so two quick saves can't interleave.
let queue = Promise.resolve();
const enqueue = (fn) => (queue = queue.then(fn, fn));

export const db = {
  trucks: await loadTrucks(),
  follows: loadJson("follows.json", {}), // { [clientId]: { trucks: {id:true}, home:{lat,lon}, work:{lat,lon} } }
  geocache: Object.fromEntries((await pool.query("SELECT query, value FROM geocache")).rows.map((r) => [r.query, r.value])),
  saveTrucks() { return enqueue(() => writeTrucks(this.trucks)); },
  saveFollows() { saveJson("follows.json", this.follows); },
  saveGeocache() { return enqueue(() => writeGeocache(this.geocache)); },
};

export function slugify(s) {
  return String(s || "truck").normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "truck";
}

/**
 * Merge stops into a truck without ever deleting old ones, so the route
 * history keeps growing even when a source only shows upcoming stops.
 */
// Calendar entries customers can't walk up to.
export const NOT_PUBLIC = /\bprivate (event|party|catering)\b|^closed\b|no truck|^(busy|off|tbd)$/i;

export function mergeStops(truck, stops) {
  truck.stops = truck.stops || {};
  let added = 0;
  for (const s of stops) {
    if (NOT_PUBLIC.test(s.place || "")) continue;
    const key = `${s.start}|${(s.address || s.place || "").toLowerCase().replace(/\s+/g, " ").trim()}`;
    if (!truck.stops[key]) added++;
    truck.stops[key] = { ...(truck.stops[key] || {}), ...s };
  }
  return added;
}
