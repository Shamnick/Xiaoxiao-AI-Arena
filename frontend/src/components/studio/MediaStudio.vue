<template>
  <section class="space-y-6" :aria-label="t(`studio.modes.${mode}`)">
    <form class="card space-y-4 p-5 sm:p-6" @submit.prevent="submit" @paste="onPaste">
      <AssetPicker v-if="mode === 'image'" ref="picker" v-model="references" :label="t('studio.image.references')" :hint="t('studio.image.referencesHint')" :max="maxReferences" />
      <AssetPicker v-if="canMask" v-model="mask" :label="t('studio.image.mask')" :hint="t('studio.image.maskHint')" />
      <AssetPicker
        v-if="inputs?.max"
        ref="picker"
        v-model="references"
        :label="inputLabel"
        :hint="inputHint"
        :max="inputs.max"
        :kinds="inputs.kinds"
        :uploads="inputs.uploads"
      />

      <Teleport v-if="paramsTarget" :to="paramsTarget">
        <div class="space-y-4">
        <ChoiceRow v-if="intents.length" v-model="options.intent" :label="t('studio.video.intent')" :choices="intents.map((value) => ({ value, label: t(`studio.video.intents.${value}.name`) }))" :hint="t(`studio.video.intents.${options.intent}.desc`)" />
        <template v-if="paramsVisible">
          <template v-if="mode === 'image'">
            <template v-if="sizes.length">
              <ChoiceRow v-model="imageOptions.size" :label="t('studio.params.size')" :choices="sizes.map((value) => ({ value, label: autoLabel(value) }))" :hint="t('studio.params.sizeHint')" />
              <template v-if="family === 'gpt'">
                <ChoiceRow v-model="imageOptions.quality" :label="t('studio.params.quality')" :choices="named('qualities', IMAGE_CHOICES.qualities)" />
                <ChoiceRow v-model="imageOptions.background" :label="t('studio.params.background')" :choices="named('backgrounds', IMAGE_CHOICES.backgrounds)" />
                <ChoiceRow v-model="imageOptions.format" :label="t('studio.params.format')" :choices="IMAGE_CHOICES.formats.map((value) => ({ value, label: value.toUpperCase() }))" />
              </template>
            </template>
            <template v-else>
              <ChoiceRow v-model="imageOptions.aspect" :label="t('studio.params.aspect')" :choices="aspectChoices(IMAGE_CHOICES.aspects)" />
              <ChoiceRow v-if="imageResolutions.length" v-model="imageOptions.resolution" :label="t('studio.params.resolution')" :choices="imageResolutions.map((value) => ({ value, label: autoLabel(value) }))" />
            </template>
            <ChoiceRow v-if="family !== 'seedream' && (protocol === 'images' || protocol === 'images-async')" v-model="imageOptions.count" :label="t('studio.params.count')" :choices="[1, 2, 3, 4].map((value) => ({ value, label: String(value) }))" />
            <p class="input-hint">{{ t('studio.params.imageHint') }}</p>
          </template>

          <template v-else>
            <ChoiceRow v-if="profile && profile.aspects.length && !fromVideo && (options.intent !== 'frames' || profile.frameAspect)" v-model="options.aspect" :label="t('studio.params.aspect')" :choices="aspectChoices(profile.aspects)" />
            <ChoiceRow v-if="profile && profile.resolutions.length && !(fromVideo && protocol === 'grok-video')" v-model="options.resolution" :label="t('studio.params.resolution')" :choices="profile.resolutions.map((value) => ({ value, label: autoLabel(value) }))" />
            <ChoiceRow v-if="profile && profile.durations.length && options.intent !== 'edit'" v-model="options.duration" :label="t('studio.params.duration')" :choices="profile.durations.map((value) => ({ value, label: t('studio.params.seconds', { n: value }) }))" />
            <ChoiceRow v-if="profile?.audio" v-model="options.audio" :label="t('studio.params.audio')" :choices="[{ value: true, label: t('studio.params.on') }, { value: false, label: t('studio.params.off') }]" />
            <p class="input-hint">{{ t('studio.params.videoHint') }}</p>
          </template>
        </template>
        </div>
      </Teleport>

      <textarea v-model="prompt" rows="4" class="input text-base" :placeholder="t(`studio.${mode}.placeholder`)" :aria-label="t(`studio.${mode}.placeholder`)" @keydown.enter="onEnter"></textarea>
      <div class="flex flex-wrap items-center justify-between gap-3">
        <button type="button" class="btn btn-secondary btn-sm" :disabled="!protocol || !model" @click="codeSpec = build()"><Icon name="terminal" size="sm" />{{ t('studio.code.open') }}</button>
        <button type="submit" class="btn btn-neon-hot !px-8" :disabled="Boolean(blocker || missing) || cooling">
          <Icon name="sparkles" size="sm" />{{ t(`studio.${mode}.submit`) }}
        </button>
      </div>
      <p v-if="blocker || missing" class="text-sm text-amber-700 dark:text-amber-300">{{ blocker || missing }}</p>
    </form>

    <JobGallery :jobs="shown" :editable="editable" @prompt="prompt = $event" @reuse="(output, target) => emit('reuse', output, target)">
      <template #empty>
        <StudioWelcome class="card" :title="t(`studio.${mode}.empty`)" :desc="t(`studio.${mode}.emptyDesc`)" :examples="examples" @pick="prompt = $event" />
      </template>
    </JobGallery>

    <CodeDialog :spec="codeSpec" @close="codeSpec = null" />
  </section>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '@/components/icons/Icon.vue'
