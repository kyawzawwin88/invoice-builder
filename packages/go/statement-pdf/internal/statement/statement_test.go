package statement

import (
	"bytes"
	"testing"
)

func TestRenderProducesPDF(t *testing.T) {
	out, err := Render(Statement{
		CustomerName: "Acme Ltd — Zürich",
		Currency:     "USD",
		GeneratedAt:  "2026-03-01",
		Balance:      150.5,
		Invoices: []Invoice{
			{ID: "inv1", CreatedAt: "2026-02-01", Status: "overdue", Amount: 100},
			{ID: "inv2", CreatedAt: "2026-02-10", Status: "due-soon", Amount: 50.5},
			{ID: "inv3", CreatedAt: "2026-02-11", Status: "custom", Amount: 0},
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
	out, err := Render(Statement{CustomerName: "Acme", Currency: "SGD"})
	if err != nil || !bytes.HasPrefix(out, []byte("%PDF-")) {
		t.Fatalf("Render() = %v, %v", out, err)
	}
}

func TestMoneyAndLabel(t *testing.T) {
	if got := money("EUR", 1250); got != "EUR 1250.00" {
		t.Fatal(got)
	}
	if label("overdue") != "Overdue" || label("issued") != "Issued" || label("x") != "x" {
		t.Fatal("label mapping")
	}
}
