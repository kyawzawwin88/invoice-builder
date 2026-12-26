package worker

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/iotest"
	"time"

	invoicepdf "github.com/kyawzawwin88/invoice-builder/packages/go/invoice-pdf"
)

const statusFormat = "status = %d"

const workerURL = "https://worker.test/invoices/pdf"

var now = time.Unix(1_700_000_000, 0)

type recorder struct {
	destination string
	body        []byte
	err         error
}

func (r *recorder) Publish(_ context.Context, destination string, body []byte) error {
	r.destination, r.body = destination, body
	return r.err
}

func enc(data []byte) string { return base64.RawURLEncoding.EncodeToString(data) }

func token(key string, body []byte) string {
	digest := sha256.Sum256(body)
	payload, _ := json.Marshal(map[string]any{
		"iss": "Upstash", "sub": workerURL, "exp": now.Unix() + 60, "nbf": now.Unix() - 60,
		"body": enc(digest[:]),
	})
	input := enc([]byte(`{"alg":"HS256"}`)) + "." + enc(payload)
	mac := hmac.New(sha256.New, []byte(key))
	mac.Write([]byte(input))
	return input + "." + enc(mac.Sum(nil))
}

const goodBody = `{"event":"invoice.pdf.requested","invoiceId":"i1","ownerId":"u1","attemptId":"a1",` +
	`"callbackUrl":"https://app.test/api/webhooks/invoice-pdf","invoice":{"number":"INV-1",` +
	`"issuedAt":"2026-03-01T00:00:00.000Z","dueDate":"2026-03-31T00:00:00.000Z","sellerName":"Seller",` +
	`"sellerBillingAddress":"1 Road","customerName":"Acme","billingAddress":"2 Road","currency":"USD",` +
	`"paymentTerms":30,"taxRate":null,"lineItems":[{"description":"Work","quantity":1,"unitPrice":10}],` +
	`"totals":{"subtotal":1000,"tax":0,"total":1000}}}`

func send(h Handler, method string, body io.Reader, sig string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, "/invoices/pdf", body)
	if sig != "" {
		req.Header.Set("Upstash-Signature", sig)
	}
	res := httptest.NewRecorder()
	h.ServeHTTP(res, req)
	return res
}

func signed(h Handler, body string) *httptest.ResponseRecorder {
	return send(h, http.MethodPost, strings.NewReader(body), token("current", []byte(body)))
}

func handler(pub *recorder) Handler {
	return Handler{URL: workerURL, Keys: []string{"current", "next"}, Publisher: pub,
		Now: func() time.Time { return now }, Render: invoicepdf.Render}
}

func answered(t *testing.T, pub *recorder) result {
	t.Helper()
	var out result
	if err := json.Unmarshal(pub.body, &out); err != nil {
		t.Fatal(err)
	}
	return out
}

func TestPublishesGeneratedPDFToCallback(t *testing.T) {
	pub := &recorder{}
	res := send(handler(pub), http.MethodPost, strings.NewReader(goodBody), token("next", []byte(goodBody)))
	if res.Code != http.StatusAccepted {
		t.Fatalf(statusFormat, res.Code)
	}
	out := answered(t, pub)
	pdf, _ := base64.StdEncoding.DecodeString(out.PDFBase64)
	if pub.destination != "https://app.test/api/webhooks/invoice-pdf" || out.Event != EventGenerated ||
		out.InvoiceID != "i1" || out.OwnerID != "u1" || out.AttemptID != "a1" ||
		!strings.HasPrefix(string(pdf), "%PDF-") {
		t.Fatalf("unexpected result %+v to %s", out, pub.destination)
	}
}

