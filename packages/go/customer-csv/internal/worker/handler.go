// Package worker receives customer.csv.import.requested, customer.csv.export.requested and
// payment.csv.import.requested events from QStash and answers each with a parsed, generated or
// failed event, also through QStash. The worker is stateless: it never touches the database.
package worker

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"io"
	"net/http"
	"time"

	"github.com/kyawzawwin88/invoice-builder/packages/go/customer-csv/internal/csvfile"
	"github.com/kyawzawwin88/invoice-builder/packages/go/qstash/signature"
)

const (
	EventImportRequested = "customer.csv.import.requested"
	EventImportParsed    = "customer.csv.import.parsed"
	EventImportFailed    = "customer.csv.import.failed"
	EventExportRequested = "customer.csv.export.requested"
	EventExportGenerated = "customer.csv.export.generated"
	EventExportFailed    = "customer.csv.export.failed"

	EventPaymentRequested = "payment.csv.import.requested"
	EventPaymentParsed    = "payment.csv.import.parsed"
	EventPaymentFailed    = "payment.csv.import.failed"

	// maxMessage is the largest message QStash carries in either direction; it is also the Next.js
	// producer's ceiling. The worker holds both the request and its answer to it.
	maxMessage   = 1_000_000
	maxBody      = maxMessage
	maxResult    = maxMessage
	signatureKey = "Upstash-Signature"

	importFailure  = "The file could not be read"
	oversizeImport = "The file is too large to import. Split it into smaller files."
	oversizeExport = "There are too many customers to export at once. Narrow the list with a filter."
)

// Publisher sends an event to a destination URL; production uses QStash.
type Publisher interface {
	Publish(ctx context.Context, destination string, body []byte) error
}

// Handler is the worker's single HTTP endpoint.
type Handler struct {
	// URL is the public URL QStash delivers to; the signature's subject must equal it.
	URL       string
	Keys      []string
	Publisher Publisher
	Now       func() time.Time
}

type request struct {
	Event       string          `json:"event"`
	JobID       string          `json:"jobId"`
	OwnerID     string          `json:"ownerId"`
	CallbackURL string          `json:"callbackUrl"`
	CSV         string          `json:"csv"`
	Mapping     csvfile.Mapping `json:"mapping"`
	Customers   []customerRow   `json:"customers"`
	// exports holds the validated customers of an export request.
	exports []csvfile.Customer
}

type result struct {
	Event     string              `json:"event"`
	JobID     string              `json:"jobId"`
	OwnerID   string              `json:"ownerId"`
	Rows      []map[string]string `json:"rows,omitempty"`
	CSVBase64 string              `json:"csvBase64,omitempty"`
	Reason    string              `json:"reason,omitempty"`
}

func (h Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxBody))
	if err != nil {
		http.Error(w, "bad request", http.StatusBadRequest)
		return
	}
	if signature.Verify(r.Header.Get(signatureKey), body, h.URL, h.Keys, h.Now()) != nil {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	req, ok := decode(body)
	if !ok {
		http.Error(w, "bad request", http.StatusBadRequest)
		return
	}
	out := result{JobID: req.JobID, OwnerID: req.OwnerID}
	payload := answer(req, out)
	if h.Publisher.Publish(r.Context(), req.CallbackURL, payload) != nil {
		// Answering non-2xx makes QStash redeliver the request, so the result is retried.
		http.Error(w, "result could not be queued", http.StatusBadGateway)
		return
	}
	w.WriteHeader(http.StatusAccepted)
}

// job is how one requested event is handled, and what it answers when the answer is too large.
type job struct {
	run            func(request, *result)
	failed, tooBig string
}

var jobs = map[string]job{
	EventImportRequested:  {importFile, EventImportFailed, oversizeImport},
	EventExportRequested:  {exportFile, EventExportFailed, oversizeExport},
	EventPaymentRequested: {importPayments, EventPaymentFailed, oversizeImport},
}

// answer runs a decoded request and returns the event to publish, within the message limit.
func answer(req request, out result) []byte {
	handle := jobs[req.Event]
	handle.run(req, &out)
	payload, _ := json.Marshal(out)
	if len(payload) > maxResult {
		payload, _ = json.Marshal(result{
			Event: handle.failed, JobID: out.JobID, OwnerID: out.OwnerID, Reason: handle.tooBig,
		})
	}
	return payload
}

func importPayments(req request, out *result) {
	file, err := csvfile.ReadPayments(req.CSV)
	switch {
	case err != nil:
		out.Event, out.Reason = EventPaymentFailed, err.Error()
	case len(req.Mapping) != len(file.Headers) || !req.Mapping.ValidPayment():
		out.Event, out.Reason = EventPaymentFailed, importFailure
	default:
		out.Event, out.Rows = EventPaymentParsed, csvfile.PaymentRows(file, req.Mapping)
	}
}

func importFile(req request, out *result) {
	file, err := csvfile.ReadImport(req.CSV)
	switch {
	case err != nil:
		out.Event, out.Reason = EventImportFailed, err.Error()
	case len(req.Mapping) != len(file.Headers) || !req.Mapping.Valid():
		out.Event, out.Reason = EventImportFailed, importFailure
	default:
		out.Event, out.Rows = EventImportParsed, csvfile.MapRows(file.Rows, req.Mapping)
	}
}

func exportFile(req request, out *result) {
	out.Event = EventExportGenerated
	out.CSVBase64 = base64.StdEncoding.EncodeToString([]byte(csvfile.Export(req.exports)))
}
