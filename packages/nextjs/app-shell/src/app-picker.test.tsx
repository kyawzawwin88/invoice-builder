import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { AppSelection } from "./app-picker";
import { LocaleProvider } from "./i18n/client";
import { APP_LIST } from "./catalog";

const action = async () => {};

describe("AppSelection", () => {
  it("renders one button per app", () => {
    render(<AppSelection action={action} />);
    expect(screen.getAllByRole("button")).toHaveLength(APP_LIST.length);
  });

  it("lists every app with its use case", () => {
    render(<AppSelection action={action} />);
    expect(screen.getByRole("heading", { name: "Choose your app" })).toBeTruthy();
    const tiles = screen.getAllByRole("button");
    for (const [index, app] of APP_LIST.entries()) {
      const tile = tiles[index];
      expect(tile.getAttribute("value")).toBe(app.id);
      expect(within(tile).getByText(app.name)).toBeTruthy();
      expect(within(tile).getByText(app.useCase)).toBeTruthy();
    }
  });
});

const tile = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name}`) }) as HTMLButtonElement;
const tiles = () => screen.getAllByRole("button") as HTMLButtonElement[];
const status = () => screen.getByRole("status");
const spinners = () => document.querySelectorAll(".animate-spin");

const unfinished: (() => void)[] = [];
const finishAll = () => act(async () => unfinished.splice(0).forEach((resolve) => resolve()));

/** An action that stays pending until `finishAll` is called. */
const pendingAction = () =>
  vi.fn<(data: FormData) => Promise<void>>(() => new Promise<void>((resolve) => unfinished.push(resolve)));

/** `detail: 0` is the click a browser sends for Enter or Space on a focused button. */
const activate = (element: HTMLElement, detail = 1) => act(async () => void fireEvent.click(element, { detail }));

describe("AppSelection progress", () => {
  // React joins async form actions together, so one left pending would hold the next test's form pending too.
  afterEach(finishAll);

  it("shows nothing pending on open, with every tile enabled", () => {
    render(<AppSelection appId="freelancers" action={action} />);
    expect(tiles().every((button) => !button.disabled && !button.hasAttribute("aria-busy"))).toBe(true);
    expect(status().textContent).toBe("");
    expect(spinners()).toHaveLength(0);
  });

  it("marks only the chosen tile busy and announces the app being opened", async () => {
    const submit = pendingAction();
    render(<AppSelection action={submit} />);
    await activate(tile("Freelancers"));
    const chosen = tile("Freelancers");
    expect(chosen.getAttribute("aria-busy")).toBe("true");
    expect(chosen.querySelector('.animate-spin[aria-hidden="true"]')).toBeTruthy();
    expect(within(chosen).getByText("Freelancers")).toBeTruthy();
    expect(within(chosen).getByText(APP_LIST[0].useCase)).toBeTruthy();
    expect(tiles().filter((button) => button.hasAttribute("aria-busy"))).toEqual([chosen]);
    expect(spinners()).toHaveLength(1);
    expect(status().textContent).toBe("Opening Freelancers…");
  });

  it("disables every tile so a second choice submits nothing", async () => {
    const submit = pendingAction();
    render(<AppSelection action={submit} />);
    await activate(tile("Freelancers"));
    expect(tiles().every((button) => button.disabled)).toBe(true);
    for (const button of tiles()) await activate(button);
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["pointer", 1],
    ["keyboard", 0],
  ])("submits the appId once when activated by %s", async (_input, detail) => {
    const submit = pendingAction();
    render(<AppSelection action={submit} />);
    const button = tile("Subcontractors");
    button.focus();
    expect(document.activeElement).toBe(button);
    await activate(button, detail);
    expect(submit).toHaveBeenCalledTimes(1);
    expect(submit.mock.calls[0][0].get("appId")).toBe("subcontractors");
  });
});

describe("AppSelection progress announcements", () => {
  afterEach(finishAll);

  it("clears the progress when the submission ends on the same page", async () => {
    const submit = pendingAction();
    render(<AppSelection action={submit} />);
    await activate(tile("Freelancers"));
    await finishAll();
    expect(tiles().every((button) => !button.disabled && !button.hasAttribute("aria-busy"))).toBe(true);
    expect(status().textContent).toBe("");
    expect(spinners()).toHaveLength(0);
  });

  it("announces the app being opened in Burmese", async () => {
    render(
      <LocaleProvider language="my" term="client">
        <AppSelection action={pendingAction()} />
      </LocaleProvider>,
    );
    await activate(tile("အလွတ်တန်း"));
    expect(status().textContent).toBe("အလွတ်တန်း လုပ်ကိုင်သူများ ကို ဖွင့်နေသည်…");
  });
});