func TestPublishesSafeFailure(t *testing.T) {
	for name, test := range map[string]struct {
		render func(invoicepdf.Invoice) ([]byte, error)
		reason string
	}{
		"render error": {func(invoicepdf.Invoice) ([]byte, error) { return nil, errors.New("secret") }, renderFailure},
		"too large":    {func(invoicepdf.Invoice) ([]byte, error) { return make([]byte, maxMessage), nil }, oversizePDF},
	} {
		pub := &recorder{}
		h := handler(pub)
		h.Render = test.render
		res := signed(h, goodBody)
		out := answered(t, pub)
		if res.Code != http.StatusAccepted || out.Event != EventFailed || out.Reason != test.reason ||
			out.AttemptID != "a1" || out.PDFBase64 != "" || strings.Contains(string(pub.body), "secret") {
			t.Fatalf("%s: status=%d body=%.200s", name, res.Code, pub.body)
		}
	}
}

func TestAnswersFailedForAnInvoiceTheRendererRejects(t *testing.T) {
	pub := &recorder{}
	signed(handler(pub), strings.Replace(goodBody, `"number":"INV-1"`, `"number":""`, 1))
	if out := answered(t, pub); out.Event != EventFailed || out.Reason != renderFailure {
		t.Fatalf("unexpected result %+v", out)
	}
}

func TestAsksQStashToRetryWhenResultCannotBeQueued(t *testing.T) {
	res := signed(handler(&recorder{err: errors.New("down")}), goodBody)
	if res.Code != http.StatusBadGateway {
		t.Fatalf(statusFormat, res.Code)
	}
}

func TestRejectsUnsignedAndInvalidSignatures(t *testing.T) {
	for name, sig := range map[string]string{
		"unsigned":       "",
		"wrong key":      token("attacker", []byte(goodBody)),
		"other body":     token("current", []byte("{}")),
		"garbage header": "not.a.jwt",
	} {
		pub := &recorder{}
		res := send(handler(pub), http.MethodPost, strings.NewReader(goodBody), sig)
		if res.Code != http.StatusUnauthorized || pub.body != nil {
			t.Fatalf("%s: status=%d published=%v", name, res.Code, pub.body != nil)
		}
	}
}

func TestRejectsBadMethodAndBadPayloads(t *testing.T) {
	if res := send(handler(&recorder{}), http.MethodGet, nil, ""); res.Code != http.StatusMethodNotAllowed {
		t.Fatalf("GET status = %d", res.Code)
	}
	swap := func(old, new string) string { return strings.Replace(goodBody, old, new, 1) }
	long := strings.Repeat("x", maxID+1)
	for name, body := range map[string]string{
		"not json":       "nope",
		"two documents":  goodBody + "{}",
		"unknown field":  swap(`"ownerId"`, `"extra":1,"ownerId"`),
		"unknown nested": swap(`"number"`, `"extra":1,"number"`),
		"wrong type":     swap(`"paymentTerms":30`, `"paymentTerms":"30"`),
		"wrong event":    swap("requested", "other"),
		"no invoiceId":   swap(`"invoiceId":"i1"`, `"invoiceId":""`),
		"long ownerId":   swap(`"ownerId":"u1"`, `"ownerId":"`+long+`"`),
		"no attemptId":   swap(`"attemptId":"a1",`, ""),
		"no invoice":     goodBody[:strings.Index(goodBody, `,"invoice":`)] + "}",
		"file callback":  swap("https://app.test", "file://app.test"),
		"no host":        swap("https://app.test/api/webhooks/invoice-pdf", "https:///x"),
		"bad url":        swap("https://app.test", "http://[::1"),
	} {
		pub := &recorder{}
		res := signed(handler(pub), body)
		if res.Code != http.StatusBadRequest || pub.body != nil {
			t.Fatalf("%s: status=%d", name, res.Code)
		}
	}
}

func TestRefusesOversizedAndUnreadableBodiesUnprocessed(t *testing.T) {
	big := strings.Repeat("x", maxMessage+1)
	pub := &recorder{}
	if res := signed(handler(pub), big); res.Code != http.StatusRequestEntityTooLarge || pub.body != nil {
		t.Fatalf(statusFormat, res.Code)
	}
	res := send(handler(pub), http.MethodPost, iotest.ErrReader(errors.New("cut off")), "")
	if res.Code != http.StatusBadRequest || pub.body != nil {
		t.Fatalf(statusFormat, res.Code)
	}
}
