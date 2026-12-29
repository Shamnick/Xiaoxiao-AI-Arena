<template>
  <fieldset>
    <legend class="input-label">{{ label }}</legend>
    <div class="flex flex-wrap gap-1.5">
      <button
        v-for="choice in choices"
        :key="String(choice.value)"
        type="button"
        class="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-400"
        :class="choice.value === modelValue
          ? 'border-primary-500 bg-primary-500/15 font-semibold text-primary-800 dark:border-primary-400 dark:text-primary-200'
          : 'border-gray-200 text-gray-600 hover:border-primary-400 dark:border-primary-400/20 dark:text-dark-200 dark:hover:border-primary-400/60'"
        :aria-pressed="choice.value === modelValue"
        @click="emit('update:modelValue', choice.value)"
      >
        <span v-if="choice.ratio" class="inline-block h-3.5 shrink-0 rounded-[3px] border border-current opacity-70" :style="ratioStyle(choice.ratio)" aria-hidden="true"></span>
        {{ choice.label }}
      </button>
    </div>
    <p v-if="hint" class="input-hint">{{ hint }}</p>
  </fieldset>
</template>

<script setup lang="ts" generic="T extends string | number | boolean">
interface Choice<V> { value: V; label: string; /** 画面比例，例如 16:9；用于按钮上的小图示 */ ratio?: string }
defineProps<{ label: string; modelValue: T; choices: Array<Choice<T>>; hint?: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: T] }>()

function ratioStyle(ratio: string) {
  return { aspectRatio: ratio.replace(':', ' / ') }
}
</script>
