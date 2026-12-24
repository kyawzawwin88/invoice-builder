package invoicepdf

import (
	"fmt"
	"slices"
	"strings"
	"testing"
)

// find returns the page and position of the first line equal to value.
func find(t *testing.T, doc [][]text, value string) (int, text) {
	t.Helper()
	for page, pieces := range doc {
		for _, piece := range pieces {
			if piece.value == value {
				return page, piece
			}
		}
	}
	t.Fatalf("no line %q in %q", value, lines(doc))
	return 0, text{}
}

// descriptions returns the text written in the description column, page by page.
func descriptions(t *testing.T, doc [][]text) []string {
	t.Helper()
	_, heading := find(t, doc, "Description")
	var out []string
	in := false
	for _, page := range doc {
		for _, piece := range page {
			switch {
			case piece.value == "Description":
				in = true
			case strings.HasPrefix(piece.value, "Subtotal:"):
				return out
			case in && piece.x == heading.x:
				out = append(out, piece.value)
			}
		}
	}
	return out
}

func words(prefix string, count int) string {
	all := make([]string, count)
	for i := range all {
		all[i] = fmt.Sprintf("%s%03d", prefix, i)
	}
	return strings.Join(all, " ")
}

func TestLongDescriptionWrapsWithoutLosingTextAndPushesTheNextLineDown(t *testing.T) {
	inv := sample()
	long, unbroken := words("word", 60), strings.Repeat("x", 200)
	inv.LineItems = []LineItem{{long, 1, 1}, {unbroken, 1, 2}, {"Next line", 1, 3}}
	doc := render(t, inv)
	got := descriptions(t, doc)
	next := slices.Index(got, "Next line")
	first := slices.IndexFunc(got, func(s string) bool { return strings.HasPrefix(s, "x") })
	if first < 2 || next < first+2 || strings.Join(got[:first], " ") != long ||
		strings.Join(got[first:next], "") != unbroken {
		t.Fatalf("description lines: %q", got)
	}
	_, last := find(t, doc, got[next-1])
	if _, below := find(t, doc, "Next line"); below.y >= last.y {
		t.Errorf("next line at y=%v is not below y=%v", below.y, last.y)
	}
}

func TestManyLinesPrintOnceUnderARepeatedHeadingBeforeTheTotals(t *testing.T) {
	inv := sample()
	inv.LineItems = nil
	var want []string
	for i := range 90 {
		want = append(want, fmt.Sprintf("Task %02d", i))
		inv.LineItems = append(inv.LineItems, LineItem{want[i], 1, 1})
	}
	doc := render(t, inv)
	if len(doc) < 3 {
		t.Fatalf("pages = %d", len(doc))
	}
	if got := descriptions(t, doc); !slices.Equal(got, want) {
		t.Fatalf("lines = %q", got)
	}
	for page, pieces := range doc {
		hasLine := slices.ContainsFunc(pieces, func(p text) bool { return strings.HasPrefix(p.value, "Task ") })
		headings := strings.Count(strings.Join(lines([][]text{pieces}), "\n"), "Description")
		if hasLine != (headings == 1) || headings > 1 {
			t.Errorf("page %d: lines=%v headings=%d", page+1, hasLine, headings)
		}
		for _, piece := range pieces {
			if piece.y < 0 {
				t.Errorf("page %d: %q is off the page", page+1, piece.value)
			}
		}
	}
	all := lines(doc)
	lastLine := slices.Index(all, "Task 89")
	total := slices.Index(all, "Total: USD 1,075.00")
	instructions := slices.Index(all, "Payment instructions")
	if total <= lastLine || instructions <= total {
		t.Errorf("order: last=%d total=%d instructions=%d", lastLine, total, instructions)
	}
}

func TestADescriptionTallerThanAPageIsSplitAndKeepsEveryWord(t *testing.T) {
	inv := sample()
	long := words("item", 800)
	inv.LineItems = []LineItem{{long, 1, 1}}
	doc := render(t, inv)
	if got := strings.Join(descriptions(t, doc), " "); len(doc) < 2 || got != long {
		t.Fatalf("pages=%d text=%q", len(doc), got)
	}
	if page, _ := find(t, doc, "Description"); page != 0 {
		t.Errorf("table starts on page %d", page+1)
	}
}

// Whatever the number of lines above the table, its heading is never left without a line.
func TestHeadingStaysWithTheFirstLine(t *testing.T) {
	pushed := false
	for extra := range 50 {
		inv := sample()
		inv.BillingAddress = strings.Repeat("Unit\n", extra) + "London"
		doc := render(t, inv)
		heading, _ := find(t, doc, "Description")
		line, _ := find(t, doc, "Design sprint")
		if heading != line {
			t.Fatalf("extra=%d heading on page %d, line on page %d", extra, heading+1, line+1)
		}
		pushed = pushed || heading == 1
	}
	if !pushed {
		t.Error("no case pushed the table to the next page")
	}
}
