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
const { readingGuide } = await import("../src/data/comparison.ts");
for (const path of globSync("public/data/*/*.json")) {
  const data = JSON.parse(readFileSync(path, "utf8"));
  const [rights, turnout, votes] = readingGuide(data);
  assert.ok(rights.answer.includes(data.eligibility.eligible.toLocaleString("de-DE")));
  assert.ok(rights.answer.includes(`${data.votingAge} Jahren`));
  assert.ok(turnout.answer.includes(data.turnout.voters.toLocaleString("de-DE")));
  assert.ok(turnout.answer.includes(data.turnout.nonVoters.toLocaleString("de-DE")));
  assert.ok(votes.answer.includes(data.secondVotes.label));
  assert.ok(votes.answer.includes(data.secondVotes.votesPerVoter === 1
    ? "eine Stimme" : `bis zu ${data.secondVotes.votesPerVoter} Stimmen`));
}
console.log("Verified Lotte's three steps for every election.");
