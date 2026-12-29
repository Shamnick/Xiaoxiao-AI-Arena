<template>
  <section class="space-y-6" :aria-label="t('studio.modes.audio')">
    <form class="card space-y-4 p-5 sm:p-6" @submit.prevent="submit">
      <template v-if="kind === 'speech'">
        <div class="relative">
          <textarea v-model="prompt" rows="5" class="input resize-y pb-8 text-base" :placeholder="t('studio.audio.speech.placeholder')" :aria-label="t('studio.audio.speech.placeholder')" @keydown.enter="onEnter"></textarea>
          <span class="pointer-events-none absolute bottom-2.5 right-3 text-xs tabular-nums text-gray-400 dark:text-dark-300">{{ t('studio.audio.chars', { n: prompt.length }) }}</span>
        </div>
        <div class="space-y-4 rounded-xl border border-gray-200/80 bg-gray-50/50 p-4 dark:border-primary-400/15 dark:bg-dark-950/30">
          <ChoiceRow v-model="voiceChoice" :label="t('studio.params.voice')" :choices="voiceChoices" :hint="t('studio.params.voiceHint')" />
          <label v-if="!presetVoice" class="block">
            <span class="input-label">{{ t('studio.params.voiceId') }}</span>
            <input :value="custom" type="text" class="input" :placeholder="t('studio.params.voiceIdPlaceholder')" spellcheck="false" autocomplete="off" @input="onCustom" />
          </label>
          <div class="grid gap-4 sm:grid-cols-2">
            <ChoiceRow v-model="options.format" :label="t('studio.params.outputFormat')" :choices="formatChoices" />
            <ChoiceRow v-model="options.speed" :label="t('studio.params.speed')" :choices="speedChoices" />
          </div>
        </div>
      </template>

      <template v-else-if="kind === 'transcription'">
        <AssetPicker v-model="assets" :label="t('studio.audio.transcription.label')" :hint="t('studio.audio.transcription.hint')" :max="1" :kinds="['audio']" :uploads="['audio']" />
        <div class="rounded-xl border border-gray-200/80 bg-gray-50/50 p-4 dark:border-primary-400/15 dark:bg-dark-950/30">
          <ChoiceRow v-model="options.language" :label="t('studio.params.language')" :choices="languageChoices" />
        </div>
      </template>

      <template v-else>
        <textarea v-model="prompt" rows="4" class="input text-base" :placeholder="t('studio.audio.music.placeholder')" :aria-label="t('studio.audio.music.placeholder')" @keydown.enter="onEnter"></textarea>
        <div class="space-y-4 rounded-xl border border-gray-200/80 bg-gray-50/50 p-4 dark:border-primary-400/15 dark:bg-dark-950/30">
          <ChoiceRow v-model="options.instrumental" :label="t('studio.params.instrumental')" :choices="[{ value: false, label: t('studio.params.off') }, { value: true, label: t('studio.params.on') }]" :hint="t('studio.params.instrumentalHint')" />
          <label v-show="!options.instrumental" class="block">
            <span class="input-label">{{ t('studio.params.lyrics') }}</span>
            <textarea v-model="options.lyrics" rows="3" class="input" :placeholder="t('studio.params.lyricsPlaceholder')"></textarea>
          </label>
        </div>
      </template>

      <div class="flex flex-wrap items-center justify-between gap-3">
        <button type="button" class="btn btn-secondary btn-sm" :disabled="!protocol || !model" @click="codeSpec = build()"><Icon name="terminal" size="sm" />{{ t('studio.code.open') }}</button>
        <button type="submit" class="btn btn-neon-hot !px-8" :disabled="Boolean(blocker || missing) || cooling">
          <Icon name="sparkles" size="sm" />{{ t(`studio.audio.${kind}.submit`) }}
        </button>
      </div>
      <p v-if="blocker || missing" class="text-sm text-amber-700 dark:text-amber-300">{{ blocker || missing }}</p>
    </form>

    <JobGallery :jobs="shown" :editable="false" @prompt="prompt = $event">
      <template #empty>
        <StudioWelcome class="card" :title="t(`studio.audio.${kind}.empty`)" :desc="t(`studio.audio.${kind}.emptyDesc`)" :examples="examples" @pick="prompt = $event" />
      </template>
    </JobGallery>

    <CodeDialog :spec="codeSpec" @close="codeSpec = null" />
  </section>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '@/components/icons/Icon.vue'
import { AUDIO_FORMATS, AUDIO_LANGUAGES, AUDIO_SPEEDS, AUDIO_VOICES } from '@/studio/capabilities'
import { mediaJobs, startJob } from '@/studio/mediaJobs'
import { buildAudioRequest } from '@/studio/requests'
import type { AudioOptions, AudioProtocol, RequestSpec, StudioAsset } from '@/studio/types'
import AssetPicker from './AssetPicker.vue'
import ChoiceRow from './ChoiceRow.vue'
import CodeDialog from './CodeDialog.vue'
import JobGallery from './JobGallery.vue'
import StudioWelcome from './StudioWelcome.vue'

