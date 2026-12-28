<template>
  <div class="min-h-screen">
    <SiteHeader />
    <main class="mx-auto max-w-[96rem] px-4 pb-16 pt-6 sm:px-8 sm:pt-8">
      <div class="flex flex-wrap items-end justify-between gap-5">
        <div>
          <h1 class="text-neon w-fit text-3xl font-black sm:text-4xl">{{ t('studio.title') }}</h1>
          <p class="mt-2 text-gray-600 dark:text-dark-200">{{ t('studio.subtitle') }}</p>
        </div>
        <div class="flex rounded-2xl border border-gray-200 p-1 dark:border-primary-400/30" role="group" :aria-label="t('studio.modeLabel')">
          <button
            v-for="item in MODES"
            :key="item.mode"
            type="button"
            class="flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors sm:px-7 sm:text-base"
            :class="mode === item.mode ? 'bg-gradient-to-br from-primary-400 to-primary-300 text-dark-950' : 'text-gray-600 hover:text-gray-950 dark:text-dark-200 dark:hover:text-white'"
            :aria-pressed="mode === item.mode"
            @click="mode = item.mode"
          >
            <Icon :name="item.icon" size="sm" />{{ t(`studio.modes.${item.mode}`) }}
          </button>
        </div>
      </div>

      <div class="mt-7 grid items-start gap-6 lg:grid-cols-[21rem_minmax(0,1fr)]">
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
          <details class="group border-t border-gray-200 pt-5 dark:border-primary-400/20" :open="wide">
            <summary class="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-gray-900 dark:text-white">
              {{ t('studio.params.title') }}<Icon name="chevronDown" size="sm" class="transition-transform group-open:rotate-180" />
            </summary>
            <StudioParams v-model:text="textOptions" v-model:image="imageOptions" v-model:video="videoOptions" class="mt-4" :mode="mode" :protocol="protocol" :family="family" />
          </details>
        </aside>

        <TextStudio v-if="mode === 'text'" :user-id="userId" :api-key="apiKey" :model="model" :protocol="textProtocol" :options="textOptions" :blocker="blocker" />
        <MediaStudio
          v-else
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
          :image-options="imageOptions"
          :intents="intents"
          :blocker="blocker"
          @reuse="reuse"
        />
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import SiteHeader from '@/components/brand/SiteHeader.vue'
import Icon from '@/components/icons/Icon.vue'
import type { ReuseTarget } from '@/components/studio/JobCard.vue'
import MediaStudio from '@/components/studio/MediaStudio.vue'
import StudioParams from '@/components/studio/StudioParams.vue'
import StudioSetup from '@/components/studio/StudioSetup.vue'
import TextStudio from '@/components/studio/TextStudio.vue'
import { useAuthStore } from '@/stores'
import { createAsset, readDataUrl } from '@/studio/assets'
import { defaultProtocol, IMAGE_CHOICES, imageFamily, modelMode, protocolsFor, videoIntents, VIDEO_CHOICES } from '@/studio/capabilities'
import { restoreJobs } from '@/studio/mediaJobs'
import type { ImageOptions, ImageProtocol, StudioAsset, StudioMode, StudioOutput, StudioProtocol, TextOptions, TextProtocol, VideoOptions, VideoProtocol } from '@/studio/types'
import { useStudioKeys } from '@/studio/useStudioKeys'

const MODES = [
  { mode: 'text', icon: 'chat' },
  { mode: 'image', icon: 'sparkles' },
  { mode: 'video', icon: 'play' }
] as const

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const { keys, keyId, current, group, loadingKeys, keysError, models, loadingModels, modelsError, loadKeys } = useStudioKeys()

