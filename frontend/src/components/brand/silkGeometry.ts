/** 光丝「小」的几何数据：每笔一条中心线，两端向画面外延伸，光丝绕中心线排成管状。 */

type Point = [number, number]
type Curve = [Point, Point, Point, Point]

/** 位置 2、法线 2、光丝参数 4（s、进度、随机数、笔画序号）、截面坐标 2 */
export const FLOATS_PER_VERTEX = 10
const SEGMENTS_PER_FIBER = 72
const TAIL_SHARE = 0.32
/** 尾部在 s 方向上的长度：s<0 为起笔前，0~1 为笔画，>1 为收笔后 */
const TAIL_LENGTH = 2.4

/** 坐标来自 XiaoMark 的 SVG，换算为以字心为原点、半高为 1 */
const at = (x: number, y: number): Point => [(x - 256) / 132, (260 - y) / 132]

const STROKES: Array<{ before: Curve; body: Curve[]; after: Curve }> = [
  {
    before: [at(560, -330), at(330, -160), at(222, 120), at(162, 224)],
    body: [[at(162, 224), at(147, 249), at(133, 275), at(118, 300)]],
    after: [at(118, 300), at(40, 435), at(-190, 520), at(-560, 470)]
  },
  {
    before: [at(150, -420), at(250, -260), at(256, -40), at(256, 150)],
    body: [
      [at(256, 150), at(256, 206), at(256, 262), at(256, 318)],
      [at(256, 318), at(256, 352), at(236, 370), at(188, 370)]
    ],
    after: [at(188, 370), at(60, 370), at(-160, 640), at(-520, 700)]
  },
  {
    before: [at(-40, -330), at(180, -160), at(290, 120), at(350, 224)],
    body: [[at(350, 224), at(365, 249), at(379, 275), at(394, 300)]],
    after: [at(394, 300), at(472, 435), at(700, 520), at(1080, 440)]
  }
]

function sample([a, b, c, d]: Curve, t: number): { point: Point; normal: Point } {
  const m = 1 - t
  const mix = (i: 0 | 1) => m * m * m * a[i] + 3 * m * m * t * b[i] + 3 * m * t * t * c[i] + t * t * t * d[i]
  const slope = (i: 0 | 1) => 3 * m * m * (b[i] - a[i]) + 6 * m * t * (c[i] - b[i]) + 3 * t * t * (d[i] - c[i])
  const dx = slope(0)
  const dy = slope(1)
  const length = Math.hypot(dx, dy) || 1
  return { point: [mix(0), mix(1)], normal: [-dy / length, dx / length] }
}

function sampleStroke(stroke: (typeof STROKES)[number], progress: number) {
  if (progress < TAIL_SHARE) {
    const t = progress / TAIL_SHARE
    return { ...sample(stroke.before, t), s: (t - 1) * TAIL_LENGTH }
  }
  if (progress > 1 - TAIL_SHARE) {
    const t = (progress - 1 + TAIL_SHARE) / TAIL_SHARE
    return { ...sample(stroke.after, t), s: 1 + t * TAIL_LENGTH }
  }
  const s = (progress - TAIL_SHARE) / (1 - 2 * TAIL_SHARE)
  const position = Math.min(s * stroke.body.length, stroke.body.length - 1e-6)
  const index = Math.floor(position)
  return { ...sample(stroke.body[index], position - index), s }
}

/** 光丝按笔画交错排列，因此只画前一部分时三笔仍然均匀变疏 */
export function buildSilkGeometry(fibersPerStroke: number, random: () => number = Math.random) {
  const fibers = STROKES.length * fibersPerStroke
  const vertices = new Float32Array(fibers * (SEGMENTS_PER_FIBER + 1) * FLOATS_PER_VERTEX)
  const indices = new Uint32Array(fibers * SEGMENTS_PER_FIBER * 2)
  const lines = STROKES.map((stroke) =>
    Array.from({ length: SEGMENTS_PER_FIBER + 1 }, (_, i) => sampleStroke(stroke, i / SEGMENTS_PER_FIBER))
  )
  let cursor = 0
  let indexCursor = 0
  for (let fiber = 0; fiber < fibers; fiber++) {
    const stroke = fiber % STROKES.length
    const seed = random()
    const angle = random() * Math.PI * 2
    // 指数小于 0.5 时光丝偏向外圈，看起来像中空的玻璃管
    const radius = Math.pow(random(), 0.36)
    const first = fiber * (SEGMENTS_PER_FIBER + 1)
    lines[stroke].forEach(({ point, normal, s }, i) => {
      vertices.set(
        [point[0], point[1], normal[0], normal[1], s, i / SEGMENTS_PER_FIBER, seed, stroke, Math.cos(angle) * radius, Math.sin(angle) * radius],
        cursor
      )
      cursor += FLOATS_PER_VERTEX
      if (i > 0) {
        indices[indexCursor++] = first + i - 1
        indices[indexCursor++] = first + i
      }
    })
  }
  return { vertices, indices }
}
