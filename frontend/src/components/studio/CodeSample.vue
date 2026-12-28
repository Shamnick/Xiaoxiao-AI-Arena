<template>
  <div class="overflow-hidden rounded-xl border border-dark-700 bg-dark-950 dark:border-primary-400/25">
    <div class="flex items-center justify-between gap-2 border-b border-white/10 px-2 py-1.5">
      <div class="flex">
        <button
          v-for="item in SNIPPET_LANGUAGES"
          :key="item.id"
          type="button"
          class="rounded-lg px-3 py-1.5 text-xs transition-colors"
          :class="language === item.id ? 'bg-primary-400/15 font-semibold text-primary-200' : 'text-dark-200 hover:text-white'"
          :aria-pressed="language === item.id"
          @click="language = item.id"
        >
          {{ item.label }}
        </button>
      </div>
      <button type="button" class="rounded-lg px-3 py-1.5 text-xs text-primary-200 hover:bg-primary-400/15" @click="copyToClipboard(code)">{{ copied ? t('common.copied') : t('common.copy') }}</button>
    </div>
    <pre class="max-h-[32rem] overflow-auto p-4 font-mono text-[13px] leading-relaxed text-dark-50" tabindex="0"><code>{{ code }}</code></pre>
  </div>
</template>

<script lang="ts">
import { ref } from 'vue'
import type { SnippetLanguage } from '@/studio/snippets'

/** 文档里有很多段示例，切换语言时一起切换 */
const language = ref<SnippetLanguage>('curl')
</script>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { buildGatewayUrl } from '@/api/url'
import { useClipboard } from '@/composables/useClipboard'
import { buildSnippet, SNIPPET_LANGUAGES } from '@/studio/snippets'
import type { RequestSpec } from '@/studio/types'

const props = defineProps<{ spec: RequestSpec }>()
const { t } = useI18n()
const { copied, copyToClipboard } = useClipboard()
const origin = buildGatewayUrl('/').replace(/\/$/, '')
const code = computed(() => buildSnippet(language.value, props.spec, origin))
</script>
