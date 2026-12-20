import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AppSwitcher } from "./app-switcher";
import { APP_LIST } from "./catalog";

const open = () => {
  const input = screen.getByRole("combobox", { name: "Switch app" });
  fireEvent.click(input);
  fireEvent.keyDown(input, { key: "ArrowDown" });
  return input as HTMLInputElement;
};

describe("AppSwitcher", () => {
  it("shows the current app as the selected value", () => {
    render(<AppSwitcher appId="recruitment" action={async () => {}} />);
    expect((screen.getByRole("combobox") as HTMLInputElement).value).toBe("Recruitment agencies");
  });

  it("shows an empty input without a current app", () => {
    render(<AppSwitcher action={async () => {}} />);
    const input = screen.getByRole("combobox") as HTMLInputElement;
    expect(input.value).toBe("");
    expect(input.placeholder).toBe("Choose app");
  });

  it("lists every app in a listbox when opened", async () => {
    render(<AppSwitcher appId="freelancers" action={async () => {}} />);
    open();
    const options = await screen.findAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual(APP_LIST.map((a) => a.name));
    expect(screen.getByRole("listbox", { name: "Invoice Builder apps" })).toBeTruthy();
  });

  it("filters by name and shows a message when nothing matches", async () => {
    render(<AppSwitcher appId="freelancers" action={async () => {}} />);
    const input = open();
    fireEvent.change(input, { target: { value: "cross" } });
    await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(1));
    expect(screen.getByRole("option").textContent).toBe("Cross-border businesses");
    fireEvent.change(input, { target: { value: "zzz" } });
    await waitFor(() => expect(screen.getByText("No matching apps")).toBeTruthy());
    expect(screen.queryAllByRole("option")).toHaveLength(0);
  });

  it("submits the chosen appId to the server action", async () => {
    const action = vi.fn<(data: FormData) => Promise<void>>(async () => {});
    render(<AppSwitcher appId="freelancers" action={action} />);
    open();
    const option = (await screen.findAllByRole("option")).find((o) => o.textContent === "Subcontractors");
    await act(async () => {
      fireEvent.click(option as HTMLElement);
    });
    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    expect(action.mock.calls[0][0].get("appId")).toBe("subcontractors");
  });

  it("does not submit when the current app is chosen again", async () => {
    const action = vi.fn<(data: FormData) => Promise<void>>(async () => {});
    render(<AppSwitcher appId="freelancers" action={action} />);
    open();
    const option = (await screen.findAllByRole("option")).find((o) => o.textContent === "Freelancers");
    await act(async () => {
      fireEvent.click(option as HTMLElement);
    });
    expect(action).not.toHaveBeenCalled();
  });

  it("closes on Escape", async () => {
    render(<AppSwitcher appId="freelancers" action={async () => {}} />);
    const input = open();
    await screen.findAllByRole("option");
    fireEvent.keyDown(input, { key: "Escape" });
    await waitFor(() => expect(screen.queryAllByRole("option")).toHaveLength(0));
  });

  it("selects the highlighted app with the keyboard", async () => {
    const action = vi.fn<(data: FormData) => Promise<void>>(async () => {});
    render(<AppSwitcher appId="freelancers" action={action} />);
    const input = open();
    await screen.findAllByRole("option");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    await act(async () => {
      fireEvent.keyDown(input, { key: "Enter" });
    });
    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    expect(action.mock.calls[0][0].get("appId")).not.toBe("freelancers");
  });
});
