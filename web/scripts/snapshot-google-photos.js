// DEMO ONLY: one-time snapshot of a few Google photos for trucks with no food photo of their own.
// Google's terms don't allow storing photos long-term; replace with live lookups before real use.
import { db, pool } from "../lib/store.js";
import { googleEnabled } from "../lib/google.js";
import { labelPhotos } from "../lib/claude.js";

if (!googleEnabled()) throw new Error("GOOGLE_PLACES_API_KEY is not set");
const H = { "X-Goog-Api-Key": process.env.GOOGLE_PLACES_API_KEY };
const get = (u, mask) => fetch(u, { headers: { ...H, ...(mask && { "X-Goog-FieldMask": mask }) } }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`Google ${r.status}`))));
for (const t of Object.values(db.trucks)) {
  if (!t.googlePlaceId || (t.photos || []).some((p) => p.kind === "food")) continue;
  try {
    const d = await get(`https://places.googleapis.com/v1/places/${encodeURIComponent(t.googlePlaceId)}`, "photos");
    const cands = [];
    for (const p of (d.photos || []).slice(0, 4)) {
      const m = await get(`https://places.googleapis.com/v1/${p.name}/media?maxWidthPx=1200&skipHttpRedirect=true`).catch(() => null);
      if (m?.photoUri) cands.push({ url: m.photoUri, by: p.authorAttributions?.[0]?.displayName || "" });
    }
    const labels = cands.length ? await labelPhotos(t.name, cands.map((c) => c.url)) : [];
    const keep = cands.map((c, i) => ({ ...c, kind: labels.find((l) => l.index === i)?.kind })).filter((c) => c.kind === "food" || c.kind === "truck").slice(0, 3);
    t.photos = [...keep.map((c) => ({ url: c.url, kind: c.kind, caption: `Photo${c.by ? ` by ${c.by}` : ""} on Google`, source: "Google (demo snapshot)" })), ...(t.photos || [])];
    console.log(`${t.name}: ${keep.length} of ${cands.length} kept`);
  } catch (e) { console.log(`${t.name}: ${e.message}`); }
}
await db.saveTrucks();
await pool.end();
