// Fil: app/procedurehjaelper/[org]/actions.ts
// Status: NY
// Upload af en procedure og sletning af en kladde. Kun for ledere.

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Result } from "@/lib/password-link";
import { fileKind, readLines } from "@/lib/procedures/read-file";
import { hasCpr, splitIntoPoints } from "@/lib/procedures/split";
import { getLeader } from "@/lib/require-leader";

const MAX_FILE = 4 * 1024 * 1024;
const MAX_TEXT = 300_000;
const MAX_POINTS = 300;

const fail = (message: string): Result => ({ ok: false, message });

export async function uploadProcedure(
  _previous: Result,
  formData: FormData,
): Promise<Result> {
  const org = String(formData.get("org") ?? "");
  const leader = await getLeader(org);
  if (!leader) return fail("Du er ikke logget ind som leder her.");

  const title = String(formData.get("title") ?? "").trim();
  const file = formData.get("file");
  if (!title || title.length > 200) return fail("Skriv et navn på proceduren.");
  if (!(file instanceof File) || file.size === 0) return fail("Vælg en fil.");
  if (file.size > MAX_FILE) return fail("Filen er for stor. Den må højst fylde 4 MB.");

  const data = Buffer.from(await file.arrayBuffer());
  const kind = fileKind(data);
  if (!kind) {
    return fail(
      "Filen skal være PDF eller Word (.docx). Er det en ældre Word-fil, så gem den som .docx først.",
    );
  }

  let points;
  try {
    points = splitIntoPoints(await readLines(data, kind));
  } catch (error) {
    console.error("Kunne ikke læse filen:", error);
    return fail("Filen kan ikke læses. Er den låst med en adgangskode?");
  }

  const text = points.map((p) => `${p.heading}\n${p.text}`).join("\n");
  if (text.trim().length < 20) {
    return fail(
      "Der er ingen tekst i filen. Den er måske scannet som billede. Brug den originale fil i stedet.",
    );
  }
  if (text.length > MAX_TEXT || points.length > MAX_POINTS) {
    return fail("Proceduren er for lang. Del den op i flere filer.");
  }
  if (hasCpr(text)) {
    return fail(
      "Filen indeholder noget, der ligner et CPR-nummer. Fjern alle borgeroplysninger, og prøv igen. Intet er gemt.",
    );
  }

  const { data: version, error } = await leader.supabase.rpc(
    "create_procedure_draft",
    {
      p_org: org,
      p_title: title,
      p_filename: file.name.slice(0, 200),
      p_points: points,
    },
  );
  if (error?.code === "42501") {
    return fail("Licensen er sat på pause eller stoppet. Kontakt os.");
  }
  if (error) {
    console.error("Kunne ikke gemme procedure:", error.message);
    return fail("Proceduren kunne ikke gemmes. Prøv igen om lidt.");
  }

  revalidatePath(`/procedurehjaelper/${org}`);
  redirect(`/procedurehjaelper/${org}/${version}`);
}

export async function deleteDraft(
  _previous: Result,
  formData: FormData,
): Promise<Result> {
  const org = String(formData.get("org") ?? "");
  const leader = await getLeader(org);
  if (!leader) return fail("Du er ikke logget ind som leder her.");

  const { error } = await leader.supabase.rpc("delete_procedure_draft", {
    p_version: String(formData.get("version") ?? ""),
  });
  if (error) {
    console.error("Kunne ikke slette kladde:", error.message);
    return fail("Kladden kunne ikke slettes. Prøv igen om lidt.");
  }

  revalidatePath(`/procedurehjaelper/${org}`);
  redirect(`/procedurehjaelper/${org}`);
}
