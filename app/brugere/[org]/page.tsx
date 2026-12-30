// Fil: app/brugere/[org]/page.tsx
// Status: NY
// Lederens side: ledige pladser, tilføj bruger og liste over brugere.
// Kun for aktive ledere på arbejdspladsen. Alle andre får "siden findes ikke".

import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ActiveForm, AddMemberForm, MemberLinkForm } from "./forms";

export const metadata: Metadata = { title: "Brugere" };

type Member = {
  user_id: string;
  full_name: string;
  role: string;
  active: boolean;
};

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export default async function MembersPage({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;
  if (!UUID.test(org)) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [workplace, license, list] = await Promise.all([
    supabase.from("organizations").select("name").eq("id", org).maybeSingle(),
    supabase
      .from("licenses")
      .select("seat_limit")
      .eq("organization_id", org)
      .maybeSingle(),
    supabase
      .from("members")
      .select("user_id, full_name, role, active")
      .eq("organization_id", org)
      .order("full_name")
      .returns<Member[]>(),
  ]);
  const failed = workplace.error ?? license.error ?? list.error;
  if (failed) throw new Error(failed.message);

  const members = list.data ?? [];
  const isLeader = members.some(
    (m) => m.user_id === user.id && m.active && m.role === "leader",
  );
  if (!workplace.data || !isLeader) notFound();

  const active = members.filter((m) => m.active);
  const inactive = members.filter((m) => !m.active);
  const seats = license.data?.seat_limit ?? 0;
  const free = Math.max(0, seats - active.length);

  const row = (m: Member) => (
    <li key={m.user_id} className="px-6 py-4">
      <p className="font-bold">
        {m.full_name}
        {m.user_id === user.id && " (dig)"}
      </p>
      <p className="text-muted">{m.role === "leader" ? "Leder" : "Medarbejder"}</p>
      {m.user_id !== user.id && (
        <div className="mt-2 space-y-2">
          {m.active && <MemberLinkForm org={org} userId={m.user_id} />}
          <ActiveForm
            key={String(m.active)}
            org={org}
            userId={m.user_id}
            active={m.active}
          />
        </div>
      )}
    </li>
  );
  const listClass =
    "mt-5 divide-y divide-line rounded-lg border border-line bg-white";

  return (
    <>
      <h1 className="text-4xl font-bold">{workplace.data.name}</h1>
      <p className="mt-3 mb-8 text-muted">
        {active.length} af {seats} pladser er brugt.{" "}
        {free === 0 ? "Licensen er fuld." : `${free} ledige.`}
      </p>

      <AddMemberForm org={org} />

      <h2 className="mt-12 text-2xl font-bold">Aktive brugere</h2>
      <ul className={listClass}>{active.map(row)}</ul>

      {inactive.length > 0 && (
        <>
          <h2 className="mt-12 text-2xl font-bold">Slået fra</h2>
          <p className="mt-2 text-muted">
            De kan ikke bruge arbejdspladsen og optager ikke en plads.
          </p>
          <ul className={listClass}>{inactive.map(row)}</ul>
        </>
      )}
    </>
  );
}
