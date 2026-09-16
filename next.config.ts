import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Dev server is reached through Nginx Proxy Manager at
  // checkped.meawsnowball.org, a different origin than the dev server's
  // own localhost/LAN-IP address. Without this, Next.js blocks the HMR
  // dev-resource requests from that origin — which breaks client-side JS
  // hydration entirely on the proxied domain, so every "use client"
  // interaction (the profile sheet toggle, etc.) silently does nothing
  // while server-rendered links/forms still work. Dev-only; irrelevant
  // once this runs as a production build.
  allowedDevOrigins: ["checkped.meawsnowball.org"],
  experimental: {
    serverActions: {
      // Default 1MB is too small for board file uploads (spec 2.6:
      // Excel/CSV/PDF). Leave headroom over the actual file size limit
      // enforced in the upload action for multipart overhead.
      bodySizeLimit: "15mb",
    },
  },
};

export default nextConfig;
