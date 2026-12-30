// Fil: app/procedurehjaelper/[org]/page.tsx
// Status: OPDATERET (upload af mange filer, søgning og sider)
// Lederens procedurer: upload, søg på navn og åbn en procedure.

import type { Metadata } from "next";
import Link from "next/link";
import { inputClass } from "@/components/input-class";
import { requireLeader } from "@/lib/require-leader";
import { UploadForm } from "./upload-form";

export const metadata: Metadata = { title: "Procedurer" };

const PAGE_SIZE = 50;

type Row = { id: string; procedures: { title: string } };

export default async function ProceduresPage({
  params,
  searchParams,
}: {
  params: Promise<{ org: string }>;
  searchParams: Promise<{ q?: string | string[]; side?: string | string[] }>;
}) {
  const { org } = await params;
  const { supabase, workplace } = await requireLeader(org);
  const query = await searchParams;
  const search = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const page = Math.max(1, Math.min(1000, Math.trunc(Number(query.side)) || 1));

  let request = supabase
    .from("procedure_versions")
    .select("id, procedures!inner(title)", { count: "exact" })
    .eq("organization_id", org)
    .eq("status", "approved");
  if (search) {
    // % _ og \ har en særlig betydning i søgningen og skal læses som tegn.
    const literal = search.replace(/[\\%_]/g, "\\$&");
    request = request.ilike("procedures.title", `%${literal}%`);
  }
  const { data, error, count } = await request
    .order("procedures(title)")
    .order("id")
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1)
    .returns<Row[]>();
  // PGRST103: der er bladret længere, end der er procedurer.
  if (error && error.code !== "PGRST103") throw new Error(error.message);

  const rows = data ?? [];
  const total = count ?? 0;
  const link = (to: number) =>
    `/procedurehjaelper/${org}?${new URLSearchParams({
      ...(search ? { q: search } : {}),
      side: String(to),
    })}`;

  return (
    <>
      <h1 className="text-4xl font-bold">Procedurer</h1>
      <p className="mt-3 mb-8 text-muted">{workplace}</p>

      <UploadForm org={org} />

      <h2 className="mt-12 text-2xl font-bold">
        I brug ({total.toLocaleString("da-DK")})
      </h2>
      <form className="mt-4 flex items-end gap-3">
        <label className="flex-1 font-medium">
          Søg på navn
          <input
            key={search}
            name="q"
            type="search"
            defaultValue={search}
            className={inputClass}
          />
        </label>
        <button className="cursor-pointer rounded-lg border border-brand bg-white px-5 py-3 font-bold text-brand">
          Søg
        </button>
      </form>

      {rows.length === 0 ? (
        <p className="mt-5 text-muted">
          {search ? "Ingen procedurer med det navn." : "Der er ingen her endnu."}
        </p>
      ) : (
        <ul className="mt-5 divide-y divide-line rounded-lg border border-line bg-white">
          {rows.map((row) => (
            <li key={row.id}>
              <Link
                href={`/procedurehjaelper/${org}/${row.id}`}
                className="block px-6 py-4 break-words text-brand underline"
              >
                {row.procedures.title}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {(page > 1 || total > page * PAGE_SIZE) && (
        <nav aria-label="Sider" className="mt-5 flex justify-between">
          {page > 1 ? (
            <Link href={link(page - 1)} className="text-brand underline">
              Forrige
            </Link>
          ) : (
            <span />
          )}
          {total > page * PAGE_SIZE && (
            <Link href={link(page + 1)} className="text-brand underline">
              Næste
            </Link>
          )}
        </nav>
      )}
    </>
  );
}
