// Package csvfile reads and writes the customer CSV files. Its rules mirror the ones the
// Next.js customer domain applied before the work moved to this worker: the same limits,
// the same messages, the same columns and the same escaping.
package csvfile

import (
	"errors"
	"fmt"
	"strings"
	"unicode/utf16"
)

const (
	// MaxImportRows is the most customer rows one import file may hold.
	MaxImportRows = 1000
	// MaxImportChars is the largest import file, counted in UTF-16 units like the browser counts them.
	MaxImportChars = 500_000
	// DefaultCurrency fills a blank currency cell, as a new customer form does.
	DefaultCurrency = "USD"
)

// FieldNames are the customer fields a column can fill, in form order.
var FieldNames = []string{
	"name", "billingEmail", "line1", "line2", "city", "region", "postalCode", "country",
	"taxId", "defaultCurrency", "defaultPaymentTerms", "defaultTaxRate", "defaultLanguage",
	"defaultReminderSchedule",
}

// Parse reads RFC 4180 text: quoted fields, doubled quotes, commas and line breaks inside
// quotes, CRLF or LF, and a leading byte order mark. Blank lines are dropped. It returns
// false when a quote is never closed.
func Parse(text string) ([][]string, bool) {
	input := []rune(strings.TrimPrefix(text, "\uFEFF"))
	var rows [][]string
	var row []string
	var field strings.Builder
	quoted := false

	endField := func() {
		row = append(row, field.String())
		field.Reset()
	}
	endRow := func() {
		endField()
		if len(row) > 1 || row[0] != "" {
			rows = append(rows, row)
		}
		row = nil
	}

	for i := 0; i < len(input); i++ {
		char := input[i]
		switch {
		case quoted:
			switch {
			case char != '"':
				field.WriteRune(char)
			case i+1 < len(input) && input[i+1] == '"':
				field.WriteRune('"')
				i++
			default:
				quoted = false
			}
		case char == '"' && field.Len() == 0:
			quoted = true
		case char == ',':
			endField()
		case char == '\n' || char == '\r':
			if char == '\r' && i+1 < len(input) && input[i+1] == '\n' {
				i++
			}
			endRow()
		default:
			field.WriteRune(char)
		}
	}
	if quoted {
		return nil, false
	}
	if field.Len() > 0 || len(row) > 0 {
		endRow()
	}
	return rows, true
}

// File is an import file split into its header and data rows.
type File struct {
	Headers []string
	Rows    [][]string
}

// ReadImport applies the import file rules. The error text is shown to the user as is.
func ReadImport(text string) (File, error) {
	if len(utf16.Encode([]rune(text))) > MaxImportChars {
		return File{}, fmt.Errorf("The file is larger than %d KB. Split it into smaller files.", MaxImportChars/1000)
	}
	table, ok := Parse(text)
	if !ok {
		return File{}, errors.New("The file has a quoted value that is never closed. Check the quotes and try again.")
	}
	if len(table) < 2 {
		return File{}, errors.New("The file needs a header row and at least one customer row.")
	}
	if len(table)-1 > MaxImportRows {
		return File{}, fmt.Errorf("The file has more than %d customer rows. Split it into smaller files.", MaxImportRows)
	}
	headers := make([]string, len(table[0]))
	for i, header := range table[0] {
		headers[i] = strings.TrimSpace(header)
	}
	return File{Headers: headers, Rows: table[1:]}, nil
}

// Mapping gives, for each CSV column, the customer field it fills, or "" to ignore it.
type Mapping []string

// Known reports whether every entry is a field name or blank.
func (m Mapping) Known() bool {
	known := make(map[string]bool, len(FieldNames))
	for _, name := range FieldNames {
		known[name] = true
	}
	for _, name := range m {
		if name != "" && !known[name] {
			return false
		}
	}
	return true
}

// Valid reports whether every entry is a field name or blank and no field is used twice.
func (m Mapping) Valid() bool {
	used := make(map[string]bool, len(m))
	for _, name := range m {
		if name == "" {
			continue
		}
		if used[name] {
			return false
		}
		used[name] = true
	}
	return m.Known()
}

// MapRows returns the customer field values of each row. Every field is present; a blank
// currency takes the default.
func MapRows(rows [][]string, mapping Mapping) []map[string]string {
	out := make([]map[string]string, len(rows))
	for r, cells := range rows {
		values := make(map[string]string, len(FieldNames))
		for _, name := range FieldNames {
			values[name] = ""
		}
		for index, name := range mapping {
			if name != "" && index < len(cells) {
				values[name] = cells[index]
			}
		}
		if strings.TrimSpace(values["defaultCurrency"]) == "" {
			values["defaultCurrency"] = DefaultCurrency
		}
		out[r] = values
	}
	return out
}
