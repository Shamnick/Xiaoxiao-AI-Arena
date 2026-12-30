import { beforeEach, describe, expect, it } from 'vitest'
import { clearLegacyBudget, readLegacyBudget } from '../budget'

const KEY = 'xiaoxiao:usage:budget-limit'

describe('legacy budget', () => {
  beforeEach(() => localStorage.clear())

  it.each([null, 'abc', '-5', '0'])('ignores an unset or invalid value (%s)', (value) => {
    if (value !== null) localStorage.setItem(KEY, value)
    expect(readLegacyBudget()).toBeNull()
  })

  it('reads the stored value and forgets it once handed over', () => {
    localStorage.setItem(KEY, '12.35')
    expect(readLegacyBudget()).toBe(12.35)
    clearLegacyBudget()
    expect(readLegacyBudget()).toBeNull()
  })
})
