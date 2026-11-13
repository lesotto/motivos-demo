import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      { source: "/sign-up", destination: "/sign-in", permanent: true },
      { source: "/sign-up/:path*", destination: "/sign-in", permanent: true },
    ];
  },
  env: {
    // Demo build: mock endpoints run in the browser; no admin token exists.
    MOCK_ADMIN_TOKEN: "demo",
  },
};

export default nextConfig;
