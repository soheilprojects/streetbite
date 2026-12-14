// Google Places API (New). Terms: only place IDs may be stored; ratings and photos are fetched live.
// Spending is capped by the daily quotas set on the key in Google Cloud; past the cap calls fail and we show nothing.
import { norm } from "./venues.js";

const API = "https://places.googleapis.com/v1";
const key = () => process.env.GOOGLE_PLACES_API_KEY;
export const googleEnabled = () => Boolean(key());

async function call(url, fieldMask, init = {}) {
  const r = await fetch(url, { ...init, headers: { "X-Goog-Api-Key": key(), ...(fieldMask && { "X-Goog-FieldMask": fieldMask }), "Content-Type": "application/json", ...init.headers }, signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(`Google ${r.status}`);
  return r.json();
}

/** Names match if one contains the other once "food truck", punctuation etc. are stripped. */
// Or if every word of the shorter name is in the longer one ("Vandalz Taqueria" ~ "Vandalz Seattle Taqueria").
export const sameName = (a, b) => {
  const x = norm(a), y = norm(b);
  if (!x || !y) return false;
  if (x.includes(y) || y.includes(x)) return true;
  const [short, long] = [x.split(" "), y.split(" ")].sort((p, q) => p.length - q.length);
  return short.length >= 2 && short.every((w) => long.includes(w));
};

/** Text Search (Pro: id + name, 5,000 free a month; a different quota from Place Details). */
export async function findPlaceId(name) {
  const short = name.split(/[/(]/)[0].trim();
  for (const q of [`${short} food truck Seattle`, `${short} Seattle`]) {
    const res = await call(`${API}/places:searchText`, "places.id,places.displayName", {
      method: "POST",
      body: JSON.stringify({ textQuery: q, pageSize: 5, includePureServiceAreaBusinesses: true, locationBias: { circle: { center: { latitude: 47.61, longitude: -122.33 }, radius: 50000 } } }),
    });
    const hit = (res.places || []).find((p) => sameName(p.displayName?.text, short));
    if (hit) return hit.id;
  }
  return null;
}

/** Live rating, and up to 2 photos only when the truck has no food photos of its own. */
export async function placeInfo(placeId, withPhotos) {
  const d = await call(`${API}/places/${encodeURIComponent(placeId)}`, `rating,userRatingCount,googleMapsUri${withPhotos ? ",photos" : ""}`);
  const photos = [];
  for (const p of (d.photos || []).slice(0, withPhotos ? 2 : 0)) {
    const m = await call(`${API}/${p.name}/media?maxWidthPx=900&skipHttpRedirect=true`).catch(() => null);
    if (m?.photoUri) photos.push({ url: m.photoUri, by: (p.authorAttributions || []).map((a) => ({ name: a.displayName, uri: a.uri })) });
  }
  return { rating: d.rating ?? null, reviews: d.userRatingCount ?? null, url: d.googleMapsUri || null, photos };
}
