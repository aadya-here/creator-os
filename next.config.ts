import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // kolabo.in/@name is the public portfolio
  async rewrites() {
    return [{ source: "/@:slug", destination: "/p/:slug" }];
  },
};

export default nextConfig;
