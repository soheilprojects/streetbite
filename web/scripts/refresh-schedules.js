// Re-read every truck's public calendar feed and the venue feeds in data/venues.json,
// and save new stops to Neon.
// Free: no Tavily or Claude calls (geocoding uses OpenStreetMap). Run by .github/workflows/refresh.yml.
import { db } from "../lib/store.js";
import { refreshSchedules } from "../lib/ingest.js";
import { loadVenues, addVenueStops } from "../lib/venues.js";
import { geocodeStops } from "../lib/geocode.js";

let total = 0, failed = 0;
for (const truck of Object.values(db.trucks)) {
  if (!truck.calendarIds?.length) continue;
  try {
    const added = await refreshSchedules(truck);
    total += added;
    console.log(`${truck.name}: ${added} new`);
  } catch (e) {
    failed++;
    console.log(`${truck.name}: failed (${e.message})`);
  }
}
const venues = await addVenueStops(loadVenues(), db.trucks, console.log);
for (const id of venues.changed) await geocodeStops(db.trucks[id]);
await db.saveTrucks();
console.log(`Done: ${total + venues.added} new stops, ${failed} failed`);
