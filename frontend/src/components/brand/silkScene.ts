/**
 * 光丝场景：同一束光丝可以是三股编成的结、流向账号的数据流，或一圈光环，并能在形态之间过渡。
 * 坐标约定：屏幕空间以画布中心为原点，纵向 -1~1，横向乘以宽高比，因此各方向比例一致。
 */
import { buildSilkGeometry, FLOATS_PER_VERTEX } from './silkGeometry'
import { buildNetworkGeometry, NODE_FLOATS } from './networkGeometry'

export const SHAPE = { knot: 0, route: 1, ring: 2 } as const
export type Shape = (typeof SHAPE)[keyof typeof SHAPE]

/** 中心（NDC，-1~1）与半高（相对画布半高） */
export interface Placement { x: number; y: number; scale: number }

export interface SilkState {
  from: Shape
  to: Shape
  /** from → to 的过渡进度 */
  mix: number
  placeFrom: Placement
  placeTo: Placement
  /** 三股各自是否点亮为亮青色 */
  active: [number, number, number]
  /** 数据流：起点、终点横坐标、三个终点纵坐标（均为 NDC），以及当前接收请求的序号（-1 表示没有） */
  route: { x: number; y: number; endX: number; ends: [number, number, number]; online: [boolean, boolean, boolean]; target: number }
  ringTilt: number
  flow: number
  intensity: number
  /** 背景粒子网络：亮度（0 为不画）、中心、半高和随滚动增加的转角 */
  network: { intensity: number; place: Placement; turn: number }
}

export interface SilkScene {
  invalidate: () => void
  /** 从视口坐标处激起一圈涟漪 */
  shock: (clientX: number, clientY: number) => void
  dispose: () => void
}

