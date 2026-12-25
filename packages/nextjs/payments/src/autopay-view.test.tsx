import { act, fireEvent, render, screen } from "@testing-library/react";
import { escapeDialog, findConfirmDialog, pressInDialog } from "@invoice-builder/nextjs-app-shell/vitest-confirm";
import type { ComponentProps } from "react";
import { LocaleProvider } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { AutopaySection } from "./autopay-view";

type Props = ComponentProps<typeof AutopaySection>;
const none = { hasMethod: false, enabled: false, notices: [] };
const saved = { hasMethod: true, enabled: false, notices: [] };
const on = { hasMethod: true, enabled: true, notices: [] };

function view(status: Props["status"], actions: Partial<Props> = {}) {
  const props = {
    setupAction: vi.fn(async () => ({ setupToken: "tok_local_abc" })),
    enableAction: vi.fn(async () => undefined),
    resumeAction: vi.fn(async () => {}),
    disableAction: vi.fn(async () => {}),
    ...actions,
  };
  render(<AutopaySection status={status} {...props} />);
  return props;
}
const click = (name: string) => act(async () => fireEvent.click(screen.getByRole("button", { name })));
const names = () => screen.getAllByRole("button").map((button) => button.textContent);
const token = () => screen.getByLabelText(/token/) as HTMLInputElement;

afterEach(() => vi.restoreAllMocks());

describe("AutopaySection", () => {
  it("offers only the setup without a payment method, and keeps its form out of the page", () => {
    view(none);
    expect(screen.getByText("Off")).toBeTruthy();
    expect(screen.getByText("No payment method")).toBeTruthy();
    expect(names()).toEqual(["Set up payment method"]);
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.queryByLabelText(/token/)).toBeNull();
  });

  it("offers to turn off or replace while on, and lists failed charges", () => {
    view({ ...on, notices: ["Autopay could not charge invoice i1"] });
    expect(screen.getByText("On").className).toContain("ib-badge--success");
    expect(names()).toEqual(["Turn off autopay", "Replace payment method"]);
    expect(screen.getByRole("alert").textContent).toContain("could not charge");
  });

  it.each([
    [on, "Turn off autopay", "disableAction"],
    [saved, "Turn on autopay", "resumeAction"],
  ] as const)("asks before it switches autopay: %#", async (status, name, action) => {
    const props = view(status);
    await click(name);
    expect((await findConfirmDialog()).textContent).toContain(`${name}?`);
    await escapeDialog();
    expect(props[action]).not.toHaveBeenCalled();
    await click(name);
    await pressInDialog(name);
    expect(props[action]).toHaveBeenCalledOnce();
  });
});

describe("AutopaySection setup drawer", () => {
  it("fills in the provider's token and closes once the method is saved", async () => {
    const enableAction = vi.fn(async (_state: unknown, data: FormData) => ({ saved: true as const, values: { setupToken: String(data.get("setupToken")) } }));
    view(none, { enableAction });
    await click("Set up payment method");
    expect(screen.getByRole("dialog", { name: "Set up payment method" })).toBeTruthy();
    expect(token().value).toBe("tok_local_abc");
    expect(token().readOnly).toBe(true);
    await act(async () => fireEvent.click(screen.getByRole("checkbox")));
    await click("Save and turn on autopay");
    expect(enableAction.mock.calls[0][1].get("setupToken")).toBe("tok_local_abc");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("cannot be saved while the provider is asked", async () => {
    let answer: (token: { setupToken: string }) => void = () => {};
    view(none, { setupAction: () => new Promise((resolve) => (answer = resolve)) });
    await click("Set up payment method");
    expect(token().placeholder).toBe("Asking the provider…");
    const save = screen.getByRole("button", { name: "Save and turn on autopay" });
    expect(save).toHaveProperty("disabled", true);
    await act(async () => answer({ setupToken: "tok_a" }));
    expect(save).toHaveProperty("disabled", false);
  });

  it("says when the provider could not start, and tries again", async () => {
    const setupAction = vi.fn<Props["setupAction"]>().mockResolvedValueOnce({ error: "Provider down" }).mockResolvedValueOnce({ setupToken: "tok_b" });
    view(none, { setupAction });
    await click("Set up payment method");
    expect(await screen.findByText("Provider down")).toBeTruthy();
    await click("Try again");
    expect(token().value).toBe("tok_b");
    expect(screen.queryByText("Provider down")).toBeNull();
  });

  it("stays open with the errors beside their fields, and closes on Escape", async () => {
    view(on, { enableAction: async () => ({ errors: { setupToken: "Bad token", consent: "Agree first" }, values: { setupToken: "" } }) });
    await click("Replace payment method");
    await click("Save and turn on autopay");
    expect(token().getAttribute("aria-describedby")).toBe((await screen.findByText("Bad token")).id);
    expect(screen.getByText("Agree first")).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("AutopaySection for an app that bills clients", () => {
  it("names the client in English", () => {
    render(
      <LocaleProvider language="en" term="client">
        <AutopaySection status={none} setupAction={vi.fn()} enableAction={vi.fn()} resumeAction={vi.fn()} disableAction={vi.fn()} />
      </LocaleProvider>,
    );
    expect(screen.getByText("Save one to charge this client's recurring invoices automatically.")).toBeTruthy();
  });

  it("is shown in Burmese, with stored notices translated and unknown ones as stored", async () => {
    const notices = [
      "Autopay could not charge invoice i1 for 2026-03 (card_declined). Autopay stays on; turn it off or save a new payment method.",
      "A payment of invoice i2 from the client portal failed (card_declined).",
      "Something else",
    ];
    render(
      <LocaleProvider language="my" term="client">
        <AutopaySection status={{ ...on, notices }} setupAction={vi.fn()} enableAction={vi.fn()} resumeAction={vi.fn()} disableAction={vi.fn()} />
      </LocaleProvider>,
    );
    const [autopay, portal, other] = screen.getAllByRole("alert").map((item) => item.textContent);
    expect(autopay).toContain("i1 (2026-03) အတွက်");
    expect(portal).toContain("ပေါ်တယ်မှ");
    expect(other).toBe("Something else");
    await click("အလိုအလျောက် ငွေဖြတ်ခြင်း ပိတ်ရန်");
    expect((await findConfirmDialog()).textContent).toContain("ကလိုင်းယင့်");
  });
});
