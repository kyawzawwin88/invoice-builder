import { render, screen } from "@testing-library/react";
import { CustomerPaymentInsights } from "./payment-insights-view";

describe("CustomerPaymentInsights", () => {
  it("shows the metrics rounded, without a flag for a good payer", () => {
    render(
      <CustomerPaymentInsights
        insights={{ enough: true, paidCount: 3, averageDaysToPay: 20.4, onTimeRate: 2 / 3, latePayer: false }}
      />,
    );
    expect(screen.getByText("20 days")).toBeTruthy();
    expect(screen.getByText("67%")).toBeTruthy();
    expect(screen.queryByText("Late payer")).toBeNull();
    expect(screen.queryByText(/Not enough data/)).toBeNull();
  });

  it("flags a late payer", () => {
    render(
      <CustomerPaymentInsights
        insights={{ enough: true, paidCount: 4, averageDaysToPay: 40, onTimeRate: 0.25, latePayer: true }}
      />,
    );
    expect(screen.getByText("Late payer")).toBeTruthy();
    expect(screen.getByText("25%")).toBeTruthy();
  });

  it("shows not enough data instead of metrics, still flagging a severely overdue customer", () => {
    render(<CustomerPaymentInsights insights={{ enough: false, paidCount: 1, latePayer: true }} />);
    expect(screen.getByText(/Not enough data/)).toBeTruthy();
    expect(screen.queryByText("Average days to pay")).toBeNull();
    expect(screen.getByText("Late payer")).toBeTruthy();
  });
});
