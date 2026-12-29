package handler

import (
	"errors"
	"net/http"
	"strconv"
	"strings"

	pkghttputil "github.com/Shamnick/Xiaoxiao-AI-Arena/backend/internal/pkg/httputil"
	middleware2 "github.com/Shamnick/Xiaoxiao-AI-Arena/backend/internal/server/middleware"
	"github.com/Shamnick/Xiaoxiao-AI-Arena/backend/internal/service"
	"github.com/gin-gonic/gin"
	"go.uber.org/zap"
)

// OpenAIAudioSpeech 处理 POST /v1/audio/speech（文字转语音），兼容 OpenAI 格式。
func (h *OpenAIGatewayHandler) OpenAIAudioSpeech(c *gin.Context) {
	h.handleOpenAIAudio(c, service.OpenAIAudioEndpointSpeech)
}

// OpenAIAudioTranscriptions 处理 POST /v1/audio/transcriptions（音频转文字），multipart 上传。
func (h *OpenAIGatewayHandler) OpenAIAudioTranscriptions(c *gin.Context) {
	h.handleOpenAIAudio(c, service.OpenAIAudioEndpointTranscriptions)
}

// OpenAIMusic 处理 POST /v1/music（音乐生成）。
func (h *OpenAIGatewayHandler) OpenAIMusic(c *gin.Context) {
	h.handleOpenAIAudio(c, service.OpenAIAudioEndpointMusic)
}

func openAIAudioCapability(endpoint service.OpenAIAudioEndpoint) service.OpenAIEndpointCapability {
	switch endpoint {
	case service.OpenAIAudioEndpointSpeech:
		return service.OpenAIEndpointCapabilityAudioSpeech
	case service.OpenAIAudioEndpointTranscriptions:
		return service.OpenAIEndpointCapabilityAudioTranscription
	default:
		return service.OpenAIEndpointCapabilityMusic
	}
}

func openAIAudioAudioMode(endpoint service.OpenAIAudioEndpoint) string {
	switch endpoint {
	case service.OpenAIAudioEndpointSpeech:
		return "tts"
	case service.OpenAIAudioEndpointTranscriptions:
		return "stt"
	default:
		return "music"
	}
}

