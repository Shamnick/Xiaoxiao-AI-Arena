<template>
  <section class="card flex min-h-[34rem] flex-col lg:h-[calc(100vh-13rem)]" :aria-label="t('studio.modes.text')">
    <div ref="scroller" class="min-h-0 flex-1 space-y-6 overflow-y-auto p-5 sm:p-7" @scroll="onScroll">
      <StudioWelcome v-if="!turns.length" :title="t('studio.text.empty')" :desc="t('studio.text.emptyDesc')" :examples="examples" @pick="prompt = $event" />
      <article v-for="(turn, index) in turns" :key="index" class="mx-auto flex w-full max-w-4xl" :class="turn.role === 'user' ? 'justify-end' : 'justify-start'">
        <div class="min-w-0" :class="turn.role === 'user' ? 'max-w-[85%] rounded-2xl rounded-br-md border border-primary-400/30 bg-primary-400/10 px-4 py-3' : 'w-full'">
          <div v-if="turn.images?.length" class="mb-2 flex flex-wrap gap-2"><img v-for="(image, i) in turn.images" :key="i" :src="image" alt="" class="h-24 rounded-lg object-cover" /></div>
          <p v-if="turn.role === 'user'" class="whitespace-pre-wrap break-words leading-relaxed text-gray-900 dark:text-white">{{ turn.text }}</p>
          <template v-else>
            <details v-if="turn.thinking" class="mb-3 rounded-xl border border-gray-200/80 bg-gray-50/60 px-4 py-2.5 text-sm text-gray-600 dark:border-primary-400/15 dark:bg-dark-950/30 dark:text-dark-200">
              <summary class="cursor-pointer select-none font-medium">{{ t('studio.text.thinking') }}</summary>
              <p class="mt-2 whitespace-pre-wrap break-words border-l-2 border-primary-400/30 pl-3 leading-relaxed opacity-90">{{ turn.thinking }}</p>
            </details>
            <div v-if="turn.text" class="answer" v-html="render(turn.text)" @click="onAnswerClick"></div>
            <span v-if="sending && index === turns.length - 1" class="mt-1 inline-block h-4 w-2 animate-pulse rounded-sm bg-primary-500" :aria-label="t('studio.text.replying')"></span>
            <StudioError v-if="turn.error" :message="turn.error" :status="turn.errorStatus" class="mt-3" />
            <div v-if="!(sending && index === turns.length - 1)" class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-gray-200/60 pt-2 text-xs text-gray-500 dark:border-primary-400/10 dark:text-dark-300">
              <span>{{ turn.model }}</span>
              <span v-if="turn.usage">{{ t('studio.text.usage', turn.usage) }}</span>
              <button v-if="turn.text" type="button" class="ml-auto hover:text-primary-700 dark:hover:text-primary-300" @click="copyToClipboard(turn.text)">{{ t('common.copy') }}</button>
              <button v-if="index === turns.length - 1" type="button" class="hover:text-primary-700 dark:hover:text-primary-300" @click="retry">{{ t('studio.text.retry') }}</button>
            </div>
          </template>
        </div>
      </article>
    </div>

    <form class="border-t border-gray-200 p-4 dark:border-primary-400/20 sm:p-5" @submit.prevent="submit" @paste="onPaste">
      <AssetPicker v-if="picking || images.length" ref="picker" v-model="images" :label="t('studio.text.images')" :max="8" class="mb-3" />
      <textarea v-model="prompt" rows="3" class="input resize-none text-base" :placeholder="t('studio.text.placeholder')" :aria-label="t('studio.text.placeholder')" @keydown.enter="onEnter"></textarea>
      <div class="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div class="flex gap-2">
          <button type="button" class="btn btn-secondary btn-sm" :aria-pressed="picking" @click="picking = !picking"><Icon name="plus" size="sm" />{{ t('studio.text.addImage') }}</button>
          <button type="button" class="btn btn-secondary btn-sm" :disabled="!ready" @click="showCode"><Icon name="terminal" size="sm" />{{ t('studio.code.open') }}</button>
          <button v-if="turns.length" type="button" class="btn btn-secondary btn-sm" :disabled="sending" @click="clear">{{ t('studio.text.clear') }}</button>
        </div>
        <button v-if="sending" type="button" class="btn btn-neon-hot" @click="controller?.abort()">{{ t('studio.text.stop') }}</button>
        <button v-else type="submit" class="btn btn-primary !px-7" :disabled="!ready || (!prompt.trim() && !images.length)">{{ t('studio.text.send') }}</button>
      </div>
      <p v-if="blocker" class="mt-2 text-sm text-amber-700 dark:text-amber-300">{{ blocker }}</p>
    </form>
    <CodeDialog :spec="codeSpec" @close="codeSpec = null" />
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Marked } from 'marked'
import DOMPurify from 'dompurify'
import Icon from '@/components/icons/Icon.vue'
import { useClipboard } from '@/composables/useClipboard'
import { GatewayError, streamText } from '@/studio/client'
import { buildTextRequest } from '@/studio/requests'
import { loadChat, saveChat } from '@/studio/store'
import type { ChatTurn, RequestSpec, StudioAsset, TextOptions, TextProtocol } from '@/studio/types'
import AssetPicker from './AssetPicker.vue'
import CodeDialog from './CodeDialog.vue'
import StudioError from './StudioError.vue'
import StudioWelcome from './StudioWelcome.vue'

