// @vitest-environment node
import { createCustomerActions } from "./actions";

const mocks = vi.hoisted(() => ({
  service: { create: vi.fn(), saveContact: vi.fn(), addTag: vi.fn() },
  csvJobs: { startImport: vi.fn() },
}));

vi.mock("@invoice-builder/nextjs-app-shell/i18n/server", () => ({ getLanguage: async () => "my" }));
vi.mock("@invoice-builder/nextjs-auth", () => ({
  createAuth: () => ({ requireSession: async () => ({ userId: "u1" }) }),
}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn(), notFound: vi.fn() }));

const { createCustomer, saveContact, addTag, importCustomers } = createCustomerActions(
  async () => mocks.service as never,
  async () => mocks.csvJobs as never,
  "client",
);

function form(entries: Record<string, string>) {
  const data = new FormData();
  Object.entries(entries).forEach(([key, value]) => data.set(key, value));
  return data;
}

const posted = () =>
  form({ step: "import", csv: "Name,Billing email\nA,a@a.test\n", "map-0": "name", "map-1": "billingEmail" });

describe("actions in Burmese for a client app", () => {
  it("words field errors and duplicate warnings", async () => {
    mocks.service.create.mockResolvedValueOnce({ ok: false, errors: { name: { key: "nameRequired" } } });
    expect(await createCustomer(undefined, form({}))).toMatchObject({
      errors: { name: "အမည် ဖြည့်ရန် လိုအပ်ပါသည်" },
    });
    mocks.service.create.mockResolvedValueOnce({
      ok: false,
      warnings: { name: { key: "duplicateName", values: { name: "Acme" } } },
    });
    const warned = await createCustomer(undefined, form({ name: "Acme" }));
    expect(warned && "warnings" in warned && warned.warnings?.name).toContain("ကလိုင်းယင့်");
  });

  it("words contact and tag errors", async () => {
    mocks.service.saveContact.mockResolvedValue({ ok: false, errors: { form: { key: "conflict" } } });
    mocks.service.addTag.mockResolvedValue({ ok: false, error: { key: "duplicateTag" } });
    const contact = await saveContact("c1", undefined, form({}));
    expect(contact?.errors?.form).toContain("ပြောင်းလဲသွားပါသည်");
    expect((await addTag("c1", undefined, form({ tag: "vip" })))?.error).toContain("ကလိုင်းယင့်");
  });

  it("words the import's own errors and the reason a job could not start", async () => {
    expect(await importCustomers(undefined, form({ step: "upload" }))).toMatchObject({
      error: expect.stringContaining("CSV"),
    });
    mocks.csvJobs.startImport.mockResolvedValue({ ok: false, error: "The job could not be queued. Try again." });
    const state = await importCustomers(undefined, posted());
    expect(state).toMatchObject({ step: "map" });
    expect(state && "error" in state && state.error).not.toContain("queued");
  });
});
