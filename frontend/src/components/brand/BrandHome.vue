<template>
  <!-- 首页固定为夜色：一张常驻画布贯穿整页，光丝随滚动变换形态 -->
  <div data-testid="default-home" class="dark relative bg-dark-950 text-white">
    <div class="pointer-events-none fixed inset-x-0 top-0 h-[100lvh]" aria-hidden="true">
      <canvas v-show="supported" ref="canvas" class="h-full w-full"></canvas>
      <KnotMark v-if="!supported" class="absolute right-[8%] top-[12%] h-1/2 w-1/2 text-primary-500/40" />
    </div>

    <header class="fixed inset-x-0 top-0 z-20">
      <div class="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-dark-950 via-dark-950/80 to-transparent transition-opacity duration-300" :class="!scrolled && 'opacity-0'"></div>
      <nav class="relative mx-auto flex max-w-7xl items-center justify-between gap-3 px-5 py-4 sm:px-10">
        <div class="flex min-w-0 items-center gap-3">
          <img :src="siteLogo || '/logo.svg'" alt="" class="h-9 w-9 shrink-0 rounded-lg object-contain" />
          <span class="truncate text-base font-semibold">{{ siteName }}</span>
        </div>
        <div class="flex shrink-0 items-center gap-1 sm:gap-2">
          <a v-if="docUrl" :href="docUrl" target="_blank" rel="noopener noreferrer" class="btn-ghost btn-sm hidden sm:block">{{ t('home.docs') }}</a>
          <router-link v-if="showModelPlaza" to="/model-plaza" class="btn-ghost btn-sm hidden sm:block">{{ t('nav.modelPlaza') }}</router-link>
          <LocaleSwitcher />
          <router-link :to="entryPath" class="btn btn-secondary btn-sm">
            {{ isAuthenticated ? t('home.dashboard') : t('home.login') }}
          </router-link>
        </div>
      </nav>
    </header>

    <main class="relative z-10">
      <section class="flex min-h-[100svh] flex-col justify-end">
        <div class="mx-auto w-full max-w-7xl px-5 pb-12 pt-[46svh] sm:px-10 sm:pb-16 lg:pt-28">
          <h1 class="font-display font-black leading-[1.04] tracking-tight" :class="locale === 'zh' ? 'text-[clamp(3.25rem,9.6vw,9.5rem)]' : 'text-[clamp(2.75rem,6.6vw,6.25rem)]'">
            <span class="hero-line"><span>{{ t('brandHome.titleLine1') }}</span></span>
            <span class="hero-line"><span class="[animation-delay:120ms]">{{ t('brandHome.titleLine2') }}</span></span>
          </h1>
          <div class="hero-fade mt-7 flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between">
            <div class="max-w-xl">
              <p class="font-medium text-primary-300">{{ siteSubtitle }}</p>
              <p class="mt-2 text-lg leading-relaxed text-dark-50">{{ t('brandHome.lead') }}</p>
            </div>
            <div class="flex flex-wrap gap-3">
              <router-link :to="entryPath" class="btn btn-lg bg-amber-400 font-semibold text-dark-950 hover:bg-amber-300">
                {{ isAuthenticated ? t('home.goToDashboard') : t('home.getStarted') }}
              </router-link>
              <button type="button" class="btn btn-lg border border-dark-400 bg-dark-950/60 text-white hover:border-white" @click="showStep(0)">{{ t('brandHome.howTo') }}</button>
            </div>
          </div>
        </div>
      </section>

      <!-- 故障切换演示：光丝汇成请求，流向正在工作的账号。只表达调度机制，不含真实账号 -->
      <section ref="routeSection" class="flex min-h-[115svh] flex-col justify-center py-28">
        <div class="mx-auto w-full max-w-7xl px-5 sm:px-10">
          <h2 class="rise font-display whitespace-pre-line text-balance text-4xl font-black !leading-[1.12] tracking-tight sm:text-7xl">{{ t('brandHome.failover.title') }}</h2>
          <p class="rise mt-6 max-w-xl text-lg leading-relaxed text-dark-50">{{ t('brandHome.failover.desc') }}</p>
          <div class="ml-[22%] mt-16 grid gap-4 sm:ml-[52%]">
            <button
              v-for="(isOffline, index) in offline"
              :key="index"
              :ref="(element) => { accountCards[index] = element as HTMLElement | null }"
              type="button"
              role="switch"
              :aria-checked="!isOffline"
              class="flex min-h-[7rem] flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-3xl px-6 py-5 text-left transition-colors duration-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-white sm:px-9"
              :class="
                isOffline
                  ? 'bg-dark-900/80 text-dark-300'
                  : index === activeAccount
                    ? 'bg-amber-400 text-dark-950'
                    : 'bg-dark-800 text-white hover:bg-dark-700'
              "
              @click="offline[index] = !isOffline"
            >
              <span class="text-2xl font-bold sm:text-3xl" :class="isOffline && 'line-through decoration-2'">{{ t('brandHome.failover.account', { name: 'ABC'[index] }) }}</span>
              <span>{{ accountState(index) }}</span>
            </button>
            <p class="mt-2 text-dark-100" aria-live="polite">{{ failoverHint }}</p>
          </div>
        </div>
      </section>

      <!-- 三股 = 三步：桌面端随滚动逐股点亮 -->
      <section ref="stepsSection" class="steps">
        <div class="steps-stage flex items-center">
          <div class="mx-auto grid w-full max-w-7xl px-5 pb-20 pt-[46svh] sm:px-10 lg:grid-cols-2 lg:py-24">
            <div class="min-w-0 lg:col-start-2">
              <h2 class="font-display whitespace-pre-line text-balance text-4xl font-black !leading-[1.2] tracking-tight sm:text-5xl">{{ t('brandHome.steps.title') }}</h2>
              <ol class="mt-8">
                <li v-for="(item, index) in steps" :key="item.title" class="border-t border-dark-600 last:border-b">
                  <button
                    type="button"
                    class="flex w-full items-center gap-4 py-5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    :aria-expanded="step === index"
                    @click="showStep(index)"
                  >
                    <KnotMark :active="index" class="h-8 w-9 shrink-0 text-primary-300" />
                    <span class="text-xl font-semibold transition-colors sm:text-2xl" :class="step === index ? 'text-white' : 'text-dark-200 hover:text-white'">{{ item.title }}</span>
                  </button>
                  <div class="grid transition-[grid-template-rows] duration-500" :class="step === index ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'" :inert="step !== index">
                    <div class="min-h-0 overflow-hidden">
                      <p class="leading-relaxed text-dark-50">{{ item.desc }}</p>
                      <div class="mb-6 mt-4 rounded-2xl bg-dark-900/90 p-5">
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

      <section ref="factsSection" class="mx-auto max-w-7xl px-5 sm:px-10">
        <article v-for="fact in FACTS" :key="fact" class="flex min-h-[62svh] flex-col justify-center lg:min-h-[78svh]">
          <h3 class="rise font-display text-balance text-5xl font-black !leading-[1.12] tracking-tight sm:text-7xl">{{ t(`brandHome.facts.${fact}.title`) }}</h3>
          <p class="rise mt-6 max-w-lg text-lg leading-relaxed text-dark-50 sm:text-xl sm:leading-relaxed">{{ t(`brandHome.facts.${fact}.desc`) }}</p>
        </article>
      </section>

      <!-- 收尾：光环围住真实可用的接口地址 -->
      <section ref="closingSection" class="flex min-h-[100svh] flex-col items-center justify-center px-5 py-28 text-center">
        <h2 class="font-display whitespace-pre-line text-balance text-5xl font-black !leading-[1.12] tracking-tight sm:text-6xl">{{ t('brandHome.closing') }}</h2>
        <button
          type="button"
          class="mt-9 max-w-full break-all rounded-2xl bg-dark-950/80 px-6 py-4 font-mono text-base text-amber-300 transition-colors hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 sm:text-xl"
          @click="copyToClipboard(baseUrl)"
        >
          {{ baseUrl }}
        </button>
        <p class="mt-2 text-dark-100">{{ t('brandHome.copyHint') }}</p>
        <router-link :to="entryPath" class="btn btn-lg mt-9 bg-amber-400 font-semibold text-dark-950 hover:bg-amber-300">
          {{ isAuthenticated ? t('home.goToDashboard') : t('home.getStarted') }}
        </router-link>
      </section>
    </main>

    <footer class="relative z-10 py-8 text-sm text-dark-200">
      <div class="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 sm:px-10">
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
import KnotMark from './KnotMark.vue'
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

