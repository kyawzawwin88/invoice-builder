// Package statement renders a customer statement of open invoices as a PDF.
package statement

import (
	"bytes"
	"fmt"

	"github.com/go-pdf/fpdf"
)

// Invoice is one open invoice line, as the Next.js app snapshotted it.
type Invoice struct {
	ID        string
	CreatedAt string
	Status    string
	Currency  string
	// Amount is what is still owed, in the currency's minor units.
	Amount int64
}

// Balance is the total owed in one currency, in its minor units.
type Balance struct {
	Currency string
	Amount   int64
}

// Statement is everything the PDF shows; the worker never reads a database.
type Statement struct {
	CustomerName string
	GeneratedAt  string
	// Balances are never added together; they are listed in the order given.
	Balances []Balance
	Invoices []Invoice
}

var statusLabels = map[string]string{"issued": "Issued", "due-soon": "Due soon", "overdue": "Overdue"}

// Digits is the ISO 4217 minor-unit precision, the same rule the apps use.
func Digits(currency string) int {
	if currency == "JPY" {
		return 0
	}
	return 2
}

// grouped writes a whole number with a comma between thousands.
func grouped(whole string) string {
	for i := len(whole) - 3; i > 0; i -= 3 {
		whole = whole[:i] + "," + whole[i:]
	}
	return whole
}

// money formats non-negative minor units with integer arithmetic, so no float error appears.
func money(currency string, amount int64) string {
	digits := Digits(currency)
	text := fmt.Sprintf("%0*d", digits+1, amount)
	whole, fraction := text[:len(text)-digits], text[len(text)-digits:]
	if digits > 0 {
		fraction = "." + fraction
	}
	return currency + " " + grouped(whole) + fraction
}

func label(status string) string {
	if text, ok := statusLabels[status]; ok {
		return text
	}
	return status
}

// totals writes one total line for each currency.
func totals(pdf *fpdf.Fpdf, tr func(string) string, balances []Balance) {
	pdf.SetFont("Helvetica", "B", 12)
	border := "T"
	for _, balance := range balances {
		pdf.CellFormat(140, 10, "Total balance", border, 0, "L", false, 0, "")
		pdf.CellFormat(40, 10, tr(money(balance.Currency, balance.Amount)), border, 1, "R", false, 0, "")
		border = ""
	}
}

// Render returns the PDF bytes. Text is Latin-1 transliterated by the core fonts, so
// unsupported characters are replaced rather than failing the whole statement.
func Render(s Statement) ([]byte, error) {
	pdf := fpdf.New("P", "mm", "A4", "")
	tr := pdf.UnicodeTranslatorFromDescriptor("")
	pdf.SetTitle("Statement of open invoices", false)
	pdf.AddPage()
	pdf.SetTextColor(0x17, 0x2B, 0x3A)
	pdf.SetFont("Helvetica", "B", 20)
	pdf.CellFormat(0, 12, "Statement of open invoices", "", 1, "L", false, 0, "")
	pdf.SetFont("Helvetica", "", 12)
	pdf.CellFormat(0, 7, tr(s.CustomerName), "", 1, "L", false, 0, "")
	pdf.SetTextColor(0x50, 0x66, 0x76)
	pdf.CellFormat(0, 7, "Generated "+tr(s.GeneratedAt), "", 1, "L", false, 0, "")
	pdf.Ln(6)

	pdf.SetTextColor(0x17, 0x2B, 0x3A)
	pdf.SetFont("Helvetica", "B", 11)
	pdf.SetFillColor(0xF4, 0xF8, 0xFA)
	pdf.CellFormat(70, 8, "Invoice", "B", 0, "L", true, 0, "")
	pdf.CellFormat(40, 8, "Created", "B", 0, "L", true, 0, "")
	pdf.CellFormat(30, 8, "Status", "B", 0, "L", true, 0, "")
	pdf.CellFormat(40, 8, "Amount", "B", 1, "R", true, 0, "")
	pdf.SetFont("Helvetica", "", 11)
	if len(s.Invoices) == 0 {
		pdf.CellFormat(0, 9, "No open invoices", "", 1, "L", false, 0, "")
	}
	for _, invoice := range s.Invoices {
		pdf.CellFormat(70, 8, tr(invoice.ID), "", 0, "L", false, 0, "")
		pdf.CellFormat(40, 8, tr(invoice.CreatedAt), "", 0, "L", false, 0, "")
		pdf.CellFormat(30, 8, tr(label(invoice.Status)), "", 0, "L", false, 0, "")
		pdf.CellFormat(40, 8, tr(money(invoice.Currency, invoice.Amount)), "", 1, "R", false, 0, "")
	}
	totals(pdf, tr, s.Balances)

	var out bytes.Buffer
	err := pdf.Output(&out)
	return out.Bytes(), err
}
