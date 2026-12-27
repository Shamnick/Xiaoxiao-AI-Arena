/** 粒子网络：椭球体内的节点与相邻节点之间的连线。结果固定，每次打开形状一致。 */

export const NODE_FLOATS = 5

/** 可重复的伪随机数，避免每次加载网络都不同 */
function random(seed: number) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * 每个节点 5 个浮点：位置 3、随机数、连线进度（端点 0 或 1，节点本身为 0）。
 * 连线展开成独立的两个端点，着色器才能让亮点沿线移动。
 */
export function buildNetworkGeometry(count: number, neighbours = 3) {
  const next = random(20260)
  const nodes: number[][] = []
  for (let i = 0; i < count; i++) {
    const height = next() * 2 - 1
    const angle = next() * Math.PI * 2
    // 多数节点靠近外壳，轮廓更清楚
    const radius = 0.45 + 0.55 * Math.sqrt(next())
    const across = Math.sqrt(1 - height * height) * radius
    nodes.push([Math.cos(angle) * across * 1.5, height * radius, Math.sin(angle) * across, next()])
  }

  const pairs = new Set<number>()
  nodes.forEach((node, index) => {
    nodes
      .map((other, at) => ({ at, far: (node[0] - other[0]) ** 2 + (node[1] - other[1]) ** 2 + (node[2] - other[2]) ** 2 }))
      .filter(({ at }) => at !== index)
      .sort((a, b) => a.far - b.far)
      .slice(0, neighbours)
      .forEach(({ at }) => pairs.add(Math.min(index, at) * count + Math.max(index, at)))
  })

  const points = new Float32Array(nodes.flatMap((node) => [...node, 0]))
  const lines = new Float32Array([...pairs].flatMap((pair) => {
    const from = nodes[Math.floor(pair / count)]
    const to = nodes[pair % count]
    return [...from, 0, ...to, 1]
  }))
  return { points, lines }
}
