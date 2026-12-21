import type { ElectionData } from "./election";

/** Stored IDs are untrusted; labels and links always come from the current catalog. */
export function parseCollection(raw: string | null, allowed: ReadonlySet<string>): string[] {
  if (raw === null) return [];
  const value: unknown = JSON.parse(raw);
  if (!Array.isArray(value)) throw new TypeError("Collection must be an array");
  return [...new Set(value.filter((id): id is string => typeof id === "string" && allowed.has(id)))];
}

const number = new Intl.NumberFormat("de-DE");
const date = new Intl.DateTimeFormat("de-DE", { dateStyle: "long", timeZone: "UTC" });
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
      date.format(new Date(data.electionDate)), result,
      `Wahlalter ab ${data.votingAge}`,
      `Bevölkerung vom ${date.format(new Date(data.population.referenceDate))}`,
    ].join(" · "),
  };
}
