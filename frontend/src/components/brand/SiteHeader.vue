<template>
  <!-- 首页、模型广场、创作台和 API 文档共用的顶部导航 -->
  <header
    class="inset-x-0 top-0 z-30 border-b transition-colors duration-300"
    :class="[
      overlay ? 'fixed' : 'sticky',
      overlay && !scrolled && !menuOpen
        ? 'border-transparent'
        : 'border-gray-200 bg-gray-50/90 backdrop-blur-md dark:border-primary-400/20 dark:bg-dark-950/70'
    ]"
  >
    <div v-if="overlay" class="absolute inset-x-0 top-0 h-[3px] origin-left bg-gradient-to-r from-primary-400 via-[#8d8bff] to-neon-400" :style="{ transform: `scaleX(${progress})` }" aria-hidden="true"></div>
    <nav class="mx-auto flex max-w-[96rem] items-center justify-between gap-3 px-4 py-3 sm:px-8" :aria-label="t('siteNav.label')">
      <router-link to="/home" class="flex min-w-0 items-center gap-2 sm:gap-3">
        <img :src="siteLogo || '/logo.svg'" alt="" class="logo-glow h-8 w-8 shrink-0 sm:h-10 sm:w-10 object-contain" />
        <span class="min-w-0">
          <span class="text-neon line-clamp-2 text-base font-bold leading-tight sm:text-xl">{{ siteName }}</span>
          <span class="hidden font-mono text-[10px] tracking-[0.32em] text-primary-700 dark:text-primary-400 sm:block" aria-hidden="true">AI GATEWAY</span>
        </span>
      </router-link>

      <div class="hidden items-center gap-1 md:flex">
        <router-link v-for="link in links" :key="link.to" :to="link.to" class="nav-link" active-class="nav-link-active">{{ link.label }}</router-link>
      </div>

      <div class="flex shrink-0 items-center gap-1 sm:gap-3">
        <LocaleSwitcher />
        <router-link :to="entry" class="btn btn-primary !rounded-full whitespace-nowrap !px-4 sm:!px-6">
          {{ authStore.isAuthenticated ? t('home.dashboard') : t('home.login') }}
        </router-link>
        <button type="button" class="btn-ghost btn-icon md:hidden" :aria-expanded="menuOpen" :aria-label="t('common.toggleMenu')" @click="menuOpen = !menuOpen">
          <Icon :name="menuOpen ? 'x' : 'menu'" />
        </button>
      </div>
    </nav>
    <div v-if="menuOpen" class="grid gap-1 px-4 pb-4 md:hidden">
      <router-link v-for="link in links" :key="link.to" :to="link.to" class="rounded-xl px-4 py-3 text-base text-gray-700 dark:text-dark-100" active-class="bg-primary-400/15 !text-primary-700 dark:!text-primary-300" @click="menuOpen = false">{{ link.label }}</router-link>
    </div>
  </header>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import LocaleSwitcher from '@/components/common/LocaleSwitcher.vue'
import Icon from '@/components/icons/Icon.vue'
import { useAppStore, useAuthStore } from '@/stores'
import { FeatureFlags, isFeatureFlagEnabled } from '@/utils/featureFlags'
import { localizeSiteName } from '@/utils/brand'
import { sanitizeUrl } from '@/utils/url'

/** overlay：浮在首屏画面上，滚动后才出现底色，并显示阅读进度 */
const props = defineProps<{ overlay?: boolean }>()

const { t } = useI18n()
const route = useRoute()
const appStore = useAppStore()
const authStore = useAuthStore()
const scrolled = ref(false)
const progress = ref(0)
const menuOpen = ref(false)

const settings = computed(() => appStore.cachedPublicSettings)
const siteName = computed(() => localizeSiteName(settings.value?.site_name || appStore.siteName, t))
const siteLogo = computed(() => sanitizeUrl(settings.value?.site_logo || appStore.siteLogo || '', { allowRelative: true, allowDataUrl: true }))
const showPlaza = computed(() =>
  isFeatureFlagEnabled(FeatureFlags.modelPlaza) && (authStore.isAuthenticated || settings.value?.model_plaza_require_auth !== true))
const links = computed(() => [
  { to: '/home', label: t('siteNav.home') },
  ...(showPlaza.value ? [{ to: '/model-plaza', label: t('siteNav.models') }] : []),
  { to: '/studio', label: t('siteNav.studio') },
  { to: '/docs', label: t('siteNav.docs') }
])
/** 登录后回到当前页面；首页没有必要带上 */
const entry = computed(() => {
  if (authStore.isAuthenticated) return authStore.isAdmin ? '/admin/dashboard' : '/dashboard'
  return props.overlay ? '/login' : { path: '/login', query: { redirect: route.fullPath } }
})

function onScroll() {
  scrolled.value = window.scrollY > 40
  progress.value = window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
}
onMounted(() => {
  if (!props.overlay) return
  window.addEventListener('scroll', onScroll, { passive: true })
  onScroll()
})
onBeforeUnmount(() => window.removeEventListener('scroll', onScroll))
</script>

<style scoped>
.nav-link {
  @apply relative rounded-lg px-4 py-2 text-[15px] text-gray-600 transition-colors hover:text-gray-950 dark:text-dark-200 dark:hover:text-white;
}
.nav-link::after {
  content: '';
  position: absolute;
  inset: auto 1rem 0.1rem;
  height: 2px;
  background: linear-gradient(90deg, rgb(var(--c-primary-400)), rgb(var(--c-neon-400)));
  transform: scaleX(0);
  transition: transform 0.3s ease;
}
.nav-link-active { @apply font-semibold text-gray-950 dark:text-white; }
.nav-link:hover::after, .nav-link-active::after { transform: scaleX(1); }
</style>
