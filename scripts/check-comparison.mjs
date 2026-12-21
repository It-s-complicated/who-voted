import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { createRemovalGuard } from "../src/components/comparison/controls.ts";
import {
  breakdown, chartSelection, comparisonEntry, comparisonPath, comparisonSummary, readComparison, share, suggestElection,
} from "../src/data/comparison.ts";
import {
  changeCollection, editSelection, parseCollection, readCollection, storageKey,
} from "../src/components/companion/collection.ts";
import {
  preferenceKey, readPreference, setComparisonEnabled,
} from "../src/components/companion/preference.ts";

const canRemove = createRemovalGuard();
const click = { detail: 1, clientX: 324, clientY: 400, timeStamp: 10 };
assert.ok(canRemove(click));
assert.ok(!canRemove({ ...click, detail: 2, timeStamp: 90 }));
assert.ok(!canRemove({ ...click, clientY: 403, timeStamp: 130 }));
assert.ok(canRemove({ ...click, detail: 0, timeStamp: 180 }));
assert.ok(canRemove({ ...click, clientY: 600, timeStamp: 200 }));
assert.ok(canRemove({ ...click, clientY: 600, timeStamp: 800 }));

const allowed = new Set(["berlin/2023", "berlin/2026", "hamburg/2025"]);
assert.deepEqual(parseCollection(null), []);
assert.deepEqual(parseCollection("[]"), []);
assert.deepEqual(
  parseCollection(JSON.stringify(["berlin/2023", "berlin/2023", "hamburg/2025", "berlin/2026"])),
  ["berlin/2023", "hamburg/2025", "berlin/2026"],
);
assert.deepEqual(
  parseCollection(JSON.stringify([null, 2023, {}, "bad/year", "../2020", "//example.com", "<script>", "berlin/2023"])),
  ["berlin/2023"],
);
for (const invalid of ["{", "null", "{}", '"berlin/2023"', "123"]) {
  assert.throws(() => parseCollection(invalid));
}
console.log("Verified collection parsing, deduplication, order, stale IDs, and untrusted storage.");

assert.notEqual(storageKey, preferenceKey);
let stored = "{invalid";
let preference = null;
let writable = true;
Object.defineProperty(globalThis, "localStorage", {
  value: {
    getItem: (key) => key === storageKey ? stored : preference,
    setItem(key, value) {
      if (!writable) throw new DOMException("Full", "QuotaExceededError");
      if (key === preferenceKey) preference = value;
      else {
        assert.equal(key, storageKey);
        stored = value;
      }
    },
  },
});
assert.deepEqual(readCollection(allowed), { ids: [], temporary: false });
const berlin = "berlin/2023", next = "berlin/2026", hamburg = "hamburg/2025";
assert.equal(await changeCollection({ type: "add", id: "missing/2020" }, allowed), false);
assert.equal(await changeCollection({ type: "add", id: berlin }, allowed), true);
assert.equal(await changeCollection({ type: "add", id: berlin }, allowed), false);
assert.deepEqual(readPreference(), { enabled: true, temporary: false });
for (preference of ["pico", "fritz", "none ", "unknown", null]) {
  assert.equal(readPreference().enabled, true);
}
setComparisonEnabled(false);
assert.equal(preference, "none");
assert.equal(readPreference().enabled, false);
assert.deepEqual(readCollection(allowed).ids, [berlin]);
setComparisonEnabled(true);
assert.equal(readPreference().enabled, true);
preference = null;

// Older pages preserve elections from newer catalogs, even on replacement.
const future = "sachsen-anhalt/2031";
stored = JSON.stringify([berlin, future, hamburg]);
assert.deepEqual(readCollection(allowed).ids, [berlin, hamburg]);
const replace = (replacement) => ({ type: "replace", id: berlin, replacement });
for (const invalid of [future, berlin, hamburg, "bad"]) {
  assert.equal(await changeCollection(replace(invalid), allowed), false);
}
assert.equal(await changeCollection(replace(next), allowed), true);
assert.deepEqual(JSON.parse(stored), [next, future, hamburg]);
const newer = new Set([...allowed, future]);
assert.deepEqual(readCollection(newer).ids, [next, future, hamburg]);
await changeCollection({ type: "remove", id: future }, newer);
await changeCollection({ type: "merge", ids: [berlin, berlin, next, future] }, allowed);
assert.deepEqual(JSON.parse(stored), [next, hamburg, berlin]);

