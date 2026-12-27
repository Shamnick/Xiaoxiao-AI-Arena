/** 每个顶点：沿光丝的进度 0~1、随机数、所属的股（0~2）、管状截面坐标 2 */
export const FLOATS_PER_VERTEX = 5
export const STRANDS = 3
const SEGMENTS_PER_FIBER = 72

/** 光丝按股交错排列，因此只画前一部分时三股仍然均匀变疏 */
export function buildSilkGeometry(fibersPerStrand: number, random: () => number = Math.random) {
  const fibers = STRANDS * fibersPerStrand
  const vertices = new Float32Array(fibers * (SEGMENTS_PER_FIBER + 1) * FLOATS_PER_VERTEX)
  const indices = new Uint32Array(fibers * SEGMENTS_PER_FIBER * 2)
  let cursor = 0
  let indexCursor = 0
  for (let fiber = 0; fiber < fibers; fiber++) {
    const seed = random()
    const angle = random() * Math.PI * 2
    // 指数小于 0.5 时光丝偏向外圈，看起来像中空的玻璃管
    const radius = Math.pow(random(), 0.36)
    const first = fiber * (SEGMENTS_PER_FIBER + 1)
    for (let i = 0; i <= SEGMENTS_PER_FIBER; i++) {
      vertices.set([i / SEGMENTS_PER_FIBER, seed, fiber % STRANDS, Math.cos(angle) * radius, Math.sin(angle) * radius], cursor)
      cursor += FLOATS_PER_VERTEX
      if (i > 0) {
        indices[indexCursor++] = first + i - 1
        indices[indexCursor++] = first + i
      }
    }
  }
  return { vertices, indices }
}
