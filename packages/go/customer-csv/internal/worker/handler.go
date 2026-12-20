// Package worker receives customer.csv.import.requested and customer.csv.export.requested
// events from QStash and answers each with a parsed, generated or failed event, also through
// QStash. The worker is stateless: it never touches the database.
package worker

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"io"
	"net/http"
	"net/url"
	"time"

	"github.com/kyawzawwin88/invoice-builder/packages/go/customer-csv/internal/csvfile"
	"github.com/kyawzawwin88/invoice-builder/packages/go/customer-csv/internal/signature"
)

const (
	EventImportRequested = "customer.csv.import.requested"
	EventImportParsed    = "customer.csv.import.parsed"
	EventImportFailed    = "customer.csv.import.failed"
	EventExportRequested = "customer.csv.export.requested"
	EventExportGenerated = "customer.csv.export.generated"
	EventExportFailed    = "customer.csv.export.failed"

	// maxBody is the largest request QStash delivers; maxResult the largest answer it accepts.
	maxBody      = 1 << 20
	maxResult    = 1_000_000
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
	Event       string             `json:"event"`
	JobID       string             `json:"jobId"`
	OwnerID     string             `json:"ownerId"`
	CallbackURL string             `json:"callbackUrl"`
	CSV         string             `json:"csv"`
	Mapping     csvfile.Mapping    `json:"mapping"`
	Customers   []csvfile.Customer `json:"customers"`
}

type result struct {
	Event     string              `json:"event"`
	JobID     string              `json:"jobId"`
	OwnerID   string              `json:"ownerId"`
	Rows      []map[string]string `json:"rows,omitempty"`
	CSVBase64 string              `json:"csvBase64,omitempty"`
	Reason    string              `json:"reason,omitempty"`
}

func valid(r request) bool {
	callback, err := url.Parse(r.CallbackURL)
	return (r.Event == EventImportRequested || r.Event == EventExportRequested) &&
		r.JobID != "" && r.OwnerID != "" && err == nil &&
		(callback.Scheme == "http" || callback.Scheme == "https") && callback.Host != ""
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
	var req request
	if json.Unmarshal(body, &req) != nil || !valid(req) {
		http.Error(w, "bad request", http.StatusBadRequest)
		return
	}
	out := result{JobID: req.JobID, OwnerID: req.OwnerID}
	if req.Event == EventImportRequested {
		importFile(req, &out)
	} else {
		exportFile(req, &out)
	}
	payload, _ := json.Marshal(out)
	if len(payload) > maxResult {
		out = result{JobID: req.JobID, OwnerID: req.OwnerID}
		if req.Event == EventImportRequested {
			out.Event, out.Reason = EventImportFailed, oversizeImport
		} else {
			out.Event, out.Reason = EventExportFailed, oversizeExport
		}
		payload, _ = json.Marshal(out)
	}
	if h.Publisher.Publish(r.Context(), req.CallbackURL, payload) != nil {
		// Answering non-2xx makes QStash redeliver the request, so the result is retried.
		http.Error(w, "result could not be queued", http.StatusBadGateway)
		return
	}
	w.WriteHeader(http.StatusAccepted)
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
	out.CSVBase64 = base64.StdEncoding.EncodeToString([]byte(csvfile.Export(req.Customers)))
}
