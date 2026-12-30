<template>
  <div v-if="jobs.length" class="space-y-4">
    <div class="card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div class="flex flex-wrap items-center gap-1.5" role="group" :aria-label="t('studio.media.count', { n: jobs.length })">
        <button
          v-for="item in FILTERS"
          :key="item"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs transition-colors"
          :class="filter === item
            ? 'bg-gradient-to-br from-primary-400 to-primary-300 font-semibold text-dark-950'
            : 'text-gray-600 hover:text-gray-950 dark:text-dark-200 dark:hover:text-white'"
          :aria-pressed="filter === item"
          @click="filter = item"
        >
          {{ t(`studio.media.filters.${item}`) }}
          <span class="tabular-nums rounded-md px-1.5 text-[11px]" :class="filter === item ? 'bg-dark-950/15' : 'bg-gray-100 dark:bg-primary-400/10'">{{ counts[item] }}</span>
        </button>
      </div>
      <div class="flex items-center gap-3">
        <span class="text-xs text-gray-500 dark:text-dark-300">{{ t('studio.media.count', { n: jobs.length }) }}</span>
        <button v-if="counts.done" type="button" class="btn btn-secondary btn-sm" @click="clearing = true"><Icon name="trash" size="sm" />{{ t('studio.media.clearDone', { n: counts.done }) }}</button>
      </div>
    </div>

    <div v-if="!filtered.length" class="card px-4 py-10 text-center text-sm text-gray-500 dark:text-dark-300">{{ t('studio.media.noMatch') }}</div>

    <template v-for="group in groups" :key="group.key">
      <div class="flex items-center gap-3 pt-1">
        <h3 class="text-sm font-semibold text-gray-900 dark:text-white">{{ group.label }}</h3>
        <span class="h-px flex-1 bg-gradient-to-r from-primary-400/40 to-transparent" aria-hidden="true"></span>
        <span class="text-xs text-gray-500 dark:text-dark-300">{{ group.jobs.length }}</span>
      </div>
      <div class="columns-1 gap-5 sm:columns-2 2xl:columns-3">
        <JobCard
          v-for="job in group.jobs"
          :key="job.id"
          :job="job"
          :editable="editable"
          class="mb-5 break-inside-avoid"
          @zoom="openZoom"
          @prompt="(value) => emit('prompt', value)"
          @reuse="(output, target) => emit('reuse', output, target)"
          @remove="removing = job"
          @share="(src) => { sharing = { src, job } }"
        />
      </div>
    </template>

    <div v-if="remaining > 0" class="text-center">
      <button type="button" class="btn btn-secondary btn-sm" @click="limit += PAGE_SIZE">{{ t('studio.media.more', { n: remaining }) }}</button>
    </div>

    <BaseDialog :show="zoomed !== null" :title="t('studio.media.zoom')" width="full" close-on-click-outside @close="zoomed = null">
      <div v-if="zoomed" class="relative flex flex-col items-center gap-3">
        <img :src="zoomed.srcs[zoomed.index]" alt="" class="mx-auto max-h-[78vh] max-w-full rounded-lg object-contain" />
        <div class="flex items-center gap-3 text-sm text-gray-600 dark:text-dark-200">
          <button v-if="zoomed.srcs.length > 1" type="button" class="btn btn-secondary btn-sm" :aria-label="t('studio.media.prev')" @click="step(-1)"><Icon name="chevronLeft" size="sm" /></button>
          <span v-if="zoomed.srcs.length > 1" class="tabular-nums">{{ zoomed.index + 1 }} / {{ zoomed.srcs.length }}</span>
          <button v-if="zoomed.srcs.length > 1" type="button" class="btn btn-secondary btn-sm" :aria-label="t('studio.media.next')" @click="step(1)"><Icon name="chevronRight" size="sm" /></button>
          <a :href="zoomed.srcs[zoomed.index]" download="xiaoxiao-image" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm"><Icon name="download" size="sm" />{{ t('studio.media.download') }}</a>
        </div>
      </div>
    </BaseDialog>

    <PosterDialog v-if="sharing" show :title="t('workPoster.open')" :filename="`xiaoxiao-card-${sharing.job.createdAt}`" :draw="drawCard" :error-text="t('workPoster.failed')" :revision="String(withPrompt)" @close="sharing = null">
      <template v-if="sharing.job.prompt" #options>
        <label class="mb-4 flex w-fit cursor-pointer items-center gap-2 text-sm text-gray-700 dark:text-dark-100"><input v-model="withPrompt" type="checkbox" class="rounded" />{{ t('workPoster.withPrompt') }}</label>
      </template>
    </PosterDialog>
    <ConfirmDialog :show="removing !== null" :title="t('studio.media.remove')" :message="t(removing?.status === 'running' ? 'studio.media.removeRunning' : 'studio.media.removeConfirm')" danger @confirm="confirmRemove" @cancel="removing = null" />
    <ConfirmDialog :show="clearing" :title="t('studio.media.clearDone', { n: counts.done })" :message="t('studio.media.clearConfirm', { n: counts.done })" danger @confirm="confirmClear" @cancel="clearing = false" />
  </div>
  <slot v-else name="empty" />
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BaseDialog from '@/components/common/BaseDialog.vue'
import ConfirmDialog from '@/components/common/ConfirmDialog.vue'
import PosterDialog from '@/components/common/PosterDialog.vue'
import Icon from '@/components/icons/Icon.vue'
import { usePosterBrand } from '@/composables/usePosterBrand'
import { removeJob, removeJobs } from '@/studio/mediaJobs'
import type { StudioJob, StudioOutput } from '@/studio/types'
import { drawWorkPoster } from '@/utils/poster'
import JobCard, { type ReuseTarget } from './JobCard.vue'

