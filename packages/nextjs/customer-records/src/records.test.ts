import { CONTRACT_AND_PROJECT_KINDS } from "./definition";
import { createCustomerRecords } from "./records";

vi.mock("@invoice-builder/nextjs-auth", () => ({ createAuth: () => ({ requireSession: vi.fn() }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

describe("createCustomerRecords", () => {
  it("bundles the kinds, the service getter and the actions of one app", () => {
    const records = createCustomerRecords("b2b-services", CONTRACT_AND_PROJECT_KINDS, async () => true, "customer");
    expect(records.kinds).toBe(CONTRACT_AND_PROJECT_KINDS);
    expect(typeof records.getRecordService).toBe("function");
    expect(Object.keys(records.actions)).toEqual(["saveRecord", "removeRecord"]);
  });
});
