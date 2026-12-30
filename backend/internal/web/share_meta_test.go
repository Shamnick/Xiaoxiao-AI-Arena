//go:build embed

package web

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

const shareMetaHTML = `<html><head>` +
	`<meta property="og:site_name" content="小小科技" />` +
	`<meta property="og:title" content="小小科技 · AI 网关" />` +
	`<meta property="og:url" content="/" />` +
	`<meta property="og:image" content="/og-cover.png" />` +
	`<meta name="twitter:title" content="小小科技 · AI 网关" />` +
	`<meta name="twitter:image" content="/og-cover.png" />` +
	`</head></html>`

type originSettingsProvider struct {
	mockSettingsProvider
	frontendURL string
}

func (p *originSettingsProvider) GetFrontendURL(context.Context) string { return p.frontendURL }

func TestInjectShareMeta(t *testing.T) {
	t.Run("uses_configured_origin", func(t *testing.T) {
		result := string(injectShareMeta([]byte(shareMetaHTML), []byte(`{}`), "https://example.com"))
		assert.Contains(t, result, `property="og:image" content="https://example.com/og-cover.png"`)
		assert.Contains(t, result, `name="twitter:image" content="https://example.com/og-cover.png"`)
		assert.Contains(t, result, `property="og:url" content="https://example.com/"`)
	})

	t.Run("replaces_and_escapes_site_name", func(t *testing.T) {
		result := string(injectShareMeta([]byte(shareMetaHTML), []byte(`{"site_name":"A\"><script>"}`), "https://example.com"))
		assert.Contains(t, result, `property="og:site_name" content="A&#34;&gt;&lt;script&gt;"`)
		assert.Contains(t, result, `property="og:title" content="A&#34;&gt;&lt;script&gt; · AI 网关"`)
		assert.NotContains(t, result, "<script>")
	})

	t.Run("keeps_html_without_share_tags", func(t *testing.T) {
		html := `<html><head><title>x</title></head></html>`
		assert.Equal(t, html, string(injectShareMeta([]byte(html), []byte(`{"site_name":"A"}`), "https://example.com")))
	})
}

func TestConfiguredOrigin(t *testing.T) {
	for input, want := range map[string]string{
		"https://example.com/app/": "https://example.com",
		"http://localhost:8080":    "http://localhost:8080",
		"":                         "",
		"javascript:alert(1)":      "",
	} {
		assert.Equal(t, want, configuredOrigin(context.Background(), &originSettingsProvider{frontendURL: input}), input)
	}
	assert.Empty(t, configuredOrigin(context.Background(), &mockSettingsProvider{}))
}

func TestRequestOrigin(t *testing.T) {
	request := func(host, proto string) *http.Request {
		r := httptest.NewRequest(http.MethodGet, "/", nil)
		r.Host = host
		r.Header.Set("X-Forwarded-Proto", proto)
		return r
	}
	assert.Equal(t, "https://example.com", requestOrigin(request("example.com", "https, http")))
	assert.Equal(t, "http://127.0.0.1:8080", requestOrigin(request("127.0.0.1:8080", "")))
	assert.Equal(t, "http://[::1]:8080", requestOrigin(request("[::1]:8080", "ftp")))
	assert.Empty(t, requestOrigin(request(`evil.com"><script>`, "https")))
	assert.Empty(t, requestOrigin(request("evil.com/path", "https")))
}

func TestServeIndexHTMLShareOrigin(t *testing.T) {
	serve := func(t *testing.T, provider PublicSettingsProvider, hosts ...string) []string {
		server, err := NewFrontendServer(provider)
		require.NoError(t, err)
		server.baseHTML = []byte(shareMetaHTML)
		router := gin.New()
		router.Use(server.Middleware())
		bodies := make([]string, 0, len(hosts))
		for _, host := range hosts {
			r := httptest.NewRequest(http.MethodGet, "/", nil)
			r.Host = host
			w := httptest.NewRecorder()
			router.ServeHTTP(w, r)
			require.Equal(t, http.StatusOK, w.Code)
			bodies = append(bodies, w.Body.String())
		}
		return bodies
	}

	t.Run("cached_page_follows_each_request_host", func(t *testing.T) {
		bodies := serve(t, &mockSettingsProvider{settings: map[string]string{}}, "a.example", "b.example")
		assert.Contains(t, bodies[0], `content="http://a.example/og-cover.png"`)
		assert.Contains(t, bodies[1], `content="http://b.example/og-cover.png"`)
	})

	t.Run("configured_url_wins_over_host", func(t *testing.T) {
		provider := &originSettingsProvider{
			mockSettingsProvider: mockSettingsProvider{settings: map[string]string{}},
			frontendURL:          "https://real.example",
		}
		for _, body := range serve(t, provider, "a.example", "b.example") {
			assert.Contains(t, body, `content="https://real.example/og-cover.png"`)
			assert.NotContains(t, body, siteOriginPlaceholder)
		}
	})

	t.Run("fallback_page_has_no_placeholder", func(t *testing.T) {
		provider := &mockSettingsProvider{err: context.DeadlineExceeded}
		assert.NotContains(t, serve(t, provider, "a.example")[0], siteOriginPlaceholder)
	})
}
