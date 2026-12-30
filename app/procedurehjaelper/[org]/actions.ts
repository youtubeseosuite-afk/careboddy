// Fil: app/procedurehjaelper/[org]/actions.ts
// Status: OPDATERET (kladder er fjernet, procedurer kan tages ud af brug)
// Tager en procedure ud af brug. Kun for ledere.

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Result } from "@/lib/password-link";
import { getLeader } from "@/lib/require-leader";

export async function retireProcedure(
  _previous: Result,
  formData: FormData,
): Promise<Result> {
  const org = String(formData.get("org") ?? "");
  const leader = await getLeader(org);
  if (!leader) {
    return { ok: false, message: "Du er ikke logget ind som leder her." };
  }

  const { error } = await leader.supabase.rpc("retire_procedure", {
    p_procedure: String(formData.get("procedure") ?? ""),
  });
  if (error) {
    console.error("Kunne ikke tage procedure ud af brug:", error.message);
    return { ok: false, message: "Det gik ikke. Prøv igen om lidt." };
  }

  revalidatePath(`/procedurehjaelper/${org}`);
  redirect(`/procedurehjaelper/${org}`);
}
