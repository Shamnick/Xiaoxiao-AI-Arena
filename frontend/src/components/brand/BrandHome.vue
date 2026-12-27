<template>
  <!-- 首页固定为夜色：一张常驻画布贯穿整页，光丝与粒子网络随滚动变换形态 -->
  <div data-testid="default-home" class="dark relative bg-dark-950 text-white">
    <div class="nebula pointer-events-none fixed inset-x-0 top-0 h-[100lvh]" aria-hidden="true">
      <canvas v-show="supported" ref="canvas" class="h-full w-full"></canvas>
      <KnotMark v-if="!supported" class="absolute right-[8%] top-[12%] h-1/2 w-1/2 text-primary-500/30" />
    </div>

    <header class="fixed inset-x-0 top-0 z-20 border-b transition-colors duration-300" :class="scrolled ? 'border-primary-400/20 bg-dark-950/80 backdrop-blur-xl' : 'border-transparent'">
      <div class="absolute inset-x-0 top-0 h-[3px] origin-left bg-gradient-to-r from-primary-400 via-[#8d8bff] to-neon-400" :style="{ transform: `scaleX(${progress})` }" aria-hidden="true"></div>
      <nav class="mx-auto flex max-w-[88rem] items-center justify-between gap-4 px-5 py-4 sm:px-10">
        <button type="button" class="flex min-w-0 items-center gap-3 text-left" @click="goTo('top')">
          <img :src="siteLogo || '/logo.svg'" alt="" class="h-11 w-11 shrink-0 rounded-xl object-contain shadow-glow" />
          <span class="min-w-0">
            <span class="text-neon block truncate text-xl font-bold leading-tight">{{ siteName }}</span>
            <span class="block font-mono text-[10px] tracking-[0.32em] text-primary-400" aria-hidden="true">AI GATEWAY</span>
          </span>
        </button>
        <div class="hidden items-center gap-1 lg:flex">
          <button
            v-for="item in NAV"
            :key="item"
            type="button"
            class="nav-link relative rounded-lg px-4 py-2 text-[15px] transition-colors"
            :class="current === item ? 'nav-link-active text-white' : 'text-dark-200 hover:text-white'"
            :aria-current="current === item ? 'true' : undefined"
            @click="goTo(item)"
          >
            {{ t(`brandHome.nav.${item}`) }}
          </button>
          <router-link v-if="showModelPlaza" to="/model-plaza" class="px-4 py-2 text-[15px] text-dark-200 hover:text-white">{{ t('nav.modelPlaza') }}</router-link>
          <a v-if="docUrl" :href="docUrl" target="_blank" rel="noopener noreferrer" class="px-4 py-2 text-[15px] text-dark-200 hover:text-white">{{ t('home.docs') }}</a>
        </div>
        <div class="flex shrink-0 items-center gap-2 sm:gap-3">
          <LocaleSwitcher />
          <router-link :to="entryPath" class="btn btn-neon !rounded-full sm:px-7">
            {{ isAuthenticated ? t('home.dashboard') : t('home.login') }}
          </router-link>
        </div>
      </nav>
    </header>

    <main class="relative z-10">
      <section id="top" class="flex min-h-[100svh] flex-col justify-center overflow-hidden pb-14 pt-28">
        <div class="mx-auto grid w-full max-w-[88rem] items-center gap-12 px-5 sm:px-10 lg:grid-cols-[1.12fr_0.88fr] lg:gap-14">
          <div class="relative min-w-0">
            <span class="ghost-word" aria-hidden="true">AI GATEWAY</span>
            <p class="hero-fade relative inline-flex items-center gap-3 rounded-full border border-primary-400/40 bg-dark-950/70 px-5 py-2 text-sm text-primary-300">
              <span class="pulse-dot" aria-hidden="true"></span>{{ siteSubtitle }}
            </p>
            <h1 class="hero-title relative mt-6 break-words font-display font-black" :class="titleSize">{{ siteName }}</h1>
            <p class="hero-fade hero-tagline relative mt-3 font-display text-[clamp(1.75rem,3.5vw,3.35rem)] font-black leading-tight">{{ tagline }}</p>
            <p class="hero-fade relative mt-6 max-w-xl text-lg leading-relaxed text-dark-200">{{ t('brandHome.lead') }}</p>
            <div class="hero-fade relative mt-9 flex flex-wrap gap-4">
              <router-link :to="entryPath" class="btn btn-lg btn-neon">
                {{ isAuthenticated ? t('home.goToDashboard') : t('home.getStarted') }}
              </router-link>
              <button type="button" class="btn btn-lg btn-neon-line" @click="showStep(0)">{{ t('brandHome.howTo') }}</button>
              <button type="button" class="btn btn-lg btn-neon-hot relative" @click="goTo('failover')">
                {{ t('brandHome.tryFailover') }}
                <span class="absolute -right-3 -top-3 rotate-6 rounded-full bg-amber-300 px-2.5 py-0.5 text-xs font-bold text-dark-950">{{ t('brandHome.interactive') }}</span>
              </button>
            </div>
            <ul class="hero-fade relative mt-9 hidden flex-wrap gap-x-7 gap-y-2 text-sm text-dark-300 lg:flex">
              <li v-for="hint in ['scroll', 'click', 'hover']" :key="hint"><span class="mr-2 text-primary-400">{{ t(`brandHome.hints.${hint}.action`) }}</span>{{ t(`brandHome.hints.${hint}.effect`) }}</li>
            </ul>
          </div>
          <HeroTerminal :base-url="baseUrl" class="hero-terminal min-w-0" />
        </div>
      </section>

      <!-- 数字带：只写代码里能核对的数量 -->
      <section class="border-y border-primary-400/20 bg-dark-950/60">
        <dl class="mx-auto grid max-w-[88rem] grid-cols-2 gap-y-12 px-5 py-14 text-center sm:px-10 lg:grid-cols-4 lg:py-16">
          <div v-for="figure in figures" :key="figure.key" class="rise flex flex-col-reverse">
            <dt class="mt-4 text-dark-200">{{ t(`brandHome.figures.${figure.key}`) }}</dt>
            <dd class="figure text-neon-figure font-display text-6xl font-black leading-none sm:text-7xl">{{ figure.value }}</dd>
          </div>
        </dl>
      </section>

      <section id="platforms" ref="platformsSection" class="overflow-hidden py-24 sm:py-32">
        <BrandHeading class="px-5" :eyebrow="'PLATFORMS'" :title="t('brandHome.platforms.title')" :accent="t('brandHome.platforms.accent')" :desc="t('brandHome.platforms.desc')" />
        <div class="marquee mt-14 space-y-4">
          <div v-for="(row, rowIndex) in platformRows" :key="rowIndex" class="marquee-row" :class="{ 'marquee-reverse': rowIndex % 2 === 1 }">
            <ul v-for="copy in 4" :key="copy" class="flex shrink-0 gap-4 pr-4" :aria-hidden="copy > 1">
              <li v-for="platform in row" :key="platform.value" class="platform flex items-center gap-3 rounded-2xl border border-primary-400/20 bg-dark-900/85 px-6 py-4 text-lg font-semibold" :class="platformTextClass(platform.value)">
                <PlatformIcon :platform="platform.value" size="lg" /><span class="whitespace-nowrap text-white">{{ platform.label }}</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      <section id="features" ref="featuresSection" class="mx-auto max-w-[88rem] px-5 py-24 sm:px-10 sm:py-28">
        <BrandHeading :eyebrow="'FEATURES'" :title="t('brandHome.features.title')" :accent="t('brandHome.features.accent')" :desc="t('brandHome.features.desc')" />
        <div class="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <NeonCard v-for="feature in FEATURES" :key="feature.key" class="rise group">
            <span class="flex h-14 w-14 items-center justify-center rounded-2xl transition-transform duration-300 group-hover:scale-110" :class="feature.tone">
              <Icon :name="feature.icon" class="!h-7 !w-7" />
            </span>
            <h3 class="mt-6 text-xl font-bold">{{ t(`brandHome.features.${feature.key}.title`) }}</h3>
            <span class="mt-3 block h-0.5 w-9 bg-gradient-to-r from-primary-400 to-neon-400 transition-[width] duration-300 group-hover:w-24" aria-hidden="true"></span>
            <p class="mt-4 leading-relaxed text-dark-200">{{ t(`brandHome.features.${feature.key}.desc`) }}</p>
          </NeonCard>
        </div>
      </section>

      <!-- 故障切换演示：光丝汇成请求，流向正在工作的账号。只表达调度机制，不含真实账号 -->
      <section id="failover" ref="routeSection" class="flex min-h-[115svh] flex-col justify-center py-28">
        <div class="mx-auto w-full max-w-[88rem] px-5 sm:px-10">
          <BrandHeading :eyebrow="'FAILOVER'" :title="t('brandHome.failover.title')" :accent="t('brandHome.failover.accent')" :desc="t('brandHome.failover.desc')" />
          <div class="ml-[16%] mt-16 grid gap-5 sm:ml-[52%]">
            <button
              v-for="(isOffline, index) in offline"
              :key="index"
              :ref="(element) => { accountCards[index] = element as HTMLElement | null }"
              type="button"
              role="switch"
              :aria-checked="!isOffline"
              class="flex min-h-[7rem] flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-2xl border px-6 py-5 text-left transition-all duration-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-white sm:px-9"
              :class="
                isOffline
                  ? 'border-dashed border-red-400/60 bg-dark-900/80 text-dark-200'
                  : index === activeAccount
                    ? 'account-active border-primary-300 bg-dark-900 text-white'
                    : 'border-primary-400/20 bg-dark-900 text-dark-100 hover:border-primary-400/60'
              "
              @click="offline[index] = !isOffline"
            >
              <span class="text-2xl font-bold sm:text-3xl" :class="isOffline && 'line-through decoration-2'">{{ t('brandHome.failover.account', { name: 'ABC'[index] }) }}</span>
              <span class="flex items-center gap-3" :class="isOffline ? 'text-red-300' : index === activeAccount && 'text-primary-300'">
                <span v-if="index === activeAccount" class="pulse-dot" aria-hidden="true"></span>{{ accountState(index) }}
              </span>
            </button>
            <p class="mt-1 text-dark-100" aria-live="polite">{{ failoverHint }}</p>
          </div>
        </div>
      </section>

      <!-- 三股 = 三步：桌面端随滚动逐股点亮 -->
      <section id="steps" ref="stepsSection" class="steps">
        <div class="steps-stage flex items-center">
          <div class="mx-auto grid w-full max-w-[88rem] px-5 pb-20 pt-[46svh] sm:px-10 lg:grid-cols-2 lg:py-24">
            <div class="min-w-0 lg:col-start-2">
              <BrandHeading start :eyebrow="'QUICK START'" :title="t('brandHome.steps.title')" :accent="t('brandHome.steps.accent')" />
              <ol class="mt-8 space-y-3">
                <li v-for="(item, index) in steps" :key="item.title" class="rounded-2xl border transition-colors duration-300" :class="step === index ? 'border-primary-400/50 bg-dark-900/90' : 'border-primary-400/15 bg-dark-900/60 hover:border-primary-400/40'">
                  <button
                    type="button"
                    class="flex w-full items-center gap-4 rounded-2xl px-5 py-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-300"
                    :aria-expanded="step === index"
                    @click="showStep(index)"
                  >
                    <KnotMark :active="index" class="h-8 w-9 shrink-0 text-dark-300" />
                    <span class="text-xl font-semibold transition-colors" :class="step === index ? 'text-white' : 'text-dark-200'">{{ item.title }}</span>
                  </button>
                  <div class="grid transition-[grid-template-rows] duration-500" :class="step === index ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'" :inert="step !== index">
                    <div class="min-h-0 overflow-hidden px-5">
                      <p class="leading-relaxed text-dark-100">{{ item.desc }}</p>
                      <div class="mb-5 mt-4 rounded-xl border border-primary-400/20 bg-dark-950/90 p-4">
                        <div class="flex items-center justify-between gap-3 text-sm text-dark-200">
                          <span>{{ item.caption }}</span>
                          <button type="button" class="rounded-lg px-2 py-1 text-primary-300 hover:bg-primary-400/10 hover:text-white" @click="copyToClipboard(item.code)">
                            {{ copied ? t('common.copied') : t('common.copy') }}
                          </button>
                        </div>
                        <pre class="mt-2 overflow-x-auto font-mono text-sm leading-relaxed text-dark-50"><code>{{ item.code }}</code></pre>
                      </div>
                    </div>
                  </div>
                </li>
              </ol>
            </div>
          </div>
        </div>
      </section>

      <section id="security" ref="securitySection" class="mx-auto max-w-[88rem] px-5 py-28 sm:px-10 sm:py-36">
        <BrandHeading :eyebrow="'SECURITY'" :title="t('brandHome.security.title')" :accent="t('brandHome.security.accent')" :desc="t('brandHome.security.desc')" />
        <ul class="mt-14 grid gap-5 lg:grid-cols-2">
          <li v-for="item in SECURITY" :key="item.key" class="rise">
            <div class="guard flex h-full items-start gap-5 rounded-r-2xl bg-dark-900/85 px-6 py-6">
              <Icon :name="item.icon" class="!h-7 !w-7 shrink-0 text-primary-300" />
              <div>
                <h3 class="text-lg font-bold">{{ t(`brandHome.security.${item.key}.title`) }}</h3>
                <p class="mt-1.5 leading-relaxed text-dark-200">{{ t(`brandHome.security.${item.key}.desc`) }}</p>
              </div>
            </div>
          </li>
        </ul>
      </section>

      <!-- 收尾：光环围住真实可用的接口地址 -->
      <section ref="closingSection" class="flex min-h-[100svh] flex-col items-center justify-center px-5 py-28 text-center">
        <BrandHeading large :eyebrow="'START NOW'" :title="t('brandHome.closing.title')" :accent="t('brandHome.closing.accent')" />
        <button
          type="button"
          class="mt-10 max-w-full break-all rounded-2xl border border-primary-400/50 bg-dark-950/85 px-6 py-4 font-mono text-base text-primary-300 shadow-glow transition-all hover:border-primary-300 hover:text-white hover:shadow-glow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-300 sm:text-xl"
          @click="copyToClipboard(baseUrl)"
        >
          {{ baseUrl }}
        </button>
        <p class="mt-3 text-dark-100">{{ t('brandHome.copyHint') }}</p>
        <router-link :to="entryPath" class="btn btn-lg btn-neon mt-9 px-10">
          {{ isAuthenticated ? t('home.goToDashboard') : t('home.getStarted') }}
        </router-link>
      </section>
    </main>

    <footer class="relative z-10 border-t border-primary-400/20 bg-dark-950/80 py-8 text-sm text-dark-200">
      <div class="mx-auto flex max-w-[88rem] flex-wrap items-center justify-between gap-3 px-5 sm:px-10">
        <span>&copy; {{ year }} {{ siteName }}</span>
        <a :href="UPSTREAM_URL" target="_blank" rel="noopener noreferrer" class="hover:text-white hover:underline">
          {{ t('brandHome.basedOn', { name: UPSTREAM_NAME }) }}
        </a>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { buildGatewayUrl } from '@/api/url'
