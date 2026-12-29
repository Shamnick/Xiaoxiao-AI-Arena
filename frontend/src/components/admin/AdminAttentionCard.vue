<template>
  <section id="attention" class="card scroll-mt-24 p-6" :aria-label="t('features.adminAttention.title')">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 class="font-semibold text-gray-900 dark:text-white">{{ t('features.adminAttention.title') }}</h2>
        <p class="mt-1 text-xs text-gray-500 dark:text-dark-300">{{ t('features.adminAttention.subtitle') }}</p>
      </div>
      <div class="flex items-center gap-2">
        <span
          v-if="attention"
          class="rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums"
          :class="attention.alerts_total > 0 ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200'"
        >
          {{ attention.alerts_total > 0 ? t('features.adminAttention.alertsTotal', { count: attention.alerts_total }) : t('features.adminAttention.noAlerts') }}
        </span>
        <button type="button" class="btn btn-secondary btn-sm" :disabled="loading" :aria-label="t('common.refresh')" @click="load">
          <Icon name="refresh" size="sm" :class="loading && 'animate-spin'" />
        </button>
      </div>
    </div>

    <div v-if="!attention && loading" class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Skeleton v-for="n in 4" :key="n" height="4.5rem" />
    </div>
    <template v-else-if="attention">
      <div class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <router-link to="/admin/accounts" class="rounded-xl border border-gray-200 p-4 transition-colors hover:border-primary-400/60 dark:border-primary-400/20">
          <p class="flex items-center gap-1.5 text-xs text-gray-500 dark:text-dark-300"><Icon name="exclamationTriangle" size="xs" class="text-red-500" />{{ t('features.adminAttention.errorAccounts') }}</p>
          <p class="mt-1 text-2xl font-bold tabular-nums" :class="attention.accounts.error > 0 ? 'text-red-700 dark:text-red-300' : 'text-gray-900 dark:text-white'">{{ attention.accounts.error }}</p>
          <p class="mt-1 text-xs text-gray-400 dark:text-dark-400">{{ t('features.adminAttention.viewAccounts') }}</p>
        </router-link>
        <router-link to="/admin/accounts" class="rounded-xl border border-gray-200 p-4 transition-colors hover:border-primary-400/60 dark:border-primary-400/20">
          <p class="flex items-center gap-1.5 text-xs text-gray-500 dark:text-dark-300"><Icon name="clock" size="xs" class="text-amber-500" />{{ t('features.adminAttention.ratelimitAccounts') }}</p>
          <p class="mt-1 text-2xl font-bold tabular-nums" :class="attention.accounts.ratelimit > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-gray-900 dark:text-white'">{{ attention.accounts.ratelimit }}</p>
          <p class="mt-1 text-xs text-gray-400 dark:text-dark-400">{{ attention.accounts.overload }} {{ t('features.adminAttention.overloadAccounts') }}</p>
        </router-link>
        <router-link to="/admin/subscriptions" class="rounded-xl border border-gray-200 p-4 transition-colors hover:border-primary-400/60 dark:border-primary-400/20">
          <p class="flex items-center gap-1.5 text-xs text-gray-500 dark:text-dark-300"><Icon name="creditCard" size="xs" class="text-primary-500" />{{ t('features.adminAttention.expiring') }}</p>
          <p class="mt-1 text-2xl font-bold tabular-nums text-gray-900 dark:text-white">{{ attention.subscriptions.expiring_count }}</p>
          <p class="mt-1 text-xs text-gray-400 dark:text-dark-400">{{ t('features.adminAttention.expiringWithin', { days: attention.subscriptions.expiring_within_days }) }}</p>
        </router-link>
        <div class="rounded-xl border border-gray-200 p-4 dark:border-primary-400/20">
          <p class="flex items-center gap-1.5 text-xs text-gray-500 dark:text-dark-300"><Icon name="users" size="xs" class="text-primary-500" />{{ t('features.adminAttention.todayNewUsers') }}</p>
          <p class="mt-1 text-2xl font-bold tabular-nums text-gray-900 dark:text-white">{{ attention.users.today_new }}</p>
          <p class="mt-1 text-xs text-gray-400 dark:text-dark-400">{{ attention.users.active_users }} {{ t('features.adminAttention.activeUsers') }}</p>
        </div>
      </div>

      <div class="mt-4 border-t border-gray-100 pt-4 dark:border-dark-800">
        <div class="flex items-center justify-between gap-3">
          <h3 class="text-sm font-semibold text-gray-900 dark:text-white">{{ t('features.adminAttention.expiring') }}</h3>
          <router-link to="/admin/subscriptions" class="text-xs font-medium text-primary-700 hover:underline dark:text-primary-300">{{ t('features.adminAttention.viewSubscriptions') }} →</router-link>
        </div>
        <p v-if="!attention.subscriptions.expiring.length" class="mt-2 text-sm text-gray-500 dark:text-dark-300">{{ t('features.adminAttention.noExpiring') }}</p>
        <ul v-else class="mt-2 divide-y divide-gray-100 dark:divide-dark-800">
          <li v-for="item in attention.subscriptions.expiring.slice(0, 5)" :key="item.id" class="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
            <span class="min-w-0 truncate text-gray-800 dark:text-dark-100">
              {{ item.username || item.email || `#${item.user_id}` }}
              <span class="text-xs text-gray-400">· {{ item.group_name || `#${item.group_id}` }}</span>
            </span>
            <span class="flex items-center gap-2 text-xs text-gray-500 dark:text-dark-300">
              <span>{{ formatDateTime(item.expires_at) }}</span>
              <span class="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">{{ t('features.adminAttention.daysRemaining', { days: item.days_remaining }) }}</span>
            </span>
          </li>
        </ul>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '@/components/icons/Icon.vue'
import Skeleton from '@/components/common/Skeleton.vue'
import { adminAPI } from '@/api/admin'
import type { AdminDashboardAttention } from '@/api/admin/dashboard'
import { formatDateTime } from '@/utils/format'

const { t } = useI18n()
const attention = ref<AdminDashboardAttention | null>(null)
const loading = ref(false)

async function load() {
  loading.value = true
  try {
    attention.value = await adminAPI.dashboard.getAttention()
  } catch (error) {
    console.warn('Failed to load admin attention:', error)
  } finally {
    loading.value = false
  }
}

onMounted(() => { void load() })
</script>
