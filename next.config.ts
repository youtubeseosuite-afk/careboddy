// Fil: next.config.ts
// Status: NY
// Tillader upload af filer. Vercel tager højst 4,5 MB, så grænsen er lige under.

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: { serverActions: { bodySizeLimit: "4.4mb" } },
};

export default nextConfig;
