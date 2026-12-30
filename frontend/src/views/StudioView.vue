<template>
  <div class="min-h-screen">
    <SiteHeader />
    <main class="mx-auto max-w-[96rem] px-4 pb-16 pt-6 sm:px-8 sm:pt-8">
      <div class="flex flex-wrap items-end justify-between gap-5">
        <div>
          <h1 class="text-neon w-fit text-3xl font-black sm:text-4xl">{{ t('studio.title') }}</h1>
          <p class="mt-2 text-gray-600 dark:text-dark-200">{{ t('studio.subtitle') }}</p>
        </div>
        <div class="flex flex-wrap rounded-2xl border border-gray-200 p-1 dark:border-primary-400/30" role="group" :aria-label="t('studio.modeLabel')">
          <button
            v-for="item in MODES"
            :key="item.mode"
            type="button"
            class="flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors xl:px-6 xl:text-base"
            :class="tab === item.mode ? 'bg-gradient-to-br from-primary-400 to-primary-300 text-dark-950' : 'text-gray-600 hover:text-gray-950 dark:text-dark-200 dark:hover:text-white'"
            :aria-pressed="tab === item.mode"
            @click="tab = item.mode"
          >
            <Icon :name="item.icon" size="sm" />{{ t(`studio.modes.${item.mode}`) }}
          </button>
        </div>
      </div>

      <CompareStudio
        v-if="tab === 'compare'"
        v-model:options="textOptions"
        class="mt-7"
        :user-id="userId"
        :keys="keys"
        :key-id="keyId"
        :loading-keys="loadingKeys"
        :keys-error="keysError"
        @reload-keys="loadWork()"
        @use="continueWith"
      />
      <div v-else class="mt-7 grid items-start gap-6 lg:grid-cols-[21rem_minmax(0,1fr)]">
        <aside class="card space-y-6 p-5 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto">
          <StudioSetup
            v-model:key-id="keyId"
            v-model:model="model"
            v-model:protocol="protocol"
            :is-authenticated="authStore.isAuthenticated"
            :keys="keys"
            :loading-keys="loadingKeys"
            :keys-error="keysError"
            :models="modeModels"
            :loading-models="loadingModels"
            :models-error="modelsError"
            :protocols="protocols"
            @reload-keys="loadWork"
          />
          <div ref="paramsEl" class="space-y-4 border-t border-gray-200 pt-5 empty:hidden dark:border-primary-400/20"></div>
          <details v-if="mode === 'text'" class="group border-t border-gray-200 pt-5 dark:border-primary-400/20" :open="wide">
            <summary class="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-gray-900 dark:text-white">
              {{ t('studio.params.title') }}<Icon name="chevronDown" size="sm" class="transition-transform group-open:rotate-180" />
            </summary>
            <StudioParams v-model:text="textOptions" class="mt-4" />
          </details>
          <StudioLibrary
            v-if="mode !== 'text'"
            :mode="libraryMode"
            :templates="templates"
            :jobs="mediaJobs"
            @apply="applyTemplate"
            @save="saveCurrentTemplate"
            @remove-template="removeTemplate"
            @reuse="applyWork"
            @remove-job="removeJobById"
          />
        </aside>

        <TextStudio v-if="mode === 'text'" :user-id="userId" :api-key="apiKey" :model="model" :protocol="textProtocol" :options="textOptions" :blocker="blocker" />
        <AudioStudio
          v-else-if="mode === 'audio'"
          v-model:options="audioOptions"
          v-model:prompt="prompts.audio"
          v-model:assets="audioAssets"
          :user-id="userId"
          :key-id="keyId"
          :api-key="apiKey"
          :model="model"
          :protocol="audioProtocol"
          :blocker="blocker"
          :params-target="paramsEl"
        />
        <MediaStudio
          v-else
          v-model:image-options="imageOptions"
          v-model:video-options="videoOptions"
          v-model:references="assets[mode]"
          v-model:mask="mask"
          v-model:prompt="prompts[mode]"
          :mode="mode"
          :user-id="userId"
          :key-id="keyId"
          :api-key="apiKey"
          :model="model"
          :protocol="mediaProtocol"
          :intents="intents"
          :profile="profile"
          :blocker="blocker"
          :params-target="paramsEl"
          @reuse="reuse"
        />
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import SiteHeader from '@/components/brand/SiteHeader.vue'
import Icon from '@/components/icons/Icon.vue'
import AudioStudio from '@/components/studio/AudioStudio.vue'
import CompareStudio from '@/components/studio/CompareStudio.vue'
import type { ReuseTarget } from '@/components/studio/JobCard.vue'
import MediaStudio from '@/components/studio/MediaStudio.vue'
import StudioParams from '@/components/studio/StudioParams.vue'
import StudioSetup from '@/components/studio/StudioSetup.vue'
import TextStudio from '@/components/studio/TextStudio.vue'
import StudioLibrary from '@/components/studio/StudioLibrary.vue'
import { useAuthStore } from '@/stores'
import { createAsset, readDataUrl } from '@/studio/assets'
import { defaultAudioOptions, defaultProtocol, IMAGE_CHOICES, imageFamily, MAX_IMAGE_REFERENCES, modelMode, protocolsFor, videoIntents } from '@/studio/capabilities'
import { mediaJobs, removeJob as removeMediaJob, restoreJobs } from '@/studio/mediaJobs'
import type { AudioOptions, AudioProtocol, ImageOptions, ImageProtocol, StudioAsset, StudioMode, StudioOutput, StudioProtocol, TextOptions, TextProtocol, VideoOptions, VideoProtocol } from '@/studio/types'
import { useStudioKeys } from '@/studio/useStudioKeys'
import { deleteTemplate, loadTemplates, saveTemplate, type StudioTemplate, type TemplateMode } from '@/studio/library'
import { markOnboardingTask } from '@/utils/onboardingTasks'
import { fitVideoAssets, fitVideoOptions, videoProfile } from '@/studio/videoProfiles'

