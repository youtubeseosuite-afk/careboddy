// Fil: app/admin/[org]/page.tsx
// Status: NY
// Én virksomhed: betaling, brugere, AI-forbrug pr. måned og licens.
// Kun for administratorer.

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { payment, statusNames, type License } from "@/lib/license";
import { requireAdmin } from "@/lib/require-admin";
import { LicenseForm } from "./license-form";

export const metadata: Metadata = { title: "Virksomhed" };

type Workplace = {
  name: string;
  licenses: License | null;
  members: { role: string; active: boolean }[];
};

type Usage = {
  month: string;
  calls: number;
  input_tokens: number;
  output_tokens: number;
};

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const number = (value: number) => value.toLocaleString("da-DK");
const monthName = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString("da-DK", {
    timeZone: "UTC",
    month: "short",
    year: "numeric",
  });

function Stat({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail?: string;
}) {
  return (
    <div className="px-6 py-4">
      <dt className="text-muted">{label}</dt>
      <dd className="text-2xl font-bold">{value}</dd>
      {detail && <dd className="text-muted">{detail}</dd>}
    </div>
  );
}

export default async function WorkplacePage({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const supabase = await requireAdmin();
  const { org } = await params;
  if (!UUID.test(org)) notFound();

  const [workplace, usage] = await Promise.all([
    supabase
      .from("organizations")
      .select("name, licenses(seat_limit, status, paid_until), members(role, active)")
      .eq("id", org)
      .maybeSingle<Workplace>(),
    supabase
      .from("ai_usage_monthly")
      .select("month, calls, input_tokens, output_tokens")
      .eq("organization_id", org)
      .order("month", { ascending: false })
      .limit(12)
      .returns<Usage[]>(),
  ]);
  const failed = workplace.error ?? usage.error;
  if (failed) throw new Error(failed.message);
  if (!workplace.data) notFound();

  const { name, licenses: license, members } = workplace.data;
  const active = members.filter((m) => m.active);
  const leaders = active.filter((m) => m.role === "leader").length;
  const months = usage.data ?? [];
  const thisMonth = new Date()
    .toLocaleDateString("sv-SE", { timeZone: "Europe/Copenhagen" })
    .slice(0, 7);
  const current = months.find((m) => m.month === thisMonth);
  const tokens = (m?: Usage) => (m ? m.input_tokens + m.output_tokens : 0);

  return (
    <>
      <Link href="/admin" className="text-brand underline">
        Alle arbejdspladser
      </Link>
      <h1 className="mt-4 text-4xl font-bold">{name}</h1>

      <dl className="mt-8 divide-y divide-line rounded-lg border border-line bg-white">
        <Stat
          label="Betaling"
          value={payment(license).text}
          detail={`Status: ${license ? statusNames[license.status] : "Ingen licens"}`}
        />
        <Stat
          label="Brugere"
          value={`${active.length} af ${license?.seat_limit ?? 0}`}
          detail={`Ledere: ${leaders}. Medarbejdere: ${active.length - leaders}. Slået fra: ${members.length - active.length}.`}
        />
        <Stat
          label="Tokens denne måned"
          value={number(tokens(current))}
          detail={`AI-kald: ${number(current?.calls ?? 0)}`}
        />
      </dl>

      {months.length > 0 && (
        <>
          <h2 className="mt-12 text-2xl font-bold">Tokens pr. måned</h2>
          <div className="mt-5 overflow-x-auto rounded-lg border border-line bg-white">
            <table className="w-full text-right text-base tabular-nums">
              <thead className="text-muted">
                <tr>
                  <th className="px-3 py-3 text-left font-medium">Måned</th>
                  <th className="px-3 py-3 font-medium">Ind</th>
                  <th className="px-3 py-3 font-medium">Ud</th>
                  <th className="px-3 py-3 font-medium">I alt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line border-t border-line">
                {months.map((m) => (
                  <tr key={m.month}>
                    <td className="px-3 py-3 text-left">{monthName(m.month)}</td>
                    <td className="px-3 py-3">{number(m.input_tokens)}</td>
                    <td className="px-3 py-3">{number(m.output_tokens)}</td>
                    <td className="px-3 py-3 font-bold">{number(tokens(m))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {license && (
        <div className="mt-12">
          <LicenseForm org={org} license={license} />
        </div>
      )}
    </>
  );
}
