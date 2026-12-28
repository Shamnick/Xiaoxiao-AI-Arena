import { computed } from 'vue'

/**
 * 图表统一配色。顺序固定且不循环：已校验色弱区分度与深色底上的对比度，
 * 超出 7 个类别时合并为「其他」（见 foldTail），不要另加颜色。
 */
const SERIES = ['#9887ef', '#e76624', '#00a888', '#d28e05', '#338ced', '#e24d8b', '#0aac23']

export const MAX_SERIES = SERIES.length
export const OTHER_COLOR = '#94a3b8'

const theme = computed(() => ({
  series: SERIES, text: '#a9b9d6', grid: '#17223d', surface: '#0a1226',
  tooltip: { backgroundColor: '#131e38', titleColor: '#ffffff', bodyColor: '#cfdaec', borderColor: '#22566a', borderWidth: 1 }
}))

export function useChartTheme() {
  return { theme, seriesColor: (index: number) => theme.value.series[index] ?? OTHER_COLOR }
}

/** 时间轴刻度：小时只显示时刻，日期只显示月日，完整时间留给提示框 */
export function timeTicks(labels: string[]) {
  return {
    maxRotation: 0,
    autoSkipPadding: 16,
    callback: (_value: unknown, index: number) => {
      const [date, time] = (labels[index] ?? '').split(/[ T]/)
      return time ? time.slice(0, 5) : date.replace(/^\d{4}-/, '')
    }
  }
}

export const LEGEND_LABELS = { usePointStyle: true, pointStyle: 'circle', boxWidth: 7, boxHeight: 7, padding: 14, font: { size: 11 } } as const

/** 前 7 项各用一色，其余合并为一项灰色「其他」；末项已是「其他」时并入其中。 */
export function foldTail(labels: string[], values: number[], otherLabel: string, lastIsOther = false) {
  const named = labels.length - (lastIsOther ? 1 : 0)
  const kept = Math.min(named, MAX_SERIES)
  if (kept === labels.length) return { labels, values, kept }
  return {
    labels: [...labels.slice(0, kept), otherLabel],
    values: [...values.slice(0, kept), values.slice(kept).reduce((sum, value) => sum + value, 0)],
    kept
  }
}
