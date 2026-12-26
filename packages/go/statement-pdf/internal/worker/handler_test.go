package worker

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/kyawzawwin88/invoice-builder/packages/go/statement-pdf/internal/statement"
)

const statusFormat = "status = %d"

const workerURL = "https://worker.test/statements/pdf"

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

const goodBody = `{"event":"statement.pdf.requested","statementId":"s1","ownerId":"u1",` +
	`"callbackUrl":"https://app.test/api/webhooks/statements","customerName":"Acme","currency":"USD",` +
	`"generatedAt":"2026-03-01","balance":10,"invoices":[{"id":"i1","createdAt":"2026-02-01","status":"overdue","amount":10}]}`

const currencyBody = `{"event":"statement.pdf.requested","statementId":"s1","ownerId":"u1",` +
	`"callbackUrl":"https://app.test/api/webhooks/statements","customerName":"Acme","generatedAt":"2026-03-01",` +
	`"balances":[{"currency":"USD","amount":6000},{"currency":"JPY","amount":5000}],` +
	`"invoices":[{"id":"i1","createdAt":"2026-02-01","status":"overdue","currency":"USD","amount":6000},` +
	`{"id":"i2","createdAt":"2026-02-02","status":"issued","currency":"JPY","amount":5000}]}`

// rendered serves a signed body and returns what was handed to the renderer.
func rendered(t *testing.T, body string) statement.Statement {
	t.Helper()
	var got statement.Statement
	h := handler(&recorder{})
	h.Render = func(s statement.Statement) ([]byte, error) { got = s; return []byte("%PDF-"), nil }
	if res := serve(h, http.MethodPost, body, token("current", []byte(body))); res.Code != http.StatusAccepted {
		t.Fatalf(statusFormat, res.Code)
	}
	return got
}

func TestRendersEachCurrencyFromMinorUnits(t *testing.T) {
	got := rendered(t, currencyBody)
	want := []statement.Balance{{Currency: "USD", Amount: 6000}, {Currency: "JPY", Amount: 5000}}
	if !slices.Equal(got.Balances, want) || got.Invoices[0].Amount != 6000 || got.Invoices[1].Currency != "JPY" {
		t.Fatalf("rendered %+v", got)
	}
}

func TestRendersAnEarlierEventWithItsCurrencyAndBalance(t *testing.T) {
	got := rendered(t, goodBody)
	if !slices.Equal(got.Balances, []statement.Balance{{Currency: "USD", Amount: 1000}}) ||
		got.Invoices[0].Currency != "USD" || got.Invoices[0].Amount != 1000 {
		t.Fatalf("rendered %+v", got)
	}
	yen := rendered(t, strings.ReplaceAll(goodBody, "USD", "JPY"))
	if yen.Balances[0].Amount != 10 || yen.Invoices[0].Amount != 10 {
		t.Fatalf("rendered %+v", yen)
	}
}

func TestRejectsAmountsThatCouldRenderWrongly(t *testing.T) {
	replaced := func(body, old, new string) string { return strings.Replace(body, old, new, 1) }
	for name, body := range map[string]string{
		"no balances":         replaced(currencyBody, `[{"currency":"USD","amount":6000},{"currency":"JPY","amount":5000}]`, `[]`),
		"balance currency":    replaced(currencyBody, `"currency":"USD"`, `"currency":""`),
		"balance fraction":    replaced(currencyBody, `"amount":6000},`, `"amount":60.5},`),
		"balance negative":    replaced(currencyBody, `"amount":6000},`, `"amount":-1},`),
		"balance too large":   replaced(currencyBody, `"amount":6000},`, `"amount":1e300},`),
		"line currency":       replaced(currencyBody, `"status":"issued","currency":"JPY"`, `"status":"issued"`),
		"line fraction":       replaced(currencyBody, `"JPY","amount":5000}]}`, `"JPY","amount":0.5}]}`),
		"earlier negative":    replaced(goodBody, `"balance":10`, `"balance":-1`),
		"earlier line amount": replaced(goodBody, `"amount":10}]`, `"amount":-10}]`),
	} {
		pub := &recorder{}
		res := serve(handler(pub), http.MethodPost, body, token("current", []byte(body)))
		if res.Code != http.StatusBadRequest || pub.body != nil {
			t.Fatalf("%s: status=%d", name, res.Code)
		}
	}
}

