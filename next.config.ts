// Fil: next.config.ts
// Status: OPDATERET (telefonen henter altid den nyeste sw.js)
// Tillader upload af filer. Vercel tager højst 4,5 MB, så grænsen er lige under.

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: { serverActions: { bodySizeLimit: "4.4mb" } },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [{ key: "Cache-Control", value: "no-cache" }],
      },
    ];
  },
};

export default nextConfig;
