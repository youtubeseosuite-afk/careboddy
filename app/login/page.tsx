// Fil: app/login/page.tsx
// Status: NY
// Login med e-mail og adgangskode. Der er ingen åben oprettelse:
// brugere bliver tilføjet af lederen på deres arbejdsplads.

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Log ind" };

const errors: Record<string, string> = {
  forkert: "E-mail eller adgangskode er forkert. Prøv igen.",
  teknisk: "Vi kan ikke logge dig ind lige nu. Prøv igen om lidt.",
};

async function login(formData: FormData) {
  "use server";

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get("email") ?? "").trim(),
    password: String(formData.get("password") ?? ""),
  });

  if (error) {
    const wrong =
      error.code === "invalid_credentials" || error.code === "validation_failed";
    redirect(`/login?fejl=${wrong ? "forkert" : "teknisk"}`);
  }
  redirect("/konto");
}

const inputClass =
  "mt-1 block w-full rounded-lg border border-muted bg-white px-4 py-3";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ fejl?: string | string[] }>;
}) {
  const { fejl } = await searchParams;
  const message = typeof fejl === "string" ? errors[fejl] : undefined;

  return (
    <div className="max-w-md">
      <h1 className="text-4xl font-bold">Log ind</h1>

      {message && (
        <p role="alert" className="mt-6 rounded-lg bg-notice px-4 py-3">
          {message}
        </p>
      )}

      <form action={login} className="mt-8 space-y-5">
        <label className="block font-medium">
          E-mail
          <input
            name="email"
            type="email"
            autoComplete="username"
            required
            className={inputClass}
          />
        </label>
        <label className="block font-medium">
          Adgangskode
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className={inputClass}
          />
        </label>
        <button className="w-full cursor-pointer rounded-lg bg-brand px-5 py-3 font-bold text-white hover:bg-ink">
          Log ind
        </button>
      </form>

      <p className="mt-6 text-muted">
        Har du ikke en bruger? Så skal din leder tilføje dig.
      </p>
    </div>
  );
}
