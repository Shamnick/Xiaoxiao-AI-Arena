//go:build unit

package service

import (
	"context"
	"encoding/binary"
	"io"
	"net/http"
	"strings"
	"testing"

	"github.com/stretchr/testify/require"
	"github.com/tidwall/gjson"
)

func openAIVideoTestAccount() *Account {
	return &Account{ID: 9, Platform: PlatformOpenAI, Type: AccountTypeAPIKey, Credentials: map[string]any{
		"api_key": "relay-secret", "base_url": "https://relay.example",
		"openai_capabilities": []string{"openai_video"},
		"model_mapping":       map[string]any{"video": "wan3.0-video"},
	}}
}

func openAIVideoResponse(status int, body string) *http.Response {
	resp := grokMediaContentStatusResponse(body)
	resp.StatusCode = status
	return resp
}

func TestOpenAIVideoCapabilityIsOptIn(t *testing.T) {
	account := openAIVideoTestAccount()
	require.True(t, account.SupportsOpenAIEndpointCapability(OpenAIEndpointCapabilityVideo))
	require.False(t, account.SupportsOpenAIEndpointCapability(OpenAIEndpointCapabilitySeedance))
	account.Type = AccountTypeOAuth
	require.False(t, account.SupportsOpenAIEndpointCapability(OpenAIEndpointCapabilityVideo))
	account.Type = AccountTypeAPIKey
	delete(account.Credentials, "openai_capabilities")
	require.False(t, account.SupportsOpenAIEndpointCapability(OpenAIEndpointCapabilityVideo))
}

func TestParseOpenAIVideoRequest(t *testing.T) {
	for _, body := range []string{`{`, `[]`, `{}`, `{"model":1}`, `{"model":" "}`} {
		_, err := ParseOpenAIVideoRequest([]byte(body))
		require.Error(t, err, body)
	}
	for name, tc := range map[string]struct {
		body       string
		seconds    int
		resolution string
		images     []string
		prompt     string
	}{
		"wan media": {
			body:    `{"model":"m","prompt":"p","metadata":{"resolution":"480P","duration":3,"media":[{"type":"first_frame","url":"https://x/a.png"},{"type":"reference_video","url":"https://x/v.mp4"}]}}`,
			seconds: 3, resolution: "480p", images: []string{"https://x/a.png"}, prompt: "p",
		},
		"minimax images": {
			body:    `{"model":"m","prompt":"p","duration":4,"size":"768P","images":["https://x/a.png","https://x/b.png"]}`,
			seconds: 4, resolution: "768p", images: []string{"https://x/a.png", "https://x/b.png"}, prompt: "p",
		},
		"kling file_infos": {
			body:    `{"model":"m","prompt":"p","metadata":{"output_config":{"duration":5,"resolution":"1080P"},"file_infos":[{"Category":"Image","Url":"https://x/a.png"}]}}`,
			seconds: 5, resolution: "1080p", images: []string{"https://x/a.png"}, prompt: "p",
		},
		"seedance content": {
			body:    `{"model":"m","content":[{"type":"text","text":"p"},{"type":"image_url","image_url":{"url":"https://x/a.png"}}],"metadata":{"duration":4,"resolution":"720p"}}`,
			seconds: 4, resolution: "720p", images: []string{"https://x/a.png"}, prompt: "p",
		},
		"conflicting fields use the larger unit": {
			body:    `{"model":"m","prompt":"p","seconds":"3","resolution":"480p","metadata":{"duration":15,"resolution":"4K"}}`,
			seconds: 15, resolution: "4k", prompt: "p",
		},
		"model decides the duration": {
			body: `{"model":"m","prompt":"p","metadata":{"duration":-1}}`, prompt: "p",
		},
	} {
		t.Run(name, func(t *testing.T) {
			info, err := ParseOpenAIVideoRequest([]byte(tc.body))
			require.NoError(t, err)
			require.Equal(t, tc.seconds, info.DurationSeconds)
			require.Equal(t, tc.resolution, info.Resolution)
			require.Equal(t, tc.images, info.InputImageURLs)
			require.Equal(t, tc.prompt, info.Prompt)
		})
	}
	for raw, want := range map[string]string{"1280x720": "720p", "720x1280": "720p", "2560x1440": "2k", "2160p": "4k", "768": "768p", "auto": "", "0x0": ""} {
		require.Equal(t, want, NormalizeOpenAIVideoResolution(raw), raw)
	}
}

