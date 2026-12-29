<template>
  <div class="min-h-screen">
    <SiteHeader />
    <div class="mx-auto grid max-w-[96rem] gap-10 px-4 pb-24 pt-8 sm:px-8 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <nav class="hidden text-sm lg:sticky lg:top-24 lg:block lg:max-h-[calc(100vh-8rem)] lg:self-start lg:overflow-y-auto" :aria-label="t('apiDocs.toc')">
        <div v-for="group in toc" :key="group.title" class="mb-6">
          <p class="mb-2 font-semibold text-gray-900 dark:text-white">{{ group.title }}</p>
          <ul class="border-l border-gray-200 dark:border-primary-400/20">
            <li v-for="item in group.items" :key="item.id">
              <a
                :href="`#${item.id}`"
                class="-ml-px block border-l-2 py-1.5 pl-4 transition-colors"
                :class="active === item.id ? 'border-primary-400 text-primary-700 dark:text-primary-300' : 'border-transparent text-gray-600 hover:text-gray-950 dark:text-dark-200 dark:hover:text-white'"
                :aria-current="active === item.id ? 'location' : undefined"
              >{{ item.title }}</a>
            </li>
          </ul>
        </div>
      </nav>

      <main class="min-w-0 space-y-16">
        <section>
          <h1 class="text-neon w-fit text-3xl font-black sm:text-5xl">{{ t('apiDocs.title') }}</h1>
          <p class="mt-4 max-w-3xl text-lg leading-relaxed text-gray-600 dark:text-dark-200">{{ t('apiDocs.subtitle') }}</p>
          <a v-if="docUrl" :href="docUrl" target="_blank" rel="noopener noreferrer" class="mt-4 inline-flex items-center gap-1.5 text-primary-700 hover:underline dark:text-primary-300">{{ t('apiDocs.moreDocs') }}<Icon name="externalLink" size="sm" /></a>
        </section>

        <section id="quick-start" data-doc class="doc-anchor space-y-5">
          <h2 class="doc-heading">{{ t('apiDocs.quickStart') }}</h2>
          <dl class="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div class="card p-5">
              <dt class="font-semibold">{{ t('apiDocs.baseUrl') }}</dt>
              <dd class="mt-2">
                <button type="button" class="break-all text-left font-mono text-primary-700 hover:underline dark:text-primary-300" @click="copyToClipboard(`${origin}/v1`)">{{ origin }}/v1</button>
                <p class="mt-2 text-sm text-gray-600 dark:text-dark-200">{{ t('apiDocs.baseUrlHint') }}</p>
              </dd>
            </div>
            <div class="card p-5">
              <dt class="font-semibold">{{ t('apiDocs.auth') }}</dt>
              <dd class="mt-2">
                <code class="break-all font-mono text-primary-700 dark:text-primary-300">Authorization: Bearer sk-...</code>
                <p class="mt-2 text-sm text-gray-600 dark:text-dark-200">{{ t('apiDocs.authHint') }}</p>
                <router-link to="/keys" class="mt-2 inline-block text-sm text-primary-700 hover:underline dark:text-primary-300">{{ t('apiDocs.getKey') }}</router-link>
              </dd>
            </div>
          </dl>
        </section>

        <section id="playground" data-doc class="doc-anchor space-y-5">
          <h2 class="doc-heading">{{ t('features.playground.title') }}</h2>
          <p class="max-w-3xl text-gray-600 dark:text-dark-200">{{ t('features.playground.subtitle') }}</p>
          <ApiPlayground :origin="origin" />
        </section>

        <section id="tools" data-doc class="doc-anchor space-y-5">
          <h2 class="doc-heading">{{ t('apiDocs.tools') }}</h2>
          <div class="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <article v-for="tool in tools" :key="tool.id" class="card flex flex-col p-5">
              <div class="flex items-center justify-between gap-3">
                <h3 class="text-lg font-bold">{{ tool.name }}</h3>
                <button type="button" class="btn btn-secondary btn-sm" :aria-label="`${t('common.copy')} ${tool.name}`" @click="copyToClipboard(tool.code)">{{ t('common.copy') }}</button>
              </div>
              <p class="mt-1 text-sm text-gray-600 dark:text-dark-200">{{ pick(tool.desc) }}</p>
              <pre class="doc-code mt-3 flex-1" tabindex="0"><code>{{ tool.code }}</code></pre>
            </article>
          </div>
        </section>

        <section v-for="section in DOC_SECTIONS" :key="section.id" class="space-y-12">
          <h2 class="doc-heading">{{ pick(section.title) }}</h2>
          <article v-for="item in section.endpoints" :id="item.id" :key="item.id" data-doc class="doc-anchor grid grid-cols-1 gap-6 border-t border-gray-200 pt-8 dark:border-primary-400/20 xl:grid-cols-2">
            <div class="min-w-0 space-y-5">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <h3 class="text-xl font-bold">{{ pick(item.title) }}</h3>
                <router-link v-if="item.studio" :to="{ path: '/studio', query: { mode: item.studio } }" class="btn btn-secondary btn-sm"><Icon name="sparkles" size="sm" />{{ t('apiDocs.tryIt') }}</router-link>
              </div>
              <p class="flex flex-wrap items-center gap-3 font-mono text-sm">
                <span class="rounded-md px-2 py-0.5 text-xs font-bold" :class="item.spec.method === 'GET' ? 'bg-primary-400/20 text-primary-800 dark:text-primary-200' : 'bg-neon-500/20 text-neon-700 dark:text-neon-300'">{{ item.spec.method }}</span>
                <button type="button" class="break-all text-left hover:text-primary-700 dark:hover:text-primary-300" @click="copyToClipboard(origin + item.spec.path)">{{ decodeURIComponent(item.spec.path) }}</button>
              </p>
              <p class="leading-relaxed text-gray-700 dark:text-dark-100">{{ pick(item.desc) }}</p>
              <p v-if="item.group" class="rounded-r-xl border-l-2 border-neon-400 bg-neon-500/5 px-4 py-2.5 text-sm text-gray-700 dark:text-dark-100"><b>{{ t('apiDocs.group') }}</b>{{ pick(item.group) }}</p>
              <dl v-if="item.params" class="divide-y divide-gray-200 dark:divide-primary-400/15">
                <div v-for="param in item.params" :key="param.name" class="py-3">
                  <dt class="flex flex-wrap items-baseline gap-x-3">
                    <code class="break-all font-mono text-sm font-semibold text-gray-900 dark:text-white">{{ param.name }}</code>
                    <span class="font-mono text-xs text-gray-500 dark:text-dark-300">{{ param.type }}</span>
                    <span v-if="param.required" class="text-xs text-amber-700 dark:text-amber-300">{{ t('apiDocs.required') }}</span>
                  </dt>
                  <dd class="mt-1 break-words text-sm leading-relaxed text-gray-600 dark:text-dark-200">{{ pick(param.desc) }}</dd>
                </div>
              </dl>
              <ul v-if="item.notes" class="list-disc space-y-1.5 break-words pl-5 text-sm leading-relaxed text-gray-600 dark:text-dark-200"><li v-for="note in item.notes" :key="note.zh">{{ pick(note) }}</li></ul>
              <p v-if="item.aliases" class="break-all text-xs text-gray-500 dark:text-dark-300">{{ t('apiDocs.aliases') }}<code class="font-mono">{{ item.aliases.join(', ') }}</code></p>
            </div>
            <div class="min-w-0 space-y-4">
              <CodeSample :spec="item.spec" />
              <div v-if="item.response">
                <p class="mb-2 text-sm font-semibold">{{ t('apiDocs.response') }}</p>
                <pre class="doc-code" tabindex="0"><code>{{ item.response }}</code></pre>
              </div>
            </div>
          </article>
        </section>

        <section id="errors" data-doc class="doc-anchor space-y-5">
          <h2 class="doc-heading">{{ t('apiDocs.errors') }}</h2>
          <p class="text-gray-600 dark:text-dark-200">{{ t('apiDocs.errorsHint') }}</p>
          <dl class="card divide-y divide-gray-200 dark:divide-primary-400/15">
            <div v-for="item in ERROR_CODES" :key="item.status" class="grid gap-1 px-5 py-3.5 sm:grid-cols-[8rem_1fr]">
              <dt class="font-mono font-semibold">{{ item.status }}</dt>
              <dd class="text-gray-600 dark:text-dark-200">{{ pick(item.desc) }}</dd>
            </div>
          </dl>
        </section>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { buildGatewayUrl } from '@/api/url'
