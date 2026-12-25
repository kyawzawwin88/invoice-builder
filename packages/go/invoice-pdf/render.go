package invoicepdf

import (
	"fmt"
	"math/big"
)

// dateLayout matches the medium date the apps show, such as "Mar 1, 2026", in UTC.
const dateLayout = "Jan 2, 2006"

// Render returns the invoice as PDF bytes, or an error wrapping ErrInvalid and no PDF.
func Render(inv Invoice) ([]byte, error) {
	if err := inv.validate(); err != nil {
		return nil, err
	}
	d := newDocument(inv)
	d.header(inv)
	d.party("From", inv.SellerName, inv.SellerBillingAddress)
	d.party("Bill to", inv.CustomerName, inv.BillingAddress)
	d.table(inv)
	d.totals(inv)
	d.instructions(inv)
	return d.output()
}

func (d document) header(inv Invoice) {
	d.paragraph("B", 20, "L", "Invoice")
	d.paragraph("", 11, "L", "Invoice number: "+inv.Number)
	d.paragraph("", 11, "L", "Issue date: "+inv.IssuedAt.UTC().Format(dateLayout))
	d.paragraph("", 11, "L", "Due date: "+inv.DueDate.UTC().Format(dateLayout))
}

// party writes a heading, a name and a multi-line billing address.
func (d document) party(title, name, address string) {
	d.pdf.Ln(gap)
	d.ensure(3 * lineHeight)
	d.paragraph("B", 11, "L", title)
	d.paragraph("", 11, "L", name)
	d.paragraph("", 11, "L", address)
}

// totals prints the stored amounts together on one page; they are never recalculated.
func (d document) totals(inv Invoice) {
	d.pdf.Ln(gap)
	d.ensure(3 * lineHeight)
	tax := "Tax"
	if inv.TaxRate != nil {
		tax += " (" + number(*inv.TaxRate) + "%)"
	}
	amount := func(minor int64) string { return money(big.NewInt(minor), inv.Currency) }
	d.paragraph("", 11, "R", "Subtotal: "+amount(inv.Totals.Subtotal))
	d.paragraph("", 11, "R", tax+": "+amount(inv.Totals.Tax))
	d.paragraph("B", 12, "R", "Total: "+amount(inv.Totals.Total))
}

// instructions are built only from issued values; no bank details are stored anywhere.
func (d document) instructions(inv Invoice) {
	d.pdf.Ln(gap)
	d.ensure(5 * lineHeight)
	d.paragraph("B", 11, "L", "Payment instructions")
	d.paragraph("", 11, "L", fmt.Sprintf("Amount to pay: %s by %s",
		money(big.NewInt(inv.Totals.Total), inv.Currency), inv.DueDate.UTC().Format(dateLayout)))
	d.paragraph("", 11, "L", fmt.Sprintf("Payment terms: %d days", inv.PaymentTerms))
	d.paragraph("", 11, "L", "Pay to: "+inv.SellerName)
	d.paragraph("", 11, "L", "Payment reference: "+inv.Number)
}
