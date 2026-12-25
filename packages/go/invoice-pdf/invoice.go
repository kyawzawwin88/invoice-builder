// Package invoicepdf renders one issued invoice as an A4 PDF. It is a pure function of its
// input: it reads no database, clock or network, so the same invoice gives the same bytes.
package invoicepdf

import (
	"errors"
	"fmt"
	"math"
	"strings"
	"time"
)

// LineItem is one issued line; Quantity and UnitPrice (major units) have at most 2 decimals.
type LineItem struct {
	Description string  `json:"description"`
	Quantity    float64 `json:"quantity"`
	UnitPrice   float64 `json:"unitPrice"`
}

// Totals are the stored amounts in the currency's minor units (cents, or yen for JPY).
type Totals struct {
	Subtotal int64 `json:"subtotal"`
	Tax      int64 `json:"tax"`
	Total    int64 `json:"total"`
}

// Invoice is the stored IssuedSnapshot plus the number and dates stored beside it.
type Invoice struct {
	Number               string    `json:"number"`
	IssuedAt             time.Time `json:"issuedAt"`
	DueDate              time.Time `json:"dueDate"`
	SellerName           string    `json:"sellerName"`
	SellerBillingAddress string    `json:"sellerBillingAddress"`
	CustomerName         string    `json:"customerName"`
	BillingAddress       string    `json:"billingAddress"`
	Currency             string    `json:"currency"`
	// PaymentTerms is in days net.
	PaymentTerms int `json:"paymentTerms"`
	// TaxRate is a percentage; nil when the invoice has none.
	TaxRate   *float64   `json:"taxRate"`
	LineItems []LineItem `json:"lineItems"`
	Totals    *Totals    `json:"totals"`
}

// ErrInvalid marks an invoice that cannot be rendered; retrying it cannot succeed.
var ErrInvalid = errors.New("invalid invoice")

// missing names the first required value the invoice lacks, or "".
func (inv Invoice) missing() string {
	required := []struct {
		name   string
		absent bool
	}{
		{"number", blank(inv.Number)},
		{"issuedAt", inv.IssuedAt.IsZero()},
		{"dueDate", inv.DueDate.IsZero()},
		{"sellerName", blank(inv.SellerName)},
		{"sellerBillingAddress", blank(inv.SellerBillingAddress)},
		{"customerName", blank(inv.CustomerName)},
		{"billingAddress", blank(inv.BillingAddress)},
		{"currency", blank(inv.Currency)},
		{"lineItems", len(inv.LineItems) == 0},
		{"totals", inv.Totals == nil},
	}
	for _, value := range required {
		if value.absent {
			return value.name
		}
	}
	return ""
}

func blank(text string) bool {
	return strings.TrimSpace(text) == ""
}

// printable reports whether a quantity or unit price can be converted to exact hundredths.
func printable(value float64) bool {
	return value >= 0 && !math.IsInf(value*100, 0)
}

func (inv Invoice) validate() error {
	if name := inv.missing(); name != "" {
		return fmt.Errorf("%w: missing %s", ErrInvalid, name)
	}
	if t := inv.Totals; t.Subtotal < 0 || t.Tax < 0 || t.Total < 0 {
		return fmt.Errorf("%w: negative totals", ErrInvalid)
	}
	for i, line := range inv.LineItems {
		if !printable(line.Quantity) || !printable(line.UnitPrice) {
			return fmt.Errorf("%w: line %d has an impossible number", ErrInvalid, i+1)
		}
	}
	return nil
}
