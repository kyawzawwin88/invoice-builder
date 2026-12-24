package invoicepdf

import (
	"bytes"
	"encoding/json"
	"errors"
	"slices"
	"testing"
	"time"
)

func TestRenderShowsTheWholeInvoiceWithAddressLineBreaks(t *testing.T) {
	doc := render(t, sample())
	want := []string{
		"Invoice", "Invoice number: INV-0042", "Issue date: Mar 1, 2026", "Due date: Mar 31, 2026",
		"From", "North Studio (Pte)", "1 Harbour Road", "Level 2", "Singapore 049315",
		"Bill to", "Acme Ltd", "9 Market Street", "London", "EC1A 1BB",
		"Description", "Quantity", "Unit price", "Amount",
		"Design sprint", "2.5", "USD 400.00", "USD 1,000.00",
		"Subtotal: USD 1,000.00", "Tax (7.5%): USD 75.00", "Total: USD 1,075.00",
		"Payment instructions", "Amount to pay: USD 1,075.00 by Mar 31, 2026",
		"Payment terms: 30 days", "Pay to: North Studio (Pte)", "Payment reference: INV-0042",
	}
	if got := lines(doc); len(doc) != 1 || !slices.Equal(got, want) {
		t.Fatalf("pages=%d lines=%q", len(doc), got)
	}
}

func TestRenderGivesIdenticalBytesWithDatesTakenFromTheInvoice(t *testing.T) {
	first, err := Render(sample())
	if err != nil {
		t.Fatal(err)
	}
	// Repeated because map ordering would only differ on some runs.
	for range 30 {
		again, err := Render(sample())
		if err != nil || !bytes.Equal(first, again) {
			t.Fatalf("rendering changed: %v", err)
		}
	}
	for _, key := range []string{"/CreationDate (", "/ModDate ("} {
		if !bytes.Contains(first, []byte(key+"D:20260301093000")) {
			t.Errorf("%s is not the issue date", key)
		}
	}
	elsewhere := sample()
	elsewhere.IssuedAt = elsewhere.IssuedAt.In(time.FixedZone("x", 8*3600))
	if other, _ := Render(elsewhere); !bytes.Equal(first, other) {
		t.Error("bytes depend on the time zone of the input")
	}
}

func TestRenderRejectsIncompleteOrImpossibleInput(t *testing.T) {
	cases := map[string]func(*Invoice){
		"missing number":                  func(i *Invoice) { i.Number = " " },
		"missing issuedAt":                func(i *Invoice) { i.IssuedAt = time.Time{} },
		"missing dueDate":                 func(i *Invoice) { i.DueDate = time.Time{} },
		"missing sellerName":              func(i *Invoice) { i.SellerName = "" },
		"missing sellerBillingAddress":    func(i *Invoice) { i.SellerBillingAddress = "\n" },
		"missing customerName":            func(i *Invoice) { i.CustomerName = "" },
		"missing billingAddress":          func(i *Invoice) { i.BillingAddress = "" },
		"missing currency":                func(i *Invoice) { i.Currency = "" },
		"missing lineItems":               func(i *Invoice) { i.LineItems = nil },
		"missing totals":                  func(i *Invoice) { i.Totals = nil },
		"negative totals":                 func(i *Invoice) { i.Totals.Tax = -1 },
		"line 1 has an impossible number": func(i *Invoice) { i.LineItems[0].Quantity = -1 },
	}
	for reason, spoil := range cases {
		inv := sample()
		spoil(&inv)
		pdf, err := Render(inv)
		if pdf != nil || !errors.Is(err, ErrInvalid) || err.Error() != "invalid invoice: "+reason {
			t.Errorf("%s: pdf=%d err=%v", reason, len(pdf), err)
		}
	}
}

func TestInvoiceReadsTheStoredSnapshotNames(t *testing.T) {
	var inv Invoice
	err := json.Unmarshal([]byte(`{"number":"INV-1","issuedAt":"2026-03-01T09:30:00.000Z",
		"dueDate":"2026-03-31T00:00:00.000Z","sellerName":"S","sellerBillingAddress":"A",
		"customerId":"c","customerName":"C","billingAddress":"B","currency":"JPY","paymentTerms":14,
		"taxRate":null,"lineItems":[{"description":"d","quantity":3,"unitPrice":10.5}],
		"totals":{"subtotal":32,"tax":0,"total":32}}`), &inv)
	if err != nil || inv.TaxRate != nil {
		t.Fatalf("rate=%v err=%v", inv.TaxRate, err)
	}
	mustShow(t, render(t, inv), "Invoice number: INV-1", "Due date: Mar 31, 2026", "S", "A", "C", "B",
		"d", "3", "JPY 10.5", "JPY 32", "Tax: JPY 0", "Total: JPY 32", "Payment terms: 14 days")
}

func TestRenderPrintsStoredTotalsAndNoRateWhenNull(t *testing.T) {
	inv := sample()
	inv.TaxRate = nil
	inv.Totals = &Totals{Subtotal: 123000, Tax: 456, Total: 123456}
	mustShow(t, render(t, inv), "Subtotal: USD 1,230.00", "Tax: USD 4.56", "Total: USD 1,234.56")
}

func TestRenderZeroDecimalCurrency(t *testing.T) {
	inv := sample()
	inv.Currency = "JPY"
	inv.LineItems = []LineItem{{Description: "Part", Quantity: 3, UnitPrice: 10.5}}
	inv.Totals = &Totals{Subtotal: 1400, Tax: 100, Total: 1500}
	mustShow(t, render(t, inv), "JPY 10.5", "JPY 32", "Total: JPY 1,500")
}

func TestRenderReplacesCharactersOutsideWindows1252(t *testing.T) {
	inv := sample()
	inv.CustomerName = "Zoë 漢"
	mustShow(t, render(t, inv), "Zo\xeb .")
}

func TestOutputReturnsNoBytesWhenTheDocumentFailed(t *testing.T) {
	d := newDocument(sample())
	d.pdf.SetError(errors.New("broken"))
	if pdf, err := d.output(); pdf != nil || err == nil {
		t.Fatalf("pdf=%d err=%v", len(pdf), err)
	}
}