const props = defineProps<{
  userId: number | null
  apiKey: string | null
  model: string
  protocol: TextProtocol | null
  options: TextOptions
  /** 不能发送时的原因，为空表示可以发送 */
  blocker: string
}>()
const { t } = useI18n()
const { copyToClipboard } = useClipboard()

const turns = ref<ChatTurn[]>([])
const prompt = ref('')
const images = ref<StudioAsset[]>([])
const picking = ref(false)
const picker = ref<InstanceType<typeof AssetPicker> | null>(null)
const controller = shallowRef<AbortController | null>(null)
const sending = computed(() => controller.value !== null)
const ready = computed(() => !props.blocker)
const examples = computed(() => [1, 2, 3].map((n) => t(`studio.text.examples.${n}`)))

const scroller = ref<HTMLElement | null>(null)
/** 用户往上翻看时不强行拉回底部 */
let pinned = true
function onScroll() {
  const element = scroller.value!
  pinned = element.scrollHeight - element.scrollTop - element.clientHeight < 60
}
async function follow() {
  await nextTick()
  if (pinned && scroller.value) scroller.value.scrollTop = scroller.value.scrollHeight
}

const markdown = new Marked({ gfm: true, breaks: true })
/** 给代码块标上语言和“点击复制”提示，样式靠这些属性区分 */
function render(text: string) {
  const html = markdown.parse(text) as string
  const decorated = html.replace(
    /<pre><code(?: class="language-([^"]+)")?>/g,
    (_, lang?: string) => `<pre data-lang="${lang ?? ''}" title="${t('studio.text.copyCode')}"><code>`
  )
  return DOMPurify.sanitize(decorated)
}
/** 点代码块直接复制里面的代码 */
function onAnswerClick(event: MouseEvent) {
  const pre = (event.target as HTMLElement | null)?.closest('pre')
  if (pre) void copyToClipboard(pre.textContent ?? '')
}

watch(() => props.userId, async (userId) => {
  controller.value?.abort()
  turns.value = []
  if (userId === null) return
  const saved = await loadChat(userId)
  if (saved && props.userId === userId && !turns.value.length) {
    turns.value = saved
    void follow()
  }
}, { immediate: true })

async function run() {
  const { protocol, apiKey, model, userId } = props
  if (!protocol || !apiKey || userId === null) return
  const spec = buildTextRequest(protocol, model, turns.value, props.options)
  const abort = (controller.value = new AbortController())
  turns.value.push({ role: 'assistant', text: '', model })
  const turn = turns.value[turns.value.length - 1]
  pinned = true
  void follow()
  try {
    await streamText(protocol, spec, apiKey, (delta) => {
      if (delta.text) turn.text += delta.text
      if (delta.thinking) turn.thinking = (turn.thinking ?? '') + delta.thinking
      if (delta.usage) turn.usage = { input: delta.usage.input ?? turn.usage?.input ?? 0, output: delta.usage.output ?? turn.usage?.output ?? 0 }
      void follow()
    }, abort.signal)
    if (!turn.text) turn.error = t('studio.errors.empty')
  } catch (error) {
    if (!abort.signal.aborted) {
      turn.error = (error as Error).message || t('studio.errors.unknown')
      turn.errorStatus = error instanceof GatewayError ? error.status : 0
    }
  }
  // 停止时还没有内容，就不留一条空回复
  if (abort.signal.aborted && !turn.text && !turn.thinking) turns.value = turns.value.filter((item) => item !== turn)
  if (controller.value === abort) controller.value = null
  if (props.userId === userId) void saveChat(userId, JSON.parse(JSON.stringify(turns.value)))
  void follow()
}

