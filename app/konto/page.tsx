// Fil: app/konto/page.tsx
// Status: OPDATERET (link til at hente appen)
// Viser hvem der er logget ind, arbejdsplads og rolle. Herfra logger man ud.
// Er man ikke logget ind, sendes man til /login.

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Min konto" };

const roleNames: Record<string, string> = {
  employee: "Medarbejder",
  leader: "Leder",
};

type Membership = {
  organization_id: string;
  full_name: string;
  role: string;
  organizations: { name: string } | null;
};

async function logout() {
  "use server";

  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}

export default async function AccountPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [members, admin] = await Promise.all([
    supabase
      .from("members")
      .select("organization_id, full_name, role, organizations(name)")
      .eq("user_id", user.id)
      .eq("active", true)
      .returns<Membership[]>(),
    supabase.from("platform_admins").select("user_id").maybeSingle(),
  ]);
  const failed = members.error ?? admin.error;
  if (failed) console.error("Kunne ikke hente konto:", failed.message);

  const memberships = members.data ?? [];

  return (
    <>
      <h1 className="text-4xl font-bold">Min konto</h1>
      <p className="mt-3 text-muted">Du er logget ind som {user.email}</p>

      {failed ? (
        <p role="alert" className="mt-8 rounded-lg bg-notice px-4 py-3">
          Vi kan ikke hente dine oplysninger lige nu. Prøv igen om lidt.
        </p>
      ) : (
        <ul className="mt-8 space-y-4">
          {admin.data && (
            <li className="rounded-lg border border-line bg-white p-6">
              <span className="block font-bold">
                Administrator for hele platformen
              </span>
              <Link href="/admin" className="mt-2 inline-block text-brand underline">
                Gå til administratorsiden
              </Link>
            </li>
          )}
          {memberships.map((m) => (
            <li
              key={m.organization_id}
              className="rounded-lg border border-line bg-white p-6"
            >
              <span className="block text-2xl font-bold">
                {m.organizations?.name}
              </span>
              <span className="mt-1 block text-muted">
                {m.full_name}, {roleNames[m.role] ?? m.role}
              </span>
              {m.role === "leader" && (
                <span className="mt-3 flex flex-col items-start gap-2">
                  <Link
                    href={`/procedurehjaelper/${m.organization_id}`}
                    className="text-brand underline"
                  >
                    Procedurer
                  </Link>
                  <Link
                    href={`/brugere/${m.organization_id}`}
                    className="text-brand underline"
                  >
                    Tilføj og ret brugere
                  </Link>
                </span>
              )}
            </li>
          ))}
          {!admin.data && memberships.length === 0 && (
            <li className="rounded-lg border border-line bg-white p-6">
              Du er ikke tilknyttet en arbejdsplads. Kontakt din leder.
            </li>
          )}
        </ul>
      )}

      <p className="mt-8 [@media(display-mode:standalone)]:hidden">
        <Link href="/app" className="text-brand underline">
          Hent appen til telefonen
        </Link>
      </p>

      <form action={logout} className="mt-8">
        <button className="cursor-pointer rounded-lg border border-brand bg-white px-5 py-3 font-bold text-brand hover:bg-brand hover:text-white">
          Log ud
        </button>
      </form>
    </>
  );
}
