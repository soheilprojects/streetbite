// One-time copy of data/trucks.json and data/geocache.json into Neon (creating tables first), then checks the counts.
// Run: node scripts/migrate-to-neon.js
import fs from "node:fs";
import assert from "node:assert";
import { db, loadTrucks, pool } from "../lib/store.js";

await pool.query(fs.readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"));
const read = (f) => JSON.parse(fs.readFileSync(new URL(`../data/${f}`, import.meta.url), "utf8"));
const trucks = read("trucks.json");
db.trucks = trucks;
db.geocache = read("geocache.json");
await db.saveTrucks();
await db.saveGeocache();

const back = await loadTrucks();
const count = (o, k) => Object.values(o).reduce((n, t) => n + (Array.isArray(t[k]) ? t[k].length : Object.keys(t[k] || {}).length), 0);
for (const k of ["stops", "menu", "photos", "sources"]) {
  console.log(k, count(trucks, k), "->", count(back, k));
  assert.equal(count(back, k), count(trucks, k), `${k} count differs`);
}
assert.equal(Object.keys(back).length, Object.keys(trucks).length);
assert.deepEqual(back["tats-truck"].menu, trucks["tats-truck"].menu);
console.log("trucks", Object.keys(back).length, "| geocache", (await pool.query("SELECT count(*) FROM geocache")).rows[0].count);
