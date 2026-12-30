package handler

import (
	"math"
	"sort"
	"strings"
	"time"

	"github.com/Shamnick/Xiaoxiao-AI-Arena/backend/internal/pkg/response"
	"github.com/Shamnick/Xiaoxiao-AI-Arena/backend/internal/pkg/timezone"
	"github.com/Shamnick/Xiaoxiao-AI-Arena/backend/internal/pkg/usagestats"
	middleware2 "github.com/Shamnick/Xiaoxiao-AI-Arena/backend/internal/server/middleware"
	"github.com/Shamnick/Xiaoxiao-AI-Arena/backend/internal/service"

	"github.com/gin-gonic/gin"
)

// 站点脉搏：头部轻量速览所需的今日实时指标。
type usagePulse struct {
	TodayActualCost   float64 `json:"today_actual_cost"`
	TodayCost         float64 `json:"today_cost"`
	TodayRequests     int64   `json:"today_requests"`
	TodayTokens       int64   `json:"today_tokens"`
	RPM               int64   `json:"rpm"`
	TPM               int64   `json:"tpm"`
	ActiveAPIKeys     int64   `json:"active_api_keys"`
	TotalAPIKeys      int64   `json:"total_api_keys"`
	AverageDurationMs float64 `json:"average_duration_ms"`
	GeneratedAt       string  `json:"generated_at"`
}

type usageInsightModel struct {
	Model       string  `json:"model"`
	Requests    int64   `json:"requests"`
	TotalTokens int64   `json:"total_tokens"`
	Cost        float64 `json:"cost"`
	ActualCost  float64 `json:"actual_cost"`
	Share       float64 `json:"share"`
}

type usageInsightBudget struct {
	Limit            float64 `json:"limit"`
	Spent            float64 `json:"spent"`
	Projected        float64 `json:"projected"`
	UsagePercent     float64 `json:"usage_percent"`
	ProjectedPercent float64 `json:"projected_percent"`
	Exceeded         bool    `json:"exceeded"`
	ProjectedExceed  bool    `json:"projected_exceed"`
	Level            string  `json:"level"`
	Remaining        float64 `json:"remaining"`
}

type usageInsights struct {
	Month                 string              `json:"month"`
	StartDate             string              `json:"start_date"`
	EndDate               string              `json:"end_date"`
	MonthActualCost       float64             `json:"month_actual_cost"`
	MonthCost             float64             `json:"month_cost"`
	MonthRequests         int64               `json:"month_requests"`
	MonthTokens           int64               `json:"month_tokens"`
	TodayActualCost       float64             `json:"today_actual_cost"`
	TodayRequests         int64               `json:"today_requests"`
	LastMonthActualCost   float64             `json:"last_month_actual_cost"`
	MonthOverMonthPercent *float64            `json:"month_over_month_percent"`
	DailyAverage          float64             `json:"daily_average"`
	ProjectedCost         float64             `json:"projected_cost"`
	DaysElapsed           int                 `json:"days_elapsed"`
	DaysInMonth           int                 `json:"days_in_month"`
	TopModels             []usageInsightModel `json:"top_models"`
	Budget                *usageInsightBudget `json:"budget,omitempty"`
	BudgetNotifyEnabled   bool                `json:"budget_notify_enabled"`
	BudgetEmailAvailable  bool                `json:"budget_email_available"`
	GeneratedAt           string              `json:"generated_at"`
}

