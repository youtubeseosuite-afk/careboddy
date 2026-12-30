// Fil: lib/require-leader.ts
// Status: NY
// Tjekker om den, der er logget ind, er aktiv leder på arbejdspladsen.

import "server-only";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const isUuid = (value: string) => UUID.test(value);

// Til formularer: giver null, hvis brugeren ikke er leder.
export async function getLeader(org: string) {
  if (!isUuid(org)) return null;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase
    .from("members")
    .select("organizations(name)")
    .eq("organization_id", org)
    .eq("user_id", user.id)
    .eq("role", "leader")
    .eq("active", true)
    .maybeSingle<{ organizations: { name: string } | null }>();
  if (error) throw new Error(error.message);
  return data ? { supabase, workplace: data.organizations?.name ?? "" } : null;
}

// Til sider: sender videre til login eller viser "siden findes ikke".
export async function requireLeader(org: string) {
  const leader = await getLeader(org);
  if (leader) return leader;
  const supabase = await createClient();
  if (!(await supabase.auth.getUser()).data.user) redirect("/login");
  notFound();
}
