package invoicepdf

import (
	"bytes"
	"strings"

	"github.com/go-pdf/fpdf"
)

// Page measurements in millimetres.
const (
	margin     = 15.0
	lineHeight = 6.0
	gap        = 6.0
)

// document writes wrapped text onto A4 pages, breaking pages itself so nothing is cut off.
type document struct {
	pdf *fpdf.Fpdf
	// tr converts to Windows-1252, the core fonts' encoding; other characters are replaced.
	tr func(string) string
}

func newDocument(inv Invoice) document {
	pdf := fpdf.New("P", "mm", "A4", "")
	// Fixed metadata and object order keep the bytes identical on every rendering.
	pdf.SetCatalogSort(true)
	pdf.SetCreationDate(inv.IssuedAt.UTC())
	pdf.SetModificationDate(inv.IssuedAt.UTC())
	pdf.SetTitle("Invoice "+inv.Number, true)
	pdf.SetMargins(margin, margin, margin)
	pdf.SetAutoPageBreak(false, margin)
	pdf.SetTextColor(0x17, 0x2B, 0x3A)
	pdf.AddPage()
	return document{pdf: pdf, tr: pdf.UnicodeTranslatorFromDescriptor("")}
}

func (d document) font(style string, size float64) {
	d.pdf.SetFont("Helvetica", style, size)
}

// width is the printable width of a page.
func (d document) width() float64 {
	page, _ := d.pdf.GetPageSize()
	return page - 2*margin
}

// fits reports whether a block of this height still fits on the current page.
func (d document) fits(height float64) bool {
	_, page := d.pdf.GetPageSize()
	return d.pdf.GetY()+height <= page-margin
}

// ensure starts a new page when a block of this height would not fit.
func (d document) ensure(height float64) {
	if !d.fits(height) {
		d.pdf.AddPage()
	}
}

// wrap splits text into encoded lines that fit the width in the current font, keeping its line breaks.
func (d document) wrap(text string, width float64) []string {
	text = strings.NewReplacer("\r\n", "\n", "\r", "\n", "\t", " ").Replace(text)
	var lines []string
	for _, line := range d.pdf.SplitLines([]byte(d.tr(strings.TrimSpace(text))), width) {
		lines = append(lines, string(line))
	}
	return lines
}

// paragraph writes text across the page, one line at a time.
func (d document) paragraph(style string, size float64, align, text string) {
	d.font(style, size)
	for _, line := range d.wrap(text, d.width()) {
		d.ensure(lineHeight)
		d.pdf.CellFormat(0, lineHeight, line, "", 1, align, false, 0, "")
	}
}

// output returns the finished PDF, or no bytes at all when any step failed.
func (d document) output() ([]byte, error) {
	var out bytes.Buffer
	if err := d.pdf.Output(&out); err != nil {
		return nil, err
	}
	return out.Bytes(), nil
}