const MODES = [
  { mode: 'text', icon: 'chat' },
  { mode: 'compare', icon: 'swap' },
  { mode: 'image', icon: 'sparkles' },
  { mode: 'video', icon: 'play' },
  { mode: 'audio', icon: 'mic' }
] as const

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const { keys, keyId, current, group, loadingKeys, keysError, models, loadingModels, modelsError, loadKeys } = useStudioKeys()

const wide = window.matchMedia('(min-width: 1024px)').matches
const paramsEl = ref<HTMLElement | null>(null)
type StudioTab = (typeof MODES)[number]['mode']
const isTab = (value: unknown): value is StudioTab => MODES.some((item) => item.mode === value)
const tab = ref<StudioTab>(isTab(route.query.mode) ? route.query.mode : 'text')
watch(tab, (value) => router.replace({ query: { mode: value } }))
watch(() => route.query.mode, (value) => { if (isTab(value)) tab.value = value })
/** 多模型对比也是对话，选模型、参数时按文本处理 */
const mode = computed<StudioMode>({ get: () => (tab.value === 'compare' ? 'text' : tab.value), set: (value) => { tab.value = value } })

const userId = computed(() => (authStore.isAuthenticated ? authStore.user?.id ?? null : null))
const apiKey = computed(() => current.value?.key ?? null)

async function loadWork(selectId?: number) {
  const id = userId.value
  if (id === null) return
  await loadKeys(selectId)
  // 密钥没读到时先不恢复，否则未完成的任务会被当成中断
  if (!keysError.value) await restoreJobs(id, (wanted) => keys.value.find((key) => key.id === wanted)?.key)
}
watch(userId, () => { void loadWork() }, { immediate: true })

// ---- 每种用途各记一个模型；格式随模型自动选择，也可以手动换
const picked = reactive<Record<StudioMode, string>>({ text: '', image: '', video: '', audio: '' })
if (typeof route.query.model === 'string') picked[mode.value] = route.query.model
watch(() => route.query.model, (value) => {
  if (typeof value === 'string' && value.trim()) picked[mode.value] = value
})
const modeModels = computed(() => models.value.filter((name) => modelMode(name) === mode.value))
const model = computed({ get: () => picked[mode.value], set: (value) => { picked[mode.value] = value ?? '' } })
watch([modeModels, mode], ([list]) => {
  if (list.length && !list.includes(model.value) && !(typeof route.query.model === 'string' && route.query.model === model.value)) model.value = list[0]
}, { immediate: true })

const protocols = computed(() => protocolsFor(mode.value, group.value, model.value))
const protocol = ref<StudioProtocol | null>(null)
watch([mode, group, model], () => { protocol.value = defaultProtocol(mode.value, group.value, model.value) }, { immediate: true })
const textProtocol = computed(() => protocol.value as TextProtocol | null)
const mediaProtocol = computed(() => protocol.value as ImageProtocol | VideoProtocol | null)
const audioProtocol = computed(() => protocol.value as AudioProtocol | null)
const intents = computed(() => videoIntents(protocol.value, group.value, model.value))
const family = computed(() => imageFamily(protocol.value, model.value))

