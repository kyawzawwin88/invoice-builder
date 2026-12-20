import { KINDS, records } from "./records";

const mocks = vi.hoisted(() => ({ get: vi.fn(), created: [] as unknown[][] }));

vi.mock("@invoice-builder/nextjs-workspace", () => ({
  createWorkspaceServices: () => ({ getCustomerService: async () => ({ get: mocks.get }) }),
}));
vi.mock("@invoice-builder/nextjs-customer-records", async (importActual) => ({
  ...(await importActual<object>()),
  createCustomerRecords: (...args: unknown[]) => {
    mocks.created.push(args);
    return { owns: args[2] };
  },
}));

describe("subcontractors customer records", () => {
  it("tracks this app's kinds on this app's id", () => {
    expect(mocks.created[0].slice(0, 2)).toEqual(["subcontractors", KINDS]);
    expect(KINDS.map(({ kind }) => kind)).toEqual(["contract", "project"]);
    expect(records).toBeDefined();
  });

  it("counts a customer only when the owner has it", async () => {
    const owns = (records as unknown as { owns: (o: string, c: string) => Promise<boolean> }).owns;
    mocks.get.mockResolvedValueOnce({ name: "A" }).mockResolvedValueOnce(null);
    expect(await owns("u1", "c1")).toBe(true);
    expect(await owns("u1", "c2")).toBe(false);
    expect(mocks.get).toHaveBeenCalledWith("u1", "c1");
  });
});
