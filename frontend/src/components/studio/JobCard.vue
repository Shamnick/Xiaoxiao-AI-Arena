<template>
  <article class="card flex flex-col overflow-hidden">
    <div v-if="job.status === 'done'" class="grid gap-0.5" :class="views.length > 1 && 'grid-cols-2'">
      <div v-for="(view, index) in views" :key="index" class="group relative bg-gray-100 dark:bg-dark-950/60">
        <button v-if="view.kind === 'image'" type="button" class="block w-full" :aria-label="t('studio.media.zoom')" @click="emit('zoom', view.src)">
          <img :src="view.src" :alt="job.prompt" class="w-full object-contain" :class="views.length > 1 ? 'aspect-square !object-cover' : 'max-h-[30rem]'" loading="lazy" />
        </button>
        <video v-else :src="view.src" controls playsinline preload="metadata" class="max-h-[30rem] w-full"></video>
        <div class="flex flex-wrap gap-1.5 p-2" :class="view.kind === 'image' && 'absolute inset-x-0 bottom-0 bg-gradient-to-t from-dark-950/90 to-transparent pt-8 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100'">
          <a :href="view.src" :download="fileName(index, view)" target="_blank" rel="noopener noreferrer" class="action">{{ t('studio.media.download') }}</a>
          <button v-for="target in targets(view)" :key="target" type="button" class="action" @click="emit('reuse', job.outputs[index], target)">{{ t(`studio.media.reuse.${target}`) }}</button>
        </div>
      </div>
    </div>
    <div v-else-if="job.status === 'running'" class="weaving flex aspect-video flex-col items-center justify-center gap-3 text-center text-sm text-gray-600 dark:text-dark-100">
      <KnotMark class="h-16 w-20 animate-pulse text-primary-500 dark:text-primary-300" />
      <p role="status">{{ t(job.mode === 'image' ? 'studio.media.drawing' : 'studio.media.filming') }}</p>
      <p class="tabular-nums text-xs opacity-80">{{ elapsed }}</p>
    </div>
    <StudioError v-else :message="job.error" :status="job.errorStatus" class="m-4 mb-0" />

    <div class="flex flex-1 flex-col gap-2 p-4">
      <p class="line-clamp-3 whitespace-pre-wrap break-words text-sm text-gray-800 dark:text-dark-50" :title="job.prompt">{{ job.prompt || t('studio.media.noPrompt') }}</p>
      <p v-if="remoteOnly" class="text-xs text-amber-700 dark:text-amber-300">{{ t('studio.media.remote') }}</p>
      <div class="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-1 text-xs text-gray-500 dark:text-dark-300">
        <span class="min-w-0 truncate">{{ job.model }}</span>
        <span class="flex items-center gap-3">
          <button type="button" class="hover:text-primary-700 dark:hover:text-primary-300" @click="emit('prompt', job.prompt)">{{ t('studio.media.usePrompt') }}</button>
          <button type="button" class="hover:text-red-600 dark:hover:text-red-300" @click="emit('remove')">{{ t('studio.media.remove') }}</button>
        </span>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import KnotMark from '@/components/brand/KnotMark.vue'
import type { StudioJob, StudioOutput } from '@/studio/types'
import StudioError from './StudioError.vue'

export type ReuseTarget = 'reference' | 'animate' | 'edit' | 'extend'
interface View { kind: 'image' | 'video'; src: string }

const props = defineProps<{ job: StudioJob; outputs: StudioOutput[]; status: string; /** 当前密钥能否编辑和延长视频 */ editable: boolean }>()
const emit = defineEmits<{ zoom: [src: string]; reuse: [output: StudioOutput, target: ReuseTarget]; prompt: [prompt: string]; remove: [] }>()
const { t } = useI18n()

const views = ref<View[]>([])
const release = () => views.value.forEach(({ src }) => { if (src.startsWith('blob:')) URL.revokeObjectURL(src) })
watch(() => props.outputs, (outputs) => {
  release()
  views.value = outputs.map((output) => ({ kind: output.kind, src: output.blob ? URL.createObjectURL(output.blob) : output.url ?? '' }))
}, { immediate: true })
onBeforeUnmount(release)

const remoteOnly = computed(() => props.status === 'done' && props.outputs.some((output) => !output.blob))
function targets(view: View): ReuseTarget[] {
  if (view.kind === 'image') return ['reference', 'animate']
  return props.editable ? ['edit', 'extend'] : []
}
function fileName(index: number, view: View) {
  const type = props.outputs[index]?.blob?.type.split('/')[1]?.replace('jpeg', 'jpg')
  return `xiaoxiao-${props.job.createdAt}-${index + 1}.${type || (view.kind === 'image' ? 'png' : 'mp4')}`
}

const now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => { timer = setInterval(() => { if (props.status === 'running') now.value = Date.now() }, 1000) })
onBeforeUnmount(() => clearInterval(timer))
const elapsed = computed(() => {
  const seconds = Math.max(0, Math.floor((now.value - props.job.createdAt) / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
})
</script>

<style scoped>
.action { @apply rounded-lg border border-white/25 bg-dark-950/80 px-2.5 py-1 text-xs text-white transition-colors hover:border-primary-300 hover:text-primary-200; }
.weaving {
  background: linear-gradient(110deg, transparent 30%, rgba(34, 211, 238, 0.14) 45%, rgba(238, 91, 255, 0.12) 55%, transparent 70%) 0 0 / 260% 100%;
  animation: weave 3s linear infinite;
}
@keyframes weave { from { background-position: 130% 0; } to { background-position: -130% 0; } }
@media (prefers-reduced-motion: reduce) { .weaving { animation: none; } }
</style>
