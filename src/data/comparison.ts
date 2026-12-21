import type { ElectionData } from "./election";

/** Stored IDs are untrusted; labels and links always come from the current catalog. */
export function parseCollection(raw: string | null, allowed: ReadonlySet<string>): string[] {
  if (raw === null) return [];
  const value: unknown = JSON.parse(raw);
  if (!Array.isArray(value)) throw new TypeError("Collection must be an array");
  return [...new Set(value.filter((id): id is string => typeof id === "string" && allowed.has(id)))];
}

export function readingGuide(data: ElectionData) {
  const count = new Intl.NumberFormat("de-DE");
  const { voters, nonVoters } = data.turnout;
  const { votesPerVoter, label } = data.secondVotes;
  const unit = votesPerVoter === 1 ? "höchstens eine Stimme" : `bis zu ${votesPerVoter} Stimmen`;
  return [
    {
      question: "Wer durfte wählen?",
      answer: `Von ${count.format(data.population.residents)} Einwohner:innen waren ${count.format(data.eligibility.eligible)} wahlberechtigt. Das Mindestalter lag bei ${data.votingAge} Jahren.`,
    },
    {
      question: "Wer hat gewählt?",
      answer: `Von den Wahlberechtigten haben ${count.format(voters)} gewählt. Die anderen ${count.format(nonVoters)} haben nicht gewählt.`,
    },
    {
      question: "Was zeigen die Parteibänder?",
      answer: `Bei „${label}“ zählt die Grafik pro Person ${unit}. Die Bänder stehen für Stimmen.`,
    },
  ];
}
