import { fireEvent, render, screen } from "@testing-library/react";
import { GlassTabs } from "./glass-tabs";

const items = [
  { id: "one", label: "One", content: <input aria-label="first field" /> },
  { id: "two", label: "Two", content: <p>Second</p> },
  { id: "three", label: "Three", content: <p>Third</p> },
];

describe("GlassTabs", () => {
  it("selects the first tab by default and keeps every panel mounted", () => {
    render(<GlassTabs label="Sections" items={items} />);
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["One", "Two", "Three"]);
    expect(tabs.map((tab) => tab.getAttribute("aria-selected"))).toEqual(["true", "false", "false"]);
    expect(tabs.map((tab) => tab.tabIndex)).toEqual([0, -1, -1]);
    expect(screen.getByRole("tablist", { name: "Sections" })).toBeTruthy();
    const panels = document.querySelectorAll("[role=tabpanel]");
    expect(Array.from(panels).map((panel) => (panel as HTMLElement).hidden)).toEqual([false, true, true]);
    expect(screen.getByText("Second")).toBeTruthy();
  });

  it("links each tab to its panel with aria-controls and aria-labelledby", () => {
    render(<GlassTabs label="Sections" items={items} />);
    const tab = screen.getByRole("tab", { name: "Two" });
    const panel = document.getElementById(tab.getAttribute("aria-controls") ?? "");
    expect(panel?.getAttribute("role")).toBe("tabpanel");
    expect(panel?.getAttribute("aria-labelledby")).toBe(tab.id);
  });

  it("starts on the default tab when it exists and on the first tab when it does not", () => {
    const { unmount } = render(<GlassTabs label="Sections" items={items} defaultTab="three" />);
    expect(screen.getByRole("tab", { name: "Three" }).getAttribute("aria-selected")).toBe("true");
    unmount();
    render(<GlassTabs label="Sections" items={items} defaultTab="missing" />);
    expect(screen.getByRole("tab", { name: "One" }).getAttribute("aria-selected")).toBe("true");
  });

});

describe("GlassTabs selection", () => {
  it("selects a tab on click and shows only its panel", () => {
    render(<GlassTabs label="Sections" items={items} />);
    fireEvent.click(screen.getByRole("tab", { name: "Two" }));
    expect(screen.getByRole("tab", { name: "Two" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tabpanel", { name: "Two" })).toBeTruthy();
    expect(screen.queryByRole("tabpanel", { name: "One" })).toBeNull();
  });

  it("moves selection and focus with the arrow keys, wrapping at both ends", () => {
    render(<GlassTabs label="Sections" items={items} />);
    const [one, two, three] = screen.getAllByRole("tab");
    fireEvent.keyDown(one, { key: "ArrowRight" });
    expect(document.activeElement).toBe(two);
    expect(two.getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(two, { key: "ArrowLeft" });
    expect(document.activeElement).toBe(one);
    fireEvent.keyDown(one, { key: "ArrowLeft" });
    expect(document.activeElement).toBe(three);
    fireEvent.keyDown(three, { key: "ArrowRight" });
    expect(document.activeElement).toBe(one);
  });

  it("jumps to the first and last tab with Home and End and ignores other keys", () => {
    render(<GlassTabs label="Sections" items={items} />);
    const [one, , three] = screen.getAllByRole("tab");
    fireEvent.keyDown(one, { key: "End" });
    expect(document.activeElement).toBe(three);
    fireEvent.keyDown(three, { key: "Home" });
    expect(document.activeElement).toBe(one);
    fireEvent.keyDown(one, { key: "a" });
    expect(one.getAttribute("aria-selected")).toBe("true");
  });
});