func serve(h Handler, method, body, sig string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, "/statements/pdf", strings.NewReader(body))
	if sig != "" {
		req.Header.Set("Upstash-Signature", sig)
	}
	res := httptest.NewRecorder()
	h.ServeHTTP(res, req)
	return res
}

func handler(pub *recorder) Handler {
	return Handler{URL: workerURL, Keys: []string{"current", "next"}, Publisher: pub,
		Now: func() time.Time { return now }, Render: statement.Render}
}

func TestPublishesGeneratedPDFToCallback(t *testing.T) {
	pub := &recorder{}
	res := serve(handler(pub), http.MethodPost, goodBody, token("next", []byte(goodBody)))
	if res.Code != http.StatusAccepted {
		t.Fatalf(statusFormat, res.Code)
	}
	var out result
	if err := json.Unmarshal(pub.body, &out); err != nil {
		t.Fatal(err)
	}
	pdf, _ := base64.StdEncoding.DecodeString(out.PDFBase64)
	if pub.destination != "https://app.test/api/webhooks/statements" || out.Event != EventGenerated ||
		out.StatementID != "s1" || out.OwnerID != "u1" || !strings.HasPrefix(string(pdf), "%PDF-") {
		t.Fatalf("unexpected result %+v to %s", out, pub.destination)
	}
}

func TestPublishesSafeFailureWhenRenderFails(t *testing.T) {
	pub := &recorder{}
	h := handler(pub)
	h.Render = func(statement.Statement) ([]byte, error) { return nil, errors.New("secret internals") }
	res := serve(h, http.MethodPost, goodBody, token("current", []byte(goodBody)))
	var out result
	_ = json.Unmarshal(pub.body, &out)
	if res.Code != http.StatusAccepted || out.Event != EventFailed || out.Reason != safeFailure ||
		strings.Contains(string(pub.body), "secret") || out.PDFBase64 != "" {
		t.Fatalf("status=%d body=%s", res.Code, pub.body)
	}
}

func TestAsksQStashToRetryWhenResultCannotBeQueued(t *testing.T) {
	pub := &recorder{err: errors.New("down")}
	res := serve(handler(pub), http.MethodPost, goodBody, token("current", []byte(goodBody)))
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
		res := serve(handler(pub), http.MethodPost, goodBody, sig)
		if res.Code != http.StatusUnauthorized || pub.body != nil {
			t.Fatalf("%s: status=%d published=%v", name, res.Code, pub.body != nil)
		}
	}
}

func TestRejectsBadMethodAndBadPayloads(t *testing.T) {
	if res := serve(handler(&recorder{}), http.MethodGet, "", ""); res.Code != http.StatusMethodNotAllowed {
		t.Fatalf("GET status = %d", res.Code)
	}
	for name, body := range map[string]string{
		"not json":       "nope",
		"wrong event":    strings.Replace(goodBody, "requested", "other", 1),
		"no statementId": strings.Replace(goodBody, `"statementId":"s1"`, `"statementId":""`, 1),
		"no ownerId":     strings.Replace(goodBody, `"ownerId":"u1"`, `"ownerId":""`, 1),
		"no currency":    strings.Replace(goodBody, `"currency":"USD"`, `"currency":""`, 1),
		"file callback":  strings.Replace(goodBody, "https://app.test", "file://app.test", 1),
		"no host":        strings.Replace(goodBody, "https://app.test/api/webhooks/statements", "https:///x", 1),
		"bad url":        strings.Replace(goodBody, "https://app.test", "http://[::1", 1),
	} {
		pub := &recorder{}
		res := serve(handler(pub), http.MethodPost, body, token("current", []byte(body)))
		if res.Code != http.StatusBadRequest || pub.body != nil {
			t.Fatalf("%s: status=%d", name, res.Code)
		}
	}
}

func TestRejectsOversizedBody(t *testing.T) {
	big := strings.Repeat("x", maxBody+1)
	if res := serve(handler(&recorder{}), http.MethodPost, big, token("current", []byte(big))); res.Code != http.StatusBadRequest {
		t.Fatalf(statusFormat, res.Code)
	}
}
