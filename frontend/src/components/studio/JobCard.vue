<template>
  <article class="card flex flex-col overflow-hidden">
    <template v-if="job.status === 'done'">
      <div v-if="mediaViews.length" :class="mediaViews.length === 1 ? '' : 'grid grid-cols-2 gap-0.5'">
        <div v-for="view in mediaViews" :key="view.index" class="group relative bg-gray-100 dark:bg-dark-950/60">
          <template v-if="view.kind === 'image'">
            <button type="button" class="block w-full" :aria-label="t('studio.media.zoom')" @click="openZoom(view.index)">
              <img
                :src="view.src" :alt="job.prompt"
                class="w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                :class="mediaViews.length > 1 ? 'aspect-square' : 'max-h-[32rem] !object-contain'"
                loading="lazy"
              />
            </button>
            <div class="action-bar absolute inset-x-0 bottom-0 flex flex-wrap gap-1.5 bg-gradient-to-t from-dark-950/90 to-transparent p-2 pt-8 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
              <a :href="view.src" :download="fileName(view)" target="_blank" rel="noopener noreferrer" class="action">{{ t('studio.media.download') }}</a>
              <button type="button" class="action" data-test="share-card" @click="emit('share', view.src)">{{ t('workPoster.open') }}</button>
              <button v-for="target in targets(view)" :key="target" type="button" class="action" @click="emit('reuse', job.outputs[view.index], target)">{{ t(`studio.media.reuse.${target}`) }}</button>
            </div>
          </template>
          <template v-else>
            <video :src="view.src" controls playsinline preload="metadata" class="max-h-[32rem] w-full"></video>
            <div class="flex flex-wrap gap-1.5 p-2">
              <a :href="view.src" :download="fileName(view)" target="_blank" rel="noopener noreferrer" class="action !border-gray-300 !bg-transparent !text-gray-700 dark:!border-primary-400/25 dark:!text-dark-100">{{ t('studio.media.download') }}</a>
              <button v-for="target in targets(view)" :key="target" type="button" class="action !border-gray-300 !bg-transparent !text-gray-700 dark:!border-primary-400/25 dark:!text-dark-100" @click="emit('reuse', job.outputs[view.index], target)">{{ t(`studio.media.reuse.${target}`) }}</button>
            </div>
          </template>
        </div>
      </div>

      <div v-for="view in audioViews" :key="view.index" class="group relative bg-gradient-to-br from-primary-400/15 via-transparent to-neon-500/10 p-4">
        <div class="flex items-center gap-3">
          <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary-400/20 text-primary-700 dark:text-primary-200">
            <Icon :name="job.protocol === 'music' ? 'music' : 'mic'" />
          </span>
          <audio :src="view.src" controls preload="metadata" class="min-w-0 flex-1"></audio>
        </div>
        <div class="mt-2 flex flex-wrap gap-1.5">
          <a :href="view.src" :download="fileName(view)" target="_blank" rel="noopener noreferrer" class="chip">{{ t('studio.media.download') }}</a>
        </div>
      </div>

      <div v-for="view in textViews" :key="view.index" class="border-b border-gray-200/70 bg-gray-50/60 p-4 dark:border-primary-400/15 dark:bg-dark-950/40">
        <div class="flex flex-wrap items-baseline justify-between gap-x-2">
          <p class="text-[11px] font-semibold uppercase tracking-wider text-primary-700 dark:text-primary-300">{{ t('studio.audio.transcription.result') }}</p>
          <span v-if="job.note" class="text-[11px] text-gray-500 dark:text-dark-300">{{ job.note }}</span>
        </div>
        <p class="mt-1.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-900 dark:text-dark-50">{{ view.text }}</p>
        <div class="mt-2 flex flex-wrap gap-1.5">
          <button type="button" class="chip" @click="copyText(view)">{{ copied === view.index ? t('common.copied') : t('studio.media.copyText') }}</button>
          <a class="chip" :href="textHref(view.text)" :download="textName(view.index)">{{ t('studio.media.download') }}</a>
        </div>
      </div>
    </template>

    <div v-else-if="job.status === 'running'" class="weaving flex aspect-video flex-col items-center justify-center gap-3 text-center text-sm text-gray-600 dark:text-dark-100">
      <KnotMark class="h-16 w-20 animate-pulse text-primary-500 dark:text-primary-300" />
      <p role="status">{{ runningLabel }}</p>
      <p class="tabular-nums text-xs opacity-80">{{ elapsed }}</p>
    </div>
    <StudioError v-else :message="job.error" :status="job.errorStatus" class="m-4 mb-0" />

    <div class="flex flex-1 flex-col gap-2 p-4">
      <p v-if="job.prompt || job.mode !== 'audio' || job.protocol !== 'transcription'" class="line-clamp-3 whitespace-pre-wrap break-words text-sm text-gray-800 dark:text-dark-50" :title="job.prompt">{{ job.prompt || t('studio.media.noPrompt') }}</p>
      <p v-else class="text-sm text-gray-500 dark:text-dark-300">{{ t('studio.media.noPrompt') }}</p>
      <div v-if="job.params?.length" class="flex flex-wrap gap-1.5">
        <span v-for="item in job.params" :key="item" class="rounded-md border border-gray-200 px-1.5 py-0.5 text-[11px] text-gray-600 dark:border-primary-400/20 dark:text-dark-200">{{ item }}</span>
      </div>
      <p v-if="remoteOnly" class="text-xs text-amber-700 dark:text-amber-300">{{ t('studio.media.remote') }}</p>
      <div class="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-1 text-xs text-gray-500 dark:text-dark-300">
        <span class="min-w-0 truncate" :title="job.model">{{ job.model }}<template v-if="took"> · {{ took }}</template></span>
        <span class="flex items-center gap-3">
          <button v-if="canUsePrompt" type="button" class="hover:text-primary-700 dark:hover:text-primary-300" @click="emit('prompt', job.prompt)">{{ t('studio.media.usePrompt') }}</button>
          <button type="button" class="hover:text-red-600 dark:hover:text-red-300" @click="emit('remove')">{{ t('studio.media.remove') }}</button>
        </span>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '@/components/icons/Icon.vue'
