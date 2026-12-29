<template>
  <section id="usage-insights" class="card scroll-mt-24 p-5 sm:p-6" :aria-label="t('features.insights.title')">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 class="text-lg font-bold text-gray-900 dark:text-white">{{ t('features.insights.title') }}</h2>
        <p class="mt-1 text-sm text-gray-500 dark:text-dark-300">{{ t('features.insights.subtitle') }}</p>
      </div>
      <button v-if="insights" type="button" class="btn btn-secondary btn-sm" :disabled="loading" @click="load">
        <Icon name="refresh" size="sm" :class="loading && 'animate-spin'" />{{ t('common.refresh') }}
      </button>
    </div>

    <div v-if="loading && !insights" class="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Skeleton v-for="n in 4" :key="n" height="4.5rem" />
    </div>
    <p v-else-if="!insights" class="mt-5 text-sm text-gray-500 dark:text-dark-300">{{ t('features.insights.noData') }}</p>
    <template v-else>
      <dl class="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div class="rounded-xl border border-gray-200 p-4 dark:border-primary-400/20">
          <dt class="text-xs text-gray-500 dark:text-dark-300">{{ t('features.insights.monthCost') }}</dt>
          <dd class="mt-1 text-2xl font-bold tabular-nums text-gray-900 dark:text-white">{{ money(insights.month_actual_cost) }}</dd>
          <dd v-if="insights.month_over_month_percent !== null" class="mt-1 text-xs" :class="insights.month_over_month_percent > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-300'">
            {{ t('features.insights.mom') }} {{ insights.month_over_month_percent > 0 ? '+' : '' }}{{ insights.month_over_month_percent }}%
          </dd>
        </div>
        <div class="rounded-xl border border-gray-200 p-4 dark:border-primary-400/20">
          <dt class="text-xs text-gray-500 dark:text-dark-300">{{ t('features.insights.dailyAverage') }}</dt>
          <dd class="mt-1 text-2xl font-bold tabular-nums text-gray-900 dark:text-white">{{ money(insights.daily_average) }}</dd>
          <dd class="mt-1 text-xs text-gray-500 dark:text-dark-300">{{ insights.days_elapsed }} / {{ insights.days_in_month }}</dd>
        </div>
        <div class="rounded-xl border border-gray-200 p-4 dark:border-primary-400/20">
          <dt class="text-xs text-gray-500 dark:text-dark-300">{{ t('features.insights.projected') }}</dt>
          <dd class="mt-1 text-2xl font-bold tabular-nums text-primary-700 dark:text-primary-300">{{ money(insights.projected_cost) }}</dd>
          <dd class="mt-1 text-xs text-gray-500 dark:text-dark-300">{{ t('features.insights.projectedHint') }}</dd>
        </div>
        <div class="rounded-xl border border-gray-200 p-4 dark:border-primary-400/20">
          <dt class="text-xs text-gray-500 dark:text-dark-300">{{ t('features.insights.todayCost') }}</dt>
          <dd class="mt-1 text-2xl font-bold tabular-nums text-gray-900 dark:text-white">{{ money(insights.today_actual_cost) }}</dd>
          <dd class="mt-1 text-xs text-gray-500 dark:text-dark-300">{{ formatNumber(insights.today_requests) }} · {{ formatTokensK(insights.month_tokens) }}</dd>
        </div>
      </dl>

      <div class="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div>
          <h3 class="text-sm font-semibold text-gray-900 dark:text-white">{{ t('features.insights.topModels') }}</h3>
          <ul v-if="insights.top_models.length" class="mt-3 space-y-3">
            <li v-for="item in insights.top_models" :key="item.model">
              <div class="flex items-baseline justify-between gap-3 text-sm">
                <span class="min-w-0 truncate font-medium text-gray-800 dark:text-dark-100" :title="item.model">{{ item.model }}</span>
                <span class="shrink-0 tabular-nums text-gray-600 dark:text-dark-200">{{ money(item.actual_cost) }} <span class="text-xs text-gray-400">· {{ Math.round(item.share * 100) }}%</span></span>
              </div>
              <div class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-dark-800">
                <div class="h-full rounded-full bg-gradient-to-r from-primary-400 to-neon-400" :style="{ width: `${Math.min(100, Math.round(item.share * 100))}%` }"></div>
              </div>
            </li>
          </ul>
          <p v-else class="mt-3 text-sm text-gray-500 dark:text-dark-300">{{ t('features.insights.noModels') }}</p>
        </div>

        <div class="rounded-xl border border-gray-200 p-4 dark:border-primary-400/20">
          <h3 class="text-sm font-semibold text-gray-900 dark:text-white">{{ t('features.insights.budgetTitle') }}</h3>
          <form class="mt-3 flex gap-2" @submit.prevent="saveBudget">
            <input
              v-model="budgetInput"
              type="number"
              min="0"
              step="0.01"
              inputmode="decimal"
              class="input min-w-0 flex-1 !py-2 text-sm"
              :placeholder="t('features.insights.budgetPlaceholder')"
              :aria-label="t('features.insights.budgetPlaceholder')"
            >
            <button type="submit" class="btn btn-primary btn-sm shrink-0">{{ t('features.insights.budgetSave') }}</button>
          </form>
          <button v-if="insights.budget" type="button" class="mt-2 text-xs text-gray-500 hover:text-gray-800 dark:text-dark-300 dark:hover:text-white" @click="clearBudget">{{ t('features.insights.budgetClear') }}</button>

          <div v-if="insights.budget" class="mt-3 space-y-2">
            <div class="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-dark-800">
              <div
                class="h-full rounded-full transition-all duration-500"
                :class="budgetTone.bar"
                :style="{ width: `${Math.min(100, Math.round(insights.budget.usage_percent))}%` }"
              ></div>
            </div>
            <p class="text-sm font-medium" :class="budgetTone.text">{{ budgetMessage }}</p>
            <p class="text-xs text-gray-500 dark:text-dark-300">
              {{ money(insights.budget.spent) }} / {{ money(insights.budget.limit) }} · {{ t('features.insights.budgetRemaining', { amount: money(insights.budget.remaining) }) }}
            </p>
          </div>
        </div>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '@/components/icons/Icon.vue'
