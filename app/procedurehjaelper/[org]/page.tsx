// Fil: app/procedurehjaelper/[org]/page.tsx
// Status: NY
// Lederens liste over procedurer og upload af en ny.

import type { Metadata } from "next";
import Link from "next/link";
import { requireLeader } from "@/lib/require-leader";
import { UploadForm } from "./forms";

export const metadata: Metadata = { title: "Procedurer" };

type Version = { id: string; version: number; status: string };
type Procedure = { id: string; title: string; procedure_versions: Version[] };

const statusNames: Record<string, string> = {
  draft: "Kladde, ikke godkendt",
  approved: "Godkendt",
  archived: "Ude af brug",
};

export default async function ProceduresPage({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;
  const { supabase, workplace } = await requireLeader(org);

  const { data, error } = await supabase
    .from("procedures")
    .select("id, title, procedure_versions(id, version, status)")
    .eq("organization_id", org)
    .order("title")
    .returns<Procedure[]>();
  if (error) throw new Error(error.message);

  return (
    <>
      <h1 className="text-4xl font-bold">Procedurer</h1>
      <p className="mt-3 mb-8 text-muted">{workplace}</p>

      <UploadForm org={org} />

      <h2 className="mt-12 text-2xl font-bold">Jeres procedurer</h2>
      {data.length === 0 ? (
        <p className="mt-3 text-muted">I har ikke uploadet nogen endnu.</p>
      ) : (
        <ul className="mt-5 divide-y divide-line rounded-lg border border-line bg-white">
          {data.map((procedure) => (
            <li key={procedure.id} className="px-6 py-4">
              <p className="font-bold">{procedure.title}</p>
              {procedure.procedure_versions
                .filter((v) => v.status !== "archived")
                .sort((a, b) => b.version - a.version)
                .map((v) => (
                  <p key={v.id} className="mt-1">
                    <Link
                      href={`/procedurehjaelper/${org}/${v.id}`}
                      className="text-brand underline"
                    >
                      Version {v.version}
                    </Link>{" "}
                    <span className="text-muted">{statusNames[v.status]}</span>
                  </p>
                ))}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
