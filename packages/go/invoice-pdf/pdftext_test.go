package invoicepdf

import (
	"bytes"
	"compress/zlib"
	"io"
	"regexp"
	"strconv"
	"strings"
	"testing"
	"time"
)

// text is one piece of text on a page; y grows upwards, as in PDF.
type text struct {
	x, y  float64
	value string
}

var (
	streams = regexp.MustCompile(`(?s)stream\n(.*?)\nendstream`)
	shown   = regexp.MustCompile(`BT (-?[\d.]+) (-?[\d.]+) Td \(((?:\\.|[^\\)])*)\)\s*Tj`)
	escapes = strings.NewReplacer(`\\`, `\`, `\(`, `(`, `\)`, `)`)
)

// pages decompresses each page's content stream; the core fonts embed no other stream.
func pages(t *testing.T, pdf []byte) [][]text {
	t.Helper()
	var out [][]text
	for _, stream := range streams.FindAllSubmatch(pdf, -1) {
		reader, err := zlib.NewReader(bytes.NewReader(stream[1]))
		if err != nil {
			t.Fatal(err)
		}
		content, err := io.ReadAll(reader)
		if err != nil {
			t.Fatal(err)
		}
		var page []text
		for _, m := range shown.FindAllStringSubmatch(string(content), -1) {
			x, _ := strconv.ParseFloat(m[1], 64)
			y, _ := strconv.ParseFloat(m[2], 64)
			page = append(page, text{x, y, escapes.Replace(m[3])})
		}
		out = append(out, page)
	}
	if count := bytes.Count(pdf, []byte("/Type /Page\n")); count != len(out) {
		t.Fatalf("%d pages but %d content streams", count, len(out))
	}
	return out
}

// lines lists every piece of text in reading order.
func lines(doc [][]text) []string {
	var out []string
	for _, page := range doc {
		for _, piece := range page {
			out = append(out, piece.value)
		}
	}
	return out
}

func render(t *testing.T, inv Invoice) [][]text {
	t.Helper()
	pdf, err := Render(inv)
	if err != nil {
		t.Fatal(err)
	}
	return pages(t, pdf)
}

// mustShow fails unless each value is a whole line of the PDF.
func mustShow(t *testing.T, doc [][]text, values ...string) {
	t.Helper()
	all := "\n" + strings.Join(lines(doc), "\n") + "\n"
	for _, value := range values {
		if !strings.Contains(all, "\n"+value+"\n") {
			t.Errorf("missing line %q in:%s", value, all)
		}
	}
}

func sample() Invoice {
	rate := 7.5
	return Invoice{
		Number:               "INV-0042",
		IssuedAt:             time.Date(2026, 3, 1, 9, 30, 0, 0, time.UTC),
		DueDate:              time.Date(2026, 3, 31, 0, 0, 0, 0, time.UTC),
		SellerName:           "North Studio (Pte)",
		SellerBillingAddress: "1 Harbour Road\r\nLevel 2\nSingapore 049315",
		CustomerName:         "Acme Ltd",
		BillingAddress:       "9 Market Street\nLondon\nEC1A 1BB",
		Currency:             "USD",
		PaymentTerms:         30,
		TaxRate:              &rate,
		LineItems:            []LineItem{{Description: "Design sprint", Quantity: 2.5, UnitPrice: 400}},
		Totals:               &Totals{Subtotal: 100000, Tax: 7500, Total: 107500},
	}
}
