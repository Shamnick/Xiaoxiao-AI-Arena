package service

import (
	"net/http"
	"strings"

	"github.com/Shamnick/Xiaoxiao-AI-Arena/backend/internal/pkg/xai"
	"github.com/tidwall/gjson"
)

// 按 OpenAI 图像格式转发 Grok 的第三方渠道只认这些尺寸
var grokRelayImageSizes = map[string]string{
	"1:1": "1024x1024", "3:2": "1536x1024", "2:3": "1024x1536",
	"16:9": "1280x720", "9:16": "720x1280", "4:3": "1152x864", "3:4": "864x1152",
}

// grokRelayImageBody 在第三方渠道不认官方图像参数时，换成 OpenAI 图像格式重写请求。
// 改图也走 images/generations，参考图放在 image 字段。不适用时返回 nil。
func grokRelayImageBody(account *Account, endpoint GrokMediaEndpoint, status int, respBody, body []byte) []byte {
	if endpoint != GrokMediaEndpointImagesGenerations && endpoint != GrokMediaEndpointImagesEdits {
		return nil
	}
	if status != http.StatusBadRequest || !gjson.ValidBytes(body) || xai.IsOfficialBaseURL(account.GetGrokMediaBaseURL()) {
		return nil
	}
	message := strings.ToLower(extractUpstreamErrorMessage(respBody))
	info := ParseGrokMediaRequest("application/json", body)
	unsupported := strings.Contains(message, "unsupported") &&
		(strings.Contains(message, "aspect_ratio") || strings.Contains(message, "resolution"))
	missingImage := len(info.InputImageURLs) > 0 && strings.Contains(message, "image is required")
	// 渠道没有对应的蒙版写法，不能丢掉蒙版改成整图重画
	if (!unsupported && !missingImage) || info.MaskImageURL != "" {
		return nil
	}

	payload := map[string]any{"model": info.Model, "prompt": info.Prompt, "size": "auto"}
	if size := grokRelayImageSizes[info.AspectRatio]; size != "" {
		payload["size"] = size
	} else if len(info.InputImageURLs) > 0 {
		payload["size"] = "1024x1024"
	}
	if info.N > 1 {
		payload["n"] = info.N
	}
	if format := gjson.GetBytes(body, "response_format").String(); format != "" {
		payload["response_format"] = format
	}
	// image 和 images 可能带着同一张图
	images := make([]string, 0, len(info.InputImageURLs))
	seen := make(map[string]struct{}, len(info.InputImageURLs))
	for _, imageURL := range info.InputImageURLs {
		if _, ok := seen[imageURL]; !ok {
			seen[imageURL] = struct{}{}
			images = append(images, imageURL)
		}
	}
	switch len(images) {
	case 0:
	case 1:
		payload["image"] = images[0]
	default:
		payload["image"] = images
	}
	out, err := marshalOpenAIUpstreamJSON(payload)
	if err != nil {
		return nil
	}
	return out
}
