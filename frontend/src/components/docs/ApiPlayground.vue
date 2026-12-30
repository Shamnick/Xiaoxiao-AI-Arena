<template>
  <div class="card space-y-5 p-5 sm:p-6">
    <form class="space-y-4" @submit.prevent="send">
      <div class="grid gap-4 sm:grid-cols-2">
        <div>
          <label class="input-label">{{ t('features.playground.endpoint') }}</label>
          <Select v-model="endpoint" :options="endpointOptions" :aria-label="t('features.playground.endpoint')" />
        </div>
        <div>
          <label class="input-label" for="playground-model">{{ t('features.playground.model') }}</label>
          <input id="playground-model" v-model="model" type="text" class="input font-mono text-sm" :placeholder="t('features.playground.modelPlaceholder')" autocomplete="off" spellcheck="false">
        </div>
      </div>

      <div>
        <label class="input-label" for="playground-key">{{ t('features.playground.keyLabel') }}</label>
        <input id="playground-key" v-model="apiKey" type="password" class="input font-mono text-sm" :placeholder="t('features.playground.keyPlaceholder')" autocomplete="off" spellcheck="false">
        <p class="input-hint">{{ t('features.playground.keyHint') }}</p>
      </div>

      <div>
        <label class="input-label" for="playground-prompt">{{ t('features.playground.prompt') }}</label>
        <textarea id="playground-prompt" v-model="prompt" rows="3" class="input text-sm" :placeholder="t('features.playground.promptPlaceholder')"></textarea>
      </div>

      <div class="rounded-xl border border-gray-200 bg-gray-50/60 p-3 text-xs dark:border-primary-400/15 dark:bg-dark-950/40">
        <p class="mb-1.5 font-semibold text-gray-600 dark:text-dark-200">{{ t('features.playground.requestPreview') }}</p>
        <p class="break-all font-mono text-gray-700 dark:text-dark-100">{{ preview.method }} {{ preview.url }}</p>
        <pre class="mt-1.5 max-h-40 overflow-auto whitespace-pre-wrap break-all font-mono text-[11px] text-gray-500 dark:text-dark-300">{{ preview.body }}</pre>
      </div>

      <div class="flex flex-wrap items-center gap-3">
        <button type="submit" class="btn btn-neon" :disabled="loading">
          <Icon name="play" size="sm" />{{ loading ? t('features.playground.sending') : t('features.playground.send') }}
        </button>
        <p v-if="validationError" class="text-sm text-amber-700 dark:text-amber-300" role="alert">{{ validationError }}</p>
      </div>
    </form>

    <div v-if="result" class="space-y-2 border-t border-gray-200 pt-4 dark:border-primary-400/20">
      <div class="flex flex-wrap items-center gap-3 text-sm">
        <span class="font-semibold">{{ t('features.playground.response') }}</span>
        <span
          class="rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums"
          :class="result.ok ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200' : 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200'"
        >{{ t('features.playground.status') }} {{ result.status || '—' }}</span>
        <span class="tabular-nums text-xs text-gray-500 dark:text-dark-300">{{ t('features.playground.duration') }} {{ result.durationMs }} ms</span>
        <button type="button" class="btn btn-secondary btn-sm ml-auto" @click="copyResult">{{ copied ? t('common.copied') : t('features.playground.copy') }}</button>
      </div>
      <pre class="max-h-[28rem] overflow-auto rounded-xl border border-dark-700 bg-dark-950 p-4 font-mono text-[12px] leading-relaxed text-dark-50 dark:border-primary-400/20" tabindex="0"><code>{{ result.body }}</code></pre>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '@/components/icons/Icon.vue'
import Select from '@/components/common/Select.vue'
import { useClipboard } from '@/composables/useClipboard'
import { buildPlaygroundRequest, PLAYGROUND_ENDPOINTS, type PlaygroundEndpointId, type PlaygroundRequest } from '@/docs/playground'

const props = defineProps<{ origin: string }>()
const { t } = useI18n()
const { copyToClipboard } = useClipboard()

const endpoint = ref<PlaygroundEndpointId>('chat')
const apiKey = ref('')
const model = ref('')
const prompt = ref('')
const loading = ref(false)
const validationError = ref('')
const copied = ref(false)

interface PlaygroundResult {
  ok: boolean
  status: number
  durationMs: number
  body: string
}

const result = ref<PlaygroundResult | null>(null)

const endpointOptions = computed(() =>
  PLAYGROUND_ENDPOINTS.map((item) => ({ value: item.id, label: `${item.method} ${item.path}` }))
)

const previewRequest = computed<PlaygroundRequest>(() =>
  buildPlaygroundRequest(props.origin, {
    endpoint: endpoint.value,
    apiKey: apiKey.value ? '***' : '',
    model: model.value.trim() || 'model',
    prompt: prompt.value.trim() || '…'
  })
)
const preview = computed(() => ({
  method: previewRequest.value.method,
  url: previewRequest.value.url,
  body: JSON.stringify(previewRequest.value.body, null, 2)
}))

function formatBody(text: string): string {
  try {
    const parsed = JSON.parse(text)
    const formatted = JSON.stringify(parsed, null, 2)
    return formatted.length > 20000 ? `${formatted.slice(0, 20000)}\n…` : formatted
  } catch {
    return text.length > 20000 ? `${text.slice(0, 20000)}\n…` : text
  }
}

async function send() {
  validationError.value = ''
  const trimmedPrompt = prompt.value.trim()
  const trimmedModel = model.value.trim()
  if (!trimmedModel) {
    validationError.value = t('features.playground.needModel')
    return
  }
  if (!trimmedPrompt) {
    validationError.value = t('features.playground.needPrompt')
    return
  }
  if (!apiKey.value.trim()) {
    validationError.value = t('features.playground.needKey')
    return
  }
  const request = buildPlaygroundRequest(props.origin, {
    endpoint: endpoint.value,
    apiKey: apiKey.value.trim(),
    model: trimmedModel,
    prompt: trimmedPrompt
  })
  loading.value = true
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 120_000)
  const started = performance.now()
  try {
    const response = await fetch(request.url, {
      method: request.method,
      headers: request.headers,
      body: JSON.stringify(request.body),
      credentials: 'same-origin',
      signal: controller.signal
    })
    const text = await response.text()
    result.value = {
      ok: response.ok,
      status: response.status,
      durationMs: Math.round(performance.now() - started),
      body: formatBody(text)
    }
  } catch (error) {
    result.value = {
      ok: false,
      status: 0,
      durationMs: Math.round(performance.now() - started),
      body: `${t('features.playground.error')}: ${(error as Error)?.message || String(error)}`
    }
  } finally {
    clearTimeout(timer)
    loading.value = false
  }
}

async function copyResult() {
  if (!result.value) return
  await copyToClipboard(result.value.body)
  copied.value = true
  setTimeout(() => { copied.value = false }, 1800)
}
</script>