const FACTS = ['billing', 'formats', 'control'] as const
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
const factsSection = ref<HTMLElement | null>(null)
const closingSection = ref<HTMLElement | null>(null)
const step = ref(0)
const scrolled = ref(false)
let scene: SilkScene | null = null
let reducedMotion = false
/** 平滑后的整页进度：整数部分是所在段落，小数部分是到下一段的过渡 */
let journey = 0

interface Stage { shape: Shape; place: Placement; narrow: Placement; intensity: number; tilt: number }
const STAGES: Stage[] = [
  { shape: SHAPE.knot, place: { x: 0.42, y: 0.12, scale: 0.74 }, narrow: { x: 0.1, y: 0.4, scale: 0.42 }, intensity: 1, tilt: 0.4 },
  { shape: SHAPE.route, place: { x: 0, y: 0, scale: 1 }, narrow: { x: 0, y: 0, scale: 1 }, intensity: 1, tilt: 0.4 },
  { shape: SHAPE.knot, place: { x: -0.54, y: -0.02, scale: 0.62 }, narrow: { x: 0, y: 0.42, scale: 0.36 }, intensity: 1, tilt: 0.4 },
  { shape: SHAPE.ring, place: { x: 0.74, y: 0, scale: 0.78 }, narrow: { x: 0.5, y: -0.9, scale: 0.5 }, intensity: 0.9, tilt: 0.75 },
  { shape: SHAPE.ring, place: { x: 0, y: 0, scale: 0.64 }, narrow: { x: 0, y: 0, scale: 0.36 }, intensity: 1, tilt: 1.28 }
]

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

