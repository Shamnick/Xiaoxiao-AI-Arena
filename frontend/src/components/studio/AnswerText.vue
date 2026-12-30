<template>
  <div class="answer" v-html="html" @click="onAnswerClick"></div>
</template>

<script setup lang="ts">
/** 把模型回答的 Markdown 渲染成安全的网页内容；对话和多模型对比共用 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Marked } from 'marked'
import DOMPurify from 'dompurify'
import { useClipboard } from '@/composables/useClipboard'

const props = defineProps<{ text: string }>()
const { t } = useI18n()
const { copyToClipboard } = useClipboard()

const markdown = new Marked({ gfm: true, breaks: true })
/** 给代码块标上语言和“点击复制”提示，样式靠这些属性区分 */
function render(text: string) {
  const html = markdown.parse(text) as string
  const decorated = html.replace(
    /<pre><code(?: class="language-([^"]+)")?>/g,
    (_, lang?: string) => `<pre data-lang="${lang ?? ''}" title="${t('studio.text.copyCode')}"><code>`
  )
  return DOMPurify.sanitize(decorated)
}
/** 点代码块直接复制里面的代码 */
function onAnswerClick(event: MouseEvent) {
  const pre = (event.target as HTMLElement | null)?.closest('pre')
  if (pre) void copyToClipboard(pre.textContent ?? '')
}
const html = computed(() => render(props.text))
</script>

<style scoped>
.answer { @apply break-words text-[0.95rem] leading-7 text-gray-800 dark:text-dark-50; }
.answer :deep(> :first-child) { @apply mt-0; }
.answer :deep(> :last-child) { @apply mb-0; }
.answer :deep(p) { @apply my-3; }
.answer :deep(ul), .answer :deep(ol) { @apply my-3 space-y-1.5 pl-6; }
.answer :deep(ul) { @apply list-disc; }
.answer :deep(ol) { @apply list-decimal; }
.answer :deep(li) { @apply pl-1 marker:text-primary-500 dark:marker:text-primary-300; }
.answer :deep(li > ul), .answer :deep(li > ol) { @apply my-1.5; }
.answer :deep(li > p) { @apply my-1.5; }
.answer :deep(strong) { @apply font-semibold text-gray-950 dark:text-white; }
.answer :deep(h1) { @apply mb-3 mt-7 border-b border-gray-200 pb-2 text-2xl font-bold text-gray-950 dark:border-primary-400/20 dark:text-white; }
.answer :deep(h2) { @apply mb-2.5 mt-6 text-xl font-bold text-gray-950 dark:text-white; }
.answer :deep(h3) { @apply mb-2 mt-5 text-lg font-semibold text-gray-950 dark:text-white; }
.answer :deep(h4) { @apply mb-1.5 mt-4 font-semibold text-gray-950 dark:text-white; }
.answer :deep(a) { @apply font-medium text-primary-700 underline decoration-primary-400/50 underline-offset-2 hover:decoration-primary-500 dark:text-primary-300; }
.answer :deep(code) { @apply rounded-md bg-gray-100 px-1.5 py-0.5 font-mono text-[0.86em] text-primary-800 dark:bg-primary-400/10 dark:text-primary-200; }
.answer :deep(pre) { @apply relative my-4 cursor-copy overflow-x-auto rounded-2xl border border-gray-200 bg-[#0b1020] p-4 pt-9 text-[0.85rem] leading-6 text-dark-50 shadow-inner dark:border-primary-400/20; }
.answer :deep(pre)::before { @apply absolute left-4 top-2.5 font-mono text-[10px] uppercase tracking-widest text-primary-300/80; content: attr(data-lang); }
.answer :deep(pre[data-lang=''])::before { content: 'code'; }
.answer :deep(pre code) { @apply bg-transparent p-0 font-mono text-inherit; }
.answer :deep(table) { @apply my-4 block w-full overflow-x-auto border-collapse text-sm; }
.answer :deep(th), .answer :deep(td) { @apply border border-gray-200 px-3 py-2 text-left align-top dark:border-primary-400/20; }
.answer :deep(th) { @apply bg-gray-50 font-semibold dark:bg-primary-400/10; }
.answer :deep(tbody tr:nth-child(even) td) { @apply bg-gray-50/60 dark:bg-primary-400/5; }
.answer :deep(blockquote) { @apply my-4 border-l-2 border-primary-400/70 bg-primary-400/5 py-1 pl-4 pr-2 text-gray-700 dark:text-dark-100; }
.answer :deep(blockquote > :first-child) { @apply mt-1; }
.answer :deep(blockquote > :last-child) { @apply mb-1; }
.answer :deep(hr) { @apply my-6 border-gray-200 dark:border-primary-400/20; }
.answer :deep(img) { @apply my-3 max-h-[28rem] rounded-xl border border-gray-200 dark:border-primary-400/20; }
.answer :deep(input[type='checkbox']) { @apply mr-2 align-middle accent-primary-500; }
.answer :deep(li:has(> input[type='checkbox'])) { @apply -ml-5 list-none; }
</style>
