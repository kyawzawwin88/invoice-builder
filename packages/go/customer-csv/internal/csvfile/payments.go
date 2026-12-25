package csvfile

import (
	"slices"
	"strconv"
)

// PaymentFieldNames are the fields a column of a payment record file can fill.
var PaymentFieldNames = []string{"date", "amount", "reference", "payer", "currency"}

// ReadPayments applies the import file rules to a payment record file.
func ReadPayments(text string) (File, error) {
	return readFile(text, "payment")
}

// KnownPayment reports whether every entry is a payment field name or blank.
func (m Mapping) KnownPayment() bool {
	return m.knownIn(PaymentFieldNames)
}

// ValidPayment reports whether the mapping can be applied: known fields, none twice, and both
// the date and the amount mapped.
func (m Mapping) ValidPayment() bool {
	return m.KnownPayment() && m.unique() && slices.Contains(m, "date") && slices.Contains(m, "amount")
}

// PaymentRows returns the payment field values of each row, with its row number. The values are
// text as read: Next.js validates them.
func PaymentRows(file File, mapping Mapping) []map[string]string {
	out := make([]map[string]string, len(file.Rows))
	for r, cells := range file.Rows {
		values := map[string]string{"row": strconv.Itoa(file.Numbers[r])}
		for _, name := range PaymentFieldNames {
			values[name] = ""
		}
		for index, name := range mapping {
			if name != "" && index < len(cells) {
				values[name] = cells[index]
			}
		}
		out[r] = values
	}
	return out
}
