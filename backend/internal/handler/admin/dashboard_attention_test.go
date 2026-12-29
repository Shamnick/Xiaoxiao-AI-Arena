package admin

import (
	"testing"
	"time"

	"github.com/Shamnick/Xiaoxiao-AI-Arena/backend/internal/pkg/usagestats"
	"github.com/Shamnick/Xiaoxiao-AI-Arena/backend/internal/service"
)

func TestBuildAdminAttention(t *testing.T) {
	now := time.Date(2026, 6, 1, 12, 0, 0, 0, time.UTC)
	stats := &usagestats.DashboardStats{
		TotalAccounts:     10,
		NormalAccounts:    6,
		ErrorAccounts:     2,
		RateLimitAccounts: 1,
		OverloadAccounts:  1,
		TodayNewUsers:     3,
		ActiveUsers:       8,
	}
	makeSub := func(id int64, expires time.Time, username, group string) service.UserSubscription {
		sub := service.UserSubscription{
			ID:        id,
			UserID:    id + 100,
			GroupID:   id + 200,
			ExpiresAt: expires,
			Status:    service.SubscriptionStatusActive,
		}
		if username != "" {
			sub.User = &service.User{Username: username, Email: username + "@example.com"}
		}
		if group != "" {
			sub.Group = &service.Group{Name: group}
		}
		return sub
	}
	subs := []service.UserSubscription{
		makeSub(2, now.Add(6*24*time.Hour+time.Hour), "late", "pro"),
		makeSub(1, now.Add(24*time.Hour), "soon", "basic"),
		makeSub(3, now.Add(10*24*time.Hour), "far", "pro"),
		makeSub(4, now.Add(-time.Hour), "expired", "pro"),
		makeSub(5, now.Add(2*24*time.Hour), "", ""),
	}

	got := buildAdminAttention(stats, subs, now, 7)

	if got.Accounts.Total != 10 || got.Accounts.Error != 2 || got.Accounts.RateLimit != 1 || got.Accounts.Overload != 1 {
		t.Fatalf("unexpected accounts: %+v", got.Accounts)
	}
	if got.Users.TodayNew != 3 || got.Users.ActiveUsers != 8 {
		t.Fatalf("unexpected users: %+v", got.Users)
	}
	if got.Subscriptions.ExpiringWithinDays != 7 || got.Subscriptions.ExpiringCount != 3 {
		t.Fatalf("unexpected subscription counts: %+v", got.Subscriptions)
	}
	if len(got.Subscriptions.Expiring) != 3 {
		t.Fatalf("unexpected expiring list: %+v", got.Subscriptions.Expiring)
	}
	if got.Subscriptions.Expiring[0].ID != 1 || got.Subscriptions.Expiring[0].Username != "soon" || got.Subscriptions.Expiring[0].GroupName != "basic" {
		t.Fatalf("unexpected first item: %+v", got.Subscriptions.Expiring[0])
	}
	if got.Subscriptions.Expiring[0].DaysRemaining != 1 {
		t.Fatalf("days remaining=%d", got.Subscriptions.Expiring[0].DaysRemaining)
	}
	if got.AlertsTotal != 2+1+1+3 {
		t.Fatalf("alerts total=%d", got.AlertsTotal)
	}

	empty := buildAdminAttention(nil, nil, now, 7)
	if empty.Accounts.Total != 0 || empty.Subscriptions.Expiring == nil || empty.AlertsTotal != 0 {
		t.Fatalf("unexpected empty attention: %+v", empty)
	}
}
