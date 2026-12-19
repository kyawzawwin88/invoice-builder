import { loadRootEnv } from "@invoice-builder/nextjs-auth/env";
import type { NextConfig } from "next";

loadRootEnv(import.meta.dirname);

const nextConfig: NextConfig = {
  transpilePackages: ["@invoice-builder/nextjs-app-shell", "@invoice-builder/nextjs-auth"],
};

export default nextConfig;
