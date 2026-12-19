const createAuthProxy = vi.hoisted(() => vi.fn(() => "gate"));

vi.mock("@invoice-builder/nextjs-auth/proxy", () => ({ createAuthProxy }));

it("wires the shared login gate and excludes static assets from the matcher", async () => {
  const { proxy, config } = await import("./proxy");
  expect(proxy).toBe("gate");
  const [pattern] = config.matcher;
  expect(new RegExp(`^${pattern}$`).test("/customers/new")).toBe(true);
  expect(new RegExp(`^${pattern}$`).test("/favicon.ico")).toBe(false);
  expect(new RegExp(`^${pattern}$`).test("/_next/static/a.js")).toBe(false);
});
