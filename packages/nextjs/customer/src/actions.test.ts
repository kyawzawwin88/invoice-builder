import { createCustomerActions } from "./actions";
import { EMPTY_VALUES } from "./validation";

/** What `readFields` yields when only the name is submitted. */
const submitted = (name: string) => ({
  ...EMPTY_VALUES,
  name,
  defaultCurrency: "",
  defaultPaymentTerms: "",
});

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  refresh: vi.fn(),
  csvJobs: {},
  service: { create: vi.fn(), update: vi.fn(), archive: vi.fn(), unarchive: vi.fn() },
}));

vi.mock("@invoice-builder/nextjs-app-shell/i18n/server", () => ({ getLanguage: async () => "en" }));
vi.mock("@invoice-builder/nextjs-auth", () => ({
  createAuth: () => ({ requireSession: mocks.requireSession }),
}));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

const { addCustomerInline, archiveCustomer, createCustomer, unarchiveCustomer, updateCustomer } =
  createCustomerActions(async () => mocks.service as never, async () => mocks.csvJobs as never, "customer");

function form(name: string) {
  const data = new FormData();
  data.set("name", name);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireSession.mockResolvedValue({ userId: "u1", email: "a@b.co" });
});

describe("createCustomer", () => {
  it("creates for the signed-in user and redirects to the customer", async () => {
    mocks.service.create.mockResolvedValue({ ok: true, id: "abc" });
    await expect(createCustomer(undefined, form("Acme"))).rejects.toThrow(
      "REDIRECT:/customers/abc",
    );
    expect(mocks.service.create).toHaveBeenCalledWith("u1", submitted("Acme"), false);
  });

  it("returns errors and the entered values", async () => {
    mocks.service.create.mockResolvedValue({ ok: false, errors: { name: { key: "nameRequired" } } });
    await expect(createCustomer(undefined, form("x"))).resolves.toEqual({
      errors: { name: "Name is required" },
      values: submitted("x"),
    });
  });

  it("does nothing without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(createCustomer(undefined, form("x"))).rejects.toThrow("REDIRECT:/login");
    expect(mocks.service.create).not.toHaveBeenCalled();
  });
});

describe("duplicate warnings", () => {
  const warnings = { name: 'A customer named "Acme" already exists' };
  const problems = { name: { key: "duplicateName", values: { name: "Acme" } } };
  const confirmed = (name: string) => {
    const data = form(name);
    data.set("confirmDuplicate", "1");
    return data;
  };

  it("returns the warnings with the entered values when creating", async () => {
    mocks.service.create.mockResolvedValue({ ok: false, warnings: problems });
    await expect(createCustomer(undefined, form("Acme"))).resolves.toEqual({
      warnings,
      values: submitted("Acme"),
    });
    await expect(addCustomerInline(undefined, form("Acme"))).resolves.toEqual({
      warnings,
      values: submitted("Acme"),
    });
  });

  it("returns the warnings when updating", async () => {
    mocks.service.update.mockResolvedValue({ ok: false, warnings: problems });
    await expect(updateCustomer("abc", undefined, form("Acme"))).resolves.toEqual({
      warnings,
      values: submitted("Acme"),
    });
  });

  it("passes the user's confirmation on to the service", async () => {
    mocks.service.create.mockResolvedValue({ ok: true, id: "abc" });
    await expect(createCustomer(undefined, confirmed("Acme"))).rejects.toThrow("REDIRECT");
    expect(mocks.service.create).toHaveBeenCalledWith("u1", submitted("Acme"), true);
    mocks.service.update.mockResolvedValue({ ok: true });
    await updateCustomer("abc", undefined, confirmed("Acme"));
    expect(mocks.service.update).toHaveBeenCalledWith("u1", "abc", submitted("Acme"), true);
  });
});

