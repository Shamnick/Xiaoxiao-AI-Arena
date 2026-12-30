<template>
  <div class="space-y-6">
    <div class="card grid grid-cols-1 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <div class="min-w-0 space-y-3 border-b border-gray-200 p-5 dark:border-primary-400/20 lg:border-b-0 lg:border-r">
        <div>
          <label class="input-label" for="docs-model">{{ t('apiDocs.finder.label') }}</label>
          <input id="docs-model" v-model="query" type="search" class="input font-mono text-sm" :placeholder="t('apiDocs.finder.placeholder')" autocomplete="off" spellcheck="false">
        </div>
        <template v-if="models.length">
          <ChoiceRow v-model="filter" :label="t('apiDocs.finder.kind')" :choices="filters" />
          <ul class="max-h-72 space-y-0.5 overflow-y-auto lg:max-h-[26rem]" :aria-label="t('apiDocs.finder.list', { n: shown.length })">
            <li v-for="item in shown" :key="item.name">
              <button
                type="button"
                class="w-full break-all rounded-lg px-3 py-1.5 text-left font-mono text-sm transition-colors"
                :class="item.name === current ? 'bg-primary-400/15 font-semibold text-primary-800 dark:text-primary-200' : 'text-gray-700 hover:bg-gray-100 dark:text-dark-100 dark:hover:bg-primary-400/10'"
                :aria-pressed="item.name === current"
                @click="picked = item.name"
              >{{ item.name }}</button>
            </li>
          </ul>
          <p v-if="!shown.length" class="text-sm text-gray-600 dark:text-dark-200">{{ t('apiDocs.finder.noMatch') }}</p>
        </template>
        <p v-else-if="!loading" class="text-sm text-gray-600 dark:text-dark-200">{{ t('apiDocs.finder.noList') }}</p>
      </div>

      <div class="min-w-0 space-y-4 p-5" aria-live="polite">
        <h3 class="break-all font-mono text-lg font-bold">{{ current }}</h3>
        <p v-if="family?.note" class="text-sm text-gray-600 dark:text-dark-200">{{ pick(family.note) }}</p>
        <template v-if="use">
          <ChoiceRow v-model="doc" :label="t('apiDocs.finder.endpoints')" :choices="uses.map((item) => ({ value: item.doc, label: titleOf(item.doc) }))" />
          <p class="flex flex-wrap items-center gap-3 text-sm">
            <MethodBadge :method="use.spec.method" />
            <code class="break-all font-mono">{{ displayPath(use.spec.path) }}</code>
            <a :href="`#${use.doc}`" class="text-primary-700 hover:underline dark:text-primary-300">{{ t('apiDocs.finder.details') }}</a>
          </p>
          <CodeSample :spec="localizeSpec(use.spec, locale)" />
        </template>
        <p v-else class="text-gray-600 dark:text-dark-200">{{ t('apiDocs.finder.noEndpoint') }}</p>
      </div>
    </div>

    <div>
      <h3 class="text-xl font-bold">{{ t('apiDocs.finder.families') }}</h3>
      <p class="mt-1 text-sm text-gray-600 dark:text-dark-200">{{ t('apiDocs.finder.familiesHint') }}</p>
      <div class="mt-4 overflow-x-auto rounded-xl border border-gray-200 dark:border-primary-400/20">
        <table class="w-full min-w-[40rem] text-left text-sm">
          <thead>
            <tr class="border-b border-gray-200 dark:border-primary-400/20">
              <th scope="col" class="px-4 py-3 font-semibold">{{ t('apiDocs.finder.family') }}</th>
              <th scope="col" class="px-4 py-3 font-semibold">{{ t('apiDocs.finder.pattern') }}</th>
              <th scope="col" class="px-4 py-3 font-semibold">{{ t('apiDocs.finder.endpoints') }}</th>
            </tr>
          </thead>
          <tbody v-for="category in MODEL_CATEGORIES" :key="category.id">
            <tr><th colspan="3" scope="colgroup" class="bg-primary-400/10 px-4 py-2 font-semibold text-primary-800 dark:text-primary-200">{{ pick(category.title) }}</th></tr>
            <tr v-for="item in category.families" :key="item.id" class="border-t border-gray-200 align-top dark:border-primary-400/10">
              <th scope="row" class="px-4 py-3 font-medium">
                {{ item.name }}
                <span v-if="item.note" class="mt-0.5 block max-w-xs font-normal text-gray-600 dark:text-dark-200">{{ pick(item.note) }}</span>
              </th>
              <td class="break-all px-4 py-3 font-mono text-xs leading-6 text-gray-600 dark:text-dark-200">{{ item.pattern }}</td>
              <td class="px-4 py-3">
                <span class="flex flex-wrap gap-x-4 gap-y-1"><a v-for="id in item.docs" :key="id" :href="`#${id}`" class="text-primary-700 hover:underline dark:text-primary-300">{{ titleOf(id) }}</a></span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { getModelPlaza } from '@/api/modelPlaza'
