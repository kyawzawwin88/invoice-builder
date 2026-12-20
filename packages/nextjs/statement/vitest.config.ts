import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    setupFiles: ["@invoice-builder/nextjs-app-shell/vitest-setup"],
    server: { deps: { inline: ["@liqui-design/glass"] } },
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.{ts,tsx}"],
      thresholds: { lines: 100, branches: 100, functions: 100, statements: 100 },
    },
  },
});
