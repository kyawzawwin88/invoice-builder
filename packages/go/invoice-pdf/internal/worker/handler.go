// Package worker receives invoice.pdf.requested events from QStash and answers each with a
// generated or failed event, also through QStash. The worker is stateless: it never touches
// the database.
package worker

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"time"

	invoicepdf "github.com/kyawzawwin88/invoice-builder/packages/go/invoice-pdf"
	"github.com/kyawzawwin88/invoice-builder/packages/go/qstash/signature"
)

const (
	EventRequested = "invoice.pdf.requested"
	EventGenerated = "invoice.pdf.generated"
	EventFailed    = "invoice.pdf.failed"

	// maxMessage is the largest message QStash carries in either direction; it is also the Next.js
	// producer's ceiling. The worker holds both the request and its answer to it.
	maxMessage   = 1_000_000
	maxID        = 100
	signatureKey = "Upstash-Signature"

	renderFailure = "The invoice could not be turned into a PDF."
	oversizePDF   = "The invoice is too large to turn into a PDF."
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
	Render    func(invoicepdf.Invoice) ([]byte, error)
}

type request struct {
	Event       string              `json:"event"`
	InvoiceID   string              `json:"invoiceId"`
	OwnerID     string              `json:"ownerId"`
	AttemptID   string              `json:"attemptId"`
	CallbackURL string              `json:"callbackUrl"`
	Invoice     *invoicepdf.Invoice `json:"invoice"`
}

type result struct {
	Event     string `json:"event"`
	InvoiceID string `json:"invoiceId"`
	OwnerID   string `json:"ownerId"`
	AttemptID string `json:"attemptId"`
	PDFBase64 string `json:"pdfBase64,omitempty"`
	Reason    string `json:"reason,omitempty"`
}

func (h Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxMessage))
	var tooLarge *http.MaxBytesError
	switch {
	case errors.As(err, &tooLarge):
		http.Error(w, "payload too large", http.StatusRequestEntityTooLarge)
		return
	case err != nil:
		http.Error(w, "bad request", http.StatusBadRequest)
		return
	case signature.Verify(r.Header.Get(signatureKey), body, h.URL, h.Keys, h.Now()) != nil:
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	req, ok := decode(body)
	if !ok {
		http.Error(w, "bad request", http.StatusBadRequest)
		return
	}
	if h.Publisher.Publish(r.Context(), req.CallbackURL, h.answer(req)) != nil {
		// Answering non-2xx makes QStash redeliver the request; rendering it again is safe.
		http.Error(w, "result could not be queued", http.StatusBadGateway)
		return
	}
	w.WriteHeader(http.StatusAccepted)
}

// answer renders the invoice into the event to send back, never longer than one message.
func (h Handler) answer(req request) []byte {
	out := result{Event: EventGenerated, InvoiceID: req.InvoiceID, OwnerID: req.OwnerID, AttemptID: req.AttemptID}
	pdf, err := h.Render(*req.Invoice)
	if err != nil {
		out.Event, out.Reason = EventFailed, renderFailure
	} else {
		out.PDFBase64 = base64.StdEncoding.EncodeToString(pdf)
	}
	payload, _ := json.Marshal(out)
	if len(payload) > maxMessage {
		out.Event, out.PDFBase64, out.Reason = EventFailed, "", oversizePDF
		payload, _ = json.Marshal(out)
	}
	return payload
}

// decode reads a request body and reports whether it has exactly the expected shape.
func decode(body []byte) (request, bool) {
	var req request
	decoder := json.NewDecoder(bytes.NewReader(body))
	decoder.DisallowUnknownFields()
	if decoder.Decode(&req) != nil || decoder.Decode(&json.RawMessage{}) != io.EOF {
		return request{}, false
	}
	return req, req.valid()
}

func validID(id string) bool {
	return id != "" && len(id) <= maxID
}

func (r request) valid() bool {
	callback, err := url.Parse(r.CallbackURL)
	return r.Event == EventRequested && validID(r.InvoiceID) && validID(r.OwnerID) && validID(r.AttemptID) &&
		r.Invoice != nil && err == nil && (callback.Scheme == "http" || callback.Scheme == "https") &&
		callback.Host != ""
}
