import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@invoice-builder/nextjs-app-shell", "@invoice-builder/nextjs-auth"],
};

export default nextConfig;
