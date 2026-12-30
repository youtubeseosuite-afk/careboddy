// Fil: app/procedurehjaelper/[org]/retire-form.tsx
// Status: NY
// Knap til at tage en procedure ud af brug, med en ekstra bekræftelse.

"use client";

import { useActionState, useState } from "react";
import { ResultBox } from "@/components/result-box";
import { retireProcedure } from "./actions";

export function RetireForm({
  org,
  procedure,
}: {
  org: string;
  procedure: string;
}) {
  const [result, action, pending] = useActionState(retireProcedure, null);
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="cursor-pointer font-medium text-brand underline"
      >
        Tag ud af brug
      </button>
    );
  }
  return (
    <form action={action}>
      <input type="hidden" name="org" value={org} />
      <input type="hidden" name="procedure" value={procedure} />
      <p>
        Proceduren bliver ikke længere brugt. Du kan tage den i brug igen ved at
        uploade filen.
      </p>
      <div className="mt-3 flex gap-3">
        <button
          disabled={pending}
          className="cursor-pointer rounded-lg bg-brand px-4 py-2 font-bold text-white hover:bg-ink disabled:opacity-60"
        >
          {pending ? "Vent..." : "Tag ud af brug"}
        </button>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          className="cursor-pointer rounded-lg border border-brand bg-white px-4 py-2 font-bold text-brand"
        >
          Fortryd
        </button>
      </div>
      <ResultBox result={result} />
    </form>
  );
}
