package service

import (
	"bytes"
	"context"
	"encoding/binary"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/tidwall/gjson"
	"github.com/tidwall/sjson"
)

// OpenAI 风格的异步视频协议：POST /v1/videos 建任务，GET /v1/videos/{id} 查询，
// GET /v1/videos/{id}/content 下载。Kling、Wan、MiniMax、Seedance 等中转渠道都用它，
// 各家的生成参数放在请求体里原样转发。
const (
	OpenAIVideoEndpointCreate        GrokMediaEndpoint        = "openai_video_create"
	OpenAIVideoEndpointStatus        GrokMediaEndpoint        = "openai_video_status"
	OpenAIVideoEndpointContent       GrokMediaEndpoint        = "openai_video_content"
	OpenAIEndpointCapabilityVideo    OpenAIEndpointCapability = "openai_video"
	openAIVideoTaskPrefix                                     = "openai-video:"
	openAIVideoDurationProbeBytes                             = 512 << 10
	openAIVideoProbeMaxBytes                                  = 256 << 20
	openAIVideoLegacyStatusPath                               = "/v1/video/generations/"
	openAIVideoStatusQueued                                   = "queued"
	openAIVideoStatusInProgress                               = "in_progress"
	openAIVideoStatusCompleted                                = "completed"
	openAIVideoStatusFailed                                   = "failed"
	openAIVideoErrorNotReady                                  = "video_not_ready"
	openAIVideoGenericUpstreamDetail                          = "Upstream video request failed"
)

func (e GrokMediaEndpoint) IsOpenAIVideo() bool {
	return e == OpenAIVideoEndpointCreate || e == OpenAIVideoEndpointStatus || e == OpenAIVideoEndpointContent
}

// OpenAIVideoTaskKey 与其他视频协议的任务编号隔离，避免归属和计费键冲突。
func OpenAIVideoTaskKey(id string) string { return openAIVideoTaskPrefix + strings.TrimSpace(id) }

// IsDeferredTokenVideoTask 识别按上游实际 token 结算的视频任务。
func IsDeferredTokenVideoTask(responseID string) bool {
	return strings.HasPrefix(responseID, "seedance:") || strings.HasPrefix(responseID, openAIVideoTaskPrefix)
}

var (
	openAIVideoDurationPaths = []string{
		"duration", "seconds", "metadata.duration", "metadata.seconds",
		"metadata.output_config.duration", "metadata.output_config.Duration",
	}
	openAIVideoResolutionPaths = []string{
		"resolution", "size", "metadata.resolution", "metadata.size",
		"metadata.output_config.resolution", "metadata.output_config.Resolution",
	}
	openAIVideoResolutionOrder = []string{"480p", "720p", "768p", "1080p", "2k", "4k"}
)

// NormalizeOpenAIVideoResolution 归一化计费档位；无法识别时返回空，由默认单价兜底。
func NormalizeOpenAIVideoResolution(raw string) string {
	value := strings.ToLower(strings.TrimSpace(raw))
	switch value {
	case "":
		return ""
	case "768", "768p":
		return "768p"
	case "2k", "1440p", "1440":
		return "2k"
	case "4k", "2160p", "2160", "uhd":
		return "4k"
	}
	if tier, ok := LookupVideoBillingResolution(value); ok {
		return tier
	}
	width, height, ok := strings.Cut(value, "x")
	if !ok {
		return ""
	}
	w, errW := strconv.Atoi(width)
	h, errH := strconv.Atoi(height)
	if errW != nil || errH != nil || w <= 0 || h <= 0 {
		return ""
	}
	switch short := min(w, h); {
	case short <= 480:
		return "480p"
	case short <= 720:
		return "720p"
	case short <= 768:
		return "768p"
	case short <= 1080:
		return "1080p"
	case short <= 1440:
		return "2k"
	default:
		return "4k"
	}
}

func openAIVideoResolutionRank(tier string) int {
	for i, item := range openAIVideoResolutionOrder {
		if item == tier {
			return i + 1
		}
	}
	return 0
}

