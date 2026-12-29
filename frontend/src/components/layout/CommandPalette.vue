<template>
  <Teleport to="body">
    <transition name="palette">
      <div
        v-if="open"
        class="fixed inset-0 z-[80] flex items-start justify-center bg-dark-950/60 px-4 pt-[12vh] backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        :aria-label="t('features.command.placeholder')"
        @mousedown.self="close"
      >
        <div class="w-full max-w-xl overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl dark:border-primary-400/25 dark:bg-dark-900">
          <div class="flex items-center gap-3 border-b border-gray-100 px-4 dark:border-dark-700">
            <Icon name="search" size="sm" class="shrink-0 text-gray-400" />
            <input
              ref="inputRef"
              v-model="query"
              type="text"
              class="h-12 w-full bg-transparent text-sm text-gray-900 outline-none placeholder:text-gray-400 dark:text-white"
              :placeholder="t('features.command.placeholder')"
              :aria-label="t('features.command.placeholder')"
              @keydown.down.prevent="move(1)"
              @keydown.up.prevent="move(-1)"
              @keydown.enter.prevent="executeActive"
              @keydown.esc.prevent="close"
            />
            <kbd class="hidden shrink-0 rounded-md border border-gray-200 px-1.5 py-0.5 text-[11px] text-gray-400 dark:border-dark-700 sm:inline">Esc</kbd>
          </div>

          <div class="max-h-[60vh] overflow-y-auto p-2" role="listbox">
            <p v-if="!filtered.length" class="px-3 py-8 text-center text-sm text-gray-500 dark:text-dark-300">
              {{ t('features.command.empty') }}
            </p>
            <template v-for="section in visibleSections" :key="section.id">
              <p class="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-dark-400">
                {{ t(`features.command.sections.${section.id}`) }}
              </p>
              <button
                v-for="item in section.items"
                :key="item.command.id"
                type="button"
                role="option"
                :aria-selected="item.index === activeIndex"
                class="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors"
                :class="item.index === activeIndex ? 'bg-primary-500/10 text-gray-950 dark:bg-primary-400/15 dark:text-white' : 'text-gray-700 hover:bg-gray-100 dark:text-dark-100 dark:hover:bg-dark-800'"
                @mouseenter="activeIndex = item.index"
                @click="run(item.command)"
              >
                <Icon :name="item.command.icon" size="sm" class="shrink-0 text-primary-600 dark:text-primary-300" />
                <span class="min-w-0 flex-1 truncate">{{ item.command.label }}</span>
                <span v-if="item.command.hint" class="shrink-0 text-xs text-gray-400 dark:text-dark-400">{{ item.command.hint }}</span>
              </button>
            </template>
          </div>

          <div v-if="statusMessage" class="border-t border-gray-100 px-4 py-2 text-xs text-primary-700 dark:border-dark-700 dark:text-primary-300" role="status">
            {{ statusMessage }}
          </div>
        </div>
      </div>
    </transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Icon from '@/components/icons/Icon.vue'
import { setLocale } from '@/i18n'
import { useAuthStore, useOnboardingStore } from '@/stores'
import { ACCENT_TONES, appearancePrefs, setAccentTone, setReducedMotion } from '@/utils/appearance'
import { FeatureFlags, isFeatureFlagEnabled } from '@/utils/featureFlags'

type SectionId = 'navigate' | 'studio' | 'actions'
type IconName = 'home' | 'user' | 'grid' | 'sparkles' | 'key' | 'chartBar' | 'chat' | 'play' | 'mic' | 'terminal' | 'globe' | 'book' | 'sun' | 'cog' | 'shield' | 'users' | 'creditCard' | 'server' | 'refresh'

interface CommandItem {
  id: string
  section: SectionId
  label: string
  icon: IconName
  hint?: string
  run: () => void | Promise<void>
}

const { t, locale } = useI18n()
const router = useRouter()
const authStore = useAuthStore()
const onboardingStore = useOnboardingStore()

