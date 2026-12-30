// Fil: lib/password-link.ts
// Status: NY
// Fælles for administrator og leder: svar fra formularer og link til adgangskode.

import "server-only";
import { headers } from "next/headers";

export type Result = { ok: boolean; message: string; link?: string } | null;

export async function passwordLink(
  token: string,
  type: "invite" | "recovery",
) {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const protocol = h.get("x-forwarded-proto") ?? "https";
  return `${protocol}://${host}/invitation?${new URLSearchParams({ token, type })}`;
}
