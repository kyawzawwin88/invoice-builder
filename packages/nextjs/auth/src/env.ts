import { resolve } from "node:path";
import { loadEnvConfig } from "@next/env";

/**
 * Loads the repository-root `.env*` files for an app under `apps/<app>`.
 * Precedence: process env, then the app's own `.env*`, then the root files.
 */
export function loadRootEnv(appDir: string): void {
  const withAppLevel = { ...process.env };
  loadEnvConfig(resolve(appDir, "../.."), process.env.NODE_ENV !== "production", undefined, true);
  Object.assign(process.env, withAppLevel);
}
