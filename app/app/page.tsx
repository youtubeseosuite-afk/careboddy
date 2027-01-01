// Fil: app/app/page.tsx
// Status: NY
// "Hent appen". Kræver ikke login, så lederen kan sende linket til alle.

import type { Metadata } from "next";
import { InstallApp } from "@/components/install-app";
import { APP_NAME } from "@/lib/app-name";

export const metadata: Metadata = { title: "Hent appen" };

export default function AppPage() {
  return (
    <div className="max-w-md">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/icons/app-192.png"
        alt=""
        width={80}
        height={80}
        className="rounded-2xl"
      />
      <h1 className="mt-5 text-4xl font-bold">Hent {APP_NAME}</h1>
      <p className="mt-3 text-muted">
        Læg appen på telefonen, så er den lige ved hånden. Ledere og medarbejdere
        bruger den samme app og det samme login som her på siden.
      </p>
      <div className="mt-8 rounded-lg border border-line bg-white p-6">
        <InstallApp name={APP_NAME} />
      </div>
    </div>
  );
}
