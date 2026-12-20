import { render, screen, waitFor } from "@testing-library/react";
import { AutopaySection } from "./autopay-view";

const off = { hasMethod: false, enabled: false, notices: [] };
const noop = async () => undefined;
const setup = async () => undefined;

describe("AutopaySection", () => {
  it("offers to save a method with a consent checkbox when autopay is off", () => {
    render(<AutopaySection status={off} setupAction={setup} enableAction={noop} disableAction={async () => {}} />);
    expect(screen.getByText("Autopay is off.")).toBeTruthy();
    expect(screen.getByRole("checkbox")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save payment method and turn on autopay" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Turn off autopay" })).toBeNull();
  });

  it("shows the off switch, the replace button and failure notices when on", () => {
    render(
      <AutopaySection
        status={{ hasMethod: true, enabled: true, notices: ["Autopay could not charge invoice i1"] }}
        setupAction={setup} enableAction={noop}
        disableAction={async () => {}}
      />,
    );
    expect(screen.getByRole("button", { name: "Turn off autopay" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Replace payment method" })).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toContain("could not charge");
  });

  it("gets the provider's token in the page and shows it for saving", async () => {
    const setupAction = async () => ({ setupToken: "tok_local_abc" });
    render(<AutopaySection status={off} setupAction={setupAction} enableAction={noop} disableAction={async () => {}} />);
    screen.getByRole("button", { name: "Set up payment method" }).click();
    await waitFor(() => expect((screen.getByLabelText(/token/) as HTMLInputElement).value).toBe("tok_local_abc"));
    expect((screen.getByLabelText(/token/) as HTMLInputElement).readOnly).toBe(true);
  });

  it("says when the provider could not start a setup", async () => {
    const setupAction = async () => ({ error: "Provider down" });
    render(<AutopaySection status={off} setupAction={setupAction} enableAction={noop} disableAction={async () => {}} />);
    screen.getByRole("button", { name: "Set up payment method" }).click();
    expect(await screen.findByText("Provider down")).toBeTruthy();
  });

  it("shows field errors and keeps the token", async () => {
    const enableAction = async () => ({
      errors: { setupToken: "Bad token", consent: "Agree first" },
      values: { setupToken: "oops" },
    });
    render(<AutopaySection status={off} setupAction={setup} enableAction={enableAction} disableAction={async () => {}} />);
    screen.getByRole("button", { name: /Save payment method/ }).click();
    expect(await screen.findByText("Bad token")).toBeTruthy();
    expect(screen.getByText("Agree first")).toBeTruthy();
    expect((screen.getByLabelText(/token/) as HTMLInputElement).value).toBe("oops");
  });
});