import LocaleSwitcher from '@/components/common/LocaleSwitcher.vue'
import Icon from '@/components/icons/Icon.vue'
import PlatformIcon from '@/components/common/PlatformIcon.vue'
import { CONCRETE_PLATFORM_OPTIONS } from '@/constants/platforms'
import { platformTextClass } from '@/utils/platformColors'
import BrandHeading from './BrandHeading.vue'
import HeroTerminal from './HeroTerminal.vue'
import KnotMark from './KnotMark.vue'
import NeonCard from './NeonCard.vue'
import { createSilkScene, SHAPE, type Placement, type Shape, type SilkScene, type SilkState } from './silkScene'
import { useClipboard } from '@/composables/useClipboard'
import { UPSTREAM_NAME, UPSTREAM_URL } from '@/constants/upstream'

const props = defineProps<{
  siteName: string
  siteLogo: string
  siteSubtitle: string
  docUrl: string
  isAuthenticated: boolean
  dashboardPath: string
  showModelPlaza: boolean
}>()

const { t, locale } = useI18n()
const { copied, copyToClipboard } = useClipboard()

const NAV = ['top', 'platforms', 'features', 'failover', 'steps', 'security'] as const
type Anchor = (typeof NAV)[number]
const CYAN = 'bg-primary-400/15 text-primary-300'
const MAGENTA = 'bg-neon-500/15 text-neon-300'
const FEATURES = [
  { key: 'billing', icon: 'dollar', tone: CYAN },
  { key: 'formats', icon: 'link', tone: MAGENTA },
  { key: 'quota', icon: 'key', tone: CYAN },
  { key: 'groups', icon: 'cube', tone: MAGENTA },
  { key: 'usage', icon: 'chartBar', tone: CYAN },
  { key: 'redeem', icon: 'gift', tone: MAGENTA }
] as const
const SECURITY = [
  { key: 'totp', icon: 'shield' },
  { key: 'passkey', icon: 'lock' },
  { key: 'ip', icon: 'globe' },
  { key: 'expiry', icon: 'clock' },
  { key: 'audit', icon: 'clipboard' },
  { key: 'isolate', icon: 'ban' }
] as const
/** 平台数取自后端平台清单；接口格式为 Chat Completions、Responses、Messages、Gemini；限额窗口为 5 小时、1 天、7 天 */
const figures = computed(() => [
  { key: 'platforms', value: CONCRETE_PLATFORM_OPTIONS.length },
  { key: 'formats', value: 4 },
  { key: 'windows', value: 3 },
  { key: 'address', value: 1 }
])
const platformRows = computed(() => {
  const half = Math.ceil(CONCRETE_PLATFORM_OPTIONS.length / 2)
  return [CONCRETE_PLATFORM_OPTIONS.slice(0, half), CONCRETE_PLATFORM_OPTIONS.slice(half)]
})
const tagline = computed(() => [t('brandHome.titleLine1'), t('brandHome.titleLine2')].join(locale.value === 'zh' ? '' : ' '))
/** 站名可在后台修改，较长时缩小字号 */
const titleSize = computed(() => {
  const width = [...props.siteName].reduce((sum, char) => sum + (char > '\u2e80' ? 1 : 0.58), 0)
  if (width <= 4.2) return 'text-[clamp(4.6rem,10.6vw,10.5rem)] leading-[1.12]'
  return width <= 7 ? 'text-[clamp(3rem,6.4vw,6.5rem)] leading-tight' : 'text-[clamp(2.25rem,4.4vw,4.5rem)] leading-tight'
})
const entryPath = computed(() => (props.isAuthenticated ? props.dashboardPath : '/login'))
const year = new Date().getFullYear()

