<template>
  <section class="border-t border-gray-200 pt-5 dark:border-primary-400/20" :aria-label="t('features.studioLibrary.title')">
    <div class="flex items-center justify-between gap-2">
      <h2 class="text-sm font-semibold text-gray-900 dark:text-white">{{ t('features.studioLibrary.title') }}</h2>
      <div class="inline-flex rounded-lg bg-gray-100 p-0.5 dark:bg-dark-950/60" role="tablist">
        <button
          type="button"
          role="tab"
          :aria-selected="tab === 'templates'"
          class="rounded-md px-2 py-1 text-xs font-medium transition-colors"
          :class="tab === 'templates' ? 'bg-white text-gray-900 shadow-sm dark:bg-primary-400/20 dark:text-white' : 'text-gray-500 hover:text-gray-800 dark:text-dark-300 dark:hover:text-white'"
          @click="tab = 'templates'"
        >{{ t('features.studioLibrary.templates') }}</button>
        <button
          type="button"
          role="tab"
          :aria-selected="tab === 'works'"
          class="rounded-md px-2 py-1 text-xs font-medium transition-colors"
          :class="tab === 'works' ? 'bg-white text-gray-900 shadow-sm dark:bg-primary-400/20 dark:text-white' : 'text-gray-500 hover:text-gray-800 dark:text-dark-300 dark:hover:text-white'"
          @click="tab = 'works'"
        >{{ t('features.studioLibrary.works') }}</button>
      </div>
    </div>

    <label class="relative mt-3 block">
      <span class="sr-only">{{ tab === 'works' ? t('features.studioLibrary.searchWorks') : t('features.studioLibrary.search') }}</span>
      <Icon name="search" size="xs" class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
      <input
        v-model="keyword"
        type="search"
        class="input !py-2 pl-8 text-sm"
        :placeholder="tab === 'works' ? t('features.studioLibrary.searchWorks') : t('features.studioLibrary.search')"
      >
    </label>

    <template v-if="tab === 'templates'">
      <div v-if="inspirations.length" class="mt-3 space-y-2">
        <p class="text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-dark-400">{{ t('features.studioLibrary.inspirations') }}</p>
        <article v-for="item in inspirations" :key="item.name" class="rounded-xl border border-gray-200 p-3 dark:border-primary-400/20">
          <div class="flex items-start justify-between gap-2">
            <p class="text-sm font-semibold text-gray-900 dark:text-white">{{ item.name }}</p>
            <button type="button" class="btn btn-secondary btn-sm !px-2 !py-1 text-xs" @click="emit('apply', { id: `builtin:${item.name}`, mode: props.mode, name: item.name, prompt: item.prompt, createdAt: 0 })">
              {{ t('features.studioLibrary.apply') }}
            </button>
          </div>
          <p class="mt-1 line-clamp-2 text-xs text-gray-500 dark:text-dark-300">{{ item.prompt }}</p>
        </article>
      </div>

      <form class="mt-3 flex gap-2" @submit.prevent="submitTemplate">
        <input v-model="newName" type="text" maxlength="40" class="input min-w-0 flex-1 !py-2 text-sm" :placeholder="t('features.studioLibrary.namePlaceholder')" :aria-label="t('features.studioLibrary.namePlaceholder')">
        <button type="submit" class="btn btn-primary btn-sm shrink-0" :disabled="!newName.trim()">{{ t('features.studioLibrary.save') }}</button>
      </form>
      <p v-if="savedHint" class="mt-1.5 text-xs text-primary-700 dark:text-primary-300" role="status">{{ t('features.studioLibrary.saved') }}</p>

      <ul v-if="filteredTemplates.length" class="mt-3 space-y-2">
        <li v-for="item in filteredTemplates" :key="item.id" class="rounded-xl border border-gray-200 p-3 dark:border-primary-400/20">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <p class="truncate text-sm font-semibold text-gray-900 dark:text-white">{{ item.name }}</p>
              <p class="mt-0.5 line-clamp-2 text-xs text-gray-500 dark:text-dark-300">{{ item.prompt }}</p>
            </div>
            <div class="flex shrink-0 gap-1">
              <button type="button" class="btn btn-secondary btn-sm !px-2 !py-1 text-xs" @click="emit('apply', item)">{{ t('features.studioLibrary.apply') }}</button>
              <button type="button" class="btn btn-secondary btn-sm !px-2 !py-1 text-xs text-red-600 dark:text-red-300" :aria-label="`${t('features.studioLibrary.delete')} ${item.name}`" @click="emit('removeTemplate', item.id)">{{ t('features.studioLibrary.delete') }}</button>
            </div>
          </div>
        </li>
      </ul>
      <p v-else class="mt-3 text-xs text-gray-500 dark:text-dark-300">{{ t('features.studioLibrary.empty') }}</p>
    </template>

    <template v-else>
      <ul v-if="filteredJobs.length" class="mt-3 space-y-2">
        <li v-for="job in filteredJobs" :key="job.id" class="rounded-xl border border-gray-200 p-3 dark:border-primary-400/20">
          <p class="line-clamp-2 text-xs text-gray-800 dark:text-dark-100">{{ job.prompt || '—' }}</p>
          <div class="mt-2 flex flex-wrap items-center justify-between gap-1 text-[11px] text-gray-500 dark:text-dark-300">
            <span class="min-w-0 truncate">{{ job.model }}</span>
            <div class="flex gap-1">
              <button type="button" class="btn btn-secondary btn-sm !px-2 !py-0.5 text-[11px]" @click="emit('reuse', { prompt: job.prompt, model: job.model })">{{ t('features.studioLibrary.reuse') }}</button>
              <button type="button" class="btn btn-secondary btn-sm !px-2 !py-0.5 text-[11px] text-red-600 dark:text-red-300" @click="emit('removeJob', job.id)">{{ t('features.studioLibrary.delete') }}</button>
            </div>
          </div>
        </li>
      </ul>
      <p v-else class="mt-3 text-xs text-gray-500 dark:text-dark-300">{{ t('features.studioLibrary.emptyWorks') }}</p>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '@/components/icons/Icon.vue'