const read = (path) => readComparison(new URL(path, "https://example.test/"), allowed);
assert.deepEqual(read("/vergleich/"), { shared: false, ids: [], basis: "residents", missing: false });
assert.deepEqual(read(comparisonPath(berlin, null, "eligible")), { shared: false, ids: [], basis: "eligible", missing: false });
assert.deepEqual(read("/vergleich/?w=../bad,bad&w=berlin%2F2023,berlin/2023&basis=oops"),
  { shared: true, ids: [berlin], basis: "residents", missing: true });
assert.deepEqual(read("/vergleich/?w=evil"), { shared: true, ids: [], basis: "residents", missing: true });
for (const ids of [[], [berlin], [hamburg, next, berlin]]) {
  for (const basis of ["residents", "eligible"]) {
    assert.deepEqual(read(comparisonPath(ids[0] ?? berlin, ids, basis)), { shared: true, ids, basis, missing: false });
  }
}
assert.equal(comparisonPath(berlin, null, "residents"), "/berlin/2023/#vergleich");
assert.equal(comparisonPath(hamburg, [hamburg, berlin], "eligible"),
  "/hamburg/2025/?w=hamburg/2025,berlin/2023&basis=wahlberechtigte#vergleich");
const saved = [next, hamburg, berlin];
assert.deepEqual(chartSelection(berlin, saved), [berlin, next, hamburg]);
assert.deepEqual(chartSelection(berlin, [next]), [berlin, next]);
assert.deepEqual(saved, [next, hamburg, berlin]);
const snapshot = read("/vergleich/?w=berlin/2023,hamburg/2025");
assert.deepEqual(editSelection(snapshot.ids, replace(next), allowed), [next, hamburg]);
assert.deepEqual(snapshot.ids, [berlin, hamburg]);
assert.deepEqual(readCollection(allowed).ids, [next, hamburg, berlin]);

writable = false;
setComparisonEnabled(false);
assert.deepEqual(readPreference(), { enabled: false, temporary: true });
assert.equal(preference, null);
assert.equal(readCollection(allowed).temporary, false);
await changeCollection({ type: "remove", id: next }, allowed);
assert.deepEqual(readCollection(allowed), { ids: [hamburg, berlin], temporary: true });
await changeCollection(replace(next), allowed);
assert.deepEqual(readCollection(allowed).ids, [hamburg, next]);
assert.deepEqual(JSON.parse(stored), [next, hamburg, berlin]);
console.log("Verified private selections, shared URLs, edits, merging, comparison preference and storage fallbacks.");

const svg = readFileSync("src/components/companion/pico.svg", "utf8");
for (const joint of ["eyes", "mouth", "slot", "pup", "head", "ear", "jaw", "paw", "fore", "back", "hind", "tail", "store", "beads"]) {
  assert.ok(svg.includes(`data-${joint}=`), `Missing ${joint} in Pico artwork`);
}

