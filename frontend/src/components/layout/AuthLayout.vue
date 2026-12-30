<template>
  <!-- 登录相关页面固定为夜色：光丝铺满整屏，表单浮在右侧 -->
  <div class="nebula dark relative grid min-h-screen overflow-hidden bg-dark-950 text-white lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
    <SilkMark class="!absolute inset-0" :placement="{ x: -0.3, y: 0.2, scale: 0.56 }" :narrow-placement="{ x: 0.1, y: 0.86, scale: 0.3 }" />
    <aside class="relative hidden flex-col justify-between p-12 lg:flex">
      <router-link to="/home" class="relative flex items-center gap-3">
        <img :src="siteLogo || '/logo.svg'" alt="" class="logo-glow h-11 w-11 object-contain" />
        <span class="text-neon text-xl font-bold">{{ siteName }}</span>
      </router-link>
      <div class="relative">
        <p class="font-display text-5xl font-black !leading-[1.18] tracking-tight xl:text-6xl">{{ t('brandHome.titleLine1') }}<br /><span class="text-neon">{{ t('brandHome.titleLine2') }}</span></p>
        <p class="mt-5 max-w-md leading-relaxed text-dark-200">{{ t('brandHome.lead') }}</p>
      </div>
    </aside>

    <main class="relative flex min-w-0 items-center justify-center px-5 py-10 sm:px-8">
      <div class="w-full max-w-md rounded-3xl border border-primary-400/40 bg-dark-950/50 p-6 shadow-[0_0_70px_rgb(var(--c-primary-400)_/_0.16)] sm:p-9">
        <div class="mb-8 flex min-h-12 items-center gap-3">
          <!-- Custom Logo or Default Logo -->
          <template v-if="settingsLoaded">
            <img :src="siteLogo || '/logo.svg'" alt="" class="logo-glow h-12 w-12 shrink-0 object-contain" />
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
import { localizeSiteName, localizeSiteSubtitle } from '@/utils/brand'
import { sanitizeUrl } from '@/utils/url'

const { t } = useI18n()
const appStore = useAppStore()

const siteName = computed(() => localizeSiteName(appStore.siteName, t))
const siteLogo = computed(() => sanitizeUrl(appStore.siteLogo || '', { allowRelative: true, allowDataUrl: true }))
const siteSubtitle = computed(() => localizeSiteSubtitle(appStore.cachedPublicSettings?.site_subtitle, t))
const settingsLoaded = computed(() => appStore.publicSettingsLoaded)


onMounted(() => {
  appStore.fetchPublicSettings()
})
</script>
