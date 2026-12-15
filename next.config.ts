import type { NextConfig } from "next";

// Cache Components is intentionally off: every page in this app is
// per-user, per-tenant and read through Supabase RLS, so we render
// dynamically on each request (see docs/ARCHITECTURE.md §4).
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    serverActions: { bodySizeLimit: "10mb" },
  },
};

export default nextConfig;
