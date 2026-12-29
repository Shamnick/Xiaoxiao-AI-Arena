import { beforeEach, describe, expect, it } from 'vitest'
import { loadBudgetLimit, saveBudgetLimit } from '../budget'

describe('budget limit storage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('returns null when unset or invalid', () => {
    expect(loadBudgetLimit()).toBeNull()
    localStorage.setItem('xiaoxiao:usage:budget-limit', 'abc')
    expect(loadBudgetLimit()).toBeNull()
    localStorage.setItem('xiaoxiao:usage:budget-limit', '-5')
    expect(loadBudgetLimit()).toBeNull()
  })

  it('saves and reads positive values rounded to cents', () => {
    saveBudgetLimit(12.345)
    expect(loadBudgetLimit()).toBe(12.35)
  })

  it('clears value for null or non-positive numbers', () => {
    saveBudgetLimit(20)
    saveBudgetLimit(0)
    expect(loadBudgetLimit()).toBeNull()
  })
})