const open = ref(false)
const query = ref('')
const activeIndex = ref(0)
const inputRef = ref<HTMLInputElement | null>(null)
const statusMessage = ref('')
let statusTimer: ReturnType<typeof setTimeout> | null = null

function flashStatus(message: string) {
  statusMessage.value = message
  if (statusTimer) clearTimeout(statusTimer)
  statusTimer = setTimeout(() => { statusMessage.value = '' }, 1800)
}

function go(path: string) {
  void router.push(path)
}

function goStudio(mode: 'text' | 'image' | 'video' | 'audio') {
  void router.push({ path: '/studio', query: { mode } })
}

async function copyBaseUrl() {
  const url = `${window.location.origin}/v1`
  try {
    await navigator.clipboard.writeText(url)
    flashStatus(t('features.command.actions.copiedBaseUrl'))
  } catch {
    flashStatus(url)
  }
}

function toggleLocale() {
  void setLocale(locale.value === 'zh' ? 'en' : 'zh').then(() => window.location.reload())
}

function cycleAccent() {
  const index = ACCENT_TONES.indexOf(appearancePrefs.accent)
  setAccentTone(ACCENT_TONES[(index + 1) % ACCENT_TONES.length])
  flashStatus(t(`features.appearance.accents.${appearancePrefs.accent}`))
}

const commands = computed<CommandItem[]>(() => {
  const isAdmin = authStore.isAdmin
  const routes: Array<{ path: string; labelKey: string; icon: IconName; show?: () => boolean }> = isAdmin
    ? [
        { path: '/admin/dashboard', labelKey: 'nav.dashboard', icon: 'home' },
        { path: '/admin/ops', labelKey: 'nav.ops', icon: 'chartBar' },
        { path: '/admin/users', labelKey: 'nav.users', icon: 'users' },
        { path: '/admin/groups', labelKey: 'nav.groups', icon: 'grid' },
        { path: '/admin/accounts', labelKey: 'nav.accounts', icon: 'shield' },
        { path: '/admin/channels', labelKey: 'nav.channelManagement', icon: 'server' },
        { path: '/admin/subscriptions', labelKey: 'nav.subscriptions', icon: 'creditCard', show: () => isFeatureFlagEnabled(FeatureFlags.subscription) },
        { path: '/admin/settings', labelKey: 'nav.settings', icon: 'cog' },
        { path: '/dashboard', labelKey: 'nav.myAccount', icon: 'user' },
        { path: '/studio', labelKey: 'nav.studio', icon: 'sparkles' },
        { path: '/keys', labelKey: 'nav.apiKeys', icon: 'key' },
        { path: '/usage', labelKey: 'nav.usage', icon: 'chartBar' },
        { path: '/profile', labelKey: 'nav.profile', icon: 'user' },
        { path: '/about', labelKey: 'brandHome.about', icon: 'book' }
      ]
    : [
        { path: '/dashboard', labelKey: 'nav.dashboard', icon: 'home' },
        { path: '/studio', labelKey: 'nav.studio', icon: 'sparkles' },
        { path: '/model-plaza', labelKey: 'nav.modelPlaza', icon: 'grid', show: () => isFeatureFlagEnabled(FeatureFlags.modelPlaza) },
        { path: '/keys', labelKey: 'nav.apiKeys', icon: 'key' },
        { path: '/usage', labelKey: 'nav.usage', icon: 'chartBar' },
        { path: '/subscriptions', labelKey: 'nav.mySubscriptions', icon: 'creditCard', show: () => isFeatureFlagEnabled(FeatureFlags.subscription) },
        { path: '/profile', labelKey: 'nav.profile', icon: 'user' },
        { path: '/about', labelKey: 'brandHome.about', icon: 'book' }
      ]

  const navigateItems: CommandItem[] = routes
    .filter((item) => !item.show || item.show())
    .map((item) => ({
      id: `route:${item.path}`,
      section: 'navigate' as const,
      label: t(item.labelKey),
      icon: item.icon,
      hint: item.path,
      run: () => go(item.path)
    }))

  const studioItems: CommandItem[] = [
    { id: 'studio:text', section: 'studio', label: t('features.command.actions.studioText'), icon: 'chat', run: () => goStudio('text') },
    { id: 'studio:image', section: 'studio', label: t('features.command.actions.studioImage'), icon: 'sparkles', run: () => goStudio('image') },
    { id: 'studio:video', section: 'studio', label: t('features.command.actions.studioVideo'), icon: 'play', run: () => goStudio('video') },
    { id: 'studio:audio', section: 'studio', label: t('features.command.actions.studioAudio'), icon: 'mic', run: () => goStudio('audio') }
  ]

  const actionItems: CommandItem[] = [
    { id: 'action:copy-url', section: 'actions', label: t('features.command.actions.copyBaseUrl'), icon: 'terminal', run: copyBaseUrl },
    { id: 'action:locale', section: 'actions', label: t('features.command.actions.toggleLocale'), icon: 'globe', run: toggleLocale },
    {
      id: 'action:motion',
      section: 'actions',
      label: appearancePrefs.reducedMotion ? t('features.command.actions.reduceMotionOff') : t('features.command.actions.reduceMotionOn'),
      icon: 'sun',
      run: () => {
        setReducedMotion(!appearancePrefs.reducedMotion)
        flashStatus(t(`features.appearance.accents.${appearancePrefs.accent}`))
      }
    },
    { id: 'action:accent', section: 'actions', label: t('features.command.actions.cycleAccent'), icon: 'sparkles', hint: t(`features.appearance.accents.${appearancePrefs.accent}`), run: cycleAccent },
    { id: 'action:tour', section: 'actions', label: t('features.command.actions.replayTour'), icon: 'refresh', run: () => onboardingStore.replay() },
    { id: 'action:about', section: 'actions', label: t('features.command.actions.openAbout'), icon: 'book', run: () => go('/about') }
  ]

  return [...navigateItems, ...studioItems, ...actionItems]
})

