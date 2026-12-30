//go:build embed

package web

import (
	"bytes"
	"context"
	"encoding/json"
	htmlpkg "html"
	"net/http"
	"net/url"
	"regexp"
	"strings"
)

// siteOriginPlaceholder 在缓存的 HTML 中占位，响应时换成当前请求的站点地址。
const siteOriginPlaceholder = "__SITE_ORIGIN__"

// frontendURLProvider 由设置服务实现，返回管理员配置的站点地址。
type frontendURLProvider interface {
	GetFrontendURL(ctx context.Context) string
}

// Host 来自请求头，只接受域名或 IP 加可选端口，其余一律不写入页面。
var safeHostPattern = regexp.MustCompile(`^(?:[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?|\[[0-9A-Fa-f:]+\])(?::[0-9]{1,5})?$`)

func configuredOrigin(ctx context.Context, settings PublicSettingsProvider) string {
	provider, ok := settings.(frontendURLProvider)
	if !ok {
		return ""
	}
	parsed, err := url.Parse(strings.TrimSpace(provider.GetFrontendURL(ctx)))
	if err != nil || (parsed.Scheme != "http" && parsed.Scheme != "https") || !safeHostPattern.MatchString(parsed.Host) {
		return ""
	}
	return parsed.Scheme + "://" + parsed.Host
}

func requestOrigin(r *http.Request) string {
	if !safeHostPattern.MatchString(r.Host) {
		return ""
	}
	scheme := "http"
	if r.TLS != nil {
		scheme = "https"
	}
	forwarded, _, _ := strings.Cut(r.Header.Get("X-Forwarded-Proto"), ",")
	if forwarded = strings.ToLower(strings.TrimSpace(forwarded)); forwarded == "http" || forwarded == "https" {
		scheme = forwarded
	}
	return scheme + "://" + r.Host
}

// injectShareMeta 让分享卡片使用完整网址和站点名称：抓取程序不执行脚本，也不认相对路径。
// origin 为空时写入占位符，由 replaceSiteOrigin 在响应时补全。
func injectShareMeta(html, settingsJSON []byte, origin string) []byte {
	if origin == "" {
		origin = siteOriginPlaceholder
	}
	for _, name := range []string{"og:image", "twitter:image", "og:url"} {
		if path, ok := metaContent(html, name); ok && strings.HasPrefix(path, "/") && !strings.HasPrefix(path, "//") {
			html = setMetaContent(html, name, origin+path)
		}
	}

	var cfg struct {
		SiteName string `json:"site_name"`
	}
	if err := json.Unmarshal(settingsJSON, &cfg); err != nil || strings.TrimSpace(cfg.SiteName) == "" {
		return html
	}
	siteName := strings.TrimSpace(cfg.SiteName)
	defaultName, ok := metaContent(html, "og:site_name")
	if !ok || defaultName == "" || defaultName == siteName {
		return html
	}
	for _, name := range []string{"og:site_name", "og:title", "twitter:title"} {
		if content, found := metaContent(html, name); found {
			html = setMetaContent(html, name, strings.ReplaceAll(content, defaultName, siteName))
		}
	}
	return html
}

func replaceSiteOrigin(html []byte, r *http.Request) []byte {
	return bytes.ReplaceAll(html, []byte(siteOriginPlaceholder), []byte(requestOrigin(r)))
}

// metaContentRange 返回指定 meta 标签 content 属性值的起止位置。
func metaContentRange(html []byte, name string) (start, end int, ok bool) {
	at := bytes.Index(html, []byte(`="`+name+`"`))
	if at == -1 {
		return 0, 0, false
	}
	tagEnd := bytes.IndexByte(html[at:], '>')
	if tagEnd == -1 {
		return 0, 0, false
	}
	const attr = `content="`
	offset := bytes.Index(html[at:at+tagEnd], []byte(attr))
	if offset == -1 {
		return 0, 0, false
	}
	start = at + offset + len(attr)
	length := bytes.IndexByte(html[start:], '"')
	if length == -1 {
		return 0, 0, false
	}
	return start, start + length, true
}

func metaContent(html []byte, name string) (string, bool) {
	start, end, ok := metaContentRange(html, name)
	if !ok {
		return "", false
	}
	return htmlpkg.UnescapeString(string(html[start:end])), true
}

func setMetaContent(html []byte, name, value string) []byte {
	start, end, ok := metaContentRange(html, name)
	if !ok {
		return html
	}
	return bytes.Join([][]byte{html[:start], []byte(htmlpkg.EscapeString(value)), html[end:]}, nil)
}