func TestOpenAIVideoCreateForwardsProviderFields(t *testing.T) {
	body := []byte(`{"model":"video","prompt":"p","metadata":{"resolution":"480P","duration":3,"future":{"keep":true}}}`)
	upstream := &grokMediaContentUpstreamStub{response: grokMediaContentStatusResponse(`{"task_id":"task_1"}`)}
	svc := &OpenAIGatewayService{httpUpstream: upstream}
	c, w := grokMediaContentTestContext(http.MethodPost, "/v1/videos", nil)
	result, err := svc.ForwardOpenAIVideo(context.Background(), c, openAIVideoTestAccount(), OpenAIVideoEndpointCreate, "", body, nil)
	require.NoError(t, err)
	require.Equal(t, "https://relay.example/v1/videos", upstream.request.URL.String())
	require.Equal(t, "Bearer relay-secret", upstream.request.Header.Get("Authorization"))
	forwarded, err := io.ReadAll(upstream.request.Body)
	require.NoError(t, err)
	require.Equal(t, "wan3.0-video", gjson.GetBytes(forwarded, "model").String())
	require.Equal(t, gjson.GetBytes(body, "metadata").Raw, gjson.GetBytes(forwarded, "metadata").Raw)

	response := gjson.ParseBytes(w.Body.Bytes())
	require.Equal(t, "task_1", response.Get("id").String())
	require.Equal(t, "queued", response.Get("status").String())
	require.Equal(t, "video", response.Get("model").String(), "the upstream model name stays private")
	require.Equal(t, "openai-video:task_1", result.ResponseID)
	require.Equal(t, 3, result.VideoDurationSeconds)
	require.Equal(t, "480p", result.VideoResolution)
	require.Zero(t, result.VideoCount, "billing waits for the finished video")
}

func TestOpenAIVideoStatusNormalizesProviders(t *testing.T) {
	pending := &GrokVideoPendingBilling{Model: "video", OriginalModel: "video"}
	poll := func(t *testing.T, responses ...*http.Response) (gjson.Result, *OpenAIForwardResult, *grokMediaContentUpstreamStub) {
		upstream := &grokMediaContentUpstreamStub{responses: responses}
		svc := &OpenAIGatewayService{httpUpstream: upstream}
		c, w := grokMediaContentTestContext(http.MethodGet, "/v1/videos/task_1", nil)
		result, err := svc.ForwardOpenAIVideo(context.Background(), c, openAIVideoTestAccount(), OpenAIVideoEndpointStatus, "openai-video:task_1", nil, pending)
		require.NoError(t, err)
		return gjson.ParseBytes(w.Body.Bytes()), result, upstream
	}

	t.Run("running", func(t *testing.T) {
		response, result, _ := poll(t, openAIVideoResponse(200, `{"id":"task_1","status":"in_progress","progress":30,"completed_at":1700000000}`))
		require.Equal(t, "in_progress", response.Get("status").String())
		require.EqualValues(t, 30, response.Get("progress").Int())
		require.False(t, response.Get("completed_at").Exists())
		require.False(t, response.Get("video_url").Exists())
		require.Zero(t, result.VideoCount)
	})
	t.Run("completed hides the upstream address", func(t *testing.T) {
		response, result, _ := poll(t, openAIVideoResponse(200, `{"id":"task_1","status":"completed","seconds":"4.2","metadata":{"url":"https://cdn.example/secret.mp4"}}`))
		require.Contains(t, response.Get("video_url").String(), "/v1/videos/task_1/content")
		require.NotContains(t, response.Raw, "cdn.example")
		require.EqualValues(t, 100, response.Get("progress").Int())
		require.Equal(t, 1, result.VideoCount)
		require.Equal(t, 5, result.VideoDurationSeconds)
	})
	t.Run("legacy query path reports tokens", func(t *testing.T) {
		response, result, upstream := poll(t,
			openAIVideoResponse(http.StatusNotImplemented, `{"error":{"message":"not implemented"}}`),
			openAIVideoResponse(200, `{"code":"success","data":{"task_id":"task_1","status":"SUCCESS","progress":"100%","data":{"usage":{"completion_tokens":40594},"content":{"video_url":"https://cdn.example/x.mp4"}}}}`))
		require.Equal(t, "/v1/video/generations/task_1", upstream.request.URL.Path)
		require.Equal(t, "completed", response.Get("status").String())
		require.Equal(t, 40594, result.Usage.OutputTokens)
	})
	t.Run("failed", func(t *testing.T) {
		response, result, _ := poll(t, openAIVideoResponse(200, `{"status":"failed","error":{"code":"moderation","message":"blocked"}}`))
		require.Equal(t, "blocked", response.Get("error.message").String())
		require.Zero(t, result.VideoCount)
	})
}

