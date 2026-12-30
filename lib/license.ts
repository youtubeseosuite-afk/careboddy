// Fil: lib/license.ts
// Status: NY
// Fælles tekster og regler for licens og betaling.

export const statusNames: Record<string, string> = {
  trial: "Prøveperiode",
  active: "Aktiv",
  paused: "Sat på pause",
  ended: "Stoppet",
};

export type License = {
  seat_limit: number;
  status: string;
  paid_until: string | null;
};

const today = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Copenhagen" });

const formatDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("da-DK", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

export function payment(license: License | null) {
  const date = license?.paid_until;
  if (date && date >= today()) {
    return { paid: true, text: `Betalt til ${formatDate(date)}` };
  }
  if (date) return { paid: false, text: `Betaling udløb ${formatDate(date)}` };
  return { paid: false, text: "Ikke betalt" };
}