import KnotMark from '@/components/brand/KnotMark.vue'
import { useClipboard } from '@/composables/useClipboard'
import type { StudioJob } from '@/studio/types'
import StudioError from './StudioError.vue'

export type ReuseTarget = 'reference' | 'animate' | 'edit' | 'extend'
interface View { index: number; kind: 'image' | 'video' | 'audio'; src: string; text?: string }

const props = defineProps<{ job: StudioJob; /** 当前密钥能否编辑和延长视频 */ editable: boolean }>()
const emit = defineEmits<{ zoom: [srcs: string[], index: number]; reuse: [output: StudioJob['outputs'][number], target: ReuseTarget]; prompt: [prompt: string]; remove: []; /** 把图片做成分享卡 */ share: [src: string] }>()
const { t } = useI18n()
const { copyToClipboard } = useClipboard()

const views = ref<View[]>([])
const release = () => views.value.forEach(({ src }) => { if (src.startsWith('blob:')) URL.revokeObjectURL(src) })
watch(() => props.job.outputs, (outputs) => {
  release()
  views.value = outputs.map((output, index) => ({
    index,
    kind: output.kind === 'text' ? 'image' : output.kind,
    src: output.kind === 'text' ? '' : output.blob ? URL.createObjectURL(output.blob) : output.url ?? '',
    text: output.text
  })).filter((view) => view.src || view.text)
}, { immediate: true })
onBeforeUnmount(release)

const mediaViews = computed(() => views.value.filter((view) => view.kind !== 'audio' && !view.text))
const audioViews = computed(() => views.value.filter((view) => view.kind === 'audio' && view.src))
const textViews = computed(() => views.value.filter((view): view is View & { text: string } => Boolean(view.text)))
const remoteOnly = computed(() => props.job.status === 'done' && props.job.outputs.some((output) => output.kind !== 'text' && !output.blob))
const canUsePrompt = computed(() => !(props.job.mode === 'audio' && props.job.protocol === 'transcription'))

