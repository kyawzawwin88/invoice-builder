import { render, screen } from "@testing-library/react";
import { EditorFields } from "./editor-fields";
import { EMPTY_VALUES } from "./validation";

describe("EditorFields without a customer picker", () => {
  it("leaves the picker out and prefixes every id, label and error", () => {
    const errors = { sellerName: "Bad seller", billingAddress: "Bad address" };
    render(<EditorFields idPrefix="x-" values={EMPTY_VALUES} errors={errors} onChange={() => undefined} />);
    expect(screen.queryByRole("combobox", { name: "Customer" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Add new customer" })).toBeNull();
    const seller = screen.getByLabelText("Seller name");
    expect(seller.id).toBe("x-sellerName");
    expect(seller.getAttribute("aria-describedby")).toBe("x-sellerName-error");
    expect(screen.getByLabelText("Billing address").getAttribute("aria-describedby")).toBe("x-billingAddress-error");
    expect(screen.getByRole("region", { name: "Bill to" }).getAttribute("aria-labelledby")).toBe("x-invoice-customer-title");
  });
});