func TestOpenAIVideoContentAndErrors(t *testing.T) {
	run := func(endpoint GrokMediaEndpoint, key string, responses ...*http.Response) (*grokMediaContentUpstreamStub, int, string, error) {
		upstream := &grokMediaContentUpstreamStub{responses: responses}
		svc := &OpenAIGatewayService{httpUpstream: upstream}
		c, w := grokMediaContentTestContext(http.MethodGet, "/v1/videos/task_1/content", map[string]string{"Range": "bytes=0-9"})
		_, err := svc.ForwardOpenAIVideo(context.Background(), c, openAIVideoTestAccount(), endpoint, key, []byte(`{"model":"video"}`), nil)
		return upstream, w.Code, w.Body.String(), err
	}
	video := openAIVideoResponse(http.StatusPartialContent, "0123456789")
	video.Header.Set("Content-Type", "video/mp4")
	upstream, code, body, err := run(OpenAIVideoEndpointContent, "openai-video:task_1", openAIVideoResponse(200, `{"status":"completed"}`), video)
	require.NoError(t, err)
	require.Equal(t, http.StatusPartialContent, code)
	require.Equal(t, "0123456789", body)
	require.Equal(t, "bytes=0-9", upstream.request.Header.Get("Range"))

	_, code, body, err = run(OpenAIVideoEndpointContent, "openai-video:task_1", openAIVideoResponse(200, `{"status":"queued"}`))
	require.NoError(t, err)
	require.Equal(t, http.StatusConflict, code)
	require.Contains(t, body, "video_not_ready")

	// 参数错误告诉用户原因，上游凭据和余额问题不透露
	upstream, code, body, err = run(OpenAIVideoEndpointCreate, "", openAIVideoResponse(400, `{"code":"bad","message":"resolution must be 720p"}`))
	require.Error(t, err)
	require.Equal(t, 400, code)
	require.Contains(t, body, "resolution must be 720p")
	require.Len(t, upstream.requests, 1, "an accepted task may already be billed, so never retry")
	_, code, body, err = run(OpenAIVideoEndpointCreate, "", openAIVideoResponse(403, `{"message":"insufficient balance of relay owner"}`))
	require.Error(t, err)
	require.Equal(t, http.StatusBadGateway, code)
	require.NotContains(t, body, "balance")

	for _, id := range []string{"..", "a/b", "a?b", "%2e%2e"} {
		upstream, _, _, err = run(OpenAIVideoEndpointStatus, OpenAIVideoTaskKey(id))
		require.Error(t, err, id)
		require.Empty(t, upstream.requests, id)
	}
}

