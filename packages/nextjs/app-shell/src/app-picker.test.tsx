import { render, screen, within } from "@testing-library/react";
import { AppSelection, AppSwitcher } from "./app-picker";
import { APP_LIST } from "./catalog";

const action = async () => {};

describe("AppSwitcher", () => {
  it("shows the current app and lists every app as a submit button", () => {
    render(<AppSwitcher appId="recruitment" action={action} />);
    expect(screen.getByText("Recruitment agencies", { selector: "summary" })).toBeTruthy();
    const form = screen.getByRole("form", { name: "Invoice Builder apps" });
    const buttons = within(form).getAllByRole("button", { hidden: true });
    expect(buttons.map((b) => b.getAttribute("value"))).toEqual(APP_LIST.map((a) => a.id));
    expect(buttons.every((b) => b.getAttribute("name") === "appId")).toBe(true);
  });

  it("marks only the current app", () => {
    render(<AppSwitcher appId="freelancers" action={action} />);
    const current = screen
      .getAllByRole("button", { hidden: true })
      .filter((b) => b.getAttribute("aria-current") === "page");
    expect(current.map((b) => b.textContent)).toEqual(["Freelancers"]);
  });

  it("falls back to a generic summary without a current app", () => {
    render(<AppSwitcher action={action} />);
    expect(screen.getByText("Choose app", { selector: "summary" })).toBeTruthy();
  });
});

describe("AppSelection", () => {
  it("lists every app with its use case", () => {
    render(<AppSelection action={action} />);
    expect(screen.getByRole("heading", { name: "Choose your app" })).toBeTruthy();
    for (const app of APP_LIST) {
      expect(screen.getByRole("button", { name: app.name }).getAttribute("value")).toBe(app.id);
      expect(screen.getByText(app.useCase)).toBeTruthy();
    }
  });
});
