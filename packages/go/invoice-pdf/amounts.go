package invoicepdf

import (
	"math"
	"math/big"
	"strconv"
	"strings"
)

// digits is the currency's ISO 4217 minor-unit count, as currencyDigits in the Next.js app.
func digits(currency string) int {
	if currency == "JPY" {
		return 0
	}
	return 2
}

// hundredths of a number typed with at most 2 decimals; exact, since such inputs round-trip.
func hundredths(value float64) *big.Int {
	whole, _ := big.NewFloat(math.Round(value * 100)).Int(nil)
	return whole
}

// lineAmount is quantity × unit price in minor units, rounded half away from zero.
// Both are non-negative, so adding half the divisor before truncating does that.
func lineAmount(line LineItem, currency string) *big.Int {
	scale := new(big.Int).Exp(big.NewInt(10), big.NewInt(int64(digits(currency))), nil)
	amount := new(big.Int).Mul(hundredths(line.Quantity), hundredths(line.UnitPrice))
	amount.Mul(amount, scale)
	amount.Add(amount, big.NewInt(5000))
	return amount.Quo(amount, big.NewInt(10000))
}

// group puts a comma between each three digits of a string of digits.
func group(whole string) string {
	var out strings.Builder
	for i, digit := range whole {
		if i > 0 && (len(whole)-i)%3 == 0 {
			out.WriteByte(',')
		}
		out.WriteRune(digit)
	}
	return out.String()
}

// decimal writes a non-negative integer that counts 10^-places units.
func decimal(value *big.Int, places int) string {
	text := value.String()
	if places == 0 {
		return group(text)
	}
	if len(text) <= places {
		text = strings.Repeat("0", places+1-len(text)) + text
	}
	split := len(text) - places
	return group(text[:split]) + "." + text[split:]
}

// money writes an amount in minor units with the currency code and the currency's decimals.
func money(minor *big.Int, currency string) string {
	return currency + " " + decimal(minor, digits(currency))
}

// unitPrice keeps up to 2 typed decimals, so a fraction of a zero-decimal currency survives.
func unitPrice(value float64, currency string) string {
	text := decimal(hundredths(value), 2)
	if digits(currency) == 0 {
		text = strings.TrimSuffix(strings.TrimRight(text, "0"), ".")
	}
	return currency + " " + text
}

// number writes a quantity or tax rate without trailing zeros.
func number(value float64) string {
	return strconv.FormatFloat(value, 'f', -1, 64)
}