import Skeleton from '@/components/common/Skeleton.vue'
import { usageAPI, type UsageInsights } from '@/api/usage'
import { loadBudgetLimit, saveBudgetLimit } from '@/utils/budget'
import { formatNumber, formatTokensK } from '@/utils/format'
import { markOnboardingTask } from '@/utils/onboardingTasks'

const { t } = useI18n()
const insights = ref<UsageInsights | null>(null)
const loading = ref(false)
const budgetInput = ref(loadBudgetLimit() !== null ? String(loadBudgetLimit()) : '')

function money(value: number) {
  if (!Number.isFinite(value)) return '$0.0000'
  return `$${value.toFixed(value !== 0 && Math.abs(value) < 0.01 ? 6 : 4)}`
}

const budgetTone = computed(() => {
  const level = insights.value?.budget?.level
  if (level === 'exceeded') return { bar: 'bg-red-500', text: 'text-red-700 dark:text-red-300' }
  if (level === 'warning') return { bar: 'bg-amber-500', text: 'text-amber-700 dark:text-amber-300' }
  return { bar: 'bg-emerald-500', text: 'text-emerald-700 dark:text-emerald-300' }
})

const budgetMessage = computed(() => {
  const budget = insights.value?.budget
  if (!budget) return ''
  if (budget.exceeded) return t('features.insights.budgetExceeded')
  if (budget.projected_exceed) return t('features.insights.budgetProjectedExceed')
  if (budget.level === 'warning') return t('features.insights.budgetWarning')
  return t('features.insights.budgetOk')
})

async function load() {
  loading.value = true
  try {
    const budget = loadBudgetLimit()
    insights.value = await usageAPI.getInsights(budget ? { budget } : undefined)
    markOnboardingTask('insight_viewed')
  } catch (error) {
    console.warn('Failed to load usage insights:', error)
  } finally {
    loading.value = false
  }
}

function saveBudget() {
  const value = Number(budgetInput.value)
  if (!Number.isFinite(value) || value <= 0) {
    clearBudget()
    return
  }
  saveBudgetLimit(value)
  void load()
}

function clearBudget() {
  budgetInput.value = ''
  saveBudgetLimit(null)
  void load()
}

onMounted(() => { void load() })
</script>
