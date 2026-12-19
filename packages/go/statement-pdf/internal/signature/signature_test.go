package signature

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"testing"
	"time"
)

var now = time.Unix(1_700_000_000, 0)

const url = "https://worker.test/statements/pdf"

func b64(data []byte) string { return base64.RawURLEncoding.EncodeToString(data) }

func sign(key string, c map[string]any) string {
	header := b64([]byte(`{"alg":"HS256","typ":"JWT"}`))
	payload, _ := json.Marshal(c)
	input := header + "." + b64(payload)
	mac := hmac.New(sha256.New, []byte(key))
	mac.Write([]byte(input))
	return input + "." + b64(mac.Sum(nil))
}

func valid(body []byte) map[string]any {
	digest := sha256.Sum256(body)
	return map[string]any{
		"iss": "Upstash", "sub": url, "exp": now.Unix() + 60, "nbf": now.Unix() - 60,
		"body": b64(digest[:]),
	}
}

func TestVerify(t *testing.T) {
	body := []byte(`{"a":1}`)
	padded := valid(body)
	padded["body"] = padded["body"].(string) + "="
	tests := []struct {
		name  string
		token string
		body  []byte
		keys  []string
		ok    bool
	}{
		{"current key", sign("current", valid(body)), body, []string{"current", "next"}, true},
		{"next key after rotation", sign("next", valid(body)), body, []string{"current", "next"}, true},
		{"padded body hash", sign("current", padded), body, []string{"current"}, true},
		{"wrong key", sign("other", valid(body)), body, []string{"current", "next"}, false},
		{"empty keys never match", sign("", valid(body)), body, []string{"", ""}, false},
		{"tampered body", sign("current", valid(body)), []byte(`{"a":2}`), []string{"current"}, false},
		{"wrong issuer", sign("current", with(valid(body), "iss", "evil")), body, []string{"current"}, false},
		{"wrong url", sign("current", with(valid(body), "sub", "https://other.test")), body, []string{"current"}, false},
		{"expired", sign("current", with(valid(body), "exp", now.Unix())), body, []string{"current"}, false},
		{"not yet valid", sign("current", with(valid(body), "nbf", now.Unix()+1)), body, []string{"current"}, false},
		{"unsigned", "", body, []string{"current"}, false},
		{"not a jwt", "a.b", body, []string{"current"}, false},
		{"bad signature encoding", "a.b.***", body, []string{"current"}, false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := Verify(tt.token, tt.body, url, tt.keys, now)
			if tt.ok != (err == nil) {
				t.Fatalf("Verify() = %v, want ok=%v", err, tt.ok)
			}
		})
	}
}

func TestVerifyRejectsMalformedPayload(t *testing.T) {
	header := b64([]byte(`{"alg":"HS256"}`))
	for name, payload := range map[string]string{"bad base64": "***", "bad json": b64([]byte("nope"))} {
		input := header + "." + payload
		mac := hmac.New(sha256.New, []byte("k"))
		mac.Write([]byte(input))
		token := input + "." + b64(mac.Sum(nil))
		if err := Verify(token, nil, url, []string{"k"}, now); err != ErrInvalid {
			t.Fatalf("%s: got %v", name, err)
		}
	}
}

func with(c map[string]any, key string, value any) map[string]any {
	c[key] = value
	return c
}
