import type { ElectionData } from "./election";

export type Basis = "residents" | "eligible";

export function comparisonEntry(id: string, data: ElectionData) {
  return {
    id,
    state: data.state.name,
    year: data.year,
    date: data.electionDate,
    age: data.votingAge,
    preliminary: data.resultStatus === "preliminary",
    voters: data.turnout.voters,
    eligible: data.eligibility.eligible,
    residents: data.population.residents,
    populationBasis: data.population.basis,
  };
}

export type Entry = ReturnType<typeof comparisonEntry>;
export const title = (item: Entry) => `${item.state} ${item.year}`;

export const count = new Intl.NumberFormat("de-DE");
const decimal = new Intl.NumberFormat("de-DE", {
  minimumFractionDigits: 1, maximumFractionDigits: 1,
});

export function share(part: number, total: number) {
  const value = total ? 100 * part / total : 0;
  return { text: total ? `${decimal.format(value)} %` : "–", width: `${value}%` };
}

// Both views count people. Multiple votes per person never change these bars.
export function breakdown(item: Entry, basis: Basis) {
  const total = item[basis];
  const parts: { key: "voters" | "abstained" | "excluded"; label: string; value: number }[] = [
    { key: "voters", label: "Gewählt", value: item.voters },
    { key: "abstained", label: "Wahlberechtigt, aber nicht gewählt", value: item.eligible - item.voters },
  ];
  if (basis === "residents") {
    parts.push({ key: "excluded", label: "Nicht wahlberechtigt", value: item.residents - item.eligible });
  }
  return parts.map((part) => ({ ...part, ...share(part.value, total) }));
}

// Compare unrounded shares. Each row keeps its selection order, even when
// changing the denominator reverses the order of the results.
export function comparisonSummary(items: Entry[], basis: Basis) {
  if (items.length < 2 || items.some((item) => !item[basis])) return null;
  const ratio = (item: Entry) => item.voters / item[basis];
  const sorted = items.slice().sort((a, b) => ratio(b) - ratio(a));
  const high = sorted[0], low = sorted[sorted.length - 1];
  const difference = 100 * (ratio(high) - ratio(low));
  const noun = basis === "residents" ? "Der Anteil der Wählenden an der Bevölkerung" : "Die Wahlbeteiligung";
  const place = (item: Entry) => {
    const showYear = items.some((other) => other !== item && other.state === item.state);
    return `${item.state === "Saarland" ? "im" : "in"} ${showYear ? title(item) : item.state}`;
  };
  const rounded = decimal.format(difference);
  const sameState = high.state === low.state;
  const gap = difference < .1 ? "weniger als 0,1 Prozentpunkte"
    : `${rounded} ${rounded === "1,0" ? "Prozentpunkt" : "Prozentpunkte"}`;
  let before = `${noun} unterscheidet sich um `;
  let after = ".";
  if (items.length > 2) {
    before = `${noun} war ${place(high)} am höchsten und ${place(low)} am niedrigsten. Der Abstand betrug `;
  } else if (difference >= .1) {
    before = `${noun} lag ${place(high)} um `;
    after = sameState ? ` höher als ${low.year}.` : ` höher als ${place(low)}.`;
  }
  let context = "";
  if (items.length === 2) {
    const [a, b] = items;
    const eligible = (item: Entry) => share(item.eligible, item.residents).text;
    context = sameState
      ? `Wahlberechtigt waren ${a.year} ${eligible(a)} der Bevölkerung und ${b.year} ${eligible(b)}.`
      : `Wahlberechtigt waren ${eligible(a)} der Bevölkerung ${place(a)} und ${eligible(b)} ${place(b)}.`;
  }
  // The two-election context also uses population figures in the turnout view.
  const bases = [...new Set(items.map((item) => item.populationBasis))];
  const populationNote = bases.length > 1 && (basis === "residents" || context)
    ? `Die Bevölkerungszahlen haben unterschiedliche Grundlagen (${bases.map((name) =>
      name.replace("Bevölkerungsfortschreibung auf Basis des ", "Fortschreibung nach ")).join(", ")}).`
    : "";
  return { before, gap, after, context, populationNote, differentAges: items.some((item) => item.age !== high.age) };
}

// Prefer a previous election in this state, then a later one, then the
// same day. Otherwise pick a nearby election with the same minimum age.
export function suggestElection(current: Entry, catalog: Entry[]): Entry | undefined {
  const others = catalog.filter((item) => item.id !== current.id);
  const sameState = others.filter((item) => item.state === current.state);
  const distance = (item: Entry) => Math.abs(Date.parse(item.date) - Date.parse(current.date));
  return sameState.filter((item) => item.year < current.year).sort((a, b) => b.year - a.year)[0]
    ?? sameState.sort((a, b) => a.year - b.year)[0]
    ?? others.find((item) => item.date === current.date)
    ?? others.filter((item) => item.age === current.age).sort((a, b) => distance(a) - distance(b))[0];
}

// No w parameter means the reader's saved comparison. An empty or invalid
// shared selection must never silently become their private collection.
export function readComparison(url: URL, allowed: ReadonlySet<string>) {
  const params = url.searchParams;
  const basis: Basis = params.get("basis") === "wahlberechtigte" ? "eligible" : "residents";
  const requested = params.getAll("w").flatMap((value) => value.split(",")).filter(Boolean);
  return {
    basis,
    shared: params.has("w"),
    ids: [...new Set(requested.filter((id) => allowed.has(id)))],
    missing: requested.some((id) => !allowed.has(id)),
  };
}

// Always anchor the comparison to the chart the reader opened. Do not
// reorder or implicitly import the rest of the saved selection.
export function chartSelection(current: string, ids: string[]) {
  return [current, ...ids.filter((id) => id !== current)];
}

// Shared links open the first election's chart. The anchor alone opens local saves.
export function comparisonPath(current: string, ids: string[] | null, basis: Basis) {
  const params = [];
  if (ids) params.push("w=" + ids.map((id) => id.split("/").map(encodeURIComponent).join("/")).join(","));
  if (basis === "eligible") params.push("basis=wahlberechtigte");
  return `/${current}/` + (params.length ? "?" + params.join("&") : "") + "#vergleich";
}
