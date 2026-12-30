import type { ModelPlazaResponse } from '@/api/modelPlaza'
import { BILLING_MODE_TOKEN } from '@/constants/channel'
import { resolveIntervalPrices } from '@/utils/pricing'
import type { TokenUsage } from './types'

export const MIN_LANES = 2
export const MAX_LANES = 4
/** 预估费用时假定的回复长度；真实长度要等模型答完才知道 */
export const ASSUMED_OUTPUT_TOKENS = 1000

export interface CompareLane {
  id: number
  keyId: number | null
  model: string
}

export interface LaneResult {
  status: 'running' | 'done' | 'stopped' | 'failed'
  model: string
  text: string
  thinking: string
  usage?: TokenUsage
  startedAt: number
  /** 从发送到出现第一个字的毫秒数 */
  firstMs?: number
  totalMs?: number
  error?: string
  errorStatus?: number
}

/** 每 Token 或每次请求的实付单价（USD，已乘用户在该分组的倍率） */
export type LanePrice = { input: number; output: number } | { request: number }

/** 从模型广场取价格；广场没开放或没有列出这个模型时返回 null */
export function lanePrice(plaza: ModelPlazaResponse | null, groupId: number | null | undefined, model: string): LanePrice | null {
  const group = plaza?.groups.find((item) => item.id === groupId)
  const pricing = group?.models.find((item) => item.name === model)?.pricing
  if (!group || !pricing) return null
  const rate = group.user_rate_multiplier ?? group.rate_multiplier
  if (pricing.billing_mode && pricing.billing_mode !== BILLING_MODE_TOKEN) {
    return pricing.per_request_price == null ? null : { request: pricing.per_request_price * rate }
  }
  // 按上下文长度分档的模型取最低一档，对比时的问题通常很短
  const tier = [...(pricing.intervals ?? [])].sort((a, b) => a.min_tokens - b.min_tokens)[0]
  const { input_price: input, output_price: output } = tier ? resolveIntervalPrices(tier, pricing) : pricing
  return input == null || output == null ? null : { input: input * rate, output: output * rate }
}

export function costOf(price: LanePrice | null, usage: TokenUsage | undefined): number | null {
  if (!price) return null
  if ('request' in price) return price.request
  return usage ? price.input * usage.input + price.output * usage.output : null
}

/** 粗略估算 Token 数：中日韩文字约一字一个，其余约四个字符一个 */
export function estimateTokens(text: string): number {
  const cjk = text.match(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\uff00-\uffef]/g)?.length ?? 0
  return Math.ceil(cjk + (text.length - cjk) / 4)
}

export interface CompareEstimate {
  /** 能算出价格的各栏合计 */
  total: number
  /** 没有公开价格、未计入合计的栏数 */
  unknown: number
}

export function estimateTotal(prices: Array<LanePrice | null>, prompt: string, maxTokens: number | null): CompareEstimate {
  const usage = { input: estimateTokens(prompt), output: Math.min(maxTokens ?? ASSUMED_OUTPUT_TOKENS, ASSUMED_OUTPUT_TOKENS) }
  const costs = prices.map((price) => costOf(price, usage))
  return {
    total: costs.reduce<number>((sum, cost) => sum + (cost ?? 0), 0),
    unknown: costs.filter((cost) => cost === null).length
  }
}

/** 找出唯一的最小值；并列或不足两个可比时不评选 */
export function bestIndex(values: Array<number | null | undefined>): number | null {
  const known = values.filter((value): value is number => value != null)
  if (known.length < 2) return null
  const min = Math.min(...known)
  return known.filter((value) => value === min).length === 1 ? values.indexOf(min) : null
}

const STORAGE_KEY = 'studio_compare_lanes'

export function loadLanes(): CompareLane[] {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as Array<Partial<CompareLane>>
    if (!Array.isArray(saved)) return []
    return saved
      .filter((lane) => typeof lane?.model === 'string' && (lane.keyId === null || typeof lane.keyId === 'number'))
      .slice(0, MAX_LANES)
      .map((lane, index) => ({ id: index + 1, keyId: lane.keyId ?? null, model: lane.model! }))
  } catch {
    return []
  }
}

export function saveLanes(lanes: CompareLane[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lanes.map(({ keyId, model }) => ({ keyId, model }))))
  } catch {
    // 存不进去只影响下次打开时的默认选择
  }
}
