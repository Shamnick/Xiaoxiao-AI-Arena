<template>
  <!-- 光丝「小」：三笔各由数百根光丝织成，亮点沿笔画流动。纯装饰，不支持 WebGL 时退回静态字形。 -->
  <div ref="host" class="relative" aria-hidden="true">
    <canvas v-show="supported" ref="canvas" class="absolute inset-0 h-full w-full"></canvas>
    <XiaoMark v-if="!supported" :active="active" class="absolute inset-0 m-auto h-1/2 w-1/2 text-primary-400" />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import XiaoMark from './XiaoMark.vue'
import { buildSilkGeometry, FLOATS_PER_VERTEX } from './silkGeometry'

interface Placement { x: number; y: number; scale: number }

const props = withDefaults(defineProps<{
  /** 点亮第几笔（0 起）；不传则整字同色 */
  active?: number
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

const VERTEX = `
attribute vec2 aPosition; attribute vec2 aNormal; attribute vec4 aFiber;
uniform vec2 uCenter; uniform vec2 uScale; uniform vec3 uActive; uniform vec4 uPointer;
uniform float uTime; uniform float uPhase; uniform float uFocus; uniform float uIntensity;
varying vec3 vColor;
void main() {
  float s = aFiber.x; float lane = aFiber.y; float seed = aFiber.z; float stroke = aFiber.w;
  float outside = max(max(-s, s - 1.0), 0.0);
  float inside = 1.0 - smoothstep(0.0, 0.35, outside);
  float width = 0.15 - 0.035 * smoothstep(0.0, 0.25, outside) + pow(outside, 1.6) * 0.8;
  float sway = sin(s * 2.6 + uTime * 0.45 + seed * 6.283) * 0.6 + sin(s * 5.1 - uTime * 0.31 + lane * 4.0) * 0.4;
  float loose = 1.0 - uFocus;
  float offset = lane * width * (1.0 + loose * 7.0) + sway * (0.012 + outside * 0.16 + loose * 0.5);
  vec2 p = aPosition + aNormal * offset;
  vec2 away = p - uPointer.xy;
  p += normalize(away + 0.0001) * exp(-dot(away, away) * 7.0) * 0.16 * uPointer.z;
  gl_Position = vec4(p * uScale + uCenter, 0.0, 1.0);

  float on = stroke < 0.5 ? uActive.x : (stroke < 1.5 ? uActive.y : uActive.z);
  float any = max(uActive.x, max(uActive.y, uActive.z));
  float packet = pow(fract(s * 0.42 - uPhase * (0.7 + seed * 0.6) + seed * 7.0), 34.0);
  vec3 violet = mix(vec3(0.36, 0.20, 0.92), vec3(0.72, 0.62, 1.0), seed);
  vec3 amber = mix(vec3(0.96, 0.58, 0.08), vec3(1.0, 0.84, 0.42), seed);
  vec3 color = mix(violet, amber, on);
  float light = mix(0.055, 0.20, inside) * exp(-outside * 0.95);
  light *= mix(1.0, mix(0.32, 1.25, on), any);
  vColor = (color * light + amber * packet * (0.16 + inside * 0.5) * exp(-outside * 0.6)) * uIntensity * mix(0.35, 1.0, uFocus);
}`

const FRAGMENT = `
precision mediump float; varying vec3 vColor;
void main() { gl_FragColor = vec4(vColor, max(vColor.r, max(vColor.g, vColor.b))); }`

const host = ref<HTMLElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
const supported = ref(true)
let dispose: (() => void) | null = null

function createProgram(gl: WebGLRenderingContext): WebGLProgram | null {
  const program = gl.createProgram()
  if (!program) return null
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null
}

function start(element: HTMLElement, surface: HTMLCanvasElement): (() => void) | null {
  const gl = surface.getContext('webgl', { alpha: true, antialias: true, powerPreference: 'low-power' })
  const program = gl && createProgram(gl)
  if (!gl || !program) return null

  const compact = window.innerWidth < 768
  const { vertices, segments } = buildSilkGeometry(compact ? 260 : 460)
  const buffer = gl.createBuffer()
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
  let pointerOffset = 0
  for (const [name, size] of [['aPosition', 2], ['aNormal', 2], ['aFiber', 4]] as const) {
    const location = gl.getAttribLocation(program, name)
    gl.enableVertexAttribArray(location)
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, FLOATS_PER_VERTEX * 4, pointerOffset * 4)
    pointerOffset += size
  }
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE)
  const uniform = (name: string) => gl.getUniformLocation(program, name)
  const u = {
    center: uniform('uCenter'), scale: uniform('uScale'), active: uniform('uActive'), pointer: uniform('uPointer'),
    time: uniform('uTime'), phase: uniform('uPhase'), focus: uniform('uFocus'), intensity: uniform('uIntensity')
  }

  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const activeLevels = [0, 0, 0]
  const pointer = { x: 9, y: 9, tx: 9, ty: 9, force: 0, target: 0 }
  let time = 0
  let phase = 0
  let focus = still ? 1 : 0
  let last = 0
  let frame = 0
  let visible = true

  const placement = () => {
    const narrow = surface.width < surface.height * 1.25
    return (narrow && props.narrowPlacement) || props.placement
  }

  const resize = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, compact ? 1.5 : 2)
    surface.width = Math.max(1, Math.round(element.clientWidth * ratio))
    surface.height = Math.max(1, Math.round(element.clientHeight * ratio))
    gl.viewport(0, 0, surface.width, surface.height)
    if (still || !visible) draw(0)
  }

  function draw(delta: number) {
    const ease = (rate: number) => (still ? 1 : 1 - Math.exp(-delta * rate))
    time += delta
    phase += delta * 0.16 * props.flow
    focus += (1 - focus) * ease(1.7)
    pointer.x += (pointer.tx - pointer.x) * ease(9)
    pointer.y += (pointer.ty - pointer.y) * ease(9)
    pointer.force += (pointer.target - pointer.force) * ease(4)
    activeLevels.forEach((level, index) => {
      activeLevels[index] = level + ((props.active === index ? 1 : 0) - level) * ease(5)
    })
    const { x, y, scale } = placement()
    gl!.clear(gl!.COLOR_BUFFER_BIT)
    gl!.uniform2f(u.center, x, y)
    gl!.uniform2f(u.scale, (scale * surface.height) / surface.width, scale)
    gl!.uniform3f(u.active, activeLevels[0], activeLevels[1], activeLevels[2])
    gl!.uniform4f(u.pointer, pointer.x, pointer.y, pointer.force, 0)
    gl!.uniform1f(u.time, time)
    gl!.uniform1f(u.phase, phase)
    gl!.uniform1f(u.focus, focus)
    // 字形越小丝线越密，叠加后会过曝，按实际高度压低亮度
    gl!.uniform1f(u.intensity, props.intensity * Math.min(1, (scale * element.clientHeight) / 520))
    gl!.drawArrays(gl!.LINES, 0, segments * 2)
  }

  const loop = (now: number) => {
    draw(last ? Math.min((now - last) / 1000, 0.05) : 0.016)
    last = now
    frame = requestAnimationFrame(loop)
  }
  const play = () => {
    cancelAnimationFrame(frame)
    last = 0
    if (still) draw(0)
    else if (visible && !document.hidden) frame = requestAnimationFrame(loop)
  }

  const onMove = (event: PointerEvent) => {
    const box = element.getBoundingClientRect()
    const { x, y, scale } = placement()
    const clipX = ((event.clientX - box.left) / box.width) * 2 - 1
    const clipY = 1 - ((event.clientY - box.top) / box.height) * 2
    pointer.tx = ((clipX - x) * box.width) / (scale * box.height)
    pointer.ty = (clipY - y) / scale
    if (pointer.target === 0 && pointer.force < 0.05) {
      pointer.x = pointer.tx
      pointer.y = pointer.ty
    }
    pointer.target = 1
  }
  const onLeave = () => { pointer.target = 0 }
  const onLost = (event: Event) => {
    event.preventDefault()
    cancelAnimationFrame(frame)
    supported.value = false
  }

  const sizeObserver = new ResizeObserver(resize)
  sizeObserver.observe(element)
  const viewObserver = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    play()
  })
  viewObserver.observe(element)
  // 光丝上方常叠着文字，因此在父级区域上监听指针
  const area = element.parentElement ?? element
  if (!still) {
    area.addEventListener('pointermove', onMove)
    area.addEventListener('pointerleave', onLeave)
  }
  document.addEventListener('visibilitychange', play)
  surface.addEventListener('webglcontextlost', onLost)
  resize()
  play()

  return () => {
    cancelAnimationFrame(frame)
    sizeObserver.disconnect()
    viewObserver.disconnect()
    area.removeEventListener('pointermove', onMove)
    area.removeEventListener('pointerleave', onLeave)
    document.removeEventListener('visibilitychange', play)
    surface.removeEventListener('webglcontextlost', onLost)
    gl.deleteBuffer(buffer)
    gl.deleteProgram(program)
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}

onMounted(() => {
  if (host.value && canvas.value && typeof ResizeObserver !== 'undefined' && typeof WebGLRenderingContext !== 'undefined') {
    dispose = start(host.value, canvas.value)
  }
  supported.value = dispose !== null
})
onBeforeUnmount(() => dispose?.())
</script>
