// Fil: app/procedurehjaelper/[org]/forms.tsx
// Status: NY
// Formularer til at uploade en procedure og slette en kladde.

"use client";

import { startTransition, useActionState, useState } from "react";
import { inputClass, ResultBox } from "@/components/result-box";
import { deleteDraft, uploadProcedure } from "./actions";

const MAX_FILE = 4 * 1024 * 1024;

export function UploadForm({ org }: { org: string }) {
  const [result, action, pending] = useActionState(uploadProcedure, null);
  const [tooBig, setTooBig] = useState(false);

  return (
    <form
      // Ikke action={...}: så ville felterne blive tømt, når noget går galt.
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const file = data.get("file");
        const big = file instanceof File && file.size > MAX_FILE;
        setTooBig(big);
        if (!big) startTransition(() => action(data));
      }}
      className="rounded-lg border border-line bg-white p-6"
    >
      <h2 className="text-2xl font-bold">Upload procedure</h2>
      <input type="hidden" name="org" value={org} />
      <div className="mt-5 space-y-5">
        <label className="block font-medium">
          Procedurens navn
          <input name="title" required maxLength={200} className={inputClass} />
        </label>
        <label className="block font-medium">
          Fil (PDF eller Word)
          <input
            name="file"
            type="file"
            required
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className={inputClass}
          />
        </label>
        <p className="text-muted">
          Højst 4 MB. Der må ikke stå navne eller andre oplysninger om borgere i
          filen.
        </p>
        <button
          disabled={pending}
          className="w-full cursor-pointer rounded-lg bg-brand px-5 py-3 font-bold text-white hover:bg-ink disabled:cursor-wait disabled:opacity-60"
        >
          {pending ? "Læser filen..." : "Upload"}
        </button>
      </div>
      <ResultBox
        result={
          tooBig
            ? { ok: false, message: "Filen er for stor. Den må højst fylde 4 MB." }
            : result
        }
      />
    </form>
  );
}

export function DeleteDraftForm({
  org,
  version,
}: {
  org: string;
  version: string;
}) {
  const [result, action, pending] = useActionState(deleteDraft, null);
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="cursor-pointer font-medium text-brand underline"
      >
        Slet kladden
      </button>
    );
  }
  return (
    <form action={action}>
      <input type="hidden" name="org" value={org} />
      <input type="hidden" name="version" value={version} />
      <p>Kladden bliver slettet helt. Vil du det?</p>
      <div className="mt-3 flex gap-3">
        <button
          disabled={pending}
          className="cursor-pointer rounded-lg bg-brand px-4 py-2 font-bold text-white hover:bg-ink disabled:opacity-60"
        >
          {pending ? "Sletter..." : "Ja, slet"}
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
