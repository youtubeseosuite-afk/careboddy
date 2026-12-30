// Fil: app/procedurehjaelper/[org]/[version]/page.tsx
// Status: NY
// Én version af en procedure, delt op i punkter med den originale tekst.

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isUuid, requireLeader } from "@/lib/require-leader";
import { DeleteDraftForm } from "../forms";

export const metadata: Metadata = { title: "Procedure" };

type Version = {
  version: number;
  status: string;
  source_filename: string;
  created_at: string;
  procedures: { title: string } | null;
  procedure_points: {
    id: string;
    position: number;
    heading: string;
    original_text: string;
  }[];
};

export default async function VersionPage({
  params,
}: {
  params: Promise<{ org: string; version: string }>;
}) {
  const { org, version: id } = await params;
  const { supabase } = await requireLeader(org);
  if (!isUuid(id)) notFound();

  const { data, error } = await supabase
    .from("procedure_versions")
    .select(
      "version, status, source_filename, created_at, procedures(title), procedure_points(id, position, heading, original_text)",
    )
    .eq("id", id)
    .eq("organization_id", org)
    .maybeSingle<Version>();
  if (error) throw new Error(error.message);
  if (!data) notFound();

  const points = data.procedure_points.sort((a, b) => a.position - b.position);
  const draft = data.status === "draft";
  const pdfTable =
    data.source_filename.toLowerCase().endsWith(".pdf") &&
    points.some((p) => p.original_text.includes(" | "));

  return (
    <>
      <Link
        href={`/procedurehjaelper/${org}`}
        className="text-brand underline"
      >
        Alle procedurer
      </Link>
      <h1 className="mt-4 text-4xl font-bold">{data.procedures?.title}</h1>
      <p className="mt-3 text-muted">
        Version {data.version} fra {data.source_filename}, uploadet{" "}
        {new Date(data.created_at).toLocaleDateString("da-DK", {
          timeZone: "Europe/Copenhagen",
        })}
      </p>

      {draft && (
        <p className="mt-6 rounded-lg bg-notice px-4 py-3">
          Det er en kladde. Medarbejderne kan ikke se den. Tjek, at al tekst er
          kommet med fra filen.
          {pdfTable &&
            " Filen har en tabel, og tomme felter i en PDF kan ikke ses. Upload den som Word, hvis du har den."}
        </p>
      )}

      <ol className="mt-8 space-y-4">
        {points.map((point) => (
          <li
            key={point.id}
            className="rounded-lg border border-line bg-white p-6"
          >
            <h2 className="text-xl font-bold">
              Punkt {point.position}: {point.heading}
            </h2>
            <p className="mt-3 break-words whitespace-pre-line">
              {point.original_text}
            </p>
          </li>
        ))}
      </ol>

      {draft && (
        <div className="mt-8">
          <DeleteDraftForm org={org} version={id} />
        </div>
      )}
    </>
  );
}
