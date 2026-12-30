<template>
  <!-- 霓虹卡片：光斑跟随指针，卡片朝指针方向微微倾斜 -->
  <article ref="card" class="neon-card relative h-full rounded-2xl border border-primary-400/30 bg-dark-950/45 p-6 sm:p-7" @pointermove="follow" @pointerleave="reset">
    <slot />
  </article>
</template>

<script setup lang="ts">
import { ref } from 'vue'

const MAX_TILT = 7
const card = ref<HTMLElement | null>(null)

function follow(event: PointerEvent) {
  if (event.pointerType === 'touch' || !card.value) return
  const box = card.value.getBoundingClientRect()
  const x = (event.clientX - box.left) / box.width
  const y = (event.clientY - box.top) / box.height
  const { style } = card.value
  style.setProperty('--x', `${x * 100}%`)
  style.setProperty('--y', `${y * 100}%`)
  style.setProperty('--tilt-x', `${(0.5 - y) * MAX_TILT}deg`)
  style.setProperty('--tilt-y', `${(x - 0.5) * MAX_TILT}deg`)
}
function reset() {
  card.value?.style.setProperty('--tilt-x', '0deg')
  card.value?.style.setProperty('--tilt-y', '0deg')
}
</script>

<style scoped>
.neon-card {
  transform: perspective(900px) rotateX(var(--tilt-x, 0deg)) rotateY(var(--tilt-y, 0deg));
  transition: transform 0.25s ease-out, border-color 0.25s, box-shadow 0.25s;
}
.neon-card::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: radial-gradient(22rem circle at var(--x, 50%) var(--y, 0%), rgb(var(--c-primary-400) / 0.17), rgb(var(--c-neon-500) / 0.08) 45%, transparent 70%);
  opacity: 0;
  transition: opacity 0.3s;
  pointer-events: none;
}
.neon-card:hover {
  border-color: rgb(var(--c-primary-400) / 0.6);
  box-shadow: 0 0 44px rgb(var(--c-primary-400) / 0.18);
}
.neon-card:hover::before { opacity: 1; }
.neon-card > :slotted(*) { position: relative; }
@media (prefers-reduced-motion: reduce) {
  .neon-card { transform: none; transition: none; }
}
</style>
