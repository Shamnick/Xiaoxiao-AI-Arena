<template>
  <div class="grid min-h-screen bg-white dark:bg-dark-950 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
    <aside class="relative hidden flex-col justify-between overflow-hidden bg-dark-950 p-12 text-white lg:flex">
      <SilkMark class="!absolute inset-0" :placement="{ x: 0.1, y: 0.26, scale: 0.42 }" />
      <router-link to="/home" class="relative text-lg font-semibold">{{ siteName }}</router-link>
      <div class="relative">
        <p class="font-display text-5xl font-black !leading-[1.18] tracking-tight xl:text-6xl">{{ t('brandHome.titleLine1') }}<br />{{ t('brandHome.titleLine2') }}</p>
        <p class="mt-5 max-w-md leading-relaxed text-dark-200">{{ t('brandHome.lead') }}</p>
      </div>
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
import SilkMark from '@/components/brand/SilkMark.vue'
import { sanitizeUrl } from '@/utils/url'

const { t } = useI18n()
const appStore = useAppStore()

const siteName = computed(() => appStore.siteName || '小小科技')
const siteLogo = computed(() => sanitizeUrl(appStore.siteLogo || '', { allowRelative: true, allowDataUrl: true }))
const siteSubtitle = computed(() => appStore.cachedPublicSettings?.site_subtitle || '小小科技 · AI 服务中转平台')
const settingsLoaded = computed(() => appStore.publicSettingsLoaded)


onMounted(() => {
  appStore.fetchPublicSettings()
})
</script>