// Pulse handles GET /api/v1/usage/pulse
func (h *UsageHandler) Pulse(c *gin.Context) {
	subject, ok := middleware2.GetAuthSubjectFromContext(c)
	if !ok {
		response.Unauthorized(c, "User not authenticated")
		return
	}

	stats, err := h.usageService.GetUserDashboardStats(c.Request.Context(), subject.UserID)
	if err != nil {
		response.ErrorFrom(c, err)
		return
	}

	response.Success(c, gin.H{
		"today_actual_cost":   stats.TodayActualCost,
		"today_cost":          stats.TodayCost,
		"today_requests":      stats.TodayRequests,
		"today_tokens":        stats.TodayTokens,
		"rpm":                 stats.Rpm,
		"tpm":                 stats.Tpm,
		"active_api_keys":     stats.ActiveAPIKeys,
		"total_api_keys":      stats.TotalAPIKeys,
		"average_duration_ms": stats.AverageDurationMs,
		"generated_at":        timezone.Now().Format(time.RFC3339),
	})
}

// Insights handles GET /api/v1/usage/insights
// 返回当前用户本月用量洞察（日均、月末预测、模型占比）以及可选的预算提醒。
func (h *UsageHandler) Insights(c *gin.Context) {
	subject, ok := middleware2.GetAuthSubjectFromContext(c)
	if !ok {
		response.Unauthorized(c, "User not authenticated")
		return
	}

	tz := strings.TrimSpace(c.Query("timezone"))
	now := timezone.NowInUserLocation(tz)
	loc := now.Location()
	monthStart := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, loc)
	nextMonth := monthStart.AddDate(0, 1, 0)
	lastMonthStart := monthStart.AddDate(0, -1, 0)
	todayStart := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, loc)
	tomorrow := todayStart.AddDate(0, 0, 1)

	ctx := c.Request.Context()
	monthStats, err := h.usageService.GetStatsByUser(ctx, subject.UserID, monthStart, nextMonth)
	if err != nil {
		response.ErrorFrom(c, err)
		return
	}
	todayStats, err := h.usageService.GetStatsByUser(ctx, subject.UserID, todayStart, tomorrow)
	if err != nil {
		response.ErrorFrom(c, err)
		return
	}
	lastMonthStats, err := h.usageService.GetStatsByUser(ctx, subject.UserID, lastMonthStart, monthStart)
	if err != nil {
		response.ErrorFrom(c, err)
		return
	}
	if lastMonthStart.Before(h.usageHistoryStart(c)) {
		// 上月明细已被清理掉一部分，环比会虚高，不展示。
		lastMonthStats = nil
	}
	models, err := h.usageService.GetUserModelStats(ctx, subject.UserID, monthStart, nextMonth)
	if err != nil {
		response.ErrorFrom(c, err)
		return
	}

	budgetLimit, budgetNotify, err := h.usageService.GetMonthlyBudget(ctx, subject.UserID)
	if err != nil {
		response.ErrorFrom(c, err)
		return
	}

	result := buildUsageInsights(monthStart, nextMonth, now, monthStats, todayStats, lastMonthStats, models, budgetLimit)
	result.BudgetNotifyEnabled = budgetNotify
	result.BudgetEmailAvailable = h.settingService != nil && h.settingService.IsEmailDeliveryConfigured(ctx)
	response.Success(c, result)
}

