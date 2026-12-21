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
const { relatedElections } = await import("../src/data/comparison.ts");
const catalog = globSync("public/data/*/*.json").map((file) => {
  const data = JSON.parse(readFileSync(file, "utf8"));
  return { id: `${data.state.slug}/${data.year}`, data };
});
for (const current of catalog) {
  const trails = relatedElections(current.data, catalog);
  const ids = trails.map(({ id }) => id);
  assert(!ids.includes(current.id));
  assert.equal(ids.length, new Set(ids).size);
  assert.deepEqual(trails, relatedElections(current.data, catalog.toReversed()));
  for (const { id, reason } of trails) {
    const other = catalog.find((entry) => entry.id === id).data;
    if (reason.includes("Bundesland")) assert.equal(other.state.slug, current.data.state.slug);
    else if (reason.includes("am ")) assert.equal(other.electionDate, current.data.electionDate);
    else assert.equal(other.votingAge, current.data.votingAge);
  }
}
const berlin = catalog.find(({ id }) => id === "berlin/2026");
assert.deepEqual(relatedElections(berlin.data, [berlin]), []);
assert.deepEqual(relatedElections(berlin.data, catalog).slice(0, 2).map(({ id }) => id),
  ["berlin/2023", "mecklenburg-vorpommern/2026"]);
console.log("Verified election relationships, priority, order and unique destinations.");