import SiteHeader from '@/components/brand/SiteHeader.vue'
import Icon from '@/components/icons/Icon.vue'
import CodeSample from '@/components/studio/CodeSample.vue'
import ApiPlayground from '@/components/docs/ApiPlayground.vue'
import { useClipboard } from '@/composables/useClipboard'
import { DOC_SECTIONS, ERROR_CODES, toolConfigs, type Localized } from '@/docs/apiDocs'
import { useAppStore } from '@/stores'
import { sanitizeUrl } from '@/utils/url'

const { t, locale } = useI18n()
const appStore = useAppStore()
const { copyToClipboard } = useClipboard()
const pick = (text: Localized) => (locale.value === 'zh' ? text.zh : text.en)
const origin = buildGatewayUrl('/').replace(/\/$/, '')
const tools = toolConfigs(origin)
const docUrl = computed(() => sanitizeUrl(appStore.cachedPublicSettings?.doc_url || appStore.docUrl || ''))

const toc = computed(() => [
  { title: t('apiDocs.start'), items: [{ id: 'quick-start', title: t('apiDocs.quickStart') }, { id: 'playground', title: t('features.playground.title') }, { id: 'tools', title: t('apiDocs.tools') }] },
  ...DOC_SECTIONS.map((section) => ({ title: pick(section.title), items: section.endpoints.map((item) => ({ id: item.id, title: pick(item.title) })) })),
  { title: t('apiDocs.help'), items: [{ id: 'errors', title: t('apiDocs.errors') }] }
])

const active = ref('quick-start')
function onScroll() {
  const passed = [...document.querySelectorAll<HTMLElement>('[data-doc]')].filter((element) => element.getBoundingClientRect().top < 160)
  active.value = passed[passed.length - 1]?.id ?? 'quick-start'
}
onMounted(() => window.addEventListener('scroll', onScroll, { passive: true }))
onBeforeUnmount(() => window.removeEventListener('scroll', onScroll))
</script>

<style scoped>
.doc-anchor { scroll-margin-top: 6rem; }
.doc-heading { @apply text-2xl font-black sm:text-3xl; }
.doc-code { @apply max-h-96 overflow-auto rounded-xl border border-dark-700 bg-dark-950 p-4 font-mono text-[13px] leading-relaxed text-dark-50 dark:border-primary-400/20; }
</style>
