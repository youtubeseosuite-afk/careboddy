// Fil: lib/procedures/split.ts
// Status: NY
// Deler en procedure op i punkter efter overskrifterne.
// Al tekst kommer med. Intet bliver udeladt eller omskrevet.

import type { Line } from "./read-file";

export type Point = { heading: string; text: string };

const MAX_HEADING = 90;
const CHUNK = 1200;

// "3. Medicin", "3.1 Uddeling" - men ikke et trin som "3. Vask hænder."
const numbered = /^\d{1,2}(\.\d{1,2})*\.?\s+\p{Lu}/u;

function isHeading(line: Line) {
  if (line.heading) return true;
  const { text } = line;
  if (text.length > MAX_HEADING || /[.,;:!?]$/.test(text)) return false;
  if (numbered.test(text)) return true;
  const letters = text.replace(/\P{L}/gu, "");
  return (
    letters.length >= 4 &&
    letters === letters.toUpperCase() &&
    !text.includes("|")
  );
}

export function splitIntoPoints(lines: Line[]): Point[] {
  const points: { heading: string; lines: string[] }[] = [];
  let headings: string[] = [];

  for (const line of lines) {
    if (isHeading(line)) {
      headings.push(line.text);
      continue;
    }
    if (headings.length > 0 || points.length === 0) {
      points.push({ heading: headings.join(" - ") || "Indledning", lines: [] });
      headings = [];
    }
    points.at(-1)!.lines.push(line.text);
  }
  // Overskrifter til sidst uden tekst under sig må ikke forsvinde.
  if (headings.length > 0) {
    points.push({ heading: headings.join(" - "), lines: headings });
  }

  // Ingen overskrifter fundet: del i mindre stykker ved linjeskift.
  if (points.length === 1 && points[0].heading === "Indledning") {
    const parts: string[][] = [[]];
    for (const text of points[0].lines) {
      const current = parts.at(-1)!;
      if (
        current.length > 0 &&
        current.join("\n").length + text.length > CHUNK
      ) {
        parts.push([text]);
      } else {
        current.push(text);
      }
    }
    if (parts.length > 1) {
      return parts.map((part, i) => ({
        heading: `Del ${i + 1}`,
        text: part.join("\n"),
      }));
    }
  }

  return points.map((p) => ({ heading: p.heading, text: p.lines.join("\n") }));
}

// Finder tekst, der ligner et CPR-nummer (gyldig dato + 4 cifre).
export function hasCpr(text: string) {
  return [...text.matchAll(/(?<!\d)(\d{2})(\d{2})\d{2}[- ]?\d{4}(?!\d)/g)].some(
    ([, day, month]) => +day >= 1 && +day <= 31 && +month >= 1 && +month <= 12,
  );
}
