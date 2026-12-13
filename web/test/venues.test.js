import test from "node:test";
import assert from "node:assert/strict";
import { matchTruck } from "../lib/venues.js";

const trucks = [
  { id: "off-the-rez", name: "Off the Rez" },
  { id: "matt", name: "Where Ya At Matt" },
  { id: "dump", name: "Dump Truck / Plenty of Clouds" },
  { id: "xochi", name: "Xochi" },
  { id: "isidros", name: "Isidro's" },
];

test("matches event titles that are a truck's name", () => {
  assert.equal(matchTruck("Off The Rez", trucks)?.id, "off-the-rez");
  assert.equal(matchTruck("Where ya at, Matt?!   ", trucks)?.id, "matt");
  assert.equal(matchTruck("Plenty of Clouds Food Truck", trucks)?.id, "dump");
  assert.equal(matchTruck("Isidros - tacos 4-8pm", trucks)?.id, "isidros");
});

test("ignores titles that only mention a truck", () => {
  assert.equal(matchTruck("Trivia night with Xochi", trucks), null);
  assert.equal(matchTruck("HOLIDAY HOURS: 12PM-9PM", trucks), null);
  assert.equal(matchTruck("Food Truck", trucks), null);
});
