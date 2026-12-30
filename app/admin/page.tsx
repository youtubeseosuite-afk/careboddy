// Fil: app/admin/page.tsx
// Status: NY
// Administratorsiden: opret arbejdspladser og se licens, forbrug og ledere.
// Kun for administratorer. Alle andre får "siden findes ikke".

import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CreateWorkplaceForm, NewLinkForm } from "./forms";

export const metadata: Metadata = { title: "Administrator" };

type Workplace = {
  id: string;
  name: string;
  licenses: { seat_limit: number } | null;
  members: { user_id: string; full_name: string; role: string; active: boolean }[];
};

export default async function AdminPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const admin = await supabase
    .from("platform_admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (admin.error) throw new Error(admin.error.message);
  if (!admin.data) notFound();

  const { data, error } = await supabase
    .from("organizations")
    .select(
      "id, name, licenses(seat_limit), members(user_id, full_name, role, active)",
    )
    .order("name")
    .returns<Workplace[]>();
  if (error) throw new Error(error.message);

  return (
    <>
      <h1 className="mb-8 text-4xl font-bold">Administrator</h1>
      <CreateWorkplaceForm />

      <h2 className="mt-12 text-2xl font-bold">Arbejdspladser</h2>
      {data.length === 0 && (
        <p className="mt-3 text-muted">Der er ingen arbejdspladser endnu.</p>
      )}
      <ul className="mt-5 space-y-4">
        {data.map((workplace) => {
          const active = workplace.members.filter((m) => m.active);
          return (
            <li
              key={workplace.id}
              className="rounded-lg border border-line bg-white p-6"
            >
              <h3 className="text-xl font-bold">{workplace.name}</h3>
              <p className="mt-1 text-muted">
                {active.length} af {workplace.licenses?.seat_limit ?? 0} brugere
              </p>
              {active
                .filter((m) => m.role === "leader")
                .map((leader) => (
                  <div
                    key={leader.user_id}
                    className="mt-4 border-t border-line pt-4"
                  >
                    <p>Leder: {leader.full_name}</p>
                    <NewLinkForm userId={leader.user_id} />
                  </div>
                ))}
            </li>
          );
        })}
      </ul>
    </>
  );
}
