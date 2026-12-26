// @vitest-environment node
import { MongoClient, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createCustomerService } from "./service";
import { createCustomerStore } from "./store";
import { customerInput as input, startMongo } from "./test-support";

let server: MongoMemoryServer;
let client: MongoClient;
let db: Db;

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
  db = client.db("customer_test");
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

const owner = "dup-owner";
const other = { ...input, name: "Other", billingEmail: "other@acme.test" };

describe("customer service duplicate warnings", () => {
  it("blocks a create whose name matches, ignoring case and padding, until confirmed", async () => {
    const service = createCustomerService(createCustomerStore(db));
    await service.create(owner, input);
    const second = { ...other, name: "  ACME " };
    expect(await service.create(owner, second)).toEqual({
      ok: false,
      warnings: { name: { key: "duplicateName", values: { name: "Acme" } } },
    });
    expect(await service.listSummaries(owner)).toHaveLength(1);
    expect((await service.create(owner, second, true)).ok).toBe(true);
    expect(await service.listSummaries(owner)).toHaveLength(2);
  });

  it("warns on a matching billing email", async () => {
    const service = createCustomerService(createCustomerStore(db));
    await service.create("dup-email", input);
    expect(
      await service.create("dup-email", { ...other, billingEmail: "BILLING@acme.test" }),
    ).toEqual({
      ok: false,
      warnings: { billingEmail: { key: "duplicateEmail", values: { email: "billing@acme.test" } } },
    });
  });

  it("lets invalid input fail validation before any duplicate check", async () => {
    const service = createCustomerService(createCustomerStore(db));
    await service.create("dup-invalid", input);
    expect(await service.create("dup-invalid", { ...input, billingEmail: "nope" })).toEqual({
      ok: false,
      errors: { billingEmail: { key: "invalidEmail" } },
    });
  });

  it("only looks at the same owner's customers", async () => {
    const service = createCustomerService(createCustomerStore(db));
    await service.create("dup-a", input);
    expect((await service.create("dup-b", input)).ok).toBe(true);
  });
});

describe("customer service duplicate warnings on archived and edited customers", () => {
  it("counts archived customers and flags them", async () => {
    const service = createCustomerService(createCustomerStore(db));
    const first = await service.create("dup-arch", input);
    await service.archive("dup-arch", first.ok ? first.id : "");
    expect(await service.create("dup-arch", { ...other, name: "Acme" })).toEqual({
      ok: false,
      warnings: { name: { key: "duplicateNameArchived", values: { name: "Acme" } } },
    });
  });

  it("on edit ignores the customer itself but warns about another", async () => {
    const service = createCustomerService(createCustomerStore(db));
    const a = await service.create("dup-edit", input);
    const b = await service.create("dup-edit", other);
    const idA = a.ok ? a.id : "";
    const idB = b.ok ? b.id : "";
    expect(await service.update("dup-edit", idA, { ...input, taxId: "T-2" })).toEqual({ ok: true });
    expect(await service.update("dup-edit", idB, { ...other, name: "acme" })).toEqual({
      ok: false,
      warnings: { name: { key: "duplicateName", values: { name: "Acme" } } },
    });
    expect(await service.get("dup-edit", idB)).toMatchObject({ name: "Other" });
    expect(await service.update("dup-edit", idB, { ...other, name: "acme" }, true)).toEqual({
      ok: true,
    });
    expect(await service.get("dup-edit", idB)).toMatchObject({ name: "acme" });
  });

  it("reports not found rather than warnings for an id the owner does not have", async () => {
    const service = createCustomerService(createCustomerStore(db));
    await service.create("dup-nf", input);
    expect(await service.update("dup-nf", "0".repeat(24), input)).toEqual({
      ok: false,
      notFound: true,
    });
  });
});
