// Fil: app/brugere/[org]/forms.tsx
// Status: OPDATERET (kun import ændret)
// Lederens formularer: tilføj bruger, slå til og fra, nyt link.

"use client";

import { useActionState } from "react";
import { inputClass } from "@/components/input-class";
import { ResultBox } from "@/components/result-box";
import { addMember, newMemberLink, setActive } from "./actions";

const linkButton =
  "cursor-pointer font-medium text-brand underline disabled:opacity-60";

export function AddMemberForm({ org }: { org: string }) {
  const [result, action, pending] = useActionState(addMember, null);

  return (
    <form action={action} className="rounded-lg border border-line bg-white p-6">
      <h2 className="text-2xl font-bold">Tilføj bruger</h2>
      <input type="hidden" name="org" value={org} />
      <div className="mt-5 space-y-5">
        <label className="block font-medium">
          Navn
          <input name="name" required className={inputClass} />
        </label>
        <label className="block font-medium">
          E-mail
          <input name="email" type="email" required className={inputClass} />
        </label>
        <label className="block font-medium">
          Rolle
          <select name="role" defaultValue="employee" className={inputClass}>
            <option value="employee">Medarbejder</option>
            <option value="leader">Leder</option>
          </select>
        </label>
        <button
          disabled={pending}
          className="w-full cursor-pointer rounded-lg bg-brand px-5 py-3 font-bold text-white hover:bg-ink disabled:cursor-wait disabled:opacity-60"
        >
          {pending ? "Tilføjer..." : "Tilføj bruger"}
        </button>
      </div>
      <ResultBox result={result} />
    </form>
  );
}

export function ActiveForm({
  org,
  userId,
  active,
}: {
  org: string;
  userId: string;
  active: boolean;
}) {
  const [result, action, pending] = useActionState(setActive, null);

  return (
    <form action={action}>
      <input type="hidden" name="org" value={org} />
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="active" value={String(!active)} />
      <button disabled={pending} className={linkButton}>
        {active ? "Slå fra" : "Slå til igen"}
      </button>
      <ResultBox result={result} />
    </form>
  );
}

export function MemberLinkForm({ org, userId }: { org: string; userId: string }) {
  const [result, action, pending] = useActionState(newMemberLink, null);

  return (
    <form action={action}>
      <input type="hidden" name="org" value={org} />
      <input type="hidden" name="userId" value={userId} />
      <button disabled={pending} className={linkButton}>
        {pending ? "Laver link..." : "Nyt link til adgangskode"}
      </button>
      <ResultBox result={result} />
    </form>
  );
}
