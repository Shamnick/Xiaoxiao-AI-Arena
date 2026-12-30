package repository

import (
	"context"
	"database/sql"
	"time"

	"github.com/Shamnick/Xiaoxiao-AI-Arena/backend/internal/service"
)

type budgetAlertRepository struct {
	db sqlExecutor
}

func NewBudgetAlertRepository(db *sql.DB) service.BudgetAlertRepository {
	return &budgetAlertRepository{db: db}
}

// 先筛出设了预算的用户，再按 (user_id, created_at) 索引逐个汇总本月花费，不扫整张用量表。
const listBudgetAlertCandidatesSQL = `
SELECT u.id, u.email, u.username, u.monthly_budget::double precision, u.balance_notify_extra_emails, spent.total::double precision
FROM users u
CROSS JOIN LATERAL (
	SELECT COALESCE(SUM(l.actual_cost), 0) AS total
	FROM usage_logs l
	WHERE l.user_id = u.id AND l.created_at >= $1 AND l.created_at < $2
) spent
WHERE u.deleted_at IS NULL
	AND u.status = $3
	AND u.monthly_budget > 0
	AND u.monthly_budget_notify_enabled
	AND spent.total >= u.monthly_budget * $4::numeric
ORDER BY u.id`

func (r *budgetAlertRepository) ListBudgetAlertCandidates(ctx context.Context, from, to time.Time, minRatio float64) ([]service.BudgetAlertCandidate, error) {
	rows, err := r.db.QueryContext(ctx, listBudgetAlertCandidatesSQL, from, to, service.StatusActive, minRatio)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()

	var out []service.BudgetAlertCandidate
	for rows.Next() {
		var item service.BudgetAlertCandidate
		var extra string
		if err := rows.Scan(&item.UserID, &item.Email, &item.Username, &item.Budget, &extra, &item.Spent); err != nil {
			return nil, err
		}
		item.ExtraEmails = service.ParseNotifyEmails(extra)
		out = append(out, item)
	}
	return out, rows.Err()
}