describe("updateCustomer", () => {
  it("reports a saved edit with the saved values and refreshes the page behind the drawer", async () => {
    mocks.service.update.mockResolvedValue({ ok: true });
    await expect(updateCustomer("abc", undefined, form("New"))).resolves.toEqual({
      values: submitted("New"),
      saved: true,
    });
    expect(mocks.service.update).toHaveBeenCalledWith("u1", "abc", submitted("New"), false);
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it("returns errors and the entered values", async () => {
    mocks.service.update.mockResolvedValue({ ok: false, errors: { name: { key: "nameRequired" } } });
    await expect(updateCustomer("abc", undefined, form("x"))).resolves.toEqual({
      errors: { name: "Name is required" },
      values: submitted("x"),
    });
  });

  it("responds 404 when the customer is missing or not owned", async () => {
    mocks.service.update.mockResolvedValue({ ok: false, notFound: true });
    await expect(updateCustomer("abc", undefined, form("x"))).rejects.toThrow("NOT_FOUND");
  });

  it("does nothing without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(updateCustomer("abc", undefined, form("x"))).rejects.toThrow("REDIRECT:/login");
    expect(mocks.service.update).not.toHaveBeenCalled();
  });
});

describe("addCustomerInline", () => {
  it("creates for the signed-in user, stays on the page and reports the new customer", async () => {
    const customer = { id: "abc", name: "Acme" };
    mocks.service.create.mockResolvedValue({ ok: true, id: "abc", customer });
    await expect(addCustomerInline(undefined, form("Acme"))).resolves.toEqual({
      values: EMPTY_VALUES,
      created: customer,
    });
    expect(mocks.service.create).toHaveBeenCalledWith("u1", submitted("Acme"), false);
  });

  it("returns the same field errors as createCustomer, with the entered values", async () => {
    mocks.service.create.mockResolvedValue({ ok: false, errors: { name: { key: "nameRequired" } } });
    await expect(addCustomerInline(undefined, form("x"))).resolves.toEqual({
      errors: { name: "Name is required" },
      values: submitted("x"),
    });
  });

  it("does nothing without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(addCustomerInline(undefined, form("x"))).rejects.toThrow("REDIRECT:/login");
    expect(mocks.service.create).not.toHaveBeenCalled();
  });
});

describe("createCustomer and addCustomerInline at the plan limit", () => {
  const limitReached = { plan: "free", planLabel: "Free", limit: 25 };

  it("echoes the values with the limit instead of redirecting", async () => {
    mocks.service.create.mockResolvedValue({ ok: false, limitReached });
    expect(await createCustomer(undefined, form("Acme"))).toEqual({ limitReached, values: submitted("Acme") });
    expect(await addCustomerInline(undefined, form("Acme"))).toEqual({ limitReached, values: submitted("Acme") });
  });
});

describe("archiveCustomer and unarchiveCustomer", () => {
  it("archives for the signed-in user and returns to the detail page", async () => {
    mocks.service.archive.mockResolvedValue(true);
    await expect(archiveCustomer("abc")).rejects.toThrow("REDIRECT:/customers/abc");
    expect(mocks.service.archive).toHaveBeenCalledWith("u1", "abc");
    expect(mocks.service.unarchive).not.toHaveBeenCalled();
  });

  it("unarchives for the signed-in user and returns to the detail page", async () => {
    mocks.service.unarchive.mockResolvedValue({ ok: true });
    await expect(unarchiveCustomer("abc")).rejects.toThrow("REDIRECT:/customers/abc");
    expect(mocks.service.unarchive).toHaveBeenCalledWith("u1", "abc");
  });

  it("returns to the detail page with a limit notice when the plan is full", async () => {
    mocks.service.unarchive.mockResolvedValue({
      ok: false,
      limitReached: { plan: "free", planLabel: "Free", limit: 25 },
    });
    await expect(unarchiveCustomer("abc")).rejects.toThrow("REDIRECT:/customers/abc?limit=reached");
  });

  it("responds 404 when the customer is missing or not owned", async () => {
    mocks.service.archive.mockResolvedValue(false);
    mocks.service.unarchive.mockResolvedValue({ ok: false, notFound: true });
    await expect(archiveCustomer("abc")).rejects.toThrow("NOT_FOUND");
    await expect(unarchiveCustomer("abc")).rejects.toThrow("NOT_FOUND");
  });

  it("does nothing without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(archiveCustomer("abc")).rejects.toThrow("REDIRECT:/login");
    await expect(unarchiveCustomer("abc")).rejects.toThrow("REDIRECT:/login");
    expect(mocks.service.archive).not.toHaveBeenCalled();
    expect(mocks.service.unarchive).not.toHaveBeenCalled();
  });
});

describe("unauthenticated requests", () => {
  it("reject every action before touching the service", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    const calls = [
      createCustomer(undefined, form("Acme")),
      addCustomerInline(undefined, form("Acme")),
      updateCustomer("abc", undefined, form("Acme")),
      archiveCustomer("abc"),
      unarchiveCustomer("abc"),
    ];
    for (const call of calls) {
      await expect(call).rejects.toThrow("REDIRECT:/login");
    }
    for (const fn of Object.values(mocks.service)) {
      expect(fn).not.toHaveBeenCalled();
    }
  });
});
