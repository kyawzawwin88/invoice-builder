// @vitest-environment node
import { person, plans, setupWorkspaces } from "./plan-test-support";
import { createCustomerService } from "./service";
import { customerInput as input } from "./test-support";

const { workspace } = setupWorkspaces("customer_plan_limit_import_test");

describe("active customer limit on CSV import", () => {
  const rows = (...names: string[]) => names.map(person);

  it("imports up to the remaining capacity and reports the rest over the limit", async () => {
    const { ownerId, service, add } = await workspace("small");
    await add("Existing");
    const result = await service.importCustomers(ownerId, [...rows("A", "B", "C"), { ...input, name: "" }]);
    expect(result.created).toBe(2);
    expect(result.rows.map((r) => r.status)).toEqual(["valid", "valid", "limit", "invalid"]);
    expect(result.rows[2].reasons[0]).toContain("limit");
    expect(await service.listSummaries(ownerId)).toHaveLength(3);
  });

  it("previews the same limit", async () => {
    const { ownerId, service, add } = await workspace("tiny");
    await add("Existing");
    const preview = await service.previewImport(ownerId, rows("A", "B"));
    expect(preview.map((r) => r.status)).toEqual(["valid", "limit"]);
    expect(await service.listSummaries(ownerId)).toHaveLength(1);
  });

  it("imports nothing when the workspace is already full", async () => {
    const { ownerId, service, add } = await workspace("tiny");
    await add("One");
    await add("Two");
    expect(await service.importCustomers(ownerId, rows("A"))).toMatchObject({ created: 0, rows: [{ status: "limit" }] });
  });

  it("imports everything on an unlimited plan", async () => {
    const { ownerId, service } = await workspace("open");
    expect((await service.importCustomers(ownerId, rows("A", "B", "C", "D"))).created).toBe(4);
  });

  it("keeps the workspace within the limit when imports and creates race", async () => {
    const { ownerId, service } = await workspace("small");
    const results = await Promise.all([
      service.importCustomers(ownerId, rows("A", "B")),
      service.importCustomers(ownerId, rows("C", "D")),
      service.create(ownerId, person("E")),
    ]);
    const created = (results[0] as { created: number }).created + (results[1] as { created: number }).created;
    expect(created + (results[2].ok ? 1 : 0)).toBe(3);
    expect(await service.listSummaries(ownerId)).toHaveLength(3);
  });

  it("leaves nothing over the limit when the insert fails partway", async () => {
    const { ownerId, service, store } = await workspace("small");
    const failing = createCustomerService(
      {
        ...store,
        insertMany: async (docs) => {
          await store.insertMany(docs.slice(0, 1));
          throw new Error("insert failed");
        },
      },
      undefined,
      plans,
    );
    await expect(failing.importCustomers(ownerId, rows("A", "B", "C"))).rejects.toThrow("insert failed");
    expect(await service.listSummaries(ownerId)).toHaveLength(1);
    expect((await service.importCustomers(ownerId, rows("B", "C", "D"))).created).toBe(2);
  });
});
