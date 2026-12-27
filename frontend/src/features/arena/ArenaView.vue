<template>
  <AppLayout>
    <div class="mx-auto max-w-7xl space-y-6">
      <div v-if="loadingKeys" class="flex justify-center py-16"><LoadingSpinner /></div>

      <div v-else-if="keysError" class="card p-8 text-center" role="alert">
        <p class="font-medium text-gray-900 dark:text-white">{{ t('arena.keysFailed') }}</p>
        <button type="button" class="btn btn-secondary mt-4" @click="loadKeys">{{ t('common.retry') }}</button>
      </div>

      <div v-else-if="keys.length === 0" class="card p-8 text-center">
        <p class="text-lg font-semibold text-gray-900 dark:text-white">{{ t('arena.noKeysTitle') }}</p>
        <p class="mt-2 text-gray-600 dark:text-dark-200">{{ t('arena.noKeysDesc') }}</p>
        <router-link to="/keys" class="btn btn-primary mt-5">{{ t('arena.createKey') }}</router-link>
      </div>

      <template v-else>
        <form class="card p-5 sm:p-6" @submit.prevent="start">
          <fieldset :disabled="running" class="min-w-0">
            <legend class="sr-only">{{ t('arena.contestants') }}</legend>
            <div class="grid gap-4 md:grid-cols-2">
              <div v-for="(lane, index) in lanes" :key="lane.id" class="min-w-0 rounded-xl bg-gray-50 p-4 dark:bg-dark-900/60">
                <div class="mb-3 flex items-center justify-between">
                  <span class="text-sm font-semibold text-gray-900 dark:text-white">{{ t('arena.contestant', { n: index + 1 }) }}</span>
                  <button v-if="lanes.length > MIN_LANES" type="button" class="text-sm text-gray-500 hover:text-red-600 dark:text-dark-300" @click="lanes.splice(index, 1)">
                    {{ t('arena.remove') }}
                  </button>
                </div>
                <div class="grid gap-3 sm:grid-cols-2">
                  <Select
                    v-model="lane.keyId"
                    :options="keyOptions"
                    :disabled="running"
                    :aria-label="t('arena.apiKey')"
                    @change="onKeyChange(lane)"
                  />
                  <Select
                    v-model="lane.model"
                    :options="modelOptions(lane)"
                    :disabled="running || catalog(lane).loading"
                    :placeholder="catalog(lane).loading ? t('common.loading') : t('arena.chooseModel')"
                    :aria-label="t('arena.model')"
                    searchable
                  />
                </div>
                <p v-if="catalog(lane).error" class="mt-2 text-sm text-red-600 dark:text-red-400" role="alert">
                  {{ t('arena.modelsFailed', { reason: catalog(lane).error }) }}
                  <button type="button" class="underline" @click="loadModels(lane.keyId, true)">{{ t('common.retry') }}</button>
                </p>
              </div>
            </div>
            <button v-if="lanes.length < MAX_LANES" type="button" class="btn btn-ghost btn-sm mt-3" @click="addLane">
              <Icon name="plus" size="sm" />{{ t('arena.addContestant') }}
            </button>

            <label for="arena-prompt" class="input-label mt-5">{{ t('arena.prompt') }}</label>
            <textarea
              id="arena-prompt"
              v-model="prompt"
              rows="4"
              class="input resize-y"
              :placeholder="t('arena.promptPlaceholder')"
              @keydown.enter.meta.prevent="start"
              @keydown.enter.ctrl.prevent="start"
            ></textarea>
            <details class="mt-3">
              <summary class="cursor-pointer text-sm text-gray-600 dark:text-dark-200">{{ t('arena.systemPrompt') }}</summary>
              <textarea v-model="system" rows="2" class="input mt-2 resize-y" :aria-label="t('arena.systemPrompt')"></textarea>
            </details>
          </fieldset>

          <div class="mt-5 flex flex-wrap items-center justify-between gap-4">
            <label class="flex items-start gap-3 text-sm">
              <input v-model="blind" type="checkbox" class="mt-0.5 h-4 w-4 rounded border-gray-300 accent-primary-700" :disabled="running" />
              <span>
                <span class="block font-medium text-gray-900 dark:text-white">{{ t('arena.blind') }}</span>
                <span class="block text-gray-500 dark:text-dark-300">{{ t('arena.blindHint') }}</span>
              </span>
            </label>
            <button v-if="running" type="button" class="btn btn-secondary" @click="stop">{{ t('arena.stop') }}</button>
            <button v-else type="submit" class="btn btn-primary" :disabled="!canStart">{{ t('arena.start', { n: lanes.length }) }}</button>
          </div>
          <p class="mt-3 text-sm text-gray-500 dark:text-dark-300">{{ hasDuplicateModels ? t('arena.duplicateModels') : t('arena.costNotice') }}</p>
        </form>

        <section v-if="round" :aria-label="t('arena.answers')">
          <div class="grid gap-4 md:grid-cols-2" :class="round.entries.length === 3 && 'xl:grid-cols-3'">
            <article
              v-for="(entry, index) in round.entries"
              :key="entry.id"
              data-testid="arena-entry"
              class="card flex min-w-0 flex-col p-5"
              :class="round.vote === entry.id && 'ring-2 ring-amber-400'"
            >
              <header class="flex items-center justify-between gap-3">
                <h2 class="min-w-0 truncate font-semibold text-gray-900 dark:text-white" :title="revealed ? entry.model : undefined">
                  {{ revealed ? entry.model : t('arena.answerLabel', { letter: LETTERS[index] }) }}
                </h2>
                <span class="shrink-0 text-sm text-gray-500 dark:text-dark-300">{{ t(`arena.status.${entry.status}`) }}</span>
              </header>

              <details v-if="entry.reasoning && revealed" class="mt-3 text-sm text-gray-500 dark:text-dark-300">
                <summary class="cursor-pointer">{{ t('arena.reasoning') }}</summary>
                <p class="mt-2 max-h-60 overflow-y-auto whitespace-pre-wrap">{{ entry.reasoning }}</p>
              </details>
              <div v-if="entry.status === 'done'" class="arena-answer mt-4 flex-1 text-gray-800 dark:text-gray-100" v-html="renderMarkdown(entry.content)"></div>
              <p v-else-if="entry.content" class="mt-4 flex-1 whitespace-pre-wrap break-words leading-relaxed text-gray-800 dark:text-gray-100">{{ entry.content }}</p>
              <p v-if="entry.error" class="mt-4 break-words text-sm text-red-600 dark:text-red-400" role="alert">
                {{ revealed ? entry.error : t('arena.failedHidden') }}
              </p>

              <dl v-if="revealed && entry.status !== 'running'" class="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-gray-100 pt-4 text-sm dark:border-dark-700 sm:grid-cols-4">
                <div v-for="metric in metricsOf(entry, index)" :key="metric.label">
                  <dt class="text-gray-500 dark:text-dark-300">{{ metric.label }}</dt>
                  <dd class="mt-0.5 font-medium tabular-nums text-gray-900 dark:text-white">
                    {{ metric.value }}
                    <span v-if="metric.best" class="block text-xs text-primary-700 dark:text-primary-300">{{ metric.best }}</span>
                  </dd>
                </div>
              </dl>

              <button v-if="canVote && entry.status === 'done'" type="button" class="btn btn-secondary mt-5" @click="vote(entry.id)">
                {{ t('arena.voteFor', { letter: LETTERS[index] }) }}
              </button>
            </article>
          </div>
          <div v-if="canVote" class="mt-4 text-center">
            <button type="button" class="btn btn-ghost" @click="vote(null)">{{ t('arena.tie') }}</button>
          </div>
          <p v-else-if="blindVoid" class="mt-4 text-center text-sm text-gray-600 dark:text-dark-200">{{ t('arena.voteUnavailable') }}</p>
        </section>

        <section v-if="ranking.length" class="card p-5 sm:p-6">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 class="font-semibold text-gray-900 dark:text-white">{{ t('arena.standings') }}</h2>
              <p class="mt-1 text-sm text-gray-500 dark:text-dark-300">{{ t('arena.standingsHint') }}</p>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" @click="confirmClear = true">{{ t('arena.clear') }}</button>
          </div>
          <div class="mt-4 overflow-x-auto">
            <table class="w-full text-left text-sm">
              <thead class="text-gray-500 dark:text-dark-300">
                <tr>
                  <th class="py-2 pr-4 font-medium">{{ t('arena.model') }}</th>
                  <th class="py-2 pr-4 text-right font-medium">{{ t('arena.winRate') }}</th>
                  <th class="py-2 text-right font-medium">{{ t('arena.record') }}</th>
                </tr>
              </thead>
              <tbody class="tabular-nums text-gray-900 dark:text-white">
                <tr v-for="row in ranking" :key="row.model" class="border-t border-gray-100 dark:border-dark-700">
                  <td class="break-all py-2.5 pr-4 font-medium">{{ row.model }}</td>
                  <td class="py-2.5 pr-4 text-right">{{ Math.round(row.rate * 100) }}%</td>
                  <td class="py-2.5 text-right">{{ t('arena.recordValue', { wins: row.wins, rounds: row.rounds }) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </template>
    </div>
    <ConfirmDialog
      :show="confirmClear"
      :title="t('arena.clear')"
      :message="t('arena.clearConfirm')"
      danger
      @confirm="clearStandings"
      @cancel="confirmClear = false"
    />
  </AppLayout>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import AppLayout from '@/components/layout/AppLayout.vue'
import ConfirmDialog from '@/components/common/ConfirmDialog.vue'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'
import Select from '@/components/common/Select.vue'
import Icon from '@/components/icons/Icon.vue'
import { keysAPI } from '@/api/keys'
import { usageAPI } from '@/api/usage'
import { buildGatewayUrl } from '@/api/url'
import { useAuthStore } from '@/stores/auth'
import type { ApiKey } from '@/types'
import {
  ArenaStreamInterruptedError,
  MAX_LANES,
  MIN_LANES,
  filterChatModels,
  recordVote,
  shuffle,
  sortStandings,
  streamArenaChat,
  tokensPerSecond,
  uniqueLowestIndex,
  type ArenaMetrics,
  type Standings
} from './arena'

interface Lane { id: number; keyId: number | null; model: string | null }
interface Entry extends ArenaMetrics {
  id: number
  keyId: number
  model: string
  status: 'running' | 'done' | 'failed' | 'stopped'
  content: string
  reasoning: string
  error: string
  requestId: string | null
}
interface Round { blind: boolean; entries: Entry[]; vote: number | null | undefined }
interface Catalog { models: string[]; loading: boolean; error: string }

const LETTERS = ['A', 'B', 'C', 'D']
/** 用量记录是异步落库的，扣费需要稍后再取。 */
const COST_LOOKUP_DELAYS_MS = [800, 2000, 4000]

const { t } = useI18n()
const authStore = useAuthStore()

const keys = ref<ApiKey[]>([])
const loadingKeys = ref(true)
const keysError = ref(false)
const catalogs = reactive<Record<number, Catalog>>({})
const lanes = ref<Lane[]>([])
const prompt = ref('')
const system = ref('')
const blind = ref(true)
const running = ref(false)
const round = ref<Round | null>(null)
const standings = ref<Standings>({})
const confirmClear = ref(false)
let nextLaneId = 1
let controller: AbortController | null = null
let unmounted = false

const keyOptions = computed(() =>
  keys.value.map((key) => ({ value: key.id, label: key.group ? `${key.name} · ${key.group.name}` : key.name }))
)
const EMPTY_CATALOG: Catalog = { models: [], loading: false, error: '' }
const catalog = (lane: Lane) => (lane.keyId === null ? EMPTY_CATALOG : catalogs[lane.keyId] ?? EMPTY_CATALOG)
const modelOptions = (lane: Lane) => catalog(lane).models.map((model) => ({ value: model, label: model }))

const hasDuplicateModels = computed(() => {
  const chosen = lanes.value.map((lane) => lane.model).filter(Boolean)
  return new Set(chosen).size !== chosen.length
})
const canStart = computed(
  () => !running.value && !!prompt.value.trim() && !hasDuplicateModels.value && lanes.value.every((lane) => lane.keyId !== null && lane.model)
)
const finished = computed(() => round.value?.entries.filter((entry) => entry.status === 'done') ?? [])
const canVote = computed(
  () => !!round.value?.blind && round.value.vote === undefined && !running.value && finished.value.length === round.value.entries.length
)
/** 有模型失败或被停止时无法公平投票，直接揭晓。 */
const blindVoid = computed(
  () => !!round.value?.blind && round.value.vote === undefined && !running.value && finished.value.length < round.value.entries.length
)
const revealed = computed(() => !!round.value && (!round.value.blind || round.value.vote !== undefined || blindVoid.value))
const ranking = computed(() => sortStandings(standings.value))

async function loadKeys() {
  loadingKeys.value = true
  keysError.value = false
  try {
    const response = await keysAPI.list(1, 100, { status: 'active' })
    keys.value = response.items ?? []
    if (keys.value.length && lanes.value.length === 0) {
      const keyId = keys.value[0].id
      lanes.value = Array.from({ length: MIN_LANES }, () => ({ id: nextLaneId++, keyId, model: null }))
      await loadModels(keyId)
    }
  } catch (error) {
    console.error('Failed to load API keys for arena:', error)
    keysError.value = true
  } finally {
    loadingKeys.value = false
  }
}

async function loadModels(keyId: number | null, force = false) {
  const key = keys.value.find((item) => item.id === keyId)
  if (!key) return
  if (!catalogs[key.id] || force) {
    catalogs[key.id] = { models: [], loading: true, error: '' }
    const target = catalogs[key.id]
    try {
      const response = await fetch(buildGatewayUrl('/v1/models'), { headers: { Authorization: `Bearer ${key.key}` } })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error?.message ?? body?.message ?? `HTTP ${response.status}`)
      target.models = filterChatModels((body?.data ?? []).map((model: { id?: string }) => model.id ?? ''))
      if (!target.models.length) target.error = t('arena.noModels')
    } catch (error) {
      target.error = error instanceof Error ? error.message : String(error)
    } finally {
      target.loading = false
    }
  }
  fillModels()
}

/** 给还没选模型的选手填上不重复的默认模型。 */
function fillModels() {
  for (const lane of lanes.value) {
    if (lane.model) continue
    const taken = new Set(lanes.value.map((item) => item.model))
    lane.model = catalog(lane).models.find((model) => !taken.has(model)) ?? null
  }
}

function onKeyChange(lane: Lane) {
  lane.model = null
  void loadModels(lane.keyId)
}

function addLane() {
  lanes.value.push({ id: nextLaneId++, keyId: lanes.value[lanes.value.length - 1].keyId, model: null })
  fillModels()
}

async function start() {
  if (!canStart.value) return
  const contestants = blind.value ? shuffle(lanes.value) : lanes.value
  round.value = {
    blind: blind.value,
    vote: undefined,
    entries: contestants.map((lane) => ({
      id: lane.id,
      keyId: lane.keyId as number,
      model: lane.model as string,
      status: 'running',
      content: '',
      reasoning: '',
      error: '',
      requestId: null,
      firstTokenMs: null,
      durationMs: null,
      outputTokens: null,
      cost: null
    }))
  }
  // 取响应式代理，流式更新才能触发渲染
  const entries = round.value.entries
  const text = prompt.value.trim()
  controller = new AbortController()
  running.value = true
  await Promise.all(entries.map((entry) => runEntry(entry, text, controller!.signal)))
  running.value = false
  if (unmounted) return
  await loadCosts(entries)
  // 刷新页头余额；失败不影响本轮结果
  if (!unmounted) await authStore.refreshUser().catch((error) => console.warn('Failed to refresh balance:', error))
}

async function runEntry(entry: Entry, text: string, signal: AbortSignal) {
  try {
    const result = await streamArenaChat({
      url: buildGatewayUrl('/v1/chat/completions'),
      apiKey: keys.value.find((key) => key.id === entry.keyId)!.key,
      model: entry.model,
      system: system.value,
      prompt: text,
      signal,
      onDelta: ({ content, reasoning }) => {
        entry.content += content ?? ''
        entry.reasoning += reasoning ?? ''
      },
      onRequestId: (requestId) => { entry.requestId = requestId }
    })
    Object.assign(entry, result)
    if (entry.content) {
      entry.status = 'done'
    } else {
      entry.status = 'failed'
      entry.error = t('arena.emptyAnswer')
    }
  } catch (error) {
    if (signal.aborted) {
      entry.status = 'stopped'
      return
    }
    entry.status = 'failed'
    entry.error =
      error instanceof ArenaStreamInterruptedError
        ? t('arena.interrupted')
        : error instanceof Error ? error.message : String(error)
  }
}

function stop() {
  controller?.abort()
}

async function loadCosts(entries: Entry[]) {
  for (const delay of COST_LOOKUP_DELAYS_MS) {
    const missing = entries.filter((entry) => entry.cost === null && entry.requestId)
    if (!missing.length) return
    await new Promise((resolve) => setTimeout(resolve, delay))
    if (unmounted) return
    await Promise.all(
      [...new Set(missing.map((entry) => entry.keyId))].map(async (keyId) => {
        try {
          const { items } = await usageAPI.list(1, 50, keyId)
          for (const entry of missing) {
            const log = items.find((item) => item.request_id === `client:${entry.requestId}`)
            if (log) entry.cost = log.actual_cost
          }
        } catch (error) {
          console.warn('Failed to load arena cost:', error)
        }
      })
    )
  }
}

function metricsOf(entry: Entry, index: number) {
  const entries = round.value?.entries ?? []
  const comparable = (pick: (item: Entry) => number | null) => entries.map((item) => (item.status === 'done' ? pick(item) : null))
  const seconds = (ms: number | null) => (ms === null ? '—' : `${(ms / 1000).toFixed(2)}s`)
  const speed = tokensPerSecond(entry)
  return [
    {
      label: t('arena.metrics.firstToken'),
      value: seconds(entry.firstTokenMs),
      best: uniqueLowestIndex(comparable((item) => item.firstTokenMs)) === index ? t('arena.metrics.fastest') : ''
    },
    {
      label: t('arena.metrics.total'),
      value: seconds(entry.durationMs),
      best: uniqueLowestIndex(comparable((item) => item.durationMs)) === index ? t('arena.metrics.fastest') : ''
    },
    { label: t('arena.metrics.speed'), value: speed === null ? '—' : `${speed.toFixed(0)} tok/s`, best: '' },
    {
      label: t('arena.metrics.cost'),
      value: entry.cost === null ? '—' : `$${entry.cost.toFixed(6)}`,
      best: uniqueLowestIndex(comparable((item) => item.cost)) === index ? t('arena.metrics.cheapest') : ''
    }
  ]
}

function renderMarkdown(source: string): string {
  // 模型输出不可信：清洗 HTML，并禁止图片等会自动向外部发请求的标签
  return DOMPurify.sanitize(marked.parse(source, { async: false }), {
    FORBID_TAGS: ['img', 'picture', 'video', 'audio', 'source', 'svg', 'style', 'form', 'input', 'button'],
    FORBID_ATTR: ['style', 'class', 'id']
  })
}

const standingsKey = () => `xiaoxiao:arena:standings:${authStore.user?.id ?? 'guest'}`

function saveStandings() {
  try {
    localStorage.setItem(standingsKey(), JSON.stringify(standings.value))
  } catch {
    // 存储不可用时战绩只保留到离开页面
  }
}

function vote(entryId: number | null) {
  if (!round.value || !canVote.value) return
  round.value.vote = entryId
  const winner = round.value.entries.find((entry) => entry.id === entryId)?.model ?? null
  standings.value = recordVote(standings.value, round.value.entries.map((entry) => entry.model), winner)
  saveStandings()
}

function clearStandings() {
  standings.value = {}
  confirmClear.value = false
  saveStandings()
}

onMounted(() => {
  try {
    standings.value = JSON.parse(localStorage.getItem(standingsKey()) ?? '{}') ?? {}
  } catch {
    standings.value = {}
  }
  void loadKeys()
})

onBeforeUnmount(() => {
  unmounted = true
  controller?.abort()
})
</script>

<style scoped>
.arena-answer {
  overflow-wrap: anywhere;
  line-height: 1.7;
}
.arena-answer :deep(> * + *) { margin-top: 0.75rem; }
.arena-answer :deep(ul) { list-style: disc; padding-left: 1.25rem; }
.arena-answer :deep(ol) { list-style: decimal; padding-left: 1.25rem; }
.arena-answer :deep(:is(h1, h2, h3, h4)) { font-weight: 600; }
.arena-answer :deep(a) { text-decoration: underline; }
.arena-answer :deep(code) { @apply rounded bg-gray-100 px-1 py-0.5 font-mono text-sm dark:bg-dark-900; }
.arena-answer :deep(pre) { @apply overflow-x-auto rounded-xl bg-gray-100 p-3 dark:bg-dark-900; }
.arena-answer :deep(pre code) { padding: 0; background: none; }
.arena-answer :deep(table) { display: block; overflow-x: auto; }
.arena-answer :deep(:is(th, td)) { @apply border border-gray-200 px-2 py-1 dark:border-dark-600; }
</style>