// buildUsageInsights 由原始用量统计计算月度洞察，纯函数便于单元测试。
func buildUsageInsights(
	monthStart, nextMonth, now time.Time,
	monthStats, todayStats, lastMonthStats *service.UsageStats,
	models []usagestats.ModelStat,
	budgetLimit *float64,
) usageInsights {
	insight := usageInsights{
		Month:       monthStart.Format("2006-01"),
		StartDate:   monthStart.Format("2006-01-02"),
		EndDate:     now.Format("2006-01-02"),
		TopModels:   make([]usageInsightModel, 0, 5),
		GeneratedAt: now.Format(time.RFC3339),
	}

	daysInMonth := nextMonth.AddDate(0, 0, -1).Day()
	if daysInMonth < 1 {
		daysInMonth = 1
	}
	insight.DaysInMonth = daysInMonth
	insight.DaysElapsed = now.Day()

	if monthStats != nil {
		insight.MonthActualCost = monthStats.TotalActualCost
		insight.MonthCost = monthStats.TotalCost
		insight.MonthRequests = monthStats.TotalRequests
		insight.MonthTokens = monthStats.TotalTokens
	}
	if todayStats != nil {
		insight.TodayActualCost = todayStats.TotalActualCost
		insight.TodayRequests = todayStats.TotalRequests
	}
	if lastMonthStats != nil {
		insight.LastMonthActualCost = lastMonthStats.TotalActualCost
		if lastMonthStats.TotalActualCost > 0 {
			pct := (insight.MonthActualCost - lastMonthStats.TotalActualCost) / lastMonthStats.TotalActualCost * 100
			pct = math.Round(pct*10) / 10
			insight.MonthOverMonthPercent = &pct
		}
	}

	// 当月已过天数（含当天的小数部分），用于日均与月末线性预测。
	elapsedDays := float64(now.Day()-1) + float64(now.Hour()*3600+now.Minute()*60+now.Second())/86400.0
	if elapsedDays < 1.0/24.0 {
		elapsedDays = 1.0 / 24.0
	}
	if elapsedDays > float64(daysInMonth) {
		elapsedDays = float64(daysInMonth)
	}
	insight.DailyAverage = roundMoney(insight.MonthActualCost / elapsedDays)
	insight.ProjectedCost = roundMoney(insight.DailyAverage * float64(daysInMonth))

	if budgetLimit != nil && *budgetLimit > 0 {
		limit := *budgetLimit
		usagePct := insight.MonthActualCost / limit * 100
		projectedPct := insight.ProjectedCost / limit * 100
		level := "ok"
		switch {
		case insight.MonthActualCost >= limit:
			level = "exceeded"
		case projectedPct >= 100 || usagePct >= 80:
			level = "warning"
		}
		insight.Budget = &usageInsightBudget{
			Limit:            roundMoney(limit),
			Spent:            roundMoney(insight.MonthActualCost),
			Projected:        insight.ProjectedCost,
			UsagePercent:     math.Round(usagePct*10) / 10,
			ProjectedPercent: math.Round(projectedPct*10) / 10,
			Exceeded:         insight.MonthActualCost >= limit,
			ProjectedExceed:  insight.ProjectedCost >= limit,
			Level:            level,
			Remaining:        roundMoney(math.Max(limit-insight.MonthActualCost, 0)),
		}
	}

	if len(models) > 0 {
		sorted := make([]usagestats.ModelStat, len(models))
		copy(sorted, models)
		sort.SliceStable(sorted, func(i, j int) bool {
			if sorted[i].ActualCost != sorted[j].ActualCost {
				return sorted[i].ActualCost > sorted[j].ActualCost
			}
			if sorted[i].Cost != sorted[j].Cost {
				return sorted[i].Cost > sorted[j].Cost
			}
			if sorted[i].Requests != sorted[j].Requests {
				return sorted[i].Requests > sorted[j].Requests
			}
			return sorted[i].Model < sorted[j].Model
		})

		denominator := 0.0
		for i := range sorted {
			denominator += sorted[i].ActualCost
		}
		if denominator <= 0 {
			denominator = insight.MonthActualCost
		}
		limit := len(sorted)
		if limit > 5 {
			limit = 5
		}
		for i := 0; i < limit; i++ {
			item := sorted[i]
			share := 0.0
			if denominator > 0 && item.ActualCost > 0 {
				share = math.Round(item.ActualCost/denominator*1000) / 1000
			}
			insight.TopModels = append(insight.TopModels, usageInsightModel{
				Model:       item.Model,
				Requests:    item.Requests,
				TotalTokens: item.TotalTokens,
				Cost:        roundMoney(item.Cost),
				ActualCost:  roundMoney(item.ActualCost),
				Share:       share,
			})
		}
	}

	return insight
}

func roundMoney(v float64) float64 {
	return math.Round(v*1e6) / 1e6
}
