//go:build integration

package repository

import (
	"context"
	"fmt"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/stretchr/testify/require"

	"github.com/Shamnick/Xiaoxiao-AI-Arena/backend/internal/service"
)

func TestListBudgetAlertCandidates(t *testing.T) {
	ctx := context.Background()
	// 在事务里建数据，结束后回滚：别的集成测试会统计共享库里的全部账号。
	tx := testEntTx(t)
	client := tx.Client()
	from := time.Date(2026, 12, 1, 0, 0, 0, 0, time.UTC)
	to := from.AddDate(0, 1, 0)

	// 花费都写在 fixture 里，直接插入 usage_logs。
	create := func(name string, budget any, notify bool, costs map[time.Time]float64) int64 {
		suffix := uuid.NewString()
		user := mustCreateUser(t, client, &service.User{Email: fmt.Sprintf("budget-%s-%s@example.com", name, suffix), PasswordHash: "hash"})
		key := mustCreateApiKey(t, client, &service.APIKey{UserID: user.ID, Key: "sk-" + suffix, Name: name})
		account := mustCreateAccount(t, client, &service.Account{Name: "budget-" + suffix})
		_, err := tx.ExecContext(ctx, `UPDATE users SET monthly_budget = $2, monthly_budget_notify_enabled = $3 WHERE id = $1`, user.ID, budget, notify)
		require.NoError(t, err)
		for at, cost := range costs {
			_, err := tx.ExecContext(ctx, `
				INSERT INTO usage_logs (user_id, api_key_id, account_id, request_id, model, total_cost, actual_cost, created_at)
				VALUES ($1, $2, $3, $4, 'test-model', $5, $5, $6)`, user.ID, key.ID, account.ID, uuid.NewString(), cost, at)
			require.NoError(t, err)
		}
		return user.ID
	}
	inMonth := from.AddDate(0, 0, 10)
	hit := create("hit", 10, true, map[time.Time]float64{inMonth: 5, inMonth.Add(time.Hour): 3})
	below := create("below", 10, true, map[time.Time]float64{inMonth: 7.9, from.Add(-time.Second): 50, to: 50})
	muted := create("muted", 10, false, map[time.Time]float64{inMonth: 20})
	unset := create("unset", nil, true, map[time.Time]float64{inMonth: 20})

	got, err := (&budgetAlertRepository{db: tx}).ListBudgetAlertCandidates(ctx, from, to, 0.8)
	require.NoError(t, err)
	spent := map[int64]float64{}
	for _, item := range got {
		spent[item.UserID] = item.Spent
	}
	require.InDelta(t, 8, spent[hit], 1e-9)
	require.NotContains(t, spent, below)
	require.NotContains(t, spent, muted)
	require.NotContains(t, spent, unset)
}
