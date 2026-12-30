// Fil: lib/supabase/server.ts
// Status: NY
// Forbindelse til Supabase fra serveren som den bruger, der er logget ind.
// Databasens adgangsregler gælder altid her.

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Sider kan ikke gemme cookies. proxy.ts fornyer login i stedet.
          }
        },
      },
    },
  );
}