const textOptions = ref<TextOptions>({ system: '', temperature: null, maxTokens: null })
const imageOptions = ref<ImageOptions>({ size: 'auto', aspect: 'auto', resolution: 'auto', quality: 'auto', background: 'auto', format: 'png', count: 1 })
const videoOptions = ref<VideoOptions>({ intent: 'text', aspect: '16:9', resolution: '720p', duration: 5, audio: true })
const audioOptions = ref<AudioOptions>(defaultAudioOptions())
/** 对比完选中一个模型，切到普通对话接着用 */
function continueWith(id: number | null, name: string) {
  keyId.value = id
  picked.text = name
  tab.value = 'text'
}
const blocker = computed(() => {
  if (!authStore.isAuthenticated) return t('studio.blockers.login')
  if (loadingKeys.value) return t('common.loading')
  if (!current.value) return t('studio.blockers.key')
  if (!protocol.value) return t(`studio.blockers.${mode.value}Platform`)
  if ((mode.value === 'image' || mode.value === 'video') && current.value.group?.allow_image_generation === false) return t('studio.blockers.permission')
  return model.value ? '' : t('studio.blockers.model')
})

const prompts = reactive({ image: '', video: '', audio: '' })
const assets = reactive<{ image: StudioAsset[]; video: StudioAsset[] }>({ image: [], video: [] })
const audioAssets = ref<StudioAsset[]>([])
const mask = ref<StudioAsset[]>([])
const videoReference = computed(() => videoOptions.value.intent === 'reference' && assets.video.some(({ kind }) => kind === 'video'))
const profile = computed(() => videoProfile(protocol.value, model.value, videoReference.value))
// 换到不支持当前选项或素材的模型时，退回可用的值
watch([family, profile, intents], () => {
  const { sizes, resolutions } = IMAGE_CHOICES
  const image = imageOptions.value
  if (sizes[family.value].length && !sizes[family.value].includes(image.size)) image.size = sizes[family.value][0]
  if (resolutions[family.value].length && !resolutions[family.value].includes(image.resolution)) image.resolution = 'auto'
  if (family.value === 'seedream') image.count = 1
  assets.image = assets.image.slice(0, MAX_IMAGE_REFERENCES[family.value])
  if (profile.value) videoOptions.value = fitVideoOptions(videoOptions.value, profile.value, intents.value)
}, { immediate: true })
watch([profile, () => videoOptions.value.intent], ([current, intent]) => {
  // 切到“文字生成”时先留着素材，换回来还能用
  if (current && intent !== 'text') assets.video = fitVideoAssets(assets.video, current.intents[intent])
}, { flush: 'sync' })

// ---- 灵感模板与作品库
const templates = ref<StudioTemplate[]>(loadTemplates())
const libraryMode = computed<TemplateMode>(() => (mode.value === 'text' ? 'image' : mode.value))

watch(mediaJobs, (jobs) => {
  if (jobs.some((job) => job.status === 'done')) markOnboardingTask('studio_created')
}, { immediate: true })

function applyTemplate(template: StudioTemplate) {
  mode.value = template.mode
  if (template.model) picked[template.mode] = template.model
  if (template.imageOptions) imageOptions.value = { ...imageOptions.value, ...template.imageOptions }
  if (template.videoOptions) videoOptions.value = { ...videoOptions.value, ...template.videoOptions }
  if (template.audioOptions) audioOptions.value = { ...audioOptions.value, ...template.audioOptions }
  if (template.mode === 'image' || template.mode === 'video') prompts[template.mode] = template.prompt
  else prompts.audio = template.prompt
}

function saveCurrentTemplate(name: string) {
  if (mode.value === 'text') return
  saveTemplate({
    mode: mode.value,
    name,
    prompt: prompts[mode.value],
    model: model.value || undefined,
    imageOptions: { ...imageOptions.value },
    videoOptions: { ...videoOptions.value },
    audioOptions: { ...audioOptions.value }
  })
  templates.value = loadTemplates()
}

function removeTemplate(id: string) {
  templates.value = deleteTemplate(id)
}

function applyWork(payload: { prompt: string; model: string }) {
  if (mode.value === 'text') return
  prompts[mode.value] = payload.prompt
  if (payload.model) picked[mode.value] = payload.model
}

function removeJobById(id: string) {
  const job = mediaJobs.value.find((item) => item.id === id)
  if (job) removeMediaJob(job)
}

/** 把生成结果接着用：当参考图、做成视频、编辑或延长视频 */
async function reuse(output: StudioOutput, target: ReuseTarget) {
  if (output.kind === 'text') return
  const url = output.blob ? await readDataUrl(output.blob) : output.url
  if (!url) return
  const asset = createAsset(output.kind, t(`studio.media.reuse.${target}`), url)
  if (target === 'reference') assets.image = [...assets.image, asset]
  else {
    mode.value = 'video'
    // 等视频模型和格式就绪再放素材；这个模型不支持时由页面提示
    await nextTick()
    const intent = target === 'animate' ? 'frames' : target
    if (intents.value.includes(intent)) videoOptions.value.intent = intent
    // 有的模型只收网址，结果还带着原网址时优先用它
    const remote = profile.value?.intents[intent]?.uploads.length === 0 && /^https?:/.test(output.url ?? '')
    assets.video = [remote ? { ...asset, url: output.url! } : asset]
  }
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
</script>
