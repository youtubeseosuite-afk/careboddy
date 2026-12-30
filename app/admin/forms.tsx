// Fil: app/admin/forms.tsx
// Status: NY
// Formularer på administratorsiden: opret arbejdsplads og lav nyt link.

"use client";

import { useActionState, useState } from "react";
import { createWorkplace, newPasswordLink, type Result } from "./actions";

const inputClass =
  "mt-1 block w-full rounded-lg border border-muted bg-white px-4 py-3";

function ResultBox({ result }: { result: Result }) {
  const [copied, setCopied] = useState<string>();
  if (!result) return null;
  const { link } = result;

  return (
    <div
      role="status"
      className={`mt-5 rounded-lg px-4 py-3 ${result.ok ? "border border-brand bg-paper" : "bg-notice"}`}
    >
      <p>{result.message}</p>
      {link && (
        <>
          <input
            readOnly
            aria-label="Link til at vælge adgangskode"
            value={link}
            onFocus={(event) => event.target.select()}
            className={inputClass}
          />
          <button
            type="button"
            onClick={() =>
              navigator.clipboard.writeText(link).then(
                () => setCopied(link),
                () => setCopied(undefined),
              )
            }
            className="mt-3 cursor-pointer rounded-lg border border-brand bg-white px-4 py-2 font-bold text-brand"
          >
            {copied === link ? "Kopieret" : "Kopiér link"}
          </button>
          <p className="mt-3 text-base text-muted">
            Send det kun til personen selv. Det virker én gang og udløber.
          </p>
        </>
      )}
    </div>
  );
}

export function CreateWorkplaceForm() {
  const [result, action, pending] = useActionState(createWorkplace, null);

  return (
    <form action={action} className="rounded-lg border border-line bg-white p-6">
      <h2 className="text-2xl font-bold">Opret arbejdsplads</h2>
      <div className="mt-5 space-y-5">
        <label className="block font-medium">
          Arbejdspladsens navn
          <input name="name" required className={inputClass} />
        </label>
        <label className="block font-medium">
          Antal brugere
          <select name="seats" defaultValue="10" className={inputClass}>
            {Array.from({ length: 10 }, (_, i) => (i + 1) * 10).map((max) => (
              <option key={max} value={max}>
                {max - 9}-{max} brugere
              </option>
            ))}
          </select>
        </label>
        <label className="block font-medium">
          Lederens navn
          <input name="leaderName" required className={inputClass} />
        </label>
        <label className="block font-medium">
          Lederens e-mail
          <input name="email" type="email" required className={inputClass} />
        </label>
        <button
          disabled={pending}
          className="w-full cursor-pointer rounded-lg bg-brand px-5 py-3 font-bold text-white hover:bg-ink disabled:cursor-wait disabled:opacity-60"
        >
          {pending ? "Opretter..." : "Opret arbejdsplads"}
        </button>
      </div>
      <ResultBox result={result} />
    </form>
  );
}

export function NewLinkForm({ userId }: { userId: string }) {
  const [result, action, pending] = useActionState(newPasswordLink, null);

  return (
    <form action={action}>
      <input type="hidden" name="userId" value={userId} />
      <button
        disabled={pending}
        className="mt-2 cursor-pointer font-medium text-brand underline disabled:opacity-60"
      >
        {pending ? "Laver link..." : "Lav nyt link til adgangskode"}
      </button>
      <ResultBox result={result} />
    </form>
  );
}