const VERTEX = `#version 300 es
in vec3 aFiber; in vec2 aDisc;
uniform float uAspect; uniform float uTime; uniform float uPhase; uniform float uFocus; uniform float uIntensity;
uniform float uFrom; uniform float uTo; uniform float uMix; uniform float uTilt;
uniform vec4 uPlaceFrom; uniform vec4 uPlaceTo; uniform vec2 uRotation; uniform vec3 uActive;
uniform vec3 uPointer; uniform vec4 uShock;
uniform vec4 uRoute; uniform vec3 uRouteEnds; uniform vec3 uRouteOnline;
out vec3 vColor;
// 光丝在管壁上的左右位置（-1~1），用来区分受光面与背光面
float gSide = 0.0;

const float EYE = 4.0;
const float TURN = 6.2831853;
// 三叶结第一个下穿点的参数；其余两个各隔三分之一圈
const float UNDER = 0.27053;
// 依次为：冷色、中间色、点缀色、高亮的暗端与亮端，随主题色调变化
uniform vec3 uTone[5];

vec2 project(vec3 p, vec4 place, out float depth) {
  float k = EYE / max(EYE - p.z, 1.1);
  depth = clamp(0.5 + p.z * 0.7, 0.0, 1.0);
  return p.xy * k * place.z + vec2(place.x * uAspect, place.y);
}
float pick(vec3 v, float i) { return i < 0.5 ? v.x : (i < 1.5 ? v.y : v.z); }

// 每种形态返回 xy = 屏幕位置，z = 亮度，w = 点亮比例
vec3 knotAt(float a) {
  return vec3(sin(a) + 2.0 * sin(2.0 * a), 2.0 * cos(2.0 * a) - cos(a), -1.15 * sin(3.0 * a)) / 3.0;
}

vec4 knotShape(vec4 place) {
  float t = aFiber.x; float seed = aFiber.y; float strand = aFiber.z;
  float loose = 1.0 - uFocus;
  // 每股从一个下穿点到下一个，两端略微重叠，接头藏在上方那股的下面
  float a = UNDER + (strand + mix(-0.05, 1.05, t)) * TURN / 3.0;
  vec3 center = knotAt(a);
  vec3 along = normalize(knotAt(a + 0.02) - knotAt(a - 0.02));
  vec3 across = normalize(vec3(-along.y, along.x, 0.0));
  vec3 outward = cross(along, across);
  float twist = a * 2.0 - uTime * 0.25;
  vec2 disc = vec2(aDisc.x * cos(twist) - aDisc.y * sin(twist), aDisc.x * sin(twist) + aDisc.y * cos(twist));
  float stray = pow(fract(seed * 17.0), 9.0);
  float width = 0.165 + stray * 0.16 + loose * 1.4;
  float sway = sin(a * 3.0 + uTime * 0.5 + seed * TURN) * (0.008 + stray * 0.05 + loose * 0.3);
  vec3 p = center + across * (disc.x * width + sway) + outward * disc.y * width;

  float spin = uTime * 0.09 + loose * 1.8; float cz = cos(spin); float sz = sin(spin);
  p.xy = mat2(cz, sz, -sz, cz) * p.xy;
  float cy = cos(uRotation.x); float sy = sin(uRotation.x);
  p = vec3(p.x * cy + p.z * sy, p.y, p.z * cy - p.x * sy);
  float cx = cos(uRotation.y); float sx = sin(uRotation.y);
  p = vec3(p.x, p.y * cx - p.z * sx, p.z * cx + p.y * sx);
  // 光固定在左上方，结转动时受光面随之移动
  vec2 facing = mat2(cz, sz, -sz, cz) * across.xy;
  gSide = disc.x * dot(facing, vec2(0.72, -0.69)) - disc.y * 0.3;

  float depth; vec2 at = project(p, place, depth);
  // 叠加混合没有遮挡，用变暗表现从下方穿过
  float gap = (fract((a - UNDER) * 3.0 / TURN + 0.5) - 0.5) * TURN / 3.0;
  float cover = 1.0 - 0.93 * exp(-pow(gap / 0.2, 4.0)) * uFocus;
  float any = max(uActive.x, max(uActive.y, uActive.z));
  float on = pick(uActive, strand);
  float light = 0.19 * cover * mix(0.55, 1.45, depth) * mix(1.0, 0.4, stray);
  light *= smoothstep(0.0, 0.05, t) * smoothstep(1.0, 0.95, t);
  light *= mix(1.0, mix(0.28, 1.1, on), any) * mix(0.25, 1.0, uFocus);
  return vec4(at, light * place.w, on);
}

vec4 routeShape() {
  float t = aFiber.x; float seed = aFiber.y;
  bool traffic = seed < 0.62;
  float own = pick(uRouteEnds, aFiber.z); float online = pick(uRouteOnline, aFiber.z);
  float endY = traffic ? uRoute.w : own;
  vec2 a = vec2(uRoute.x * uAspect, uRoute.y);
  vec2 d = vec2(uRoute.z * uAspect, endY);
  float reach = (d.x - a.x);
  vec2 b = vec2(a.x + reach * 0.55, a.y); vec2 c = vec2(d.x - reach * 0.42, d.y);
  float m = 1.0 - t;
  vec2 p = m*m*m*a + 3.0*m*m*t*b + 3.0*m*t*t*c + t*t*t*d;
  vec2 v = 3.0*m*m*(b-a) + 6.0*m*t*(c-b) + 3.0*t*t*(d-c);
  vec2 n = normalize(vec2(-v.y, v.x) + 0.00001);
  float twist = t * 5.0 - uTime * 0.5;
  float ring = aDisc.x * cos(twist) - aDisc.y * sin(twist);
  float width = traffic ? mix(0.26, 0.055, smoothstep(0.0, 0.62, t)) : mix(0.30, 0.018, smoothstep(0.0, 0.7, t));
  gSide = ring;
  width *= min(1.0, reach * 0.9);
  float fray = traffic ? 0.0 : (1.0 - online) * smoothstep(0.45, 0.9, t) * 0.10;
  p += n * (ring * width + sin(t * 9.0 + uTime * 0.9 + seed * 6.283) * (0.008 + fray));
  float light = traffic ? 0.075 : mix(0.02, 0.07, online);
  light *= mix(0.35, 1.0, smoothstep(0.0, 0.6, t));
  if (traffic) light *= max(uRouteOnline.x, max(uRouteOnline.y, uRouteOnline.z));
  if (!traffic) light *= 1.0 - (1.0 - online) * smoothstep(0.55, 0.85, t);
  return vec4(p, light, traffic ? smoothstep(0.35, 0.95, t) * 0.9 : 0.0);
}

vec4 ringShape(vec4 place) {
  float t = aFiber.x; float seed = aFiber.y;
  float a = (t * 0.85 + seed) * 6.2832 + uTime * (0.10 + 0.05 * sin(seed * 31.0));
  float twist = a * 3.0 + uTime * 0.35;
  float wide = 0.20 + 0.16 * pow(fract(seed * 17.0), 6.0) + 0.05 * sin(a * 2.0 + uTime * 0.4);
  float u = (aDisc.x * cos(twist) - aDisc.y * sin(twist)) * wide;
  float v = (aDisc.x * sin(twist) + aDisc.y * cos(twist)) * wide;
  // 光从左上方来：按管壁朝向连续变化，环上不会出现接缝
  gSide = (u * (cos(a) + sin(a)) * 0.8 - v * 0.5) / wide;
  vec3 p = vec3((1.5 + u) * cos(a), v, (1.5 + u) * sin(a));
  float tilt = uTilt + uRotation.y * 0.5; float cx = cos(tilt); float sx = sin(tilt);
  p = vec3(p.x, p.y * cx - p.z * sx, p.z * cx + p.y * sx);
  float roll = uRotation.x * 0.25; p.xy = mat2(cos(roll), sin(roll), -sin(roll), cos(roll)) * p.xy;
  float depth; vec2 at = project(p, place, depth);
  float light = 0.105 * sin(t * 3.1416) * mix(0.35, 1.7, depth);
  return vec4(at, light * place.w, 0.12 * depth);
}

vec4 shape(float kind, vec4 place) {
  if (kind < 0.5) return knotShape(place);
  if (kind < 1.5) return routeShape();
  return ringShape(place);
}

void main() {
  float t = aFiber.x; float seed = aFiber.y;
  vec4 r = shape(uFrom, uPlaceFrom);
  float side = gSide;
  if (uMix > 0.0) {
    float wait = seed * 0.25 + t * 0.2;
    float m = smoothstep(wait, wait + 0.55, uMix);
    vec4 next = shape(uTo, uPlaceTo);
    float swirl = m * (1.0 - m);
    r = mix(r, next, m);
    side = mix(side, gSide, m);
    r.xy += vec2(sin(t * 7.0 + seed * 12.0 + uTime), cos(t * 5.0 + seed * 20.0 - uTime)) * swirl * 0.42;
    r.z *= 1.0 - swirl * 1.6;
  }

  vec2 away = r.xy - uPointer.xy;
  float near = exp(-dot(away, away) * 16.0) * uPointer.z;
  r.xy += normalize(away + 0.0001) * near * 0.11;

  vec2 wave = r.xy - uShock.xy;
  float distance = length(wave);
  float front = exp(-pow((distance - uShock.z) * 7.0, 2.0)) * uShock.w;
  r.xy += wave / max(distance, 0.001) * front * 0.16;

  gl_Position = vec4(r.x / uAspect, r.y, 0.0, 1.0);

  // 左侧迎光偏玫瑰色，右侧背光偏蓝；少数光丝特别亮，形成丝绸般的高光
  float lit = exp(-pow((side + 0.42) * 2.6, 2.0));
  float gloss = pow(fract(seed * 91.7), 9.0);
  vec3 cool = mix(uTone[1], uTone[0], smoothstep(-0.25, 0.85, side + (fract(seed * 3.7) - 0.5) * 0.5));
  cool = mix(cool, uTone[2], lit * 0.5);
  r.z *= 0.42 + lit * 1.15 + gloss * 3.2;
  vec3 hot = mix(uTone[3], uTone[4], seed);
  float packet = pow(fract(t * 2.4 - uPhase * (0.7 + seed * 0.6) + seed * 7.0), 30.0);
  vec3 color = mix(cool, hot, r.w) * r.z;
  color += mix(vec3(1.0, 0.72, 1.0), hot, 0.6) * packet * r.z * 3.4;
  color += mix(cool, vec3(1.0), 0.5) * r.z * (front * 5.0 + near * 1.6);
  vColor = color * uIntensity;
}`

