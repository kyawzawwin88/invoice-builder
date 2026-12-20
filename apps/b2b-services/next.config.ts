import { loadRootEnv } from "@invoice-builder/nextjs-auth/env";
import type { NextConfig } from "next";

loadRootEnv(import.meta.dirname);

const nextConfig: NextConfig = {
  transpilePackages: [
    "@invoice-builder/nextjs-app-shell",
    "@invoice-builder/nextjs-auth",
    "@invoice-builder/nextjs-customer",
    "@invoice-builder/nextjs-customer-records",
    "@invoice-builder/nextjs-invoice",
    "@invoice-builder/nextjs-notification",
    "@invoice-builder/nextjs-statement",
    "@invoice-builder/nextjs-workspace",
  ],
};

export default nextConfig;
