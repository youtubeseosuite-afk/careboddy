// Fil: components/result-box.tsx
// Status: OPDATERET (udseende for felter flyttet til input-class.ts)
// Viser svaret fra en formular og eventuelt et link, der kan kopieres.

"use client";

import { useState } from "react";
import { inputClass } from "@/components/input-class";
import type { Result } from "@/lib/password-link";

export function ResultBox({ result }: { result: Result }) {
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
