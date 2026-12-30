// Fil: app/invitation/page.tsx
// Status: NY
// Her vælger en ny bruger sin adgangskode ud fra det link, de har fået.
// Linket bruges først, når der trykkes på knappen. Ellers kan en forhåndsvisning
// i sms eller mail komme til at bruge det op.

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Vælg adgangskode",
  referrer: "no-referrer",
};

const MIN_LENGTH = 10;

const errors: Record<string, string> = {
  link: "Linket er udløbet eller allerede brugt. Bed om et nyt.",
  kort: `Adgangskoden skal være på mindst ${MIN_LENGTH} tegn.`,
  kode: "Adgangskoden er for nem at gætte eller har været brugt før. Vælg en anden.",
};

async function choosePassword(formData: FormData) {
  "use server";

  const token = String(formData.get("token") ?? "");
  const type = formData.get("type") === "recovery" ? "recovery" : "invite";
  const password = String(formData.get("password") ?? "");

  if (password.length < MIN_LENGTH) {
    const query = new URLSearchParams({ fejl: "kort" });
    if (token) {
      query.set("token", token);
      query.set("type", type);
    }
    redirect(`/invitation?${query}`);
  }

  const supabase = await createClient();
  if (token) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: token, type });
    if (error) redirect("/invitation?fejl=link");
  }

  // Herfra er brugeren logget ind, så et nyt forsøg kræver ikke linket igen.
  const { error } = await supabase.auth.updateUser({ password });
  if (error) redirect("/invitation?fejl=kode");
  redirect("/konto");
}

type Query = { token?: string; type?: string; fejl?: string };

export default async function InvitationPage({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const { token, type, fejl } = await searchParams;
  const supabase = await createClient();
  const signedIn =
    !token && Boolean((await supabase.auth.getUser()).data.user);
  const canChoose = Boolean(token) || (signedIn && fejl !== "link");
  const message = (fejl && errors[fejl]) || (canChoose ? undefined : errors.link);

  return (
    <div className="max-w-md">
      <h1 className="text-4xl font-bold">Vælg adgangskode</h1>

      {message && (
        <p role="alert" className="mt-6 rounded-lg bg-notice px-4 py-3">
          {message}
        </p>
      )}

      {canChoose && (
        <form action={choosePassword} className="mt-8 space-y-5">
          <input type="hidden" name="token" value={token ?? ""} />
          <input type="hidden" name="type" value={type ?? "invite"} />
          <label className="block font-medium">
            Ny adgangskode
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={MIN_LENGTH}
              required
              aria-describedby="hjaelp"
              className="mt-1 block w-full rounded-lg border border-muted bg-white px-4 py-3"
            />
          </label>
          <p id="hjaelp" className="text-muted">
            Mindst {MIN_LENGTH} tegn. Tre tilfældige ord er nemme at huske.
          </p>
          <button className="w-full cursor-pointer rounded-lg bg-brand px-5 py-3 font-bold text-white hover:bg-ink">
            Gem og log ind
          </button>
        </form>
      )}
    </div>
  );
}