const wide = window.matchMedia('(min-width: 1024px)').matches
const isMode = (value: unknown): value is StudioMode => MODES.some((item) => item.mode === value)
const mode = ref<StudioMode>(isMode(route.query.mode) ? route.query.mode : 'text')
watch(mode, (value) => router.replace({ query: { mode: value } }))
watch(() => route.query.mode, (value) => { if (isMode(value)) mode.value = value })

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
const picked = reactive<Record<StudioMode, string>>({ text: '', image: '', video: '' })
if (typeof route.query.model === 'string') picked[mode.value] = route.query.model
const modeModels = computed(() => models.value.filter((name) => modelMode(name) === mode.value))
const model = computed({ get: () => picked[mode.value], set: (value) => { picked[mode.value] = value ?? '' } })
watch([modeModels, mode], ([list]) => {
  if (list.length && !list.includes(model.value) && !(typeof route.query.model === 'string' && route.query.model === model.value)) model.value = list[0]
}, { immediate: true })

const protocols = computed(() => protocolsFor(mode.value, group.value))
const protocol = ref<StudioProtocol | null>(null)
watch([mode, group, model], () => { protocol.value = defaultProtocol(mode.value, group.value, model.value) }, { immediate: true })
const textProtocol = computed(() => protocol.value as TextProtocol | null)
const mediaProtocol = computed(() => protocol.value as ImageProtocol | VideoProtocol | null)
const intents = computed(() => videoIntents(protocol.value, group.value))
const family = computed(() => imageFamily(protocol.value, model.value))

const textOptions = ref<TextOptions>({ system: '', temperature: null, maxTokens: null })
const imageOptions = ref<ImageOptions>({ size: 'auto', aspect: 'auto', resolution: 'auto', quality: 'auto', background: 'auto', format: 'png', count: 1 })
const videoOptions = ref<VideoOptions>({ intent: 'text', aspect: '16:9', resolution: '720p', duration: 5, audio: true })
// 换到不支持当前选项的格式时退回可用的值
watch([protocol, family, intents], () => {
  const resolutions = IMAGE_CHOICES.resolutions[family.value]
  if (resolutions.length && !resolutions.includes(imageOptions.value.resolution)) imageOptions.value.resolution = 'auto'
  if (protocol.value !== 'seedance' && protocol.value !== 'grok-video') return
  const choices = VIDEO_CHOICES[protocol.value]
  if (!intents.value.includes(videoOptions.value.intent)) videoOptions.value.intent = 'text'
  if (!choices.aspects.includes(videoOptions.value.aspect)) videoOptions.value.aspect = '16:9'
})

const blocker = computed(() => {
  if (!authStore.isAuthenticated) return t('studio.blockers.login')
  if (loadingKeys.value) return t('common.loading')
  if (!current.value) return t('studio.blockers.key')
  if (!protocol.value) return t(`studio.blockers.${mode.value}Platform`)
  if (mode.value !== 'text' && current.value.group?.allow_image_generation === false) return t('studio.blockers.permission')
  return model.value ? '' : t('studio.blockers.model')
})

const prompts = reactive({ image: '', video: '' })
const assets = reactive<{ image: StudioAsset[]; video: StudioAsset[] }>({ image: [], video: [] })
const mask = ref<StudioAsset[]>([])
// 换用途时素材类型不同，不能沿用
watch(() => videoOptions.value.intent, (intent, previous) => {
  const video = (value: string) => value === 'edit' || value === 'extend'
  if (video(intent) !== video(previous)) assets.video = []
  else if (intent === 'frames') assets.video = assets.video.filter((asset) => asset.kind === 'image').slice(0, protocol.value === 'seedance' ? 2 : 1)
}, { flush: 'sync' })

/** 把生成结果接着用：当参考图、做成视频、编辑或延长视频 */
async function reuse(output: StudioOutput, target: ReuseTarget) {
  const url = output.blob ? await readDataUrl(output.blob) : output.url
  if (!url) return
  const asset = createAsset(output.kind, t(`studio.media.reuse.${target}`), url)
  if (target === 'reference') assets.image = [...assets.image, asset]
  else {
    videoOptions.value.intent = target === 'animate' ? 'frames' : target
    assets.video = [asset]
    mode.value = 'video'
  }
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
</script>
