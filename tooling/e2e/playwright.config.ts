import { defineConfig } from "@playwright/test";
import { APPS } from "./tests/apps";

export default defineConfig({
  testDir: "./tests",
  outputDir: "../../test-results",
  reporter: [["list"], ["html", { outputFolder: "../../playwright-report", open: "never" }]],
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  use: { video: "on", trace: "retain-on-failure" },
  // Serves the production builds from `turbo run build` (see `pnpm test:e2e`).
  webServer: APPS.map((app) => ({
    command: `pnpm --filter ${app.pkg} run start`,
    url: `http://localhost:${app.port}`,
    reuseExistingServer: false,
    timeout: 120_000,
  })),
});
