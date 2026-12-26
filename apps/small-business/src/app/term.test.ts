import { termShownBy } from "@invoice-builder/nextjs-workspace/test-support";

describe("small-business term", () => {
  it("calls the people billed customers in the side menu, the customer list and a server action error", async () => {
    const shown = await termShownBy({
      layout: () => import("./layout"),
      customersPage: () => import("./customers/page"),
      actions: () => import("./actions"),
    });
    expect(shown).toEqual({ menu: "Customer", list: "No customers yet", actionError: 'A customer named "Acme" already exists' });
  }, 60_000);
});
