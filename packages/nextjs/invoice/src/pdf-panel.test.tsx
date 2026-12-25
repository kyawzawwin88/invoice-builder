import { act, fireEvent, render, screen } from "@testing-library/react";
import { InvoicePdf } from "./pdf-panel";

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const show = (view: Parameters<typeof InvoicePdf>[0]["view"], action: Parameters<typeof InvoicePdf>[0]["action"] = vi.fn(async () => undefined)) =>
  render(<InvoicePdf view={view} action={action} downloadHref="/invoices/i1/pdf" />);

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("InvoicePdf", () => {
  it("offers to generate a PDF that was never requested", async () => {
    const action = vi.fn(async () => undefined);
    show({ status: "none" }, action);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Generate PDF" }));
    });
    expect(action).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows a pending job, refreshing until it is no longer pending", () => {
    vi.useFakeTimers();
    const { unmount } = show({ status: "pending" });
    expect(screen.getByRole("status").textContent).toContain("Generating the PDF");
    expect(screen.queryByRole("button")).toBeNull();
    vi.advanceTimersByTime(3000);
    expect(router.refresh).toHaveBeenCalledTimes(1);
    unmount();
    vi.advanceTimersByTime(3000);
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });

  it("offers the download of a ready PDF", () => {
    show({ status: "ready" });
    expect(screen.getByRole("link", { name: "Download PDF" }).getAttribute("href")).toBe("/invoices/i1/pdf");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("says why it failed and offers a retry", () => {
    show({ status: "failed", message: "The PDF took too long." });
    expect(screen.getByRole("status").textContent).toBe("The PDF took too long. Press Retry PDF to try again.");
    expect(screen.getByRole("button", { name: "Retry PDF" })).toBeTruthy();
  });

  it("announces a refusal until it is dismissed, even once the PDF section is gone", async () => {
    const action = vi.fn(async () => ({ error: "A void invoice has no PDF." }));
    const { rerender } = show({ status: "none" }, action);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Generate PDF" }));
    });
    rerender(<InvoicePdf view={null} action={action} downloadHref="/invoices/i1/pdf" />);
    expect(screen.getByRole("alert").textContent).toContain("A void invoice has no PDF.");
    expect(screen.queryByRole("heading", { name: "PDF" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
