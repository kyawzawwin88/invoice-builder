package csvfile

import (
	"reflect"
	"strings"
	"testing"
)

func TestReadPaymentsKeepsSpreadsheetRowNumbers(t *testing.T) {
	file, err := ReadPayments("Date,Paid\n\n2026-01-02,\"1\n0\"\n\n2026-01-03,5")
	if err != nil || !reflect.DeepEqual(file.Numbers, []int{3, 5}) {
		t.Fatalf("numbers=%v err=%v", file.Numbers, err)
	}
}

func TestReadPaymentsNamesPaymentRowsInItsErrors(t *testing.T) {
	cases := map[string]string{
		"Date": "The file needs a header row and at least one payment row.",
		"d\n" + strings.Repeat("x\n", MaxImportRows+1): "The file has more than 1000 payment rows. Split it into smaller files.",
		strings.Repeat("x", MaxImportBytes+1):          "The file is larger than 500 KB. Split it into smaller files.",
		"a\n\"open":                                    "The file has a quoted value that is never closed. Check the quotes and try again.",
	}
	for text, want := range cases {
		if _, err := ReadPayments(text); err == nil || err.Error() != want {
			t.Errorf("err = %v, want %q", err, want)
		}
	}
}

func TestPaymentMappingNeedsDateAndAmountOnce(t *testing.T) {
	cases := []struct {
		mapping Mapping
		known   bool
		valid   bool
	}{
		{Mapping{"date", "amount", ""}, true, true},
		{Mapping{"date", "reference"}, true, false},
		{Mapping{"amount"}, true, false},
		{Mapping{"date", "amount", "amount"}, true, false},
		{Mapping{"date", "amount", "name"}, false, false},
	}
	for _, c := range cases {
		if c.mapping.KnownPayment() != c.known || c.mapping.ValidPayment() != c.valid {
			t.Errorf("%v: known=%v valid=%v", c.mapping, c.mapping.KnownPayment(), c.mapping.ValidPayment())
		}
	}
}

func TestPaymentRowsFillsEveryFieldAndTheRowNumber(t *testing.T) {
	file := File{Rows: [][]string{{"2026-01-02", "ignored", "10"}, {"2026-01-03"}}, Numbers: []int{2, 4}}
	got := PaymentRows(file, Mapping{"date", "", "amount"})
	want := []map[string]string{
		{"row": "2", "date": "2026-01-02", "amount": "10", "reference": "", "payer": "", "currency": ""},
		{"row": "4", "date": "2026-01-03", "amount": "", "reference": "", "payer": "", "currency": ""},
	}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("got %v", got)
	}
}
