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
	"strings"
	"testing"
	"time"
)

const workerURL = "https://worker.test/customers/csv"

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

const callback = "https://app.test/api/webhooks/customer-csv"

const importBody = `{"event":"customer.csv.import.requested","jobId":"j1","ownerId":"u1","callbackUrl":"` + callback + `",` +
	`"csv":"Name,Mail\nAda,ada@x.test\n,\n","mapping":["name","billingEmail"]}`

const exportBody = `{"event":"customer.csv.export.requested","jobId":"j2","ownerId":"u1","callbackUrl":"` + callback + `",` +
	`"customers":[{"name":"Ada","billingEmail":"a@x.test","address":"1 Main St","taxId":"","currency":"USD","tags":["vip"],"archived":false,"created":"2026-01-02"}]}`

func serve(h Handler, method, body, sig string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, "/customers/csv", strings.NewReader(body))
	if sig != "" {
		req.Header.Set("Upstash-Signature", sig)
	}
	res := httptest.NewRecorder()
	h.ServeHTTP(res, req)
	return res
}

func handler(pub *recorder) Handler {
	return Handler{URL: workerURL, Keys: []string{"current", "next"}, Publisher: pub, Now: func() time.Time { return now }}
}

func post(t *testing.T, pub *recorder, body string) (int, result) {
	t.Helper()
	res := serve(handler(pub), http.MethodPost, body, token("next", []byte(body)))
	var out result
	if pub.body != nil {
		if err := json.Unmarshal(pub.body, &out); err != nil {
			t.Fatal(err)
		}
	}
	return res.Code, out
}

func TestPublishesParsedRowsToCallback(t *testing.T) {
	pub := &recorder{}
	code, out := post(t, pub, importBody)
	if code != http.StatusAccepted || pub.destination != callback || out.Event != EventImportParsed ||
		out.JobID != "j1" || out.OwnerID != "u1" || len(out.Rows) != 2 {
		t.Fatalf("status=%d to %s: %+v", code, pub.destination, out)
	}
	if out.Rows[0]["name"] != "Ada" || out.Rows[0]["billingEmail"] != "ada@x.test" || out.Rows[0]["defaultCurrency"] != "USD" {
		t.Fatalf("row 0 = %v", out.Rows[0])
	}
}

func TestPublishesFileErrorsAsFailures(t *testing.T) {
	for name, body := range map[string]string{
		"no data rows":     strings.Replace(importBody, `Name,Mail\nAda,ada@x.test\n,\n`, `Name,Mail\n`, 1),
		"open quote":       strings.Replace(importBody, `Ada,ada@x.test`, `\"Ada,ada@x.test`, 1),
		"mapping mismatch": strings.Replace(importBody, `["name","billingEmail"]`, `["name"]`, 1),
		"repeated field":   strings.Replace(importBody, `["name","billingEmail"]`, `["name","name"]`, 1),
	} {
		pub := &recorder{}
		code, out := post(t, pub, body)
		if code != http.StatusAccepted || out.Event != EventImportFailed || out.Reason == "" || out.Rows != nil {
			t.Fatalf("%s: status=%d %+v", name, code, out)
		}
	}
	pub := &recorder{}
	_, out := post(t, pub, strings.Replace(importBody, `Name,Mail\nAda,ada@x.test\n,\n`, `Name,Mail\n`, 1))
	if out.Reason != "The file needs a header row and at least one customer row." {
		t.Fatalf("reason = %q", out.Reason)
	}
}

func TestPublishesGeneratedExport(t *testing.T) {
	pub := &recorder{}
	code, out := post(t, pub, exportBody)
	csv, _ := base64.StdEncoding.DecodeString(out.CSVBase64)
	want := "Name,Email,Address,Tax ID,Currency,Tags,Status,Created\r\nAda,a@x.test,1 Main St,,USD,vip,Active,2026-01-02\r\n"
	if code != http.StatusAccepted || out.Event != EventExportGenerated || out.JobID != "j2" || string(csv) != want {
		t.Fatalf("status=%d %+v csv=%q", code, out, csv)
	}
}

