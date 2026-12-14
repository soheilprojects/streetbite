// One-time (and for new trucks): store each truck's Google place ID, the only Google field we may keep.
// Uses Text Search (5,000 free a month), not Place Details, so it doesn't eat the daily details quota.
import { db, pool } from "../lib/store.js";
import { findPlaceId, googleEnabled } from "../lib/google.js";

if (!googleEnabled()) throw new Error("GOOGLE_PLACES_API_KEY is not set");
await pool.query("ALTER TABLE trucks ADD COLUMN IF NOT EXISTS google_place_id text");
let found = 0;
for (const t of Object.values(db.trucks)) {
  if (t.googlePlaceId && !process.argv.includes("--all")) continue;
  const id = await findPlaceId(t.name).catch((e) => (console.log(`${t.name}: ${e.message}`), null));
  if (id) { t.googlePlaceId = id; found++; }
  console.log(`${id ? "+" : "-"} ${t.name}`);
}
await db.saveTrucks();
console.log(`Found ${found} of ${Object.keys(db.trucks).length}`);
await pool.end();