// ---- 故障切换：请求走第一个在线的账号
const offline = ref([false, false, false])
const accountCards: Array<HTMLElement | null> = []
const activeAccount = computed(() => offline.value.indexOf(false))
const failoverHint = computed(() => {
  if (activeAccount.value < 0) return t('brandHome.failover.allDown')
  return offline.value.some(Boolean) ? t('brandHome.failover.switched') : t('brandHome.failover.hint')
})
function accountState(index: number) {
  if (offline.value[index]) return t('brandHome.failover.offline')
  return t(index === activeAccount.value ? 'brandHome.failover.active' : 'brandHome.failover.standby')
}

// ---- 滚动与光丝形态
const canvas = ref<HTMLCanvasElement | null>(null)
const supported = ref(true)
const routeSection = ref<HTMLElement | null>(null)
const stepsSection = ref<HTMLElement | null>(null)
const platformsSection = ref<HTMLElement | null>(null)
const featuresSection = ref<HTMLElement | null>(null)
const securitySection = ref<HTMLElement | null>(null)
const closingSection = ref<HTMLElement | null>(null)
const step = ref(0)
const scrolled = ref(false)
const progress = ref(0)
const current = ref<Anchor>('top')
let scene: SilkScene | null = null
let reducedMotion = false
/** 平滑后的整页进度：整数部分是所在段落，小数部分是到下一段的过渡 */
let journey = 0

