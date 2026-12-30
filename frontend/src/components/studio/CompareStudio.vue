<template>
  <div class="space-y-6">
    <form class="card p-5 sm:p-6" @submit.prevent="submit">
      <label class="block">
        <span class="input-label">{{ t('studio.compare.question') }}</span>
        <textarea v-model="prompt" rows="3" class="input resize-y text-base" :placeholder="t('studio.compare.placeholder')" @keydown.enter="onEnter"></textarea>
      </label>
      <div v-if="!results.length && !prompt" class="mt-3 flex flex-wrap gap-2">
        <button v-for="example in examples" :key="example" type="button" class="rounded-full border border-gray-200 px-3 py-1.5 text-left text-xs text-gray-600 transition-colors hover:border-primary-400 hover:text-gray-950 dark:border-primary-400/20 dark:text-dark-200 dark:hover:text-white" @click="prompt = example">{{ example }}</button>
      </div>

      <details class="group mt-4">
        <summary class="flex w-fit cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-gray-700 dark:text-dark-100">
          {{ t('studio.params.title') }}<Icon name="chevronDown" size="sm" class="transition-transform group-open:rotate-180" />
        </summary>
        <StudioParams v-model:text="options" class="mt-4" />
      </details>

      <div class="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-gray-200 pt-4 dark:border-primary-400/20">
        <div class="min-w-0 text-sm" aria-live="polite">
          <p class="font-medium text-gray-900 dark:text-white">{{ estimateLabel }}</p>
          <p class="mt-0.5 text-xs text-gray-500 dark:text-dark-300">{{ t('studio.compare.billed', { n: lanes.length }) }}</p>
        </div>
        <button v-if="running" type="button" class="btn btn-neon-hot" @click="stopAll">{{ t('studio.compare.stopAll') }}</button>
        <button v-else type="submit" class="btn btn-primary !px-7" :disabled="Boolean(blocker) || !prompt.trim()">{{ t('studio.compare.send', { n: lanes.length }) }}</button>
      </div>
      <p v-if="blocker" class="mt-3 text-sm text-amber-700 dark:text-amber-300">
        {{ blocker }}
        <router-link v-if="userId === null" :to="{ path: '/login', query: { redirect: route.fullPath } }" class="ml-1 underline">{{ t('studio.setup.login') }}</router-link>
        <button v-else-if="keysError" type="button" class="ml-1 underline" @click="emit('reload-keys')">{{ t('studio.retry') }}</button>
        <router-link v-else-if="!keys.length && !loadingKeys" to="/keys" class="ml-1 underline">{{ t('studio.setup.createKey') }}</router-link>
      </p>
    </form>

    <p v-if="asked" class="break-words text-lg font-semibold text-gray-900 dark:text-white">{{ asked }}</p>

    <div class="grid items-start gap-5" :class="gridClass">
      <section
        v-for="(lane, index) in lanes"
        :key="lane.id"
        class="card flex min-w-0 flex-col"
        :aria-label="t('studio.compare.lane', { n: index + 1 })"
        data-test="compare-lane"
      >
        <header class="space-y-2.5 border-b border-gray-200 p-4 dark:border-primary-400/20">
          <div class="flex min-h-7 items-center justify-between gap-2">
            <span class="text-xs font-semibold text-gray-500 dark:text-dark-300">{{ t('studio.compare.lane', { n: index + 1 }) }}</span>
            <div class="flex items-center gap-1.5">
              <span v-if="fastest === index" class="badge-win">{{ t('studio.compare.fastest') }}</span>
              <span v-if="cheapest === index" class="badge-win">{{ t('studio.compare.cheapest') }}</span>
              <button v-if="lanes.length > MIN_LANES" type="button" class="rounded-lg p-1 text-gray-400 hover:text-red-600 disabled:opacity-40 dark:hover:text-red-300" :disabled="running" :aria-label="t('studio.compare.removeLane', { n: index + 1 })" @click="removeLane(index)"><Icon name="x" size="sm" /></button>
            </div>
          </div>
          <Select v-model="lane.keyId" :options="keyOptions" :disabled="running || loadingKeys" :aria-label="t('studio.setup.key')" @change="onKeyChange(lane)" />
          <Select v-model="lane.model" :options="modelOptions(lane)" :disabled="running" searchable creatable :creatable-prefix="t('studio.setup.useModel')" :placeholder="t('studio.setup.pickModel')" :aria-label="t('studio.setup.model')" />
          <p v-if="modelLists[lane.keyId ?? 0]?.error" class="input-error-text">{{ t('studio.setup.modelsFailed') }}</p>
          <p class="text-xs tabular-nums text-gray-500 dark:text-dark-300">{{ priceLabel(prices[index]) }}</p>
        </header>

        <div class="min-h-[12rem] flex-1 p-4">
          <template v-if="results[index]">
            <details v-if="results[index].thinking" class="mb-3 rounded-xl border border-gray-200/80 px-3 py-2 text-sm text-gray-600 dark:border-primary-400/15 dark:text-dark-200">
              <summary class="cursor-pointer select-none font-medium">{{ t('studio.text.thinking') }}</summary>
              <p class="mt-2 whitespace-pre-wrap break-words leading-relaxed opacity-90">{{ results[index].thinking }}</p>
            </details>
            <AnswerText v-if="results[index].text" :text="results[index].text" />
            <span v-if="results[index].status === 'running'" class="mt-1 inline-block h-4 w-2 animate-pulse rounded-sm bg-primary-500" role="status" :aria-label="t('studio.text.replying')"></span>
            <StudioError v-if="results[index].status === 'failed'" :message="results[index].error" :status="results[index].errorStatus" class="mt-3" />
            <p v-if="results[index].status === 'stopped'" class="mt-3 text-sm text-gray-500 dark:text-dark-300">{{ t('studio.compare.stopped') }}</p>
          </template>
          <div v-else class="flex h-full min-h-[10rem] flex-col items-center justify-center gap-3 text-center text-sm text-gray-500 dark:text-dark-300">
            <button v-if="asked" type="button" class="btn btn-secondary btn-sm" :disabled="running || Boolean(blocker)" @click="retry(index)">{{ t('studio.compare.askSame') }}</button>
            <p v-else>{{ t('studio.compare.waiting') }}</p>
          </div>
        </div>

        <footer v-if="results[index]" class="border-t border-gray-200 p-4 dark:border-primary-400/20">
          <dl class="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
            <div v-for="metric in metrics(index)" :key="metric.label">
              <dt class="text-gray-500 dark:text-dark-300">{{ metric.label }}</dt>
              <dd class="mt-0.5 font-semibold tabular-nums text-gray-900 dark:text-white">{{ metric.value }}</dd>
            </div>
          </dl>
          <div v-if="results[index].status !== 'running'" class="mt-3 flex flex-wrap gap-3 text-xs">
            <button v-if="results[index].text" type="button" class="lane-action" @click="copyToClipboard(results[index].text)">{{ t('common.copy') }}</button>
            <button type="button" class="lane-action" :disabled="running || Boolean(blocker)" @click="retry(index)">{{ t('studio.text.retry') }}</button>
            <button type="button" class="lane-action" @click="emit('use', lane.keyId, lane.model)">{{ t('studio.compare.use') }}</button>
          </div>
        </footer>
      </section>
    </div>

    <div class="flex flex-wrap items-center justify-between gap-3">
      <button v-if="lanes.length < MAX_LANES" type="button" class="btn btn-secondary btn-sm" :disabled="running || !keys.length" @click="addLane"><Icon name="plus" size="sm" />{{ t('studio.compare.addLane') }}</button>
      <p class="text-xs text-gray-500 dark:text-dark-300">{{ t('studio.compare.costHint') }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
/** 多模型同题对比：每栏独立选密钥和模型，同时发送，并排比较回答、耗时和费用 */
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { getModelPlaza, type ModelPlazaResponse } from '@/api/modelPlaza'
import Select from '@/components/common/Select.vue'
import Icon from '@/components/icons/Icon.vue'
import { useClipboard } from '@/composables/useClipboard'
import { defaultProtocol, modelMode } from '@/studio/capabilities'
import { GatewayError, listModels, streamText } from '@/studio/client'
import {
  bestIndex, costOf, estimateTotal, lanePrice, loadLanes, MAX_LANES, MIN_LANES, saveLanes,
  ASSUMED_OUTPUT_TOKENS, type CompareLane, type LanePrice, type LaneResult
} from '@/studio/compare'
import { buildTextRequest } from '@/studio/requests'
import type { TextOptions, TextProtocol } from '@/studio/types'
import type { ApiKey } from '@/types'
import { formatScaled } from '@/utils/pricing'
import AnswerText from './AnswerText.vue'
import StudioError from './StudioError.vue'
import StudioParams from './StudioParams.vue'

const props = defineProps<{ userId: number | null; keys: ApiKey[]; keyId: number | null; loadingKeys: boolean; keysError: boolean }>()
const emit = defineEmits<{ 'reload-keys': []; use: [keyId: number | null, model: string] }>()
const options = defineModel<TextOptions>('options', { required: true })
const { t } = useI18n()
const route = useRoute()
const { copyToClipboard } = useClipboard()

const prompt = ref('')
const asked = ref('')
const examples = computed(() => [1, 2, 3].map((n) => t(`studio.compare.examples.${n}`)))
const lanes = ref<CompareLane[]>(loadLanes())
const results = ref<LaneResult[]>([])
const running = computed(() => results.value.some((result) => result?.status === 'running'))
const gridClass = computed(() => ['md:grid-cols-2', lanes.value.length === 3 ? 'xl:grid-cols-3' : '', lanes.value.length === 4 ? '2xl:grid-cols-4' : ''])

// ---- 每个密钥能用的对话模型，只读取一次
const modelLists = reactive<Record<number, { models: string[]; error: boolean; loading: boolean }>>({})
const keyOptions = computed(() => props.keys.map((key) => ({ value: key.id, label: `${key.name} · ${key.group?.name}` })))
const keyOf = (lane: CompareLane) => props.keys.find((key) => key.id === lane.keyId) ?? null

async function loadModels(key: ApiKey): Promise<string[]> {
  const known = modelLists[key.id]
  if (known && !known.error) return known.models
  const entry = (modelLists[key.id] = { models: [], error: false, loading: true })
  try {
    const models = [...new Set(await listModels(key.key))].filter((name) => modelMode(name) === 'text')
    Object.assign(modelLists[key.id], { models, loading: false })
    return models
  } catch {
    Object.assign(modelLists[key.id], { error: true, loading: false })
    return entry.models
  }
}
function modelOptions(lane: CompareLane) {
  const models = modelLists[lane.keyId ?? 0]?.models ?? []
  return (lane.model && !models.includes(lane.model) ? [lane.model, ...models] : models).map((value) => ({ value, label: value }))
}
/** 给没选模型的一栏挑一个其他栏没用过的 */
async function fillModel(lane: CompareLane) {
  const key = keyOf(lane)
  if (!key) return
  const models = await loadModels(key)
  if (lane.model || lane.keyId !== key.id) return
  const used = new Set(lanes.value.filter((item) => item !== lane).map((item) => item.model))
  lane.model = models.find((name) => !used.has(name)) ?? models[0] ?? ''
}
function onKeyChange(lane: CompareLane) {
  lane.model = ''
  void fillModel(lane)
}

let nextId = MAX_LANES + 1
/** 新的一栏优先用还没用过的密钥，便于跨厂商对比 */
function newLane(): CompareLane {
  const used = new Set(lanes.value.map((lane) => lane.keyId))
  const key = (lanes.value.length ? props.keys.find((item) => !used.has(item.id)) : null) ?? props.keys.find((item) => item.id === props.keyId) ?? props.keys[0]
  return { id: nextId++, keyId: key?.id ?? null, model: '' }
}
function addLane() {
  if (lanes.value.length >= MAX_LANES) return
  lanes.value.push(newLane())
  void fillModel(lanes.value[lanes.value.length - 1])
}
function removeLane(index: number) {
  if (running.value || lanes.value.length <= MIN_LANES) return
  lanes.value.splice(index, 1)
  results.value.splice(index, 1)
}
watch(() => props.keys, async (keys) => {
  if (!keys.length) return
  // 上次用的密钥可能已经删除或停用
  for (const lane of lanes.value) {
    if (!keys.some((key) => key.id === lane.keyId)) Object.assign(lane, { keyId: keys[0].id, model: '' })
  }
  while (lanes.value.length < MIN_LANES) lanes.value.push(newLane())
  // 依次填，后一栏才能避开前一栏已选的模型
  for (const lane of [...lanes.value]) await fillModel(lane)
}, { immediate: true })
watch(lanes, (value) => { if (props.keys.length) saveLanes(value) }, { deep: true })

// ---- 价格
const plaza = ref<ModelPlazaResponse | null>(null)
onMounted(async () => {
  try {
    plaza.value = await getModelPlaza()
  } catch {
    // 管理员没开放模型广场时不显示价格，不影响对比
  }
})
const prices = computed(() => lanes.value.map((lane) => lanePrice(plaza.value, keyOf(lane)?.group?.id, lane.model)))
const usd = (value: number) => `$${value >= 1 ? value.toFixed(2) : Number(value.toPrecision(2)).toFixed(value === 0 ? 2 : Math.min(8, Math.max(2, 1 - Math.floor(Math.log10(value)))))}`
function priceLabel(price: LanePrice | null) {
  if (!price) return t('studio.compare.noPrice')
  if ('request' in price) return t('studio.compare.pricePerRequest', { price: usd(price.request) })
  return t('studio.compare.price', { input: formatScaled(price.input, 1_000_000, 2), output: formatScaled(price.output, 1_000_000, 2) })
}
const estimate = computed(() => estimateTotal(prices.value, `${options.value.system}${prompt.value}`, options.value.maxTokens))
const estimateLabel = computed(() => {
  const { total, unknown } = estimate.value
  if (unknown === lanes.value.length) return t('studio.compare.estimateNone')
  const label = t('studio.compare.estimate', { cost: usd(total), tokens: Math.min(options.value.maxTokens ?? ASSUMED_OUTPUT_TOKENS, ASSUMED_OUTPUT_TOKENS) })
  return unknown ? `${label}${t('studio.compare.estimatePartial', { n: unknown })}` : label
})

const blocker = computed(() => {
  if (props.userId === null) return t('studio.blockers.login')
  if (props.loadingKeys) return t('common.loading')
  if (props.keysError) return t('studio.setup.keysFailed')
  if (!props.keys.length) return t('studio.blockers.key')
  if (lanes.value.some((lane) => !lane.model)) return t('studio.compare.needModel')
  if (new Set(lanes.value.map((lane) => `${lane.keyId}:${lane.model}`)).size < lanes.value.length) return t('studio.compare.duplicate')
  return lanes.value.some((lane) => !defaultProtocol('text', keyOf(lane)?.group, lane.model)) ? t('studio.blockers.textPlatform') : ''
})

// ---- 发送
let controllers: Array<AbortController | undefined> = []
/** 已经发送的那次系统提示词等参数，单独重试时保持一致 */
let sentOptions: TextOptions = { ...options.value }

async function runLane(index: number) {
  const lane = lanes.value[index]
  const key = keyOf(lane)
  const protocol = defaultProtocol('text', key?.group, lane.model) as TextProtocol | null
  if (!key || !protocol) return
  const controller = (controllers[index] = new AbortController())
  results.value[index] = { status: 'running', model: lane.model, text: '', thinking: '', startedAt: performance.now() }
  const result = results.value[index]
  try {
    const spec = buildTextRequest(protocol, lane.model, [{ role: 'user', text: asked.value }], sentOptions)
    await streamText(protocol, spec, key.key, (delta) => {
      if (delta.text) {
        result.firstMs ??= performance.now() - result.startedAt
        result.text += delta.text
      }
      if (delta.thinking) result.thinking += delta.thinking
      if (delta.usage) result.usage = { input: delta.usage.input ?? result.usage?.input ?? 0, output: delta.usage.output ?? result.usage?.output ?? 0 }
    }, controller.signal)
    result.status = result.text ? 'done' : 'failed'
    if (!result.text) result.error = t('studio.errors.empty')
  } catch (error) {
    if (controller.signal.aborted) result.status = 'stopped'
    else {
      result.status = 'failed'
      result.error = (error as Error).message || t('studio.errors.unknown')
      result.errorStatus = error instanceof GatewayError ? error.status : 0
    }
  }
  result.totalMs = performance.now() - result.startedAt
}
function submit() {
  if (running.value || blocker.value || !prompt.value.trim()) return
  asked.value = prompt.value.trim()
  sentOptions = { ...options.value }
  lanes.value.forEach((_, index) => { void runLane(index) })
}
function retry(index: number) {
  if (!running.value && !blocker.value) void runLane(index)
}
function stopAll() {
  controllers.forEach((controller) => controller?.abort())
}
function clearResults() {
  stopAll()
  controllers = []
  results.value = []
  asked.value = ''
}
function onEnter(event: KeyboardEvent) {
  // 输入法选词时的回车不发送
  if (event.shiftKey || event.isComposing) return
  event.preventDefault()
  submit()
}
// 换了模型后旧回答就对不上了
watch(() => lanes.value.map((lane) => `${lane.id}:${lane.keyId}:${lane.model}`), (now, before) => {
  if (running.value) return
  now.forEach((value, index) => {
    if (results.value[index] && before[index]?.split(':')[0] === value.split(':')[0] && before[index] !== value) delete results.value[index]
  })
})
watch(() => props.userId, clearResults)
onBeforeUnmount(stopAll)

// ---- 结果对比
const seconds = (ms: number | undefined) => (ms === undefined ? '—' : `${(ms / 1000).toFixed(ms < 10_000 ? 2 : 1)}s`)
const costs = computed(() => results.value.map((result, index) => (result?.status === 'done' ? costOf(prices.value[index], result.usage) : null)))
const finished = computed(() => !running.value && results.value.filter((result) => result?.status === 'done').length > 1)
const fastest = computed(() => (finished.value ? bestIndex(lanes.value.map((_, index) => (results.value[index]?.status === 'done' ? results.value[index].totalMs : null))) : null))
const cheapest = computed(() => (finished.value ? bestIndex(lanes.value.map((_, index) => costs.value[index])) : null))
function metrics(index: number) {
  const { usage, firstMs, totalMs } = results.value[index]
  const cost = costs.value[index]
  return [
    { label: t('studio.compare.firstToken'), value: seconds(firstMs) },
    { label: t('studio.compare.total'), value: seconds(totalMs) },
    { label: t('studio.compare.tokens'), value: usage ? `${usage.input} / ${usage.output}` : '—' },
    { label: t('studio.compare.cost'), value: cost == null ? '—' : usd(cost) }
  ]
}
</script>

<style scoped>
.badge-win { @apply rounded-full bg-primary-400/15 px-2 py-0.5 text-[11px] font-semibold text-primary-700 dark:text-primary-200; }
.lane-action { @apply text-gray-500 transition-colors hover:text-primary-700 disabled:opacity-40 dark:text-dark-300 dark:hover:text-primary-300; }
</style>
