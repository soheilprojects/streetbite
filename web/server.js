// Food Truck Finder web server. API keys stay here; the browser only talks to /api.
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { googleEnabled, placeInfo } from "./lib/google.js";
import express from "express";

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(here, "..", ".env"), quiet: true });
dotenv.config({ path: path.join(here, ".env"), quiet: true });

const { db } = await import("./lib/store.js");
const { ingestTruck, refreshSchedules } = await import("./lib/ingest.js");
const { discoverTruckSites } = await import("./lib/tavily.js");
const { geocode } = await import("./lib/geocode.js");
const { claudeEnabled } = await import("./lib/claude.js");

const app = express();
app.use(express.json({ limit: "100kb" }));
// The hosted site is read-only: ingest, discover and refresh spend API credits and write data.
// Only address lookup (used for Home/Work distances) stays open.
app.use("/api", (req, res, next) =>
  process.env.VERCEL && req.method !== "GET" && req.path !== "/geocode" ? res.status(403).json({ error: "Read-only" }) : next());
app.use(express.static(path.join(here, "public"), { setHeaders: (res) => res.setHeader("Cache-Control", "no-cache") }));

app.get("/api/status", (req, res) => {
  res.json({ tavily: Boolean(process.env.TAVILY_API_KEY), claude: claudeEnabled(), trucks: Object.keys(db.trucks).length });
});

// Fetched live on each truck page (Google's terms); daily quotas on the key cap the cost.
app.get("/api/google/:id", async (req, res) => {
  const t = db.trucks[req.params.id];
  // Off unless GOOGLE_LIVE=1: the demo uses a static ratings snapshot and must not spend anything.
  if (process.env.GOOGLE_LIVE !== "1" || !t?.googlePlaceId || !googleEnabled()) return res.json({});
  const hasFood = (t.photos || []).some((p) => p.kind === "food");
  res.json(await placeInfo(t.googlePlaceId, !hasFood).catch(() => ({})));
});

app.get("/api/trucks", (req, res) => {
  const followers = followerCounts();
  res.json(Object.values(db.trucks).map((t) => ({
    ...t,
    stops: Object.values(t.stops || {}).sort((a, b) => a.start.localeCompare(b.start)),
    followers: followers[t.id] || 0,
  })));
});

// Intake form and seeding: streams progress lines, then the truck, as NDJSON.
app.post("/api/trucks/ingest", async (req, res) => {
  const url = String(req.body?.url || "").trim();
  let parsed;
  try {
    parsed = new URL(/^https?:\/\//.test(url) ? url : `https://${url}`);
    if (!/^https?:$/.test(parsed.protocol)) throw new Error();
  } catch {
    return res.status(400).json({ error: "That doesn't look like a website address." });
  }
  res.setHeader("Content-Type", "application/x-ndjson");
  const send = (obj) => res.write(JSON.stringify(obj) + "\n");
  try {
    const truck = await ingestTruck(parsed.href, { log: (msg) => send({ log: msg }), submittedBy: req.body?.owner ? "owner" : "search" });
    send({ truck: { ...truck, stops: Object.values(truck.stops).sort((a, b) => a.start.localeCompare(b.start)) } });
  } catch (e) {
    send({ error: e.message });
  }
  res.end();
});

app.post("/api/trucks/:id/refresh", async (req, res) => {
  const truck = db.trucks[req.params.id];
  if (!truck) return res.status(404).json({ error: "Unknown truck" });
  try {
    const added = await refreshSchedules(truck);
    res.json({ added });
  } catch (e) {
    res.status(502).json({ error: e.message });
  }
});

// Seed step: find candidate truck websites with Tavily search.
app.post("/api/discover", async (req, res) => {
  try {
    const known = new Set(Object.values(db.trucks).filter((t) => t.website).map((t) => new URL(t.website).origin));
    const sites = await discoverTruckSites();
    res.json(sites.filter((s) => !known.has(new URL(s.url).origin)));
  } catch (e) {
    res.status(502).json({ error: e.message });
  }
});

app.post("/api/geocode", async (req, res) => {
  const hit = await geocode(String(req.body?.q || "").slice(0, 200));
  res.json(hit || {});
});

// Follows. Home and Work are rounded to about 1 km before they are stored,
// so we never store exact addresses.
const round = (p) => (p && Number.isFinite(p.lat) ? { lat: Math.round(p.lat * 100) / 100, lon: Math.round(p.lon * 100) / 100 } : null);

app.post("/api/follow", (req, res) => {
  const { clientId, truckId, on, home, work } = req.body || {};
  if (!clientId || !db.trucks[truckId]) return res.status(400).json({ error: "Missing clientId or unknown truck" });
  const f = (db.follows[clientId] ||= { trucks: {} });
  f.trucks[truckId] = Boolean(on);
  f.home = round(home) || f.home || null;
  f.work = round(work) || f.work || null;
  db.saveFollows();
  res.json({ ok: true, followers: followerCounts()[truckId] || 0 });
});

app.post("/api/profile", (req, res) => {
  const { clientId, home, work } = req.body || {};
  if (!clientId) return res.status(400).json({ error: "Missing clientId" });
  const f = (db.follows[clientId] ||= { trucks: {} });
  f.home = round(home);
  f.work = round(work);
  db.saveFollows();
  res.json({ ok: true });
});


function followerCounts() {
  const counts = {};
  for (const f of Object.values(db.follows)) {
    for (const [id, on] of Object.entries(f.trucks || {})) if (on) counts[id] = (counts[id] || 0) + 1;
  }
  return counts;
}


const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, () => {
  console.log(`Food Truck Finder running at http://localhost:${PORT}`);
  if (!process.env.TAVILY_API_KEY) console.log("TAVILY_API_KEY is not set: search and site reading are off.");
  if (!claudeEnabled()) console.log("ANTHROPIC_API_KEY is not set: Claude parsing and image reading are off.");
});

export default app;
