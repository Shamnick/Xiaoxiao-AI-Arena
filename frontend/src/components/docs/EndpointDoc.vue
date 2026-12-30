<template>
  <article :id="item.id" data-doc class="scroll-mt-24 grid grid-cols-1 gap-6 border-t border-gray-200 pt-8 dark:border-primary-400/20 xl:grid-cols-2">
    <div class="min-w-0 space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h3 class="text-xl font-bold"><a :href="`#${item.id}`" class="hover:text-primary-700 dark:hover:text-primary-300">{{ pick(item.title) }}</a></h3>
        <router-link v-if="item.studio" :to="{ path: '/studio', query: { mode: item.studio } }" class="btn btn-secondary btn-sm"><Icon name="sparkles" size="sm" />{{ t('apiDocs.tryIt') }}</router-link>
      </div>
      <p class="flex flex-wrap items-center gap-3 font-mono text-sm">
        <MethodBadge :method="item.spec.method" />
        <button type="button" class="break-all text-left hover:text-primary-700 dark:hover:text-primary-300" :title="t('common.copy')" @click="copyToClipboard(origin + displayPath(item.spec.path))">{{ displayPath(item.spec.path) }}</button>
      </p>
      <p class="leading-relaxed text-gray-700 dark:text-dark-100">{{ pick(item.desc) }}</p>
      <dl v-if="item.group || item.billing" class="space-y-1.5 rounded-r-xl border-l-2 border-neon-400 bg-neon-500/5 px-4 py-2.5 text-sm text-gray-700 dark:text-dark-100">
        <div v-if="item.group"><dt class="inline font-bold">{{ t('apiDocs.group') }}</dt><dd class="inline">{{ pick(item.group) }}</dd></div>
        <div v-if="item.billing"><dt class="inline font-bold">{{ t('apiDocs.billing') }}</dt><dd class="inline">{{ pick(item.billing) }}</dd></div>
      </dl>
      <ParamList v-if="item.params" :title="t('apiDocs.params')" :items="item.params" />
      <ParamList v-if="item.fields" :title="t('apiDocs.fields')" :items="item.fields" />
      <ul v-if="item.notes" class="list-disc space-y-1.5 break-words pl-5 text-sm leading-relaxed text-gray-600 dark:text-dark-200"><li v-for="note in item.notes" :key="note.zh">{{ pick(note) }}</li></ul>
      <section v-if="item.related">
        <h4 class="text-sm font-semibold text-gray-900 dark:text-white">{{ t('apiDocs.related') }}</h4>
        <ul class="mt-2 space-y-2.5 text-sm">
          <li v-for="other in item.related" :key="other.method + other.path" class="flex items-start gap-3">
            <MethodBadge :method="other.method" class="w-16" />
            <span class="min-w-0"><code class="break-all font-mono text-gray-900 dark:text-white">{{ other.path }}</code><span class="block text-gray-600 dark:text-dark-200">{{ pick(other.desc) }}</span></span>
          </li>
        </ul>
      </section>
      <p v-if="item.aliases" class="break-all text-xs text-gray-500 dark:text-dark-300">{{ t('apiDocs.aliases') }}<code class="font-mono">{{ item.aliases.join(', ') }}</code></p>
    </div>
    <div class="min-w-0 space-y-4 xl:sticky xl:top-24 xl:self-start">
      <CodeSample :spec="localizeSpec(item.spec, locale)" />
      <div v-if="item.response">
        <h4 class="mb-2 text-sm font-semibold">{{ t('apiDocs.response') }}</h4>
        <pre class="max-h-96 overflow-auto rounded-xl border border-dark-700 bg-dark-950 p-4 font-mono text-[13px] leading-relaxed text-dark-50 dark:border-primary-400/20" tabindex="0"><code>{{ localizeResponse(item.response, locale) }}</code></pre>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import Icon from '@/components/icons/Icon.vue'
import CodeSample from '@/components/studio/CodeSample.vue'
import { useClipboard } from '@/composables/useClipboard'
import { displayPath } from '@/docs/apiDocs'
import { localizeResponse, localizeSpec } from '@/docs/samples'
import type { DocEndpoint, Localized } from '@/docs/types'
import MethodBadge from './MethodBadge.vue'
import ParamList from './ParamList.vue'

defineProps<{ item: DocEndpoint; origin: string }>()
const { t, locale } = useI18n()
const { copyToClipboard } = useClipboard()
const pick = (text: Localized) => (locale.value === 'zh' ? text.zh : text.en)
</script>