const catalog = globSync("public/data/*/*.json").map((file) => {
  const data = JSON.parse(readFileSync(file, "utf8"));
  const id = `${data.state.slug}/${data.year}`;
  const item = comparisonEntry(id, data);
  assert.deepEqual(parseCollection(JSON.stringify([id])), [id]);
  assert.equal(item.preliminary, data.resultStatus === "preliminary");
  assert.equal(item.age, data.votingAge);
  assert.equal(item.populationBasis, data.population.basis);
  for (const basis of ["residents", "eligible"]) {
    const total = basis === "residents" ? data.population.residents : data.eligibility.eligible;
    const parts = breakdown(item, basis);
    const expected = [data.turnout.voters, data.turnout.nonVoters];
    if (basis === "residents") expected.push(data.eligibility.notEligible);
    assert.deepEqual(parts.map(({ value }) => value), expected);
    assert.equal(parts.reduce((sum, part) => sum + part.value, 0), total);
    assert.ok(Math.abs(parts.reduce((sum, part) => sum + parseFloat(part.width), 0) - 100) < 1e-10);
    for (const [i, part] of parts.entries()) {
      const percent = 100 * expected[i] / total;
      assert.equal(part.text, percent.toFixed(1).replace(".", ",") + " %");
      assert.equal(part.width, percent + "%");
    }
  }
  return item;
});
const find = (id) => catalog.find((item) => item.id === id);
for (const item of catalog) {
  const suggested = suggestElection(item, catalog);
  assert.ok(suggested && item.id !== suggested.id);
  assert.ok(item.state === suggested.state || item.date === suggested.date || item.age === suggested.age);
}
assert.equal(suggestElection(find(next), catalog).id, berlin);
assert.equal(suggestElection(find(berlin), catalog).id, next);
assert.equal(suggestElection(find(berlin), [find(berlin)]), undefined);
assert.equal(suggestElection(find("hessen/2023"), catalog).id, "bayern/2023");
assert.equal(suggestElection(find("niedersachsen/2022"), catalog).id, berlin);

const pair = [find(berlin), find("niedersachsen/2022")];
const residents = comparisonSummary(pair, "residents");
const eligible = comparisonSummary(pair, "eligible");
assert.match(residents.before, /Niedersachsen/);
assert.equal(residents.gap, "3,7 Prozentpunkte");
assert.match(eligible.before, /Berlin/);
assert.equal(eligible.gap, "2,6 Prozentpunkte");
assert.equal(eligible.differentAges, false);
assert.equal(residents.populationNote, "");
const censusPair = [find("sachsen-anhalt/2021"), find("sachsen-anhalt/2026")];
for (const basis of ["residents", "eligible"]) {
  assert.match(comparisonSummary(censusPair, basis).populationNote, /Zensus 2011.*Zensus 2022/);
}
const mixed = [find(hamburg), ...censusPair];
assert.match(comparisonSummary(mixed, "residents").populationNote, /Einwohnermelderegister/);
assert.match(comparisonSummary(mixed, "residents").before, /am höchsten.*am niedrigsten/);
assert.equal(comparisonSummary(mixed, "eligible").populationNote, "");
assert.deepEqual(pair.map((item) => item.id), [berlin, "niedersachsen/2022"]);
assert.equal(comparisonSummary([find(next), ...pair], "eligible").differentAges, true);
assert.equal(comparisonSummary([find(berlin)], "eligible"), null);
assert.equal(share(0, 0).text, "–");
assert.match(comparisonSummary([find("saarland/2022"), find(berlin)], "residents").context, /im Saarland/);
// Check every pair against the exact difference in raw counts. The displayed
// gap and the age warning must be independent of which row was added first.
for (const [i, a] of catalog.entries()) {
  for (const b of catalog.slice(i + 1)) {
    for (const basis of ["residents", "eligible"]) {
      const gap = 100 * Math.abs(a.voters * b[basis] - b.voters * a[basis]) / (a[basis] * b[basis]);
      const summary = comparisonSummary([a, b], basis);
      assert.equal(summary.differentAges, a.age !== b.age);
      assert.equal(summary.gap, comparisonSummary([b, a], basis).gap);
      if (gap < 0.1) assert.equal(summary.gap, "weniger als 0,1 Prozentpunkte");
      else assert.equal(summary.gap.split(" ")[0], gap.toFixed(1).replace(".", ","));
    }
  }
}
// Use the underlying fractions, including when subtracting the labels would give 1.1.
const sample = [5049, 5151].map((voters, i) => ({ ...pair[i], voters, eligible: 10000 }));
assert.equal(comparisonSummary(sample, "eligible").gap, "1,0 Prozentpunkt");
assert.equal(comparisonSummary([sample[0], { ...sample[1], voters: 5051 }], "eligible").gap, "weniger als 0,1 Prozentpunkte");
console.log(`Verified both denominators for ${catalog.length} elections, suggestions and unrounded gaps.`);
