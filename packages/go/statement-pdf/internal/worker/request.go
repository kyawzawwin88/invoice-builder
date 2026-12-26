package worker

import (
	"math"
	"net/url"

	"github.com/kyawzawwin88/invoice-builder/packages/go/statement-pdf/internal/statement"
)

// maxMinorUnits is the largest integer the apps can hold exactly.
const maxMinorUnits = 1 << 53

type wireInvoice struct {
	ID        string  `json:"id"`
	CreatedAt string  `json:"createdAt"`
	Status    string  `json:"status"`
	Currency  string  `json:"currency"`
	Amount    float64 `json:"amount"`
}

type wireBalance struct {
	Currency string  `json:"currency"`
	Amount   float64 `json:"amount"`
}

// request carries a currency on each line and one balance per currency, in minor units. Events
// published before that have one `currency` and `balance` instead, in major units.
type request struct {
	Event        string        `json:"event"`
	StatementID  string        `json:"statementId"`
	OwnerID      string        `json:"ownerId"`
	CallbackURL  string        `json:"callbackUrl"`
	CustomerName string        `json:"customerName"`
	GeneratedAt  string        `json:"generatedAt"`
	Balances     []wireBalance `json:"balances"`
	Currency     string        `json:"currency"`
	Balance      float64       `json:"balance"`
	Invoices     []wireInvoice `json:"invoices"`
}

func isMinorUnits(amount float64) bool {
	return amount >= 0 && amount <= maxMinorUnits && amount == math.Trunc(amount)
}

// validAmounts requires, in the current shape, a currency and whole minor units on every amount,
// so that nothing can be rendered in the wrong currency or scale.
func validAmounts(r request) bool {
	if r.Balances == nil {
		for _, invoice := range r.Invoices {
			if invoice.Amount < 0 {
				return false
			}
		}
		return r.Currency != "" && r.Balance >= 0
	}
	for _, balance := range r.Balances {
		if balance.Currency == "" || !isMinorUnits(balance.Amount) {
			return false
		}
	}
	for _, invoice := range r.Invoices {
		if invoice.Currency == "" || !isMinorUnits(invoice.Amount) {
			return false
		}
	}
	return len(r.Balances) > 0
}

func valid(r request) bool {
	callback, err := url.Parse(r.CallbackURL)
	return r.Event == EventRequested && r.StatementID != "" && r.OwnerID != "" &&
		validAmounts(r) && err == nil && (callback.Scheme == "http" || callback.Scheme == "https") &&
		callback.Host != ""
}

// statementOf reads either shape of a valid request as what the PDF shows.
func statementOf(r request) statement.Statement {
	current := r.Balances != nil
	minor := func(currency string, amount float64) int64 {
		if !current {
			amount = math.Round(amount * math.Pow10(statement.Digits(currency)))
		}
		return int64(amount)
	}
	out := statement.Statement{CustomerName: r.CustomerName, GeneratedAt: r.GeneratedAt}
	if !current {
		out.Balances = []statement.Balance{{Currency: r.Currency, Amount: minor(r.Currency, r.Balance)}}
	}
	for _, balance := range r.Balances {
		out.Balances = append(out.Balances, statement.Balance{Currency: balance.Currency, Amount: minor(balance.Currency, balance.Amount)})
	}
	for _, line := range r.Invoices {
		currency := line.Currency
		if !current {
			currency = r.Currency
		}
		out.Invoices = append(out.Invoices, statement.Invoice{
			ID: line.ID, CreatedAt: line.CreatedAt, Status: line.Status,
			Currency: currency, Amount: minor(currency, line.Amount),
		})
	}
	return out
}
