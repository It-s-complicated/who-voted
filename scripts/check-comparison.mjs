import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import {
  readingGuide, referenceGap, relatedElections, sourceGuide, turnoutStats,
} from "../src/data/comparison.ts";
import {
  changeCollection, parseCollection, readCollection, storageKey,
} from "../src/components/companion/collection.ts";
import {
  dogs, parseChoice, preferenceKey, readPreference, savePreference,
} from "../src/components/companion/preference.ts";
import { profiles } from "../src/components/companion/profiles.ts";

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
for (const value of [null, "", "UNKNOWN", "constructor", "__proto__", "<script>", "none "]) {
  assert.equal(parseChoice(value), "pico");
}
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
assert.equal(await changeCollection("missing/2020", true, allowed), false);
assert.equal(await changeCollection("berlin/2023", true, allowed), true);
assert.equal(await changeCollection("berlin/2023", true, allowed), false);
assert.deepEqual(readPreference(), { choice: "pico", temporary: false });
for (const choice of [...dogs, "none"]) {
  savePreference(choice);
  assert.equal(preference, choice);
  assert.deepEqual(readCollection(allowed).ids, ["berlin/2023"]);
}
// Changes in another tab and clearing site data must be reflected on the next read.
preference = "fritz";
assert.equal(readPreference().choice, "fritz");
preference = null;
assert.equal(readPreference().choice, "pico");
// A newer build can save elections unknown to the current page.
stored = JSON.stringify(["berlin/2023", "sachsen-anhalt/2031", "hamburg/2025"]);
assert.deepEqual(readCollection(allowed).ids, ["berlin/2023", "hamburg/2025"]);
await changeCollection("berlin/2023", false, allowed);
assert.deepEqual(JSON.parse(stored), ["sachsen-anhalt/2031", "hamburg/2025"]);
const newer = new Set([...allowed, "sachsen-anhalt/2031"]);
assert.deepEqual(readCollection(newer).ids, ["sachsen-anhalt/2031", "hamburg/2025"]);
await changeCollection("sachsen-anhalt/2031", false, newer);
assert.deepEqual(JSON.parse(stored), ["hamburg/2025"]);
writable = false;
savePreference("none");
assert.deepEqual(readPreference(), { choice: "none", temporary: true });
assert.equal(preference, null);
assert.deepEqual(readCollection(allowed), { ids: ["hamburg/2025"], temporary: false });
await changeCollection("berlin/2026", true, allowed);
assert.deepEqual(readCollection(allowed), { ids: ["hamburg/2025", "berlin/2026"], temporary: true });
await changeCollection("hamburg/2025", false, allowed);
assert.deepEqual(readCollection(allowed).ids, ["berlin/2026"]);
assert.deepEqual(JSON.parse(stored), ["hamburg/2025"]);
assert.deepEqual(readPreference(), { choice: "none", temporary: true });
console.log("Verified Pico by default, all five choices, hiding, cross-tab reads and separate storage fallbacks.");

for (const dog of dogs) {
  const svg = readFileSync(`src/components/companion/dogs/${dog}.svg`, "utf8");
  const { poses, turns } = profiles[dog];
  for (const joint of ["eyes", "mouth", "slot", "pup", ...Object.keys(turns)]) {
    assert.ok(svg.includes(`data-${joint}=`), `${dog}: missing ${joint} in artwork`);
  }
  for (const track of [poses, ...Object.values(turns)]) {
    const offsets = track.map(([offset]) => offset);
    assert.equal(offsets[0], 0);
    assert.equal(offsets.at(-1), 1);
    assert.deepEqual(offsets, offsets.toSorted((a, b) => a - b));
  }
}

assert.equal(referenceGap("2023-02-12", "2022-12-31"), "43 Tage vor dem Wahltag");
assert.equal(referenceGap("2026-09-20", "2025-12-31"), "263 Tage vor dem Wahltag");
assert.equal(referenceGap("2022-05-15", "2022-05-15"), "am Wahltag");
assert.equal(referenceGap("2022-05-08", "2022-05-15"), "7 Tage nach dem Wahltag");
assert.equal(referenceGap("2024-02-29", "2024-03-01"), "1 Tag nach dem Wahltag");
assert.equal(referenceGap("2024-03-31", "2024-03-30"), "1 Tag vor dem Wahltag");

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

for (const { data } of catalog) {
  const id = `${data.state.slug}/${data.year}`;
  assert.deepEqual(parseCollection(JSON.stringify([id])), [id]);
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

  const [rights, turnout, votes] = readingGuide(data);
  assert.ok(rights.answer.includes(data.eligibility.eligible.toLocaleString("de-DE")));
  assert.ok(rights.answer.includes(`${data.votingAge} Jahren`));
  assert.ok(turnout.answer.includes(data.turnout.voters.toLocaleString("de-DE")));
  assert.ok(turnout.answer.includes(data.turnout.nonVoters.toLocaleString("de-DE")));
  assert.ok(votes.answer.includes(data.secondVotes.label));
  assert.ok(votes.answer.includes(data.secondVotes.votesPerVoter === 1
    ? "eine Stimme" : `bis zu ${data.secondVotes.votesPerVoter} Stimmen`));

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
console.log("Verified both turnout shares, the reading guide and source details for every election.");