func TestFailsAnExportWhoseAnswerExceedsTheQueueLimit(t *testing.T) {
	// Quotes cost two bytes in JSON and in CSV alike, and base64 adds a third: about 900 KB in, over 1 MB out.
	name := strings.Repeat(`\"`, 400)
	var customers []string
	for i := 0; i < 1000; i++ {
		customers = append(customers, `{"name":"`+name+`","billingEmail":"","address":"","taxId":"","currency":"","tags":[],"archived":false,"created":""}`)
	}
	body := `{"event":"customer.csv.export.requested","jobId":"j3","ownerId":"u1","callbackUrl":"` + callback + `","customers":[` + strings.Join(customers, ",") + `]}`
	if len(body) > maxBody {
		t.Fatalf("fixture is %d bytes, over the request limit", len(body))
	}
	pub := &recorder{}
	code, out := post(t, pub, body)
	if code != http.StatusAccepted || out.Event != EventExportFailed || out.Reason != oversizeExport || out.CSVBase64 != "" {
		t.Fatalf("status=%d %+v", code, out)
	}
}

func TestFailsAnImportWhoseAnswerExceedsTheQueueLimit(t *testing.T) {
	// Go's JSON writer spells "<" as a six-byte escape, so a 470 KB file answers with well over 1 MB.
	var rows strings.Builder
	for i := 0; i < 1000; i++ {
		rows.WriteString(strings.Repeat("<", 470) + "\\n")
	}
	mapping := `["name"]`
	body := `{"event":"customer.csv.import.requested","jobId":"j5","ownerId":"u1","callbackUrl":"` + callback + `","csv":"Name\n` + rows.String() + `","mapping":` + mapping + `}`
	pub := &recorder{}
	code, out := post(t, pub, body)
	if code != http.StatusAccepted || len(pub.body) > maxResult {
		t.Fatalf("status=%d published=%d", code, len(pub.body))
	}
	if out.Event != EventImportFailed || out.Reason != oversizeImport || out.Rows != nil {
		t.Fatalf("event = %s (%s)", out.Event, out.Reason)
	}
}

func TestAsksQStashToRetryWhenResultCannotBeQueued(t *testing.T) {
	pub := &recorder{err: errors.New("down")}
	res := serve(handler(pub), http.MethodPost, importBody, token("current", []byte(importBody)))
	if res.Code != http.StatusBadGateway {
		t.Fatalf("status = %d", res.Code)
	}
}

