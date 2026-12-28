//go:build unit

package service

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/require"
)

func TestForwardGrokMediaFallsBackToOpenAIImageFormatForRelays(t *testing.T) {
	const (
		unsupported = `{"error":{"message":"Unsupported request field: aspect_ratio"}}`
		missing     = `{"error":{"message":"image is required"}}`
		generations = "https://relay.test/v1/images/generations"
	)
	tests := []struct {
		name, base, errorBody, body, want string
		endpoint                          GrokMediaEndpoint
	}{
		{"text", "https://relay.test/v1", unsupported, `{"model":"grok-imagine-image-2.0","prompt":"cat","aspect_ratio":"16:9","resolution":"1k","n":2,"response_format":"b64_json"}`,
			`{"model":"grok-imagine-image-2.0","prompt":"cat","size":"1280x720","n":2,"response_format":"b64_json"}`, GrokMediaEndpointImagesGenerations},
		{"one reference", "https://relay.test/v1", missing, `{"model":"grok-imagine-image-2.0","prompt":"cat","image":{"url":"https://x/1.png"}}`,
			`{"model":"grok-imagine-image-2.0","prompt":"cat","size":"1024x1024","image":"https://x/1.png"}`, GrokMediaEndpointImagesEdits},
		{"several references", "https://relay.test/v1", missing, `{"model":"grok-imagine-image-2.0","prompt":"cat","image":{"url":"https://x/1.png"},"images":[{"url":"https://x/1.png"},{"url":"https://x/2.png"}],"aspect_ratio":"3:4"}`,
			`{"model":"grok-imagine-image-2.0","prompt":"cat","size":"864x1152","image":["https://x/1.png","https://x/2.png"]}`, GrokMediaEndpointImagesEdits},
		{"mask is never dropped", "https://relay.test/v1", missing, `{"model":"grok-imagine-image-2.0","prompt":"cat","image":{"url":"https://x/1.png"},"mask":{"url":"https://x/m.png"}}`, "", GrokMediaEndpointImagesEdits},
		{"other errors", "https://relay.test/v1", `{"error":{"message":"prompt is required"}}`, `{"model":"grok-imagine-image-2.0","aspect_ratio":"16:9"}`, "", GrokMediaEndpointImagesGenerations},
		{"official API", "https://api.x.ai/v1", unsupported, `{"model":"grok-imagine-image-2.0","prompt":"cat","aspect_ratio":"16:9"}`, "", GrokMediaEndpointImagesGenerations},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			recorder := httptest.NewRecorder()
			c, _ := gin.CreateTestContext(recorder)
			c.Request = httptest.NewRequest(http.MethodPost, "/v1/images/generations", strings.NewReader(tt.body))
			upstream := &httpUpstreamSequenceRecorder{responses: []*http.Response{
				openAIVideoResponse(http.StatusBadRequest, tt.errorBody),
				openAIVideoResponse(http.StatusOK, `{"data":[{"b64_json":"aGk="}]}`),
			}}
			account := &Account{ID: 7, Platform: PlatformGrok, Type: AccountTypeAPIKey, Credentials: map[string]any{"api_key": "k", "base_url": tt.base}}
			result, err := (&OpenAIGatewayService{httpUpstream: upstream}).ForwardGrokMedia(context.Background(), c, account, tt.endpoint, "", []byte(tt.body), "application/json")
			if tt.want == "" {
				require.Error(t, err)
				require.Len(t, upstream.reqs, 1)
				require.Contains(t, recorder.Body.String(), "error")
				return
			}
			require.NoError(t, err)
			require.Len(t, upstream.reqs, 2)
			require.Equal(t, generations, upstream.reqs[1].URL.String())
			require.Equal(t, "Bearer k", upstream.reqs[1].Header.Get("Authorization"))
			require.JSONEq(t, tt.want, string(upstream.bodies[1]))
			require.Equal(t, 1, result.ImageCount)
			require.Equal(t, http.StatusOK, recorder.Code)
		})
	}
}
