// Fil: app/layout.tsx
// Status: OPDATERET (kan installeres som app)
// Fælles ramme for alle sider: sprog, skrift, top og bund.
// Navnet "Værktøjer" er midlertidigt og ændres i SITE_NAME.
// Siden er skjult for Google (robots), indtil den er klar til lancering.

import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "@fontsource-variable/atkinson-hyperlegible-next";
import { Pwa } from "@/components/pwa";
import { APP_NAME } from "@/lib/app-name";
import "./globals.css";

const SITE_NAME = "Værktøjer";

export const metadata: Metadata = {
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  description: "Små digitale værktøjer, der gør arbejdsdagen lettere.",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="da">
      <body className="flex min-h-dvh flex-col bg-paper font-sans text-lg text-ink antialiased">
        <Pwa />
        <header className="border-b border-line bg-white">
          <div className="mx-auto flex w-full max-w-3xl items-center justify-between px-5">
            <Link href="/" className="py-4 text-xl font-bold">
              {SITE_NAME}
            </Link>
            <Link href="/konto" className="py-4 font-medium text-brand underline">
              Min konto
            </Link>
          </div>
        </header>
        <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-10 sm:py-16">
          {children}
        </main>
      </body>
    </html>
  );
}
