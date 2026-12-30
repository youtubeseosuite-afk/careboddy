// Fil: app/admin/[org]/actions.ts
// Status: NY
// Administrator retter licenstrin, status og betalingsdato.

"use server";

import { revalidatePath } from "next/cache";
import { statusNames } from "@/lib/license";
import type { Result } from "@/lib/password-link";
import { getAdmin } from "@/lib/require-admin";

export async function updateLicense(
  _previous: Result,
  formData: FormData,
): Promise<Result> {
  const supabase = await getAdmin();
  if (!supabase) return { ok: false, message: "Du har ikke adgang." };

  const org = String(formData.get("org") ?? "");
  const seat_limit = Number(formData.get("seats"));
  const status = String(formData.get("status") ?? "");
  const paid_until = String(formData.get("paidUntil") ?? "") || null;

  if (
    !Number.isInteger(seat_limit) ||
    seat_limit < 10 ||
    seat_limit > 1000 ||
    seat_limit % 10 ||
    !Object.hasOwn(statusNames, status) ||
    (paid_until && !/^\d{4}-\d{2}-\d{2}$/.test(paid_until))
  ) {
    return { ok: false, message: "Tjek felterne, og prøv igen." };
  }

  const { data, error } = await supabase
    .from("licenses")
    .update({ seat_limit, status, paid_until })
    .eq("organization_id", org)
    .select("organization_id");
  if (error?.hint === "seats_in_use") {
    return {
      ok: false,
      message:
        "Der er flere aktive brugere, end det trin tillader. Lederen skal slå nogen fra først.",
    };
  }
  if (error || data.length === 0) {
    console.error("Kunne ikke rette licens:", error?.message ?? "ingen række");
    return { ok: false, message: "Noget gik galt. Prøv igen om lidt." };
  }

  revalidatePath("/admin", "layout");
  return { ok: true, message: "Licensen er gemt." };
}
