package service

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"log/slog"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/Shamnick/Xiaoxiao-AI-Arena/backend/internal/pkg/timezone"
	"github.com/google/uuid"
)

const (
	budgetNotifyInterval   = 10 * time.Minute
	budgetNotifyRunTimeout = 5 * time.Minute
	budgetNotifyLeaderKey  = "budget:notify:leader"
	// 锁的有效期要长过一轮扫描，避免两个实例同时发信。
	budgetNotifyLeaderTTL = budgetNotifyRunTimeout + time.Minute

	budgetWarnPercent  = 80
	budgetLimitPercent = 100
)

// BudgetAlertCandidate 是本月花费已达到预算提醒线的用户。
type BudgetAlertCandidate struct {
	UserID      int64
	Email       string
	Username    string
	Budget      float64
	Spent       float64
	ExtraEmails []NotifyEmailEntry
}

// BudgetAlertRepository 查询需要提醒的用户。
type BudgetAlertRepository interface {
	// ListBudgetAlertCandidates 返回 [from, to) 内实际花费达到预算 minRatio 的用户。
	ListBudgetAlertCandidates(ctx context.Context, from, to time.Time, minRatio float64) ([]BudgetAlertCandidate, error)
}

// BudgetNotifyService 定时检查月度预算并发送提醒邮件。
// 放在后台扫描而不是扣费路径上，请求不会因为统计整月花费而变慢。
type BudgetNotifyService struct {
	repo                     BudgetAlertRepository
	notificationEmailService *NotificationEmailService
	lockCache                LeaderLockCache
	db                       *sql.DB
	instanceID               string

	stopCh   chan struct{}
	stopOnce sync.Once
	wg       sync.WaitGroup
}

func NewBudgetNotifyService(repo BudgetAlertRepository, notificationEmailService *NotificationEmailService, lockCache LeaderLockCache, db *sql.DB) *BudgetNotifyService {
	return &BudgetNotifyService{
		repo:                     repo,
		notificationEmailService: notificationEmailService,
		lockCache:                lockCache,
		db:                       db,
		instanceID:               uuid.NewString(),
		stopCh:                   make(chan struct{}),
	}
}

func (s *BudgetNotifyService) Start() {
	if s == nil || s.repo == nil || s.notificationEmailService == nil {
		return
	}
	s.wg.Add(1)
	go func() {
		defer s.wg.Done()
		ticker := time.NewTicker(budgetNotifyInterval)
		defer ticker.Stop()

		s.run()
		for {
			select {
			case <-ticker.C:
				s.run()
			case <-s.stopCh:
				return
			}
		}
	}()
}

func (s *BudgetNotifyService) Stop() {
	if s == nil {
		return
	}
	s.stopOnce.Do(func() { close(s.stopCh) })
	s.wg.Wait()
}

func (s *BudgetNotifyService) run() {
	ctx, cancel := context.WithTimeout(context.Background(), budgetNotifyRunTimeout)
	defer cancel()
	// 停机时不等整轮发完。
	go func() {
		select {
		case <-s.stopCh:
			cancel()
		case <-ctx.Done():
		}
	}()
	s.checkOnce(ctx, timezone.Now())
}

func (s *BudgetNotifyService) checkOnce(ctx context.Context, now time.Time) {
	if s.notificationEmailService.emailService == nil {
		return
	}
	if _, err := s.notificationEmailService.emailService.GetSMTPConfig(ctx); err != nil {
		if !errors.Is(err, ErrEmailNotConfigured) {
			slog.Warn("budget notify: read smtp config failed", "error", err)
		}
		return
	}
	release, ok := tryAcquireSingletonLeaderLock(ctx, s.lockCache, s.db, budgetNotifyLeaderKey, s.instanceID, budgetNotifyLeaderTTL)
	if !ok {
		return
	}
	defer release()

	from := timezone.StartOfMonth(now)
	users, err := s.repo.ListBudgetAlertCandidates(ctx, from, from.AddDate(0, 1, 0), budgetWarnPercent/100.0)
	if err != nil {
		slog.Error("budget notify: list candidates failed", "error", err)
		return
	}
	for i := range users {
		if ctx.Err() != nil {
			return
		}
		s.notify(ctx, &users[i], from.Format("2006-01"))
	}
}

func (s *BudgetNotifyService) notify(ctx context.Context, user *BudgetAlertCandidate, month string) {
	percent := budgetReachedPercent(user.Spent, user.Budget)
	if percent == 0 {
		return
	}
	budget := strconv.FormatFloat(user.Budget, 'f', 2, 64)
	for _, to := range budgetRecipients(user) {
		sendCtx, cancel := context.WithTimeout(ctx, emailSendTimeout)
		err := s.notificationEmailService.Send(sendCtx, NotificationEmailSendInput{
			Event:          NotificationEmailEventBudgetAlert,
			RecipientEmail: to,
			RecipientName:  firstNonEmpty(user.Username, user.Email),
			UserID:         user.UserID,
			SourceType:     "monthly_budget",
			SourceID:       strconv.FormatInt(user.UserID, 10),
			// 同一月份、同一预算、同一档位只发一次；改了预算会按新预算重新提醒。
			ReminderKey: fmt.Sprintf("%s:%s:%d", month, budget, percent),
			Variables: map[string]string{
				"budget_month":   month,
				"budget_percent": strconv.Itoa(int(user.Spent / user.Budget * 100)),
				"budget_used":    strconv.FormatFloat(user.Spent, 'f', 2, 64),
				"budget_limit":   budget,
			},
		})
		cancel()
		if err != nil {
			slog.Error("budget notify: send failed", "user_id", user.UserID, "percent", percent, "error", err)
		}
	}
}

// budgetReachedPercent 返回已达到的最高一档（80 或 100），未达到返回 0。
func budgetReachedPercent(spent, budget float64) int {
	switch {
	case budget <= 0:
		return 0
	case spent >= budget:
		return budgetLimitPercent
	case spent >= budget*budgetWarnPercent/100:
		return budgetWarnPercent
	default:
		return 0
	}
}

// budgetRecipients 收件人是账户邮箱加上已验证的提醒邮箱。
// 第三方登录生成的占位邮箱收不到信，跳过。
func budgetRecipients(user *BudgetAlertCandidate) []string {
	entries := user.ExtraEmails
	if email := strings.TrimSpace(user.Email); email != "" && !isSyntheticEmail(email) {
		entries = append([]NotifyEmailEntry{{Email: email, Verified: true}}, entries...)
	}
	return filterVerifiedEmails(entries)
}

func isSyntheticEmail(email string) bool {
	email = strings.ToLower(email)
	for _, suffix := range []string{
		LinuxDoConnectSyntheticEmailDomain,
		OIDCConnectSyntheticEmailDomain,
		WeChatConnectSyntheticEmailDomain,
		DingTalkConnectSyntheticEmailDomain,
	} {
		if strings.HasSuffix(email, suffix) {
			return true
		}
	}
	return false
}
