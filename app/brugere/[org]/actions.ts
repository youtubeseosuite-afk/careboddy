// Fil: app/brugere/[org]/actions.ts
// Status: OPDATERET (tydeligere besked, når man er logget ind som en anden)
// Lederen tilføjer brugere, slår dem til og fra og laver nyt link.
// Alle funktioner tjekker først, at man er aktiv leder på arbejdspladsen.

"use server";

import { revalidatePath } from "next/cache";
import { passwordLink, type Result } from "@/lib/password-link";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const NO_ACCESS: Result = {
  ok: false,
  message:
    "Du er ikke længere logget ind som leder her. Tjek under Min konto, hvem der er logget ind.",
};
const TECHNICAL: Result = {
  ok: false,
  message: "Noget gik galt. Prøv igen om lidt.",
};
const FULL: Result = {
  ok: false,
  message:
    "Licensen er fuld. Slå en bruger fra, eller kontakt os for at få flere pladser.",
};

async function getLeader(org: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("members")
    .select("user_id")
    .eq("organization_id", org)
    .eq("user_id", user.id)
    .eq("role", "leader")
    .eq("active", true)
    .maybeSingle();
  return data ? { supabase, userId: user.id } : null;
}

export async function addMember(
  _previous: Result,
  formData: FormData,
): Promise<Result> {
  const org = String(formData.get("org") ?? "");
  const leader = await getLeader(org);
  if (!leader) return NO_ACCESS;

  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const role = formData.get("role") === "leader" ? "leader" : "employee";
  if (!name || !email.includes("@")) {
    return { ok: false, message: "Udfyld navn og e-mail." };
  }

  try {
    const admin = createAdminClient();

    // Tjek pladsen først, så der ikke oprettes et login, som ikke kan bruges.
    const [license, active] = await Promise.all([
      admin
        .from("licenses")
        .select("seat_limit")
        .eq("organization_id", org)
        .maybeSingle(),
      admin
        .from("members")
        .select("user_id")
        .eq("organization_id", org)
        .eq("active", true),
    ]);
    if (license.error ?? active.error) throw license.error ?? active.error;
    if ((active.data ?? []).length >= (license.data?.seat_limit ?? 0)) return FULL;

    let userId: string;
    let token: string | undefined;
    const invite = await admin.auth.admin.generateLink({ type: "invite", email });
    if (invite.data.user) {
      userId = invite.data.user.id;
      token = invite.data.properties.hashed_token;
    } else if (invite.error?.code === "email_exists") {
      const existing = await admin.auth.admin.generateLink({
        type: "magiclink",
        email,
      });
      if (!existing.data.user) throw existing.error;
      userId = existing.data.user.id;
    } else if (invite.error?.code === "validation_failed") {
      return { ok: false, message: "E-mailen ser ikke rigtig ud." };
    } else {
      throw invite.error;
    }

    // Er personen inviteret af en anden arbejdsplads, må denne leder ikke få
    // linket. Ellers kunne lederen overtage login til den anden arbejdsplads.
    const others = await admin
      .from("members")
      .select("organization_id")
      .eq("user_id", userId);
    if (others.error) throw others.error;
    if (others.data.some((m) => m.organization_id === org)) {
      return {
        ok: false,
        message: "Personen står allerede på listen. Find navnet herunder.",
      };
    }
    if (others.data.length > 0) token = undefined;

    const { error } = await admin.from("members").insert({
      organization_id: org,
      user_id: userId,
      full_name: name,
      role,
    });
    if (error?.hint === "seat_limit") return FULL;
    if (error) throw error;

    revalidatePath(`/brugere/${org}`);
    if (!token) {
      return {
        ok: true,
        message: `${name} er tilføjet og skal bruge det login, personen har i forvejen.`,
      };
    }
    return {
      ok: true,
      message: `${name} er tilføjet. Send linket til personen.`,
      link: await passwordLink(token, "invite"),
    };
  } catch (error) {
    console.error("Kunne ikke tilføje bruger:", error);
    return TECHNICAL;
  }
}

export async function setActive(
  _previous: Result,
  formData: FormData,
): Promise<Result> {
  const org = String(formData.get("org") ?? "");
  const userId = String(formData.get("userId") ?? "");
  const active = formData.get("active") === "true";
  const leader = await getLeader(org);
  if (!leader) return NO_ACCESS;
  if (userId === leader.userId) {
    return { ok: false, message: "Du kan ikke slå dig selv fra." };
  }

  const { data, error } = await leader.supabase
    .from("members")
    .update({ active })
    .eq("organization_id", org)
    .eq("user_id", userId)
    .select("user_id");
  if (error?.hint === "seat_limit") return FULL;
  if (error || data.length === 0) {
    console.error("Kunne ikke ændre bruger:", error?.message ?? "ingen række");
    return TECHNICAL;
  }

  revalidatePath(`/brugere/${org}`);
  return null;
}

export async function newMemberLink(
  _previous: Result,
  formData: FormData,
): Promise<Result> {
  const org = String(formData.get("org") ?? "");
  const userId = String(formData.get("userId") ?? "");
  if (!(await getLeader(org))) return NO_ACCESS;

  try {
    const admin = createAdminClient();
    const [memberships, platformAdmin] = await Promise.all([
      admin
        .from("members")
        .select("organization_id, active")
        .eq("user_id", userId),
      admin
        .from("platform_admins")
        .select("user_id")
        .eq("user_id", userId)
        .maybeSingle(),
    ]);
    if (memberships.error ?? platformAdmin.error) {
      throw memberships.error ?? platformAdmin.error;
    }
    const own = memberships.data?.find((m) => m.organization_id === org);
    if (!own?.active) {
      return { ok: false, message: "Personen er ikke en aktiv bruger her." };
    }

    // Et link giver fuld adgang til personens login. Lederen må derfor kun
    // lave det, når loginnet ikke bruges andre steder.
    if (memberships.data!.length > 1 || platformAdmin.data) {
      return {
        ok: false,
        message:
          "Personens login bruges også et andet sted. Kontakt os for at få et nyt link.",
      };
    }

    const found = await admin.auth.admin.getUserById(userId);
    const user = found.data.user;
    if (!user?.email) throw found.error ?? new Error("Brugeren har ingen e-mail.");
    const type = user.email_confirmed_at ? "recovery" : "invite";
    const created = await admin.auth.admin.generateLink({
      type,
      email: user.email,
    });
    if (!created.data.properties) throw created.error;

    return {
      ok: true,
      message: "Nyt link er klar. Det gamle virker ikke længere.",
      link: await passwordLink(created.data.properties.hashed_token, type),
    };
  } catch (error) {
    console.error("Kunne ikke lave nyt link:", error);
    return TECHNICAL;
  }
}
