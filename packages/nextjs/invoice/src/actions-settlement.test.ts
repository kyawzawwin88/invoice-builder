import { createInvoiceActions } from "./actions";

const mocks = vi.hoisted(() => ({ service: { create: vi.fn(), update: vi.fn(), issuanceCheck: vi.fn() } }));

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@invoice-builder/nextjs-auth", () => ({ createAuth: () => ({ requireSession: async () => ({ userId: "u1" }) }) }));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn(), notFound: vi.fn() }));

const getService = async () => mocks.service as never;
const settlement = { settlementCurrency: "SGD", exchangeRate: "1.5", rateDate: "2026-03-10" };

function form() {
  const data = new FormData();
  for (const [name, value] of Object.entries(settlement)) {
    data.set(name, value);
  }
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.service.issuanceCheck.mockResolvedValue({ ok: true });
  mocks.service.create.mockResolvedValue({ ok: false, errors: {} });
  mocks.service.update.mockResolvedValue({ ok: true });
});

describe("saving in an app that captures settlement", () => {
  const actions = createInvoiceActions(getService, true, "customer");

  it("passes the submitted values on and keeps them on a refusal", async () => {
    const state = await actions.createInvoice(undefined, form());
    expect(mocks.service.create.mock.calls[0]?.[4]).toEqual(settlement);
    expect(state?.values).toMatchObject(settlement);
  });

  it("passes them on with an edit and echoes them", async () => {
    const state = await actions.updateInvoice("abc", undefined, form());
    expect(mocks.service.update.mock.calls[0]?.[5]).toEqual(settlement);
    expect(mocks.service.update.mock.calls[0]?.[2]).not.toHaveProperty("exchangeRate");
    expect(state?.values).toMatchObject(settlement);
  });
});

describe("saving in an app that captures no settlement", () => {
  const actions = createInvoiceActions(getService, false, "customer");

  it("ignores submitted settlement values", async () => {
    const created = await actions.createInvoice(undefined, form());
    const updated = await actions.updateInvoice("abc", undefined, form());
    expect(mocks.service.create.mock.calls[0]).toHaveLength(4);
    expect(mocks.service.update.mock.calls[0]).toHaveLength(5);
    expect(created?.values).not.toHaveProperty("exchangeRate");
    expect(updated?.values).not.toHaveProperty("exchangeRate");
  });
});
