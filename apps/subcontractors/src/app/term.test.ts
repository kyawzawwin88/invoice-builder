import { termShownBy } from "@invoice-builder/nextjs-workspace/test-support";

describe("subcontractors term", () => {
  it("calls the people billed clients in the side menu, the customer list and a server action error", async () => {
    const shown = await termShownBy({
      layout: () => import("./layout"),
      customersPage: () => import("./customers/page"),
      actions: () => import("./actions"),
    });
    expect(shown).toEqual({ menu: "Client", list: "No clients yet", actionError: 'A client named "Acme" already exists' });
  }, 60_000);
});
