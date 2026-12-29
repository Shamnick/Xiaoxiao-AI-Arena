package service

import (
	"bytes"
	"context"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"mime"
	"mime/multipart"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
	"github.com/tidwall/gjson"
	"github.com/tidwall/sjson"
)

// OpenAI 兼容的语音接口：/v1/audio/speech（文字转语音）、/v1/audio/transcriptions
// （音频转文字），以及中转渠道提供的 /v1/music（音乐生成）。上游返回音频字节或 JSON，
// 这里只负责调度账号、映射模型、透传响应并算出计费单位。
const (
	OpenAIEndpointCapabilityAudioSpeech        OpenAIEndpointCapability = "audio_speech"
	OpenAIEndpointCapabilityAudioTranscription OpenAIEndpointCapability = "audio_transcription"
	OpenAIEndpointCapabilityMusic              OpenAIEndpointCapability = "music"
)

type OpenAIAudioEndpoint string

const (
	OpenAIAudioEndpointSpeech         OpenAIAudioEndpoint = "speech"
	OpenAIAudioEndpointTranscriptions OpenAIAudioEndpoint = "transcriptions"
	OpenAIAudioEndpointMusic          OpenAIAudioEndpoint = "music"
)

// OpenAIAudioRequestInfo 是解析后的语音请求摘要，用于路由、审核和计费。
type OpenAIAudioRequestInfo struct {
	Model    string
	Endpoint OpenAIAudioEndpoint
	// Input 是朗读的文字（speech）或音乐描述（music）。
	Input string
	Voice string
	// Characters 是朗读文字的字符数。
	Characters int
	// AudioDurationSeconds 是待转写音频的时长，拿不到时为 0。
	AudioDurationSeconds float64
	FileBytes            int
}

// ModerationBody 生成给内容审核用的对话体，只包含用户写下的文字。
func (r OpenAIAudioRequestInfo) ModerationBody() []byte {
	text := strings.TrimSpace(r.Input)
	if text == "" {
		return nil
	}
	payload, err := json.Marshal(map[string]any{
		"messages": []map[string]any{{"role": "user", "content": text}},
	})
	if err != nil {
		return nil
	}
	return payload
}

// ParseOpenAIAudioRequest 解析三种语音接口的请求体。multipart 只用于转写。
func ParseOpenAIAudioRequest(endpoint OpenAIAudioEndpoint, contentType string, body []byte) (OpenAIAudioRequestInfo, error) {
	info := OpenAIAudioRequestInfo{Endpoint: endpoint}
	switch endpoint {
	case OpenAIAudioEndpointSpeech, OpenAIAudioEndpointMusic:
		if !gjson.ValidBytes(body) || !gjson.GetBytes(body, "@this").IsObject() {
			return info, fmt.Errorf("request body must be a JSON object")
		}
		root := gjson.ParseBytes(body)
		info.Model = strings.TrimSpace(root.Get("model").String())
		if info.Model == "" {
			return info, fmt.Errorf("model is required")
		}
		if endpoint == OpenAIAudioEndpointSpeech {
			info.Input = root.Get("input").String()
			info.Voice = strings.TrimSpace(root.Get("voice").String())
			if strings.TrimSpace(info.Input) == "" {
				return info, fmt.Errorf("input is required")
			}
			if info.Voice == "" {
				return info, fmt.Errorf("voice is required")
			}
			info.Characters = utf8.RuneCountInString(info.Input)
			return info, nil
		}
		info.Input = strings.TrimSpace(root.Get("prompt").String())
		if info.Input == "" {
			info.Input = strings.TrimSpace(root.Get("composition_plan").String())
		}
		if info.Input == "" {
			return info, fmt.Errorf("prompt is required")
		}
		return info, nil
	case OpenAIAudioEndpointTranscriptions:
		mediaType, params, err := mime.ParseMediaType(strings.TrimSpace(contentType))
		if err != nil || !strings.EqualFold(mediaType, "multipart/form-data") {
			return info, fmt.Errorf("transcriptions require multipart/form-data with a file field")
		}
		boundary := strings.TrimSpace(params["boundary"])
		if boundary == "" {
			return info, fmt.Errorf("multipart boundary is missing")
		}
		reader := multipart.NewReader(bytes.NewReader(body), boundary)
		hasFile := false
		for {
			part, partErr := reader.NextPart()
			if errors.Is(partErr, io.EOF) {
				break
			}
			if partErr != nil {
				return info, fmt.Errorf("invalid multipart body")
			}
			name := strings.TrimSpace(part.FormName())
			fileName := strings.TrimSpace(part.FileName())
			data, readErr := io.ReadAll(part)
			_ = part.Close()
			if readErr != nil {
				return info, fmt.Errorf("invalid multipart body")
			}
			if fileName != "" || name == "file" {
				hasFile = true
				info.FileBytes = len(data)
				if seconds := probeAudioDurationSeconds(data, part.Header.Get("Content-Type")); seconds > 0 {
					info.AudioDurationSeconds = seconds
				}
				continue
			}
			if name == "model" {
				info.Model = strings.TrimSpace(string(data))
			}
		}
		if info.Model == "" {
			return info, fmt.Errorf("model is required")
		}
		if !hasFile || info.FileBytes == 0 {
			return info, fmt.Errorf("file is required")
		}
		return info, nil
	default:
		return info, fmt.Errorf("unsupported audio endpoint")
	}
}

