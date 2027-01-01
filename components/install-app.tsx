// Fil: components/install-app.tsx
// Status: NY
// Knap eller vejledning til at installere appen, alt efter telefonen.

"use client";

import { useSyncExternalStore, useState } from "react";

type InstallPrompt = Event & {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

declare global {
  interface Window {
    installPrompt?: InstallPrompt;
  }
}

type Mode = "loading" | "installed" | "button" | "ios" | "manual";

function readMode(): Mode {
  if (matchMedia("(display-mode: standalone)").matches) return "installed";
  if (window.installPrompt) return "button";
  // En iPad siger, at den er en Mac, men den har touch.
  const ios =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);
  return ios ? "ios" : "manual";
}

function subscribe(update: () => void) {
  window.addEventListener("installprompt", update);
  return () => window.removeEventListener("installprompt", update);
}

const Steps = ({ children }: { children: React.ReactNode }) => (
  <ol className="list-decimal space-y-3 pl-6">{children}</ol>
);

export function InstallApp({ name }: { name: string }) {
  const mode = useSyncExternalStore<Mode>(subscribe, readMode, () => "loading");
  const [done, setDone] = useState(false);

  async function install() {
    const prompt = window.installPrompt;
    if (!prompt) return;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    // Beskeden fra browseren kan kun bruges én gang.
    window.installPrompt = undefined;
    if (outcome === "accepted") setDone(true);
    else window.dispatchEvent(new Event("installprompt"));
  }

  if (mode === "loading") return <p className="text-muted">Vent lidt...</p>;
  if (done) return <p role="status">{name} bliver nu lagt på din enhed.</p>;
  if (mode === "installed") return <p>Du bruger allerede appen.</p>;
  if (mode === "button") {
    return (
      <button
        type="button"
        onClick={install}
        className="w-full cursor-pointer rounded-lg bg-brand px-5 py-3 font-bold text-white hover:bg-ink"
      >
        Installér {name}
      </button>
    );
  }
  if (mode === "ios") {
    return (
      <>
        <Steps>
          <li>Åbn denne side i Safari.</li>
          <li>
            Tryk på del-knappen, en firkant med en pil op. Kan du ikke se den, så
            tryk først på de tre prikker.
          </li>
          <li>Rul ned, og tryk på “Føj til hjemmeskærm”.</li>
          <li>Tryk på “Tilføj”.</li>
        </Steps>
        <p className="mt-4 text-muted">
          Første gang du åbner appen, skal du logge ind igen.
        </p>
      </>
    );
  }
  return (
    <Steps>
      <li>Åbn denne side i Chrome.</li>
      <li>Tryk på de tre prikker øverst til højre.</li>
      <li>
        Tryk på “Installér app” eller “Føj til startskærm”. På en computer kan
        det ligge under “Cast, gem og del”.
      </li>
    </Steps>
  );
}
