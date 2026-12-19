import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const loadRootEnv = vi.hoisted(() => vi.fn());

vi.mock("@invoice-builder/nextjs-auth/env", () => ({ loadRootEnv }));

it("loads the repository-root .env for this app", async () => {
  const { default: config } = await import("./next.config");
  expect(loadRootEnv).toHaveBeenCalledWith(dirname(fileURLToPath(import.meta.url)));
  expect(config.transpilePackages).toContain("@invoice-builder/nextjs-auth");
});
