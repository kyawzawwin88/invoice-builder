// Package worker receives statement.pdf.requested events from QStash and answers with
// statement.pdf.generated or statement.pdf.failed, also through QStash.
package worker

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"io"
	"net/http"
	"net/url"
	"time"

	"github.com/kyawzawwin88/invoice-builder/packages/go/statement-pdf/internal/signature"
	"github.com/kyawzawwin88/invoice-builder/packages/go/statement-pdf/internal/statement"
)

const (
	EventRequested = "statement.pdf.requested"
	EventGenerated = "statement.pdf.generated"
	EventFailed    = "statement.pdf.failed"

	maxBody      = 1 << 20
	safeFailure  = "The statement PDF could not be generated"
	signatureKey = "Upstash-Signature"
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
	Render    func(statement.Statement) ([]byte, error)
}

type request struct {
	Event        string              `json:"event"`
	StatementID  string              `json:"statementId"`
	OwnerID      string              `json:"ownerId"`
	CallbackURL  string              `json:"callbackUrl"`
	CustomerName string              `json:"customerName"`
	Currency     string              `json:"currency"`
	GeneratedAt  string              `json:"generatedAt"`
	Balance      float64             `json:"balance"`
	Invoices     []statement.Invoice `json:"invoices"`
}

type result struct {
	Event       string `json:"event"`
	StatementID string `json:"statementId"`
	OwnerID     string `json:"ownerId"`
	PDFBase64   string `json:"pdfBase64,omitempty"`
	Reason      string `json:"reason,omitempty"`
}

func valid(r request) bool {
	callback, err := url.Parse(r.CallbackURL)
	return r.Event == EventRequested && r.StatementID != "" && r.OwnerID != "" &&
		r.Currency != "" && err == nil && (callback.Scheme == "http" || callback.Scheme == "https") &&
		callback.Host != ""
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
	out := result{StatementID: req.StatementID, OwnerID: req.OwnerID}
	pdf, err := h.Render(statement.Statement{
		CustomerName: req.CustomerName,
		Currency:     req.Currency,
		GeneratedAt:  req.GeneratedAt,
		Balance:      req.Balance,
		Invoices:     req.Invoices,
	})
	if err != nil {
		out.Event, out.Reason = EventFailed, safeFailure
	} else {
		out.Event, out.PDFBase64 = EventGenerated, base64.StdEncoding.EncodeToString(pdf)
	}
	payload, _ := json.Marshal(out)
	if h.Publisher.Publish(r.Context(), req.CallbackURL, payload) != nil {
		// Answering non-2xx makes QStash redeliver the request, so the result is retried.
		http.Error(w, "result could not be queued", http.StatusBadGateway)
		return
	}
	w.WriteHeader(http.StatusAccepted)
}
