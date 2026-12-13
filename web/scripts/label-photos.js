// Label each truck photo (food, truck, menu, people, place, logo, other) with Claude vision,
// so the app can lead with food. No Tavily credits. Only photos without a label are sent.
//   node scripts/label-photos.js
import { db } from "../lib/store.js";
import { labelPhotos } from "../lib/claude.js";

let labeled = 0;
const counts = {};
for (const t of Object.values(db.trucks)) {
  const todo = (t.photos || []).filter((p) => !p.kind && /^https?:/.test(p.url));
  for (let i = 0; i < todo.length; i += 10) {
    const batch = todo.slice(i, i + 10);
    // One unreachable image fails the whole call, so fall back to one at a time.
    let labels = await labelPhotos(t.name, batch.map((p) => p.url)).catch(() => null);
    if (!labels) {
      labels = [];
      for (const [j, p] of batch.entries()) {
        const one = await labelPhotos(t.name, [p.url]).catch(() => null);
        labels.push({ index: j, kind: one?.[0]?.kind || "other" }); // unreadable images sink
      }
    }
    for (const l of labels) if (batch[l.index]) { batch[l.index].kind = l.kind; labeled++; counts[l.kind] = (counts[l.kind] || 0) + 1; }
  }
  if (todo.length) await db.saveTrucks(); // save as we go: a long run can be interrupted
  console.log(`${t.name}: ${(t.photos || []).map((p) => p.kind || "-").join(" ")}`);
}
console.log(`Done: ${labeled} photos labeled`, counts);
