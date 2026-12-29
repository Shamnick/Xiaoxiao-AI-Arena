package handler

import (
	"context"
	"mime"
	"net/http"
	"time"

	middleware "github.com/Shamnick/Xiaoxiao-AI-Arena/backend/internal/server/middleware"
	"github.com/Shamnick/Xiaoxiao-AI-Arena/backend/internal/service"
	"github.com/gin-gonic/gin"
	"go.uber.org/zap"
)

// 所有来源都拿不到时长时按这个秒数计费
const openAIVideoFallbackSeconds = 15

// OpenAIVideoCreate 接收 OpenAI 风格的建任务请求，转给具备 openai_video 能力的账号。
func (h *OpenAIGatewayHandler) OpenAIVideoCreate(c *gin.Context) {
	mediaType, _, err := mime.ParseMediaType(c.GetHeader("Content-Type"))
	if err != nil || mediaType != "application/json" {
		h.errorResponse(c, http.StatusUnsupportedMediaType, "invalid_request_error", "Videos API requires application/json; pass files as URLs or data URLs")
		return
	}
	setActualUpstreamEndpoint(c, EndpointVideos)
	h.handleGrokMedia(c, service.OpenAIVideoEndpointCreate, "")
}

func (h *OpenAIGatewayHandler) OpenAIVideoStatus(c *gin.Context) {
	setActualUpstreamEndpoint(c, EndpointVideos)
	h.handleGrokMedia(c, service.OpenAIVideoEndpointStatus, service.OpenAIVideoTaskKey(c.Param("request_id")))
}

func (h *OpenAIGatewayHandler) OpenAIVideoContent(c *gin.Context) {
	setActualUpstreamEndpoint(c, EndpointVideos)
	h.handleGrokMedia(c, service.OpenAIVideoEndpointContent, service.OpenAIVideoTaskKey(c.Param("request_id")))
}

// OwnsOpenAIVideo 供组合分组的查询路由判断任务属于哪种视频协议。
func (h *OpenAIGatewayHandler) OwnsOpenAIVideo(c *gin.Context) bool {
	key, ok := middleware.GetAPIKeyFromContext(c)
	if !ok || h.gatewayService == nil {
		return false
	}
	subject, ok := middleware.GetAuthSubjectFromContext(c)
	return ok && h.gatewayService.OwnsOpenAIVideoTask(c.Request.Context(), key.GroupID, c.Param("request_id"), subject.UserID, key.ID)
}

// prepareOpenAIVideoCompletionBilling 在首次看到成片时结算一次：上游给出 token 用量的按 token，
// 其余按秒；定价按 token 而上游没有给出用量时，用成片规格推算。
// 时长依次取上游状态、成片文件和建任务参数。
func prepareOpenAIVideoCompletionBilling(
	ctx context.Context, h *OpenAIGatewayHandler, reqLog *zap.Logger, account *service.Account,
	key *service.APIKey, subject middleware.AuthSubject, taskID string, result *service.OpenAIForwardResult,
) *service.OpenAIForwardResult {
	if result == nil || result.VideoCount <= 0 {
		return nil
	}
	if result.Usage.OutputTokens > 0 {
		merged := *result
		merged.VideoCount = 0
		return prepareSeedanceCompletionBilling(ctx, h, key, subject, taskID, &merged)
	}
	pending, err := h.gatewayService.LoadGrokVideoPendingBilling(ctx, taskID, subject.UserID, key.ID)
	if err != nil || pending == nil {
		reqLog.Error("openai_video.billing_skipped_missing_pending", zap.String("request_id", taskID), zap.Error(err))
		return nil
	}
	claimed, err := h.gatewayService.ClaimGrokVideoBilling(ctx, taskID, subject.UserID, key.ID)
	if err != nil || !claimed {
		return nil
	}
	merged := *result
	merged.Model = pending.Model
	merged.BillingModel = firstNonEmptyString(pending.BillingModel, pending.Model)
	merged.UpstreamModel = pending.UpstreamModel
	merged.RequestID = service.StableGrokVideoBillingRequestID(taskID)
	merged.ResponseID = taskID
	merged.VideoResolution = pending.VideoResolution
	merged.VideoUnitsExact = true
	byToken := h.gatewayService.OpenAIVideoPricedByToken(ctx, key, merged.BillingModel)
	var file service.OpenAIVideoFile
	if byToken || merged.VideoDurationSeconds <= 0 {
		file = h.gatewayService.ProbeOpenAIVideoFile(ctx, account, taskID)
	}
	for _, seconds := range []int{file.BillableSeconds(), pending.VideoDurationSeconds, openAIVideoFallbackSeconds} {
		if merged.VideoDurationSeconds > 0 {
			break
		}
		merged.VideoDurationSeconds = seconds
	}
	if byToken {
		merged.Usage.OutputTokens = file.EstimateTokens(merged.VideoResolution, merged.VideoDurationSeconds)
		merged.VideoCount = 0
	}
	merged.Duration = service.GrokVideoE2EDuration(pending.CreatedAt, time.Now())
	return &merged
}