const props = defineProps<{
  userId: number | null
  keyId: number | null
  apiKey: string | null
  model: string
  protocol: AudioProtocol | null
  blocker: string
}>()
const options = defineModel<AudioOptions>('options', { required: true })
const prompt = defineModel<string>('prompt', { required: true })
const assets = defineModel<StudioAsset[]>('assets', { required: true })
const { t } = useI18n()

const kind = computed<AudioProtocol>(() => props.protocol ?? 'speech')
const examples = computed(() => (kind.value === 'transcription' ? [] : [1, 2, 3].map((n) => t(`studio.audio.${kind.value}.examples.${n}`))))

// ---- 音色：三个预置音色，也可以填 ElevenLabs 的音色编号
const presetVoice = computed(() => AUDIO_VOICES.find((voice) => voice.id === options.value.voice))
const custom = ref(presetVoice.value ? '' : options.value.voice)
const voiceChoices = computed(() => [
  ...AUDIO_VOICES.map((voice) => ({ value: voice.id as string, label: t(`studio.audio.voices.${voice.key}`) })),
  { value: '', label: t('studio.params.voiceCustom') }
])
const voiceChoice = computed({
  get: () => (presetVoice.value ? presetVoice.value.id : ''),
  set: (value: string) => { options.value.voice = value || custom.value }
})
function onCustom(event: Event) {
  custom.value = (event.target as HTMLInputElement).value.trim()
  options.value.voice = custom.value
}
const formatChoices = AUDIO_FORMATS.map((value) => ({ value: value as AudioOptions['format'], label: value.toUpperCase() }))
const speedChoices = AUDIO_SPEEDS.map((value) => ({ value, label: `${value}×` }))
const languageChoices = AUDIO_LANGUAGES.map((value) => ({ value, label: t(`studio.audio.languages.${value}`) }))

const missing = computed(() => {
  if (kind.value === 'speech') {
    if (!prompt.value.trim()) return t('studio.media.needPrompt')
    if (!options.value.voice.trim()) return t('studio.audio.speech.needVoice')
    return ''
  }
  if (kind.value === 'transcription') return assets.value.length ? '' : t('studio.audio.transcription.needAsset')
  return prompt.value.trim() ? '' : t('studio.media.needPrompt')
})
const shown = computed(() => mediaJobs.value.filter((job) => job.mode === 'audio' && job.userId === props.userId))

function build(): RequestSpec | null {
  const { protocol, model } = props
  if (!protocol) return null
  return buildAudioRequest(protocol, {
    model,
    prompt: prompt.value.trim(),
    options: options.value,
    asset: protocol === 'transcription' ? assets.value[0] ?? null : null
  })
}

/** 作品卡片上显示这次用到的参数 */
function summary(): string[] {
  const current = options.value
  const items: string[] = []
  if (kind.value === 'speech') {
    const voice = presetVoice.value ? presetVoice.value.name : current.voice
    items.push(t('studio.audio.paramVoice', { name: voice }), t('studio.audio.paramFormat', { format: current.format.toUpperCase() }))
    if (current.speed !== 1) items.push(t('studio.audio.paramSpeed', { speed: current.speed }))
  } else if (kind.value === 'transcription') {
    if (current.language !== 'auto') items.push(t('studio.audio.paramLanguage', { language: t(`studio.audio.languages.${current.language}`) }))
  } else if (current.instrumental) {
    items.push(t('studio.audio.paramInstrumental'))
  } else if (current.lyrics.trim()) {
    items.push(t('studio.audio.paramLyrics'))
  }
  return items
}

/** 提交后短暂停用按钮，避免连点产生重复扣费 */
const cooling = ref(false)
function submit() {
  const spec = build()
  const { protocol, apiKey, keyId, userId, model } = props
  if (!spec || !protocol || !apiKey || keyId === null || userId === null || props.blocker || missing.value || cooling.value) return
  cooling.value = true
  setTimeout(() => { cooling.value = false }, 1500)
  const text = kind.value === 'transcription' ? assets.value[0]?.name ?? '' : prompt.value.trim()
  void startJob({ mode: 'audio', protocol, model, keyId, userId, prompt: text, params: summary() }, spec, apiKey)
}
function onEnter(event: KeyboardEvent) {
  if (!(event.metaKey || event.ctrlKey) || event.isComposing) return
  event.preventDefault()
  submit()
}

const codeSpec = shallowRef<RequestSpec | null>(null)
</script>
