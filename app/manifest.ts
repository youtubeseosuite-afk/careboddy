// Fil: app/manifest.ts
// Status: NY
// Fortæller telefonen, hvad appen hedder, hvilket ikon den har, og hvor den åbner.

import type { MetadataRoute } from "next";
import { APP_NAME } from "@/lib/app-name";

export default function manifest(): MetadataRoute.Manifest {
  return {
    // "id" må ikke ændres. Ellers tror telefonen, at det er en ny app.
    id: "/procedurehjaelper",
    name: APP_NAME,
    short_name: APP_NAME,
    description: "Hjælp til arbejdspladsens egne procedurer.",
    lang: "da",
    start_url: "/procedurehjaelper",
    scope: "/",
    display: "standalone",
    background_color: "#f3f7f8",
    theme_color: "#ffffff",
    icons: [
      { src: "/icons/app-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/app-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/app-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