// probeAudioDurationSeconds 粗略读取音频时长：WAV 读文件头，其余按常见码率估算。
func probeAudioDurationSeconds(data []byte, contentType string) float64 {
	if len(data) >= 44 && string(data[0:4]) == "RIFF" && string(data[8:12]) == "WAVE" {
		var byteRate uint32
		for offset := 12; offset+8 <= len(data); {
			id := string(data[offset : offset+4])
			size := int(binary.LittleEndian.Uint32(data[offset+4 : offset+8]))
			bodyStart := offset + 8
			if id == "fmt " && size >= 16 && bodyStart+16 <= len(data) {
				byteRate = binary.LittleEndian.Uint32(data[bodyStart+8 : bodyStart+12])
			}
			if id == "data" {
				if byteRate > 0 {
					available := len(data) - bodyStart
					if size > 0 && size < available {
						available = size
					}
					return float64(available) / float64(byteRate)
				}
				break
			}
			if size < 0 || bodyStart+size > len(data) {
				break
			}
			offset = bodyStart + size + size%2
		}
	}
	mediaType, _, _ := mime.ParseMediaType(contentType)
	switch {
	case strings.Contains(mediaType, "mpeg"), strings.Contains(mediaType, "mp3"):
		return float64(len(data)) / 16000.0 // 128 kbps
	case strings.Contains(mediaType, "ogg"), strings.Contains(mediaType, "opus"):
		return float64(len(data)) / 6000.0
	case strings.Contains(mediaType, "wav"):
		return float64(len(data)) / 32000.0
	}
	return 0
}

// estimateTranscriptionSeconds 优先用上游返回的音频时长，其次用请求文件估算。
func estimateTranscriptionSeconds(info OpenAIAudioRequestInfo, respBody []byte) float64 {
	for _, path := range []string{"audio_duration_secs", "duration", "audio_duration", "usage.seconds", "data.audio_duration_secs"} {
		if value := gjson.GetBytes(respBody, path); value.Exists() && value.Float() > 0 {
			return value.Float()
		}
	}
	if info.AudioDurationSeconds > 0 {
		return info.AudioDurationSeconds
	}
	if info.FileBytes > 0 {
		return float64(info.FileBytes) / 16000.0
	}
	return 0
}

