package main

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
)

func env(values map[string]string) func(string) string {
	return func(name string) string { return values[name] }
}

func TestNewHandlerNamesTheMissingVariableOnly(t *testing.T) {
	_, err := newHandler(env(map[string]string{"QSTASH_URL": "u", "QSTASH_TOKEN": "secret-token"}))
	if err == nil || err.Error() != "missing environment variable QSTASH_CURRENT_SIGNING_KEY" {
		t.Fatalf("err = %v", err)
	}
}

func TestNewHandlerRoutesOnlyThePDFEndpoint(t *testing.T) {
	handler, err := newHandler(env(map[string]string{
		"QSTASH_URL": "http://q", "QSTASH_TOKEN": "t", "QSTASH_CURRENT_SIGNING_KEY": "k",
		"INVOICE_PDF_WORKER_URL": "http://w/invoices/pdf",
	}))
	if err != nil {
		t.Fatal(err)
	}
	unsigned := httptest.NewRecorder()
	handler.ServeHTTP(unsigned, httptest.NewRequest(http.MethodPost, "/invoices/pdf", nil))
	other := httptest.NewRecorder()
	handler.ServeHTTP(other, httptest.NewRequest(http.MethodPost, "/other", nil))
	if unsigned.Code != http.StatusUnauthorized || other.Code != http.StatusNotFound {
		t.Fatalf("unsigned=%d other=%d", unsigned.Code, other.Code)
	}
}

func TestRunServesOnTheConfiguredOrDefaultPort(t *testing.T) {
	base := map[string]string{
		"QSTASH_URL": "http://q", "QSTASH_TOKEN": "t", "QSTASH_CURRENT_SIGNING_KEY": "k",
		"INVOICE_PDF_WORKER_URL": "http://w/invoices/pdf",
	}
	stop := errors.New("stopped")
	var addr string
	serve := func(s *http.Server) error { addr = s.Addr; return stop }
	if err := run(env(base), serve); err != stop || addr != ":8083" {
		t.Fatalf("default: err=%v addr=%q", err, addr)
	}
	base["INVOICE_PDF_PORT"] = "9000"
	if err := run(env(base), serve); err != stop || addr != ":9000" {
		t.Fatalf("configured: err=%v addr=%q", err, addr)
	}
	if err := run(env(nil), serve); err == nil {
		t.Fatal("expected a configuration error")
	}
}

func TestMainExitsWithStatusOneWhenTheServerStops(t *testing.T) {
	t.Setenv("QSTASH_URL", "http://q")
	t.Setenv("QSTASH_TOKEN", "t")
	t.Setenv("QSTASH_CURRENT_SIGNING_KEY", "k")
	t.Setenv("INVOICE_PDF_WORKER_URL", "http://w/invoices/pdf")
	savedExit, savedListen := exit, listen
	t.Cleanup(func() { exit, listen = savedExit, savedListen })
	code := -1
	exit = func(status int) { code = status }
	listen = func(*http.Server) error { return errors.New("stopped") }
	main()
	if code != 1 {
		t.Fatalf("exit code = %d", code)
	}
}
