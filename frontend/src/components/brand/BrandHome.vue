<template>
  <div data-testid="default-home" class="bg-white text-gray-900 dark:bg-dark-950 dark:text-white">
    <!-- 首屏固定为夜色，不随主题变化 -->
    <div class="dark">
      <section class="relative flex min-h-[100svh] flex-col overflow-hidden bg-dark-950 text-white">
        <SilkMark
          class="!absolute inset-0"
          :placement="{ x: 0.4, y: 0.1, scale: 0.6 }"
          :narrow-placement="{ x: 0.12, y: 0.4, scale: 0.34 }"
        />

        <header class="relative z-20 py-5">
          <nav class="mx-auto flex max-w-7xl items-center justify-between gap-3 px-5 sm:px-10">
            <div class="flex min-w-0 items-center gap-3">
              <img :src="siteLogo || '/logo.svg'" alt="" class="h-9 w-9 shrink-0 rounded-lg object-contain" />
              <span class="truncate text-base font-semibold">{{ siteName }}</span>
            </div>
            <div class="flex shrink-0 items-center gap-1 sm:gap-2">
              <a v-if="docUrl" :href="docUrl" target="_blank" rel="noopener noreferrer" class="btn-ghost btn-sm hidden sm:block">{{ t('home.docs') }}</a>
              <router-link v-if="showModelPlaza" to="/model-plaza" class="btn-ghost btn-sm hidden sm:block">{{ t('nav.modelPlaza') }}</router-link>
              <LocaleSwitcher />
              <button
                type="button"
                class="btn-ghost rounded-lg p-2"
                :title="isDark ? t('home.switchToLight') : t('home.switchToDark')"
                :aria-label="isDark ? t('home.switchToLight') : t('home.switchToDark')"
                @click="emit('toggle-theme')"
              >
                <Icon :name="isDark ? 'sun' : 'moon'" size="md" />
              </button>
              <router-link :to="entryPath" class="btn btn-secondary btn-sm">
                {{ isAuthenticated ? t('home.dashboard') : t('home.login') }}
              </router-link>
            </div>
          </nav>
        </header>

        <div class="pointer-events-none relative z-10 mx-auto mt-auto w-full max-w-7xl px-5 pb-12 pt-[42svh] sm:px-10 sm:pb-16 lg:pt-10">
          <h1 class="font-display font-black leading-[1.04] tracking-tight" :class="locale === 'zh' ? 'text-[clamp(3.25rem,9.2vw,8.5rem)]' : 'text-[clamp(2.75rem,6.2vw,5.75rem)]'">
            <span class="hero-line"><span>{{ t('brandHome.titleLine1') }}</span></span>
            <span class="hero-line"><span class="[animation-delay:120ms]">{{ t('brandHome.titleLine2') }}</span></span>
          </h1>
          <div class="hero-fade mt-7 flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between">
            <div class="max-w-xl">
              <p class="font-medium text-primary-300">{{ siteSubtitle }}</p>
              <p class="mt-2 text-lg leading-relaxed text-dark-100">{{ t('brandHome.lead') }}</p>
            </div>
            <div class="pointer-events-auto flex flex-wrap gap-3">
              <router-link :to="entryPath" class="btn btn-lg bg-amber-400 font-semibold text-dark-950 hover:bg-amber-300">
                {{ isAuthenticated ? t('home.goToDashboard') : t('home.getStarted') }}
              </router-link>
              <router-link to="/arena" class="btn btn-lg border border-dark-400 text-white hover:border-white">{{ t('brandHome.tryArena') }}</router-link>
            </div>
          </div>
        </div>
      </section>
    </div>

    <main>
      <!-- 盲测示例：静态内容，仅演示玩法 -->
      <section ref="stage" class="mx-auto max-w-7xl px-5 py-24 sm:px-10 lg:py-32">
        <div class="flex flex-wrap items-baseline justify-between gap-3">
          <h2 class="font-display text-4xl font-black tracking-tight sm:text-6xl">{{ t('brandHome.demo.title') }}</h2>
          <span class="text-gray-500 dark:text-dark-300">{{ t('brandHome.demo.note') }}</span>
        </div>
        <p class="mt-6 text-xl text-gray-600 dark:text-dark-100 sm:text-2xl">{{ t('brandHome.demo.prompt') }}</p>

        <div class="mt-10 grid gap-4 md:grid-cols-2">
          <button
            v-for="(option, index) in demoOptions"
            :key="option.label"
            type="button"
            class="flex min-h-[17rem] flex-col rounded-3xl p-7 text-left transition-[background-color,color,opacity,transform] duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-dark-950 sm:p-9"
            :class="
              picked === null
                ? 'bg-gray-100 hover:-translate-y-1 hover:bg-primary-100 dark:bg-dark-900 dark:hover:bg-dark-800'
                : picked === index
                  ? 'bg-amber-400 text-dark-950'
                  : 'bg-gray-100 opacity-60 hover:opacity-100 dark:bg-dark-900'
            "
            :aria-pressed="picked === index"
            @click="pick(index)"
          >
            <span class="flex items-center justify-between font-semibold">
              <span>{{ option.label }}</span>
              <span v-if="picked === index">{{ t('brandHome.demo.picked') }}</span>
            </span>
            <span class="mt-6 block text-xl leading-relaxed sm:text-2xl sm:leading-relaxed">
              <span>{{ option.answer.slice(0, typed[index]) }}</span><span class="opacity-0">{{ option.answer.slice(typed[index]) }}</span>
            </span>
            <span class="mt-auto block pt-6" :class="picked === null && 'invisible'">{{ option.style }}</span>
          </button>
        </div>
        <p class="mt-6 text-gray-600 dark:text-dark-200" aria-live="polite">
          {{ picked === null ? t('brandHome.demo.hint') : t('brandHome.demo.after') }}
        </p>
      </section>

      <!-- 三笔 = 三步 -->
      <section class="dark">
        <div class="overflow-hidden bg-dark-950 text-white">
          <div class="mx-auto grid max-w-7xl gap-8 px-5 py-20 sm:px-10 lg:grid-cols-2 lg:gap-16 lg:py-28">
            <div class="relative h-72 lg:h-auto">
              <SilkMark class="silk-fade !absolute -inset-x-10 -inset-y-10 lg:-inset-x-32 lg:-inset-y-20" :active="step" :placement="{ x: 0, y: 0, scale: 0.58 }" />
            </div>
            <div class="min-w-0">
              <h2 class="font-display whitespace-pre-line text-balance text-4xl font-black !leading-[1.2] tracking-tight sm:text-5xl">{{ t('brandHome.steps.title') }}</h2>
              <ol class="mt-10">
                <li v-for="(item, index) in steps" :key="item.title" class="border-t border-dark-700 last:border-b">
                  <button
                    type="button"
                    class="flex w-full items-center gap-4 py-5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    :aria-expanded="step === index"
                    @click="step = index"
                  >
                    <XiaoMark :active="index" class="h-7 w-9 shrink-0 text-primary-300" />
                    <span class="text-xl font-semibold transition-colors sm:text-2xl" :class="step === index ? 'text-white' : 'text-dark-300 hover:text-white'">{{ item.title }}</span>
                  </button>
                  <div class="grid transition-[grid-template-rows] duration-300" :class="step === index ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'" :inert="step !== index">
                    <div class="min-h-0 overflow-hidden">
                      <p class="leading-relaxed text-dark-100">{{ item.desc }}</p>
                      <div class="mb-6 mt-4 rounded-2xl bg-dark-900 p-5">
                        <div class="flex items-center justify-between gap-3 text-sm text-dark-200">
                          <span>{{ item.caption }}</span>
                          <button type="button" class="rounded-lg px-2 py-1 hover:bg-dark-800 hover:text-white" @click="copyToClipboard(item.code)">
                            {{ copied ? t('common.copied') : t('common.copy') }}
                          </button>
                        </div>
                        <pre class="mt-3 overflow-x-auto font-mono text-sm leading-relaxed text-dark-50"><code>{{ item.code }}</code></pre>
                      </div>
                    </div>
                  </div>
                </li>
              </ol>
            </div>
          </div>
        </div>
      </section>

      <section class="mx-auto max-w-7xl px-5 py-24 sm:px-10 lg:py-32">
        <div class="grid gap-x-10 gap-y-16 md:grid-cols-3">
          <!-- 示意图：只表达机制，不含真实数据 -->
          <article>
            <div class="flex h-40 flex-col justify-center gap-4" aria-hidden="true">
              <div v-for="width in [72, 46, 88]" :key="width" class="flex items-center gap-4">
                <span class="h-2.5 rounded-full bg-primary-600 dark:bg-primary-400" :style="{ width: `${width * 0.6}%` }"></span>
                <span class="h-px flex-1 bg-gray-300 dark:bg-dark-600"></span>
                <span class="h-2.5 rounded-full bg-amber-400" :style="{ width: `${width * 0.16}%` }"></span>
              </div>
            </div>
            <h3 class="mt-6 text-2xl font-bold">{{ t('brandHome.facts.billing.title') }}</h3>
            <p class="mt-3 leading-relaxed text-gray-600 dark:text-dark-200">{{ t('brandHome.facts.billing.desc') }}</p>
          </article>
          <article>
            <svg viewBox="0 0 320 160" fill="none" class="h-40 w-full" preserveAspectRatio="xMinYMid meet" aria-hidden="true">
              <path d="M10 80H90C130 80 130 32 170 32H196" class="stroke-gray-300 dark:stroke-dark-500" stroke-width="3" stroke-linecap="round" />
              <path d="M200 22l20 20M220 22l-20 20" class="stroke-gray-500 dark:stroke-dark-300" stroke-width="3" stroke-linecap="round" />
              <path d="M10 80H90C130 80 130 128 170 128H290" class="reroute stroke-amber-500 dark:stroke-amber-400" stroke-width="5" stroke-linecap="round" />
              <circle cx="298" cy="128" r="10" class="fill-amber-500 dark:fill-amber-400" />
              <circle cx="12" cy="80" r="10" class="fill-primary-600 dark:fill-primary-400" />
            </svg>
            <h3 class="mt-6 text-2xl font-bold">{{ t('brandHome.facts.routing.title') }}</h3>
            <p class="mt-3 leading-relaxed text-gray-600 dark:text-dark-200">{{ t('brandHome.facts.routing.desc') }}</p>
          </article>
          <article>
            <div class="flex h-40 items-end gap-4" aria-hidden="true">
              <div v-for="(level, index) in [58, 100, 34, 76]" :key="index" class="relative h-full w-12 overflow-hidden rounded-2xl bg-gray-100 dark:bg-dark-900">
                <span class="absolute inset-x-0 bottom-0 rounded-2xl" :class="level === 100 ? 'bg-amber-400' : 'bg-primary-600 dark:bg-primary-400'" :style="{ height: `${level}%` }"></span>
              </div>
            </div>
            <h3 class="mt-6 text-2xl font-bold">{{ t('brandHome.facts.control.title') }}</h3>
            <p class="mt-3 leading-relaxed text-gray-600 dark:text-dark-200">{{ t('brandHome.facts.control.desc') }}</p>
          </article>
        </div>
      </section>

      <section class="bg-amber-400 text-dark-950">
        <div class="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 px-5 py-16 sm:px-10 lg:flex-row lg:items-center lg:py-20">
          <h2 class="font-display text-4xl font-black leading-tight tracking-tight sm:text-6xl">{{ t('brandHome.closing') }}</h2>
          <router-link to="/arena" class="btn btn-lg shrink-0 bg-dark-950 text-white hover:bg-dark-800">{{ t('brandHome.tryArena') }}</router-link>
        </div>
      </section>
    </main>

    <footer class="py-8 text-sm text-gray-500 dark:text-dark-300">
      <div class="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 sm:px-10">
        <span>&copy; {{ year }} {{ siteName }}</span>
        <a :href="UPSTREAM_URL" target="_blank" rel="noopener noreferrer" class="hover:text-gray-900 hover:underline dark:hover:text-white">
          {{ t('brandHome.basedOn', { name: UPSTREAM_NAME }) }}
        </a>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { buildGatewayUrl } from '@/api/url'
