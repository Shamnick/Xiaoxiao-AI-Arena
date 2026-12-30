import { beforeEach, describe, expect, it } from 'vitest'
import type { ModelPlazaResponse } from '@/api/modelPlaza'
import { bestIndex, costOf, estimateTokens, estimateTotal, lanePrice, loadLanes, saveLanes } from '../compare'

const pricing = (overrides: object) => ({
  billing_mode: 'token', input_price: 0.000002, output_price: 0.00001, cache_write_price: null, cache_read_price: null,
  image_input_price: null, image_output_price: null, per_request_price: null, intervals: [], ...overrides
})
const plaza = {
  description: '',
  groups: [{
    id: 7, rate_multiplier: 2, user_rate_multiplier: 0.5,
    models: [
      { name: 'token', pricing: pricing({}) },
      { name: 'request', pricing: pricing({ billing_mode: 'per_request', per_request_price: 0.1 }) },
      { name: 'unpriced', pricing: null },
      {
        name: 'tiered',
        pricing: pricing({
          intervals: [
            { min_tokens: 200000, max_tokens: null, input_price: 0.000008, output_price: 0.00004 },
            { min_tokens: 0, max_tokens: 200000, input_price: null, output_price: null, input_multiplier: 1, output_multiplier: 1 }
          ]
        })
      }
    ]
  }]
} as unknown as ModelPlazaResponse

describe('lanePrice', () => {
  it('applies the user rate before the group rate', () => {
    expect(lanePrice(plaza, 7, 'token')).toEqual({ input: 0.000001, output: 0.000005 })
  })
  it('supports per-request prices and the lowest context tier', () => {
    expect(lanePrice(plaza, 7, 'request')).toEqual({ request: 0.05 })
    expect(lanePrice(plaza, 7, 'tiered')).toEqual({ input: 0.000001, output: 0.000005 })
  })
  it('returns null instead of guessing when the price is not public', () => {
    expect(lanePrice(null, 7, 'token')).toBeNull()
    expect(lanePrice(plaza, 8, 'token')).toBeNull()
    expect(lanePrice(plaza, 7, 'missing')).toBeNull()
    expect(lanePrice(plaza, 7, 'unpriced')).toBeNull()
  })
})

describe('cost estimates', () => {
  it('needs usage for token prices but not for request prices', () => {
    expect(costOf({ input: 1, output: 2 }, { input: 3, output: 4 })).toBe(11)
    expect(costOf({ input: 1, output: 2 }, undefined)).toBeNull()
    expect(costOf({ request: 0.05 }, undefined)).toBe(0.05)
  })
  it('counts CJK characters as whole tokens', () => {
    expect(estimateTokens('你好世界')).toBe(4)
    expect(estimateTokens('abcdefgh')).toBe(2)
    expect(estimateTokens('')).toBe(0)
  })
  it('reports how many columns are missing from the total', () => {
    expect(estimateTotal([{ input: 1, output: 0.001 }, null], '你好', null)).toEqual({ total: 3, unknown: 1 })
    expect(estimateTotal([{ input: 0, output: 1 }], '', 10)).toEqual({ total: 10, unknown: 0 })
  })
})

describe('bestIndex', () => {
  it('ignores missing values and refuses ties', () => {
    expect(bestIndex([null, 3, 2])).toBe(2)
    expect(bestIndex([2, 2, 5])).toBeNull()
    expect(bestIndex([null, 2])).toBeNull()
  })
})

describe('saved lanes', () => {
  beforeEach(() => localStorage.clear())
  it('restores saved choices and drops malformed data', () => {
    saveLanes([{ id: 9, keyId: 1, model: 'a' }, { id: 12, keyId: null, model: '' }])
    expect(loadLanes()).toEqual([{ id: 1, keyId: 1, model: 'a' }, { id: 2, keyId: null, model: '' }])
    localStorage.setItem('studio_compare_lanes', '{"x":1}')
    expect(loadLanes()).toEqual([])
    localStorage.setItem('studio_compare_lanes', 'oops')
    expect(loadLanes()).toEqual([])
  })
})
