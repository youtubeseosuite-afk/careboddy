// Fil: components/pwa.tsx
// Status: NY
// Gør siden klar til at blive installeret som app. Ligger i den fælles ramme.

"use client";

import { useEffect } from "react";

// Browseren giver kun besked én gang om, at appen kan installeres, og det kan
// ske, før siden er færdig. Derfor gemmes beskeden, til knappen skal bruge den.
const capture = `addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.installPrompt=e;dispatchEvent(new Event("installprompt"))});`;

export function Pwa() {
  useEffect(() => {
    navigator.serviceWorker?.register("/sw.js").catch((error) => {
      console.error("Appen kunne ikke gøres klar:", error);
    });
  }, []);

  return <script dangerouslySetInnerHTML={{ __html: capture }} />;
}
