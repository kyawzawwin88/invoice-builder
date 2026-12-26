import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AppSwitcher } from "./app-switcher";
import { APP_LIST } from "./catalog";

const trigger = () => screen.getByRole("combobox", { name: "Switch app" });

const choose = async (option: HTMLElement) => {
  await act(async () => {
    fireEvent.pointerEnter(option);
    fireEvent.pointerMove(option);
    fireEvent.pointerDown(option, { pointerType: "mouse" });
    fireEvent.mouseUp(option);
    fireEvent.click(option, { detail: 1 });
  });
};

const open = async () => {
  const el = trigger();
  fireEvent.keyDown(el, { key: "ArrowDown" });
  await screen.findAllByRole("option");
  return el;
};

describe("AppSwitcher", () => {
  it("shows the current app name on the default glass trigger", () => {
    render(<AppSwitcher appId="recruitment" action={async () => {}} />);
    expect(trigger().querySelector(":scope > .liqui-glass__content, :scope > div")).toBeTruthy();
    expect(trigger().textContent).toContain("Recruitment agencies");
  });

  it("shows the placeholder without a current app", () => {
    render(<AppSwitcher action={async () => {}} />);
    expect(trigger().textContent).toContain("Choose app");
  });

  it("lists every app and marks the current one selected", async () => {
    render(<AppSwitcher appId="freelancers" action={async () => {}} />);
    await open();
    const options = screen.getAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual(APP_LIST.map((a) => a.name));
    const selected = options.filter((o) => o.getAttribute("aria-selected") === "true");
    expect(selected.map((o) => o.textContent)).toEqual(["Freelancers"]);
  });

  it("submits the chosen appId to the server action", async () => {
    const action = vi.fn<(data: FormData) => Promise<void>>(async () => {});
    render(<AppSwitcher appId="freelancers" action={action} />);
    await open();
    const option = screen.getAllByRole("option").find((o) => o.textContent === "Subcontractors");
    await choose(option as HTMLElement);
    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    expect(action.mock.calls[0][0].get("appId")).toBe("subcontractors");
  });

  it("does not submit when the current app is chosen again", async () => {
    const action = vi.fn<(data: FormData) => Promise<void>>(async () => {});
    render(<AppSwitcher appId="freelancers" action={action} />);
    await open();
    const option = screen.getAllByRole("option").find((o) => o.textContent === "Freelancers");
    await choose(option as HTMLElement);
    expect(action).not.toHaveBeenCalled();
  });
});

describe("AppSwitcher current app", () => {
  const disabled = () =>
    screen
      .getAllByRole("option")
      .filter((o) => o.getAttribute("aria-disabled") === "true")
      .map((o) => o.textContent);

  it("disables only the current app's option, which stays selected", async () => {
    render(<AppSwitcher appId="freelancers" action={async () => {}} />);
    await open();
    expect(disabled()).toEqual(["Freelancers"]);
    const current = screen.getByRole("option", { name: "Freelancers" });
    expect(current.getAttribute("aria-selected")).toBe("true");
  });

  it("enables every option without a current app", async () => {
    render(<AppSwitcher action={async () => {}} />);
    await open();
    expect(screen.getAllByRole("option")).toHaveLength(APP_LIST.length);
    expect(disabled()).toEqual([]);
  });

  it.each(["Enter", " "])("does nothing when the current app is activated with %j", async (key) => {
    const action = vi.fn<(data: FormData) => Promise<void>>(async () => {});
    render(<AppSwitcher appId="freelancers" action={action} />);
    await open();
    const current = screen.getByRole("option", { name: "Freelancers" });
    await waitFor(() => expect(document.activeElement).toBe(current));
    await act(async () => {
      fireEvent.keyDown(current, { key });
      fireEvent.keyUp(current, { key });
    });
    expect(action).not.toHaveBeenCalled();
    expect(screen.getAllByRole("option")).toHaveLength(APP_LIST.length);
  });
});

describe("AppSwitcher keyboard", () => {
  it("closes on Escape without choosing", async () => {
    const action = vi.fn<(data: FormData) => Promise<void>>(async () => {});
    render(<AppSwitcher appId="freelancers" action={action} />);
    const el = await open();
    fireEvent.keyDown(el, { key: "Escape" });
    await waitFor(() => expect(screen.queryAllByRole("option")).toHaveLength(0));
    expect(action).not.toHaveBeenCalled();
  });

  it("opens with ArrowDown and chooses the highlighted app with the keyboard", async () => {
    const action = vi.fn<(data: FormData) => Promise<void>>(async () => {});
    render(<AppSwitcher appId="freelancers" action={action} />);
    fireEvent.keyDown(trigger(), { key: "ArrowDown" });
    await screen.findAllByRole("option");
    await waitFor(() => expect(document.activeElement?.getAttribute("role")).toBe("option"));
    fireEvent.keyDown(document.activeElement as Element, { key: "ArrowDown" });
    await act(async () => {
      fireEvent.keyDown(document.activeElement as Element, { key: "Enter" });
    });
    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    expect(action.mock.calls[0][0].get("appId")).not.toBe("freelancers");
  });
});
