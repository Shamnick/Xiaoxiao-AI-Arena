/** 用户月度预算提醒阈值（保存在本地，由后端按需计算预算状态） */
const BUDGET_KEY = 'xiaoxiao:usage:budget-limit'

export function loadBudgetLimit(): number | null {
  try {
    const raw = localStorage.getItem(BUDGET_KEY)
    if (!raw) return null
    const value = Number(raw)
    return Number.isFinite(value) && value > 0 ? value : null
  } catch {
    return null
  }
}

export function saveBudgetLimit(value: number | null): void {
  try {
    if (value === null || !Number.isFinite(value) || value <= 0) {
      localStorage.removeItem(BUDGET_KEY)
    } else {
      localStorage.setItem(BUDGET_KEY, String(Math.round(value * 100) / 100))
    }
  } catch {
    // 忽略存储失败
  }
}
