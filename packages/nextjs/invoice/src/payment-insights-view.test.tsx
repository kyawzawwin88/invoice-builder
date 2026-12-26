import { render, screen } from "@testing-library/react";
import { CustomerPaymentInsights } from "./payment-insights-view";

describe("CustomerPaymentInsights", () => {
  it("shows the metrics rounded, without a flag for a good payer", () => {
    render(
      <CustomerPaymentInsights locale={{ language: "en", term: "customer" }}
        insights={{ enough: true, paidCount: 3, averageDaysToPay: 20.4, onTimeRate: 2 / 3, lateCount: 1, lastPaidAt: new Date("2026-03-05T00:00:00Z"), latePayer: false }}
      />,
    );
    expect(screen.getByText("20 days")).toBeTruthy();
    expect(screen.getByText("67%")).toBeTruthy();
    expect(screen.queryByText("Late payer")).toBeNull();
    expect(screen.getByText("Paid late").nextElementSibling?.textContent).toBe("1");
    expect(screen.getByText("Last payment").nextElementSibling?.textContent).toBe("Mar 5, 2026");
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  it("flags a late payer", () => {
    render(
      <CustomerPaymentInsights locale={{ language: "en", term: "customer" }}
        insights={{ enough: true, paidCount: 4, averageDaysToPay: 40, onTimeRate: 0.25, lateCount: 3, lastPaidAt: new Date("2026-03-05T00:00:00Z"), latePayer: true }}
      />,
    );
    expect(screen.getByText("Late payer")).toBeTruthy();
    expect(screen.getByText("25%")).toBeTruthy();
  });

  it("shows the progress instead of metrics, still flagging a severely overdue customer", () => {
    render(<CustomerPaymentInsights locale={{ language: "en", term: "customer" }} insights={{ enough: false, paidCount: 1, latePayer: true }} />);
    expect((screen.getByRole("progressbar", { name: "1 of 3 paid invoices needed" }) as HTMLProgressElement).value).toBe(1);
    expect(screen.queryByText("Average days to pay")).toBeNull();
    expect(screen.getByText("Late payer")).toBeTruthy();
  });
});
