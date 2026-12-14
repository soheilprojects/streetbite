import { test } from "node:test";
import assert from "node:assert";
import { sameName } from "../lib/google.js";

test("sameName ignores 'food truck' and punctuation, rejects other places", () => {
  assert.ok(sameName("Thai-U-Up Food Truck", "Thai U Up"));
  assert.ok(sameName("Outsider Barbecue", "Outsider BBQ"));
  assert.ok(!sameName("Thai Palace Restaurant", "Thai-U-Up"));
  assert.ok(sameName("Vandalz Taqueria", "Vandalz Seattle Taqueria"));
});