const FRAGMENT = `#version 300 es
precision highp float; in vec3 vColor; out vec4 outColor;
void main() { outColor = vec4(vColor, max(vColor.r, max(vColor.g, vColor.b))); }`

// 粒子网络与光丝画进同一张缓冲，因此共用光晕、指针和涟漪
const NETWORK_VERTEX = `#version 300 es
in vec4 aNode; in float aEnd;
uniform float uAspect; uniform float uTime; uniform float uIntensity; uniform float uPoint;
uniform vec3 uTone[2]; uniform vec3 uPlace; uniform vec2 uTurn; uniform vec3 uPointer; uniform vec4 uShock;
out vec3 vColor; out float vEnd; out float vSeed;
void main() {
  vec3 p = aNode.xyz + 0.035 * sin(uTime * 0.6 + aNode.www * vec3(40.0, 61.0, 83.0));
  float cy = cos(uTurn.x); float sy = sin(uTurn.x);
  p = vec3(p.x * cy + p.z * sy, p.y, p.z * cy - p.x * sy);
  float cx = cos(uTurn.y); float sx = sin(uTurn.y);
  p = vec3(p.x, p.y * cx - p.z * sx, p.z * cx + p.y * sx);
  float depth = clamp(0.5 + p.z * 0.42, 0.0, 1.0);
  vec2 at = p.xy * (3.4 / (3.4 - p.z)) * uPlace.z + vec2(uPlace.x * uAspect, uPlace.y);

  vec2 away = at - uPointer.xy;
  float near = exp(-dot(away, away) * 9.0) * uPointer.z;
  vec2 wave = at - uShock.xy;
  float front = exp(-pow((length(wave) - uShock.z) * 5.0, 2.0)) * uShock.w;
  at += normalize(wave + 0.0001) * front * 0.05;

  gl_Position = vec4(at.x / uAspect, at.y, 0.0, 1.0);
  gl_PointSize = uPoint * mix(0.6, 1.5, depth) * (1.0 + near * 0.9 + front);
  vec3 hue = fract(aNode.w * 13.7) > 0.78 ? uTone[1] : uTone[0];
  vColor = mix(hue, vec3(1.0), 0.25 * near) * mix(0.16, 1.0, depth) * (1.0 + near * 5.0 + front * 7.0) * uIntensity;
  vEnd = aEnd; vSeed = aNode.w;
}`

