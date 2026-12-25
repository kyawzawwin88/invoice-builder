// Command worker is the Go worker that renders issued invoice PDFs.
package main

import (
	"fmt"
	"log"
	"net/http"
	"os"
	"time"

	invoicepdf "github.com/kyawzawwin88/invoice-builder/packages/go/invoice-pdf"
	"github.com/kyawzawwin88/invoice-builder/packages/go/invoice-pdf/internal/worker"
	"github.com/kyawzawwin88/invoice-builder/packages/go/qstash"
)

// requiredEnv names every missing variable, never its value.
func requiredEnv(get func(string) string, names ...string) error {
	for _, name := range names {
		if get(name) == "" {
			return fmt.Errorf("missing environment variable %s", name)
		}
	}
	return nil
}

func newHandler(get func(string) string) (http.Handler, error) {
	if err := requiredEnv(get, "QSTASH_URL", "QSTASH_TOKEN", "QSTASH_CURRENT_SIGNING_KEY",
		"INVOICE_PDF_WORKER_URL"); err != nil {
		return nil, err
	}
	mux := http.NewServeMux()
	mux.Handle("POST /invoices/pdf", worker.Handler{
		URL:       get("INVOICE_PDF_WORKER_URL"),
		Keys:      []string{get("QSTASH_CURRENT_SIGNING_KEY"), get("QSTASH_NEXT_SIGNING_KEY")},
		Publisher: qstash.Publisher{BaseURL: get("QSTASH_URL"), Token: get("QSTASH_TOKEN")},
		Now:       time.Now,
		Render:    invoicepdf.Render,
	})
	return mux, nil
}

// run builds the handler and serves it until the listener stops.
func run(get func(string) string, serve func(*http.Server) error) error {
	handler, err := newHandler(get)
	if err != nil {
		return err
	}
	port := get("INVOICE_PDF_PORT")
	if port == "" {
		port = "8083"
	}
	return serve(&http.Server{Addr: ":" + port, Handler: handler, ReadHeaderTimeout: 5 * time.Second})
}

// exit and listen are variables so a test can run main without ending the process or binding a port.
var (
	exit   = os.Exit
	listen = (*http.Server).ListenAndServe
)

func main() {
	if err := run(os.Getenv, listen); err != nil {
		log.Print(err)
		exit(1)
	}
}
