<template>
  <div data-testid="default-home" class="flex min-h-screen flex-col bg-white text-gray-900 dark:bg-dark-950 dark:text-white">
    <header class="py-4">
      <nav class="mx-auto flex max-w-6xl px-5 sm:px-8 flex-wrap items-center justify-between gap-3">
        <div class="flex min-w-0 items-center gap-3">
          <img :src="siteLogo || '/logo.svg'" alt="" class="h-9 w-9 shrink-0 rounded-lg object-contain" />
          <span class="truncate text-base font-semibold">{{ siteName }}</span>
        </div>
        <div class="flex items-center gap-1 sm:gap-2">
          <a v-if="docUrl" :href="docUrl" target="_blank" rel="noopener noreferrer" class="btn-ghost btn-sm hidden sm:block">{{ t('home.docs') }}</a>
          <router-link v-if="showModelPlaza" to="/model-plaza" class="btn-ghost btn-sm">{{ t('nav.modelPlaza') }}</router-link>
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

    <main class="flex-1">
      <section class="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-12 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:pt-20">
        <div class="min-w-0">
          <p class="text-sm font-medium text-primary-700 dark:text-primary-300">{{ siteSubtitle }}</p>
          <h1 class="mt-4 text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl lg:leading-[1.12]">
            {{ t('brandHome.titleLine1') }}<br />{{ t('brandHome.titleLine2') }}
          </h1>
          <p class="mt-6 max-w-xl text-lg leading-relaxed text-gray-600 dark:text-dark-200">{{ t('brandHome.lead') }}</p>
          <div class="mt-8 flex flex-wrap gap-3">
            <router-link :to="entryPath" class="btn btn-primary btn-lg">
              {{ isAuthenticated ? t('home.goToDashboard') : t('home.getStarted') }}
            </router-link>
            <router-link to="/arena" class="btn btn-secondary btn-lg">{{ t('brandHome.tryArena') }}</router-link>
          </div>
        </div>

        <!-- 盲测示例：静态内容，仅演示玩法 -->
        <div class="min-w-0 rounded-3xl bg-dark-900 p-5 text-white sm:p-7">
          <div class="flex items-center justify-between gap-3 text-sm">
            <span class="font-semibold">{{ t('brandHome.demo.title') }}</span>
            <span class="text-dark-300">{{ t('brandHome.demo.note') }}</span>
          </div>
          <p class="mt-5 text-lg font-medium">{{ t('brandHome.demo.prompt') }}</p>
          <div class="mt-5 space-y-3">
            <button
              v-for="(option, index) in demoOptions"
              :key="option.label"
              type="button"
              class="block w-full rounded-2xl border p-4 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              :class="picked === index ? 'border-amber-400 bg-dark-800' : 'border-dark-700 hover:border-dark-500'"
              :aria-pressed="picked === index"
              @click="picked = index"
            >
              <span class="flex items-center justify-between text-sm">
                <span class="font-semibold">{{ option.label }}</span>
                <span v-if="picked === index" class="text-amber-300">{{ t('brandHome.demo.picked') }}</span>
              </span>
              <span class="mt-2 block leading-relaxed text-dark-100">{{ option.answer }}</span>
              <span v-if="picked !== null" class="mt-3 block text-sm text-dark-300">{{ option.style }}</span>
            </button>
          </div>
          <p class="mt-4 text-sm text-dark-300" aria-live="polite">
            {{ picked === null ? t('brandHome.demo.hint') : t('brandHome.demo.after') }}
          </p>
        </div>
      </section>

      <section class="border-y border-gray-200 bg-gray-50 dark:border-dark-800 dark:bg-dark-900/60">
        <div class="mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
          <div class="min-w-0">
            <h2 class="text-3xl font-bold tracking-tight">{{ t('brandHome.steps.title') }}</h2>
            <div class="mt-8 space-y-2">
              <button
                v-for="(item, index) in steps"
                :key="item.title"
                type="button"
                class="flex w-full items-start gap-4 rounded-2xl p-4 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                :class="step === index ? 'bg-white shadow-card dark:bg-dark-800' : 'hover:bg-white/60 dark:hover:bg-dark-800/50'"
                :aria-pressed="step === index"
                @click="step = index"
              >
                <XiaoMark :active="index" class="mt-0.5 h-8 w-10 shrink-0 text-primary-700 dark:text-primary-300" />
                <span class="min-w-0">
                  <span class="block font-semibold">{{ item.title }}</span>
                  <span class="mt-1 block text-sm leading-relaxed text-gray-600 dark:text-dark-200">{{ item.desc }}</span>
                </span>
              </button>
            </div>
          </div>
          <div class="min-w-0 self-center rounded-2xl bg-dark-900 p-5 text-white dark:border dark:border-dark-700">
            <div class="flex items-center justify-between gap-3 text-sm">
              <span class="text-dark-300">{{ steps[step].caption }}</span>
              <button v-if="steps[step].code" type="button" class="rounded-lg px-2 py-1 text-dark-200 hover:bg-dark-800 hover:text-white" @click="copyToClipboard(steps[step].code)">
                {{ copied ? t('common.copied') : t('common.copy') }}
              </button>
            </div>
            <pre class="mt-4 min-h-[11rem] overflow-x-auto font-mono text-sm leading-relaxed text-dark-100"><code>{{ steps[step].code }}</code></pre>
          </div>
        </div>
      </section>

      <section class="mx-auto max-w-6xl px-5 py-16 sm:px-8">
        <dl class="grid gap-10 md:grid-cols-3">
          <div v-for="fact in facts" :key="fact.title">
            <dt class="text-lg font-semibold">{{ fact.title }}</dt>
            <dd class="mt-2 leading-relaxed text-gray-600 dark:text-dark-200">{{ fact.desc }}</dd>
          </div>
        </dl>
      </section>
    </main>

    <footer class="border-t border-gray-200 py-6 text-sm text-gray-500 dark:border-dark-800 dark:text-dark-300">
      <div class="mx-auto flex max-w-6xl px-5 sm:px-8 flex-wrap items-center justify-between gap-3">
        <span>&copy; {{ year }} {{ siteName }}</span>
        <a :href="UPSTREAM_URL" target="_blank" rel="noopener noreferrer" class="hover:text-gray-900 hover:underline dark:hover:text-white">
          {{ t('brandHome.basedOn', { name: UPSTREAM_NAME }) }}
        </a>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { buildGatewayUrl } from '@/api/url'
import LocaleSwitcher from '@/components/common/LocaleSwitcher.vue'
import Icon from '@/components/icons/Icon.vue'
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

const { t } = useI18n()
const { copied, copyToClipboard } = useClipboard()

const entryPath = computed(() => (props.isAuthenticated ? props.dashboardPath : '/login'))
const year = new Date().getFullYear()
const picked = ref<number | null>(null)
const step = ref(1)

const demoOptions = computed(() =>
  (['a', 'b'] as const).map((key) => ({
    label: t(`brandHome.demo.${key}.label`),
    answer: t(`brandHome.demo.${key}.answer`),
    style: t(`brandHome.demo.${key}.style`)
  }))
)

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

const facts = computed(() =>
  (['billing', 'routing', 'control'] as const).map((key) => ({
    title: t(`brandHome.facts.${key}.title`),
    desc: t(`brandHome.facts.${key}.desc`)
  }))
)
</script>