func openAIVideoTestMP4(version byte, scale uint32, duration uint64, tracks ...[3]int) []byte {
	box := []byte{version, 0, 0, 0}
	if version == 1 {
		box = append(box, make([]byte, 16)...)
		box = binary.BigEndian.AppendUint32(box, scale)
		box = binary.BigEndian.AppendUint64(box, duration)
	} else {
		box = append(box, make([]byte, 8)...)
		box = binary.BigEndian.AppendUint32(box, scale)
		box = binary.BigEndian.AppendUint32(box, uint32(duration))
	}
	out := append(append([]byte("....ftyp....moov....mvhd"), box...), make([]byte, 80)...)
	for _, track := range tracks {
		header := make([]byte, 100)
		offset := 76
		if version == 1 {
			header[0], offset = 1, 88
		}
		binary.BigEndian.PutUint16(header[offset:], uint16(track[0]))
		binary.BigEndian.PutUint16(header[offset+4:], uint16(track[1]))
		out = append(append(append(out, "....trak....tkhd"...), header...), "....stsz\x00\x00\x00\x00\x00\x00\x00\x00"...)
		out = binary.BigEndian.AppendUint32(out, uint32(track[2]))
	}
	return out
}

func TestProbeOpenAIVideoFile(t *testing.T) {
	require.InDelta(t, 5.04, parseMP4Header(openAIVideoTestMP4(0, 1000, 5040)).Seconds, 0.001)
	require.InDelta(t, 30, parseMP4Header(openAIVideoTestMP4(1, 600, 18000)).Seconds, 0.001)
	require.Zero(t, parseMP4Header([]byte("....mvhd")))
	require.Zero(t, parseMP4Header(openAIVideoTestMP4(0, 0, 10)))

	probe := func(responses ...*http.Response) (OpenAIVideoFile, int) {
		upstream := &grokMediaContentUpstreamStub{responses: responses}
		file := (&OpenAIGatewayService{httpUpstream: upstream}).ProbeOpenAIVideoFile(context.Background(), openAIVideoTestAccount(), "openai-video:task_1")
		return file, len(upstream.requests)
	}
	file, calls := probe(openAIVideoResponse(206, string(openAIVideoTestMP4(0, 1000, 5040))))
	require.Equal(t, 5, file.BillableSeconds())
	require.Equal(t, 1, calls)
	// 信息写在文件末尾时再读一次
	file, calls = probe(openAIVideoResponse(206, "ftyp mdat"), openAIVideoResponse(206, string(openAIVideoTestMP4(0, 1000, 4460))))
	require.Equal(t, 5, file.BillableSeconds())
	require.Equal(t, 2, calls)
	// 渠道忽略 Range 时会返回整个文件，信息在末尾也要读到
	padding := strings.Repeat("x", 3*openAIVideoDurationProbeBytes+123)
	file, calls = probe(openAIVideoResponse(200, padding+string(openAIVideoTestMP4(0, 1000, 4042, [3]int{1280, 720, 97}))))
	require.Equal(t, 87300, file.EstimateTokens("", 0))
	require.Equal(t, 1, calls)
	file, _ = probe(openAIVideoResponse(404, ""), openAIVideoResponse(404, ""))
	require.Zero(t, file.BillableSeconds())
}

// 前三个数值来自真实任务里上游返回的用量
func TestOpenAIVideoFileEstimatesTokens(t *testing.T) {
	for _, version := range []byte{0, 1} {
		file := parseMP4Header(openAIVideoTestMP4(version, 1000, 4042, [3]int{0, 0, 190}, [3]int{864, 496, 97}))
		require.Equal(t, OpenAIVideoFile{Seconds: 4.042, Width: 864, Height: 496, Frames: 97}, file)
		require.Equal(t, 40594, file.EstimateTokens("720p", 10))
	}
	require.Equal(t, 38830, OpenAIVideoFile{Width: 854, Height: 480, Frames: 97}.EstimateTokens("", 4))
	require.Equal(t, 87300, OpenAIVideoFile{Seconds: 4.042, Width: 1280, Height: 720}.EstimateTokens("", 4))
	require.Equal(t, 86400, OpenAIVideoFile{}.EstimateTokens("720p", 4), "falls back to the requested tier and length")
	require.Equal(t, 194400, OpenAIVideoFile{}.EstimateTokens("", 4))
	require.Zero(t, parseMP4Header(openAIVideoTestMP4(0, 1000, 1000, [3]int{864, 496, 99999})).Frames)
}

