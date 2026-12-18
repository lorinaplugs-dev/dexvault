import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static export: produces ./out, deployable to Cloudflare Pages (or any static host)
  // with no server adapter. Campaign detail uses /campaign?id=... so user-created
  // campaigns work without dynamic server routes.
  output: "export",
  images: { unoptimized: true },
  trailingSlash: true,
};

export default nextConfig;