import { IMAGE_CHOICES, imageFamily, MAX_IMAGE_REFERENCES } from '@/studio/capabilities'
import { mediaJobs, startJob } from '@/studio/mediaJobs'
import { buildImageRequest, buildVideoRequest } from '@/studio/requests'
import { needsPublicUrl, type VideoProfile } from '@/studio/videoProfiles'
import type { ImageOptions, ImageProtocol, RequestSpec, StudioAsset, StudioOutput, VideoIntent, VideoOptions, VideoProtocol } from '@/studio/types'
import AssetPicker from './AssetPicker.vue'
import ChoiceRow from './ChoiceRow.vue'
import CodeDialog from './CodeDialog.vue'
import JobGallery from './JobGallery.vue'
import type { ReuseTarget } from './JobCard.vue'
import StudioWelcome from './StudioWelcome.vue'

const props = defineProps<{
  mode: 'image' | 'video'
  userId: number | null
  keyId: number | null
  apiKey: string | null
  model: string
  protocol: ImageProtocol | VideoProtocol | null
  /** 当前格式和分组支持的视频制作方式，画图时为空 */
  intents: VideoIntent[]
  /** 当前视频模型支持的素材和参数，画图时为空 */
  profile: VideoProfile | null
  blocker: string
  /** 左侧栏参数区容器 */
  paramsTarget?: HTMLElement | null
}>()
const imageOptions = defineModel<ImageOptions>('imageOptions', { required: true })
const options = defineModel<VideoOptions>('videoOptions', { required: true })
const references = defineModel<StudioAsset[]>('references', { required: true })
const mask = defineModel<StudioAsset[]>('mask', { required: true })
const prompt = defineModel<string>('prompt', { required: true })
const emit = defineEmits<{ reuse: [output: StudioOutput, target: ReuseTarget] }>()
const { t } = useI18n()

const picker = ref<InstanceType<typeof AssetPicker> | null>(null)
const family = computed(() => imageFamily(props.protocol, props.model))
const sizes = computed(() => IMAGE_CHOICES.sizes[family.value])
const imageResolutions = computed(() => IMAGE_CHOICES.resolutions[family.value])
const paramsVisible = computed(() => props.mode === 'image' || props.profile !== null)
/** 编辑和延长沿用原视频的画面 */
const fromVideo = computed(() => options.value.intent === 'edit' || options.value.intent === 'extend')

const AUTO = ['auto', 'adaptive']
const autoLabel = (value: string) => (AUTO.includes(value) ? t('studio.params.auto') : value.replace('x', '×'))
const named = (group: string, values: string[]) => values.map((value) => ({ value, label: value === 'auto' ? t('studio.params.auto') : t(`studio.params.${group}.${value}`) }))
const aspectChoices = (values: string[]) => values.map((value) => ({
  value,
  label: autoLabel(value),
  ratio: AUTO.includes(value) ? undefined : value
}))

