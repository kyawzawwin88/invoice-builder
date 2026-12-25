package statement

import (
	"bytes"
	"testing"
)

func TestRenderProducesPDF(t *testing.T) {
	out, err := Render(Statement{
		CustomerName: "Acme Ltd — Zürich",
		GeneratedAt:  "2026-03-01",
		Balances:     []Balance{{Currency: "USD", Amount: 6000}, {Currency: "JPY", Amount: 5000}},
		Invoices: []Invoice{
			{ID: "inv1", CreatedAt: "2026-02-01", Status: "overdue", Currency: "USD", Amount: 6000},
			{ID: "inv2", CreatedAt: "2026-02-10", Status: "due-soon", Currency: "JPY", Amount: 5000},
			{ID: "inv3", CreatedAt: "2026-02-11", Status: "custom", Currency: "USD"},
		},
	})
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.HasPrefix(out, []byte("%PDF-")) {
		t.Fatalf("output is not a PDF: %q", out[:8])
	}
}

func TestRenderEmptyStatement(t *testing.T) {
	out, err := Render(Statement{CustomerName: "Acme", Balances: []Balance{{Currency: "SGD"}}})
	if err != nil || !bytes.HasPrefix(out, []byte("%PDF-")) {
		t.Fatalf("Render() = %v, %v", out, err)
	}
}

func TestMoneyUsesEachCurrencysPrecision(t *testing.T) {
	for _, c := range []struct {
		currency string
		amount   int64
		want     string
	}{
		{"USD", 0, "USD 0.00"},
		{"USD", 5, "USD 0.05"},
		{"USD", 6000, "USD 60.00"},
		{"EUR", 123456789, "EUR 1,234,567.89"},
		{"JPY", 0, "JPY 0"},
		{"JPY", 5000, "JPY 5,000"},
	} {
		if got := money(c.currency, c.amount); got != c.want {
			t.Errorf("money(%s, %d) = %q, want %q", c.currency, c.amount, got, c.want)
		}
	}
}

func TestLabel(t *testing.T) {
	if label("overdue") != "Overdue" || label("issued") != "Issued" || label("x") != "x" {
		t.Fatal("label mapping")
	}
}
