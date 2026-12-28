<template>
  <section class="space-y-6" :aria-label="t(`studio.modes.${mode}`)">
    <form class="card space-y-4 p-5 sm:p-6" @submit.prevent="submit" @paste="onPaste">
      <ChoiceRow v-if="intents.length" v-model="options.intent" :label="t('studio.video.intent')" :choices="intents.map((value) => ({ value, label: t(`studio.video.intents.${value}.name`) }))" :hint="t(`studio.video.intents.${options.intent}.desc`)" />

      <AssetPicker v-if="mode === 'image'" ref="picker" v-model="references" :label="t('studio.image.references')" :hint="t('studio.image.referencesHint')" :max="maxReferences" />
      <AssetPicker v-if="canMask" v-model="mask" :label="t('studio.image.mask')" :hint="t('studio.image.maskHint')" />
      <template v-if="mode === 'video' && options.intent === 'frames'">
        <AssetPicker ref="picker" v-model="references" :label="t(protocol === 'seedance' ? 'studio.video.frames' : 'studio.video.firstFrame')" :hint="protocol === 'seedance' ? t('studio.video.framesHint') : undefined" :max="protocol === 'seedance' ? 2 : 1" />
      </template>
      <AssetPicker
        v-else-if="mode === 'video' && options.intent === 'reference'"
        ref="picker"
        v-model="references"
        :label="t('studio.video.references')"
        :hint="protocol === 'seedance' ? t('studio.video.referencesHint') : undefined"
        :max="protocol === 'seedance' ? 12 : 7"
        :kinds="protocol === 'seedance' ? ['image', 'video', 'audio'] : ['image']"
        :uploads="protocol === 'seedance' ? ['image', 'audio'] : ['image']"
      />
      <AssetPicker v-else-if="mode === 'video' && options.intent !== 'text'" ref="picker" v-model="references" :label="t('studio.video.source')" :kinds="['video']" :uploads="['video']" />

      <textarea v-model="prompt" rows="4" class="input text-base" :placeholder="t(`studio.${mode}.placeholder`)" :aria-label="t(`studio.${mode}.placeholder`)" @keydown.enter="onEnter"></textarea>
      <div class="flex flex-wrap items-center justify-between gap-3">
        <button type="button" class="btn btn-secondary btn-sm" :disabled="!protocol || !model" @click="codeSpec = build()"><Icon name="terminal" size="sm" />{{ t('studio.code.open') }}</button>
        <button type="submit" class="btn btn-neon-hot !px-8" :disabled="Boolean(blocker || missing) || cooling">
          <Icon name="sparkles" size="sm" />{{ t(`studio.${mode}.submit`) }}
        </button>
      </div>
      <p v-if="blocker || missing" class="text-sm text-amber-700 dark:text-amber-300">{{ blocker || missing }}</p>
    </form>

    <div v-if="shown.length" class="grid gap-5 sm:grid-cols-2 2xl:grid-cols-3">
      <JobCard v-for="job in shown" :key="job.id" :job="job" :outputs="job.outputs" :status="job.status" :editable="intents.includes('edit')" @zoom="zoomed = $event" @prompt="prompt = $event" @remove="removing = job" @reuse="(output, target) => emit('reuse', output, target)" />
    </div>
    <StudioWelcome v-else class="card" :title="t(`studio.${mode}.empty`)" :desc="t(`studio.${mode}.emptyDesc`)" :examples="examples" @pick="prompt = $event" />

    <CodeDialog :spec="codeSpec" @close="codeSpec = null" />
    <BaseDialog :show="zoomed !== null" :title="t('studio.media.zoom')" width="full" close-on-click-outside @close="zoomed = null">
      <img v-if="zoomed" :src="zoomed" alt="" class="mx-auto max-h-[78vh] max-w-full object-contain" />
    </BaseDialog>
    <ConfirmDialog :show="removing !== null" :title="t('studio.media.remove')" :message="t(removing?.status === 'running' ? 'studio.media.removeRunning' : 'studio.media.removeConfirm')" danger @confirm="confirmRemove" @cancel="removing = null" />
  </section>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import BaseDialog from '@/components/common/BaseDialog.vue'