import ChoiceRow from '@/components/studio/ChoiceRow.vue'
import CodeSample from '@/components/studio/CodeSample.vue'
import { displayPath, findEndpoint } from '@/docs/apiDocs'
import { familyFor, MODEL_CATEGORIES } from '@/docs/modelFamilies'
import { modelUses } from '@/docs/modelUses'
import { localizeSpec } from '@/docs/samples'
import type { Localized } from '@/docs/types'
import { modelMode } from '@/studio/capabilities'
import type { StudioMode } from '@/studio/types'
import MethodBadge from './MethodBadge.vue'

const { t, locale } = useI18n()
const pick = (text: Localized) => (locale.value === 'zh' ? text.zh : text.en)
const titleOf = (id: string) => { const item = findEndpoint(id); return item ? pick(item.title) : id }

const DEFAULT_MODEL = 'claude-sonnet-4-5'
const loading = ref(true)
/** 本站公开的模型，以及提供它的分组平台 */
const models = ref<Array<{ name: string; platforms: string[]; mode: StudioMode | null }>>([])
const query = ref('')
const picked = ref('')
const filter = ref<StudioMode | 'all'>('all')
const doc = ref('')

onMounted(async () => {
  try {
    const byName = new Map<string, Set<string>>()
    for (const group of (await getModelPlaza()).groups) {
      for (const { name } of group.models) byName.set(name, (byName.get(name) ?? new Set()).add(group.platform))
    }
    models.value = [...byName].map(([name, platforms]) => ({ name, platforms: [...platforms], mode: modelMode(name) })).sort((a, b) => a.name.localeCompare(b.name))
  } catch {
    // 模型广场没有开放时，仍然可以自己输入模型名称
  } finally {
    loading.value = false
  }
})

const filters = computed(() => {
  const present = new Set(models.value.map(({ mode }) => mode))
  return [
    { value: 'all' as const, label: t('apiDocs.finder.all') },
    ...(['text', 'image', 'video', 'audio'] as const).filter((mode) => present.has(mode)).map((mode) => ({ value: mode, label: t(`studio.modes.${mode}`) }))
  ]
})
const typed = computed(() => query.value.trim())
const shown = computed(() => models.value.filter(({ name, mode }) =>
  (filter.value === 'all' || mode === filter.value) && name.toLowerCase().includes(typed.value.toLowerCase())))
/** 选中的模型；列表里没有匹配时，直接使用输入的名称 */
const current = computed(() => {
  if (shown.value.some(({ name }) => name === picked.value)) return picked.value
  return shown.value[0]?.name ?? (typed.value || DEFAULT_MODEL)
})
const family = computed(() => familyFor(current.value))
const uses = computed(() => modelUses(current.value, models.value.find(({ name }) => name === current.value)?.platforms))
const use = computed(() => uses.value.find((item) => item.doc === doc.value) ?? uses.value[0])
watch(uses, (list) => { if (!list.some((item) => item.doc === doc.value)) doc.value = list[0]?.doc ?? '' }, { immediate: true })
</script>
