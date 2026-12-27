<template>
  <!-- 光丝结：三股光丝编成一个环，缓慢转动。纯装饰，不支持 WebGL 时退回静态图形。 -->
  <div ref="host" class="relative" aria-hidden="true">
    <canvas v-show="supported" ref="canvas" class="absolute inset-0 h-full w-full"></canvas>
    <KnotMark v-if="!supported" class="absolute inset-0 m-auto h-1/2 w-1/2 text-primary-400" />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import KnotMark from './KnotMark.vue'
import { createSilkScene, type Placement, type SilkScene } from './silkScene'

const props = withDefaults(defineProps<{
  /** 亮点流速倍率 */
  flow?: number
  intensity?: number
  /** 背景粒子网络的亮度 */
  network?: number
  /** 图形中心（-1~1）与半高（相对画布半高） */
  placement?: Placement
  /** 竖屏画布使用的位置 */
  narrowPlacement?: Placement
}>(), {
  flow: 1,
  intensity: 1,
  network: 0.7,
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
        state.network.intensity = props.network
        state.network.place = { x: state.placeFrom.x * 0.6, y: 0, scale: Math.max(1, aspect * 0.5) * (canvas.value!.clientHeight < 480 ? 1.8 : 1) }
      },
      onLost: () => { supported.value = false }
    })
  }
  supported.value = scene !== null
})
onBeforeUnmount(() => scene?.dispose())
</script>
