package csvfile

import (
	"reflect"
	"strings"
	"testing"
)

func TestParse(t *testing.T) {
	cases := map[string]struct {
		in   string
		want [][]string
		ok   bool
	}{
		"plain":          {"a,b\nc,d", [][]string{{"a", "b"}, {"c", "d"}}, true},
		"crlf and bom":   {"\uFEFFa,b\r\nc,d\r\n", [][]string{{"a", "b"}, {"c", "d"}}, true},
		"quotes":         {`"a,1","say ""hi""","x` + "\n" + `y"`, [][]string{{"a,1", `say "hi"`, "x\ny"}}, true},
		"blank lines":    {"a\n\n\nb\n", [][]string{{"a"}, {"b"}}, true},
		"empty cells":    {"a,,c\n", [][]string{{"a", "", "c"}}, true},
		"open quote":     {`a,"b`, nil, false},
		"quote mid cell": {`a"b,c`, [][]string{{`a"b`, "c"}}, true},
	}
	for name, c := range cases {
		got, ok := Parse(c.in)
		if ok != c.ok || !reflect.DeepEqual(got, c.want) {
			t.Errorf("%s: got %q %v, want %q %v", name, got, ok, c.want, c.ok)
		}
	}
}

func TestReadImport(t *testing.T) {
	file, err := ReadImport(" Name , Email \nAda,ada@x.test\n")
	if err != nil || !reflect.DeepEqual(file.Headers, []string{"Name", "Email"}) || len(file.Rows) != 1 {
		t.Fatalf("got %+v %v", file, err)
	}
	rows := "name\n" + strings.Repeat("x\n", MaxImportRows+1)
	for text, want := range map[string]string{
		strings.Repeat("a", MaxImportBytes+1):   "The file is larger than 500 KB. Split it into smaller files.",
		strings.Repeat("é", MaxImportBytes/2+1): "The file is larger than 500 KB. Split it into smaller files.",
		"name\n\"open":                          "The file has a quoted value that is never closed. Check the quotes and try again.",
		"name\n":                                "The file needs a header row and at least one customer row.",
		rows:                                    "The file has more than 1000 customer rows. Split it into smaller files.",
	} {
		if _, err := ReadImport(text); err == nil || err.Error() != want {
			t.Errorf("got %v, want %q", err, want)
		}
	}
	if _, err := ReadImport("name\n" + strings.Repeat("x\n", MaxImportRows)); err != nil {
		t.Errorf("1000 rows must pass: %v", err)
	}
}

func TestMappingValid(t *testing.T) {
	if !(Mapping{"name", "", "billingEmail"}).Valid() {
		t.Error("distinct fields must be valid")
	}
	if (Mapping{"name", "name"}).Valid() || (Mapping{"nope"}).Valid() {
		t.Error("repeated or unknown fields must be invalid")
	}
}

func TestMapRows(t *testing.T) {
	rows := MapRows([][]string{{"Ada", "ada@x.test", "EUR"}, {"Bo"}}, Mapping{"name", "billingEmail", "defaultCurrency"})
	if rows[0]["name"] != "Ada" || rows[0]["defaultCurrency"] != "EUR" || rows[0]["line1"] != "" {
		t.Errorf("row 0: %v", rows[0])
	}
	if rows[1]["billingEmail"] != "" || rows[1]["defaultCurrency"] != "USD" || len(rows[1]) != len(FieldNames) {
		t.Errorf("row 1: %v", rows[1])
	}
}

func TestExport(t *testing.T) {
	got := Export([]Customer{
		{Name: "Ada, Ltd", BillingEmail: "a@x.test", Address: "1 Main St", Currency: "USD", Tags: []string{"vip", "eu"}, Created: "2026-01-02"},
		{Name: "=SUM(A1)", Currency: "EUR", Archived: true},
		{Name: `Say "hi"`, Currency: "GBP"},
	})
	want := "Name,Email,Address,Tax ID,Currency,Tags,Status,Created\r\n" +
		"\"Ada, Ltd\",a@x.test,1 Main St,,USD,vip; eu,Active,2026-01-02\r\n" +
		"'=SUM(A1),,,,EUR,,Archived,\r\n" +
		"\"Say \"\"hi\"\"\",,,,GBP,,Active,\r\n"
	if got != want {
		t.Errorf("got %q\nwant %q", got, want)
	}
	if Export(nil) != "Name,Email,Address,Tax ID,Currency,Tags,Status,Created\r\n" {
		t.Error("empty export must hold the header only")
	}
}

func TestExportNeutralisesFormulaStarts(t *testing.T) {
	for _, value := range []string{"=SUM(A1)", "+1", "-1", "@cmd", "\tx", "\rx"} {
		text := "'" + value
		if value == "\rx" {
			text = "\"'" + value + "\""
		}
		got := strings.Split(Export([]Customer{{Name: value, TaxID: value, Tags: []string{value}, Currency: "SGD"}}), "\r\n")[1]
		want := text + ",,," + text + ",SGD," + text + ",Active,"
		if got != want {
			t.Errorf("%q: got %q, want %q", value, got, want)
		}
	}
	if got := Export([]Customer{{Name: "a=b"}}); !strings.Contains(got, "\r\na=b,") {
		t.Errorf("a=b must stay as is: %q", got)
	}
}