const NETWORK_FRAGMENT = `#version 300 es
precision highp float;
in vec3 vColor; in float vEnd; in float vSeed; out vec4 outColor;
uniform bool uDots; uniform float uTime;
void main() {
  float light;
  if (uDots) {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    light = smoothstep(0.42, 0.18, r) * 1.7 + pow(max(0.0, 1.0 - r), 3.0) * 0.5;
  } else {
    light = 0.17 + 1.5 * pow(max(0.0, 1.0 - abs(vEnd - fract(uTime * 0.22 + vSeed * 0.4) * 1.6 + 0.3) * 7.0), 2.0) * step(0.55, fract(vSeed * 29.0));
  }
  outColor = vec4(vColor * light, 1.0);
}`

const SCREEN_VERTEX = `#version 300 es
out vec2 vUv;
void main() { vUv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(vUv * 2.0 - 1.0, 0.0, 1.0); }`

const BLUR = `#version 300 es
precision highp float; in vec2 vUv; out vec4 outColor;
uniform sampler2D uSource; uniform vec2 uStep;
void main() {
  vec3 c = texture(uSource, vUv).rgb * 0.227;
  c += (texture(uSource, vUv + uStep * 1.385).rgb + texture(uSource, vUv - uStep * 1.385).rgb) * 0.316;
  c += (texture(uSource, vUv + uStep * 3.231).rgb + texture(uSource, vUv - uStep * 3.231).rgb) * 0.0703;
  outColor = vec4(c, 1.0);
}`

// 先取光丝的 4×4 均值作为光晕底图
const SHRINK = `#version 300 es
precision highp float; in vec2 vUv; out vec4 outColor;
uniform sampler2D uSource; uniform vec2 uStep;
void main() {
  outColor = 0.25 * (texture(uSource, vUv + uStep) + texture(uSource, vUv - uStep)
    + texture(uSource, vUv + vec2(uStep.x, -uStep.y)) + texture(uSource, vUv + vec2(-uStep.x, uStep.y)));
}`

// 按最亮通道压缩，叠加再多光丝也保持色相，不会糊成白色
const COMPOSE = `#version 300 es
precision highp float; in vec2 vUv; out vec4 outColor;
uniform sampler2D uSilk; uniform sampler2D uBloom; uniform float uGain;
void main() {
  vec3 c = texture(uSilk, vUv).rgb + texture(uBloom, vUv).rgb * uGain;
  float peak = max(c.r, max(c.g, c.b));
  float mapped = 1.0 - exp(-peak * 1.15);
  c *= mapped / max(peak, 0.0001);
  c = mix(c, vec3(mapped), smoothstep(1.1, 4.6, peak) * 0.72);
  outColor = vec4(c, mapped);
}`

/** 光晕缓冲相对画布的缩小倍数 */
const BLOOM_DOWNSCALE = 4
const BLOOM_GAIN = 0.7
/** 画布像素上限，避免 4K 屏占用过多显存 */
const MAX_PIXELS = 6_000_000
/** 持续低于约 40 帧时减少光丝数量 */
const SLOW_FRAME_MS = 25
/** 约 30 帧；略小于两次刷新的间隔，避免误跳到 20 帧 */
const ECONOMY_FRAME_MS = 30

