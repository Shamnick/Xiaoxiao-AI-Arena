<template>
  <!-- 登录后各页面共用的背景：粒子网络加右下角一段光环。放在根组件里，切换页面时不重建 -->
  <div class="nebula pointer-events-none fixed inset-0 -z-10" aria-hidden="true">
    <canvas v-show="supported" ref="canvas" class="h-full w-full"></canvas>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { createSilkScene, SHAPE, type SilkScene } from './silkScene'

const canvas = ref<HTMLCanvasElement | null>(null)
const supported = ref(true)
let scene: SilkScene | null = null

onMounted(() => {
  if (canvas.value && typeof ResizeObserver !== 'undefined' && typeof WebGL2RenderingContext !== 'undefined') {
    scene = createSilkScene(canvas.value, {
      area: window,
      economy: true,
      update(state, aspect) {
        state.from = SHAPE.ring
        state.to = SHAPE.ring
        state.placeFrom = aspect < 1.2 ? { x: 0.9, y: -0.75, scale: 0.42 } : { x: 0.98, y: -0.72, scale: 0.72 }
        state.ringTilt = 0.95
        state.flow = 0.6
        state.intensity = 0.42
        state.network.intensity = 0.55
        state.network.place = { x: 0.1, y: 0, scale: Math.max(1.05, aspect * 0.62) }
      },
      onLost: () => { supported.value = false }
    })
  }
  supported.value = scene !== null
})
onBeforeUnmount(() => scene?.dispose())
</script>
