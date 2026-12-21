import { act, fireEvent, render, screen } from "@testing-library/react";
import { ActionToolbar } from "./action-toolbar";
import { renderToString } from "react-dom/server";
import { Toast } from "./toast";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("Toast", () => {
  it("announces a success politely", () => {
    render(<Toast tone="success" onDismiss={() => {}}>Saved.</Toast>);
    expect(screen.getByRole("status").textContent).toBe("Saved.");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("announces an error at once", () => {
    render(<Toast tone="error" onDismiss={() => {}}>Failed.</Toast>);
    expect(screen.getByRole("alert").textContent).toBe("Failed.");
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("sits on a glass surface and uses the accent and danger tokens", () => {
    const { rerender } = render(<Toast tone="success" onDismiss={() => {}}>A</Toast>);
    expect(document.body.querySelector(".liqui-glass")).not.toBeNull();
    expect(document.body.innerHTML).toContain("var(--lq-accent)");
    rerender(<Toast tone="error" onDismiss={() => {}}>A</Toast>);
    expect(document.body.innerHTML).toContain("var(--lq-danger)");
    expect(document.body.innerHTML).not.toContain("--ib-");
  });

});

describe("Toast dismissal", () => {
  it("offers one follow-up action and does not time out after it is used", () => {
    const onDismiss = vi.fn();
    const onClick = vi.fn();
    render(<Toast tone="success" onDismiss={onDismiss} action={{ label: "Undo", onClick }}>Removed.</Toast>);
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    act(() => vi.advanceTimersByTime(10000));
    expect(onClick).toHaveBeenCalledOnce();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it("dismisses on click", () => {
    const onDismiss = vi.fn();
    render(<Toast tone="success" onDismiss={onDismiss}>Saved.</Toast>);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it("dismisses itself after the default 6 seconds", () => {
    const onDismiss = vi.fn();
    render(<Toast tone="success" onDismiss={onDismiss}>Saved.</Toast>);
    act(() => vi.advanceTimersByTime(5999));
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it("honours a custom duration and stops the timer on unmount", () => {
    const onDismiss = vi.fn();
    const { unmount } = render(<Toast tone="error" duration={1000} onDismiss={onDismiss}>x</Toast>);
    act(() => vi.advanceTimersByTime(1000));
    expect(onDismiss).toHaveBeenCalledOnce();
    unmount();
    act(() => vi.advanceTimersByTime(10_000));
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it("calls the latest onDismiss without restarting the timer", () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = render(<Toast tone="success" duration={1000} onDismiss={first}>x</Toast>);
    act(() => vi.advanceTimersByTime(500));
    rerender(<Toast tone="success" duration={1000} onDismiss={second}>x</Toast>);
    act(() => vi.advanceTimersByTime(500));
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledOnce();
  });

});

describe("Toast placement", () => {
  it("renders on document.body, outside a toolbar and any glass around its owner", () => {
    const { container } = render(
      <ActionToolbar label="Actions">
        <Toast tone="success" onDismiss={() => {}}>Saved.</Toast>
      </ActionToolbar>,
    );
    const status = screen.getByRole("status");
    expect(container.contains(status)).toBe(false);
    expect(status.closest('[role="toolbar"]')).toBeNull();
    expect(screen.getByRole("button", { name: "Dismiss" }).closest('[role="toolbar"]')).toBeNull();
    expect(document.body.contains(status)).toBe(true);
  });

  it("stops the timer when dismissed by hand", () => {
    const onDismiss = vi.fn();
    render(<Toast tone="success" onDismiss={onDismiss}>Saved.</Toast>);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    act(() => vi.advanceTimersByTime(10_000));
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it("renders nothing on the server, which has no document to portal into", () => {
    expect(renderToString(<Toast tone="success" onDismiss={() => {}}>Saved.</Toast>)).toBe("");
  });
});