func (h *OpenAIGatewayHandler) handleOpenAIAudio(c *gin.Context, endpoint service.OpenAIAudioEndpoint) {
	apiKey, ok := middleware2.GetAPIKeyFromContext(c)
	if !ok {
		h.errorResponse(c, http.StatusUnauthorized, "authentication_error", "Invalid API key")
		return
	}
	if apiKey.Group == nil ||
		(apiKey.Group.Platform != service.PlatformOpenAI && apiKey.Group.Platform != service.PlatformComposite) {
		h.errorResponse(c, http.StatusNotFound, "not_found_error", "Audio API is not supported for this platform")
		return
	}
	if !h.ensureResponsesDependencies(c, nil) {
		return
	}
	subject, ok := middleware2.GetAuthSubjectFromContext(c)
	if !ok {
		h.errorResponse(c, http.StatusInternalServerError, "api_error", "User context not found")
		return
	}
	reqLog := requestLogger(c, "handler.openai_gateway.audio", zap.String("endpoint", string(endpoint)))

	contentType := c.GetHeader("Content-Type")
	body, err := pkghttputil.ReadRequestBodyWithPrealloc(c.Request)
	if err != nil {
		if handleRequestBodyReadError(c, reqLog, err) {
			return
		}
		status, message := requestBodyReadFailure(reqLog, c.Request, err)
		h.errorResponse(c, status, "invalid_request_error", message)
		return
	}
	if len(body) == 0 {
		h.errorResponse(c, http.StatusBadRequest, "invalid_request_error", "Request body is empty")
		return
	}
	info, err := service.ParseOpenAIAudioRequest(endpoint, contentType, body)
	if err != nil {
		h.errorResponse(c, http.StatusBadRequest, "invalid_request_error", err.Error())
		return
	}
	reqLog = reqLog.With(zap.String("model", info.Model))
	setOpsRequestContext(c, info.Model, false)
	setOpsEndpointContext(c, "", int16(service.RequestTypeSync))

	if moderationBody := info.ModerationBody(); len(moderationBody) > 0 {
		decision := h.checkSecurityAudit(c, reqLog, apiKey, subject, service.ContentModerationProtocolOpenAIChat, info.Model, moderationBody)
		if decision != nil && !decision.AllowNextStage {
			h.openAISecurityAuditError(c, decision)
			return
		}
	}

	subscription, _ := middleware2.GetSubscriptionFromContext(c)
	if err := h.billingCacheService.CheckBillingEligibility(c.Request.Context(), apiKey.User, apiKey, apiKey.Group, subscription, service.QuotaPlatform(c.Request.Context(), apiKey)); err != nil {
		status, code, message, retryAfter := billingErrorDetails(err)
		if retryAfter > 0 {
			c.Header("Retry-After", strconv.Itoa(retryAfter))
		}
		h.errorResponse(c, status, code, message)
		return
	}

	units := float64(info.Characters) / 1e6
	if endpoint == service.OpenAIAudioEndpointTranscriptions {
		seconds := info.AudioDurationSeconds
		if seconds <= 0 {
			seconds = float64(info.FileBytes) / 16000.0
		}
		units = seconds / 3600.0
	}
	if units <= 0 {
		units = 1.0 / 1e6
	}
	inflightDone, inflightErr := reserveInflightBalance(c, h.billingCacheService, h.gatewayService, apiKey, subscription, service.InflightEstimateRequest{
		Model: info.Model, Kind: service.InflightEstimateAudio, AudioMode: openAIAudioAudioMode(endpoint), AudioUnits: units,
	})
	if inflightErr != nil {
		status, code, message, retryAfter := billingErrorDetails(inflightErr)
		if retryAfter > 0 {
			c.Header("Retry-After", strconv.Itoa(retryAfter))
		}
		h.errorResponse(c, status, code, message)
		return
	}
	defer inflightDone()

	if strings.TrimSpace(contentType) == "" {
		contentType = "application/json"
	}

	requestCtx := service.WithOpenAIProfitControlSuppressed(c.Request.Context())
	if apiKey.Group.Platform == service.PlatformComposite {
		requestCtx = service.WithResolvedTargetPlatform(service.WithoutCompositeRouteContext(requestCtx), service.PlatformOpenAI)
	}
	requiredCapability := openAIAudioCapability(endpoint)
	failed := map[int64]struct{}{}
	var last *service.UpstreamFailoverError

	for attempts := 0; attempts < 4; attempts++ {
		selection, _, selectErr := h.gatewayService.SelectAccountWithSchedulerForCapability(
			requestCtx,
			apiKey.GroupID,
			"",
			"",
			info.Model,
			failed,
			service.OpenAIUpstreamTransportHTTPSSE,
			requiredCapability,
			false,
			false,
			false,
			service.PlatformOpenAI,
		)
		if selectErr != nil || selection == nil || selection.Account == nil {
			if last != nil {
				h.handleFailoverExhausted(c, last, false)
			} else {
				h.errorResponse(c, http.StatusServiceUnavailable, "api_error", "No available audio accounts for this model")
			}
			return
		}
		account := selection.Account
		if rejectSelectedAccountIfModerated(c, account.ID, selectionReleaseFunc(selection), h.openAISecurityAuditError) {
			return
		}
		var started bool
		release, status := h.acquireResponsesAccountSlot(c, apiKey.GroupID, "", selection, false, &started, reqLog)
		if status == openAISlotAcquireProfitVetoed {
			failed[account.ID] = struct{}{}
			continue
		}
		if status != openAISlotAcquireOK {
			if status == openAISlotAcquireFailed && len(failed) == 0 {
				return
			}
			failed[account.ID] = struct{}{}
			continue
		}
		result, forwardErr := func() (*service.OpenAIForwardResult, error) {
			defer release()
			return h.gatewayService.ForwardOpenAIAudio(requestCtx, c, account, endpoint, info, body, contentType)
		}()
		if forwardErr == nil {
			h.recordGrokVoiceUsage(c, apiKey, account, subscription, string(endpoint), body, result)
			return
		}
		var failoverErr *service.UpstreamFailoverError
		if errors.As(forwardErr, &failoverErr) && failoverErr.ShouldRetryNextAccount() {
			failed[account.ID] = struct{}{}
			last = failoverErr
			continue
		}
		// 非切换类错误：响应已由转发层写出
		return
	}
	if last != nil {
		h.handleFailoverExhausted(c, last, false)
	}
}