import LocaleSwitcher from '@/components/common/LocaleSwitcher.vue'
import Icon from '@/components/icons/Icon.vue'
import SilkMark from './SilkMark.vue'
import XiaoMark from './XiaoMark.vue'
import { useClipboard } from '@/composables/useClipboard'
import { UPSTREAM_NAME, UPSTREAM_URL } from '@/constants/upstream'

const props = defineProps<{
  siteName: string
  siteLogo: string
  siteSubtitle: string
  docUrl: string
  isDark: boolean
  isAuthenticated: boolean
  dashboardPath: string
  showModelPlaza: boolean
}>()
const emit = defineEmits<{ 'toggle-theme': [] }>()

const { t, locale } = useI18n()
const { copied, copyToClipboard } = useClipboard()

const entryPath = computed(() => (props.isAuthenticated ? props.dashboardPath : '/login'))
const year = new Date().getFullYear()
const step = ref(0)

const demoOptions = computed(() =>
  (['a', 'b'] as const).map((key) => ({
    label: t(`brandHome.demo.${key}.label`),
    answer: t(`brandHome.demo.${key}.answer`),
    style: t(`brandHome.demo.${key}.style`)
  }))
)

// 两个回答以不同速度同时“作答”，滚动到可见时开始
const TYPING_CHARS_PER_SECOND = [26, 19]
const stage = ref<HTMLElement | null>(null)
const picked = ref<number | null>(null)
const typed = ref([0, 0])
let typingFrame = 0
let stageObserver: IntersectionObserver | null = null