const maxReferences = computed(() => MAX_IMAGE_REFERENCES[family.value])
const canMask = computed(() => props.mode === 'image' && (family.value === 'gpt' || family.value === 'grok') && references.value.length > 0)
const inputs = computed(() => (props.mode === 'video' ? props.profile?.intents[options.value.intent] : undefined))
const inputLabel = computed(() => {
  if (options.value.intent === 'reference') return t('studio.video.references')
  if (options.value.intent !== 'frames') return t('studio.video.source')
  return t(inputs.value!.max > 1 ? 'studio.video.frames' : 'studio.video.firstFrame')
})
const inputHint = computed(() => {
  const { kinds, uploads, max } = inputs.value!
  if (!uploads.length) return t('studio.video.urlOnly')
  if (options.value.intent === 'frames') return max > 1 ? t('studio.video.framesHint') : undefined
  const remote = kinds.filter((kind) => !uploads.includes(kind)).map((kind) => t(`studio.assets.kinds.${kind}`))
  return remote.length ? t('studio.video.referencesHint', { kinds: remote.join(t('studio.video.kindJoiner')) }) : undefined
})
const examples = computed(() => [1, 2, 3].map((n) => t(`studio.${props.mode}.examples.${n}`)))
const shown = computed(() => mediaJobs.value.filter((job) => job.mode === props.mode && job.userId === props.userId))
const editable = computed(() => Boolean(props.profile?.intents.edit?.uploads.length))

/** 还缺什么才能提交 */
const missing = computed(() => {
  const rule = inputs.value
  if (rule?.max) {
    if (!references.value.length) return t('studio.video.needAsset')
    if (references.value.length < rule.min) return t('studio.video.needMore', { n: rule.min })
    if (needsPublicUrl(references.value, rule)) return t('studio.video.needUrl')
  }
  // 图生视频可以不写描述，其余都需要
  return prompt.value.trim() || (props.mode === 'video' && options.value.intent === 'frames') ? '' : t('studio.media.needPrompt')
})

function build(): RequestSpec | null {
  const { protocol, model, mode } = props
  if (!protocol) return null
  const text = prompt.value.trim()
  if (mode === 'image') {
    return buildImageRequest(protocol as ImageProtocol, { model, prompt: text, references: references.value, mask: canMask.value ? mask.value[0] : null, options: imageOptions.value })
  }
  return buildVideoRequest(protocol as VideoProtocol, { model, prompt: text, assets: references.value, options: options.value })
}

/** 作品卡片上显示这次用到的参数 */
function summary(): string[] {
  const items: string[] = []
  if (props.mode === 'image') {
    const image = imageOptions.value
    if (sizes.value.length) {
      if (image.size !== 'auto') items.push(image.size.replace('x', '×'))
      if (family.value === 'gpt') {
        if (image.quality !== 'auto') items.push(t(`studio.params.qualities.${image.quality}`))
        if (image.background !== 'auto') items.push(t(`studio.params.backgrounds.${image.background}`))
        items.push(image.format.toUpperCase())
      }
    } else {
      if (image.aspect !== 'auto') items.push(image.aspect)
      if (image.resolution !== 'auto') items.push(image.resolution)
    }
    if (image.count > 1) items.push(`${t('studio.params.count')} ${image.count}`)
    return items
  }
  const video = options.value
  const { profile } = props
  if (props.intents.length > 1) items.push(t(`studio.video.intents.${video.intent}.name`))
  if (profile) {
    const showAspect = profile.aspects.length && !fromVideo.value && (video.intent !== 'frames' || profile.frameAspect)
    if (showAspect && !AUTO.includes(video.aspect)) items.push(video.aspect)
    const showResolution = profile.resolutions.length && !(fromVideo.value && props.protocol === 'grok-video')
    if (showResolution && !AUTO.includes(video.resolution)) items.push(video.resolution)
    if (profile.durations.length && video.intent !== 'edit') items.push(t('studio.params.seconds', { n: video.duration }))
    if (profile.audio) items.push(`${t('studio.params.audio')} ${t(video.audio ? 'studio.params.on' : 'studio.params.off')}`)
  }
  return items
}

/** 提交后短暂停用按钮，避免连点产生重复扣费 */
const cooling = ref(false)
function submit() {
  const spec = build()
  const { protocol, apiKey, keyId, userId, mode, model } = props
  if (!spec || !protocol || !apiKey || keyId === null || userId === null || props.blocker || missing.value || cooling.value) return
  cooling.value = true
  setTimeout(() => { cooling.value = false }, 1500)
  void startJob({ mode, protocol, model, keyId, userId, prompt: prompt.value.trim(), params: summary() }, spec, apiKey)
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
</script>
