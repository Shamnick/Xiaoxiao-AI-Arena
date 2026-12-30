/** 旧版把月度预算存在浏览器里，现在存在账户上。这里只负责取出旧值并清除。 */
const BUDGET_KEY = 'xiaoxiao:usage:budget-limit'

export function readLegacyBudget(): number | null {
  try {
    const value = Number(localStorage.getItem(BUDGET_KEY))
    return Number.isFinite(value) && value > 0 ? value : null
  } catch {
    return null
  }
}

export function clearLegacyBudget(): void {
  try {
    localStorage.removeItem(BUDGET_KEY)
  } catch {
    // 忽略存储失败
  }
}
