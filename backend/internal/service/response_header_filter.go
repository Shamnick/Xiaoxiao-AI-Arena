package service

import (
	"github.com/Shamnick/Xiaoxiao-AI-Arena/backend/internal/config"
	"github.com/Shamnick/Xiaoxiao-AI-Arena/backend/internal/util/responseheaders"
)

func compileResponseHeaderFilter(cfg *config.Config) *responseheaders.CompiledHeaderFilter {
	if cfg == nil {
		return nil
	}
	return responseheaders.CompileHeaderFilter(cfg.Security.ResponseHeaders)
}