function finishTyping() {
  cancelAnimationFrame(typingFrame)
  typed.value = [Infinity, Infinity]
}

function startTyping() {
  const speedup = demoOptions.value[0].answer.length > 80 ? 2.4 : 1
  const startedAt = performance.now()
  const tick = (now: number) => {
    const seconds = (now - startedAt) / 1000
    typed.value = TYPING_CHARS_PER_SECOND.map((rate) => Math.floor(seconds * rate * speedup))
    if (demoOptions.value.every((option, index) => typed.value[index] >= option.answer.length)) finishTyping()
    else typingFrame = requestAnimationFrame(tick)
  }
  typingFrame = requestAnimationFrame(tick)
}

function pick(index: number) {
  finishTyping()
  picked.value = index
}

onMounted(() => {
  if (!stage.value || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    finishTyping()
    return
  }
  stageObserver = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return
    stageObserver?.disconnect()
    if (picked.value === null) startTyping()
  }, { threshold: 0.35 })
  stageObserver.observe(stage.value)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(typingFrame)
  stageObserver?.disconnect()
})

const baseUrl = buildGatewayUrl('/v1')
const steps = computed(() => [
  {
    title: t('brandHome.steps.key.title'),
    desc: t('brandHome.steps.key.desc'),
    caption: t('brandHome.steps.key.caption'),
    code: 'export API_KEY="sk-..."'
  },
  {
    title: t('brandHome.steps.connect.title'),
    desc: t('brandHome.steps.connect.desc'),
    caption: 'Python',
    code: `from openai import OpenAI

client = OpenAI(
    base_url="${baseUrl}",
    api_key=API_KEY,
)`
  },
  {
    title: t('brandHome.steps.compare.title'),
    desc: t('brandHome.steps.compare.desc'),
    caption: 'curl',
    code: `curl ${baseUrl}/chat/completions \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${t('brandHome.steps.compare.model')}",
    "messages": [{"role": "user", "content": "${t('brandHome.steps.compare.message')}"}]
  }'`
  }
])
</script>

<style scoped>
.hero-line {
  display: block;
  overflow: hidden;
  padding-bottom: 0.06em;
}
.hero-line > span {
  display: block;
  animation: hero-rise 0.9s cubic-bezier(0.16, 1, 0.3, 1) both;
}
.hero-fade { animation: hero-fade 0.8s 0.45s ease-out both; }
.silk-fade {
  mask-image: radial-gradient(closest-side, #000 62%, transparent);
}
.reroute {
  stroke-dasharray: 340;
  animation: reroute 3.6s cubic-bezier(0.65, 0, 0.35, 1) infinite;
}
@keyframes hero-rise { from { transform: translateY(105%); } }
@keyframes hero-fade { from { opacity: 0; } }
@keyframes reroute {
  0% { stroke-dashoffset: 340; }
  45%, 100% { stroke-dashoffset: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .hero-line > span, .hero-fade, .silk-fade {
  mask-image: radial-gradient(closest-side, #000 62%, transparent);
}
.reroute { animation: none; }
}
</style>
