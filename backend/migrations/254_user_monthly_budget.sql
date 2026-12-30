-- 用户月度预算：达到 80% 和 100% 时发邮件提醒。只提醒，不影响扣费与请求。
ALTER TABLE users ADD COLUMN IF NOT EXISTS monthly_budget DECIMAL(20,8);
ALTER TABLE users ADD COLUMN IF NOT EXISTS monthly_budget_notify_enabled BOOLEAN NOT NULL DEFAULT TRUE;

COMMENT ON COLUMN users.monthly_budget IS '月度预算 (USD)，NULL 表示未设置';
COMMENT ON COLUMN users.monthly_budget_notify_enabled IS '是否发送月度预算提醒邮件';
