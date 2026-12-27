/** 光丝「小」的几何数据：每笔一条中心线，两端向画面外延伸，光丝沿中心线平铺。 */

type Point = [number, number]
type Curve = [Point, Point, Point, Point]

export const FLOATS_PER_VERTEX = 8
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

export function buildSilkGeometry(fibersPerStroke: number, random: () => number = Math.random) {
  const segments = STROKES.length * fibersPerStroke * SEGMENTS_PER_FIBER
  const vertices = new Float32Array(segments * 2 * FLOATS_PER_VERTEX)
  let cursor = 0
  STROKES.forEach((stroke, strokeIndex) => {
    const line = Array.from({ length: SEGMENTS_PER_FIBER + 1 }, (_, i) => sampleStroke(stroke, i / SEGMENTS_PER_FIBER))
    for (let fiber = 0; fiber < fibersPerStroke; fiber++) {
      const lane = ((fiber + random()) / fibersPerStroke) * 2 - 1
      const seed = random()
      for (let i = 0; i < SEGMENTS_PER_FIBER; i++) {
        for (const { point, normal, s } of [line[i], line[i + 1]]) {
          vertices.set([point[0], point[1], normal[0], normal[1], s, lane, seed, strokeIndex], cursor)
          cursor += FLOATS_PER_VERTEX
        }
      }
    }
  })
  return { vertices, segments }
}
