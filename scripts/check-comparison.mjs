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
const { turnoutStats } = await import("../src/data/comparison.ts");
for (const path of globSync("public/data/*/*.json")) {
  const data = JSON.parse(readFileSync(path, "utf8"));
  const stats = turnoutStats(data);
  assert.equal(stats.voters, data.turnout.voters.toLocaleString("de-DE"));
  for (const [result, total] of [[stats.eligible, data.eligibility.eligible], [stats.residents, data.population.residents]]) {
    const share = 100 * data.turnout.voters / total;
    assert.equal(result.share, share.toFixed(1).replace(".", ",") + " %");
    assert.equal(result.total, total.toLocaleString("de-DE"));
    assert.equal(result.width, share + "%");
  }
  assert.ok(stats.context.includes(data.resultStatus === "preliminary" ? "vorläufig" : "endgültig"));
  assert.ok(stats.context.includes(`Wahlalter ab ${data.votingAge}`));
  assert.ok(stats.context.includes(new Date(data.population.referenceDate).toLocaleDateString("de-DE", { dateStyle: "long", timeZone: "UTC" })));
}
console.log("Verified both turnout denominators and comparison context for every election.");
