module github.com/kyawzawwin88/invoice-builder/packages/go/statement-pdf

go 1.27.5

require (
	github.com/go-pdf/fpdf v0.9.0
	github.com/kyawzawwin88/invoice-builder/packages/go/qstash v0.0.0
)

replace github.com/kyawzawwin88/invoice-builder/packages/go/qstash => ../qstash