function link(gl: WebGL2RenderingContext, vertex: string, fragment: string): WebGLProgram | null {
  const program = gl.createProgram()
  if (!program) return null
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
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

type SilkTone = { fiber: number[]; dots: number[] }
/** 各主题色调在光丝里的配色，顺序与着色器里的 uTone 一致 */
const TONES: Record<string, SilkTone> = {
  neon: {
    fiber: [0, 0.68, 1, 0.34, 0.28, 1, 1, 0.13, 0.82, 0.02, 0.62, 0.95, 0.45, 0.95, 1],
    dots: [0.05, 0.72, 1, 1, 0.12, 0.9]
  },
  aurora: {
    fiber: [0, 0.9, 0.55, 0.05, 0.55, 0.9, 0.42, 0.4, 1, 0.02, 0.78, 0.5, 0.5, 1, 0.8],
    dots: [0.1, 0.9, 0.6, 0.42, 0.45, 1]
  },
  sunset: {
    fiber: [1, 0.45, 0.05, 0.95, 0.2, 0.18, 1, 0.12, 0.36, 0.95, 0.4, 0.03, 1, 0.82, 0.4],
    dots: [1, 0.5, 0.1, 1, 0.2, 0.4]
  },
  sakura: {
    fiber: [1, 0.3, 0.62, 0.6, 0.25, 1, 0.9, 0.2, 0.95, 0.92, 0.22, 0.55, 1, 0.75, 0.88],
    dots: [1, 0.4, 0.7, 0.65, 0.35, 1]
  }
}
const currentTone = () => TONES[document.documentElement.dataset.accent ?? ''] ?? TONES.neon

/** 站内的动效偏好优先，没有设置时跟随系统 */
function prefersStill() {
  const { motion } = document.documentElement.dataset
  return motion ? motion === 'reduced' : window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function uniforms<K extends string>(gl: WebGL2RenderingContext, program: WebGLProgram, names: readonly K[]) {
  return Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, name)])) as Record<K, WebGLUniformLocation | null>
}

export function defaultSilkState(): SilkState {
  return {
    from: SHAPE.knot,
    to: SHAPE.knot,
    mix: 0,
    placeFrom: { x: 0, y: 0, scale: 0.6 },
    placeTo: { x: 0, y: 0, scale: 0.6 },
    active: [0, 0, 0],
    route: { x: -1.2, y: 0, endX: 0.2, ends: [0.4, 0, -0.4], online: [true, true, true], target: 0 },
    ringTilt: 0.55,
    flow: 1,
    intensity: 1,
    network: { intensity: 1, place: { x: 0, y: 0, scale: 0.95 }, turn: 0 }
  }
}