// ParseOpenAIVideoRequest 读取路由、审核和计费需要的字段。时长与清晰度可能写在几个位置，
// 取其中最大的一个，避免用冲突的字段压低计费。
func ParseOpenAIVideoRequest(body []byte) (GrokMediaRequestInfo, error) {
	var info GrokMediaRequestInfo
	root := gjson.ParseBytes(body)
	if !gjson.ValidBytes(body) || !root.IsObject() {
		return info, fmt.Errorf("request body must be a JSON object")
	}
	model := root.Get("model")
	if model.Type != gjson.String || strings.TrimSpace(model.String()) == "" {
		return info, fmt.Errorf("model is required")
	}
	info.Model = strings.TrimSpace(model.String())

	texts := []string{root.Get("prompt").String()}
	for _, path := range openAIVideoDurationPaths {
		if value := root.Get(path); value.Exists() {
			info.DurationSeconds = max(info.DurationSeconds, int(math.Ceil(value.Float())))
		}
	}
	for _, path := range openAIVideoResolutionPaths {
		tier := NormalizeOpenAIVideoResolution(root.Get(path).String())
		if openAIVideoResolutionRank(tier) > openAIVideoResolutionRank(info.Resolution) {
			info.Resolution = tier
		}
	}

	addImage := func(value gjson.Result) {
		if raw := extractGrokMediaImageURL(value); raw != "" {
			info.InputImageURLs = append(info.InputImageURLs, raw)
		}
	}
	for _, path := range []string{"image", "images", "last_frame", "reference_images", "input_reference"} {
		value := root.Get(path)
		if value.IsArray() {
			for _, item := range value.Array() {
				addImage(item)
			}
		} else if value.Exists() {
			addImage(value)
		}
	}
	for _, path := range []string{"content", "metadata.content"} {
		for _, item := range root.Get(path).Array() {
			switch item.Get("type").String() {
			case "text":
				texts = append(texts, item.Get("text").String())
			case "image_url":
				addImage(item.Get("image_url"))
			}
		}
	}
	for _, item := range root.Get("metadata.media").Array() {
		if kind := item.Get("type").String(); strings.Contains(kind, "frame") || strings.Contains(kind, "image") {
			addImage(item.Get("url"))
		}
	}
	for _, item := range root.Get("metadata.file_infos").Array() {
		if strings.EqualFold(item.Get("Category").String(), "Image") {
			addImage(item.Get("Url"))
		}
	}
	info.Prompt = strings.TrimSpace(strings.Join(texts, "\n"))
	return info, nil
}

func buildOpenAIVideoURL(base, suffix string) string {
	return buildOpenAIEndpointURL(base, "/v1/videos") + suffix
}

func (s *OpenAIGatewayService) doOpenAIVideoRequest(ctx context.Context, account *Account, method, target string, body []byte, byteRange string) (*http.Response, error) {
	token := strings.TrimSpace(account.GetCredential("api_key"))
	if token == "" {
		return nil, fmt.Errorf("video account missing api_key")
	}
	req, err := http.NewRequestWithContext(ctx, method, target, bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Bearer "+token)
	if method == http.MethodPost {
		req.Header.Set("Content-Type", "application/json")
	}
	req.Header.Set("Accept", "*/*")
	if byteRange != "" {
		req.Header.Set("Range", byteRange)
	}
	account.ApplyHeaderOverrides(req.Context(), req.Header)
	proxy := ""
	if account.ProxyID != nil && account.Proxy != nil {
		proxy = account.Proxy.URL()
	}
	return s.httpUpstream.Do(req, proxy, account.ID, account.Concurrency)
}

func (s *OpenAIGatewayService) openAIVideoBaseURL(account *Account) (string, error) {
	if !account.SupportsOpenAIEndpointCapability(OpenAIEndpointCapabilityVideo) {
		return "", fmt.Errorf("video tasks require an OpenAI API key account with the openai_video capability")
	}
	return s.validateUpstreamBaseURL(account.GetCredential("base_url"))
}

// openAIVideoTask 是各家返回结构归一后的任务信息。
type openAIVideoTask struct {
	status       string
	progress     int
	createdAt    int64
	completedAt  int64
	seconds      float64
	size         string
	errorMessage string
	errorCode    string
	outputTokens int
	metadata     map[string]any
}

func normalizeOpenAIVideoStatus(raw string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "completed", "succeeded", "success", "done", "finished":
		return openAIVideoStatusCompleted
	case "failed", "failure", "error", "cancelled", "canceled", "expired":
		return openAIVideoStatusFailed
	case "in_progress", "processing", "running":
		return openAIVideoStatusInProgress
	default:
		return openAIVideoStatusQueued
	}
}

