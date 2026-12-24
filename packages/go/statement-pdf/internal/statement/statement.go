// Package statement renders a customer statement of open invoices as a PDF.
package statement

import (
	"bytes"
	"fmt"

	"github.com/go-pdf/fpdf"
)

// Invoice is one open invoice line, as the Next.js app snapshotted it.
type Invoice struct {
	ID        string  `json:"id"`
	CreatedAt string  `json:"createdAt"`
	Status    string  `json:"status"`
	Amount    float64 `json:"amount"`
}

// Statement is everything the PDF shows; the worker never reads a database.
type Statement struct {
	CustomerName string
	Currency     string
	GeneratedAt  string
	Balance      float64
	Invoices     []Invoice
}

var statusLabels = map[string]string{"issued": "Issued", "due-soon": "Due soon", "overdue": "Overdue"}

func money(currency string, amount float64) string {
	return fmt.Sprintf("%s %.2f", currency, amount)
}

func label(status string) string {
	if text, ok := statusLabels[status]; ok {
		return text
	}
	return status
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
		pdf.CellFormat(40, 8, tr(money(s.Currency, invoice.Amount)), "", 1, "R", false, 0, "")
	}
	pdf.SetFont("Helvetica", "B", 12)
	pdf.CellFormat(140, 10, "Total balance", "T", 0, "L", false, 0, "")
	pdf.CellFormat(40, 10, tr(money(s.Currency, s.Balance)), "T", 1, "R", false, 0, "")

	var out bytes.Buffer
	if err := pdf.Output(&out); err != nil {
		return nil, err
	}
	return out.Bytes(), nil
}
