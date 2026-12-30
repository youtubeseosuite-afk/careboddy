// Fil: lib/supabase/admin.ts
// Status: NY
// Forbindelse med fuld adgang uden om databasens adgangsregler.
// Må kun bruges på serveren, og først EFTER at brugerens rettigheder er tjekket.

import "server-only";
import { createClient } from "@supabase/supabase-js";

export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("SUPABASE_SECRET_KEY eller URL mangler.");

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