interface Stage { shape: Shape; place: Placement; narrow: Placement; intensity: number; tilt: number; network: number }
const STAGES: Stage[] = [
  { shape: SHAPE.knot, place: { x: 0.5, y: 0.02, scale: 0.86 }, narrow: { x: 0.55, y: 0.62, scale: 0.4 }, intensity: 0.75, tilt: 0.4, network: 1 },
  { shape: SHAPE.ring, place: { x: 0, y: 0.1, scale: 0.95 }, narrow: { x: 0, y: 0.2, scale: 0.5 }, intensity: 0.5, tilt: 0.3, network: 1 },
  { shape: SHAPE.ring, place: { x: -0.72, y: 0.1, scale: 0.8 }, narrow: { x: -0.4, y: 0.3, scale: 0.5 }, intensity: 0.6, tilt: 0.8, network: 1 },
  { shape: SHAPE.route, place: { x: 0, y: 0, scale: 1 }, narrow: { x: 0, y: 0, scale: 1 }, intensity: 1, tilt: 0.4, network: 0.3 },
  { shape: SHAPE.knot, place: { x: -0.5, y: -0.02, scale: 0.66 }, narrow: { x: 0, y: 0.42, scale: 0.36 }, intensity: 1, tilt: 0.4, network: 0.5 },
  { shape: SHAPE.ring, place: { x: 0.74, y: 0.2, scale: 0.8 }, narrow: { x: 0.5, y: 0.6, scale: 0.5 }, intensity: 0.6, tilt: 0.75, network: 1 },
  { shape: SHAPE.ring, place: { x: 0, y: 0, scale: 0.68 }, narrow: { x: 0, y: 0, scale: 0.36 }, intensity: 1, tilt: 1.28, network: 0.8 }
]
const STEPS_STAGE = 4

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

