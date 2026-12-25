package invoicepdf

const (
	headingHeight = 8.0
	rowGap        = 2.0
	fontSize      = 10.0
)

type column struct {
	title string
	width float64
	align string
}

// columns add up to the printable width of an A4 page.
var columns = [4]column{
	{"Description", 88, "L"},
	{"Quantity", 22, "R"},
	{"Unit price", 32, "R"},
	{"Amount", 38, "R"},
}

// row holds each column's wrapped lines, so neither text nor a very large number overflows.
type row [4][]string

func (r row) lines() int {
	return max(len(r[0]), len(r[1]), len(r[2]), len(r[3]))
}

func (d document) row(line LineItem, currency string) row {
	d.font("", fontSize)
	texts := [4]string{
		line.Description,
		number(line.Quantity),
		unitPrice(line.UnitPrice, currency),
		money(lineAmount(line, currency), currency),
	}
	var r row
	for i, text := range texts {
		r[i] = d.wrap(text, columns[i].width)
	}
	return r
}

func (d document) heading() {
	d.font("B", fontSize)
	d.pdf.SetFillColor(0xF4, 0xF8, 0xFA)
	for _, c := range columns {
		d.pdf.CellFormat(c.width, headingHeight, c.title, "B", 0, c.align, true, 0, "")
	}
	d.pdf.Ln(headingHeight)
	d.font("", fontSize)
}

// needed is the room a row wants before it starts: all of it, or one line when
// it is taller than a whole page and so has to be split.
func (d document) needed(r row) float64 {
	_, page := d.pdf.GetPageSize()
	height := float64(r.lines())*lineHeight + rowGap
	if height > page-2*margin-headingHeight {
		return lineHeight
	}
	return height
}

// draw writes one row, continuing under a repeated heading when the page runs out.
func (d document) draw(r row) {
	for i := range r.lines() {
		if !d.fits(lineHeight) {
			d.pdf.AddPage()
			d.heading()
		}
		for col, c := range columns {
			text := ""
			if i < len(r[col]) {
				text = r[col][i]
			}
			d.pdf.CellFormat(c.width, lineHeight, text, "", 0, c.align, false, 0, "")
		}
		d.pdf.Ln(lineHeight)
	}
	d.pdf.Ln(rowGap)
}

// table writes the line items; the heading repeats on every page that has lines.
func (d document) table(inv Invoice) {
	d.pdf.Ln(gap)
	for i, line := range inv.LineItems {
		r := d.row(line, inv.Currency)
		switch {
		case i == 0:
			d.ensure(headingHeight + d.needed(r))
			d.heading()
		case !d.fits(d.needed(r)):
			d.pdf.AddPage()
			d.heading()
		}
		d.draw(r)
	}
}