const filtered = computed<CommandItem[]>(() => {
  const keyword = query.value.trim().toLowerCase()
  if (!keyword) return commands.value
  return commands.value.filter((item) =>
    item.label.toLowerCase().includes(keyword)
    || item.id.toLowerCase().includes(keyword)
    || (item.hint?.toLowerCase().includes(keyword) ?? false)
  )
})

const visibleSections = computed(() => {
  const sections: Array<{ id: SectionId; items: Array<{ command: CommandItem; index: number }> }> = []
  let index = 0
  for (const id of ['navigate', 'studio', 'actions'] as SectionId[]) {
    const items = filtered.value
      .filter((item) => item.section === id)
      .map((command) => ({ command, index: index++ }))
    if (items.length) sections.push({ id, items })
  }
  return sections
})

function move(delta: number) {
  const total = filtered.value.length
  if (!total) return
  activeIndex.value = (activeIndex.value + delta + total) % total
}

function executeActive() {
  const command = filtered.value[activeIndex.value] ?? filtered.value[0]
  if (command) void run(command)
}

async function run(command: CommandItem) {
  close()
  await command.run()
}

function close() {
  open.value = false
  query.value = ''
  activeIndex.value = 0
}

function toggle() {
  if (open.value) {
    close()
    return
  }
  open.value = true
  activeIndex.value = 0
  void nextTick(() => inputRef.value?.focus())
}

function onKeydown(event: KeyboardEvent) {
  if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    toggle()
  }
}

function onOpenEvent() {
  if (!open.value) toggle()
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('xiaoxiao:command-palette', onOpenEvent as EventListener)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('xiaoxiao:command-palette', onOpenEvent as EventListener)
  if (statusTimer) clearTimeout(statusTimer)
})

defineExpose({ open: toggle, close })
</script>

<style scoped>
.palette-enter-active,
.palette-leave-active {
  transition: opacity 0.16s ease;
}
.palette-enter-from,
.palette-leave-to {
  opacity: 0;
}
</style>
