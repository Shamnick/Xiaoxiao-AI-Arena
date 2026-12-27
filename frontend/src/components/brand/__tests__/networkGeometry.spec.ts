import { describe, expect, it } from 'vitest'
import { buildNetworkGeometry, NODE_FLOATS } from '../networkGeometry'

describe('buildNetworkGeometry', () => {
  it('builds the same network every time', () => {
    expect(buildNetworkGeometry(40)).toEqual(buildNetworkGeometry(40))
  })

  it('connects each pair of nodes once and keeps every node connected', () => {
    const { points, lines } = buildNetworkGeometry(60)
    expect(points).toHaveLength(60 * NODE_FLOATS)
    const key = (data: Float32Array, at: number) => data.slice(at, at + 3).join()
    const pairs: string[] = []
    const connected = new Set<string>()
    for (let i = 0; i < lines.length; i += NODE_FLOATS * 2) {
      const ends = [key(lines, i), key(lines, i + NODE_FLOATS)].sort()
      ends.forEach((end) => connected.add(end))
      pairs.push(ends.join('|'))
      expect([lines[i + 4], lines[i + NODE_FLOATS + 4]]).toEqual([0, 1])
    }
    expect(new Set(pairs).size).toBe(pairs.length)
    expect(connected.size).toBe(60)
  })
})
