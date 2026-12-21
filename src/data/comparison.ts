import type { ElectionData } from "./election";

/** Stored IDs are untrusted; labels and links always come from the current catalog. */
export function parseCollection(raw: string | null, allowed: ReadonlySet<string>): string[] {
  if (raw === null) return [];
  const value: unknown = JSON.parse(raw);
  if (!Array.isArray(value)) throw new TypeError("Collection must be an array");
  return [...new Set(value.filter((id): id is string => typeof id === "string" && allowed.has(id)))];
}

const fullDate = new Intl.DateTimeFormat("de-DE", { dateStyle: "long", timeZone: "UTC" });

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
