// Fil: lib/require-admin.ts
// Status: NY
// Tjekker om den, der er logget ind, er administrator for platformen.

import "server-only";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function check() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, signedIn: false, admin: false };

  const { data, error } = await supabase
    .from("platform_admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return { supabase, signedIn: true, admin: Boolean(data) };
}

// Til sider: sender videre til login eller viser "siden findes ikke".
export async function requireAdmin() {
  const { supabase, signedIn, admin } = await check();
  if (!signedIn) redirect("/login");
  if (!admin) notFound();
  return supabase;
}

// Til formularer: giver null, hvis brugeren ikke er administrator.
export async function getAdmin() {
  const { supabase, admin } = await check();
  return admin ? supabase : null;
}
