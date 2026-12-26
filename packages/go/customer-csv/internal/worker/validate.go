package worker

import (
	"bytes"
	"encoding/json"
	"io"
	"net/url"

	"github.com/kyawzawwin88/invoice-builder/packages/go/customer-csv/internal/csvfile"
)

// The limits of the request schemas the Next.js producer validates before publishing.
const (
	maxID        = 100
	maxMapping   = 200
	maxCurrency  = 10
	maxCreated   = 10
	maxTags      = 200
	maxTagLength = 200
)

// decode reads a request body and reports whether its envelope and its payload have the expected shape.
func decode(body []byte) (request, bool) {
	var req request
	decoder := json.NewDecoder(bytes.NewReader(body))
	decoder.DisallowUnknownFields()
	if decoder.Decode(&req) != nil || decoder.Decode(&json.RawMessage{}) != io.EOF {
		return request{}, false
	}
	if !validEnvelope(req) || !validPayload(req) {
		return request{}, false
	}
	if req.Event == EventExportRequested {
		var ok bool
		if req.exports, ok = customers(req.Customers); !ok {
			return request{}, false
		}
	}
	return req, true
}

func validEnvelope(r request) bool {
	callback, err := url.Parse(r.CallbackURL)
	return r.JobID != "" && len(r.JobID) <= maxID && r.OwnerID != "" && len(r.OwnerID) <= maxID &&
		err == nil && (callback.Scheme == "http" || callback.Scheme == "https") && callback.Host != ""
}

// validPayload accepts exactly the fields of the event: an import has a file and a mapping,
// an export has customers, and neither carries the other's fields.
func validPayload(r request) bool {
	switch r.Event {
	case EventImportRequested:
		return r.CSV != "" && len(r.Mapping) >= 1 && len(r.Mapping) <= maxMapping && r.Mapping.Known() &&
			r.Customers == nil
	case EventPaymentRequested:
		return r.CSV != "" && len(r.Mapping) >= 1 && len(r.Mapping) <= maxMapping && r.Mapping.KnownPayment() &&
			r.Customers == nil
	case EventExportRequested:
		return r.Customers != nil && r.CSV == "" && r.Mapping == nil
	}
	return false
}

// customerRow is one exported customer as the producer sends it. Every field is required and
// none may be null, so each is a pointer: a missing or null key stays nil and is rejected.
type customerRow struct {
	Name         *string    `json:"name"`
	BillingEmail *string    `json:"billingEmail"`
	Address      *string    `json:"address"`
	TaxID        *string    `json:"taxId"`
	Currency     *string    `json:"currency"`
	Tags         *[]*string `json:"tags"`
	Archived     *bool      `json:"archived"`
	Created      *string    `json:"created"`
}

// customer returns the row's values, and false when a field is missing, null or over its limit.
func (c customerRow) customer() (csvfile.Customer, bool) {
	if c.Name == nil || c.BillingEmail == nil || c.Address == nil || c.TaxID == nil || c.Currency == nil ||
		c.Tags == nil || c.Archived == nil || c.Created == nil {
		return csvfile.Customer{}, false
	}
	if len(*c.Currency) > maxCurrency || len(*c.Created) > maxCreated || len(*c.Tags) > maxTags {
		return csvfile.Customer{}, false
	}
	tags := make([]string, len(*c.Tags))
	for i, tag := range *c.Tags {
		if tag == nil || len(*tag) > maxTagLength {
			return csvfile.Customer{}, false
		}
		tags[i] = *tag
	}
	return csvfile.Customer{
		Name: *c.Name, BillingEmail: *c.BillingEmail, Address: *c.Address, TaxID: *c.TaxID,
		Currency: *c.Currency, Tags: tags, Archived: *c.Archived, Created: *c.Created,
	}, true
}

// customers converts every row, and reports false when any row is invalid.
func customers(rows []customerRow) ([]csvfile.Customer, bool) {
	out := make([]csvfile.Customer, len(rows))
	for i, row := range rows {
		customer, ok := row.customer()
		if !ok {
			return nil, false
		}
		out[i] = customer
	}
	return out, true
}
