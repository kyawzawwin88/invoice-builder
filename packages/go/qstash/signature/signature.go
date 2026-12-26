// Package signature verifies the Upstash-Signature header QStash adds to every delivery.
package signature

import (
	"crypto/hmac"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/json"
	"errors"
	"strings"
	"time"
)

// ErrInvalid is returned for every rejection; callers must not tell the sender why.
var ErrInvalid = errors.New("invalid signature")

type claims struct {
	Iss  string `json:"iss"`
	Sub  string `json:"sub"`
	Exp  int64  `json:"exp"`
	Nbf  int64  `json:"nbf"`
	Body string `json:"body"`
}

// Verify checks a QStash JWT (HS256) against the signing keys, trying each in turn so a key
// rotation never rejects valid traffic. url is the exact public URL QStash delivered to.
func Verify(token string, body []byte, url string, keys []string, now time.Time) error {
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return ErrInvalid
	}
	signature, err := base64.RawURLEncoding.DecodeString(parts[2])
	if err != nil || !signedByAny(parts[0]+"."+parts[1], signature, keys) {
		return ErrInvalid
	}
	payload, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil {
		return ErrInvalid
	}
	var c claims
	if json.Unmarshal(payload, &c) != nil {
		return ErrInvalid
	}
	digest := sha256.Sum256(body)
	wantBody := base64.RawURLEncoding.EncodeToString(digest[:])
	switch {
	case c.Iss != "Upstash", c.Sub != url:
		return ErrInvalid
	case now.Unix() >= c.Exp, now.Unix() < c.Nbf:
		return ErrInvalid
	case subtle.ConstantTimeCompare([]byte(strings.TrimRight(c.Body, "=")), []byte(wantBody)) != 1:
		return ErrInvalid
	}
	return nil
}

func signedByAny(signingInput string, signature []byte, keys []string) bool {
	for _, key := range keys {
		if key == "" {
			continue
		}
		mac := hmac.New(sha256.New, []byte(key))
		mac.Write([]byte(signingInput))
		if hmac.Equal(mac.Sum(nil), signature) {
			return true
		}
	}
	return false
}