function scrollJourney(viewport: number) {
  let position = 0
  for (const section of [platformsSection, featuresSection, routeSection, stepsSection, securitySection, closingSection]) {
    const top = section.value?.getBoundingClientRect().top ?? Infinity
    position += clamp01((viewport * 0.92 - top) / (viewport * 0.8))
  }
  return position
}

function updateScene(state: SilkState, aspect: number, delta: number) {
  const box = canvas.value!.getBoundingClientRect()
  const goal = scrollJourney(box.height)
  journey = reducedMotion ? goal : journey + (goal - journey) * (1 - Math.exp(-delta * 7))
  const index = Math.min(STAGES.length - 2, Math.floor(journey))
  const from = STAGES[index]
  const to = STAGES[index + 1]
  const progress = journey - index
  const placeOf = (stage: Stage) => (aspect < 1.2 ? stage.narrow : stage.place)
  const a = placeOf(from)
  const b = placeOf(to)
  state.from = from.shape
  state.to = to.shape
  state.placeTo = b
  if (from.shape === to.shape) {
    const eased = progress * progress * (3 - 2 * progress)
    state.placeFrom = { x: lerp(a.x, b.x, eased), y: lerp(a.y, b.y, eased), scale: lerp(a.scale, b.scale, eased) }
    state.mix = 0
  } else {
    state.placeFrom = a
    state.mix = progress
  }
  state.intensity = lerp(from.intensity, to.intensity, progress)
  state.ringTilt = lerp(from.tilt, to.tilt, progress)

  state.network.intensity = lerp(from.network, to.network, progress)
  state.network.place = { x: aspect < 1.2 ? 0 : 0.08, y: 0, scale: Math.max(1.02, aspect * 0.6) }
  state.network.turn = journey * 0.7

  const stepsOn = clamp01(1 - Math.abs(journey - STEPS_STAGE) * 2.2)
  for (let i = 0; i < 3; i++) state.active[i] = step.value === i ? stepsOn : 0

  accountCards.forEach((card, i) => {
    if (!card) return
    const rect = card.getBoundingClientRect()
    state.route.ends[i] = 1 - (2 * (rect.top + rect.height / 2 - box.top)) / box.height
    state.route.endX = (2 * (rect.left - box.left)) / box.width - 1
  })
  state.route.x = -1.25
  state.route.y = state.route.ends[1] + 0.12
  state.route.target = activeAccount.value
  for (let i = 0; i < 3; i++) state.route.online[i] = !offline.value[i]
}

