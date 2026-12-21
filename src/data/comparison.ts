import type { ElectionData } from "./election";

/** Stored IDs are untrusted; labels and links always come from the current catalog. */
export function parseCollection(raw: string | null, allowed: ReadonlySet<string>): string[] {
  if (raw === null) return [];
  const value: unknown = JSON.parse(raw);
  if (!Array.isArray(value)) throw new TypeError("Collection must be an array");
  return [...new Set(value.filter((id): id is string => typeof id === "string" && allowed.has(id)))];
}

interface Entry { id: string; data: ElectionData }

const date = new Intl.DateTimeFormat("de-DE", { dateStyle: "long", timeZone: "UTC" });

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
      reason: () => `Auch dort wurde am ${date.format(new Date(current.electionDate))} gewählt.`,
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
