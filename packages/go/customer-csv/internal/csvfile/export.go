package csvfile

import "strings"

var exportHeader = []string{"Name", "Email", "Address", "Tax ID", "Currency", "Tags", "Status", "Created"}

// Customer is one exported row, already shaped by the app: Address is the one-line address and
// Created is a YYYY-MM-DD date or blank.
type Customer struct {
	Name         string   `json:"name"`
	BillingEmail string   `json:"billingEmail"`
	Address      string   `json:"address"`
	TaxID        string   `json:"taxId"`
	Currency     string   `json:"currency"`
	Tags         []string `json:"tags"`
	Archived     bool     `json:"archived"`
	Created      string   `json:"created"`
}

// Field quotes a value when it holds a comma, quote or line break.
func Field(value string) string {
	if strings.ContainsAny(value, "\",\r\n") {
		return `"` + strings.ReplaceAll(value, `"`, `""`) + `"`
	}
	return value
}

// cell makes a value that starts like a formula text, because spreadsheets would run it.
func cell(value string) string {
	if value != "" && strings.ContainsRune("=+-@\t\r", rune(value[0])) {
		value = "'" + value
	}
	return Field(value)
}

// Export writes the customers in the order given, CRLF between lines.
func Export(customers []Customer) string {
	var out strings.Builder
	out.WriteString(strings.Join(exportHeader, ",") + "\r\n")
	for _, c := range customers {
		status := "Active"
		if c.Archived {
			status = "Archived"
		}
		cells := []string{c.Name, c.BillingEmail, c.Address, c.TaxID, c.Currency, strings.Join(c.Tags, "; "), status, c.Created}
		for i, value := range cells {
			if i > 0 {
				out.WriteByte(',')
			}
			out.WriteString(cell(value))
		}
		out.WriteString("\r\n")
	}
	return out.String()
}
