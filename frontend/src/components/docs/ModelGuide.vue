<template>
  <div class="card grid grid-cols-1 gap-6 p-5 xl:grid-cols-2">
    <div class="min-w-0 space-y-5">
      <ChoiceRow v-model="familyId" :label="t('apiDocs.guide.family')" :choices="families.map((item) => ({ value: item.id, label: item.name }))" />
      <ChoiceRow v-if="protocols.length > 1" v-model="protocol" :label="t('apiDocs.guide.format')" :choices="protocols.map((value) => ({ value, label: t(`studio.protocols.${value}.name`) }))" />
      <ChoiceRow v-model="intent" :label="t('studio.video.intent')" :choices="intents.map((value) => ({ value, label: t(mode === 'video' || value === 'text' ? `studio.video.intents.${value}.name` : 'apiDocs.guide.edit') }))" />
      <p v-if="family.note" class="text-sm text-gray-600 dark:text-dark-200">{{ pick(family.note) }}</p>
      <dl class="divide-y divide-gray-200 text-sm dark:divide-primary-400/15">
        <div v-for="fact in facts" :key="fact.label" class="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-[7rem_1fr] sm:gap-4">
          <dt class="font-semibold text-gray-900 dark:text-white">{{ fact.label }}</dt>
          <dd class="min-w-0 break-words text-gray-600 dark:text-dark-200">{{ fact.value }}</dd>
        </div>
      </dl>
    </div>
    <div class="min-w-0 space-y-3">
      <CodeSample :spec="localizeSpec(spec, locale)" />
      <p class="text-sm text-gray-600 dark:text-dark-200">{{ t('apiDocs.guide.hint') }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ChoiceRow from '@/components/studio/ChoiceRow.vue'
import CodeSample from '@/components/studio/CodeSample.vue'
import { familiesOf } from '@/docs/modelFamilies'
import { imageSample, localizeSpec, PHOTO, protocolForDoc, REMOTE_PHOTO, videoSample } from '@/docs/samples'
import type { Localized } from '@/docs/types'
import { IMAGE_CHOICES, imageFamily, MAX_IMAGE_REFERENCES } from '@/studio/capabilities'
import type { ImageProtocol, StudioProtocol, VideoIntent, VideoProtocol } from '@/studio/types'
import { videoProfile } from '@/studio/videoProfiles'

const props = defineProps<{ mode: 'image' | 'video' }>()
const { t, locale } = useI18n()
const pick = (text: Localized) => (locale.value === 'zh' ? text.zh : text.en)

const families = familiesOf(props.mode)
const familyId = ref(families[0].id)
const family = computed(() => families.find(({ id }) => id === familyId.value) ?? families[0])

/** 异步出图和修改视频另有小节，参数与同步接口相同 */
const protocols = computed(() => family.value.docs.map(protocolForDoc).filter((value): value is StudioProtocol => Boolean(value) && value !== 'images-async'))
const protocol = ref<StudioProtocol>(protocols.value[0])
watch(protocols, (list) => { if (!list.includes(protocol.value)) protocol.value = list[0] })
const activeProtocol = computed(() => (protocols.value.includes(protocol.value) ? protocol.value : protocols.value[0]))

const profile = computed(() => (props.mode === 'video' ? videoProfile(activeProtocol.value, family.value.sample) : null))
const intents = computed<VideoIntent[]>(() => (profile.value ? Object.keys(profile.value.intents) as VideoIntent[] : ['text', 'reference']))
const intent = ref<VideoIntent>('text')
watch(intents, (list) => { if (!list.includes(intent.value)) intent.value = list[0] }, { immediate: true })
const activeIntent = computed(() => (intents.value.includes(intent.value) ? intent.value : intents.value[0]))

const spec = computed(() => {
  const { sample } = family.value
  if (props.mode === 'video') return videoSample(activeProtocol.value as VideoProtocol, sample, activeIntent.value)
  // Grok 改图只收 JSON，示例用网址更清楚
  const photo = imageFamily(activeProtocol.value, sample) === 'grok' ? REMOTE_PHOTO : PHOTO
  return imageSample(activeProtocol.value as ImageProtocol, sample, activeIntent.value === 'text' ? [] : [photo], imageOptions.value)
})

const imageOptions = computed(() => {
  const kind = imageFamily(activeProtocol.value, family.value.sample)
  const sizes = IMAGE_CHOICES.sizes[kind]
  return { size: sizes.find((size) => size !== 'auto') ?? 'auto', resolution: IMAGE_CHOICES.resolutions[kind].find((value) => value !== 'auto') ?? 'auto' }
})

const list = (values: Array<string | number>) => values.filter((value) => value !== 'auto').join(locale.value === 'zh' ? '、' : ', ')
const facts = computed(() => {
  const rows: Array<{ label: string; value: string }> = [{ label: t('apiDocs.finder.pattern'), value: family.value.pattern }]
  const add = (label: string, value: string) => { if (value) rows.push({ label, value }) }
  if (profile.value) {
    const { aspects, resolutions, durations, audio, intents: rules } = profile.value
    const rule = rules[activeIntent.value]
    add(t('studio.params.aspect'), list(aspects))
    add(t('studio.params.resolution'), list(resolutions))
    add(t('studio.params.duration'), t('studio.params.seconds', { n: list(durations) }))
    add(t('apiDocs.guide.sound'), t(audio ? 'apiDocs.guide.soundOn' : 'apiDocs.guide.soundOff'))
    if (rule?.max) {
      const kinds = list(rule.kinds.map((kind) => t(`studio.assets.kinds.${kind}`)))
      const uploads = rule.uploads.length === rule.kinds.length
        ? t('apiDocs.guide.anyUrl')
        : rule.uploads.length ? t('apiDocs.guide.someUrl', { kinds: list(rule.uploads.map((kind) => t(`studio.assets.kinds.${kind}`))) }) : t('apiDocs.guide.publicUrl')
      add(t('apiDocs.guide.assets'), t('apiDocs.guide.assetsValue', { kinds, min: rule.min, max: rule.max, uploads }))
    }
    return rows
  }
  const kind = imageFamily(activeProtocol.value, family.value.sample)
  add(t('studio.params.size'), list(IMAGE_CHOICES.sizes[kind]))
  if (IMAGE_CHOICES.resolutions[kind].length) {
    add(t('studio.params.aspect'), list(IMAGE_CHOICES.aspects))
    add(t('studio.params.resolution'), list(IMAGE_CHOICES.resolutions[kind]))
  }
  if (kind === 'gpt') {
    add(t('studio.params.quality'), list(IMAGE_CHOICES.qualities))
    add(t('studio.params.background'), list(IMAGE_CHOICES.backgrounds))
    add(t('studio.params.format'), list(IMAGE_CHOICES.formats))
  }
  add(t('apiDocs.guide.references'), t('apiDocs.guide.referencesValue', { n: MAX_IMAGE_REFERENCES[kind] }))
  return rows
})
</script>
