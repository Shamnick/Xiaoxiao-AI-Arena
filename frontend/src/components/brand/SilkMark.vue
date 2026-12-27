<template>
  <!-- 光丝「小」：三笔各由数百根光丝织成，亮点沿笔画流动。纯装饰，不支持 WebGL 时退回静态字形。 -->
  <div ref="host" class="relative" aria-hidden="true">
    <canvas v-show="supported" ref="canvas" class="absolute inset-0 h-full w-full"></canvas>
    <XiaoMark v-if="!supported" class="absolute inset-0 m-auto h-1/2 w-1/2 text-primary-400" />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import XiaoMark from './XiaoMark.vue'
import { createSilkScene, type Placement, type SilkScene } from './silkScene'

const props = withDefaults(defineProps<{
  /** 亮点流速倍率 */
  flow?: number
  intensity?: number
  /** 字形中心（-1~1）与半高（相对画布半高） */
  placement?: Placement
  /** 竖屏画布使用的位置 */
  narrowPlacement?: Placement
}>(), {
  flow: 1,
  intensity: 1,
  placement: () => ({ x: 0, y: 0, scale: 0.6 })
})

const host = ref<HTMLElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
const supported = ref(true)
let scene: SilkScene | null = null

onMounted(() => {
  if (host.value && canvas.value && typeof ResizeObserver !== 'undefined' && typeof WebGL2RenderingContext !== 'undefined') {
    scene = createSilkScene(canvas.value, {
      area: host.value.parentElement ?? host.value,
      update(state, aspect) {
        state.placeFrom = (aspect < 1.4 && props.narrowPlacement) || props.placement
        state.flow = props.flow
        state.intensity = props.intensity
      },
      onLost: () => { supported.value = false }
    })
  }
  supported.value = scene !== null
})
onBeforeUnmount(() => scene?.dispose())
</script>
