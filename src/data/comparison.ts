import type { ElectionData } from "./election";

/** Stored IDs are untrusted; labels and links always come from the current catalog. */
export function parseCollection(raw: string | null, allowed: ReadonlySet<string>): string[] {
  if (raw === null) return [];
  const value: unknown = JSON.parse(raw);
  if (!Array.isArray(value)) throw new TypeError("Collection must be an array");
  return [...new Set(value.filter((id): id is string => typeof id === "string" && allowed.has(id)))];
}

const number = new Intl.NumberFormat("de-DE");
const fullDate = new Intl.DateTimeFormat("de-DE", { dateStyle: "long", timeZone: "UTC" });
const percent = new Intl.NumberFormat("de-DE", {
  style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1,
});

// Both comparisons count people. Ballots and party votes never enter the ratio.
export function turnoutStats(data: ElectionData) {
  const { voters } = data.turnout;
  const shareOf = (total: number) => ({
    total: number.format(total),
    share: total ? percent.format(voters / total) : "–",
    width: total ? `${100 * voters / total}%` : "0%",
  });
  const result = data.resultStatus === "preliminary" ? "vorläufig" : "endgültig";
  return {
    voters: number.format(voters),
    eligible: shareOf(data.eligibility.eligible),
    residents: shareOf(data.population.residents),
    context: [
      fullDate.format(new Date(data.electionDate)), result,
      `Wahlalter ab ${data.votingAge}`,
      `Bevölkerung vom ${fullDate.format(new Date(data.population.referenceDate))}`,
    ].join(" · "),
  };
}

export function readingGuide(data: ElectionData) {
  const { voters, nonVoters } = data.turnout;
  const { votesPerVoter, label } = data.secondVotes;
  const unit = votesPerVoter === 1 ? "höchstens eine Stimme" : `bis zu ${votesPerVoter} Stimmen`;
  return [
    {
      question: "Wer durfte wählen?",
      answer: `Von ${number.format(data.population.residents)} Einwohner:innen waren ${number.format(data.eligibility.eligible)} wahlberechtigt. Das Mindestalter lag bei ${data.votingAge} Jahren.`,
    },
    {
      question: "Wer hat gewählt?",
      answer: `Von den Wahlberechtigten haben ${number.format(voters)} gewählt. Die anderen ${number.format(nonVoters)} haben nicht gewählt.`,
    },
    {
      question: "Was zeigen die Parteibänder?",
      answer: `Bei „${label}“ zählt die Grafik pro Person ${unit}. Die Bänder stehen für Stimmen.`,
    },
  ];
}

interface Entry { id: string; data: ElectionData }


// Prefer another year in this state, then a shared election day, then a shared
// minimum age. Show each election once, with the most specific connection.
export function relatedElections(current: ElectionData, entries: Entry[]) {
  const others = entries
    .filter(({ data }) => data.state.slug !== current.state.slug || data.year !== current.year)
    .toSorted((a, b) => b.data.electionDate.localeCompare(a.data.electionDate)
      || a.data.state.name.localeCompare(b.data.state.name, "de-DE"));
  const groups = [
    {
      matches: (data: ElectionData) => data.state.slug === current.state.slug,
      reason: (data: ElectionData) => `Eine weitere Wahl im selben Bundesland. Das Wahlalter lag bei ${data.votingAge} Jahren.`,
    },
    {
      matches: (data: ElectionData) => data.electionDate === current.electionDate,
      reason: () => `Auch dort wurde am ${fullDate.format(new Date(current.electionDate))} gewählt.`,
    },
    {
      matches: (data: ElectionData) => data.votingAge === current.votingAge,
      reason: () => `Auch dort durfte man ab ${current.votingAge} Jahren wählen.`,
    },
  ];
  const seen = new Set<string>();
  return groups.flatMap(({ matches, reason }) => others
    .filter(({ id, data }) => matches(data) && !seen.has(id))
    .map(({ id, data }) => {
      seen.add(id);
      return { id, title: `${data.state.name} ${data.year}`, reason: reason(data) };
    }));
}

// Count calendar days in UTC. Some population snapshots come after election day.
export function referenceGap(electionDate: string, referenceDate: string) {
  const days = (Date.parse(referenceDate) - Date.parse(electionDate)) / 86_400_000;
  if (days === 0) return "am Wahltag";
  const count = Math.abs(days);
  return `${count} ${count === 1 ? "Tag" : "Tage"} ${days < 0 ? "vor" : "nach"} dem Wahltag`;
}

export function sourceGuide(data: ElectionData) {
  const { electionDate, population, resultStatus } = data;
  const result = resultStatus === "preliminary" ? "Vorläufiges Ergebnis" : "Endgültiges Ergebnis";
  const source = (id: string, label: string, date: string) => {
    const item = data.sources.find((entry) => entry.id === id);
    if (!item) throw new Error(`Missing source ${id} for ${data.id}`);
    // The publisher's filename can differ from our local copy (e.g. NRW 2022).
    const extension = new URL(item.url).pathname.match(/[.]([a-z0-9]+)$/i)?.[1] ?? item.file.split(".").at(-1)!;
    const retrieved = typeof item.retrievedAt === "string" ? item.retrievedAt : undefined;
    return {
      id, label, date, dateText: fullDate.format(new Date(date)),
      href: item.url, publisher: item.publisher, format: extension.toUpperCase(),
      location: item.location,
      retrieval: retrieved ? { date: retrieved, text: fullDate.format(new Date(retrieved)) } : undefined,
    };
  };
  return {
    gap: referenceGap(electionDate, population.referenceDate),
    sources: [
      source("results", result, electionDate),
      source(population.sourceId, population.basis, population.referenceDate),
    ],
  };
}
