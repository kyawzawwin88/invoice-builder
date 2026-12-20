import { customerSections } from "./sections";

vi.mock("./actions", () => ({ saveRecord: "save", removeRecord: "remove" }));
vi.mock("./records", () => ({ KINDS: ["kinds"], records: { getRecordService: "service" } }));

describe("customerSections", () => {
  it("builds the records section of one customer from this app's kinds and actions", () => {
    expect((customerSections("c1") as { props: unknown }).props).toEqual({
      customerId: "c1",
      kinds: ["kinds"],
      getService: "service",
      saveAction: "save",
      removeAction: "remove",
    });
  });
});
