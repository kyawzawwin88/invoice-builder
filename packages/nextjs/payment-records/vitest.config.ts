import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "jsdom",
    globals: true,
    // Every service test boots its own mongod; unbounded workers starve startup under CPU load.
    maxWorkers: 4,
    server: { deps: { inline: ["@liqui-design/glass"] } },
    setupFiles: ["@invoice-builder/nextjs-app-shell/vitest-setup"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.{ts,tsx}", "src/**/*-support.tsx"],
      thresholds: { lines: 100, branches: 100, functions: 100, statements: 100 },
    },
  },
});
