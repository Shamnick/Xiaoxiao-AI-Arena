<template>
  <div class="min-h-screen">
    <SiteHeader />
    <main class="mx-auto max-w-4xl space-y-12 px-4 pb-24 pt-8 sm:px-8">
      <section>
        <h1 class="text-neon w-fit text-3xl font-black sm:text-5xl">{{ t('about.title') }}</h1>
        <p class="mt-4 max-w-3xl text-lg leading-relaxed text-gray-600 dark:text-dark-200">{{ t('about.lead') }}</p>
      </section>

      <section class="space-y-5">
        <h2 class="text-2xl font-black sm:text-3xl">{{ t('about.origin.title') }}</h2>
        <p class="leading-relaxed text-gray-600 dark:text-dark-200">
          {{ t('about.origin.body', { name: UPSTREAM_NAME, license: LICENSE_NAME }) }}
        </p>
        <dl class="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div class="card p-5">
            <dt class="text-sm text-gray-500 dark:text-dark-300">{{ t('about.origin.upstream') }}</dt>
            <dd class="mt-2">
              <a
                :href="UPSTREAM_URL"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1.5 font-mono text-sm text-primary-700 hover:underline dark:text-primary-300"
              >
                {{ UPSTREAM_NAME }}
                <Icon name="externalLink" size="sm" />
              </a>
            </dd>
          </div>
          <div class="card p-5">
            <dt class="text-sm text-gray-500 dark:text-dark-300">{{ t('about.origin.repo') }}</dt>
            <dd class="mt-2">
              <a
                :href="REPO_URL"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1.5 break-words font-mono text-xs text-primary-700 hover:underline dark:text-primary-300"
              >
                {{ REPO_SLUG }}
                <Icon name="externalLink" size="sm" class="shrink-0" />
              </a>
            </dd>
          </div>
          <div class="card p-5">
            <dt class="text-sm text-gray-500 dark:text-dark-300">{{ t('about.origin.license') }}</dt>
            <dd class="mt-2 font-mono text-sm text-primary-700 dark:text-primary-300">{{ LICENSE_NAME }}</dd>
          </div>
        </dl>
      </section>

      <section class="space-y-5">
        <h2 class="text-2xl font-black sm:text-3xl">{{ t('about.docs.title') }}</h2>
        <p class="leading-relaxed text-gray-600 dark:text-dark-200">{{ t('about.docs.body') }}</p>
        <div class="flex flex-wrap gap-3">
          <a
            :href="COMPLIANCE_DOC_URL_ZH"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-1.5 rounded-full border border-gray-200 px-4 py-2 text-sm text-gray-700 transition-colors hover:text-gray-950 dark:border-primary-400/20 dark:text-dark-100 dark:hover:text-white"
          >
            <Icon name="shield" size="sm" />
            {{ t('about.docs.complianceZh') }}
          </a>
          <a
            :href="COMPLIANCE_DOC_URL_EN"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-1.5 rounded-full border border-gray-200 px-4 py-2 text-sm text-gray-700 transition-colors hover:text-gray-950 dark:border-primary-400/20 dark:text-dark-100 dark:hover:text-white"
          >
            <Icon name="shield" size="sm" />
            {{ t('about.docs.complianceEn') }}
          </a>
          <a
            :href="REPO_URL"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-1.5 rounded-full border border-gray-200 px-4 py-2 text-sm text-gray-700 transition-colors hover:text-gray-950 dark:border-primary-400/20 dark:text-dark-100 dark:hover:text-white"
          >
            <Icon name="book" size="sm" />
            {{ t('about.docs.repo') }}
          </a>
        </div>
      </section>

      <section class="space-y-5">
        <h2 class="text-2xl font-black sm:text-3xl">{{ t('about.license.title') }}</h2>
        <p class="text-sm text-gray-600 dark:text-dark-200">{{ t('about.license.note', { license: LICENSE_NAME }) }}</p>
        <details class="card group overflow-hidden">
          <summary class="flex cursor-pointer list-none items-center justify-between gap-3 p-5 font-semibold">
            <span class="font-mono">{{ LICENSE_NAME }}</span>
            <Icon name="chevronDown" class="transition-transform group-open:rotate-180" />
          </summary>
          <pre class="max-h-[32rem] overflow-auto border-t border-gray-200 p-5 font-mono text-xs leading-relaxed text-gray-700 dark:border-primary-400/20 dark:text-dark-200">{{ licenseText }}</pre>
        </details>
      </section>

      <section class="space-y-5">
        <h2 class="text-2xl font-black sm:text-3xl">{{ t('features.changelog.title') }}</h2>
        <ol class="relative space-y-6 border-l border-gray-200 pl-6 dark:border-primary-400/20">
          <li v-for="entry in changelog" :key="entry.version" class="relative">
            <span class="absolute -left-[1.9rem] top-1.5 h-2.5 w-2.5 rounded-full bg-primary-400 ring-4 ring-gray-50 dark:ring-dark-950" aria-hidden="true"></span>
            <div class="flex flex-wrap items-baseline gap-2">
              <span class="font-mono text-sm font-semibold text-primary-700 dark:text-primary-300">{{ entry.version }}</span>
              <span class="text-xs text-gray-500 dark:text-dark-300">{{ entry.date }}</span>
              <h3 class="text-base font-bold">{{ entry.title }}</h3>
            </div>
            <ul class="mt-2 list-disc space-y-1 pl-5 text-sm text-gray-600 dark:text-dark-200">
              <li v-for="item in entry.items" :key="item">{{ item }}</li>
            </ul>
          </li>
        </ol>
      </section>

      <p class="border-t border-gray-200 pt-6 text-sm text-gray-500 dark:border-primary-400/20 dark:text-dark-300">
        {{ t('about.copyright', { year, name: siteName, license: LICENSE_NAME }) }}
      </p>
    </main>
  </div>
</template>

<script setup lang="ts">
/** 关于页：品牌介绍、上游来源声明、合规文档入口与许可证全文 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import SiteHeader from '@/components/brand/SiteHeader.vue'
import Icon from '@/components/icons/Icon.vue'
import {
  COMPLIANCE_DOC_URL_EN,
  COMPLIANCE_DOC_URL_ZH,
  LICENSE_NAME,
  REPO_SLUG,
  REPO_URL,
  UPSTREAM_NAME,
  UPSTREAM_URL
} from '@/constants/brand'
import { useAppStore } from '@/stores'
import { localizeSiteName } from '@/utils/brand'
import licenseText from '../../../LICENSE?raw'

const { t, tm, rt } = useI18n()
const appStore = useAppStore()
const siteName = computed(() => localizeSiteName(appStore.cachedPublicSettings?.site_name || appStore.siteName, t))
const year = new Date().getFullYear()
const changelog = computed(() => {
  const raw = tm('features.changelog.entries') as unknown
  if (!Array.isArray(raw)) return [] as Array<{ version: string; date: string; title: string; items: string[] }>
  return raw.map((entry) => {
    const item = entry as { version?: unknown; date?: unknown; title?: unknown; items?: unknown }
    return {
      version: rt(item.version as string),
      date: rt(item.date as string),
      title: rt(item.title as string),
      items: Array.isArray(item.items) ? item.items.map((value) => rt(value as string)) : []
    }
  })
})
</script>