func TestRejectsUnsignedAndInvalidSignatures(t *testing.T) {
	for name, sig := range map[string]string{
		"unsigned":       "",
		"wrong key":      token("attacker", []byte(importBody)),
		"other body":     token("current", []byte("{}")),
		"garbage header": "not.a.jwt",
	} {
		pub := &recorder{}
		res := serve(handler(pub), http.MethodPost, importBody, sig)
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
		"not json":                 "nope",
		"wrong event":              strings.Replace(importBody, "import.requested", "import.other", 1),
		"no jobId":                 strings.Replace(importBody, `"jobId":"j1"`, `"jobId":""`, 1),
		"no ownerId":               strings.Replace(importBody, `"ownerId":"u1"`, `"ownerId":""`, 1),
		"file callback":            strings.Replace(importBody, "https://app.test", "file://app.test", 1),
		"no host":                  strings.Replace(importBody, callback, "https:///x", 1),
		"bad url":                  strings.Replace(importBody, "https://app.test", "http://[::1", 1),
		"unknown field":            strings.Replace(importBody, `"billingEmail"]`, `"nope"]`, 1),
		"extra key":                strings.Replace(importBody, `"jobId":"j1"`, `"jobId":"j1","extra":1`, 1),
		"no file":                  strings.Replace(importBody, `"csv":"Name,Mail\nAda,ada@x.test\n,\n"`, `"csv":""`, 1),
		"no mapping":               strings.Replace(importBody, `["name","billingEmail"]`, `[]`, 1),
		"big mapping":              strings.Replace(importBody, `["name","billingEmail"]`, `[`+strings.Repeat(`"",`, maxMapping)+`""]`, 1),
		"import with customers":    strings.Replace(importBody, `"mapping"`, `"customers":[],"mapping"`, 1),
		"long jobId":               strings.Replace(importBody, `"jobId":"j1"`, `"jobId":"`+strings.Repeat("j", maxID+1)+`"`, 1),
		"export without customers": strings.Replace(exportBody, `"customers"`, `"customers":null,"x"`, 1),
		"export with file":         strings.Replace(exportBody, `"customers"`, `"csv":"a","customers"`, 1),
		"export with mapping":      strings.Replace(exportBody, `"customers"`, `"mapping":["name"],"customers"`, 1),
		"long currency":            strings.Replace(exportBody, `"USD"`, `"`+strings.Repeat("U", maxCurrency+1)+`"`, 1),
		"long created":             strings.Replace(exportBody, `"2026-01-02"`, `"`+strings.Repeat("2", maxCreated+1)+`"`, 1),
		"many tags":                strings.Replace(exportBody, `["vip"]`, `[`+strings.Repeat(`"a",`, maxTags)+`"a"]`, 1),
		"long tag":                 strings.Replace(exportBody, `["vip"]`, `["`+strings.Repeat("t", maxTagLength+1)+`"]`, 1),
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
		t.Fatalf("status = %d", res.Code)
	}
}

func TestRejectsAnIncompleteOrMistypedExportRow(t *testing.T) {
	row := `{"name":"Ada","billingEmail":"a@x.test","address":"1 Main St","taxId":"","currency":"USD","tags":["vip"],"archived":false,"created":"2026-01-02"}`
	for name, customer := range map[string]string{
		"empty row":   `{}`,
		"null row":    `null`,
		"null name":   strings.Replace(row, `"name":"Ada"`, `"name":null`, 1),
		"no tags":     strings.Replace(row, `"tags":["vip"],`, ``, 1),
		"null tags":   strings.Replace(row, `["vip"]`, `null`, 1),
		"null tag":    strings.Replace(row, `["vip"]`, `[null]`, 1),
		"no archived": strings.Replace(row, `"archived":false,`, ``, 1),
		"number name": strings.Replace(row, `"name":"Ada"`, `"name":1`, 1),
		"string flag": strings.Replace(row, `false`, `"false"`, 1),
		"no created":  strings.Replace(row, `,"created":"2026-01-02"`, ``, 1),
		"unknown key": strings.Replace(row, `"name"`, `"extra":1,"name"`, 1),
		"second bad":  row + `,{}`,
	} {
		body := strings.Replace(exportBody, row, customer, 1)
		if _, ok := decode([]byte(body)); ok {
			t.Errorf("%s: accepted", name)
		}
	}
	if _, ok := decode([]byte(exportBody)); !ok {
		t.Fatal("complete row rejected")
	}
}

func TestRejectsTrailingJSON(t *testing.T) {
	for name, body := range map[string]string{"object": importBody + ` {}`, "garbage": exportBody + ` x`, "second event": exportBody + exportBody} {
		if _, ok := decode([]byte(body)); ok {
			t.Errorf("%s: accepted", name)
		}
	}
	if _, ok := decode([]byte(importBody + "\n  ")); !ok {
		t.Error("trailing whitespace must pass")
	}
}

func TestRequestCeilingMatchesTheProducer(t *testing.T) {
	if maxBody != 1_000_000 || maxResult != 1_000_000 {
		t.Fatalf("maxBody=%d maxResult=%d", maxBody, maxResult)
	}
}
