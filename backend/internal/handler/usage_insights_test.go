package handler

import (
	"testing"
	"time"

	"github.com/Shamnick/Xiaoxiao-AI-Arena/backend/internal/pkg/usagestats"
	"github.com/Shamnick/Xiaoxiao-AI-Arena/backend/internal/service"

	"github.com/stretchr/testify/require"
)

func TestBuildUsageInsightsForecastAndBudget(t *testing.T) {
	loc := time.UTC
	monthStart := time.Date(2026, 3, 1, 0, 0, 0, 0, loc)
	nextMonth := monthStart.AddDate(0, 1, 0)
	now := time.Date(2026, 3, 10, 12, 0, 0, 0, loc)

	month := &service.UsageStats{TotalRequests: 100, TotalTokens: 5000, TotalCost: 12, TotalActualCost: 10}
	today := &service.UsageStats{TotalRequests: 5, TotalActualCost: 1}
	last := &service.UsageStats{TotalActualCost: 8}
	models := []usagestats.ModelStat{
		{Model: "b-model", Requests: 10, TotalTokens: 100, Cost: 2, ActualCost: 2},
		{Model: "a-model", Requests: 90, TotalTokens: 4900, Cost: 10, ActualCost: 8},
		{Model: "c-model", Requests: 1, TotalTokens: 10, Cost: 0, ActualCost: 0},
	}
	limit := 40.0

	got := buildUsageInsights(monthStart, nextMonth, now, month, today, last, models, &limit)

	if got.Month != "2026-03" || got.StartDate != "2026-03-01" || got.EndDate != "2026-03-10" {
		t.Fatalf("unexpected dates: %+v", got)
	}
	if got.DaysInMonth != 31 || got.DaysElapsed != 10 {
		t.Fatalf("unexpected day counts: %d %d", got.DaysInMonth, got.DaysElapsed)
	}
	// elapsed = 9 + 0.5 = 9.5 days; daily = 10/9.5; projected = daily*31
	elapsed := 9.5
	wantProjected := 10 / elapsed * 31
	if diff := got.ProjectedCost - wantProjected; diff > 0.001 || diff < -0.001 {
		t.Fatalf("projected=%v want=%v", got.ProjectedCost, wantProjected)
	}
	if got.MonthOverMonthPercent == nil || *got.MonthOverMonthPercent != 25 {
		t.Fatalf("mom=%v", got.MonthOverMonthPercent)
	}
	if len(got.TopModels) != 3 || got.TopModels[0].Model != "a-model" || got.TopModels[1].Model != "b-model" {
		t.Fatalf("top models not sorted: %+v", got.TopModels)
	}
	if got.TopModels[0].Share != 0.8 || got.TopModels[1].Share != 0.2 {
		t.Fatalf("unexpected shares: %+v", got.TopModels)
	}
	if got.Budget == nil || got.Budget.Level != "ok" || got.Budget.Exceeded {
		t.Fatalf("unexpected budget: %+v", got.Budget)
	}
	if got.Budget.Remaining != 30 {
		t.Fatalf("remaining=%v", got.Budget.Remaining)
	}
}

func TestBuildUsageInsightsBudgetWarningAndExceeded(t *testing.T) {
	loc := time.UTC
	monthStart := time.Date(2026, 3, 1, 0, 0, 0, 0, loc)
	nextMonth := monthStart.AddDate(0, 1, 0)
	now := time.Date(2026, 3, 10, 0, 0, 0, 0, loc)
	month := &service.UsageStats{TotalActualCost: 9}

	warning := buildUsageInsights(monthStart, nextMonth, now, month, nil, nil, nil, ptrFloat(20))
	if warning.Budget == nil || warning.Budget.Level != "warning" || warning.Budget.Exceeded {
		t.Fatalf("expected warning, got %+v", warning.Budget)
	}
	exceeded := buildUsageInsights(monthStart, nextMonth, now, month, nil, nil, nil, ptrFloat(5))
	if exceeded.Budget == nil || exceeded.Budget.Level != "exceeded" || !exceeded.Budget.Exceeded {
		t.Fatalf("expected exceeded, got %+v", exceeded.Budget)
	}
	if exceeded.Budget.Remaining != 0 {
		t.Fatalf("remaining should clamp to 0, got %v", exceeded.Budget.Remaining)
	}
	noBudget := buildUsageInsights(monthStart, nextMonth, now, month, nil, nil, nil, nil)
	if noBudget.Budget != nil {
		t.Fatalf("expected no budget")
	}
	if noBudget.TopModels == nil {
		t.Fatalf("top models should be an empty slice")
	}
}

func ptrFloat(v float64) *float64 { return &v }

func TestFirstFullUsageDate(t *testing.T) {
	shanghai := time.FixedZone("UTC+8", 8*3600)
	require.Equal(t, "", firstFullUsageDate(time.Time{}, shanghai))
	// 站点按 UTC+8 的零点清理：同一时区的用户从当天算起。
	start := time.Date(2026, 9, 30, 16, 0, 0, 0, time.UTC)
	require.Equal(t, "2026-10-01", firstFullUsageDate(start, shanghai))
	// 其他时区的用户，当天前半段已被清理，从次日算起。
	require.Equal(t, "2026-10-01", firstFullUsageDate(start, time.UTC))
}
