<template>
  <div class="space-y-5">
    <template v-if="mode === 'text'">
      <label class="block">
        <span class="input-label">{{ t('studio.params.system') }}</span>
        <textarea v-model="text.system" rows="3" class="input" :placeholder="t('studio.params.systemPlaceholder')"></textarea>
      </label>
      <div class="grid grid-cols-2 gap-3">
        <label class="block">
          <span class="input-label">{{ t('studio.params.temperature') }}</span>
          <input :value="text.temperature ?? ''" type="number" min="0" max="2" step="0.1" class="input" :placeholder="t('studio.params.default')" @input="text.temperature = number($event)" />
        </label>
        <label class="block">
          <span class="input-label">{{ t('studio.params.maxTokens') }}</span>
          <input :value="text.maxTokens ?? ''" type="number" min="1" step="1" class="input" :placeholder="t('studio.params.default')" @input="text.maxTokens = number($event)" />
        </label>
      </div>
    </template>

    <template v-else-if="mode === 'image'">
      <template v-if="IMAGE_CHOICES.sizes[family].length">
        <ChoiceRow v-model="image.size" :label="t('studio.params.size')" :choices="plain(IMAGE_CHOICES.sizes[family])" :hint="t('studio.params.sizeHint')" />
        <template v-if="family === 'gpt'">
          <ChoiceRow v-model="image.quality" :label="t('studio.params.quality')" :choices="named('qualities', IMAGE_CHOICES.qualities)" />
          <ChoiceRow v-model="image.background" :label="t('studio.params.background')" :choices="named('backgrounds', IMAGE_CHOICES.backgrounds)" />
          <ChoiceRow v-model="image.format" :label="t('studio.params.format')" :choices="IMAGE_CHOICES.formats.map((value) => ({ value, label: value.toUpperCase() }))" />
        </template>
      </template>
      <template v-else>
        <ChoiceRow v-model="image.aspect" :label="t('studio.params.aspect')" :choices="plain(IMAGE_CHOICES.aspects)" />
        <ChoiceRow v-model="image.resolution" :label="t('studio.params.resolution')" :choices="plain(IMAGE_CHOICES.resolutions[family])" />
      </template>
      <ChoiceRow v-if="family !== 'seedream' && (protocol === 'images' || protocol === 'images-async')" v-model="image.count" :label="t('studio.params.count')" :choices="[1, 2, 3, 4].map((value) => ({ value, label: String(value) }))" />
    </template>

    <template v-else-if="profile">
      <ChoiceRow v-if="profile.aspects.length && !fromVideo && (video.intent !== 'frames' || profile.frameAspect)" v-model="video.aspect" :label="t('studio.params.aspect')" :choices="plain(profile.aspects)" />
      <ChoiceRow v-if="profile.resolutions.length && !(fromVideo && protocol === 'grok-video')" v-model="video.resolution" :label="t('studio.params.resolution')" :choices="plain(profile.resolutions)" />
      <ChoiceRow v-if="video.intent !== 'edit'" v-model="video.duration" :label="t('studio.params.duration')" :choices="profile.durations.map((value) => ({ value, label: t('studio.params.seconds', { n: value }) }))" />
      <ChoiceRow v-if="profile.audio" v-model="video.audio" :label="t('studio.params.audio')" :choices="[{ value: true, label: t('studio.params.on') }, { value: false, label: t('studio.params.off') }]" />
      <p class="input-hint">{{ t('studio.params.videoHint') }}</p>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { IMAGE_CHOICES, type ImageFamily } from '@/studio/capabilities'
import type { VideoProfile } from '@/studio/videoProfiles'
import type { ImageOptions, StudioMode, StudioProtocol, TextOptions, VideoOptions } from '@/studio/types'
import ChoiceRow from './ChoiceRow.vue'

defineProps<{ mode: StudioMode; protocol: StudioProtocol | null; family: ImageFamily; profile: VideoProfile | null }>()
const text = defineModel<TextOptions>('text', { required: true })
const image = defineModel<ImageOptions>('image', { required: true })
const video = defineModel<VideoOptions>('video', { required: true })
const { t } = useI18n()

/** 编辑和延长沿用原视频的画面 */
const fromVideo = computed(() => video.value.intent === 'edit' || video.value.intent === 'extend')
const AUTO = ['auto', 'adaptive']
const plain = (values: string[]) => values.map((value) => ({ value, label: AUTO.includes(value) ? t('studio.params.auto') : value.replace('x', '×') }))
const named = (group: string, values: string[]) => values.map((value) => ({ value, label: value === 'auto' ? t('studio.params.auto') : t(`studio.params.${group}.${value}`) }))
function number(event: Event) {
  const value = (event.target as HTMLInputElement).valueAsNumber
  return Number.isFinite(value) ? value : null
}
</script>
