// Package qstash publishes events through the QStash REST API.
package qstash

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
)

// Publisher sends a JSON event to a destination URL through QStash.
type Publisher struct {
	BaseURL string
	Token   string
	Client  *http.Client
}

// Publish queues body for delivery to destination. Only the HTTP status is reported: the
// response body is provider text and is never echoed.
func (p Publisher) Publish(ctx context.Context, destination string, body []byte) error {
	if p.BaseURL == "" || p.Token == "" {
		return errors.New("QStash is not configured")
	}
	endpoint := strings.TrimRight(p.BaseURL, "/") + "/v2/publish/" + destination
	request, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(body))
	if err != nil {
		return err
	}
	request.Header.Set("Authorization", "Bearer "+p.Token)
	request.Header.Set("Content-Type", "application/json")
	client := p.Client
	if client == nil {
		client = http.DefaultClient
	}
	response, err := client.Do(request)
	if err != nil {
		return err
	}
	defer response.Body.Close()
	_, _ = io.Copy(io.Discard, response.Body)
	if response.StatusCode < 200 || response.StatusCode > 299 {
		return fmt.Errorf("QStash rejected the event (HTTP %d)", response.StatusCode)
	}
	return nil
}