func TestOpenAIVideoExactUnitsAreBilled(t *testing.T) {
	groupID := int64(100)
	perSecond := func(tier string, price float64) PricingInterval {
		return PricingInterval{TierLabel: tier, PerRequestPrice: &price}
	}
	fallback := 0.05
	perToken := 1e-5
	billing, resolver := newTokenCostTestEnv(t, PlatformOpenAI, []ChannelModelPricing{{
		Platform: PlatformOpenAI, Models: []string{"wan3.0-video"}, BillingMode: BillingModeVideo, PerRequestPrice: &fallback,
		Intervals: []PricingInterval{perSecond("480p", 0.05), perSecond("4k", 0.5)},
	}, {Platform: PlatformOpenAI, Models: []string{"seedance-pro"}, BillingMode: BillingModeToken, OutputPrice: &perToken}}, nil)
	svc := &OpenAIGatewayService{billingService: billing, resolver: resolver}
	key := &APIKey{ID: 1, GroupID: &groupID, Group: &Group{ID: groupID, Platform: PlatformOpenAI}}
	cost := func(result *OpenAIForwardResult) float64 {
		result.VideoCount = 1
		return svc.calculateOpenAIVideoCost(context.Background(), "wan3.0-video", key, result, 1).TotalCost
	}
	// 30 秒、4K 都超出 xAI 的上限，必须按实际用量计费
	require.InDelta(t, 15, cost(&OpenAIForwardResult{VideoDurationSeconds: 30, VideoResolution: "4k", VideoUnitsExact: true}), 1e-9)
	require.InDelta(t, 0.2, cost(&OpenAIForwardResult{VideoDurationSeconds: 4, VideoResolution: "480p", VideoUnitsExact: true}), 1e-9)
	require.InDelta(t, 0.2, cost(&OpenAIForwardResult{VideoDurationSeconds: 4, VideoUnitsExact: true}), 1e-9, "unknown tiers use the default price")
	require.True(t, svc.OpenAIVideoPricedByToken(context.Background(), key, "seedance-pro"))
	require.False(t, svc.OpenAIVideoPricedByToken(context.Background(), key, "wan3.0-video"))
	require.False(t, svc.OpenAIVideoPricedByToken(context.Background(), key, "unpriced-video"))
}

func TestThirdPartyImageModelsUseAPIKeyAccounts(t *testing.T) {
	for _, model := range []string{"doubao-seedream-5-5-261028", "qwen-image-3.0-pro", "gemini-nano-banana-3", "gemini-3-pro-image"} {
		require.NoError(t, validateCompatibleImagesModel(model), model)
		require.Equal(t, OpenAIImagesCapabilityAPIKey, classifyOpenAIImagesCapability(&OpenAIImagesRequest{Model: model}), model)
	}
	require.Error(t, validateCompatibleImagesModel("gpt-5.4"))
	require.Error(t, validateCompatibleImagesModel("qwen3.8-max"))
}

func TestBulkCapabilitiesAcceptVideo(t *testing.T) {
	for _, tc := range []struct{ in, want []string }{
		{[]string{"chat_completions", "embeddings"}, nil},
		{[]string{"openai_video", "chat_completions"}, []string{"chat_completions", "openai_video"}},
		{[]string{"seedance"}, []string{"seedance"}},
		{[]string{"openai_video", "seedance", "embeddings", "chat_completions"}, []string{"chat_completions", "embeddings", "seedance", "openai_video"}},
	} {
		got, _, err := normalizeBulkOpenAIEndpointCapabilities(tc.in)
		require.NoError(t, err)
		if tc.want == nil {
			require.Nil(t, got)
		} else {
			require.Equal(t, tc.want, got)
		}
	}
}
