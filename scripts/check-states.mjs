import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { states } from '../src/data/states.ts';

function checkElectionCompanion(html, route) {
  const footer = html.match(/<footer\b[^>]*>([\s\S]*?)<\/footer>/)?.[1];
  assert.ok(footer?.includes('data-comparison-preference') && footer.includes('Wahlvergleich mit Pico'), `${route}: footer switch`);
  assert.equal(html.match(/type="checkbox"/g)?.length, 1, `${route}: one switch`);
  assert.equal(html.match(/<span\b[^>]*\bdata-pico\b/g)?.length, 1, `${route}: one Pico`);
  assert.equal(html.match(/<election-companion\b/g)?.length, 1, `${route}: one comparison entry point`);
  assert.match(html, /<a [^>]*data-open[^>]*href="#vergleich"/, `${route}: open comparison in this chart`);
  assert.doesNotMatch(html, /data-replay|Fang wiederholen|Pico anzeigen|href="\/vergleich\//, `${route}: no separate page, dog switch or replay button`);
  const figure = html.match(/<figure id="vergleich"[^>]*>([\s\S]*?)<\/figure>/)?.[1];
  assert.ok(figure?.includes('<election-comparison') && figure.includes('id="election-chart"'), `${route}: two views in one figure`);
  assert.ok(figure.includes('data-close') && figure.includes('data-add-election') && figure.includes('data-merge') && figure.includes('data-copy'));
  assert.deepEqual([...figure.matchAll(/name="basis" value="([^"]+)"/g)].map((match) => match[1]), ['residents', 'eligible']);
  return new Map([...figure.matchAll(/<section [^>]*data-source-id="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g)]
    .map(([, id, section]) => [id, section]));
}

function checkWithoutCompanion(html, route) {
  assert.doesNotMatch(html, /<election-companion\b|<election-comparison\b|\bdata-pico\b|<div [^>]*data-comparison-preference|Pico anzeigen/, `${route}: no companion or visibility control`);
}

function checkIndex(html, route) {
  checkWithoutCompanion(html, route);
  assert.ok(html.includes('data-saved-count') && html.includes('Wahlen vergleichen'), `${route}: shortcut to saved selection`);
}

checkWithoutCompanion(readFileSync('dist/vergleich/index.html', 'utf8'), 'old comparison links');
assert.equal(Object.keys(states).length, 16);
const home = readFileSync('dist/index.html', 'utf8');
const addButton = /<button\b[^>]*\bdata-add\b/;
checkIndex(home, 'home');
assert.ok(!addButton.test(home), 'no save action on home page');
const geometry = JSON.parse(readFileSync('src/data/germany-map.json', 'utf8'));
assert.deepEqual(Object.keys(geometry).sort(), Object.keys(states).sort(), 'map covers every state');
const timeline = home.split('aria-label="Wahlen im Zeitverlauf"')[1].split('<nav')[0];
const timelineDates = [...timeline.matchAll(/datetime="([^"]+)"/g)].map((match) => match[1]);
const expectedDates = Object.values(states).flatMap((state) =>
  Object.values(state.elections).map((election) => election.electionDate),
).sort().reverse();
assert.deepEqual(timelineDates, [...new Set(expectedDates)], 'timeline has one entry per date, newest first');
const dateGroups = [...timeline.matchAll(/<li class="election-date"[^>]*>(.*?)<\/li>/gs)].map((match) => match[1]);
assert.equal(dateGroups.length, new Set(expectedDates).size, 'one tick group per election date');
for (let year = Number(expectedDates.at(-1).slice(0, 4)); year <= Number(expectedDates[0].slice(0, 4)); year++) {
  assert.ok(timeline.includes(`id="year-${year}"`), `${year}: timeline year mark`);
}
for (const [slug, state] of Object.entries(states)) {
  assert.ok(home.includes(`href="/${slug}/"`), `${slug}: homepage link`);
  assert.match(state.latestElection, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(state.latestElection <= '2026-09-21', `${slug}: completed election`);
  const page = readFileSync(`dist/${slug}/index.html`, 'utf8');
  checkIndex(page, slug);
  assert.ok(!addButton.test(page), `${slug}: no save action on state page`);
  assert.ok(page.includes(`/${slug}/${Number(state.latestElection.slice(0, 4))}/`), `${slug}: diagram link`);
  assert.ok(page.includes(String(Number(state.latestElection.slice(0, 4)))), `${slug}: election year`);
  assert.ok(state.years.includes(Number(state.latestElection.slice(0, 4))), `${slug}: latest diagram exists`);
  for (const year of state.years) {
    assert.ok(timeline.includes(`href="/${slug}/${year}/"`), `${slug}/${year}: timeline election link`);
    const dateGroup = dateGroups.find((group) => group.includes(`datetime="${state.elections[year].electionDate}"`));
    assert.ok(dateGroup?.includes(`href="/${slug}/${year}/"`), `${slug}/${year}: link belongs to its shared date group`);
    const data = JSON.parse(readFileSync(`public/data/${slug}/${year}.json`, 'utf8'));
    assert.equal(data.year, year);
    const diagram = readFileSync(`dist/${slug}/${year}/index.html`, 'utf8');
    const evidence = checkElectionCompanion(diagram, `${slug}/${year}`);
    assert.equal(evidence.size, expectedDates.length);
    const section = evidence.get(`${slug}/${year}`);
    assert.ok(section?.includes(data.population.referenceDate) && section.includes(data.electionDate), `${slug}/${year}: reference dates`);
    assert.ok(section.includes(`Wahlalter ab ${data.votingAge} Jahren`), `${slug}/${year}: minimum voting age`);
    assert.ok(section.includes(data.resultStatus === 'preliminary' ? 'Vorläufiges Ergebnis' : 'Endgültiges Ergebnis'));
    if (slug === 'nordrhein-westfalen' && year === 2022) assert.ok(section.includes('(TXT)'), 'published file type');
    for (const id of ['results', data.population.sourceId]) {
      const source = data.sources.find((source) => source.id === id);
      assert.ok(section.includes(source.url.replaceAll('&', '&amp;')), `${slug}/${year}: ${id} source URL`);
      assert.ok(section.includes(source.publisher), `${slug}/${year}: ${id} publisher`);
      if (source.retrievedAt) {
        const retrieved = new Date(source.retrievedAt).toLocaleDateString('de-DE', { dateStyle: 'long', timeZone: 'UTC' });
        assert.ok(section.includes(`abgerufen am ${retrieved}`), `${slug}/${year}: ${id} retrieval`);
      }
    }
    for (const number of [data.population.residents, data.eligibility.eligible, data.eligibility.notEligible, data.turnout.voters, data.turnout.nonVoters]) {
      assert.ok(section.includes(number.toLocaleString('de-DE')), `${slug}/${year}: raw counts`);
    }
    assert.ok(diagram.includes(`data-current="${slug}/${year}"`) && addButton.test(diagram), `${slug}/${year}: collect correct election`);
    assert.ok(diagram.includes('<svg'));
    const options = [...diagram.matchAll(/<option value="(\d+)"([^>]*)>/g)];
    assert.deepEqual(options.map((option) => Number(option[1])), state.years.toSorted((a, b) => b - a), `${slug}/${year}: year navigation includes every election`);
    assert.deepEqual(options.filter((option) => /\bselected\b/.test(option[2])).map((option) => Number(option[1])), [year], `${slug}/${year}: current year selected`);
    const resultLabel = data.resultStatus === 'preliminary' ? 'vorläufiges' : 'endgültiges';
    assert.ok(diagram.includes(`: ${resultLabel} Wahlergebnis</a>`), `${slug}/${year}: source result status`);
  }
}
console.log('Verified election-only companion, all 16 states, diagrams, comparison controls and election sources.');