function openZoom(outputIndex: number) {
  const images = mediaViews.value.filter((view) => view.kind === 'image')
  const position = images.findIndex((view) => view.index === outputIndex)
  if (position >= 0) emit('zoom', images.map((view) => view.src), position)
}
function targets(view: View): ReuseTarget[] {
  if (view.kind === 'image') return ['reference', 'animate']
  return view.kind === 'video' && props.editable ? ['edit', 'extend'] : []
}

const EXTENSIONS: Record<string, string> = { mpeg: 'mp3', 'x-wav': 'wav', ogg: 'opus', 'quicktime': 'mov', jpeg: 'jpg', 'x-m4a': 'm4a', mp4: 'mp4' }
function fileName(view: View) {
  const raw = props.job.outputs[view.index]?.blob?.type.split('/')[1] ?? ''
  const fallback = view.kind === 'image' ? 'png' : view.kind === 'video' ? 'mp4' : 'mp3'
  const type = (EXTENSIONS[raw] ?? raw) || fallback
  return `xiaoxiao-${props.job.createdAt}-${view.index + 1}.${type}`
}
function textName(index: number) {
  return `xiaoxiao-${props.job.createdAt}-${index + 1}.txt`
}
function textHref(text: string) {
  return `data:text/plain;charset=utf-8,${encodeURIComponent(text)}`
}
const copied = ref<number | null>(null)
let copyTimer: ReturnType<typeof setTimeout> | undefined
function copyText(view: View) {
  void copyToClipboard(view.text ?? '')
  copied.value = view.index
  clearTimeout(copyTimer)
  copyTimer = setTimeout(() => { copied.value = null }, 1500)
}
onBeforeUnmount(() => clearTimeout(copyTimer))

const now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => { timer = setInterval(() => { if (props.job.status === 'running') now.value = Date.now() }, 1000) })
onBeforeUnmount(() => clearInterval(timer))
const elapsed = computed(() => {
  const seconds = Math.max(0, Math.floor((now.value - props.job.createdAt) / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
})
const runningLabel = computed(() => {
  if (props.job.mode === 'image') return t('studio.media.drawing')
  if (props.job.mode === 'video') return t('studio.media.filming')
  return t(props.job.protocol === 'transcription' ? 'studio.media.transcribing' : 'studio.media.voicing')
})
/** 完成后的耗时；超过一分钟按分:秒显示 */
const took = computed(() => {
  const { createdAt, finishedAt } = props.job
  if (!finishedAt || finishedAt <= createdAt) return ''
  const seconds = (finishedAt - createdAt) / 1000
  const text = seconds >= 60
    ? `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`
    : `${seconds.toFixed(seconds < 10 ? 1 : 0)}s`
  return t('studio.media.took', { s: text })
})
</script>

<style scoped>
.action { @apply rounded-lg border border-white/25 bg-dark-950/80 px-2.5 py-1 text-xs text-white transition-colors hover:border-primary-300 hover:text-primary-200; }
.chip { @apply rounded-lg border border-gray-200 px-2.5 py-1 text-xs text-gray-700 transition-colors hover:border-primary-400 hover:text-primary-700 dark:border-primary-400/25 dark:text-dark-100 dark:hover:border-primary-300 dark:hover:text-primary-200; }
.weaving {
  background: linear-gradient(110deg, transparent 30%, rgb(var(--c-primary-400) / 0.14) 45%, rgb(var(--c-neon-400) / 0.12) 55%, transparent 70%) 0 0 / 260% 100%;
  animation: weave 3s linear infinite;
}
@keyframes weave { from { background-position: 130% 0; } to { background-position: -130% 0; } }
@media (prefers-reduced-motion: reduce) { .weaving { animation: none; } }
</style>
