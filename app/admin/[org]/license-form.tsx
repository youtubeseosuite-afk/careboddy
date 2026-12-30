// Fil: app/admin/[org]/license-form.tsx
// Status: OPDATERET (kun import ændret)
// Formular til licens og betaling på virksomhedens side.

"use client";

import { startTransition, useActionState } from "react";
import { inputClass } from "@/components/input-class";
import { ResultBox } from "@/components/result-box";
import { statusNames, type License } from "@/lib/license";
import { updateLicense } from "./actions";

export function LicenseForm({ org, license }: { org: string; license: License }) {
  const [result, action, pending] = useActionState(updateLicense, null);
  const steps = Math.max(10, license.seat_limit / 10);

  return (
    <form
      // Ikke action={...}: så nulstiller React felterne til de gamle værdier.
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => action(data));
      }}
      className="rounded-lg border border-line bg-white p-6"
    >
      <h2 className="text-2xl font-bold">Ret licens og betaling</h2>
      <input type="hidden" name="org" value={org} />
      <div className="mt-5 space-y-5">
        <label className="block font-medium">
          Betalt til og med
          <input
            name="paidUntil"
            type="date"
            defaultValue={license.paid_until ?? ""}
            className={inputClass}
          />
        </label>
        <label className="block font-medium">
          Antal brugere
          <select
            name="seats"
            defaultValue={String(license.seat_limit)}
            className={inputClass}
          >
            {Array.from({ length: steps }, (_, i) => (i + 1) * 10).map((max) => (
              <option key={max} value={max}>
                {max - 9}-{max} brugere
              </option>
            ))}
          </select>
        </label>
        <label className="block font-medium">
          Status
          <select
            name="status"
            defaultValue={license.status}
            className={inputClass}
          >
            {Object.entries(statusNames).map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <button
          disabled={pending}
          className="w-full cursor-pointer rounded-lg bg-brand px-5 py-3 font-bold text-white hover:bg-ink disabled:cursor-wait disabled:opacity-60"
        >
          {pending ? "Gemmer..." : "Gem"}
        </button>
      </div>
      <ResultBox result={result} />
    </form>
  );
}
