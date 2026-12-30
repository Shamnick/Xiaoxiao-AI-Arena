<template>
  <div v-if="user" class="group/pulse relative">
    <router-link
      :to="isAdmin ? '/admin/dashboard' : '/usage'"
      class="flex items-center gap-2 rounded-xl border border-gray-200/80 bg-white/60 px-2.5 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:border-primary-400/60 hover:text-gray-950 dark:border-primary-400/20 dark:bg-dark-950/40 dark:text-dark-100 dark:hover:text-white"
      :aria-label="t('features.pulse.title')"
    >
      <span class="relative flex h-2 w-2" aria-hidden="true">
        <span class="absolute inline-flex h-full w-full rounded-full bg-primary-400 opacity-60 motion-safe:animate-ping"></span>
        <span class="relative inline-flex h-2 w-2 rounded-full bg-primary-500 dark:bg-primary-300"></span>
      </span>
      <span class="hidden whitespace-nowrap sm:inline">
        <span class="hidden 2xl:inline">{{ t('features.pulse.title') }}</span>
        <span class="2xl:ml-1 font-semibold tabular-nums text-primary-700 dark:text-primary-300">{{ pulse ? formatCost(pulse.today_actual_cost) : '—' }}</span>
      </span>
      <span
        v-if="isAdmin && alertsCount > 0"
        class="rounded-full bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-200"
      >
        {{ t('features.pulse.adminAlerts', { count: alertsCount }) }}
      </span>
    </router-link>

    <div
      data-test="pulse-details"
      class="invisible absolute right-0 top-full z-40 w-64 pt-2 text-xs opacity-0 transition-opacity group-focus-within/pulse:visible group-focus-within/pulse:opacity-100 group-hover/pulse:visible group-hover/pulse:opacity-100"
    >
      <div class="rounded-xl border border-gray-200 bg-white p-3 shadow-xl dark:border-dark-700 dark:bg-dark-800">
      <p class="mb-2 font-semibold text-gray-900 dark:text-white">{{ t('features.pulse.title') }}</p>
      <p v-if="!pulse && loading" class="text-gray-500 dark:text-dark-300">{{ t('features.pulse.loading') }}</p>
      <p v-else-if="!pulse" class="text-gray-500 dark:text-dark-300">{{ t('features.pulse.unavailable') }}</p>
      <dl v-else class="space-y-1.5">
        <div class="flex items-center justify-between gap-3">
          <dt class="text-gray-500 dark:text-dark-300">{{ t('features.pulse.todaySpend') }}</dt>
          <dd class="font-semibold tabular-nums text-gray-900 dark:text-white">{{ formatCost(pulse.today_actual_cost) }}</dd>
        </div>
        <div class="flex items-center justify-between gap-3">
          <dt class="text-gray-500 dark:text-dark-300">{{ t('features.pulse.todayRequests') }}</dt>
          <dd class="tabular-nums text-gray-900 dark:text-white">{{ formatNumber(pulse.today_requests) }}</dd>
        </div>
        <div class="flex items-center justify-between gap-3">
          <dt class="text-gray-500 dark:text-dark-300">{{ t('features.pulse.todayTokens') }}</dt>
          <dd class="tabular-nums text-gray-900 dark:text-white">{{ formatTokensK(pulse.today_tokens) }}</dd>
        </div>
        <div class="flex items-center justify-between gap-3">
          <dt class="text-gray-500 dark:text-dark-300">{{ t('features.pulse.rpm') }}</dt>
          <dd class="tabular-nums text-gray-900 dark:text-white">{{ formatNumber(pulse.rpm) }}</dd>
        </div>
        <div class="flex items-center justify-between gap-3">
          <dt class="text-gray-500 dark:text-dark-300">{{ t('features.pulse.tpm') }}</dt>
          <dd class="tabular-nums text-gray-900 dark:text-white">{{ formatTokensK(pulse.tpm) }}</dd>
        </div>
        <div class="flex items-center justify-between gap-3 border-t border-gray-100 pt-1.5 dark:border-dark-700">
          <dt class="text-gray-500 dark:text-dark-300">{{ t('features.pulse.activeKeys') }}</dt>
          <dd class="tabular-nums text-gray-900 dark:text-white">{{ pulse.active_api_keys }} / {{ pulse.total_api_keys }}</dd>
        </div>
      </dl>
      <div v-if="isAdmin" class="mt-2 border-t border-gray-100 pt-2 dark:border-dark-700">
        <router-link to="/admin/dashboard" class="text-primary-700 hover:underline dark:text-primary-300">{{ t('features.pulse.adminAlertsTitle') }}</router-link>
      </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { adminAPI } from '@/api/admin'
import { usageAPI, type UsagePulse } from '@/api/usage'
import { useAuthStore } from '@/stores'
import { formatNumber, formatTokensK } from '@/utils/format'

const REFRESH_MS = 60_000
const { t } = useI18n()
const authStore = useAuthStore()
const user = computed(() => authStore.user)
const isAdmin = computed(() => authStore.isAdmin)
const pulse = ref<UsagePulse | null>(null)
const alertsCount = ref(0)
const loading = ref(false)
let timer: ReturnType<typeof setInterval> | null = null

function formatCost(value: number) {
  if (!Number.isFinite(value)) return '$0.00'
  return `$${value.toFixed(value !== 0 && Math.abs(value) < 0.01 ? 4 : 2)}`
}

async function loadPulse() {
  if (!authStore.isAuthenticated) {
    pulse.value = null
    return
  }
  loading.value = true
  try {
    pulse.value = await usageAPI.getPulse()
  } catch {
    // 保留上次结果，避免头部闪烁
  } finally {
    loading.value = false
  }
}

async function loadAlerts() {
  if (!authStore.isAuthenticated || !authStore.isAdmin) {
    alertsCount.value = 0
    return
  }
  try {
    const attention = await adminAPI.dashboard.getAttention()
    alertsCount.value = attention.alerts_total
  } catch {
    // 忽略巡检读取失败
  }
}

function refresh() {
  void loadPulse()
  void loadAlerts()
}

watch(() => authStore.isAuthenticated, (authenticated) => {
  if (authenticated) refresh()
  else {
    pulse.value = null
    alertsCount.value = 0
  }
})

onMounted(() => {
  refresh()
  timer = setInterval(() => {
    if (document.visibilityState === 'visible') refresh()
  }, REFRESH_MS)
})

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})
</script>