import ConfirmDialog from '@/components/common/ConfirmDialog.vue'
import Icon from '@/components/icons/Icon.vue'
import { imageFamily, MAX_IMAGE_REFERENCES } from '@/studio/capabilities'
import { mediaJobs, removeJob, startJob } from '@/studio/mediaJobs'
import { buildImageRequest, buildVideoRequest } from '@/studio/requests'
import type { ImageOptions, ImageProtocol, RequestSpec, StudioAsset, StudioJob, StudioOutput, VideoIntent, VideoOptions, VideoProtocol } from '@/studio/types'
import AssetPicker from './AssetPicker.vue'
import ChoiceRow from './ChoiceRow.vue'
import CodeDialog from './CodeDialog.vue'
import JobCard, { type ReuseTarget } from './JobCard.vue'
import StudioWelcome from './StudioWelcome.vue'

const props = defineProps<{
  mode: 'image' | 'video'
  userId: number | null
  keyId: number | null
  apiKey: string | null
  model: string
  protocol: ImageProtocol | VideoProtocol | null
  imageOptions: ImageOptions
  /** 当前格式和分组支持的视频制作方式，画图时为空 */
  intents: VideoIntent[]
  blocker: string
}>()
const options = defineModel<VideoOptions>('videoOptions', { required: true })
const references = defineModel<StudioAsset[]>('references', { required: true })
const mask = defineModel<StudioAsset[]>('mask', { required: true })
const prompt = defineModel<string>('prompt', { required: true })
const emit = defineEmits<{ reuse: [output: StudioOutput, target: ReuseTarget] }>()
const { t } = useI18n()

const picker = ref<InstanceType<typeof AssetPicker> | null>(null)
const family = computed(() => imageFamily(props.protocol, props.model))
const maxReferences = computed(() => MAX_IMAGE_REFERENCES[family.value])
const canMask = computed(() => props.mode === 'image' && family.value !== 'gemini' && references.value.length > 0)
const examples = computed(() => [1, 2, 3].map((n) => t(`studio.${props.mode}.examples.${n}`)))
const shown = computed(() => mediaJobs.value.filter((job) => job.mode === props.mode && job.userId === props.userId))

/** 还缺什么才能提交 */
const missing = computed(() => {
  if (props.mode === 'video' && options.value.intent !== 'text' && !references.value.length) return t('studio.video.needAsset')
  // 图生视频可以不写描述，其余都需要
  return prompt.value.trim() || (props.mode === 'video' && options.value.intent === 'frames') ? '' : t('studio.media.needPrompt')
})

function build(): RequestSpec | null {
  const { protocol, model, mode } = props
  if (!protocol) return null
  const text = prompt.value.trim()
  if (mode === 'image') {
    return buildImageRequest(protocol as ImageProtocol, { model, prompt: text, references: references.value, mask: canMask.value ? mask.value[0] : null, options: props.imageOptions })
  }
  return buildVideoRequest(protocol as VideoProtocol, { model, prompt: text, assets: references.value, options: options.value })
}

/** 提交后短暂停用按钮，避免连点产生重复扣费 */
const cooling = ref(false)
function submit() {
  const spec = build()
  const { protocol, apiKey, keyId, userId, mode, model } = props
  if (!spec || !protocol || !apiKey || keyId === null || userId === null || props.blocker || missing.value || cooling.value) return
  cooling.value = true
  setTimeout(() => { cooling.value = false }, 1500)
  void startJob({ mode, protocol, model, keyId, userId, prompt: prompt.value.trim() }, spec, apiKey)
}
function onEnter(event: KeyboardEvent) {
  if (!(event.metaKey || event.ctrlKey) || event.isComposing) return
  event.preventDefault()
  submit()
}
function onPaste(event: ClipboardEvent) {
  const files = [...(event.clipboardData?.files ?? [])]
  if (!files.length || !picker.value) return
  event.preventDefault()
  void picker.value.addFiles(files)
}

const codeSpec = shallowRef<RequestSpec | null>(null)
const zoomed = ref<string | null>(null)
const removing = shallowRef<StudioJob | null>(null)
function confirmRemove() {
  if (removing.value) removeJob(removing.value)
  removing.value = null
}
</script>
