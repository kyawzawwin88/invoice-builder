import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { escapeDialog, findConfirmDialog, pressInDialog } from "@invoice-builder/nextjs-app-shell/vitest-confirm";
import { LocaleProvider } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { PortalLinkInvalid, PortalLinksPanel, PortalPage } from "./views";

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
const link = (id: string, state: "active" | "expired" | "revoked") => ({
  id,
  sentTo: `${id}@acme.test`,
  createdAt: day("2026-03-01"),
  expiresAt: day("2026-03-08"),
  state,
});

describe("PortalLinksPanel", () => {
  it("sends a link and says where it went", async () => {
    const sendAction = vi.fn(async () => ({ sent: "ap@acme.test" }));
    render(<PortalLinksPanel links={[]} sendAction={sendAction} revokeAction={async () => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Send portal link" }));
    expect((await findConfirmDialog()).textContent).toContain("Send portal link?");
    await pressInDialog("Cancel");
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(sendAction).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Send portal link" }));
    await escapeDialog();
    expect(sendAction).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Send portal link" }));
    await pressInDialog("Send link");
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("ap@acme.test"));
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("shows why nothing was sent", async () => {
    render(<PortalLinksPanel links={[]} sendAction={async () => ({ error: "Add an email" })} revokeAction={async () => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Send portal link" }));
    await pressInDialog("Send link");
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("Add an email"));
  });

  it("lists links and offers revoke on active ones only", async () => {
    const revokeAction = vi.fn(async () => {});
    render(
      <PortalLinksPanel
        links={[link("a", "active"), link("e", "expired"), link("r", "revoked")]}
        sendAction={async () => undefined}
        revokeAction={revokeAction}
      />,
    );
    expect(screen.getAllByRole("button", { name: "Revoke" })).toHaveLength(1);
    expect(screen.getByText("Expired")).toBeTruthy();
    expect(screen.getByText("Revoked")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Revoke" }));
    await waitFor(() => expect(revokeAction).toHaveBeenCalledWith("a", expect.any(FormData)));
  });
});

const invoice = { currency: "USD", createdAt: day("2026-02-01") };
const overview = {
  customerName: "Acme",
  paymentAvailable: true,
  invoices: [
    { ...invoice, id: "i1", status: "due-soon" as const, total: 10000, balance: 2500 },
    { ...invoice, id: "i2", status: "paid" as const, total: 1000, balance: 0 },
  ],
  statement: {
    invoices: [{ id: "i1", createdAt: "2026-02-01", status: "due-soon" as const, currency: "USD", amount: 2500 }],
    balances: [{ currency: "USD", amount: 2500 }],
  },
};

describe("PortalPage", () => {
  it("shows the statement and invoices, with a pay form only on open invoices", () => {
    render(<PortalPage overview={overview} payAction={async () => undefined} signOutAction={async () => {}} />);
    expect(screen.getByRole("heading", { name: "Acme" })).toBeTruthy();
    expect(screen.getByText("$25.00", { selector: "dd" })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Pay invoice" })).toHaveLength(1);
    expect(screen.getByText("Paid")).toBeTruthy();
  });

  it("pays an invoice with the token the customer enters, and confirms", async () => {
    const payAction = vi.fn(async () => ({ paid: true as const }));
    render(<PortalPage overview={overview} payAction={payAction} signOutAction={async () => {}} />);
    fireEvent.change(screen.getByLabelText("Payment method token from the payment provider"), { target: { value: "tok_visa" } });
    fireEvent.click(screen.getByRole("button", { name: "Pay invoice" }));
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Paid. Thank you."));
    expect(payAction).toHaveBeenCalledWith("i1", undefined, expect.any(FormData));
  });

  it("shows a declined payment and lets the customer retry", async () => {
    render(
      <PortalPage
        overview={overview}
        payAction={async () => ({ error: "The payment was declined." })}
        signOutAction={async () => {}}
      />,
    );
    fireEvent.change(screen.getByLabelText("Payment method token from the payment provider"), { target: { value: "tok_x" } });
    fireEvent.click(screen.getByRole("button", { name: "Pay invoice" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("declined"));
    expect(screen.getByRole("button", { name: "Pay invoice" })).toBeTruthy();
  });

  it("says so when there are no invoices, and signs out", async () => {
    const signOutAction = vi.fn(async () => {});
    render(
      <PortalPage
        overview={{ ...overview, invoices: [], statement: { invoices: [], balances: [{ currency: "USD", amount: 0 }] } }}
        payAction={async () => undefined}
        signOutAction={signOutAction}
      />,
    );
    expect(screen.getByText("No invoices yet")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(signOutAction).toHaveBeenCalled());
  });
});

describe("PortalPage amounts", () => {
  const show = (props = overview) =>
    render(<PortalPage overview={props} payAction={async () => undefined} signOutAction={async () => {}} />);

  it("shows each invoice's total and remaining balance in its currency", () => {
    show();
    const cells = screen.getAllByRole("row")[1]!.querySelectorAll("td");
    expect([...cells].slice(2, 4).map((cell) => cell.textContent)).toEqual(["$100.00", "$25.00"]);
  });

  it("lists one statement balance per currency", () => {
    const balances = [...overview.statement.balances, { currency: "JPY", amount: 5000 }];
    show({ ...overview, statement: { ...overview.statement, balances } });
    expect([...document.querySelectorAll("dd")].map((value) => value.textContent)).toEqual(["1", "$25.00", "¥5,000"]);
  });

  it("shows no payment form while payment is unavailable", () => {
    show({ ...overview, paymentAvailable: false });
    expect(screen.queryByRole("button", { name: "Pay invoice" })).toBeNull();
    expect(screen.queryByRole("columnheader", { name: "Pay" })).toBeNull();
  });
});

const expectOneCenteredPage = () => {
  const main = screen.getByRole("main");
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  expect(screen.getByRole("link", { name: "Skip to main content" }).getAttribute("href")).toBe(`#${main.id}`);
  expect(screen.getAllByRole("group", { name: "Language" })).toHaveLength(1);
  expect(screen.queryByRole("navigation")).toBeNull();
};

describe("PortalPage layout (issue #301)", () => {
  const show = (props = overview) =>
    render(<PortalPage overview={props} payAction={async () => undefined} signOutAction={async () => {}} />);
  const card = () => screen.getByRole("region", { name: "Invoices" });

  it("renders one wide centered panel with a skip link, one h1 and one language choice", () => {
    const { container } = show();
    expectOneCenteredPage();
    expect(container.querySelectorAll(".ib-centered-panel.ib-centered-panel--wide")).toHaveLength(1);
    expect(container.querySelector(".ib-portal")).toBeNull();
  });

  it("orders the header, statement, invoices and language choice", () => {
    const { container } = show();
    const head = container.querySelector(".ib-section-head")!;
    expect(head.contains(screen.getByRole("heading", { level: 1, name: "Acme" }))).toBe(true);
    expect(head.contains(screen.getByRole("button", { name: "Sign out" }))).toBe(true);
    const order = [head, screen.getByRole("region", { name: "Statement" }), card(), screen.getByRole("group", { name: "Language" })];
    for (const [index, element] of order.slice(1).entries()) {
      expect(order[index]!.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });

  it("bounds the table in one card and right-aligns the amount columns", () => {
    show();
    expect(card().classList.contains("ib-list-table")).toBe(true);
    expect(card().querySelector(".ib-list-table__body > table.ib-table")).toBeTruthy();
    const numbers = [...card().querySelectorAll(".ib-num")].map((cell) => cell.textContent);
    expect(numbers).toEqual(["Total", "Balance", "$100.00", "$25.00", "$10.00", "$0.00"]);
  });

  it("shows the empty message in the card instead of a table", () => {
    show({ ...overview, invoices: [] });
    expect(card().querySelector(".ib-list-table__body > .ib-empty")?.textContent).toBe("No invoices yet");
    expect(screen.queryByRole("table")).toBeNull();
  });
});

describe("PortalLinkInvalid layout (issue #301)", () => {
  it("renders the message in the same panel as sign-in", () => {
    const { container } = render(<PortalLinkInvalid />);
    expectOneCenteredPage();
    const panel = container.querySelector(".ib-centered-panel")!;
    expect(panel.textContent).toContain("Links expire after 7 days");
    expect(panel.classList.contains("ib-centered-panel--wide")).toBe(false);
    expect(container.querySelector(".ib-portal")).toBeNull();
  });
});

describe("PortalLinkInvalid", () => {
  it("reveals nothing about the customer", () => {
    render(<PortalLinkInvalid />);
    expect(screen.getByRole("heading").textContent).toBe("This link is no longer valid");
  });
});

describe("portal views in Burmese, for an app that bills clients", () => {
  const show = (node: React.ReactNode) =>
    render(
      <LocaleProvider language="my" term="client">
        {node}
      </LocaleProvider>,
    );

  it("names the client on the workspace panel, with Burmese dates and states", () => {
    show(<PortalLinksPanel links={[link("a", "active")]} sendAction={async () => undefined} revokeAction={async () => {}} />);
    expect(screen.getByRole("heading").textContent).toBe("ကလိုင်းယင့် ပေါ်တယ်");
    expect(screen.getByRole("row", { name: /သုံးနိုင်/ }).textContent).toContain("မတ်");
  });

  it("shows the portal in the visitor's language, with the language control", () => {
    show(<PortalPage overview={overview} payAction={async () => undefined} signOutAction={async () => {}} />);
    expect(screen.getByRole("button", { name: "ထွက်ရန်" })).toBeTruthy();
    expect(screen.getByText("ရက်နီးပြီ")).toBeTruthy();
    expect(screen.getByRole("group", { name: /ဘာသာ/ })).toBeTruthy();
  });

  it("translates the invalid link page", () => {
    show(<PortalLinkInvalid />);
    expect(screen.getByRole("heading").textContent).toBe("ဤလင့်ခ်ကို အသုံးပြု၍ မရတော့ပါ");
    expect(screen.getByRole("button", { name: "English" })).toBeTruthy();
  });
});
