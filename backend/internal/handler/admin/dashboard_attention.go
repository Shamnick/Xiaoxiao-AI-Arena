package admin

import (
	"net/http"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/Shamnick/Xiaoxiao-AI-Arena/backend/internal/pkg/response"
	"github.com/Shamnick/Xiaoxiao-AI-Arena/backend/internal/pkg/usagestats"
	"github.com/Shamnick/Xiaoxiao-AI-Arena/backend/internal/service"

	"github.com/gin-gonic/gin"
)

const (
	defaultAttentionExpiringDays = 7
	maxAttentionExpiringDays     = 30
	attentionExpiringPageSize    = 200
)

type attentionAccountCounts struct {
	Total     int64 `json:"total"`
	Normal    int64 `json:"normal"`
	Error     int64 `json:"error"`
	RateLimit int64 `json:"ratelimit"`
	Overload  int64 `json:"overload"`
}

type attentionUserCounts struct {
	TodayNew    int64 `json:"today_new"`
	ActiveUsers int64 `json:"active_users"`
}

type attentionSubscriptionItem struct {
	ID            int64  `json:"id"`
	UserID        int64  `json:"user_id"`
	Username      string `json:"username,omitempty"`
	Email         string `json:"email,omitempty"`
	GroupID       int64  `json:"group_id"`
	GroupName     string `json:"group_name,omitempty"`
	ExpiresAt     string `json:"expires_at"`
	DaysRemaining int    `json:"days_remaining"`
	Status        string `json:"status,omitempty"`
}

type attentionSubscriptions struct {
	ExpiringWithinDays int                         `json:"expiring_within_days"`
	ExpiringCount      int                         `json:"expiring_count"`
	Expiring           []attentionSubscriptionItem `json:"expiring"`
}

type adminAttentionOverview struct {
	GeneratedAt   string                 `json:"generated_at"`
	Accounts      attentionAccountCounts `json:"accounts"`
	Users         attentionUserCounts    `json:"users"`
	Subscriptions attentionSubscriptions `json:"subscriptions"`
	AlertsTotal   int64                  `json:"alerts_total"`
}

// GetAttention handles GET /api/v1/admin/dashboard/attention
// 聚合管理员需要优先关注的异常项：异常/限流/过载账号、即将到期订阅等。
func (h *DashboardHandler) GetAttention(c *gin.Context) {
	days := defaultAttentionExpiringDays
	if raw := strings.TrimSpace(c.Query("days")); raw != "" {
		if parsed, err := strconv.Atoi(raw); err == nil {
			days = parsed
		}
	}
	if days < 1 {
		days = defaultAttentionExpiringDays
	}
	if days > maxAttentionExpiringDays {
		days = maxAttentionExpiringDays
	}

	ctx := c.Request.Context()
	stats, err := h.dashboardService.GetDashboardStats(ctx)
	if err != nil {
		response.Error(c, http.StatusInternalServerError, "Failed to get dashboard statistics")
		return
	}

	var subs []service.UserSubscription
	if h.subscriptionService != nil {
		listed, _, listErr := h.subscriptionService.List(
			ctx, 1, attentionExpiringPageSize, nil, nil,
			service.SubscriptionStatusActive, "", "expires_at", "asc",
		)
		if listErr == nil {
			subs = listed
		}
	}

	response.Success(c, buildAdminAttention(stats, subs, time.Now(), days))
}

// buildAdminAttention 汇总运营巡检数据，纯函数便于测试。
func buildAdminAttention(stats *usagestats.DashboardStats, subs []service.UserSubscription, now time.Time, days int) adminAttentionOverview {
	out := adminAttentionOverview{
		GeneratedAt: now.Format(time.RFC3339),
		Subscriptions: attentionSubscriptions{
			ExpiringWithinDays: days,
			Expiring:           make([]attentionSubscriptionItem, 0),
		},
	}
	if stats != nil {
		out.Accounts = attentionAccountCounts{
			Total:     stats.TotalAccounts,
			Normal:    stats.NormalAccounts,
			Error:     stats.ErrorAccounts,
			RateLimit: stats.RateLimitAccounts,
			Overload:  stats.OverloadAccounts,
		}
		out.Users = attentionUserCounts{
			TodayNew:    stats.TodayNewUsers,
			ActiveUsers: stats.ActiveUsers,
		}
	}

	deadline := now.AddDate(0, 0, days)
	expiring := make([]attentionSubscriptionItem, 0)
	for i := range subs {
		sub := &subs[i]
		if !sub.ExpiresAt.After(now) || sub.ExpiresAt.After(deadline) {
			continue
		}
		item := attentionSubscriptionItem{
			ID:            sub.ID,
			UserID:        sub.UserID,
			GroupID:       sub.GroupID,
			ExpiresAt:     sub.ExpiresAt.Format(time.RFC3339),
			DaysRemaining: attentionDaysRemaining(sub.ExpiresAt, now),
			Status:        sub.Status,
		}
		if sub.User != nil {
			item.Username = sub.User.Username
			item.Email = sub.User.Email
		}
		if sub.Group != nil {
			item.GroupName = sub.Group.Name
		}
		expiring = append(expiring, item)
	}
	sort.SliceStable(expiring, func(i, j int) bool {
		if expiring[i].ExpiresAt != expiring[j].ExpiresAt {
			return expiring[i].ExpiresAt < expiring[j].ExpiresAt
		}
		return expiring[i].ID < expiring[j].ID
	})
	out.Subscriptions.Expiring = expiring
	out.Subscriptions.ExpiringCount = len(expiring)
	out.AlertsTotal = out.Accounts.Error + out.Accounts.RateLimit + out.Accounts.Overload + int64(len(expiring))
	return out
}

// attentionDaysRemaining 计算距离到期的剩余天数（不足一天按一天计）。
func attentionDaysRemaining(expiresAt, now time.Time) int {
	remaining := expiresAt.Sub(now)
	if remaining <= 0 {
		return 0
	}
	days := int(remaining / (24 * time.Hour))
	if remaining%(24*time.Hour) != 0 {
		days++
	}
	return days
}
