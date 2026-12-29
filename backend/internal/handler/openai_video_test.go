//go:build unit

package handler

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	middleware "github.com/Shamnick/Xiaoxiao-AI-Arena/backend/internal/server/middleware"
	"github.com/Shamnick/Xiaoxiao-AI-Arena/backend/internal/service"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/require"
	"go.uber.org/zap"
)

func TestOpenAIVideoLifecycleOwnershipAndBilling(t *testing.T) {
	h, slots, bindings, upstream := newGrokMediaSlotHandler(t, false, false, service.PlatformOpenAI)
	var owner int64
	upstream.call = func(req *http.Request, id int64) (*http.Response, error) {
		body := `{"id":"task_v","status":"queued"}`
		if req.Method == http.MethodPost {
			owner = id
		} else {
			require.Equal(t, owner, id, "lookups stay on the account that created the task")
		}
		return &http.Response{StatusCode: 200, Header: http.Header{"Content-Type": []string{"application/json"}}, Body: io.NopCloser(strings.NewReader(body))}, nil
	}
	newContext := func(method, body string) (*gin.Context, *httptest.ResponseRecorder) {
		c, w := grokMediaSlotContext(context.Background(), method == http.MethodPost)
		key, _ := middleware.GetAPIKeyFromContext(c)
		key.Group.Platform = service.PlatformOpenAI
		c.Request = httptest.NewRequest(method, "/v1/videos", strings.NewReader(body))
		c.Request.Header.Set("Content-Type", "application/json")
		c.Params = gin.Params{{Key: "request_id", Value: "task_v"}}
		return c, w
	}

	c, w := newContext(http.MethodPost, `{"model":"wan3.0-video","prompt":"waves","metadata":{"duration":30,"resolution":"4K"}}`)
	h.OpenAIVideoCreate(c)
	require.Equal(t, 200, w.Code, w.Body.String())
	require.Positive(t, owner)
	require.Len(t, bindings.pending, 1)
	slots.assertReleased(t)

	c, w = newContext(http.MethodGet, "")
	require.True(t, h.OwnsOpenAIVideo(c))
	h.OpenAIVideoStatus(c)
	require.Equal(t, 200, w.Code, w.Body.String())
	require.Contains(t, w.Body.String(), `"model":"wan3.0-video"`)
	slots.assertReleased(t)

	for _, other := range []string{"user", "key", "task", "grok"} {
		c, w = newContext(http.MethodGet, "")
		key, _ := middleware.GetAPIKeyFromContext(c)
		before := upstream.calls
		switch other {
		case "user":
			c.Set(string(middleware.ContextKeyUser), middleware.AuthSubject{UserID: 11, Concurrency: 5})
		case "key":
			key.ID = 21
		case "task":
			c.Params = gin.Params{{Key: "request_id", Value: "other"}}
		}
		if other == "grok" {
			h.GrokVideoStatus(c)
		} else {
			require.False(t, h.OwnsOpenAIVideo(c), other)
			h.OpenAIVideoContent(c)
		}
		require.Equal(t, 404, w.Code, other+": "+w.Body.String())
		require.Equal(t, before, upstream.calls)
		slots.assertReleased(t)
	}

	c, _ = newContext(http.MethodGet, "")
	key, _ := middleware.GetAPIKeyFromContext(c)
	subject, _ := middleware.GetAuthSubjectFromContext(c)
	taskID := service.OpenAIVideoTaskKey("task_v")
	account := &service.Account{Platform: service.PlatformOpenAI, Type: service.AccountTypeAPIKey}
	bill := func(result service.OpenAIForwardResult) *service.OpenAIForwardResult {
		result.ResponseID = taskID
		return prepareOpenAIVideoCompletionBilling(context.Background(), h, zap.NewNop(), account, key, subject, taskID, &result)
	}
	require.Nil(t, bill(service.OpenAIForwardResult{}), "unfinished tasks are free")
	billed := bill(service.OpenAIForwardResult{VideoCount: 1})
	require.NotNil(t, billed)
	require.Equal(t, "wan3.0-video", billed.BillingModel)
	require.Equal(t, 30, billed.VideoDurationSeconds, "falls back to the requested length, without the xAI cap")
	require.Equal(t, "4k", billed.VideoResolution)
	require.True(t, billed.VideoUnitsExact)
	require.Nil(t, bill(service.OpenAIForwardResult{VideoCount: 1}), "later polls must not charge again")

	clear(bindings.billed)
	billed = bill(service.OpenAIForwardResult{VideoCount: 1, Usage: service.OpenAIUsage{OutputTokens: 40594}})
	require.NotNil(t, billed)
	require.Zero(t, billed.VideoCount, "tasks that report tokens are charged by token")
	require.Equal(t, 40594, billed.Usage.OutputTokens)
}

func TestOpenAIVideoCreateRequiresJSON(t *testing.T) {
	h, _, _, upstream := newGrokMediaSlotHandler(t, false, false, service.PlatformOpenAI)
	c, w := grokMediaSlotContext(context.Background(), true)
	c.Request = httptest.NewRequest(http.MethodPost, "/v1/videos", strings.NewReader("--x"))
	c.Request.Header.Set("Content-Type", "multipart/form-data; boundary=x")
	h.OpenAIVideoCreate(c)
	require.Equal(t, http.StatusUnsupportedMediaType, w.Code)
	require.Zero(t, upstream.calls)
}