/** 桌面端步骤区固定在屏幕上，滚动距离对应当前步骤 */
function pinnedRange() {
  const section = stepsSection.value
  if (!section) return 0
  return Math.max(0, section.offsetHeight - window.innerHeight * 1.2)
}
function onScroll() {
  scrolled.value = window.scrollY > 40
  progress.value = window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
  current.value = [...NAV].reverse().find((id) => {
    const top = document.getElementById(id)?.getBoundingClientRect().top
    return top !== undefined && top < window.innerHeight * 0.4
  }) ?? 'top'
  const range = pinnedRange()
  if (range > window.innerHeight * 0.5) {
    const passed = -stepsSection.value!.getBoundingClientRect().top / range
    step.value = Math.min(2, Math.floor(clamp01(passed) * 3))
  }
  if (reducedMotion) scene?.invalidate()
}
function goTo(anchor: Anchor) {
  document.getElementById(anchor)?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' })
}
function showStep(index: number) {
  step.value = index
  const section = stepsSection.value
  if (!section) return
  const range = pinnedRange()
  const pinned = range > window.innerHeight * 0.5
  const top = section.getBoundingClientRect().top + window.scrollY
  // 未固定时只有从别处跳来才滚动，避免点开某一步时页面乱动
  if (!pinned && Math.abs(top - window.scrollY) < section.offsetHeight) return
  window.scrollTo({ top: pinned ? top + ((index + 0.4) / 3) * range : top, behavior: reducedMotion ? 'auto' : 'smooth' })
}

