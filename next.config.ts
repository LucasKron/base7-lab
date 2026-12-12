import type { NextConfig } from "next";
import { backendURL } from "./src/editorial/backend";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: { unoptimized: true },
  poweredByHeader: false,
  experimental: { proxyClientMaxBodySize: "26mb" },
  async rewrites() {
    return [{ source: "/api/:path*", destination: backendURL() + "/api/:path*" }];
  },
};

export default nextConfig;