func parseOpenAIVideoTask(body []byte) openAIVideoTask {
	root := gjson.ParseBytes(body)
	// 部分渠道把任务包在 data 里，原始结果再放一层 data。
	if inner := root.Get("data"); inner.IsObject() && !root.Get("status").Exists() {
		root = inner
	}
	first := func(paths ...string) gjson.Result {
		for _, path := range paths {
			if value := root.Get(path); value.Exists() && value.Type != gjson.Null && value.String() != "" {
				return value
			}
		}
		return gjson.Result{}
	}
	task := openAIVideoTask{
		status:       normalizeOpenAIVideoStatus(root.Get("status").String()),
		createdAt:    first("created_at", "submit_time").Int(),
		completedAt:  first("completed_at", "finish_time").Int(),
		seconds:      first("metadata.usage.total_seconds", "seconds", "metadata.duration", "duration", "data.duration").Float(),
		size:         first("size", "resolution", "data.resolution").String(),
		outputTokens: max(0, int(first("usage.completion_tokens", "metadata.usage.completion_tokens", "data.usage.completion_tokens").Int())),
		metadata:     map[string]any{},
	}
	progress := strings.TrimSuffix(strings.TrimSpace(root.Get("progress").String()), "%")
	if value, err := strconv.ParseFloat(progress, 64); err == nil {
		task.progress = max(0, min(100, int(value)))
	}
	if task.status == openAIVideoStatusCompleted {
		task.progress = 100
	} else {
		// 有的渠道在处理中也会填写完成时间
		task.completedAt = 0
	}
	if task.status == openAIVideoStatusFailed {
		task.completedAt = first("completed_at", "finish_time").Int()
		task.errorMessage = first("error.message", "fail_reason", "message", "data.error.message").String()
		if task.errorMessage == "" && root.Get("error").Type == gjson.String {
			task.errorMessage = root.Get("error").String()
		}
		task.errorCode = first("error.code", "data.error.code").String()
	}
	for _, field := range []string{"usage", "ratio"} {
		if value := first("metadata."+field, "data."+field); value.Exists() {
			task.metadata[field] = value.Value()
		}
	}
	if value := first("metadata.last_frame_url", "data.content.last_frame_url"); value.Exists() {
		task.metadata["last_frame_url"] = value.String()
	}
	return task
}

func (t openAIVideoTask) response(id, model, contentURL string) []byte {
	out := map[string]any{
		"id": id, "task_id": id, "object": "video", "model": model,
		"status": t.status, "progress": t.progress, "created_at": t.createdAt,
	}
	if t.completedAt > 0 {
		out["completed_at"] = t.completedAt
	}
	if t.seconds > 0 {
		out["seconds"] = strconv.FormatFloat(t.seconds, 'f', -1, 64)
	}
	if t.size != "" {
		out["size"] = t.size
	}
	if t.status == openAIVideoStatusCompleted {
		out["video_url"] = contentURL
	}
	if t.status == openAIVideoStatusFailed {
		message := t.errorMessage
		if message == "" {
			message = "Video generation failed"
		}
		out["error"] = map[string]any{"message": message, "code": t.errorCode}
	}
	if len(t.metadata) > 0 {
		out["metadata"] = t.metadata
	}
	body, _ := json.Marshal(out)
	return body
}

// writeOpenAIVideoError 统一各渠道的错误结构；上游凭据和余额问题不透露给客户端。
func writeOpenAIVideoError(c *gin.Context, status int, body []byte) {
	message := firstNonEmpty(
		strings.TrimSpace(gjson.GetBytes(body, "error.message").String()),
		strings.TrimSpace(gjson.GetBytes(body, "message").String()),
	)
	code := firstNonEmpty(gjson.GetBytes(body, "error.code").String(), gjson.GetBytes(body, "code").String())
	switch status {
	case http.StatusUnauthorized, http.StatusPaymentRequired, http.StatusForbidden:
		status, message, code = http.StatusBadGateway, openAIVideoGenericUpstreamDetail, "upstream_error"
	}
	if message == "" {
		message = openAIVideoGenericUpstreamDetail
	}
	errType := "upstream_error"
	if status >= 400 && status < 500 {
		errType = "invalid_request_error"
	}
	c.JSON(status, gin.H{"error": gin.H{"type": errType, "message": message, "code": code}})
}