function scrollJourney(viewport: number) {
  let position = 0
  for (const section of [routeSection, stepsSection, factsSection, closingSection]) {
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

  const stepsOn = clamp01(1 - Math.abs(journey - 2) * 2.2)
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
  const range = pinnedRange()
  if (range > window.innerHeight * 0.5) {
    const passed = -stepsSection.value!.getBoundingClientRect().top / range
    step.value = Math.min(2, Math.floor(clamp01(passed) * 3))
  }
  if (reducedMotion) scene?.invalidate()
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
.hero-line {
  display: block;
  overflow: hidden;
  /* 给 y、g 的下伸部分留出空间，再用负边距抵消，不改变行距 */
  padding-bottom: 0.24em;
  margin-bottom: -0.18em;
}
.hero-line > span {
  display: block;
  animation: hero-rise 0.9s cubic-bezier(0.16, 1, 0.3, 1) both;
}
.hero-fade { animation: hero-fade 0.8s 0.45s ease-out both; }
@keyframes hero-rise { from { transform: translateY(105%); } }
@keyframes hero-fade { from { opacity: 0; } }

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
    animation-range: entry 0% cover 28%;
  }
  @keyframes rise { from { opacity: 0; transform: translateY(4.5rem); } }
}
@media (prefers-reduced-motion: reduce) {
  .hero-line > span, .hero-fade, .rise { animation: none; }
}
</style>