// 关闭动画时画面不会自行刷新
watch([activeAccount, step], () => scene?.invalidate())

onMounted(() => {
  reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (canvas.value && typeof ResizeObserver !== 'undefined' && typeof WebGL2RenderingContext !== 'undefined') {
    scene = createSilkScene(canvas.value, { area: window, update: updateScene, onLost: () => { supported.value = false } })
  }
  supported.value = scene !== null
  window.addEventListener('scroll', onScroll, { passive: true })
  onScroll()
})
onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll)
  scene?.dispose()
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
    title: t('brandHome.steps.call.title'),
    desc: t('brandHome.steps.call.desc'),
    caption: 'curl',
    code: `curl ${baseUrl}/chat/completions \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${t('brandHome.steps.call.model')}",
    "messages": [{"role": "user", "content": "${t('brandHome.steps.call.message')}"}]
  }'`
  }
])
</script>

<style scoped>
.nav-link::after {
  content: '';
  position: absolute;
  inset: auto 1rem 0.1rem;
  height: 2px;
  background: linear-gradient(90deg, #22d3ee, #ee5bff);
  transform: scaleX(0);
  transition: transform 0.3s ease;
}
.nav-link:hover::after, .nav-link-active::after { transform: scaleX(1); }

.ghost-word {
  position: absolute;
  left: -0.03em;
  top: -0.34em;
  font: 900 clamp(5rem, 11vw, 10.5rem) / 1 ui-monospace, Menlo, monospace;
  letter-spacing: 0.04em;
  white-space: nowrap;
  color: transparent;
  -webkit-text-stroke: 1px rgba(34, 211, 238, 0.17);
  pointer-events: none;
}
.hero-title {
  width: fit-content;
  max-width: 100%;
  color: transparent;
  background: linear-gradient(100deg, #22d3ee, #f4feff 22%, #a78bfa 42%, #f03dff 58%, #f4feff 78%, #22d3ee) 0 0 / 260% 100%;
  background-clip: text;
  -webkit-background-clip: text;
  filter: drop-shadow(0 0 30px rgba(120, 90, 255, 0.5));
  animation: shine 9s linear infinite, hero-rise 0.9s cubic-bezier(0.16, 1, 0.3, 1) both;
}
.hero-tagline {
  color: #e9fbff;
  text-shadow: 0 0 26px rgba(34, 211, 238, 0.65);
}
.hero-fade { animation: hero-fade 0.8s 0.3s ease-out both; }
.hero-terminal { animation: hero-rise 1s 0.25s cubic-bezier(0.16, 1, 0.3, 1) both; }
@keyframes shine { to { background-position: -260% 0; } }
@keyframes hero-rise { from { opacity: 0; transform: translateY(2.5rem); } }
@keyframes hero-fade { from { opacity: 0; } }

.pulse-dot {
  width: 0.55rem;
  height: 0.55rem;
  flex-shrink: 0;
  border-radius: 50%;
  background: #22d3ee;
  animation: pulse-ring 1.8s ease-out infinite;
}
@keyframes pulse-ring {
  from { box-shadow: 0 0 0 0 rgba(34, 211, 238, 0.7); }
  to { box-shadow: 0 0 0 0.7rem rgba(34, 211, 238, 0); }
}
.figure { filter: drop-shadow(0 0 22px rgba(34, 211, 238, 0.4)); }

.marquee { mask-image: linear-gradient(90deg, transparent, #000 10%, #000 90%, transparent); }
.marquee-row { display: flex; width: max-content; animation: slide 60s linear infinite; }
.marquee-reverse { animation-direction: reverse; }
.marquee:hover .marquee-row { animation-play-state: paused; }
.platform { transition: border-color 0.2s, box-shadow 0.2s, transform 0.2s; }
.platform:hover {
  border-color: rgba(34, 211, 238, 0.7);
  box-shadow: 0 0 28px rgba(34, 211, 238, 0.25);
  transform: translateY(-3px);
}
@keyframes slide { to { transform: translateX(-25%); } }

.account-active { box-shadow: 0 0 46px rgba(34, 211, 238, 0.32), inset 0 0 40px rgba(34, 211, 238, 0.1); }

.guard {
  border-left: 3px solid #22d3ee;
  transition: transform 0.3s, border-color 0.3s, box-shadow 0.3s;
}
.guard:hover {
  transform: translateX(8px);
  border-color: #ee5bff;
  box-shadow: -14px 0 36px -14px rgba(238, 91, 255, 0.6);
}

@media (min-width: 1024px) and (min-height: 820px) {
  .steps { height: 300vh; }
  .steps-stage {
    position: sticky;
    top: 0;
    height: 100vh;
  }
}
@supports (animation-timeline: view()) {
  .rise {
    animation: rise linear both;
    animation-timeline: view();
    animation-range: entry 0% cover 26%;
  }
  @keyframes rise { from { opacity: 0; translate: 0 3.5rem; } }
}
@media (prefers-reduced-motion: reduce) {
  .hero-title, .hero-fade, .hero-terminal, .rise, .pulse-dot { animation: none; }
  .marquee-row { animation: none; width: auto; }
  .marquee-row > ul { flex-wrap: wrap; justify-content: center; flex-shrink: 1; row-gap: 1rem; }
  .marquee-row > ul:not(:first-child) { display: none; }
  .marquee { mask-image: none; }
}
</style>