type Filter = 'all' | 'done' | 'running' | 'failed'
const FILTERS: Filter[] = ['all', 'done', 'running', 'failed']
const PAGE_SIZE = 12

const props = defineProps<{ jobs: StudioJob[]; editable: boolean }>()
const emit = defineEmits<{ prompt: [prompt: string]; reuse: [output: StudioOutput, target: ReuseTarget]; pick: [example: string] }>()
const { t, locale } = useI18n()

const filter = ref<Filter>('all')
const limit = ref(PAGE_SIZE)
const counts = computed(() => ({
  all: props.jobs.length,
  done: props.jobs.filter((job) => job.status === 'done').length,
  running: props.jobs.filter((job) => job.status === 'running').length,
  failed: props.jobs.filter((job) => job.status === 'failed').length
}))
const filtered = computed(() => (filter.value === 'all' ? props.jobs : props.jobs.filter((job) => job.status === filter.value)))
const visible = computed(() => filtered.value.slice(0, limit.value))
const remaining = computed(() => Math.max(0, filtered.value.length - visible.value.length))
watch(filter, () => { limit.value = PAGE_SIZE })

const dayKey = (time: number) => {
  const date = new Date(time)
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}
const dayLabel = (time: number) => {
  const date = new Date(time)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const start = new Date(date)
  start.setHours(0, 0, 0, 0)
  const days = Math.round((today.getTime() - start.getTime()) / 86_400_000)
  if (days === 0) return t('studio.media.today')
  if (days === 1) return t('studio.media.yesterday')
  return new Intl.DateTimeFormat(locale.value === 'zh' ? 'zh-CN' : 'en-US', {
    year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric',
    month: 'short',
    day: 'numeric',
    weekday: 'short'
  }).format(date)
}
/** 按自然日分组，组内保持最新的在前 */
const groups = computed(() => {
  const result: Array<{ key: string; label: string; jobs: StudioJob[] }> = []
  for (const job of visible.value) {
    const key = dayKey(job.createdAt)
    const last = result[result.length - 1]
    if (last?.key === key) last.jobs.push(job)
    else result.push({ key, label: dayLabel(job.createdAt), jobs: [job] })
  }
  return result
})

// ---- 查看大图
const zoomed = ref<{ srcs: string[]; index: number } | null>(null)
function openZoom(srcs: string[], index: number) {
  zoomed.value = { srcs, index }
}
function step(delta: number) {
  if (!zoomed.value || zoomed.value.srcs.length < 2) return
  const total = zoomed.value.srcs.length
  zoomed.value = { ...zoomed.value, index: (zoomed.value.index + delta + total) % total }
}
function onKey(event: KeyboardEvent) {
  if (!zoomed.value) return
  if (event.key === 'ArrowLeft') step(-1)
  else if (event.key === 'ArrowRight') step(1)
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

// ---- 分享卡
const sharing = shallowRef<{ src: string; job: StudioJob } | null>(null)
const withPrompt = ref(true)
const brand = usePosterBrand()
function drawCard() {
  const { src, job } = sharing.value!
  return drawWorkPoster({
    image: src,
    prompt: withPrompt.value ? job.prompt : '',
    model: job.model,
    brand: brand.value,
    labels: { prompt: t('workPoster.prompt'), model: t('workPoster.model'), scan: t('workPoster.scan') },
    url: `${window.location.origin}/studio?mode=image`
  })
}

// ---- 删除
const removing = shallowRef<StudioJob | null>(null)
const clearing = ref(false)
function confirmRemove() {
  if (removing.value) removeJob(removing.value)
  removing.value = null
}
function confirmClear() {
  removeJobs(props.jobs.filter((job) => job.status === 'done'))
  clearing.value = false
}
</script>
