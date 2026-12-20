import { removeRecord, saveRecord } from "./actions";

const mocks = vi.hoisted(() => ({ saveRecord: vi.fn(), removeRecord: vi.fn() }));
vi.mock("./records", () => ({ records: { actions: mocks } }));

describe("customer record server actions", () => {
  it("pass saves and removals to the shared record actions", async () => {
    mocks.saveRecord.mockResolvedValue({ saved: true });
    const data = new FormData();
    expect(await saveRecord("c1", "k", {}, data)).toEqual({ saved: true });
    expect(mocks.saveRecord).toHaveBeenCalledWith("c1", "k", {}, data);
    await removeRecord("c1", "k", "r1");
    expect(mocks.removeRecord).toHaveBeenCalledWith("c1", "k", "r1");
  });
});
