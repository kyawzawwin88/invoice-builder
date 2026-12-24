// @vitest-environment node
import { createRecordsRuntime, type RecordKind } from "@invoice-builder/nextjs-customer-records";
import { MongoMemoryServer } from "mongodb-memory-server";
import { selectableRecords, selectionProps, type RecordSelection } from "./record-selection";

const APP_ID = "conversion-test";
const text = (name: string) => ({ name, label: name, type: "text" as const, required: false });
const PARENT: RecordKind = { kind: "parent", title: "Parents", noun: "parent", fields: [text("name"), text("price")] };
const CHILD: RecordKind = { kind: "child", title: "Children", noun: "child", fields: ["name", "parent", "amount", "status"].map(text) };

const CONVERT = { buttonLabel: "b", nothingSelectedText: "n", addedText: "a", presentText: "p", failedText: "f", removedText: "r" };
const SELECTION: RecordSelection = {
  kind: CHILD.kind,
  match: { field: "status", value: "Done" },
  describe: ({ name }) => ({ label: name, detail: "d" }),
  title: "t",
  noCustomerText: "n",
  emptyText: "e",
  staleText: "s",
  invalidText: "i",
  unavailableText: "u",
  lines: {
    refField: "parent",
    refKind: PARENT.kind,
    line: ({ name, amount }, parent) =>
      parent ? { description: name === "long" ? "x".repeat(501) : name, quantity: amount, unitPrice: parent.price } : { problem: "missing" },
    rejectedText: { description: "bad description", quantity: "bad quantity", unitPrice: "bad price" },
    text: CONVERT,
  },
};

const owns = async () => true;
const records = createRecordsRuntime(APP_ID, [PARENT, CHILD], owns);
let server: MongoMemoryServer;

async function add(owner: string, customerId: string, kind: RecordKind, values: Record<string, string>) {
  const service = await records.getRecordService();
  await service.save(owner, customerId, kind.kind, null, { parent: "", amount: "", status: "", price: "", ...values });
  return (await service.list(owner, customerId))![kind.kind].at(-1)!.id;
}

beforeAll(async () => {
  server = await MongoMemoryServer.create();
  vi.stubEnv("MONGODB_URI", server.getUri());
});

afterAll(async () => {
  await records.closeRecordsRuntime();
  await server.stop();
  vi.unstubAllEnvs();
});

describe("option lines", () => {
  it("builds a line or a problem for each selectable record from the customer's own referenced record", async () => {
    const parent = await add("u1", "c1", PARENT, { name: "P", price: "12.50" });
    const child = (name: string, values: Record<string, string>) =>
      add("u1", "c1", CHILD, { name, parent, amount: "2", status: "Done", ...values });
    await child("good", {});
    await child("pending", { status: "Open" });
    await child("zero", { amount: "0" });
    await child("precise", { amount: "1.234" });
    await child("long", { amount: "0" });
    await child("none", { parent: "" });
    const other = await add("u1", "c2", PARENT, { name: "O", price: "1" });
    const foreign = await add("u2", "c1", PARENT, { name: "F", price: "1" });
    await child("other customer", { parent: other });
    await child("other owner", { parent: foreign });

    const options = (await selectableRecords(APP_ID, SELECTION, owns)("u1", ["c1"])).get("c1")!;

    expect(options.map(({ line, problem }) => line ?? problem)).toEqual([
      { description: "good", quantity: "2", unitPrice: "12.50" },
      "bad quantity",
      "bad quantity",
      "bad description, bad quantity",
      "missing",
      "missing",
      "missing",
    ]);
  });

  it("sends the conversion words with the options, and no lines without a conversion", async () => {
    const list = selectableRecords(APP_ID, SELECTION, owns);
    expect((await selectionProps(SELECTION, list, "u1", [], []))!.convert).toEqual(CONVERT);
    const plain = { ...SELECTION, lines: undefined };
    const options = (await selectableRecords(APP_ID, plain, owns)("u1", ["c1"])).get("c1")!;
    expect(options.every((option) => !option.line && !option.problem)).toBe(true);
  });
});