function draft(): ChatTurn {
  return { role: 'user', text: prompt.value.trim(), images: images.value.length ? images.value.map((image) => image.url) : undefined }
}
function submit() {
  const turn = draft()
  if (sending.value || !ready.value || (!turn.text && !turn.images)) return
  turns.value.push(turn)
  prompt.value = ''
  images.value = []
  picking.value = false
  void run()
}
function retry() {
  if (sending.value || !ready.value) return
  if (turns.value[turns.value.length - 1]?.role === 'assistant') turns.value.pop()
  void run()
}
function clear() {
  turns.value = []
  if (props.userId !== null) void saveChat(props.userId, [])
}
function onEnter(event: KeyboardEvent) {
  // 输入法选词时的回车不发送
  if (event.shiftKey || event.isComposing) return
  event.preventDefault()
  submit()
}
async function onPaste(event: ClipboardEvent) {
  const files = [...(event.clipboardData?.files ?? [])]
  if (!files.length) return
  event.preventDefault()
  picking.value = true
  await nextTick()
  void picker.value?.addFiles(files)
}

const codeSpec = shallowRef<RequestSpec | null>(null)
function showCode() {
  if (!props.protocol) return
  const turn = draft()
  if (!turn.text && !turn.images) turn.text = t('studio.text.examples.1')
  codeSpec.value = buildTextRequest(props.protocol, props.model, [...turns.value, turn], props.options)
}

onBeforeUnmount(() => controller.value?.abort())
</script>

<style scoped>
.answer { @apply break-words text-[0.95rem] leading-7 text-gray-800 dark:text-dark-50; }
.answer :deep(> :first-child) { @apply mt-0; }
.answer :deep(> :last-child) { @apply mb-0; }
.answer :deep(p) { @apply my-3; }
.answer :deep(ul), .answer :deep(ol) { @apply my-3 space-y-1.5 pl-6; }
.answer :deep(ul) { @apply list-disc; }
.answer :deep(ol) { @apply list-decimal; }
.answer :deep(li) { @apply pl-1 marker:text-primary-500 dark:marker:text-primary-300; }
.answer :deep(li > ul), .answer :deep(li > ol) { @apply my-1.5; }
.answer :deep(li > p) { @apply my-1.5; }
.answer :deep(strong) { @apply font-semibold text-gray-950 dark:text-white; }
.answer :deep(h1) { @apply mb-3 mt-7 border-b border-gray-200 pb-2 text-2xl font-bold text-gray-950 dark:border-primary-400/20 dark:text-white; }
.answer :deep(h2) { @apply mb-2.5 mt-6 text-xl font-bold text-gray-950 dark:text-white; }
.answer :deep(h3) { @apply mb-2 mt-5 text-lg font-semibold text-gray-950 dark:text-white; }
.answer :deep(h4) { @apply mb-1.5 mt-4 font-semibold text-gray-950 dark:text-white; }
.answer :deep(a) { @apply font-medium text-primary-700 underline decoration-primary-400/50 underline-offset-2 hover:decoration-primary-500 dark:text-primary-300; }
.answer :deep(code) { @apply rounded-md bg-gray-100 px-1.5 py-0.5 font-mono text-[0.86em] text-primary-800 dark:bg-primary-400/10 dark:text-primary-200; }
.answer :deep(pre) { @apply relative my-4 cursor-copy overflow-x-auto rounded-2xl border border-gray-200 bg-[#0b1020] p-4 pt-9 text-[0.85rem] leading-6 text-dark-50 shadow-inner dark:border-primary-400/20; }
.answer :deep(pre)::before { @apply absolute left-4 top-2.5 font-mono text-[10px] uppercase tracking-widest text-primary-300/80; content: attr(data-lang); }
.answer :deep(pre[data-lang=''])::before { content: 'code'; }
.answer :deep(pre code) { @apply bg-transparent p-0 font-mono text-inherit; }
.answer :deep(table) { @apply my-4 block w-full overflow-x-auto border-collapse text-sm; }
.answer :deep(th), .answer :deep(td) { @apply border border-gray-200 px-3 py-2 text-left align-top dark:border-primary-400/20; }
.answer :deep(th) { @apply bg-gray-50 font-semibold dark:bg-primary-400/10; }
.answer :deep(tbody tr:nth-child(even) td) { @apply bg-gray-50/60 dark:bg-primary-400/5; }
.answer :deep(blockquote) { @apply my-4 border-l-2 border-primary-400/70 bg-primary-400/5 py-1 pl-4 pr-2 text-gray-700 dark:text-dark-100; }
.answer :deep(blockquote > :first-child) { @apply mt-1; }
.answer :deep(blockquote > :last-child) { @apply mb-1; }
.answer :deep(hr) { @apply my-6 border-gray-200 dark:border-primary-400/20; }
.answer :deep(img) { @apply my-3 max-h-[28rem] rounded-xl border border-gray-200 dark:border-primary-400/20; }
.answer :deep(input[type='checkbox']) { @apply mr-2 align-middle accent-primary-500; }
.answer :deep(li:has(> input[type='checkbox'])) { @apply -ml-5 list-none; }
</style>
