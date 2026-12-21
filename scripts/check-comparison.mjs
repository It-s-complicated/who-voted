import assert from "node:assert/strict";
import { parseCollection } from "../src/data/comparison.ts";

const allowed = new Set(["berlin/2023", "berlin/2026", "hamburg/2025"]);
assert.deepEqual(parseCollection(null, allowed), []);
assert.deepEqual(parseCollection("[]", allowed), []);
assert.deepEqual(
  parseCollection(JSON.stringify(["berlin/2023", "berlin/2023", "hamburg/2025", "berlin/2026"]), allowed),
  ["berlin/2023", "hamburg/2025", "berlin/2026"],
);
assert.deepEqual(
  parseCollection(JSON.stringify([null, 2023, {}, "missing/2020", "//example.com", "<script>", "berlin/2023"]), allowed),
  ["berlin/2023"],
);
for (const invalid of ["{", "null", "{}", '"berlin/2023"', "123"]) {
  assert.throws(() => parseCollection(invalid, allowed));
}
assert.deepEqual(parseCollection('["berlin/2023"]', new Set()), []);
console.log("Verified collection parsing, deduplication, order, stale IDs, and untrusted storage.");

const { changeCollection, readCollection, storageKey } = await import("../src/components/companion/collection.ts");
let stored = "{invalid";
let writable = true;
Object.defineProperty(globalThis, "localStorage", {
  value: {
    getItem: (key) => key === storageKey ? stored : null,
    setItem(key, value) {
      assert.equal(key, storageKey);
      if (!writable) throw new DOMException("Full", "QuotaExceededError");
      stored = value;
    },
  },
});
assert.deepEqual(readCollection(allowed), { ids: [], temporary: false });
assert.equal(await changeCollection("missing/2020", true, allowed), false);
assert.equal(await changeCollection("berlin/2023", true, allowed), true);
assert.equal(await changeCollection("berlin/2023", true, allowed), false);
// Another tab saved a second election before this tab wrote again.
stored = JSON.stringify(["berlin/2023", "hamburg/2025"]);
await changeCollection("berlin/2023", false, allowed);
assert.deepEqual(JSON.parse(stored), ["hamburg/2025"]);
writable = false;
await changeCollection("berlin/2026", true, allowed);
assert.deepEqual(readCollection(allowed), { ids: ["hamburg/2025", "berlin/2026"], temporary: true });
await changeCollection("hamburg/2025", false, allowed);
assert.deepEqual(readCollection(allowed).ids, ["berlin/2026"]);
assert.deepEqual(JSON.parse(stored), ["hamburg/2025"]);
console.log("Verified fresh reads, malformed data recovery and session-only saves.");

const { readFileSync, globSync } = await import("node:fs");
const { sourceGuide, referenceGap } = await import("../src/data/comparison.ts");
assert.equal(referenceGap("2023-02-12", "2022-12-31"), "43 Tage vor dem Wahltag");
assert.equal(referenceGap("2026-09-20", "2025-12-31"), "263 Tage vor dem Wahltag");
assert.equal(referenceGap("2022-05-15", "2022-05-15"), "am Wahltag");
assert.equal(referenceGap("2022-05-08", "2022-05-15"), "7 Tage nach dem Wahltag");
assert.equal(referenceGap("2024-02-29", "2024-03-01"), "1 Tag nach dem Wahltag");
assert.equal(referenceGap("2024-03-31", "2024-03-30"), "1 Tag vor dem Wahltag");
for (const path of globSync("public/data/*/*.json")) {
  const data = JSON.parse(readFileSync(path, "utf8"));
  const [results, population] = sourceGuide(data).sources;
  for (const source of [results, population]) {
    const original = data.sources.find((entry) => entry.id === source.id);
    assert.equal(source.location, original.location);
    assert.equal(source.retrieval?.date, original.retrievedAt);
    assert.equal(source.retrieval?.text, new Date(original.retrievedAt).toLocaleDateString("de-DE", {
      dateStyle: "long", timeZone: "UTC",
    }));
  }
  if (data.state.slug === "nordrhein-westfalen" && data.year === 2022) assert.equal(results.format, "TXT");
  if (data.state.slug === "berlin" && data.year === 2026) {
    assert.equal(results.retrieval.text, "21. September 2026");
    assert.equal(population.format, "ZIP");
  }
  assert.equal(results.date, data.electionDate);
  assert.equal(population.date, data.population.referenceDate);
  assert.equal(population.label, data.population.basis);
  assert.equal(population.id, data.population.sourceId);
  assert.equal(results.label, data.resultStatus === "preliminary" ? "Vorläufiges Ergebnis" : "Endgültiges Ergebnis");
  assert.equal(results.href, data.sources.find((entry) => entry.id === "results").url);
  assert.equal(population.href, data.sources.find((entry) => entry.id === data.population.sourceId).url);
}
console.log("Verified reference dates, retrieval times, source details and status for every election.");
