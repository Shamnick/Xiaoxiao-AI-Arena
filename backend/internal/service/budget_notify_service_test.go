package service

import (
	"context"
	"testing"
	"time"

	"github.com/stretchr/testify/require"
)

type budgetAlertRepoStub struct {
	users    []BudgetAlertCandidate
	from, to time.Time
	calls    int
}

func (r *budgetAlertRepoStub) ListBudgetAlertCandidates(_ context.Context, from, to time.Time, _ float64) ([]BudgetAlertCandidate, error) {
	r.calls++
	r.from, r.to = from, to
	return r.users, nil
}

func newBudgetNotifyTestService(t *testing.T, repo BudgetAlertRepository) (*BudgetNotifyService, *notificationEmailTestSMTPServer) {
	t.Helper()
	server := startNotificationEmailTestSMTPServer(t)
	settings := newNotificationEmailMemorySettingRepo()
	for key, value := range server.settings() {
		settings.values[key] = value
	}
	email := NewNotificationEmailService(settings, NewEmailService(settings, nil))
	return NewBudgetNotifyService(repo, email, nil, nil), server
}

func TestBudgetReachedPercent(t *testing.T) {
	require.Equal(t, 0, budgetReachedPercent(79.99, 100))
	require.Equal(t, 80, budgetReachedPercent(80, 100))
	require.Equal(t, 80, budgetReachedPercent(99.99, 100))
	require.Equal(t, 100, budgetReachedPercent(100, 100))
	require.Equal(t, 0, budgetReachedPercent(5, 0))
}

func TestBudgetRecipientsSkipSyntheticAndUnverified(t *testing.T) {
	require.Equal(t, []string{"a@example.com", "b@example.com"}, budgetRecipients(&BudgetAlertCandidate{
		Email: "a@example.com",
		ExtraEmails: []NotifyEmailEntry{
			{Email: "b@example.com", Verified: true},
			{Email: "A@example.com", Verified: true},
			{Email: "c@example.com"},
			{Email: "d@example.com", Verified: true, Disabled: true},
		},
	}))
	require.Empty(t, budgetRecipients(&BudgetAlertCandidate{Email: "linuxdo-1" + LinuxDoConnectSyntheticEmailDomain}))
}

func TestBudgetNotifySendsOncePerLevel(t *testing.T) {
	repo := &budgetAlertRepoStub{users: []BudgetAlertCandidate{{UserID: 7, Email: "a@example.com", Username: "alice", Budget: 50, Spent: 42}}}
	svc, server := newBudgetNotifyTestService(t, repo)
	ctx := context.Background()
	now := time.Date(2026, 12, 30, 10, 0, 0, 0, time.UTC)

	svc.checkOnce(ctx, now)
	svc.checkOnce(ctx, now)
	require.EqualValues(t, 1, server.messageCount(), "the 80% alert is sent once")
	require.Equal(t, "2026-12-01", repo.from.Format("2006-01-02"))
	require.Equal(t, "2027-01-01", repo.to.Format("2006-01-02"))
	body := server.lastMessageBody(t)
	require.Contains(t, body, "$42.00")
	require.Contains(t, body, "$50.00")
	require.Contains(t, body, "84%")

	repo.users[0].Spent = 51
	svc.checkOnce(ctx, now)
	svc.checkOnce(ctx, now)
	require.EqualValues(t, 2, server.messageCount(), "the 100% alert is sent once")

	repo.users[0].Budget = 60
	svc.checkOnce(ctx, now)
	require.EqualValues(t, 3, server.messageCount(), "a new budget starts its own reminders")

	svc.checkOnce(ctx, now.AddDate(0, 1, 0))
	require.EqualValues(t, 4, server.messageCount(), "a new month starts its own reminders")
}

func TestBudgetNotifySkipsScanWithoutSMTP(t *testing.T) {
	repo := &budgetAlertRepoStub{}
	settings := newNotificationEmailMemorySettingRepo()
	svc := NewBudgetNotifyService(repo, NewNotificationEmailService(settings, NewEmailService(settings, nil)), nil, nil)
	svc.checkOnce(context.Background(), time.Now())
	require.Zero(t, repo.calls)
	svc.Stop()
}