// fetchOpenAIVideoTask 查询任务；个别模型只在旧路径上开放查询，标准路径返回 501。
func (s *OpenAIGatewayService) fetchOpenAIVideoTask(ctx context.Context, c *gin.Context, account *Account, base, taskID string) (int, []byte, error) {
	get := func(target string) (int, []byte, error) {
		resp, err := s.doOpenAIVideoRequest(ctx, account, http.MethodGet, target, nil, "")
		if err != nil {
			return 0, nil, err
		}
		defer func() { _ = resp.Body.Close() }()
		body, err := ReadUpstreamResponseBody(resp.Body, s.cfg, c, openAITooLargeError)
		return resp.StatusCode, body, err
	}
	id := url.PathEscape(taskID)
	status, body, err := get(buildOpenAIVideoURL(base, "/"+id))
	if err == nil && status == http.StatusNotImplemented {
		return get(buildOpenAIEndpointURL(base, openAIVideoLegacyStatusPath+id))
	}
	return status, body, err
}

// ForwardOpenAIVideo 转发建任务、查询和下载。pending 是建任务时的快照，查询时用来补全模型名。
func (s *OpenAIGatewayService) ForwardOpenAIVideo(
	ctx context.Context, c *gin.Context, account *Account, endpoint GrokMediaEndpoint,
	taskKey string, body []byte, pending *GrokVideoPendingBilling,
) (*OpenAIForwardResult, error) {
	base, err := s.openAIVideoBaseURL(account)
	if err != nil {
		return nil, err
	}
	started := time.Now()
	defer func() { SetOpsLatencyMs(c, OpsUpstreamLatencyMsKey, time.Since(started).Milliseconds()) }()

	if endpoint == OpenAIVideoEndpointCreate {
		return s.createOpenAIVideo(ctx, c, account, base, body, started)
	}

	taskID := strings.TrimPrefix(taskKey, openAIVideoTaskPrefix)
	if err := validateUpstreamPathSegment("video task ID", taskID); err != nil {
		return nil, err
	}
	status, responseBody, err := s.fetchOpenAIVideoTask(ctx, c, account, base, taskID)
	if err != nil {
		return nil, err
	}
	if status >= 300 {
		writeOpenAIVideoError(c, status, responseBody)
		return nil, fmt.Errorf("video upstream status %d", status)
	}
	task := parseOpenAIVideoTask(responseBody)
	model := ""
	result := &OpenAIForwardResult{ResponseID: taskKey, Duration: time.Since(started)}
	if pending != nil {
		model = firstNonEmpty(pending.OriginalModel, pending.Model)
		result.UpstreamModel = pending.UpstreamModel
	}
	if task.status == openAIVideoStatusCompleted {
		result.VideoCount = 1
		result.VideoDurationSeconds = int(math.Ceil(task.seconds))
		result.Usage.OutputTokens = task.outputTokens
	}

	if endpoint == OpenAIVideoEndpointStatus {
		c.Data(http.StatusOK, "application/json", task.response(taskID, model, grokMediaContentProxyURL(c, taskID)))
		return result, nil
	}

	if task.status != openAIVideoStatusCompleted {
		c.JSON(http.StatusConflict, gin.H{"error": gin.H{"type": "invalid_request_error", "code": openAIVideoErrorNotReady, "message": "Video is not ready, current status: " + task.status}})
		return result, nil
	}
	resp, err := s.doOpenAIVideoRequest(ctx, account, http.MethodGet, buildOpenAIVideoURL(base, "/"+url.PathEscape(taskID)+"/content"), nil, c.GetHeader("Range"))
	if err != nil {
		return nil, err
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode >= 300 && resp.StatusCode != http.StatusRequestedRangeNotSatisfiable {
		responseBody, _ = ReadUpstreamResponseBody(resp.Body, s.cfg, c, openAITooLargeError)
		writeOpenAIVideoError(c, resp.StatusCode, responseBody)
		return nil, fmt.Errorf("video content upstream status %d", resp.StatusCode)
	}
	if err := writeGrokMediaContentResponse(c, resp); err != nil {
		return nil, err
	}
	return result, nil
}

func (s *OpenAIGatewayService) createOpenAIVideo(ctx context.Context, c *gin.Context, account *Account, base string, body []byte, started time.Time) (*OpenAIForwardResult, error) {
	info, err := ParseOpenAIVideoRequest(body)
	if err != nil {
		return nil, err
	}
	upstreamModel := account.GetMappedModel(info.Model)
	if body, err = sjson.SetBytes(body, "model", upstreamModel); err != nil {
		return nil, err
	}
	// 上游可能已经接单并计费，建任务失败时不换账号重试。
	resp, err := s.doOpenAIVideoRequest(ctx, account, http.MethodPost, buildOpenAIVideoURL(base, ""), body, "")
	if err != nil {
		return nil, err
	}
	defer func() { _ = resp.Body.Close() }()
	responseBody, err := ReadUpstreamResponseBody(resp.Body, s.cfg, c, openAITooLargeError)
	if err != nil {
		return nil, err
	}
	if resp.StatusCode >= 300 {
		writeOpenAIVideoError(c, resp.StatusCode, responseBody)
		return nil, fmt.Errorf("video upstream status %d", resp.StatusCode)
	}
	id := ""
	for _, path := range []string{"id", "task_id", "data.task_id", "data.id"} {
		if id = strings.TrimSpace(gjson.GetBytes(responseBody, path).String()); id != "" {
			break
		}
	}
	if id == "" {
		return nil, fmt.Errorf("video create response missing task ID")
	}
	task := parseOpenAIVideoTask(responseBody)
	if task.createdAt == 0 {
		task.createdAt = time.Now().Unix()
	}
	c.Data(http.StatusOK, "application/json", task.response(id, info.Model, grokMediaContentProxyURL(c, id)))
	return &OpenAIForwardResult{
		ResponseID: OpenAIVideoTaskKey(id), Model: info.Model, BillingModel: info.Model, UpstreamModel: upstreamModel,
		VideoResolution: info.Resolution, VideoDurationSeconds: info.DurationSeconds,
		Duration: time.Since(started), ResponseHeaders: resp.Header.Clone(),
	}, nil
}

// OwnsOpenAIVideoTask 判断任务是否由本协议创建。组合分组的查询请求不带模型名，靠归属记录区分。
func (s *OpenAIGatewayService) OwnsOpenAIVideoTask(ctx context.Context, groupID *int64, taskID string, userID, apiKeyID int64) bool {
	accountID, err := s.ResolveGrokMediaVideoRequestAccount(ctx, groupID, OpenAIVideoTaskKey(taskID), userID, apiKeyID)
	return err == nil && accountID > 0
}

// OpenAIVideoFile 是从成片 MP4 头里读到的信息，读不到的字段为 0。
type OpenAIVideoFile struct {
	Seconds       float64
	Width, Height int
	Frames        int
}

// BillableSeconds 编码会多出几帧，不足 0.2 秒的尾巴不进位。
func (f OpenAIVideoFile) BillableSeconds() int {
	if f.Seconds <= 0 {
		return 0
	}
	return max(1, int(math.Ceil(f.Seconds-0.2)))
}

const openAIVideoTokenFPS = 24

// 读不到成片尺寸时按档位的标准像素数估算
var openAIVideoTierPixels = map[string]int{
	"480p": 864 * 496, "720p": 1280 * 720, "768p": 1366 * 768, "1080p": 1920 * 1080, "2k": 2560 * 1440, "4k": 3840 * 2160,
}

// EstimateTokens 按视频厂商公开的公式（宽 × 高 × 帧数 ÷ 1024）计算 token，
// 用于定价按 token、上游却没有返回用量的任务。
func (f OpenAIVideoFile) EstimateTokens(resolution string, seconds int) int {
	pixels, frames := f.Width*f.Height, f.Frames
	if pixels <= 0 {
		if pixels = openAIVideoTierPixels[resolution]; pixels == 0 {
			pixels = openAIVideoTierPixels["1080p"]
		}
	}
	if frames <= 0 {
		if frames = int(math.Round(f.Seconds * openAIVideoTokenFPS)); frames <= 0 {
			frames = seconds * openAIVideoTokenFPS
		}
	}
	return pixels * frames / 1024
}

// OpenAIVideoPricedByToken 判断模型是否按 token 定价。
func (s *OpenAIGatewayService) OpenAIVideoPricedByToken(ctx context.Context, apiKey *APIKey, model string) bool {
	if apiKeyHasConfiguredVideoPrice(apiKey, model, "") {
		return false
	}
	resolved := s.resolveOpenAIChannelPricing(ctx, model, apiKey)
	return resolved != nil && resolved.Mode == BillingModeToken
}

// ProbeOpenAIVideoFile 从成片的 MP4 头里读取真实规格，用于上游状态没有给出时长或用量的情况：
// 请求里的时长可能是“由模型决定”，也可能没有被上游采用。
func (s *OpenAIGatewayService) ProbeOpenAIVideoFile(ctx context.Context, account *Account, taskKey string) OpenAIVideoFile {
	base, err := s.openAIVideoBaseURL(account)
	if err != nil {
		return OpenAIVideoFile{}
	}
	target := buildOpenAIVideoURL(base, "/"+url.PathEscape(strings.TrimPrefix(taskKey, openAIVideoTaskPrefix))+"/content")
	for _, byteRange := range []string{
		fmt.Sprintf("bytes=0-%d", openAIVideoDurationProbeBytes-1),
		fmt.Sprintf("bytes=-%d", openAIVideoDurationProbeBytes),
	} {
		resp, err := s.doOpenAIVideoRequest(ctx, account, http.MethodGet, target, nil, byteRange)
		if err != nil {
			continue
		}
		var file OpenAIVideoFile
		if resp.StatusCode < 300 {
			head, _ := io.ReadAll(io.LimitReader(resp.Body, openAIVideoDurationProbeBytes))
			if file = parseMP4Header(head); file.Seconds <= 0 && resp.StatusCode != http.StatusPartialContent {
				// 有的渠道忽略 Range，直接返回整个文件：接着读到结尾，只留最后一段
				file = parseMP4Header(readTail(io.LimitReader(resp.Body, openAIVideoProbeMaxBytes), openAIVideoDurationProbeBytes))
			}
		}
		_ = resp.Body.Close()
		if file.Seconds > 0 || resp.StatusCode == http.StatusOK {
			return file
		}
	}
	return OpenAIVideoFile{}
}

// readTail 读完整个流，返回最后 size 字节，内存占用不随文件增大。
func readTail(r io.Reader, size int) []byte {
	buffer := make([]byte, 0, 2*size)
	for {
		if len(buffer) == cap(buffer) {
			buffer = buffer[:copy(buffer, buffer[len(buffer)-size:])]
		}
		n, err := r.Read(buffer[len(buffer):cap(buffer)])
		buffer = buffer[:len(buffer)+n]
		if err != nil {
			return buffer[max(0, len(buffer)-size):]
		}
	}
}

// parseMP4Header 读取 mvhd 里的时长，以及画面轨道的宽高（tkhd）和帧数（stsz）。
func parseMP4Header(data []byte) OpenAIVideoFile {
	var file OpenAIVideoFile
	boxAfter := func(data []byte, kind string, size int) []byte {
		index := bytes.Index(data, []byte(kind))
		if index < 0 || len(data) < index+4+size {
			return nil
		}
		return data[index+4:]
	}
	box := boxAfter(data, "mvhd", 32)
	if box == nil {
		return file
	}
	scale, duration := uint64(binary.BigEndian.Uint32(box[12:])), uint64(binary.BigEndian.Uint32(box[16:]))
	if box[0] == 1 {
		scale, duration = uint64(binary.BigEndian.Uint32(box[20:])), binary.BigEndian.Uint64(box[24:])
	}
	if scale == 0 {
		return file
	}
	if seconds := float64(duration) / float64(scale); seconds <= 600 {
		file.Seconds = seconds
	}
	for _, track := range bytes.Split(box, []byte("trak"))[1:] {
		header := boxAfter(track, "tkhd", 96)
		if header == nil {
			continue
		}
		offset := 76
		if header[0] == 1 {
			offset = 88
		}
		// 宽高是 16.16 定点数，声音轨道为 0
		width, height := int(binary.BigEndian.Uint16(header[offset:])), int(binary.BigEndian.Uint16(header[offset+4:]))
		if width == 0 || height == 0 {
			continue
		}
		file.Width, file.Height = width, height
		if samples := boxAfter(track, "stsz", 12); samples != nil {
			// 帧率超过 120 说明读错了，改用时长推算
			if frames := float64(binary.BigEndian.Uint32(samples[8:])); frames <= file.Seconds*120 {
				file.Frames = int(frames)
			}
		}
		break
	}
	return file
}
