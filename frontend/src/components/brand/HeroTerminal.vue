<template>
  <!-- 终端窗口：逐行打出一次请求的经过。内容是演示，状态栏写明，不冒充实时数据 -->
  <div class="terminal overflow-hidden rounded-2xl border border-primary-400/45">
    <div class="flex items-center gap-2 border-b border-primary-400/25 px-5 py-4">
      <img src="/logo.svg" alt="" class="h-6 w-6" />
      <span class="ml-1 truncate font-mono text-xs text-primary-300">{{ t('brandHome.terminal.title') }}</span>
    </div>
    <p class="sr-only">{{ lines.map((line) => line.text).join(' ') }}</p>
    <div class="h-[17.5rem] overflow-hidden px-5 py-5 font-mono text-[13px] leading-7 sm:h-[20rem] sm:text-sm sm:leading-8" aria-hidden="true">
      <p v-for="(line, index) in shown" :key="index" class="flex gap-3">
        <span class="text-neon-400">{{ line.prompt ? '$' : '›' }}</span>
        <span class="min-w-0 break-all" :class="line.tone">{{ line.text }}<i v-if="index === shown.length - 1" class="caret"></i></span>
      </p>
    </div>
    <div class="flex flex-wrap items-center justify-between gap-x-5 gap-y-1 border-t border-primary-400/25 px-5 py-3.5 text-xs">
      <span class="font-mono text-dark-200">OpenAI · Anthropic · Gemini</span>
      <span class="text-primary-300">{{ t('brandHome.terminal.note') }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{ baseUrl: string }>()
const { t } = useI18n()

const PLAIN = 'text-dark-100'
const lines = computed(() => [
  { prompt: true, tone: 'text-white', text: `curl ${props.baseUrl}/chat/completions` },
  { prompt: false, tone: PLAIN, text: t('brandHome.terminal.auth') },
  { prompt: false, tone: PLAIN, text: t('brandHome.terminal.pick') },
  { prompt: false, tone: 'text-amber-300', text: t('brandHome.terminal.fail') },
  { prompt: false, tone: 'text-primary-300', text: t('brandHome.terminal.retry') },
  { prompt: false, tone: 'text-emerald-300', text: t('brandHome.terminal.stream') },
  { prompt: false, tone: PLAIN, text: t('brandHome.terminal.bill') }
])

/** 已打出的总字数；一行打完后停顿几拍再换行 */
const LINE_PAUSE = 9
const LOOP_PAUSE = 110
const typed = ref(0)
const total = computed(() => lines.value.reduce((sum, line) => sum + line.text.length + LINE_PAUSE, 0))
const shown = computed(() => {
  let left = typed.value
  const result = []
  for (const line of lines.value) {
    if (left < 0) break
    result.push({ ...line, text: line.text.slice(0, left) })
    left -= line.text.length + LINE_PAUSE
  }
  return result
})

let timer = 0
onMounted(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    typed.value = total.value - 1
    return
  }
  timer = window.setInterval(() => {
    if (document.hidden) return
    typed.value = typed.value > total.value + LOOP_PAUSE ? 0 : typed.value + 1
  }, 38)
})
onBeforeUnmount(() => window.clearInterval(timer))
</script>

<style scoped>
.terminal {
  /* 不用毛玻璃：背后的光丝要看得清。只压暗文字所在的左侧 */
  background: linear-gradient(90deg, rgba(2, 6, 23, 0.74), rgba(2, 6, 23, 0.5) 45%, rgba(2, 6, 23, 0.12));
  box-shadow: 0 0 50px rgb(var(--c-primary-400) / 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.12);
  text-shadow: 0 0 8px #020617, 0 0 3px #020617;
}
.caret {
  display: inline-block;
  width: 0.55em;
  height: 1.1em;
  margin-left: 0.2em;
  vertical-align: -0.18em;
  background: rgb(var(--c-primary-400));
  animation: blink 1s steps(2) infinite;
}
@keyframes blink { 50% { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .caret { animation: none; } }
</style>
