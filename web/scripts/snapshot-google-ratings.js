// DEMO ONLY: one-time snapshot of Google ratings, saved as static values for the portfolio demo.
// Google's terms don't allow storing ratings long-term; replace with live lookups before real use.
import { db, pool } from "../lib/store.js";
import { googleEnabled } from "../lib/google.js";

if (!googleEnabled()) throw new Error("GOOGLE_PLACES_API_KEY is not set");
let ok = 0, failed = 0;
for (const t of Object.values(db.trucks).filter((t) => t.googlePlaceId && !(process.argv.includes("--missing") && /google/i.test(t.ratingSource || "")))) {
  const r = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(t.googlePlaceId)}`, {
    headers: { "X-Goog-Api-Key": process.env.GOOGLE_PLACES_API_KEY, "X-Goog-FieldMask": "rating,userRatingCount,googleMapsUri" },
  });
  if (!r.ok) { failed++; console.log(`! ${t.name}: ${r.status}`); continue; }
  const d = await r.json();
  if (d.rating) { t.rating = d.rating; t.reviews = d.userRatingCount ?? null; t.ratingSource = d.googleMapsUri; ok++; }
  console.log(`${d.rating ? "+" : "-"} ${t.name} ${d.rating ?? ""}`);
}
await db.saveTrucks();
console.log(`Saved ${ok}, failed ${failed}`);
await pool.end();
