package invoicepdf

import (
	"math"
	"testing"
)

func TestLineAmountRoundsHalfAwayFromZeroExactly(t *testing.T) {
	cases := []struct {
		currency        string
		quantity, price float64
		want            string
	}{
		{"USD", 0.5, 0.01, "USD 0.01"},
		{"USD", 1.15, 0.1, "USD 0.12"}, // float arithmetic gives 0.11499…
		{"USD", 0.49, 0.01, "USD 0.00"},
		{"JPY", 1.5, 3, "JPY 5"},
		{"JPY", 0.49, 1, "JPY 0"},
		// Beyond float precision and int64.
		{"USD", 9000000000.01, 9000000000.01, "USD 81,000,000,000,180,000,000.00"},
		{"USD", 100000000.01, 100000000.01, "USD 10,000,000,002,000,000.00"},
	}
	for _, c := range cases {
		line := LineItem{Quantity: c.quantity, UnitPrice: c.price}
		if got := money(lineAmount(line, c.currency), c.currency); got != c.want {
			t.Errorf("%v × %v = %s, want %s", c.quantity, c.price, got, c.want)
		}
	}
}

func TestUnitPriceKeepsTypedDecimals(t *testing.T) {
	cases := map[string]string{
		unitPrice(10.5, "JPY"):    "JPY 10.5",
		unitPrice(10, "JPY"):      "JPY 10",
		unitPrice(1000.25, "JPY"): "JPY 1,000.25",
		unitPrice(0, "JPY"):       "JPY 0",
		unitPrice(10, "USD"):      "USD 10.00",
		unitPrice(0.05, "EUR"):    "EUR 0.05",
		unitPrice(1234567, "USD"): "USD 1,234,567.00",
	}
	for got, want := range cases {
		if got != want {
			t.Errorf("got %q, want %q", got, want)
		}
	}
}

func TestPrintableRejectsValuesWithoutExactHundredths(t *testing.T) {
	for _, value := range []float64{-0.01, math.NaN(), math.Inf(1), math.MaxFloat64} {
		if printable(value) {
			t.Errorf("%v accepted", value)
		}
	}
	if !printable(0) {
		t.Error("zero rejected")
	}
}