export function createSilkScene(
  canvas: HTMLCanvasElement,
  options: {
    /** 监听指针的区域：光丝上方常叠着文字，所以不直接用画布 */
    area: HTMLElement | Window
    /** 每帧绘制前写入最新状态；aspect 为画布宽高比 */
    update: (state: SilkState, aspect: number, delta: number) => void
    onLost: () => void
    /** 长时间停留的页面用较低帧率与清晰度，减少耗电 */
    economy?: boolean
  }
): SilkScene | null {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'high-performance' })
  const program = gl && link(gl, VERTEX, FRAGMENT)
  const net = gl && link(gl, NETWORK_VERTEX, NETWORK_FRAGMENT)
  const blur = gl && link(gl, SCREEN_VERTEX, BLUR)
  const shrink = gl && link(gl, SCREEN_VERTEX, SHRINK)
  const compose = gl && link(gl, SCREEN_VERTEX, COMPOSE)
  if (!gl || !program || !net || !blur || !shrink || !compose) return null

  const compact = window.innerWidth < 768
  let still = prefersStill()
  let tone = currentTone()
  const { vertices, indices } = buildSilkGeometry(compact ? 280 : 560)
  let drawCount = indices.length

  const vao = gl.createVertexArray()
  const vertexBuffer = gl.createBuffer()
  const indexBuffer = gl.createBuffer()
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer)
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)
  let offset = 0
  for (const [name, size] of [['aFiber', 3], ['aDisc', 2]] as const) {
    const location = gl.getAttribLocation(program, name)
    gl.enableVertexAttribArray(location)
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, FLOATS_PER_VERTEX * 4, offset * 4)
    offset += size
  }
  const { points, lines } = buildNetworkGeometry(compact ? 170 : 360)
  const meshes = [lines, points].map((data) => {
    const array = gl.createVertexArray()
    gl.bindVertexArray(array)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    for (const [name, size, start] of [['aNode', 4, 0], ['aEnd', 1, 4]] as const) {
      const location = gl.getAttribLocation(net, name)
      gl.enableVertexAttribArray(location)
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, NODE_FLOATS * 4, start * 4)
    }
    return { array, count: data.length / NODE_FLOATS }
  })
  const emptyVao = gl.createVertexArray()

  const u = uniforms(gl, program, [
    'uAspect', 'uTime', 'uPhase', 'uFocus', 'uIntensity', 'uFrom', 'uTo', 'uMix', 'uTilt', 'uPlaceFrom', 'uPlaceTo',
    'uRotation', 'uActive', 'uPointer', 'uShock', 'uRoute', 'uRouteEnds', 'uRouteOnline', 'uTone'
  ] as const)
  const n = uniforms(gl, net, [
    'uAspect', 'uTime', 'uIntensity', 'uPoint', 'uPlace', 'uTurn', 'uPointer', 'uShock', 'uDots', 'uTone'
  ] as const)
  const b = uniforms(gl, blur, ['uStep'] as const)
  const d = uniforms(gl, shrink, ['uStep'] as const)
  const c = uniforms(gl, compose, ['uSilk', 'uBloom', 'uGain'] as const)

  // 半浮点缓冲能保留过亮部分；不支持时退回 8 位
  const halfFloat = gl.getExtension('EXT_color_buffer_float') !== null
  const colorFormat = halfFloat ? gl.RGBA16F : gl.RGBA8
  const multisampled = { buffer: gl.createFramebuffer(), color: gl.createRenderbuffer() }
  const createTarget = () => ({ texture: gl.createTexture(), buffer: gl.createFramebuffer() })
  const silk = createTarget()
  const bloom = [createTarget(), createTarget()]
  let bloomWidth = 1
  let bloomHeight = 1

  const state = defaultSilkState()
  const active = [0, 0, 0]
  const online = [1, 1, 1]
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, force: 0, target: 0 }
  const rotation = { x: 0, y: 0 }
  const shock = { x: 0, y: 0, radius: 9, force: 0 }
  let targetY = 0
  let targetReady = false
  let time = 0
  let phase = 0
  let focus = still ? 1 : 0
  let last = 0
  let frame = 0
  let visible = true
  let slowFrames = 0

  function resize() {
    const area = Math.max(1, canvas.clientWidth * canvas.clientHeight)
    const ratio = Math.min(window.devicePixelRatio || 1, compact || options.economy ? 1.5 : 2, Math.sqrt(MAX_PIXELS / area))
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * ratio))
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * ratio))
    bloomWidth = Math.max(1, Math.round(canvas.width / BLOOM_DOWNSCALE))
    bloomHeight = Math.max(1, Math.round(canvas.height / BLOOM_DOWNSCALE))
    const allocate = ({ texture, buffer }: ReturnType<typeof createTarget>, width: number, height: number) => {
      gl!.bindTexture(gl!.TEXTURE_2D, texture)
      gl!.texImage2D(gl!.TEXTURE_2D, 0, colorFormat, width, height, 0, gl!.RGBA, halfFloat ? gl!.HALF_FLOAT : gl!.UNSIGNED_BYTE, null)
      for (const [key, value] of [
        [gl!.TEXTURE_MIN_FILTER, gl!.LINEAR], [gl!.TEXTURE_MAG_FILTER, gl!.LINEAR],
        [gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE], [gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE]
      ]) gl!.texParameteri(gl!.TEXTURE_2D, key, value)
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, buffer)
      gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0, gl!.TEXTURE_2D, texture, 0)
    }
    allocate(silk, canvas.width, canvas.height)
    for (const target of bloom) allocate(target, bloomWidth, bloomHeight)
    // 高分屏像素足够密，2 倍采样即可
    const samples = Math.min(ratio >= 2 ? 2 : 4, gl!.getInternalformatParameter(gl!.RENDERBUFFER, colorFormat, gl!.SAMPLES)[0] ?? 0)
    gl!.bindRenderbuffer(gl!.RENDERBUFFER, multisampled.color)
    gl!.renderbufferStorageMultisample(gl!.RENDERBUFFER, samples, colorFormat, canvas.width, canvas.height)
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, multisampled.buffer)
    gl!.framebufferRenderbuffer(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0, gl!.RENDERBUFFER, multisampled.color)
    invalidate()
  }

  /** 字形越小丝线越密，叠加后会过曝，按实际高度压低亮度 */
  const place = (target: WebGLUniformLocation | null, { x, y, scale }: Placement) =>
    gl!.uniform4f(target, x, y, scale, Math.min(1, (scale * canvas.clientHeight) / 520))

  function screenPass(program: WebGLProgram, source: WebGLTexture | null, target: WebGLFramebuffer | null) {
    gl!.useProgram(program)
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, target)
    gl!.bindTexture(gl!.TEXTURE_2D, source)
  }

  function draw(delta: number) {
    const ease = (rate: number) => (still ? 1 : 1 - Math.exp(-delta * rate))
    const aspect = canvas.width / canvas.height
    options.update(state, aspect, delta)
    time += delta
    phase += delta * 0.32 * state.flow
    focus += (1 - focus) * ease(1.6)
    pointer.x += (pointer.tx - pointer.x) * ease(9)
    pointer.y += (pointer.ty - pointer.y) * ease(9)
    pointer.force += (pointer.target - pointer.force) * ease(4)
    const sway = still ? 0 : Math.sin(time * 0.32) * 0.2
    rotation.x += (sway + (pointer.tx / aspect) * 0.42 * pointer.target - rotation.x) * ease(2.4)
    rotation.y += (-pointer.ty * 0.2 * pointer.target - rotation.y) * ease(2.4)
    shock.radius += delta * 1.7
    shock.force *= Math.exp(-delta * 1.5)
    for (let i = 0; i < 3; i++) {
      active[i] += (state.active[i] - active[i]) * ease(5)
      online[i] += (Number(state.route.online[i]) - online[i]) * ease(6)
    }
    // 卡片随页面滚动时要紧跟，切换目标时才需要缓动，因此只缓动相对位置
    const { route } = state
    const goal = route.target < 0 ? 1 : route.target
    targetY = targetReady ? targetY + (goal - targetY) * ease(6) : goal
    targetReady = true
    const low = Math.floor(targetY)
    const high = Math.min(2, low + 1)
    const activeEnd = route.ends[low] + (route.ends[high] - route.ends[low]) * (targetY - low)

    gl!.useProgram(program)
    gl!.bindVertexArray(vao)
    gl!.enable(gl!.BLEND)
    gl!.blendFunc(gl!.ONE, gl!.ONE)
    gl!.uniform3fv(u.uTone, tone.fiber)
    gl!.uniform1f(u.uAspect, aspect)
    gl!.uniform1f(u.uTime, time)
    gl!.uniform1f(u.uPhase, phase)
    gl!.uniform1f(u.uFocus, focus)
    gl!.uniform1f(u.uFrom, state.from)
    gl!.uniform1f(u.uTo, state.to)
    gl!.uniform1f(u.uMix, state.mix)
    gl!.uniform1f(u.uTilt, state.ringTilt)
    place(u.uPlaceFrom, state.placeFrom)
    place(u.uPlaceTo, state.placeTo)
    gl!.uniform2f(u.uRotation, rotation.x, rotation.y)
    gl!.uniform3f(u.uActive, active[0], active[1], active[2])
    gl!.uniform3f(u.uPointer, pointer.x, pointer.y, pointer.force)
    gl!.uniform4f(u.uShock, shock.x, shock.y, shock.radius, shock.force)
    gl!.uniform4f(u.uRoute, route.x, route.y, route.endX, activeEnd)
    gl!.uniform3f(u.uRouteEnds, route.ends[0], route.ends[1], route.ends[2])
    gl!.uniform3f(u.uRouteOnline, online[0], online[1], online[2])

    // 线宽固定为 1 个物理像素，高分屏上覆盖面积更小，按像素密度补偿亮度
    const density = canvas.width / Math.max(1, canvas.clientWidth)
    gl!.uniform1f(u.uIntensity, state.intensity * density)

    const { width, height } = canvas
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, multisampled.buffer)
    gl!.viewport(0, 0, width, height)
    gl!.clear(gl!.COLOR_BUFFER_BIT)
    if (state.intensity > 0) gl!.drawElements(gl!.LINES, drawCount, gl!.UNSIGNED_INT, 0)
    if (state.network.intensity > 0) {
      const { intensity, place: at, turn } = state.network
      gl!.useProgram(net)
      gl!.uniform3fv(n.uTone, tone.dots)
      gl!.uniform1f(n.uAspect, aspect)
      gl!.uniform1f(n.uTime, time)
      gl!.uniform3f(n.uPlace, at.x, at.y, at.scale)
      gl!.uniform2f(n.uTurn, time * 0.05 + turn + rotation.x * 0.4, 0.22 + rotation.y * 0.6)
      gl!.uniform3f(n.uPointer, pointer.x, pointer.y, pointer.force)
      gl!.uniform4f(n.uShock, shock.x, shock.y, shock.radius, shock.force)
      gl!.uniform1f(n.uPoint, 9 * density)
      meshes.forEach(({ array, count }, index) => {
        gl!.uniform1i(n.uDots, index)
        gl!.uniform1f(n.uIntensity, intensity * (index ? 1 : density))
        gl!.bindVertexArray(array)
        gl!.drawArrays(index ? gl!.POINTS : gl!.LINES, 0, count)
      })
    }
    gl!.bindFramebuffer(gl!.READ_FRAMEBUFFER, multisampled.buffer)
    gl!.bindFramebuffer(gl!.DRAW_FRAMEBUFFER, silk.buffer)
    gl!.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl!.COLOR_BUFFER_BIT, gl!.NEAREST)

    gl!.bindVertexArray(emptyVao)
    gl!.disable(gl!.BLEND)
    gl!.activeTexture(gl!.TEXTURE0)
    gl!.viewport(0, 0, bloomWidth, bloomHeight)
    screenPass(shrink!, silk.texture, bloom[0].buffer)
    gl!.uniform2f(d.uStep, 1 / width, 1 / height)
    gl!.drawArrays(gl!.TRIANGLES, 0, 3)
    for (const spread of [1, 2.6, 5]) {
      for (const [source, x, y] of [[0, spread, 0], [1, 0, spread]]) {
        screenPass(blur!, bloom[source].texture, bloom[1 - source].buffer)
        gl!.uniform2f(b.uStep, x / bloomWidth, y / bloomHeight)
        gl!.drawArrays(gl!.TRIANGLES, 0, 3)
      }
    }
    gl!.viewport(0, 0, width, height)
    screenPass(compose!, silk.texture, null)
    gl!.uniform1i(c.uSilk, 0)
    gl!.uniform1i(c.uBloom, 1)
    gl!.uniform1f(c.uGain, BLOOM_GAIN)
    gl!.activeTexture(gl!.TEXTURE1)
    gl!.bindTexture(gl!.TEXTURE_2D, bloom[0].texture)
    gl!.drawArrays(gl!.TRIANGLES, 0, 3)
    gl!.bindTexture(gl!.TEXTURE_2D, null)
    gl!.activeTexture(gl!.TEXTURE0)
    gl!.bindTexture(gl!.TEXTURE_2D, null)
  }

  const loop = (now: number) => {
    const elapsed = last ? now - last : 16
    if (options.economy && last && elapsed < ECONOMY_FRAME_MS) {
      frame = requestAnimationFrame(loop)
      return
    }
    draw(Math.min(elapsed / 1000, 0.05))
    last = now
    slowFrames = elapsed > SLOW_FRAME_MS + (options.economy ? ECONOMY_FRAME_MS : 0) ? slowFrames + 1 : Math.max(0, slowFrames - 1)
    if (slowFrames > 45 && drawCount > indices.length / 3) {
      drawCount = Math.floor((drawCount * 0.7) / 6) * 6
      slowFrames = 0
    }
    frame = requestAnimationFrame(loop)
  }
  function play() {
    cancelAnimationFrame(frame)
    last = 0
    if (still) draw(0)
    else if (visible && !document.hidden) frame = requestAnimationFrame(loop)
  }
  function invalidate() {
    if (still || !visible) draw(0)
  }

  function toScreen(clientX: number, clientY: number) {
    const box = canvas.getBoundingClientRect()
    return {
      x: (((clientX - box.left) / box.width) * 2 - 1) * (box.width / box.height),
      y: 1 - ((clientY - box.top) / box.height) * 2
    }
  }
  const onMove = (event: Event) => {
    if (still) return
    const { clientX, clientY } = event as PointerEvent
    const at = toScreen(clientX, clientY)
    pointer.tx = at.x
    pointer.ty = at.y
    if (pointer.target === 0 && pointer.force < 0.05) {
      pointer.x = at.x
      pointer.y = at.y
    }
    pointer.target = 1
  }
  const onLeave = () => { pointer.target = 0 }
  const strike = (clientX: number, clientY: number) => {
    if (still) return
    Object.assign(shock, toScreen(clientX, clientY), { radius: 0, force: 1 })
  }
  const onDown = (event: Event) => strike((event as PointerEvent).clientX, (event as PointerEvent).clientY)
  const onUp = (event: Event) => { if ((event as PointerEvent).pointerType === 'touch') onLeave() }
  const onContextLost = (event: Event) => {
    event.preventDefault()
    cancelAnimationFrame(frame)
    options.onLost()
  }

  const { area } = options
  const leaveTarget = area instanceof Window ? document.documentElement : area
  const listeners: Array<[EventTarget, string, (event: Event) => void]> = [
    [document, 'visibilitychange', play],
    [canvas, 'webglcontextlost', onContextLost],
    [area, 'pointermove', onMove], [area, 'pointerdown', onDown], [area, 'pointerup', onUp],
    [area, 'pointercancel', onLeave], [leaveTarget, 'pointerleave', onLeave]
  ]
  for (const [target, type, handler] of listeners) target.addEventListener(type, handler, { passive: type !== 'webglcontextlost' })

  const sizeObserver = new ResizeObserver(resize)
  sizeObserver.observe(canvas)
  const viewObserver = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    play()
  })
  viewObserver.observe(canvas)
  // 切换主题色调或动效偏好后立即生效，不用刷新页面
  const appearanceObserver = new MutationObserver(() => {
    still = prefersStill()
    tone = currentTone()
    if (still) onLeave()
    play()
  })
  appearanceObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-accent', 'data-motion'] })
  resize()
  play()

  return {
    invalidate,
    shock: strike,
    dispose() {
      cancelAnimationFrame(frame)
      sizeObserver.disconnect()
      viewObserver.disconnect()
      appearanceObserver.disconnect()
      for (const [target, type, handler] of listeners) target.removeEventListener(type, handler)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }
}
