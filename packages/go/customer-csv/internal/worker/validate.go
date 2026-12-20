package worker

import (
	"bytes"
	"encoding/json"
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
	if decoder.Decode(&req) != nil {
		return request{}, false
	}
	return req, validEnvelope(req) && validPayload(req)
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
	case EventExportRequested:
		return r.Customers != nil && r.CSV == "" && r.Mapping == nil && validCustomers(r.Customers)
	}
	return false
}

func validCustomers(customers []csvfile.Customer) bool {
	for _, customer := range customers {
		if len(customer.Currency) > maxCurrency || len(customer.Created) > maxCreated || len(customer.Tags) > maxTags {
			return false
		}
		for _, tag := range customer.Tags {
			if len(tag) > maxTagLength {
				return false
			}
		}
	}
	return true
}
