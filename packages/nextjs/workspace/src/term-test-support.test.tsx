import { termShownBy } from "./term-test-support";

/** Stands for the root document an app's layout renders: only its term is read. */
const Root: (props: Readonly<{ term: "client" }>) => null = () => null;

describe("termShownBy", () => {
  it("reports the term of an app built from the shared pages and actions", async () => {
    const shown = await termShownBy({
      layout: async () => {
        // An app's layout renders the root document, which loads the fonts when imported.
        await import("@invoice-builder/nextjs-app-shell/root-document");
        return { default: () => <Root term="client" /> };
      },
      customersPage: async () => {
        const { createWorkspacePages } = await import("./pages");
        const { createWorkspaceActions } = await import("./actions");
        const actions = createWorkspaceActions("freelancers", { term: "client" });
        return { default: createWorkspacePages({ appId: "freelancers", term: "client", actions, signOut: vi.fn() }).CustomersPage };
      },
      actions: async () => {
        const { createWorkspaceActions } = await import("./actions");
        return createWorkspaceActions("freelancers", { term: "client" });
      },
    });
    expect(shown).toEqual({ menu: "Client", list: "No clients yet", actionError: 'A client named "Acme" already exists' });
  }, 60_000);
});
