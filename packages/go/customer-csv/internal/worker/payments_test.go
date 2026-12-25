package worker

import (
	"encoding/json"
	"strings"
	"testing"
)

func paymentRequest(csv string, mapping []string) request {
	return request{Event: EventPaymentRequested, JobID: "j", OwnerID: "o", CallbackURL: "http://app/cb", CSV: csv, Mapping: mapping}
}

func paymentAnswer(t *testing.T, req request) result {
	t.Helper()
	body, _ := json.Marshal(req)
	// An absent customers list marshals as null, which decodes back to absent.
	decoded, ok := decode(body)
	if !ok {
		t.Fatalf("rejected %s", body)
	}
	var out result
	if err := json.Unmarshal(answer(decoded, result{JobID: req.JobID, OwnerID: req.OwnerID}), &out); err != nil {
		t.Fatal(err)
	}
	return out
}

func TestPaymentImportAnswersWithNumberedRows(t *testing.T) {
	out := paymentAnswer(t, paymentRequest("Date,Amount\n2026-01-02,10", []string{"date", "amount"}))
	if out.Event != EventPaymentParsed || out.JobID != "j" || out.OwnerID != "o" || len(out.Rows) != 1 ||
		out.Rows[0]["row"] != "2" || out.Rows[0]["amount"] != "10" {
		t.Fatalf("out = %+v", out)
	}
}

func TestPaymentImportAnswersWithAFixedFailure(t *testing.T) {
	cases := []struct {
		req  request
		want string
	}{
		{paymentRequest("Date,Amount", []string{"date", "amount"}), "The file needs a header row and at least one payment row."},
		{paymentRequest("a,b\n1,2", []string{"date"}), importFailure},
		{paymentRequest("a,b\n1,2", []string{"date", ""}), importFailure},
		{paymentRequest("d,a,r\n"+strings.Repeat(`1,2,`+strings.Repeat("<", 480)+"\n", 1000), []string{"date", "amount", "reference"}), oversizeImport},
	}
	for _, c := range cases {
		if out := paymentAnswer(t, c.req); out.Event != EventPaymentFailed || out.Reason != c.want || out.Rows != nil {
			t.Errorf("event=%s reason=%q, want %q", out.Event, out.Reason, c.want)
		}
	}
}

func TestPaymentRequestRejectsACustomerMapping(t *testing.T) {
	body, _ := json.Marshal(paymentRequest("a\n1", []string{"name"}))
	if _, ok := decode(body); ok {
		t.Fatal("a customer field was accepted")
	}
}
