// @vitest-environment node
import { createRecordsRuntime, type RecordService } from "@invoice-builder/nextjs-customer-records";
import { MongoMemoryServer } from "mongodb-memory-server";
import { MILESTONE } from "./milestone";
import { RECORD_KINDS } from "./record-kinds";

const owned = new Set(["u1:cust", "u1:cust2", "u2:cust"]);
const runtime = createRecordsRuntime("b2b-services", RECORD_KINDS, async (owner, customer) => owned.has(`${owner}:${customer}`));
const valid = { name: "Design sign-off", amount: "1500.50", status: "Pending" };
let server: MongoMemoryServer;
let service: RecordService;
let n = 0;

beforeAll(async () => {
  server = await MongoMemoryServer.create();
  service = await runtime.getRecordService({ MONGODB_URI: server.getUri(), MONGODB_DB: "milestones" });
});

afterAll(async () => {
  await runtime.closeRecordsRuntime();
  await server.stop();
});

/** A new owned customer with one project, so no test sees another's records. */
async function customer(owner = "u1") {
  const id = `c${(n += 1)}`;
  owned.add(`${owner}:${id}`);
  await service.save(owner, id, "project", null, { name: "Website", contract: "", status: "Active" });
  const [project] = (await service.list(owner, id))!.project;
  return { id, project: project.id };
}

const milestones = async (id: string) => (await service.list("u1", id))!.milestone;
const save = (id: string, values: Record<string, string>, recordId: string | null = null) =>
  service.save("u1", id, "milestone", recordId, values);

describe("MILESTONE", () => {
  it("is kept after contracts and projects, titled by its name and pending by default", () => {
    expect(RECORD_KINDS.map(({ kind }) => kind)).toEqual(["contract", "project", "milestone"]);
    expect(MILESTONE.fields[0]).toMatchObject({ name: "name", type: "text" });
    expect(MILESTONE.fields.at(-1)).toMatchObject({ name: "status", options: ["Pending", "Approved"] });
  });

  it("saves a milestone with its project, billable amount and status", async () => {
    const { id, project } = await customer();
    expect(await save(id, { ...valid, project })).toEqual({ ok: true });
    expect((await milestones(id)).map(({ values }) => values)).toEqual([{ ...valid, project }]);
  });

  it.each([
    ["name", "", "Name is required"],
    ["project", "", "Project is required"],
    ["amount", "", "Billable amount is required"],
    ["amount", "12.345", "Billable amount must be an amount such as 42.00"],
    ["amount", "-5", "Billable amount must be an amount such as 42.00"],
    ["status", "", "Status is required"],
    ["status", "Billed", "Choose a status from the list"],
  ])("saves nothing when %s is %j", async (field, value, error) => {
    const { id, project } = await customer();
    expect(await save(id, { ...valid, project, [field]: value })).toEqual({ ok: false, error, problem: expect.any(Object) });
    expect(await milestones(id)).toEqual([]);
  });

  it("refuses a project of another customer or owner", async () => {
    const mine = await customer();
    for (const foreign of [await customer(), await customer("u2")]) {
      expect(await save(mine.id, { ...valid, project: foreign.project })).toEqual({ ok: false, error: "Choose one of this customer's projects", problem: expect.any(Object) });
    }
    expect(await milestones(mine.id)).toEqual([]);
  });
});

describe("MILESTONE changes", () => {
  it("edits and removes only the chosen milestone", async () => {
    const { id, project } = await customer();
    await save(id, { ...valid, project });
    await save(id, { ...valid, project, name: "Launch" });
    const [first, second] = await milestones(id);
    expect(await save(id, { ...valid, project, status: "Approved" }, first.id)).toEqual({ ok: true });
    expect((await milestones(id)).map(({ values }) => values.status)).toEqual(["Approved", "Pending"]);
    expect(await service.remove("u1", id, "milestone", first.id)).toBe(true);
    expect(await milestones(id)).toEqual([second]);
  });

  it("keeps a removed project's milestones and requires a project at their next save", async () => {
    const { id, project } = await customer();
    await save(id, { ...valid, project });
    expect(await service.remove("u1", id, "project", project)).toBe(true);
    const [kept] = await milestones(id);
    expect(kept.values).toEqual({ ...valid, project: "" });
    expect(await save(id, kept.values, kept.id)).toEqual({ ok: false, error: "Project is required", problem: expect.any(Object) });
  });

  it("does not show, change or remove it for another owner or customer", async () => {
    const mine = await customer();
    const other = await customer();
    await save(mine.id, { ...valid, project: mine.project });
    const [record] = await milestones(mine.id);
    expect(await service.list("u2", mine.id)).toBeNull();
    expect(await service.save("u2", mine.id, "milestone", record.id, record.values)).toEqual({ ok: false, error: "Choose one of your customers", problem: expect.any(Object) });
    expect(await service.remove("u2", mine.id, "milestone", record.id)).toBe(false);
    expect(await milestones(other.id)).toEqual([]);
    expect(await save(other.id, { ...valid, project: other.project }, record.id)).toEqual({ ok: false, error: "That milestone no longer exists", problem: expect.any(Object) });
    expect(await service.remove("u1", other.id, "milestone", record.id)).toBe(false);
    expect(await milestones(mine.id)).toEqual([record]);
  });
});
