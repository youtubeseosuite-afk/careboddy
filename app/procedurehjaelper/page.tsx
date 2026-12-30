// Fil: app/procedurehjaelper/page.tsx
// Status: NY
// Indgangen til Careboddy fra forsiden. Ledere sendes videre til procedurerne.
// Andre får at vide, hvorfor de ikke kan uploade.

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Careboddy" };

type Membership = {
  organization_id: string;
  role: string;
  organizations: { name: string } | null;
};

export default async function CareboddyPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data, error } = await supabase
    .from("members")
    .select("organization_id, role, organizations(name)")
    .eq("user_id", user.id)
    .eq("active", true)
    .returns<Membership[]>();
  if (error) throw new Error(error.message);

  const led = data.filter((m) => m.role === "leader");
  if (led.length === 1) redirect(`/procedurehjaelper/${led[0].organization_id}`);

  return (
    <>
      <h1 className="text-4xl font-bold">Careboddy</h1>
      {led.length > 1 ? (
        <>
          <p className="mt-3 text-muted">Vælg arbejdsplads.</p>
          <ul className="mt-6 divide-y divide-line rounded-lg border border-line bg-white">
            {led.map((m) => (
              <li key={m.organization_id}>
                <Link
                  href={`/procedurehjaelper/${m.organization_id}`}
                  className="block px-6 py-4 text-brand underline"
                >
                  {m.organizations?.name}
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="mt-6 rounded-lg border border-line bg-white p-6">
          <p>Du er logget ind som {user.email}.</p>
          <p className="mt-3">
            {data.length > 0
              ? "Det er kun ledere, der kan uploade procedurer. Snart kan du stille spørgsmål her."
              : "Du er ikke leder på en arbejdsplads. Log ind som leder for at uploade procedurer."}
          </p>
          <Link href="/konto" className="mt-3 inline-block text-brand underline">
            Skift bruger under Min konto
          </Link>
        </div>
      )}
    </>
  );
}
