<template>
  <BaseDialog :show="show" :title="title" width="normal" close-on-click-outside @close="emit('close')">
    <slot name="options" />
    <div class="flex min-h-[16rem] items-center justify-center" aria-live="polite">
      <BrandLoading v-if="loading && !preview" />
      <p v-else-if="failed" class="max-w-sm text-center text-sm text-red-600 dark:text-red-300" role="alert">{{ errorText || t('poster.failed') }}</p>
      <img v-else-if="preview" :src="preview" :alt="title" class="max-h-[62vh] max-w-full rounded-2xl border border-gray-200 dark:border-primary-400/25" data-test="poster-preview" />
    </div>
    <template #footer>
      <div class="flex flex-wrap justify-end gap-3">
        <button v-if="canShare" type="button" class="btn btn-secondary" :disabled="!file" @click="share">{{ t('poster.share') }}</button>
        <button v-if="canCopy" type="button" class="btn btn-secondary" :disabled="!file" @click="copy"><Icon name="copy" size="sm" />{{ t('poster.copy') }}</button>
        <a v-if="preview" :href="preview" :download="`${filename}.png`" class="btn btn-primary"><Icon name="download" size="sm" />{{ t('poster.download') }}</a>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
/** 海报预览与导出。draw 里用到的响应式数据变化时会自动重画 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAppStore } from '@/stores/app'
import Icon from '@/components/icons/Icon.vue'
import { posterBlob } from '@/utils/poster'
import BaseDialog from './BaseDialog.vue'
import BrandLoading from './BrandLoading.vue'

const props = defineProps<{
  show: boolean
  title: string
  /** 不含扩展名 */
  filename: string
  draw: () => Promise<HTMLCanvasElement>
  errorText?: string
  /** 变化时重画，例如切换选项 */
  revision?: string | number
}>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const appStore = useAppStore()

const preview = ref('')
const file = shallowRef<File | null>(null)
const loading = ref(false)
const failed = ref(false)
let turn = 0

function release() {
  if (preview.value) URL.revokeObjectURL(preview.value)
  preview.value = ''
  file.value = null
}
async function render() {
  const current = ++turn
  loading.value = true
  failed.value = false
  try {
    const blob = await posterBlob(await props.draw())
    if (current !== turn) return
    release()
    preview.value = URL.createObjectURL(blob)
    file.value = new File([blob], `${props.filename}.png`, { type: 'image/png' })
  } catch (error) {
    if (current !== turn) return
    console.warn('Failed to draw poster:', error)
    release()
    failed.value = true
  } finally {
    if (current === turn) loading.value = false
  }
}
watch(() => [props.show, props.revision], () => {
  if (props.show) void render()
  else {
    turn++
    release()
  }
}, { immediate: true })
onBeforeUnmount(() => { turn++; release() })

const canCopy = typeof ClipboardItem !== 'undefined' && Boolean(navigator.clipboard?.write)
const canShare = computed(() => Boolean(file.value && navigator.canShare?.({ files: [file.value] })))
async function copy() {
  if (!file.value) return
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': file.value })])
    appStore.showSuccess(t('poster.copied'))
  } catch {
    appStore.showError(t('poster.copyFailed'))
  }
}
async function share() {
  if (!file.value) return
  try {
    await navigator.share({ files: [file.value], title: props.title })
  } catch {
    // 用户取消分享时也会抛错，不需要提示
  }
}
</script>
