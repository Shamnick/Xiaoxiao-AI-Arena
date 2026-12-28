<template>
  <div @dragover.prevent="dragging = canUpload" @dragleave="dragging = false" @drop.prevent="onDrop">
    <div class="flex items-baseline justify-between gap-3">
      <span class="text-sm font-medium text-gray-700 dark:text-gray-200">{{ label }}</span>
      <span class="text-xs text-gray-500 dark:text-dark-300">{{ modelValue.length }}/{{ max }}</span>
    </div>
    <ul class="mt-2 flex flex-wrap gap-2.5">
      <li v-for="asset in modelValue" :key="asset.id" class="relative h-20 w-20 overflow-hidden rounded-xl border border-gray-200 bg-gray-100 dark:border-primary-400/30 dark:bg-dark-950/60">
        <img v-if="asset.kind === 'image'" :src="asset.url" :alt="asset.name" class="h-full w-full object-cover" />
        <span v-else class="flex h-full flex-col items-center justify-center gap-1 px-1.5 text-center text-[10px] leading-tight text-gray-600 dark:text-dark-200">
          <Icon :name="asset.kind === 'video' ? 'play' : 'bell'" />
          <span class="line-clamp-2 break-all">{{ asset.name }}</span>
        </span>
        <button type="button" class="absolute right-1 top-1 rounded-full bg-dark-950/80 p-1 text-white hover:bg-red-600" :aria-label="t('studio.assets.remove', { name: asset.name })" @click="remove(asset)">
          <Icon name="x" size="xs" />
        </button>
      </li>
      <li v-if="modelValue.length < max && canUpload">
        <button
          type="button"
          class="flex h-20 w-28 flex-col items-center justify-center gap-1 rounded-xl border border-dashed text-xs transition-colors"
          :class="dragging ? 'border-neon-400 bg-neon-500/10 text-neon-600 dark:text-neon-300' : 'border-gray-300 text-gray-500 hover:border-primary-500 hover:text-primary-700 dark:border-primary-400/40 dark:text-dark-200 dark:hover:border-primary-300 dark:hover:text-primary-200'"
          @click="input?.click()"
        >
          <Icon name="upload" />{{ t('studio.assets.upload') }}
        </button>
      </li>
      <li v-if="modelValue.length < max && !urlOpen">
        <button type="button" class="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-gray-300 text-xs text-gray-500 hover:border-primary-500 hover:text-primary-700 dark:border-primary-400/40 dark:text-dark-200 dark:hover:border-primary-300 dark:hover:text-primary-200" @click="urlOpen = true">
          <Icon name="link" />{{ t('studio.assets.url') }}
        </button>
      </li>
    </ul>
    <form v-if="urlOpen && modelValue.length < max" class="mt-2 flex flex-wrap gap-2" @submit.prevent="addUrl">
      <select v-if="kinds.length > 1" v-model="urlKind" class="input !w-auto !py-2" :aria-label="t('studio.assets.kind')">
        <option v-for="kind in kinds" :key="kind" :value="kind">{{ t(`studio.assets.kinds.${kind}`) }}</option>
      </select>
      <input v-model="url" type="url" required class="input min-w-0 flex-1 !py-2" placeholder="https://" :aria-label="t('studio.assets.url')" />
      <button type="submit" class="btn btn-secondary btn-sm">{{ t('studio.assets.add') }}</button>
    </form>
    <p v-if="error" class="input-error-text" role="alert">{{ error }}</p>
    <p v-else-if="hint" class="input-hint">{{ hint }}</p>
    <input ref="input" type="file" class="hidden" :accept="accept" :multiple="max > 1" @change="onPick" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '@/components/icons/Icon.vue'
import { createAsset, readAssets } from '@/studio/assets'
import type { StudioAsset } from '@/studio/types'

type Kind = StudioAsset['kind']
const props = withDefaults(defineProps<{
  modelValue: StudioAsset[]
  label: string
  hint?: string
  max?: number
  /** 可以填网址的类型 */
  kinds?: Kind[]
  /** 可以上传本地文件的类型 */
  uploads?: Kind[]
}>(), { max: 1, kinds: () => ['image'], uploads: () => ['image'], hint: undefined })
const emit = defineEmits<{ 'update:modelValue': [assets: StudioAsset[]] }>()

const { t } = useI18n()
const input = ref<HTMLInputElement | null>(null)
const dragging = ref(false)
const urlOpen = ref(false)
const url = ref('')
const urlKind = ref<Kind>(props.kinds[0])
const error = ref('')
const canUpload = computed(() => props.uploads.length > 0)
const accept = computed(() => props.uploads.map((kind) => (kind === 'image' ? 'image/png,image/jpeg,image/webp,image/gif' : `${kind}/*`)).join(','))
watch(() => props.kinds, (kinds) => { if (!kinds.includes(urlKind.value)) urlKind.value = kinds[0] })

async function addFiles(files: Iterable<File>) {
  const { assets, rejected } = await readAssets(files, props.uploads, props.max - props.modelValue.length)
  error.value = rejected ? t(`studio.assets.${rejected}`, { max: props.max }) : ''
  if (assets.length) emit('update:modelValue', [...props.modelValue, ...assets])
}
function onPick(event: Event) {
  const element = event.target as HTMLInputElement
  void addFiles([...(element.files ?? [])])
  element.value = ''
}
function onDrop(event: DragEvent) {
  dragging.value = false
  if (canUpload.value) void addFiles([...(event.dataTransfer?.files ?? [])])
}
function addUrl() {
  const value = url.value.trim()
  if (!/^https?:\/\//i.test(value)) return
  emit('update:modelValue', [...props.modelValue, createAsset(urlKind.value, value.split('/').pop() || value, value)])
  url.value = ''
  urlOpen.value = false
}
function remove(asset: StudioAsset) {
  error.value = ''
  emit('update:modelValue', props.modelValue.filter((item) => item !== asset))
}
defineExpose({ addFiles })
</script>
