import { render, screen } from "@testing-library/react";
import { AutopaySection } from "./autopay-view";

const off = { hasMethod: false, enabled: false, notices: [] };
const noop = async () => undefined;

describe("AutopaySection", () => {
  it("offers to save a method with a consent checkbox when autopay is off", () => {
    render(<AutopaySection status={off} enableAction={noop} disableAction={async () => {}} />);
    expect(screen.getByText("Autopay is off.")).toBeTruthy();
    expect(screen.getByRole("checkbox")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save payment method and turn on autopay" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Turn off autopay" })).toBeNull();
  });

  it("shows the off switch, the replace button and failure notices when on", () => {
    render(
      <AutopaySection
        status={{ hasMethod: true, enabled: true, notices: ["Autopay could not charge invoice i1"] }}
        enableAction={noop}
        disableAction={async () => {}}
      />,
    );
    expect(screen.getByRole("button", { name: "Turn off autopay" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Replace payment method" })).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toContain("could not charge");
  });

  it("shows field errors and keeps the typed token", async () => {
    const enableAction = async () => ({
      errors: { setupToken: "Bad token", consent: "Agree first" },
      values: { setupToken: "oops" },
    });
    render(<AutopaySection status={off} enableAction={enableAction} disableAction={async () => {}} />);
    screen.getByRole("button", { name: /Save payment method/ }).click();
    expect(await screen.findByText("Bad token")).toBeTruthy();
    expect(screen.getByText("Agree first")).toBeTruthy();
    expect((screen.getByLabelText(/token/) as HTMLInputElement).value).toBe("oops");
  });
});
