// Fil: app/admin/actions.ts
// Status: NY
// Opretter arbejdsplads, licens og leder, og laver link til at vælge adgangskode.
// Alle funktioner tjekker først, at brugeren er administrator.

"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type Result = { ok: boolean; message: string; link?: string } | null;

const TECHNICAL: Result = {
  ok: false,
  message: "Noget gik galt, og intet er gemt. Prøv igen om lidt.",
};

async function isAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;
  const { data } = await supabase
    .from("platform_admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();
  return Boolean(data);
}

async function passwordLink(token: string, type: "invite" | "recovery") {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const protocol = h.get("x-forwarded-proto") ?? "https";
  return `${protocol}://${host}/invitation?${new URLSearchParams({ token, type })}`;
}

export async function createWorkplace(
  _previous: Result,
  formData: FormData,
): Promise<Result> {
  if (!(await isAdmin())) return { ok: false, message: "Du har ikke adgang." };

  const name = String(formData.get("name") ?? "").trim();
  const seats = Number(formData.get("seats"));
  const leaderName = String(formData.get("leaderName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();

  if (!name || !leaderName || !email.includes("@")) {
    return { ok: false, message: "Udfyld alle felter." };
  }
  if (!Number.isInteger(seats) || seats < 10 || seats > 1000 || seats % 10) {
    return { ok: false, message: "Vælg et antal brugere." };
  }

  try {
    const admin = createAdminClient();

    // Lederen får et login. Findes e-mailen i forvejen, bruges det login.
    let userId: string;
    let link: string | undefined;
    const invite = await admin.auth.admin.generateLink({ type: "invite", email });
    if (invite.data.user) {
      userId = invite.data.user.id;
      link = await passwordLink(invite.data.properties.hashed_token, "invite");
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

    const org = await admin
      .from("organizations")
      .insert({ name })
      .select("id")
      .single();
    if (org.error) throw org.error;
    const organization_id = org.data.id as string;

    const license = await admin
      .from("licenses")
      .insert({ organization_id, seat_limit: seats });
    const member = license.error
      ? license
      : await admin.from("members").insert({
          organization_id,
          user_id: userId,
          full_name: leaderName,
          role: "leader",
        });
    if (member.error) {
      await admin.from("organizations").delete().eq("id", organization_id);
      throw member.error;
    }

    revalidatePath("/admin");
    return {
      ok: true,
      link,
      message: link
        ? `${name} er oprettet. Send linket til ${leaderName}.`
        : `${name} er oprettet. ${leaderName} har allerede et login og kan bruge det.`,
    };
  } catch (error) {
    console.error("Kunne ikke oprette arbejdsplads:", error);
    return TECHNICAL;
  }
}

export async function newPasswordLink(
  _previous: Result,
  formData: FormData,
): Promise<Result> {
  if (!(await isAdmin())) return { ok: false, message: "Du har ikke adgang." };

  try {
    const admin = createAdminClient();
    const found = await admin.auth.admin.getUserById(
      String(formData.get("userId") ?? ""),
    );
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
    return { ok: false, message: "Linket kunne ikke laves. Prøv igen om lidt." };
  }
}
