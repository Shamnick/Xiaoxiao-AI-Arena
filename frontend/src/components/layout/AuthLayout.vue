<template>
  <div class="grid min-h-screen bg-white dark:bg-dark-950 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
    <aside class="hidden flex-col justify-between bg-dark-900 p-12 text-white lg:flex">
      <router-link to="/home" class="text-lg font-semibold">{{ siteName }}</router-link>
      <div>
        <XiaoMark class="h-28 w-36 text-primary-300" />
        <p class="mt-10 text-4xl font-bold leading-tight">{{ t('brandHome.titleLine1') }}<br />{{ t('brandHome.titleLine2') }}</p>
        <p class="mt-5 max-w-md leading-relaxed text-dark-200">{{ t('brandHome.lead') }}</p>
      </div>
      <p class="text-sm text-dark-300">&copy; {{ currentYear }} {{ siteName }}</p>
    </aside>

    <main class="flex min-w-0 items-center justify-center px-5 py-10 sm:px-8">
      <div class="w-full max-w-md">
        <div class="mb-8 flex min-h-12 items-center gap-3">
          <!-- Custom Logo or Default Logo -->
          <template v-if="settingsLoaded">
            <img :src="siteLogo || '/logo.svg'" alt="" class="h-12 w-12 shrink-0 rounded-xl object-contain" />
            <div class="min-w-0">
              <h1 class="truncate text-lg font-semibold text-gray-900 dark:text-white">{{ siteName }}</h1>
              <p class="text-sm text-gray-500 dark:text-dark-300">{{ siteSubtitle }}</p>
            </div>
          </template>
        </div>
        <slot />
        <div class="mt-6 text-center text-sm"><slot name="footer" /></div>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAppStore } from '@/stores'
import XiaoMark from '@/components/brand/XiaoMark.vue'
import { sanitizeUrl } from '@/utils/url'

const { t } = useI18n()
const appStore = useAppStore()

const siteName = computed(() => appStore.siteName || '小小科技')
const siteLogo = computed(() => sanitizeUrl(appStore.siteLogo || '', { allowRelative: true, allowDataUrl: true }))
const siteSubtitle = computed(() => appStore.cachedPublicSettings?.site_subtitle || '小小科技 · AI 服务中转平台')
const settingsLoaded = computed(() => appStore.publicSettingsLoaded)

const currentYear = computed(() => new Date().getFullYear())

onMounted(() => {
  appStore.fetchPublicSettings()
})
</script>