import type { StudioTemplate, TemplateMode } from '@/studio/library'
import type { StudioJob } from '@/studio/types'

const props = defineProps<{
  mode: TemplateMode
  templates: StudioTemplate[]
  jobs: StudioJob[]
}>()

const emit = defineEmits<{
  apply: [template: StudioTemplate]
  save: [name: string]
  removeTemplate: [id: string]
  reuse: [payload: { prompt: string; model: string }]
  removeJob: [id: string]
}>()

const { t, tm, rt } = useI18n()
const tab = ref<'templates' | 'works'>('templates')
const keyword = ref('')
const newName = ref('')
const savedHint = ref(false)

const inspirations = computed(() => {
  const raw = tm(`features.inspirations.${props.mode}`) as unknown
  if (!Array.isArray(raw)) return [] as Array<{ name: string; prompt: string }>
  return raw.map((item) => {
    const entry = item as { name: unknown; prompt: unknown }
    return { name: rt(entry.name as string), prompt: rt(entry.prompt as string) }
  })
})

const filteredTemplates = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return props.templates
    .filter((item) => item.mode === props.mode)
    .filter((item) => !kw || item.name.toLowerCase().includes(kw) || item.prompt.toLowerCase().includes(kw))
})

const filteredJobs = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return props.jobs
    .filter((job) => job.mode === props.mode)
    .filter((job) => !kw || (job.prompt || '').toLowerCase().includes(kw) || job.model.toLowerCase().includes(kw))
})

function submitTemplate() {
  const name = newName.value.trim()
  if (!name) return
  emit('save', name)
  newName.value = ''
  savedHint.value = true
  setTimeout(() => { savedHint.value = false }, 1800)
}
</script>
