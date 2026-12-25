package qstash

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestPublishSendsEventWithBearerToken(t *testing.T) {
	var path, auth, contentType, body string
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		path, auth, contentType = r.URL.Path, r.Header.Get("Authorization"), r.Header.Get("Content-Type")
		data, _ := io.ReadAll(r.Body)
		body = string(data)
		w.WriteHeader(http.StatusCreated)
	}))
	defer server.Close()
	p := Publisher{BaseURL: server.URL + "/", Token: "tok"}
	if err := p.Publish(context.Background(), "https://app.test/cb", []byte(`{"a":1}`)); err != nil {
		t.Fatal(err)
	}
	if path != "/v2/publish/https://app.test/cb" && path != "/v2/publish/https:/app.test/cb" {
		t.Fatalf("path = %q", path)
	}
	if auth != "Bearer tok" || contentType != "application/json" || body != `{"a":1}` {
		t.Fatalf("auth=%q type=%q body=%q", auth, contentType, body)
	}
}

func TestPublishErrors(t *testing.T) {
	bad := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusUnauthorized)
	}))
	defer bad.Close()
	closed := httptest.NewServer(http.NotFoundHandler())
	closedURL := closed.URL
	closed.Close()
	for name, p := range map[string]Publisher{
		"not configured":  {},
		"missing token":   {BaseURL: bad.URL},
		"rejected":        {BaseURL: bad.URL, Token: "t", Client: bad.Client()},
		"unreachable":     {BaseURL: closedURL, Token: "t"},
		"invalid request": {BaseURL: "http://[::1", Token: "t"},
	} {
		if err := p.Publish(context.Background(), "https://app.test/cb", nil); err == nil {
			t.Fatalf("%s: expected an error", name)
		}
	}
}