// audioUsageFor 生成计费单位：TTS 按百万字符，STT 按小时，音乐按首。
func audioUsageFor(endpoint OpenAIAudioEndpoint, info OpenAIAudioRequestInfo, respBody []byte) *AudioUsage {
	switch endpoint {
	case OpenAIAudioEndpointSpeech:
		units := float64(info.Characters) / 1_000_000.0
		if units <= 0 {
			units = 1.0 / 1_000_000.0
		}
		return &AudioUsage{Mode: "tts", DurationOrUnits: units}
	case OpenAIAudioEndpointTranscriptions:
		seconds := estimateTranscriptionSeconds(info, respBody)
		if seconds <= 0 {
			seconds = 1
		}
		return &AudioUsage{Mode: "stt", DurationOrUnits: seconds / 3600.0}
	case OpenAIAudioEndpointMusic:
		return &AudioUsage{Mode: "music", DurationOrUnits: 1}
	}
	return nil
}

func openAIAudioEndpointPath(endpoint OpenAIAudioEndpoint) (string, error) {
	switch endpoint {
	case OpenAIAudioEndpointSpeech:
		return "/v1/audio/speech", nil
	case OpenAIAudioEndpointTranscriptions:
		return "/v1/audio/transcriptions", nil
	case OpenAIAudioEndpointMusic:
		return "/v1/music", nil
	}
	return "", fmt.Errorf("unsupported audio endpoint: %s", endpoint)
}

// ForwardOpenAIAudio 把语音请求转发给 OpenAI 兼容账号的上游，并把响应原样写回客户端。
func (s *OpenAIGatewayService) ForwardOpenAIAudio(
	ctx context.Context, c *gin.Context, account *Account, endpoint OpenAIAudioEndpoint,
	info OpenAIAudioRequestInfo, body []byte, contentType string,
) (*OpenAIForwardResult, error) {
	if s == nil || account == nil {
		return nil, fmt.Errorf("audio gateway service/account is required")
	}
	path, err := openAIAudioEndpointPath(endpoint)
	if err != nil {
		return nil, err
	}
	base, err := s.validateUpstreamBaseURL(account.GetCredential("base_url"))
	if err != nil {
		return nil, err
	}
	token := strings.TrimSpace(account.GetCredential("api_key"))
	if token == "" {
		return nil, fmt.Errorf("audio account missing api_key")
	}
	target := buildOpenAIEndpointURL(base, path)
	upstreamModel := strings.TrimSpace(account.GetMappedModel(info.Model))
	if upstreamModel == "" {
		upstreamModel = info.Model
	}
	forwardBody := body
	if endpoint != OpenAIAudioEndpointTranscriptions && upstreamModel != info.Model {
		if updated, setErr := sjson.SetBytes(body, "model", upstreamModel); setErr == nil {
			forwardBody = updated
		}
	}
	started := time.Now()
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, target, bytes.NewReader(forwardBody))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Accept", "*/*")
	if strings.TrimSpace(contentType) == "" {
		contentType = "application/json"
	}
	req.Header.Set("Content-Type", contentType)
	account.ApplyHeaderOverrides(req.Context(), req.Header)
	proxy := ""
	if account.ProxyID != nil && account.Proxy != nil {
		proxy = account.Proxy.URL()
	}
	resp, err := s.httpUpstream.Do(req, proxy, account.ID, account.Concurrency)
	if err != nil {
		return nil, s.handleOpenAIUpstreamTransportError(ctx, c, account, err, false)
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode >= 400 {
		return s.handleGrokMediaErrorResponse(ctx, resp, c, account, resp.Header.Get("x-request-id"), info.Model)
	}
	data, err := ReadUpstreamResponseBody(resp.Body, s.cfg, c, openAITooLargeError)
	if err != nil {
		return nil, err
	}
	writeGrokMediaResponse(c, resp, data, s.responseHeaderFilter)
	upstreamID := firstNonEmpty(resp.Header.Get("x-request-id"), resp.Header.Get("request-id"))
	return &OpenAIForwardResult{
		RequestID:       StableGrokAudioBillingRequestID(upstreamID),
		ResponseID:      upstreamID,
		UpstreamHeaders: resp.Header.Clone(),
		ResponseHeaders: resp.Header.Clone(),
		Model:           info.Model,
		BillingModel:    info.Model,
		UpstreamModel:   upstreamModel,
		Duration:        time.Since(started),
		AudioUsage:      audioUsageFor(endpoint, info, data),
	}, nil
}
